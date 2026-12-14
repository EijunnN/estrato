# Development

How the code is organised and the rules it follows. Start with `bun install && bun run dev`; run `bun run check` before every commit.

## Conventions
- **Small files**: 200 lines maximum, one responsibility per file. A test (`tests/codebase.test.ts`) fails if any file goes over.
- **Strict typing**: no `any` or `as unknown as` (Biome blocks it). Network messages and events are typed end to end.
- **GLSL in dedicated modules** (`*.glsl.ts`, `*Shader.ts`) separate from the logic.

URL parameters for development: `quality=low|medium|high`, `pr=1` (max. pixel ratio), `bloom=0|1`, `aa=0|1`, `shadow=2048`, `grass=8`, `hud=0` (starts without the HUD).

## Languages (ES / EN)

The game speaks Spanish and English. A first-time visitor sees it in Spanish if their browser is set to Spanish (`es`,
`es-MX`…) and in English otherwise; the **Español | English** selector sits next to the menu title, in
Settings and in the pause menu (Esc → Settings). The change is saved in the browser and applied instantly, without reloading or
leaving the room. The ids (items, machines, recipes, technologies, phases, Blueprints) do not depend on the language: a
save works the same in both.

- `src/shared/i18n/locale.ts`: the active language (`setLocale`, `onLocale`, `detectLocale`, `withLocale`).
- `src/shared/i18n/localize.ts`: the game's tables (`ITEMS`, `MACHINES`, technologies, phases, biomes…) keep their
  Spanish text where they are defined and `localize` overlays the English by id from `i18n/catalog/en/`;
  `ITEMS.coal.name` reads in the active language.
- `src/shared/i18n/t.ts`: the phrases the rules write (`t("rules.maxCables", { name, max })`), with one text
  per language in `i18n/messages/<language>/<domain>.ts`, `{name}` values and `{n|one|many}` plurals.
- `tests/shared/i18n/`: ES ↔ EN parity (keys, values, complete tables), English with no Spanish slipping in, and no
  Spanish text in `src/shared` or `src/server` outside the translated tables and dictionaries.

**Bilingual co-op.** In a single room each player reads the server in their own language. The client says so on connecting
(`/ws?…&lang=en` and `hello.lang`) and every time it changes (`{ t: "lang" }`), online and in offline games; a client
that doesn't say so is served in Spanish.

- `Room.onText` handles each request with `withLocale(player.locale, …)`: the rejections the server writes with
  `t("works.…")` (`i18n/messages/<language>/server/`) already come out in the language of whoever asked.
- `src/server/presence/Outbox.ts`: whatever the whole room hears and that carries a phrase (Orbital Control, chat system lines,
  bot works) is written once per language with `announce(d, () => …)`; `told(p, () => …)` is for
  writing to a player outside their own request. States without text are broadcast as usual.
- The chat stores its system lines as “how to write them”, so whoever joins later reads them in their language; what
  players type is left untouched. Nothing that is saved depends on the language.
- `tests/server/i18n/` and `tests/client/i18n/live.test.ts`: two players in Spanish and English in the same room, hot language
  switching (online and offline), the door (password, name, full room) and the old client.

**Client interface.** Everything the client writes on screen comes from the dictionaries in
`i18n/messages/<language>/client/` (`screen/` lobby, pause and HUD; `holo/` the holographic terminal; `field/` machines,
orbit and Event Horizon) and changes instantly with the selector.

- `src/client/index.html` has no phrases of its own: each text is `data-t="lobby.navPlay"` (or `data-t-title`,
  `data-t-placeholder`, `data-t-aria-label`) and `src/client/i18n/dom.ts` writes it in the active language on startup and
  on every change; DOM created in code is marked with `mark(el, key)`.
- The terminal and the Canvas panels call `t()` when drawing, and `HoloMenu` redraws when the language changes. What
  is painted only once (signs, machine screens) carries the language in its change key or is repainted with
  `onLocale`. No module table stores already-translated text: it stores the key.
- `tests/client/i18n/`: the page with no text outside keys, hot DOM switching, the terminal views
  (Craft, Inventory, Tech, Guide and machine panels) in both languages, and a single vocabulary per term.

