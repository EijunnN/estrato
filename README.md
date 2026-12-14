<h1 align="center">Estrato</h1>

<p align="center">
  <strong>A first-person, co-op factory-building game that runs in your browser.</strong><br>
  Mine, automate and build your way from a pickaxe to an orbital station — alone or with up to 8 players.
</p>

<p align="center">
  <a href="https://estrato.nomatch.dev"><strong>▶ Play now</strong></a> ·
  <a href="docs/GAMEPLAY.md">Gameplay reference</a> ·
  <a href="docs/DEVELOPMENT.md">Development</a> ·
  <a href="docs/DEPLOYMENT.md">Self-hosting</a>
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg">
  <img alt="Runtime: Bun" src="https://img.shields.io/badge/runtime-Bun-black.svg">
  <img alt="Rendering: Three.js" src="https://img.shields.io/badge/rendering-Three.js-black.svg">
  <img alt="Languages: English and Spanish" src="https://img.shields.io/badge/languages-EN%20%7C%20ES-brightgreen.svg">
</p>

![An Estrato colony at dusk: smelters, refineries and reactors on foundations, belts carrying ingots and circuits, and the singularity's accretion disc filling the sky](docs/cover.webp)

## What is Estrato?

You land on a planet orbiting a black hole with a suit, a pickaxe and an assistant called AURA. You mine ore by hand, then build the machines that do it for you: extractors, smelters, belts, power grids, refineries, trains, drones. The factory grows until it can launch an orbital station, and from there the colony reaches for the singularity itself.

There is nothing to install. Open the link, pick a name and you are in the world; send the room link to a friend and they are standing next to you.

## Features

- **Co-op from the first minute.** Up to 8 players share a room. The server is authoritative, rooms save themselves, and a room can be private with a password.
- **A real factory game.** 48 machines, 125 items and 22 technologies: belts and lifts, splitters and filters, pipes and fluids, power grids with batteries and high voltage, trains, cargo drones, construction bots and blueprints you can stamp and share.
- **A campaign with an ending, and a lot after it.** Four phases take you from the first smelter to orbit. Then come quantum manufacturing, fusion and antimatter, gravity engineering, a walkable orbital station and Project Event Horizon.
- **AURA, a voiced guide.** The suit assistant walks new players through their first automated line with spoken lines, subtitles and markers in the visor. Switch it to tips only, or off.
- **An infinite procedural world.** Four biomes, a day and night cycle, toxic zones that need a respirator, gravity anomalies, and a black hole lensing the sky.
- **English and Spanish.** The whole game, AURA's voice included, in both languages. In a mixed room each player reads and hears their own, and the language switches live.
- **Play offline too.** A local mode runs the world inside your browser, with saves you can export and import.

## Screenshots

| | |
|---|---|
| ![The colony from above by day: rows of smelters, assemblers, refineries and reactors on a foundation slab beside a lake](docs/factory.webp) | ![Belts at ground level carrying copper ingots and circuits past running smelters](docs/belts.webp) |
| The colony from above. | Belts, a gravity conduit and smelters. |
| ![First steps with AURA: the suit panel, a compass with deposits, the phase 1 objectives and the pickaxe in hand](docs/aura.webp) | ![The wrist computer open on Craft: categories, blueprints and a holographic view of the extractor](docs/rig.webp) |
| Starting out with AURA. | The R·I·G wrist computer (**Q**). |
| ![The orbital station above the planet, with solar panels and a docking ring](docs/orbit.webp) | ![Inside the station: the central corridor toward the observatory](docs/station.webp) |
| The orbital station, on EVA. | Its interior, in microgravity. |

![The same colony at night, lit under the accretion disc](docs/cover-night.webp)

All screenshots are from the current game at 1920×1080 on high quality.

## Play

**In the browser:** [estrato.nomatch.dev](https://estrato.nomatch.dev). A recent desktop browser with WebGL 2 is all you need; a mouse is recommended.

**On your machine:** you need [Bun](https://bun.sh) 1.4 or newer.

```bash
git clone https://github.com/EijunnN/estrato.git
cd estrato
bun install
bun run dev          # http://localhost:3000
```

To play together on a local network, open `http://<your-ip>:3000/?room=my-room` on each machine. Add `&sandbox=1` to start a new room with every recipe unlocked.

### Controls

| Key | Action |
|---|---|
| **W A S D** · **Shift** · **Space** · **Ctrl** | Move · run · jump (fly, with a jetpack) · crouch |
| **Click** | Mine, chop, place |
| **E** | Open a machine, pick up, board |
| **Q** | Wrist computer: craft, inventory, gear |
| **M** · **K** · **G** · **B** | Map · technologies · guide · blueprints |
| **V** | Scan for deposits |
| **R** · **T** · **X** | Rotate · alternate mode · dismantle (while building) |
| **U** | Repeat AURA's last hint |
| **Esc** | Pause, settings, report a problem |

The full list, with every building mode, is in the [gameplay reference](docs/GAMEPLAY.md#controls).

## Under the hood

- **TypeScript end to end**, strict, with no `any`: client, server and the rules they share.
- **Bun** serves the client, the assets, the API and the WebSocket from a single process; saves go to SQLite.
- **Three.js with custom shaders** for terrain, sky, the lensed black hole, holograms and machines.
- **Authoritative server.** The client predicts and draws; every change to the world is validated server-side. Movement is binary at 20 Hz.
- **Procedural assets.** Models are generated by Python scripts running in Blender, not edited by hand.
- **Kept small on purpose.** No file is longer than 200 lines and no folder holds more than 8, enforced by a test, alongside 700+ others that run on every check.

```bash
bun run check        # strict TypeScript + Biome + the whole test suite
```

## Documentation

| | |
|---|---|
| [Gameplay reference](docs/GAMEPLAY.md) | Controls, the campaign and what follows it, every mechanic, the world |
| [Industrial Revolution](docs/INDUSTRY.md) | The room-wide production contracts that follow the campaign |
| [Development](docs/DEVELOPMENT.md) | Conventions, architecture, the two-language system, models, performance |
| [Deployment](docs/DEPLOYMENT.md) | Docker or systemd, how deploys reach connected players, player reports |
| [Contributing](CONTRIBUTING.md) | How to send a change |

## Contributing

Contributions are welcome: code, models, ideas and bug reports. Read [CONTRIBUTING.md](CONTRIBUTING.md) to get started, and use the **Report** button in the game or a GitHub issue to tell us what broke.

## License

Estrato is released under the [MIT license](LICENSE).
