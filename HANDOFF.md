# Ghost Lens: hand-off

To pick this up anywhere (a new session, a task, a channel): check out the `ghost-merged` branch of `LeoSuperDi/Hyper-realistic-forest` and start from this file. It doesn't rely on any earlier conversation.

Ghost Lens is a first-person photo game in one HTML file (Three.js r170). You ride a slow loop round a pond in **Ashvale**, a small valley burnt by a great fire. The animals that died there linger as spirits:

1. Hold right mouse to raise the lens and see them.
2. Keep one in the ring until it comes into focus.
3. Click to photograph it and lay it to rest.

Keeper Ilse Marrow's letters tell the story over five chapters, and the Index (J) collects every spirit and clue.

## Where things are

| What | Where |
|---|---|
| Repo | `LeoSuperDi/Hyper-realistic-forest` |
| Working branch | **`ghost-merged`**: Ghost Lens plus the merged look and performance branches. All the work below is here. |
| Older branches | `snap` holds Ghost Lens before the merges. `perf-1-gpu` is not merged yet (see Next steps). `the-long-road`, `meditation` and `whisperwood-forest` are earlier games. `main` has only a README. |
| Live build | The "Ghost Lens" artifact on claude.ai, private to the owner: https://claude.ai/artifact/5n2UTLgvSBmoVTpB3HMBHY |
| Build | `node build.mjs` joins `src/*.js` (sorted by file name) into `src/shell.html` and writes `index.html`. |

## Run and test

- **Serve:** run `python3 -m http.server 8123` in the repo root, then open `http://localhost:8123/index.html`.
- **Three.js:** it comes from `cdn.jsdelivr.net` through an import map. If that host is blocked, install `three@0.170.0` locally and route requests for `**/three.module.js` to that copy.
- **Headless check:** use Playwright and launch Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Wait for `#loading.done` or for `#loadmsg` to contain `Error`. Loading takes a minute or more in software GL, and a frame takes about a second.
- **Syntax check:** copy the `<script type="module">` body out of `index.html` and run `node --check` on it.
- **Debug handle:** `window.__wd` exposes `Snap`, `Ghost`, `Sites`, `Story`, `ANIMALS`, `TREES`, `height`, `regionAt`, `DayNight`, `POND` and more.
  - To jump along the ride: `S = __wd.Snap; S.paused = true; S.t = u; S.pose(u)`, where `u` runs from 0 to 1.

## Rules from the owner

- No real-money or Robux gambling. Only in-game gold.
- Don't open pull requests unless asked.
- The owner's GPU is weak (a retina Mac that auto-drops to Low quality). Don't add per-frame GPU cost.
- Each game is its own artifact. Don't overwrite other artifacts.

## Code map

No graphify tool was available when this was written, so this map is drawn by hand from the source. If you have graphify, run it on `src/` for a fuller graph.

Both diagrams below are also saved as images, for viewers that don't draw mermaid: [docs/code-map.png](docs/code-map.png) and [docs/photo-flow.png](docs/photo-flow.png).

```mermaid
flowchart LR
  subgraph BOOT["90_main.js: boot, then the loop every frame"]
    direction TB
    B1["boot()"] --> B2["Snap.init: Sites.plan + Sites.build"]
    B2 --> B3["Story.init"] --> B4["Ghost.init"] --> B5["Snap.reset"]
    L1["loop()"] --> L2["Snap.pre: move along the rail"]
    L2 --> L3["Snap.update, Ghost.update, Sites.update"]
    L3 --> L4["Post.render"] --> L5["Snap.grab, if a shot is pending"]
  end

  subgraph ENGINE["Engine: world and rendering"]
    CORE["00_core.js<br/>NEWMAP flag, valleyHeight, valleyRim,<br/>height, waterAt, regionAt"]
    TEX["10_textures.js<br/>bark, ground, foliage atlas"]
    GEO["20_geometry.js<br/>trees, snags, bushes, ferns"]
    WORLD["30_world.js<br/>renderer, sky and stars, terrain,<br/>populate: trees, Field instancing"]
    CLUT["35_clutter.js<br/>ground debris, grass"]
    POST["80_post.js<br/>AO, light shafts, grade"]
    AUDIO["70_audio.js<br/>ambience, shutter, chimes"]
  end

  subgraph LIFE["Animals"]
    SPAWN["45_journey.js<br/>spawnAnimals: cast only"]
    ANIM["40_animals.js<br/>bodies, AI, updateAnimals"]
    ANAT["41_anatomy.js<br/>mammal sculpting"]
    SP2["42_species2.js<br/>heron, mallard and more, haunts"]
  end

  subgraph GL["Ghost Lens"]
    SNAP["59_snap.js<br/>rail ride, lens zoom, scan and rate,<br/>shoot, grab, results ledger"]
    SITES["59_sites.js<br/>route spline, Marrow House,<br/>Hollow Rest, the Deep Hollow cave"]
    GHOST["59_ghost.js<br/>17 spirits in 4 rarities, focus ring,<br/>clues, release on a good shot"]
    STORY["59_story.js<br/>letters, 5 chapters, quest line,<br/>Index (J), intro and old map (M)"]
  end

  subgraph OLD["Earlier games: kept, mostly switched off"]
    OLDF["32_caves, 33_landmarks, 46-49, 51-57,<br/>58_calm (sets CALM), 60_notebook"]
  end

  B1 --> CORE & TEX & GEO & WORLD & CLUT & SPAWN
  SPAWN --> ANIM & ANAT & SP2
  B2 --> SITES
  SNAP -- "scan finds spirits" --> GHOST
  L5 -- "onShot" --> GHOST
  GHOST -- "record" --> STORY
  STORY -- "chapter done: letter" --> STORY
  SITES -- "railY, curve" --> SNAP
  CORE -- "height, waterAt" --> SITES
  L4 --> POST
```

