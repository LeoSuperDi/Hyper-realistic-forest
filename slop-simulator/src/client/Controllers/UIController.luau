--!strict
-- The whole game UI, built in code: stats, generate button, slop card, odds and upgrade shop.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config"))
local Format = require(Shared:WaitForChild("Format"))
local Odds = require(Shared:WaitForChild("Odds"))
local Remotes = require(Shared:WaitForChild("Remotes"))
local Types = require(Shared:WaitForChild("Types"))

local UIController = {}

local PANEL = Color3.fromRGB(40, 33, 60)
local GREEN = Color3.fromRGB(60, 190, 110)
local GRAY = Color3.fromRGB(90, 85, 110)
local PINK = Color3.fromRGB(255, 110, 190)

local function make(className: string, props: { [string]: any }, parent: Instance?): any
	local inst = Instance.new(className) :: any
	for key, value in props do
		inst[key] = value
	end
	inst.Parent = parent
	return inst
end

local function text(parent: Instance, props: { [string]: any }): TextLabel
	local base = {
		BackgroundTransparency = 1,
		TextColor3 = Color3.new(1, 1, 1),
		Font = Enum.Font.GothamBold,
		TextScaled = true,
		TextXAlignment = Enum.TextXAlignment.Left,
	}
	for key, value in props do
		base[key] = value
	end
	return make("TextLabel", base, parent)
end

local function panel(parent: Instance, position: UDim2, size: UDim2): Frame
	local frame = make("Frame", {
		BackgroundColor3 = PANEL,
		BackgroundTransparency = 0.1,
		Position = position,
		Size = size,
	}, parent)
	make("UICorner", { CornerRadius = UDim.new(0, 12) }, frame)
	return frame
end

local state: Types.State? = nil
local likesLabel: TextLabel
local slopLabel: TextLabel
local rateLabel: TextLabel
local viralBanner: TextLabel
local oddsLabels: { TextLabel } = {}
local rows: { [string]: { name: TextLabel, buy: TextButton } } = {}
local card: Frame
local cardRarity: TextLabel
local cardTitle: TextLabel
local cardCaption: TextLabel
local cardLikes: TextLabel
local cardStroke: UIStroke
local cardToken = 0

local function render()
	local s = state
	if not s then
		return
	end
	likesLabel.Text = "Likes: " .. Format.number(s.likes)
	slopLabel.Text = "Slop made: " .. Format.number(s.slop)
	rateLabel.Text = "Auto slop/sec: " .. Format.number(s.perSecond)

	for _, def in Config.Upgrades do
		local row = rows[def.id]
		local level: number = (s.levels :: any)[def.id]
		row.name.Text = string.format("%s  (Lv %d)", def.name, level)
		if level >= def.max then
			row.buy.Text = "MAX"
			row.buy.BackgroundColor3 = GRAY
		else
			local price = Config.cost(def, level)
			row.buy.Text = Format.number(price) .. " likes"
			row.buy.BackgroundColor3 = if s.likes >= price then GREEN else GRAY
		end
	end

	-- the real odds the server rolls with
	local probs = Odds.compute(s.levels.luck)
	for i, p in probs do
		oddsLabels[i].Text = string.format("%s  %.2f%%", Config.Rarities[i].name, p * 100)
	end

	viralBanner.Visible = s.viral > 0
	viralBanner.Text =
		string.format("WENT VIRAL!  x%d likes for %ds", Config.VIRAL_MULTIPLIER, s.viral)
end

local function showCard(result: Types.SlopResult)
	cardToken += 1
	local mine = cardToken
	local color = Color3.new(1, 1, 1)
	for _, rarity in Config.Rarities do
		if rarity.name == result.rarity then
			color = rarity.color
		end
	end
	cardRarity.Text = string.upper(result.rarity)
		.. (if result.viral then "  -  WENT VIRAL!" else "")
	cardRarity.TextColor3 = color
	cardStroke.Color = color
	cardTitle.Text = result.title
	cardCaption.Text = '"' .. result.caption .. '"'
	cardLikes.Text = "+" .. Format.number(result.likes) .. " likes"
	card.Size = UDim2.fromScale(0.3, 0.2)
	card.Visible = true
	TweenService
		:Create(card, TweenInfo.new(0.18, Enum.EasingStyle.Back, Enum.EasingDirection.Out), {
			Size = UDim2.fromScale(0.4, 0.26),
		})
		:Play()
	task.delay(2.5, function()
		if cardToken == mine then
			card.Visible = false
		end
	end)
end

