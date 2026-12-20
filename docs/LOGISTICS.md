# Continental logistics · G12

## Start a route

Build and power two train stations. Set one to load and one to unload on the same line. Feed the first by belt and take goods from the second. Open **ATLAS** at the loading station.

- **Rail** — Connect the rails and deploy an electric train. AUTO finds an available stop. Cycle the destination to pin a specific opposite-mode station. Each station can schedule a 3, 15 or 30 second dwell after transfer. Priority settles competing departure requests. Signals reserve the entire journey, including shared junctions and crossings at grade. A passing loop with independent approaches helps avoid conflicts.
- **Road** — Select a specific destination 24–480 m away with a clear direct corridor. Bring a Titan and one concrete per started 4 m. The road follows the terrain automatically. The truck takes up to 180 units and returns empty. A full destination holds the remaining goods on board. Remove the empty route before reassigning either endpoint. Changing the rail destination leaves the existing road intact.
- **Map** — Open ATLAS on the tactical map. The seven highest-risk stations appear first. Watch the red signals, storage percentages and delivered truck totals. The truck counter belongs to its route.

## Upgrade a corridor

Each extra Atlas wagon adds 300 units up to 900. A second locomotive increases speed by 15% and doubles transfer speed. Attach modules to a stopped train. Installing a Mk3 warehouse adds a gantry, raises station storage from 600 to 3,600 and doubles transfer speed again. Empty excess cargo before removing modules.

Mk3, Mk4 and Mk5 belts move 360, 600 and 900 units per minute. Research trains, polymers and electrochemistry respectively. Smart splitters weight equivalent outputs by belt speed when an advanced belt is connected. Lifts reach eight floors.

## Phase 7

The continental project requires four consecutive qualifying minutes with 38 operating machines and output of 30 motors, 72 steel beams, 48 circuits and 60 rubber per minute. Deliver 1,200 units by train over at least 120 m, 540 by road over at least 80 m and 180 by drone over at least 60 m. Submit 100 motors, 80 composites and 60 heavy frames.

Version 26 saves station settings, truck cargo and travel progress, train modules and dwell. Earlier saves with shipyard work already underway or later certifications keep that progress. The original gravity conduit retains its saved tier ID.

## Clearance and traffic

Extra cars follow the connected track behind the station, including curves. At a switch the oldest continuation wins. The server reserves those track sections against conflicting journeys and dismantling. Where the track ends short, the client displays a temporary supported extension for the remaining length. This extension is scenery attached to the consist, not a routable rail or a permanent building reservation. Leave 7.5 m clear behind the platform per extra wagon, tanker or second locomotive.

![Atlas at a short terminal](g12-capturas/anden-corto.png)

New Titan roads check machinery, standing trees, structures, existing roads and tracks before charging. Buildings and rails placed later also check the road profile. Elevated rail crossings need clearance above the truck.

## Reproducing the logistics benchmark

Run `bun tools/freight/bench.ts`. After 200 warmup ticks it measures 1,000 server logistics ticks at 20 Hz, with synchronized departures, powered stations, independent 128 m routes and three rail sections per train. It checks delivery to every destination. A local run with 10,000 unrelated storage buildings, 100 trains and 100 trucks measured 0.42 ms median, 1.65 ms p95 and 31.60 ms peak. This excludes production, power, network transport and client rendering. Timings depend on hardware and route topology.

## Heavy fleet and timetables · G13

Open a powered train station with **E → ATLAS → Heavy fleet / Timetable**. One station can run a train, one paved road and one independent heavy service. They share the station inventory. Use separate loading stations if their cargo must stay separate.

| Service | Installation | Capacity | Operation |
|---|---|---|---|
| Titan X | 1 Titan | 180 items | Record a terrain route up to 960 m. Travels at 10 m/s. |
| Titan tanker | Add a tank wagon to an empty paved Titan route | 1,200 L | Install a powered fluid dock within 18 m of each station. One fluid per load. |
| Condor VTOL | 4 drones, 6 heavy frames, 8 motors | 480 items | Select a same-line unloading station up to 1,800 m away. Cruise speed 38 m/s. |
| Mole | 1 Titan, 1 extractor, 2 drones | 90 ore | Flies to the nearest deposit 12–240 m away, drills at 2 items/s and returns to its loading station. |

**Recording.** Start at the loading station. Walk or drive along open terrain, then choose Record / Finish at a same-line unloading station. Repeat at the origin to cancel. The server samples the operator every 7 m and checks the trace before charging. A trace expires after ten minutes, death, disconnect or more than 150 samples. Finished traces persist. A recorded track has no paved surface.

**Energy.** Titan X, Condor and Mole charge at the source for 4 seconds plus 1 second per 80 m. A powered fuel station within 18 m can spend one litre to skip the wait. Fit one antigravity core to either aircraft for 70% more speed.

**Operations.** Pause prevents the next dispatch and calls a mining vehicle back after its current pass. Vehicles retain cargo that cannot be delivered. Retrieve an empty service to recover its parts. Remove the empty tanker module before removing its road. The tactical map shows the route, moving marker and delivery total.

**Rail.** Cycle the destination and use Stop ± to add or remove up to six alternating destinations of the opposite mode. Choose AUTO and press Stop ± to clear the list. The leftmost destination is next. A successful departure rotates the queue. The interval button cycles between immediate, 30 and 60 seconds minimum between departures from that station. Dwell and block reservations still apply. The setting is relative to simulation time.

All data is optional within v26 station records. Unfinished recordings are session-only. No campaign requirements changed.