**AURA in both languages.** Her 63 lines are the `auraSay` domain of the dictionary (subtitle) and each one has
its own voice line per language: `assets/aura/<key>.mp3` in Spanish and `assets/aura/en/<key>.mp3` in English (Ava,
`en-US-AvaNeural`, with the same processing and volume as Camila). What she asks you to do on her card is the
`auraDo` domain. The voice loads the clip for the active language; if you change language while she is speaking, she goes silent and the subtitle switches
to the new language, and **U** repeats her in it. If a clip fails to load or decode, the subtitle remains.
`tests/client/aura/voice.test.ts` requires all 63 lines in both languages, one valid `.mp3` per line and language, and
no orphan clips.

All four phases are complete: I1 (shared catalog and rules), I2 (server), I3 (client interface) and
I4 (AURA with voice and subtitles). The Spanish detector sweeps `shared`, `server` and `client` with no exceptions.

## Architecture

Organized by **domain**: each folder groups a single thing (max. 8 files; if it grows, it is split into subfolders).

```
src/
  shared/                 Common client/server code (deterministic)
    net/                  protocol: JSON (events) + binary (movement); buildMsgs, droneMsgs, campaignMsgs and other per-domain messages
    campaign/             phases (4 phases: objectives, cargo, state and sanitizing), comms (Orbital Control transmissions)
    drones/               flight: drone constants, flight legs, cruise altitude, channel colors (client and server)
    trains/               catalog (items and recipes), railCurve (track mouths and Hermite curve), rails (laying rules), motion (travel profile), trackPath (route of a trip), trainState
    cables/               catenary (cable curve, closest point, ray against cable), zipline (speeds, direction, next cable at a node)
    data/                 constants, items, recipes, machines, tech, structures (data-driven registries); production/ (smelting, assembly and refining tables)
    refining/             fluids (water and gas), fluidNet (what each network carries), machines and catalog (tank, collector, refinery, reactor), radiation (uranium and reactors)
    manufacturing/        catalog (manufacturer and tier 3 and 4 parts)
    utility/              catalog (floodlight and radar towers), radar (what a radar reveals: deposits and cores at 240 m)
    chat/                 chat (lines, limits and sanitizing of what is typed)
    structures/           catalog, spots (snap points), zoop (rows of pieces), walkway (where a walkway snaps, overlaps, what supports it)
    routing/              route (layout style, square supports), straightPath (straight runs with 90° elbows)
    stacking/             stacks (heights of stacked supports, column under a point, who has something on top)
    rules/                placement (where each machine can go), wiring (cables), network (power grids), belts + beltCurve (belts), pipes (pipes), structures (modular snapping)
    util/                 math, noise (simplex), lruCache
    world/                terrain, worldgen, deposits, toxicity (toxic zones), uranium (where uranium is), dayCycle (solar clock), vegetation, ids
  server/                 Bun.serve + WebSocket pub/sub
    Room, RoomManager     authoritative co-op room (stores only changes)
    access/               RoomGate (who gets in: password, free or own name, replacing the old socket), OperatorRegistry (ownerKey → name, migration of rooms by name), roomAccess (private room, scrypt)
    state/                DepositLedger, BranchLedger, TreeLedger, CraftQueue, Inventories, GatherSystem, players
    persist/              RoomStore (SQLite), roomSave (what is saved and how it is restored) and ReportStore (player reports)
    machines/             BuildSystem (build, previews, markers, felling), WireSystem (cables and poles), MachineUse (use and dismantle), routerOps (smart splitter filters, lift direction), MachineSim + power (grid priorities: sun, fuel, batteries) + consumers (extraction, smelting)
    belts/                BeltSim (items on the belts), BeltSystem (lay, supports, remove), beltTake (pick up an item with E), beltIo (what each machine gives and accepts), routers (splitter and merger turns)
    pipes/                PipeSim (water or gas networks), fluidFlow (sources → consumers, buffer tanks), PipeSystem (lay, supports, remove)
    refining/             recipeOps (Assembler and Refinery recipes, emptying a tank)
    manufacturing/        manufacturerOps (manufacturer recipe, lock by technology)
    survival/             GearSystem (equip and store respirator, jetpack and Zipline), HazardSystem (health in the gas and radiation, fainting and return to base)
    tech/                 TechSystem (the room's research: active, hand and belt deliveries, unlocks, sandbox)
    campaign/             CampaignSystem (phases, deliveries, launch), detect (objectives read from the world), roomCampaign (Nexus = research + cargo)
    structures/           StructureSystem (place and dismantle modular pieces; compact saving)
    chat/                 ChatSystem (messages, rate limit, history, room notices, /pos)
    drones/               DroneSim (dispatch, flights, delivery, return and lossless abort), DroneSystem (mode, channel, install and remove drone), droneSave
    trains/               Railway (facade), RailNet + RailSystem (tracks, pillars, remove), TrainSim (travel, loading and unloading), trainRoutes (shortest path), trainDock (next trip), trainSave
  client/
    main.ts, Game.ts      startup and composition root (index.html, styles.css)
    app/                  persisted settings, global types
    core/                 Loop (fixed step), Input, Events, Spring
    audio/ net/ session/  procedural audio (effects, 3D machine voices), NetClient, player session + network handlers
    render/               Renderer (HDR post), Quality, Lighting, DayNight (time of day), MenuCamera, InstancePool
      sky/                sky + planets (GLSL in *.glsl.ts)
    player/               PlayerController, CameraRig, Jetpack, Zipline (hooking, sliding along the catenary, cable jumps), Flashlight, collision
      viewmodel/          arms + pickaxe: animation/ (poses, actions, sway), rig/ (models, IK)
    remote/               other players: interpolation + avatar/ (rig, animation, name)
    systems/              mining and felling, interaction (E), building, markers (T), falling trees, particles
    wires/                cable laying mode (WireMode) and its text and pole or tower type (wirePrompt)
    quick/                eyedropper, Shift+C / Shift+V, copy and paste configuration, Zipline (prompt, sound and sparks)
    scanner/              Deposit scanner (V, hold V)
    items/                item models (items.glb) for belts, icons and the 3D view
    holo/                 wrist computer: holographic panel, canvas UI, 3D view, pages/ (with tools/: pause, copy and paste, rates), map/ (tactical map), tech/ (tree, Nexus panel), guide/ (GUIDE: 11 guides; anim/ draws their animated diagrams)
    campaign/             HUD campaign card, comms band, Nexus cargo block, orbital launch (capsule, beam, audio)
    structures/           instanced meshes, shared glass, per-part collision, piece mode
    chat/                 team chat (Enter): R·I·G view, keyboard and mouse focus
    utility/              floodlight and radar towers: models, spotlight and antenna, real-light allocation, screens, page and map layer
    machines/             machine models, animation, cables, teammates' previews; fx/ smoke, dust and sparks
    belts/                belts (mesh, animated band, instanced items) and laying mode (BeltMode)
    elevation/            support height (Shift+wheel, PgUp / PgDn), legs and trestles under raised belts and pipes, multi-floor lift
    materials/            industrialMaterial (shared PBR micro-detail: roughness, panel joints and fine relief)
    pipes/                pipes (flanged mesh, stilts and rings in the fluid's color) and laying mode (PipeMode)
    refining/             model parts, effects (rotor, sight glass, Cherenkov core), screens and pages of tank, collector, refinery and reactor
    manufacturing/        model parts, arc-welding arm, manufacturer page
    drones/               Drones (interpolation of flights and drones on their platform), DroneView (rotors, container, lights and halos), droneAudio (3D buzz), dronePanel (port page)
    trains/               Railway; track/ (tracks with instanced sleepers, pillar legs, RailMode), cars/ (Trains, TrainView with bogies and headlights, trainAudio, Boarding), ui/ (station page and screen, map)
    character/            suit: Blender parts, suit material, wrist screen
    ui/                   hud/, compass/ (compass), menu/, styles/, dom
    world/                WorldScene + streaming/ terrain/ physics/ rock/ vegetation/ groundcover/ models/ deposits/ grass/ water/ hazards/ (toxic gas)
tests/                    codebase (size/structure), shared/, server/, assets/ (glb), support/
deploy/                   systemd (estrato.service), Caddyfile, Caddyfile.docker and nginx.conf
Dockerfile                server image (Bun, data in the /app/data volume); docker-compose.yml with optional Caddy
tools/blender/            model and atlas generator (Python inside Blender)
  character/              first- and third-person suit → assets/character/character.glb
  structures/             foundation and footings, ramp, walkway, walls (plain, door, window, belt pass-through, pipe pass-through), column, industrial roof and skylight (glass shared with the window) → assets/structures/structures.glb
  machines/               Extractor, Generator, Pole, Smelter, Storage, Belt Support, Splitter, Merger, Assembler, Water Pump, Steam Turbine, Pipe Support, Research Nexus, Smart Splitter (smart_splitter.py), Belt Lift (lift.py), Solar Panel (solar.py), Battery (battery.py) and Drone Port (drone_port.py), High-Voltage Tower (power_tower.py), Train Station (train_station.py), Rail Pillar (rail_pillar.py), Fluid Tank (fluid_tank.py), Gas Collector (gas_collector.py), Refinery (refinery.py), Nuclear Reactor (reactor.py), Manufacturer (manufacturer.py), Floodlight Tower (floodlight.py) and Radar Tower (radar_tower.py), plus the parts of the Cargo Drone (../drone_model.py) and the train (../train_model.py: locomotive with emissive headlights and a cyan pantograph, wagon with a cargo stripe, bogie) → assets/machines/machines.glb
  items/                  ore, coal, ingot, logs, branches, cable and belt (models.py); copper, copper ingot, beam, circuit, pipe and Belt Mk2 (metals.py); titanium, titanium ingot, respirator, energy cell, jetpack, Zipline and Cargo Drone (survival.py, with drone_model.py); track and train (trains.py); uranium ore, polymer and fuel rod (refining.py); Heavy Frame, Quantum Processor, Orbital Module and Propulsion Core (manufacturing.py) → assets/items/items.glb
```

