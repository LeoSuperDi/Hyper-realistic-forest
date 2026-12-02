--!strict
-- Rarity odds. Shared so the client can show the exact chances the server rolls with.
local Config = require(script.Parent.Config)

local Odds = {}

-- Probability of each rarity (same order as Config.Rarities) at a given luck level.
function Odds.compute(luck: number): { number }
	local weights: { number } = {}
	local total = 0
	for i, rarity in Config.Rarities do
		local w = rarity.weight * (1 + luck * 0.1) ^ (i - 1)
		weights[i] = w
		total += w
	end
	for i = 1, #weights do
		weights[i] /= total
	end
	return weights
end

-- Returns the index of the rolled rarity.
function Odds.roll(rng: Random, luck: number): number
	local probs = Odds.compute(luck)
	local r = rng:NextNumber()
	local acc = 0
	for i, p in probs do
		acc += p
		if r <= acc then
			return i
		end
	end
	return 1
end

return Odds
