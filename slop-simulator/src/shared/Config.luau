--!strict
-- Tunable game values. Replicated to clients: nothing secret here.
local Types = require(script.Parent.Types)

local rarities: { Types.Rarity } = {
	{ name = "Common", weight = 690, multiplier = 1, color = Color3.fromRGB(190, 190, 190) },
	{ name = "Uncommon", weight = 200, multiplier = 3, color = Color3.fromRGB(110, 220, 120) },
	{ name = "Rare", weight = 70, multiplier = 10, color = Color3.fromRGB(80, 160, 255) },
	{ name = "Epic", weight = 30, multiplier = 40, color = Color3.fromRGB(190, 100, 255) },
	{ name = "Legendary", weight = 8, multiplier = 200, color = Color3.fromRGB(255, 190, 40) },
	{ name = "Mythic", weight = 2, multiplier = 1500, color = Color3.fromRGB(255, 70, 110) },
}

local upgrades: { Types.UpgradeDef } = {
	{
		id = "prompt",
		name = "Better Prompts",
		description = "+1 base like per slop",
		baseCost = 10,
		growth = 1.25,
		max = 200,
	},
	{
		id = "gpu",
		name = "Rented GPU",
		description = "Makes 1 slop per second by itself",
		baseCost = 50,
		growth = 1.22,
		max = 500,
	},
	{
		id = "farm",
		name = "Bot Farm",
		description = "+10% likes on everything",
		baseCost = 200,
		growth = 1.3,
		max = 100,
	},
	{
		id = "luck",
		name = "Algorithm Luck",
		description = "Better odds for rare slop",
		baseCost = 500,
		growth = 1.5,
		max = 20,
	},
}

local byId: { [string]: Types.UpgradeDef } = {}
for _, def in upgrades do
	byId[def.id] = def
end

local function cost(def: Types.UpgradeDef, level: number): number
	return math.floor(def.baseCost * def.growth ^ level)
end

return table.freeze({
	AUTOSAVE_INTERVAL = 60,
	MAX_CLICKS_PER_SECOND = 15,
	VIRAL_SECONDS = 10,
	VIRAL_MULTIPLIER = 5,
	Rarities = rarities,
	Upgrades = upgrades,
	UpgradesById = byId,
	cost = cost,
})