### Regenerating the models

`assets/world/world.glb` (all the meshes) and `assets/world/foliage.webp` (leaf and flower atlas) come from `tools/blender/` and are regenerated with Blender (tested with 5.3) in headless mode, in about 5 s:

```bash
blender -b -P tools/blender/build.py                      # writes assets/world/
blender -b -P tools/blender/build.py -- --preview <dir>   # also renders previews (EEVEE)
```

| File | What it defines |
|---|---|
| `trees.py` | tree recipes (seeds, heights, branches, leaf count) |
| `rocks.py` | sculpting and painting of the 4 rocks |
| `props.py` | branch piles, ferns, tall grass, flowers and glowing mushrooms |
| `atlas.py` | leaves, fronds, blades and flowers modeled flat and rendered to the atlas |
| `common.py` | shared parts: skeleton with Skin, cards, lathes, ray-traced AO, decimation |
| `preview.py` | check renders |

The character and the machines use a kit of hard-surface parts (`tools/blender/kit.py`: bevels, lathes, shells, AO) and per-vertex attributes read by the suit material (player color tint, brightness, roughness, metal):

```bash
blender -b -P tools/blender/character/build.py -- [--preview <dir>]
blender -b -P tools/blender/machines/build.py -- [--preview <dir>]
blender -b -P tools/blender/items/build.py -- [--preview <dir>]
blender -b -P tools/blender/structures/build.py -- [--preview <dir>]
```

The game looks up meshes by name (`<type>_<variant>_lod<n>[_<part>]`); `tests/assets/worldModels.test.ts` fails if any is missing. If you change the number of variants, update `VARIANTS` in `src/client/world/models/modelLibrary.ts`.

### Performance decisions
- Fixed simulation step + interpolated rendering: stable physics at any Hz.
- Foundations, ramps and walls: one instanced mesh per model (4 draw calls for hundreds of pieces), rebuilt only when they change.
- Grass: a single instanced draw call; it wraps toroidally around the camera in the vertex shader and reads heights from a texture → zero CPU work per frame.
- Viewmodel: depth compression in the vertex shader → it never clips through walls, with no extra pass.
- Post in a single fused pass (bloom + tonemapping + vignette) on a half-float buffer.
- Dynamic resolution: lowers the scale if the frame exceeds ~19 ms and recovers it with margin.
- Network: binary movement at 20 Hz, broadcast with Bun's native pub/sub, interpolation with an estimated server clock.