### How one photo works

```mermaid
sequenceDiagram
  participant P as Player
  participant S as Snap (59_snap)
  participant G as Ghost (59_ghost)
  participant St as Story (59_story)
  P->>S: hold right mouse (zoomWant = 1)
  S->>G: every frame, Ghost.update: is a spirit centred in the ring?
  G-->>G: focus rises over 1.5 s while centred
  P->>S: click, so shoot(): scan() rates the best spirit in frame
  S->>S: after Post.render, grab(): thumbnail, points
  S->>G: onShot(result)
  G-->>G: total >= 28 and focus >= 0.5, so the spirit is released (fades out)
  G->>St: record(result): album entry, then check()
  St-->>P: chapter goals met, so the next letter appears after 2.6 s
```

## Mode flags (all true in this build)

- **`CALM`** (`58_calm.js`) hides combat and the old journey.
- **`SNAP`** (`59_snap.js`) runs the rail ride instead of free walking. `updatePlayer` is skipped and the camera follows `player.pos`.
- **`NEWMAP`** (`00_core.js`) swaps the old 1 km wilderness for Ashvale. In that mode:
  - `landHeight` returns `valleyHeight`: rolling hills round the pond, with ridges starting at `valleyRim(angle)`.
  - The river, lake, marsh and sinkholes are still computed but sit about 9 km away, because much old code assumes they exist. Don't delete them.
  - Old landmarks and challenge posts are not built. Region names come from `REGIONS_NEW`.
  - 90% of trees become burnt snags, and the undergrowth is thinned.

## Gotchas

- **One ES module.** The build concatenates every file into one module, so a top-level name used in two files is a SyntaxError. File order matters for top-level `const`s.
- **Sprites need `fog: false`.** The custom fog chunk in `30_world.js` reads `transformed`, which `SpriteMaterial` doesn't have.
- **`$` is a page helper** (`getElementById`). It doesn't exist inside Playwright's `page.evaluate`.
- **Foliage doesn't block shots.** `lineBlocked` only tests terrain, so you can photograph a spirit through a bush.
- **Saved progress** lives in localStorage under `gl-save2` (story) and `gl-hi` (best score).
- **The grass clear zone (`U.clear`) is shared.** `Sites.update` puts it on the cave while the camera is within 70 m, so no grass grows through the tunnel floor. The old `Cutscene` also uses it, and `Sites.update` leaves it alone while a cutscene runs.
- **Trees, undergrowth, rocks, logs and stumps skip `CLEARINGS`.** `Sites.clearings()` adds the house, graveyard and cave in `90_main.js`, just before `populate` runs. A new site that needs open ground has to be added there.

## State at this hand-off

**Checked in headless Chromium with software GL, at night (the game's default 20:24):**

- The build loads with no page errors.
- Ashvale is enclosed by ridges. Within 200 m of the pond there are 585 burnt snags and 66 living trees.
- Region banners are right: Marrow House, Hollow Rest, The Deep Hollow, Orchard Pond, and Ashvale everywhere else.
- The story intro (three parchment pages) and the Keeper's map (M) render.
- The full photo loop works:
  - The deer, rabbit, fox and squirrel were each released with points and an epitaph, and each got an Index entry.
  - Chapter 1 completes after three pond spirits, and the chapter 2 letter ("The House on the Hill") appears.
- Screenshots of the house, graveyard, cave and lens focus ring look right.
- The cave tunnel is clear, with no trees inside the hill and no grass through the floor.

**Not checked yet:**

- Frame rate on a real GPU. That includes the owner's Mac on Low quality and how the auto-quality behaves.
- Audio. Nobody has listened to it.
- Clue capture (the lamp, the stone, the carving), chapters 2 to 5, and the White Stag unlocking.
- Web fonts (Fredoka, Caveat, Cormorant). The headless test blocked Google Fonts.
- Touch and mobile.

**Known issues:**

- Foliage doesn't block photos (see Gotchas).
- `perf-1-gpu` is not merged. Its terrain chunking and frame-time governor conflict with `perf-3-cpu`'s changes to `Field.update`, `updateClutter`, the fur LOD and the main loop.
- About 40% of the bundled JS is earlier-game code that is switched off (combat, bosses, notebook and so on). It still loads.
- The Luigi's Mansion style is only a first pass:
  - Done: warm windows, purple moonlit fog, a teal ghost tint, and a rounded font.
  - Not done: the house shape, a flashlight cone, and cartoon ghost shapes.

## Next steps

1. **Merge `perf-1-gpu` by hand.** Take its terrain chunking (`30_world.js` terrain), the `Gov` governor (in place of the old auto-quality block in `90_main.js`) and its `80_post.js` blur changes. Skip its `Field.update` and clutter edits, which `perf-3-cpu` already covers in its own way. Retest Low quality.
2. **Test on the owner's Mac.** Watch frame time on Low, and check that the governor settles.
3. **Play chapters 2 to 5.** Photograph each clue, unlock the White Stag, and read every letter.
4. **Push the Luigi's Mansion look.**
   - A chunkier, cartoon Marrow House.
   - A soft flashlight cone when the lens is up, done in CSS or a cheap screen-space pass so it adds no shadow cost.
   - Rounder cartoon ghost silhouettes.
5. **Remove the switched-off earlier-game code** from the bundle to cut load time.
6. **Optional:** make `lineBlocked` test tree trunks, so a trunk can hide a spirit.
