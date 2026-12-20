from functools import partial
from fluids.controls import rack, bridge, distributor, valve
from fluids.pressure import booster
from fluids.parts import assembly
from fluids.stations import dock, island
from fluids.filling import package

designs = dict(
    packager=package,
    unpackager=package,
    fluid_dock=dock,
    fuel_station=island,
    booster=booster,
    booster2=booster,
    pipe_rack=rack,
    pipe_cross=bridge,
    fluid_splitter=distributor,
    check_valve=valve,
    flow_valve=valve,
    flow_meter=valve,
)
BUILDERS = {name: partial(assembly, designer=f) for name, f in designs.items()}
