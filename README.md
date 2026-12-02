# Whisperwood: an open-world nature exploration game

You wake up by a dying campfire on a meadow knoll, with a valley spread out below you.
No quest log and no markers: just the places you can see, the creatures you can hear, and a notebook to fill.

It's one self-contained HTML file. Everything (terrain, rivers, caves, trees, 25 animal species, your gear, the sounds) is generated in code when the page loads.

**Play:** https://leosuperdi.github.io/Hyper-realistic-forest/ in a desktop browser. Click to enter.

## The valley

- **Nine regions**, each named as you enter:
  - Stitchwort Meadows
  - Whisperwood
  - Pinewatch Forest
  - The Greyhorn Peaks (snow above the treeline)
  - Heather Highlands
  - The Elder Grove
  - Mistfen Marsh
  - Kingfisher Gorge
  - Glassmere Lake
- **Water and caves:** a river runs from the peaks over a 15 m waterfall into a cliff-walled gorge and down to the lake. There are two caves (one behind the falls) and three sinkholes.
- **Landmarks you can see from afar:**
  - the Old Watchtower (climb it)
  - the Elder Tree and its treehouse
  - the Standing Stones
  - the lakeside cabin
  - Greyhorn Summit
  - the old gorge bridge
  - the marsh boardwalk out to Heron Island
- **Day and night:** a 24-minute day with dawn, noon, dusk, and moonlit nights full of stars and fireflies.

## What you do

- **Explore freely, in any order.** Climb almost anything: cliffs, boulders, trees, the tower. Watch your stamina wheel. You can also swim, wade, and carry a lantern into caves.
- **Find 25 species**, each with its own habitat and hours:
  - red and roe deer, moose
  - fox, grey wolf, lynx
  - brown bear, wild boar
  - badger, pine marten
  - otter, beaver
  - ibex, marmot
  - rabbit, squirrel, hedgehog
  - tawny owl, grey heron, golden eagle, kingfisher, mallard
  - common frog, brown trout, pipistrelle bats

  Some only come out at dusk or at night. Spot them through the binoculars and a short cinematic plays as they're drawn into your notebook.
- **The notebook is your tutorial and your map.** Its first page is a checklist of first things to do, written in your own hand. It holds a sketched map that fills in where you walk, a list of places, and a page per creature.
- **Challenges:** carved posts around the valley set challenges, for example:
  - reach the summit before sundown
  - race to the top of the watchtower
  - swim across the lake
  - find what the falls hide
  - spot an owl and a bat in one night

  Each earns a carved token, and every token adds stamina.
- **Forage and rest:** pick bilberries, chanterelles and porcini (eat them for stamina) and crystals. Sleep at campfires, the cabin bed or your bedroll to choose the time of day.
- **Gentle guidance:** if nothing new turns up for a while, a robin appears and leads you toward somewhere you haven't been.
- 🤫 There's also a secret near your camp.

## Controls

| | |
|---|---|
| W A S D | walk (push into walls and cliffs to climb) |
| Shift | run |
| C | crouch / sneak |
| Space | jump (or let go while climbing) |
| E | pick up / rest / read / press |
| Right mouse | binoculars (wheel to zoom) |
| N / Tab | notebook (A / D turn pages; hold right mouse to read close) |
| I | satchel |
| L | lantern |
| G | graphics quality |
| [ / ] | mouse sensitivity |
| M | sound |

## Source

`index.html` is built from `src/` with `node build.mjs`. The source files cover:

- the world: terrain, regions, river, caves, landmarks
- rendering: volumetric light, ambient occlusion, day/night
- creatures: anatomy (SDF + Surface Nets meshing), fur shells, behaviour
- gameplay: player physics (climbing, swimming), items, challenges, the notebook
- procedural audio
