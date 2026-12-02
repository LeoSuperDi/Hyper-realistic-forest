--!strict
-- Shared type definitions (used on both sides of the client/server boundary).

export type Levels = { prompt: number, gpu: number, farm: number, luck: number }
export type Profile = { version: number, likes: number, slop: number, levels: Levels }
export type Rarity = { name: string, weight: number, multiplier: number, color: Color3 }
export type UpgradeDef = {
	id: string,
	name: string,
	description: string,
	baseCost: number,
	growth: number,
	max: number,
}
export type State =
	{ likes: number, slop: number, levels: Levels, perSecond: number, viral: number }
export type SlopResult = {
	title: string,
	caption: string,
	rarity: string,
	likes: number,
	viral: boolean,
}

return {}
