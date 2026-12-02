--!strict
-- Loads and saves player profiles. If a load fails we never save over the old
-- data: the player just plays that session without saving.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Types = require(Shared:WaitForChild("Types"))

local STORE = DataStoreService:GetDataStore("SlopSim_v1")
local ATTEMPTS = 4

local profiles: { [Player]: Types.Profile } = {}
local noSave: { [Player]: boolean } = {}
local loadedEvent = Instance.new("BindableEvent")

local DataService = {}
DataService.Loaded = loadedEvent.Event

local function newProfile(): Types.Profile
	return {
		version = 1,
		likes = 0,
		slop = 0,
		levels = { prompt = 0, gpu = 0, farm = 0, luck = 0 },
	}
end

local function cleanNumber(value: any, fallback: number): number
	if typeof(value) == "number" and value == value and value >= 0 and value < 1e300 then
		return value
	end
	return fallback
end

-- Rebuild a profile from whatever came out of the DataStore (missing or bad fields -> defaults).
local function reconcile(raw: any): Types.Profile
	local profile = newProfile()
	if typeof(raw) ~= "table" then
		return profile
	end
	profile.likes = cleanNumber(raw.likes, 0)
	profile.slop = cleanNumber(raw.slop, 0)
	local rawLevels: any = raw.levels
	if typeof(rawLevels) == "table" then
		local levels = profile.levels :: any
		for _, def in Config.Upgrades do
			levels[def.id] = math.clamp(math.floor(cleanNumber(rawLevels[def.id], 0)), 0, def.max)
		end
	end
	return profile
end

local function retry(fn: () -> any): (boolean, any)
	local lastError: any = nil
	for attempt = 1, ATTEMPTS do
		local ok, result = pcall(fn)
		if ok then
			return true, result
		end
		lastError = result
		task.wait(2 ^ (attempt - 1))
	end
	warn("[DataService] gave up:", lastError)
	return false, lastError
end

local function keyFor(player: Player): string
	return "u_" .. player.UserId
end

local function save(player: Player)
	local profile = profiles[player]
	if not profile or noSave[player] then
		return
	end
	local snapshot = {
		version = profile.version,
		likes = profile.likes,
		slop = profile.slop,
		levels = table.clone(profile.levels),
	}
	retry(function()
		return STORE:UpdateAsync(keyFor(player), function()
			return snapshot
		end)
	end)
end

local function onPlayerAdded(player: Player)
	local ok, raw = retry(function()
		return STORE:GetAsync(keyFor(player))
	end)
	if not player.Parent then
		return
	end
	if not ok then
		noSave[player] = true
		warn("[DataService] load failed for", player.Name, "- progress will not save this session")
	end
	profiles[player] = if ok then reconcile(raw) else newProfile()
	loadedEvent:Fire(player, profiles[player])
end

local function onPlayerRemoving(player: Player)
	save(player)
	profiles[player] = nil
	noSave[player] = nil
end

function DataService.get(player: Player): Types.Profile?
	return profiles[player]
end

function DataService.start()
	for _, player in Players:GetPlayers() do
		task.spawn(onPlayerAdded, player)
	end
	Players.PlayerAdded:Connect(onPlayerAdded)
	Players.PlayerRemoving:Connect(onPlayerRemoving)

	task.spawn(function()
		while true do
			task.wait(Config.AUTOSAVE_INTERVAL)
			for player in profiles do
				task.spawn(save, player)
			end
		end
	end)

	game:BindToClose(function()
		local pending = 0
		for player in profiles do
			pending += 1
			task.spawn(function()
				save(player)
				pending -= 1
			end)
		end
		local deadline = os.clock() + 25
		while pending > 0 and os.clock() < deadline do
			task.wait(0.1)
		end
	end)
end

return DataService
