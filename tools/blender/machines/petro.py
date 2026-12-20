"""The machines of G11 (petrochemistry and fluid engineering) and the tank wagon.

    blender -b -P tools/blender/machines/petro.py -- [--only a,b] [--shots <dir>] [--sheet <png>] [--no-export]

Writes assets/machines/petro.glb: for each machine `<type>_body` (and `<type>_body_lod1` when heavy), plus the parts
its socket module lists (`_rotor` around its own origin, `_lamp`, `_level`), and `train_tanker` / `train_tanker_fill`.
Sockets come from the generated modules beside this file (tools/petro/ports.ts): never typed here.
"""
import os
import sys
import time

import bpy

here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [here, os.path.dirname(here)]

from common import decimate_to, tris  # noqa: E402
from compact import pack_surface  # noqa: E402
from kit import export_glb  # noqa: E402

import petro_fittings  # noqa: E402
import petro_plants  # noqa: E402
import petro_plants2  # noqa: E402
import petro_power  # noqa: E402
import petro_tanker  # noqa: E402
import petro_tanks  # noqa: E402
import petro_wells  # noqa: E402

BUILDERS = {}
for module in (petro_wells, petro_plants, petro_plants2, petro_power, petro_tanks, petro_fittings):
    BUILDERS.update(module.BUILDERS)

NAMES = [
    "oil_pump", "oil_derrick", "oil_platform", "distiller", "cracker", "fuel_refinery", "polymer_plant",
    "chem_plant", "electrolyzer", "treatment", "packager", "unpackager", "fuel_gen", "gas_turbine", "combined",
    "tank2", "tank3", "tank4", "booster", "booster2", "check_valve", "flow_valve", "fluid_splitter", "pipe_cross",
    "flow_meter", "pipe_rack", "fluid_dock", "fuel_station",
]


def lod(obj):
    low = obj.copy()
    low.name = obj.name + "_lod1"
    low.data = obj.data.copy()
    bpy.context.collection.objects.link(low)
    decimate_to(low, int(tris(obj) * 0.24), low.name)
    return low


def build(name):
    mod = __import__(name)
    parts = BUILDERS[name](mod)
    out = []
    for key in ("body", "rotor", "lamp", "level"):
        want = f"{name}_{key}" in mod.PARTS
        if want != (key in parts):
            raise SystemExit(f"{name}: part '{key}' {'missing' if want else 'not in the socket module'}")
        if not want:
            continue
        k = parts[key]
        obj = k.build(f"{name}_{key}", 0.5 if key == "body" else 0.15 if key == "rotor" else 0, rays=6 if key == "body" else 4)
        out.append(obj)
        if key == "body" and tris(obj) > 2500:
            low = lod(obj)
            print(f"LOD {low.name}: {tris(low)}/{tris(obj)}")
    return out


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opt = lambda flag: args[args.index(flag) + 1] if flag in args else None  # noqa: E731
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    names = opt("--only").split(",") if opt("--only") else NAMES
    built = {}
    for name in names:
        t1 = time.time()
        built[name] = build(name)
        print(f"  {name:<16} {' '.join(f'{o.name.split(name)[1]}={tris(o)}' for o in built[name])}  ({time.time() - t1:.1f}s)")
    if not opt("--only"):
        for o in petro_tanker.build_parts():
            print(f"  {o.name:<16} {tris(o)}")
    if "--no-export" not in args and not opt("--only"):
        path = os.path.normpath(os.path.join(here, "../../../assets/machines/petro.glb"))
        export_glb(path)
        pack_surface(path)
        print(f"wrote {path} ({os.path.getsize(path) / 1e6:.2f} MB) in {time.time() - t0:.1f}s")
    if opt("--shots") or opt("--sheet"):
        import petro_sheet

        if opt("--shots"):
            petro_sheet.shots(opt("--shots"), names, built)
        if opt("--sheet"):
            petro_sheet.sheet(opt("--sheet"), names, built)


main()