local function build()
	local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
	local gui = make("ScreenGui", {
		Name = "SlopSimulator",
		ResetOnSpawn = false,
		IgnoreGuiInset = true,
	}, playerGui)

	text(gui, {
		Text = "AI SLOP FACTORY",
		Position = UDim2.fromScale(0.3, 0.02),
		Size = UDim2.fromScale(0.4, 0.07),
		TextColor3 = PINK,
		TextXAlignment = Enum.TextXAlignment.Center,
	})

	-- stats
	local stats = panel(gui, UDim2.fromScale(0.02, 0.12), UDim2.fromScale(0.22, 0.2))
	likesLabel =
		text(stats, { Position = UDim2.fromScale(0.05, 0.06), Size = UDim2.fromScale(0.9, 0.3) })
	slopLabel =
		text(stats, { Position = UDim2.fromScale(0.05, 0.4), Size = UDim2.fromScale(0.9, 0.25) })
	rateLabel =
		text(stats, { Position = UDim2.fromScale(0.05, 0.7), Size = UDim2.fromScale(0.9, 0.22) })

	-- odds (the real chances, always visible)
	local odds = panel(gui, UDim2.fromScale(0.02, 0.36), UDim2.fromScale(0.22, 0.34))
	text(odds, {
		Text = "Slop odds",
		Position = UDim2.fromScale(0.05, 0.03),
		Size = UDim2.fromScale(0.9, 0.12),
		TextColor3 = PINK,
	})
	for i, rarity in Config.Rarities do
		oddsLabels[i] = text(odds, {
			Position = UDim2.fromScale(0.05, 0.17 + (i - 1) * 0.13),
			Size = UDim2.fromScale(0.9, 0.11),
			TextColor3 = rarity.color,
		})
	end

	-- upgrade shop
	local shop = panel(gui, UDim2.fromScale(0.74, 0.12), UDim2.fromScale(0.24, 0.62))
	text(shop, {
		Text = "Upgrades",
		Position = UDim2.fromScale(0.05, 0.02),
		Size = UDim2.fromScale(0.9, 0.07),
		TextColor3 = PINK,
	})
	local list = make("ScrollingFrame", {
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Position = UDim2.fromScale(0.03, 0.1),
		Size = UDim2.fromScale(0.94, 0.88),
		CanvasSize = UDim2.new(0, 0, 0, #Config.Upgrades * 96),
		ScrollBarThickness = 4,
	}, shop)
	make("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)
	for order, def in Config.Upgrades do
		local row = make("Frame", {
			BackgroundColor3 = Color3.fromRGB(58, 48, 84),
			Size = UDim2.new(1, -6, 0, 90),
			LayoutOrder = order,
		}, list)
		make("UICorner", { CornerRadius = UDim.new(0, 8) }, row)
		local nameLabel = text(row, {
			Position = UDim2.fromScale(0.04, 0.05),
			Size = UDim2.fromScale(0.92, 0.28),
		})
		text(row, {
			Text = def.description,
			Position = UDim2.fromScale(0.04, 0.35),
			Size = UDim2.fromScale(0.92, 0.2),
			Font = Enum.Font.Gotham,
			TextColor3 = Color3.fromRGB(200, 195, 220),
		})
		local buy = make("TextButton", {
			BackgroundColor3 = GRAY,
			Position = UDim2.fromScale(0.04, 0.6),
			Size = UDim2.fromScale(0.92, 0.32),
			Font = Enum.Font.GothamBold,
			TextScaled = true,
			TextColor3 = Color3.new(1, 1, 1),
			Text = "",
		}, row)
		make("UICorner", { CornerRadius = UDim.new(0, 8) }, buy)
		buy.Activated:Connect(function()
			Remotes.get("Buy"):FireServer(def.id)
		end)
		rows[def.id] = { name = nameLabel, buy = buy }
	end

	-- slop card
	card = make("Frame", {
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = PANEL,
		Position = UDim2.fromScale(0.5, 0.1),
		Size = UDim2.fromScale(0.4, 0.26),
		Visible = false,
	}, gui)
	make("UICorner", { CornerRadius = UDim.new(0, 14) }, card)
	cardStroke = make("UIStroke", { Thickness = 3 }, card)
	cardRarity = text(card, {
		Position = UDim2.fromScale(0.05, 0.05),
		Size = UDim2.fromScale(0.9, 0.16),
		TextXAlignment = Enum.TextXAlignment.Center,
	})
	cardTitle = text(card, {
		Position = UDim2.fromScale(0.05, 0.25),
		Size = UDim2.fromScale(0.9, 0.28),
		TextXAlignment = Enum.TextXAlignment.Center,
	})
	cardCaption = text(card, {
		Position = UDim2.fromScale(0.05, 0.55),
		Size = UDim2.fromScale(0.9, 0.17),
		Font = Enum.Font.Gotham,
		TextColor3 = Color3.fromRGB(200, 195, 220),
		TextXAlignment = Enum.TextXAlignment.Center,
	})
	cardLikes = text(card, {
		Position = UDim2.fromScale(0.05, 0.76),
		Size = UDim2.fromScale(0.9, 0.18),
		TextColor3 = GREEN,
		TextXAlignment = Enum.TextXAlignment.Center,
	})

	-- the big button
	local generate = make("TextButton", {
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = PINK,
		Position = UDim2.fromScale(0.5, 0.62),
		Size = UDim2.fromScale(0.3, 0.16),
		Font = Enum.Font.GothamBlack,
		Text = "GENERATE SLOP",
		TextScaled = true,
		TextColor3 = Color3.new(1, 1, 1),
	}, gui)
	make("UICorner", { CornerRadius = UDim.new(0, 18) }, generate)
	generate.Activated:Connect(function()
		Remotes.get("Generate"):FireServer()
		generate.Size = UDim2.fromScale(0.28, 0.15)
		TweenService:Create(generate, TweenInfo.new(0.12), { Size = UDim2.fromScale(0.3, 0.16) })
			:Play()
	end)

	viralBanner = text(gui, {
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundTransparency = 0.2,
		BackgroundColor3 = Color3.fromRGB(255, 70, 110),
		Position = UDim2.fromScale(0.5, 0.82),
		Size = UDim2.fromScale(0.4, 0.06),
		TextXAlignment = Enum.TextXAlignment.Center,
		Visible = false,
	})
	make("UICorner", { CornerRadius = UDim.new(0, 10) }, viralBanner)
end

function UIController.start()
	build()
	Remotes.get("State").OnClientEvent:Connect(function(newState: Types.State)
		state = newState
		render()
	end)
	Remotes.get("SlopResult").OnClientEvent:Connect(showCard)
end

return UIController
