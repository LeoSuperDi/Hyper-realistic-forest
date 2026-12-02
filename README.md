# Whisperwood — a hyper-detailed procedural forest

A first-person forest you can explore in your browser, in **one self-contained HTML file**.
Every tree, leaf, pebble, animal, the binoculars and your field notebook is generated in code when the page loads.
Nothing is downloaded except three.js.

**Play:** open `index.html` in a desktop browser (Chrome/Edge/Firefox) and click to enter.
GitHub Pages works too: *Settings → Pages → deploy from branch*, then open the page URL.

## What's in the forest

- **You wake up in the forest:** the screen is black, then heavy blinks open onto sunlight through the canopy. You sit up, look around and stand.

- **Light & atmosphere:** volumetric sun shafts ray-marched through the canopy's shadow map, height fog that takes on the sun's colour, drifting pollen that glows only in sunbeams, light passing through backlit leaves, filmic tone-mapping and a colour grade.
- **Trees:** recursively grown oaks, birches, spruces and dead snags. Bark textures are painted from tileable noise and come with normal maps. Leaves sway and flutter in the wind, and roots spread from every trunk.
- **Forest floor:** a 3D layer that streams in around you:
  - curled fallen leaves, pebbles, half-buried mossy stones
  - twigs, forked sticks, fallen branches, bark chips
  - pinecones under the conifers, moss cushions, earthworms on damp soil
  - ferns, wildflowers, mushrooms (fly agaric and boletes), logs and stumps

  Wind-blown grass bends as you walk through it. A trail winds through the woods, and there's a pond with cattails and lily pads.
- **An adventure you aren't told about.** Nothing tells you what to do. After a moment the forest calls: an animal's cry rings out, a flock bursts from the canopy and your head turns toward it. A little robin starts leading you there, waiting for you to catch up. If you wander off, the mist thickens and the robin comes back for you. Record the creature with the binoculars and a cinematic plays. After a pause, the forest calls again. There are ten creatures, with the rarest saved for last.
- **Terrain:** broad valleys and ridges, rolling hills, shallow gullies, banks and mossy hummocks underfoot; the trail is worn smooth.
- **Biomes:** broadleaf woodland, birch glades and meadows, the pond and its wetland, dark spruce forest, rocky heather highlands with boulder fields (wolf country), and an ancient mossy old-growth grove (where the owl lives).
- **Anatomy:** each animal is sculpted from real proportions (ribcage, belly, pelvis, shoulder blades, haunches, jointed legs with hooves, paws or bear feet, skull, muzzle, jaw), blended into one smooth surface and meshed with Surface Nets.
- **Fur:** animals are drawn with shell fur (layers of tapering strands, combed along the body), with per-species length and density.
- **Animal behaviour:** red deer (stags and hinds), red fox, grey wolf, European rabbit, wild boar, brown bear, badger, red squirrel (it climbs trees to escape), hedgehog (curls up), and tawny owl (perches, tracks you with its head, flies off).
  Animals hear you. Running gives you away and crouching lets you sneak.
- **Binoculars:** hold right mouse (or press F) to raise them. Scroll to zoom. Keep an animal in the circle until it's identified.
- **Field notebook (N):** a 3D leather journal. Each new species gets a pencil sketch made from your actual binocular view, a study drawing rendered from its 3D model, and notes on habitat, diet, rarity, number of sightings and closest distance. Turn pages with A/D.
- **Procedural soundscape:** wind gusts, several kinds of birdsong, a woodpecker, a cuckoo, an owl, footsteps that sound different on leaves, soil and water, and animals crashing away.

## Controls

| | |
|---|---|
| W A S D | walk |
| Shift | run |
| C | crouch / sneak |
| Space | jump |
| Right mouse / F | binoculars |
| Mouse wheel | zoom |
| N / Tab | notebook |
| Space / click | skip a discovery cinematic |
| A / D | turn pages |
| hold Right mouse (notebook open) | bring the notebook up to read |
| M | sound on/off |
| [ / ] | mouse sensitivity |
| G | graphics quality (Low / Medium / High) |

## Source

`index.html` is built from the readable sources in `src/`:

```bash
node build.mjs
```

| file | contents |
|---|---|
| `00_core.js` | noise, terrain height function, trail, pond, sun & sky constants |
| `10_textures.js` | bark (3 species), leaf-litter ground, foliage atlas, water normals |
| `20_geometry.js` | tree / plant / rock / log / mushroom generators |
| `30_world.js` | renderer, sky, fog, terrain shader, instanced LOD vegetation, grass, motes |
| `35_clutter.js` | streamed 3D forest-floor debris and tree roots |
| `40_animals.js` | species data, fur shells, behaviour |
| `41_anatomy.js` | SDF anatomy sculpting + Surface Nets meshing |
| `47_cookie.js` | 🤫 |
| `48_intro.js` | waking up in the forest |
| `45_journey.js` | haunts, tracks & signs, animal calls, discovery cinematics |
| `46_adventure.js` | chapters, the robin guide, flocks, mist funnel |
| `50_player.js` | movement, collisions, binoculars, spotting |
| `60_notebook.js` | the 3D field notebook |
| `70_audio.js` | Web Audio soundscape |
| `80_post.js` | volumetric light, tone-mapping, grading, binocular optics |

The game picks a graphics level automatically and adjusts its resolution to stay smooth; press G to switch levels yourself.
