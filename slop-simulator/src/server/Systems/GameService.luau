--!strict
-- The authoritative game: the server rolls slop, awards likes and sells upgrades.
-- The client only ever asks; it never says how many likes it earned.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Odds = require(Shared:WaitForChild("Odds"))
local Remotes = require(Shared:WaitForChild("Remotes"))
local SlopText = require(Shared:WaitForChild("SlopText"))
local Types = require(Shared:WaitForChild("Types"))
local DataService = require(script.Parent:WaitForChild("DataService"))

type Session = {
	profile: Types.Profile,
	tokens: number,
	lastRefill: number,
	lastBuy: number,
	viralUntil: number,
}

local sessions: { [Player]: Session } = {}
local rng = Random.new()
local TOP = #Config.Rarities

local GameService = {}

local function pushState(player: Player, session: Session)
	local profile = session.profile
	local state: Types.State = {
		likes = profile.likes,
		slop = profile.slop,
		levels = profile.levels,
		perSecond = profile.levels.gpu,
		viral = math.max(0, math.ceil(session.viralUntil - os.clock())),
	}
	Remotes.get("State"):FireClient(player, state)
end

-- Rolls one piece of slop. Returns the rarity index, likes earned and whether it went viral.
local function rollSlop(session: Session): (number, number, boolean)
	local profile = session.profile
	local index = Odds.roll(rng, profile.levels.luck)

	local viral = false
	if index == TOP or (index == TOP - 1 and rng:NextNumber() < 0.3) then
		session.viralUntil = os.clock() + Config.VIRAL_SECONDS
		viral = true
	end

	local multiplier = 1 + 0.1 * profile.levels.farm
	if os.clock() < session.viralUntil then
		multiplier *= Config.VIRAL_MULTIPLIER
	end
	local likes =
		math.floor((1 + profile.levels.prompt) * Config.Rarities[index].multiplier * multiplier)
	return index, likes, viral
end

local function sendResult(player: Player, index: number, likes: number, viral: boolean)
	local title, caption = SlopText.make(rng)
	local result: Types.SlopResult = {
		title = title,
		caption = caption,
		rarity = Config.Rarities[index].name,
		likes = likes,
		viral = viral,
	}
	Remotes.get("SlopResult"):FireClient(player, result)
end

local function onGenerate(player: Player)
	local session = sessions[player]
	if not session then
		return
	end
	-- token bucket: at most MAX_CLICKS_PER_SECOND slop per second
	local now = os.clock()
	session.tokens = math.min(
		Config.MAX_CLICKS_PER_SECOND,
		session.tokens + (now - session.lastRefill) * Config.MAX_CLICKS_PER_SECOND
	)
	session.lastRefill = now
	if session.tokens < 1 then
		return
	end
	session.tokens -= 1

	local index, likes, viral = rollSlop(session)
	session.profile.likes += likes
	session.profile.slop += 1
	sendResult(player, index, likes, viral)
	pushState(player, session)
end

local function onBuy(player: Player, id: any)
	local session = sessions[player]
	if not session or typeof(id) ~= "string" then
		return
	end
	local now = os.clock()
	if now - session.lastBuy < 0.05 then
		return
	end
	session.lastBuy = now

	local def = Config.UpgradesById[id]
	if not def then
		return
	end
	local levels = session.profile.levels :: any
	local level: number = levels[id]
	if level >= def.max then
		return
	end
	local price = Config.cost(def, level)
	if session.profile.likes < price then
		return
	end
	session.profile.likes -= price
	levels[id] = level + 1
	pushState(player, session)
end

-- GPUs make slop on their own every second.
local function autoTick(player: Player, session: Session)
	local gpus = session.profile.levels.gpu
	if gpus <= 0 then
		return
	end
	local rolls = math.min(gpus, 20)
	local total = 0
	local bestIndex, bestLikes, bestViral = 0, 0, false
	for _ = 1, rolls do
		local index, likes, viral = rollSlop(session)
		total += likes
		if index > bestIndex then
			bestIndex, bestLikes, bestViral = index, likes, viral
		end
	end
	local scale = gpus / rolls
	session.profile.likes += math.floor(total * scale)
	session.profile.slop += gpus
	if bestIndex >= 3 then
		sendResult(player, bestIndex, math.floor(bestLikes * scale), bestViral)
	end
end

function GameService.init()
	-- create every remote up front so clients can wait for them
	for _, name in { "Generate", "Buy", "State", "SlopResult" } do
		Remotes.get(name)
	end
end

function GameService.start()
	Remotes.get("Generate").OnServerEvent:Connect(onGenerate)
	Remotes.get("Buy").OnServerEvent:Connect(onBuy)

	local function begin(player: Player, profile: Types.Profile)
		local now = os.clock()
		local session: Session = {
			profile = profile,
			tokens = Config.MAX_CLICKS_PER_SECOND,
			lastRefill = now,
			lastBuy = 0,
			viralUntil = 0,
		}
		sessions[player] = session
		pushState(player, session)
	end

	DataService.Loaded:Connect(begin)
	for _, player in Players:GetPlayers() do
		local profile = DataService.get(player)
		if profile then
			begin(player, profile)
		end
	end

	Players.PlayerRemoving:Connect(function(player)
		sessions[player] = nil
	end)

	while true do
		task.wait(1)
		for player, session in sessions do
			autoTick(player, session)
			pushState(player, session)
		end
	end
end

return GameService
