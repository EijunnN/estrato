# G11 · Petrochemical Revolution and Fluid Engineering

![The 28 machines of G11, each with its own silhouette](g11-machines.webp)

Find an oil deposit, pump its crude through a pipeline, split it into naphtha, fuel oil and gas, and deal with
every fraction: store it, burn it, crack it or turn it into plastic, rubber and fuel. Nothing is lost on the way and
nothing waits for you: a tower with one outlet full stops, and says which.

| | |
| --- | --- |
| ![A pumpjack on its deposit, with the refinery behind it](g11-refinery.webp) | ![An offshore platform at sunset](g11-platform.webp) |

![A train with its tank wagon at the liquid station, under the terminal's spheres, at night](g11-tank-train.webp)

## Oil deposits

Oil deposits come from the world's seed, like everything else, so worlds older than G11 have theirs too. On land they
show as a seep of dark crude with an oily sheen; offshore, as a slick on the water. After Oil Prospecting (immediately in sandbox), a scanner pulse (**V**) lifts a
column of light over every deposit within 320 m, with its distance and purity (75 %, 100 % or 150 % of a well's
nominal flow). A deposit never runs dry and takes one well.

| Well | Stands on | Crude at 100 % | Power | Outlets |
| --- | --- | ---: | ---: | ---: |
| Oil Pump Mk.1 | land deposit | 120 L/min | 90 kW | 1 |
| Drilling Derrick Mk.2 | land deposit | 480 L/min | 320 kW | 2 |
| Offshore Oil Platform | offshore deposit | 1,200 L/min | 750 kW | 4 |

The barrels of crude the G10 excavator digs are the packed form of the same crude: an unpackager pours each into a
pipe as 50 L and hands the empty container back.

## Fluids and circuits

Twelve fluids: water and gas as before, plus crude, naphtha, heavy fuel oil, refined fuel, turbofuel, lubricant,
sulfuric acid, hydrogen, oxygen and wastewater. Each has its own color in pipes, gauges, the map and the network view.

Every flange of a plant is its own circuit. A distillation tower takes crude on one flange and gives naphtha, fuel oil
and gas on three others; the pipes on each never meet, and a pipe that would mix two fluids is refused when you lay
it. Aim at a flange to pick it, or let the game take the nearest free one. Tanks, pumps and wells keep one body of
fluid behind all their flanges.

Pipes keep their capacities: Mk.1 300 L/min, Mk.2 600, Mk.3 1,200, Mk.4 2,400.

### Pressure

Wells, plants and the new tanks push their fluid 12 to 14 m above themselves. To take it higher (an upper floor, a
hill, a tank on a tower) put a pressure pump on the line: Mk.1 lifts 24 m above itself and passes 1,200 L/min with
60 kW; Mk.2 lifts 60 m and passes 2,400 L/min with 180 kW. Fluid always runs downhill freely. A machine out of reach
says **No pressure: install a pressure pump**. Water pumps, gas collectors and the first 300 L tanks push without
limit, so every network built before G11 works exactly as it did.

### Fittings

| Piece | What it does |
| --- | --- |
| Check Valve | Fluid passes from inlet to outlet and never back. |
| Flow Control Valve | Limits its line to 30–2,400 L/min, or leaves it open. |
| Fluid Distributor | One inlet, three outlets served in order: front, left, right. The next gets only what the one before cannot take. |
| Independent Pipe Crossing | Two lines cross without mixing. |
| Digital Flow Meter | Shows the real flow and the fluid of its line. |
| Multi-pipe Support | Three independent lines on one post. |

A tank fills another only through a one-way piece (a valve, a pump or a distributor): that tells which tank feeds
which. Tanks on a plain line smooth what sources and consumers do, as before.

### Storage

| Tank | Capacity | Flanges | In or out at most |
| --- | ---: | ---: | ---: |
| Fluid Tank (existing) | 300 L | 4 | 480 L/min |
| Industrial Tank | 12,000 L | 4 | 2,400 L/min |
| Large Cylindrical Tank | 60,000 L | 4 | 4,800 L/min |
| Petrochemical Terminal | 240,000 L | 6 | 9,600 L/min |

The new tanks show their level on a sight glass in their fluid's color. From their page you can lock them to one
fluid, set an alarm band (10–90 %) and drain them. The exterior screen shows fill, litres and the alarm.
A nearby logic sensor can follow the tank alarm on its channel, including both low and high levels. It chooses
an industrial tank in this mode even when a storage container is closer.

Walk up the spiral stairs to the service decks. At a tower ladder hold **Space** to climb or **C** to descend.
Use the pipe/belt selector in a plant's panel to inspect both sets of connections. An arrow points out of or
into the selected machine. On a triple rack, aim at the same ring again for the other end of that circuit.
The Codex's **Fluids** view lists sources, consumers and recipe rates for each of the twelve fluids.

A blueprint preserves exact pipe flanges and grades, valve setpoints, tank locks and alarm bands.
Pipes in older plans still choose available flanges automatically. Wells need a deposit and are placed separately.
Alternate manufacturing recipes do not add technology requirements to older kits.

### The network view

**HYDRAULIC NETWORK**, from the page of any piped machine, shows one card per circuit the machine is on: what its
sources make and could make, what its consumers ask for, what really flows, what its tanks hold, how high its
pressure reaches, its bottleneck (the pipe running at 100 %) and one word in color: NORMAL, SATURATED, SHORTFALL or
BLOCKED.

## Plants

| Plant | Power | Recipes (per minute at full power) |
| --- | ---: | --- |
| Fractional Distillation Tower | 300 kW | 120 L crude → 60 L naphtha + 40 L fuel oil + 20 L gas. Heavy: 30 + 70 + 20. |
| Cracking Plant | 260 kW | 40 L fuel oil + 20 L water → 25 L naphtha + 10 L gas + 10 L wastewater. Catalytic, with a catalyst: 40 + 20 → 40 + 10 + 10. |
| Fuel Refinery | 220 kW | 60 L naphtha → 30 L fuel. 40 L fuel + 20 L hydrogen → 25 L turbofuel + 5 L wastewater. |
| Polymer Plant | 240 kW | 30 L naphtha → 40 plastic. 20 L gas + 10 sulfur → 20 rubber. Carbon fiber. Synthetic resin. |
| Chemical Plant | 280 kW | Sulfuric acid (with or without oxygen), lubricant, catalysts, precision bearings. |
| Electrolyzer | 900 kW | 60 L water → 60 L hydrogen + 30 L oxygen. |
| Treatment Plant | 180 kW | 60 L wastewater → 50 L water + 5 sulfur; with chemical filters, 60 L + 15 sulfur. |
| Industrial Packager / Unpackager | 90 kW | 50 L of a fluid and a container ↔ one packed unit, up to 1,500 L/min. |

Industrial plastic is the industrial polymer you already made, and synthetic resin is the same resin as the mixer's:
a plant is a second, larger way to an old product. New parts: synthetic rubber, carbon fiber, insulated cable,
gaskets, reinforced composite, chemical filters, catalysts, precision bearings, rotors, stators and electric motors.

A plant stops safely when any outlet is full (**Production stopped · heavy fuel oil outlet full**) and goes on from
where it was once there is room. Store the by-product, burn it, crack it or treat it.

## Power

| Generator | Output | Burns | At full load |
| --- | ---: | --- | --- |
| Fuel Generator | 3.6 MW | fuel oil, naphtha, fuel, turbofuel | 144 L/min of fuel oil, or 90 L/min of fuel |
| Industrial Gas Turbine | 6 MW | gas, hydrogen | 600 L/min of gas |
| Combined Cycle Plant | 12 MW | any of them, plus 300 L/min of water | 200 L/min of fuel (a third less per kW) |

They burn what their network asks for, not a litre more. No recipe gives back more energy than went into it: the
hydrogen an electrolyzer makes with 900 kW is worth less than 900 kW in any generator.

## Liquids on the move

- **Containers.** A packager fills 50 L containers that ride belts, drones, trains and the Rover's trunk. Packed
  fuel and turbofuel also fuel the Rover by hand, like any solid fuel.
- **Tank wagon.** At a train station, **TANK WAGON · COUPLE / UNCOUPLE** adds a 3,000 L wagon to the train stopped
  there. A **Liquid Rail Station** within 18 m of a train station does what that station does: loading, it fills the
  wagon from its pipe; unloading, it empties the wagon into its own tank and on to its pipe. One fluid per wagon;
  what does not fit at the far end stays aboard.
- **Refuelling Station.** Fills the Rover parked beside it from its pipe. A litre in an engine is worth four in a
  boiler: refined fuel takes a Rover further than any solid fuel, and turbofuel further still.

## Research and the campaign

Ten technologies on their own page of the tree (**PETROCHEMISTRY ›** on the Tech page), hanging from *Refining and
Gases*: Oil Prospecting, Hydrocarbon Extraction, Advanced Hydraulic Engineering, Industrial Distillation, Liquid
Logistics, Advanced Polymers, Petrochemistry, Fuel Engineering, Electrochemistry and Combined Cycle Generation.

The petrochemical industry is needed to go on:

- The phase 4 cargo now also asks for 40 packed turbofuel and 40 reinforced composite.
- A new industrial project, the **Petrochemical complex**, comes after the Continental terminal (phase 4). For three
  consecutive minutes it must pump 600 L/min of crude, refine 120 L/min of fuel, make 120 plastic, 60 rubber and 30
  electric motors a minute, give 3 MW from generators fed by pipe, and keep every fluid outlet clear (no plant may
  stand with an outlet full for more than 5 seconds). Everything is measured as it is made: stock poured into a
  warehouse moves no counter.

The figures were checked against the recipes: 600 L/min of crude in five towers, two crackers, four fuel refineries,
three plants on plastic and five on rubber leave 3.3 MW worth of fuel oil, naphtha and gas to burn.

Colonies saved before G11 keep what they had certified: the new project never undoes an older one, and their
research and phases stay as they were.

## Performance

Measured on the development machine; `bun tools/petro/bench.ts` reproduces the server figures.

**Server** (machines and pipe circuits, one tick of 0.1 s; the room ticks 20 times a second, so 50 ms is the budget):

| Room | Machines | Pipes | Before G11 | After |
| --- | ---: | ---: | ---: | ---: |
| Water only (pumps, supports, turbines, tanks) | 105 | 55 | 0.13 ms | 0.12 ms |
| | 504 | 264 | 0.49 ms | 0.35 ms |
| | 1,008 | 528 | 0.87 ms | 0.49 ms |
| | 5,019 | 2,629 | 3.22 ms | 2.62 ms |
| Refinery rows | 112 | 104 | — | 0.25 ms |
| | 504 | 468 | — | 0.89 ms |
| | 1,008 | 936 | — | 1.57 ms |
| | 5,012 | 4,654 | — | 8.54 ms |

Circuits are worked out again only when a machine or a pipe comes or goes; each tick only moves fluid. The old
engine allocated about 180 kB per tick at 5,000 machines; the new one about 20 kB on the same room. Server memory
stays under 12 MB of heap at 5,000 machines.

**Historical client baseline before batching** (headless Chrome, 1600×900, frame time looking across a grid of G11 machines with a pipe between every two):

| Machines | Pipes | Frame time | JS heap |
| ---: | ---: | ---: | ---: |
| 100 | 50 | 3.2 ms | 136 MB |
| 500 | 250 | 10.1 ms | 476 MB |
| 1,000 | 500 | 20.3 ms | 859 MB |
| 5,000 | 2,500 | 89 ms | 3.1 GB |

For comparison, 1,000 machines from before G11 with no pipes took 44 ms a frame, and 1,000 G11 machines with no
pipes 18 ms: the new models carry compact LODs. Pipes are what weighs: every run is its own mesh. Keeping them
indexed in G11 cut 500 pipes from 32 ms and 1.3 GB to 20 ms and 0.86 GB.

### Distance rendering and measurements

Nearby pipework uses detailed meshes. Beyond 65 m plus half a run, the client groups simplified spans and
fluid bands into 64 m cells. It restores detail below 53 m plus half a run. At 98 m, repeated plant meshes
share draw calls in 112 m districts, returning to individual models at 85 m. These changes do not alter
collision, pipe paths or the server simulation.

Run `bun tools/petro/benchClient.ts` for a matched comparison. Each row uses the same grid of 16 m Mk.3
pipes on supports, viewed from the corner. Counts include shared geometry once, indices, instance matrices
and colors. Draw counts cover all groups before frustum culling, in one pass without shadows.

| Runs | Full detail MiB | Distance detail MiB | Full draws | Batched draws |
| ---: | ---: | ---: | ---: | ---: |
| 50 | 11.81 | 1.31 | 150 | 27 |
| 250 | 59.07 | 3.02 | 750 | 68 |
| 500 | 118.14 | 3.70 | 1,500 | 94 |
| 2,500 | 590.71 | 9.13 | 7,500 | 354 |

A separate in-game smoke test used ANGLE on Microsoft Basic Render Driver, medium quality, a 704 × 440
canvas, and client-side rows of distillers and tanks 16 m apart, one Mk.3 line per pair, 25 pairs per row.
Each short sample used 12 animation frames after 5 warmup frames. The camera looked down the rows, so
frustum and fog apply. This software renderer was already below 8 FPS on the empty world. Do not compare
these FPS to the historical Chrome measurements above. The JS heap excludes GPU resources and is sampled
without forced garbage collection. These samples preceded the last gauge and sound adjustments.

| Machines | Runs | FPS | JS heap MB |
| ---: | ---: | ---: | ---: |
| 0 | 0 | 7.7 | 96 |
| 100 | 50 | 7.4 | 102 |
| 500 | 250 | 6.7 | 113 |
| 1,000 | 500 | 5.5 | 115 |
| 5,000 | 2,500 | 2.8 | 183 |

A repeat of `bun tools/petro/bench.ts` with Bun 1.4.4 measured 9.05 ms per simulation step and 11.8 MB of
heap for 5,012 machines and 4,654 refinery pipes. This benchmark excludes networking, rendering and saves.
Dedicated GPU frame rates and sustained simultaneous multiplayer load still need hardware testing.
