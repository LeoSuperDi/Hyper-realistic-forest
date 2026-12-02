# AI Slop Factory (Roblox)

A simulator where you run an AI slop factory. Generate slop, collect likes, buy upgrades, and
chase rare slop. Built with [Rojo](https://rojo.space).

## How it plays

- Click **Generate Slop**. Each piece rolls a rarity (Common to Mythic) and earns likes.
- Spend likes on upgrades: Better Prompts, Rented GPUs (auto slop), Bot Farm, Algorithm Luck.
- Legendary and Mythic slop can **go viral**: x5 likes for 10 seconds.
- The real rarity odds are always on screen. Luck only uses in-game likes, never Robux.

## Run it

1. Install the toolchain: `rokit install` (from this folder).
2. Start syncing: `rojo serve`.
3. In Roblox Studio, open a Baseplate and connect with the Rojo plugin.
4. For saving in Studio: Game Settings, Security, turn on **Enable Studio Access to API Services**.

## Structure

- `src/shared`: config, odds, text, remotes (same code on both sides)
- `src/server`: `DataService` (saving) and `GameService` (all game rules, server-authoritative)
- `src/client`: `UIController` (the whole UI is built in code)

## Not done yet

- Not tested in Roblox Studio yet.
- Sounds, art for each slop, and nicer animations.
- Monetization (ideas: a permanent 2x Luck game pass, cosmetic skins, a VIP area). Nothing sells random rolls for Robux.
- Session locking for saves (needed if one player could join two servers at once).
