"""EEVEE previews of the machines at game size (status parts lit as if running), with a 1.68 m eye-height marker."""

import math
import os

import bpy

import assembler
import bot_model
import capsule_model
import drone_model
import logic_sensor
import power_switch
import roboport
import sign_panel
import solar
import pump
import turbine
import extractor
import fluid_tank
import gas_collector
import generator
import manufacturer
import reactor
import refinery
import smelter
import storage
import train_model
import train_station
from kit import M, Part, at, cyl
from preview import place, setup_scene, shoot, suit_material

EXTRACTOR = (0.0, 0.0)
GENERATOR = (8.0, 1.0)
POLE = (-7.0, 0.0)
SMELTER = (0.0, 10.0)
STORAGE = (8.5, 11.0)
ASSEMBLER = (-17.0, 4.0)
PUMP = (-18.0, -10.0)
TURBINE = (-6.0, -12.0)
NEXUS = (14.0, 8.0)
SOLAR = (-26.0, 14.0)
BATTERY = (-21.0, 15.0)
DRONE_PORT = (30.0, 0.0)
TOWER = (36.0, -14.0)
STATION = (0.0, -45.0)
PILLAR = (22.0, -45.0)
PILLAR_Y = 6.0  # the pillar stands 6 m above the ground, its leg stretched down to it
TRAIN = (40.0, -45.0)
FLUID_TANK = (-40.0, 70.0)  # the refining line, well away from the rest
GAS_COLLECTOR = (-20.0, 70.0)
REFINERY = (0.0, 70.0)
REACTOR = (25.0, 70.0)
MANUFACTURER = (50.0, 70.0)
ROBOPORT = (80.0, 70.0)  # the late game: robotics tower, logic parts, the capsule wreck
LOGIC_SENSOR = (87.0, 73.0)
POWER_SWITCH = (90.0, 73.0)
SIGN_PANEL = (94.5, 73.0)
CAPSULE = (104.0, 70.0)


def scaled(module, x, y, z):
    sx, sy, sz = module.SCALE
    return x * sx, y * sy, z * sz


def player_marker():
    """A 1.68 m post (eye height of the player) to judge the scale."""
    p = Part()
    p.add(cyl(0.18, 0.18, 1.68, at(0, 0.84, 0), segs=12), M["hazard"])
    return p.build("eye_marker", 0)


def preview_track(z0, z1):
    """The game's code-generated rails (same profile as the station's own track) for the previews."""
    p = Part()
    train_station.track(p, z0, z1, lo=True)
    return p.build("preview_track", 0)


def place_train(parts, mat, x, y, z_loco, wagons=1):
    """A locomotive and its wagons coupled behind it (toward -Z) on bogies, rail heads at y."""
    place(parts["train_loco"], at(x, y, z_loco), mat)
    place(parts["train_loco_lights"], at(x, y, z_loco), mat)
    for bz in train_model.LOCO_BOGIES:
        place(parts["train_bogie"], at(x, y, z_loco + bz), mat)
    z = z_loco - train_model.LOCO_COUPLER
    for k in range(wagons):
        z -= train_model.WAGON_COUPLER
        place(parts["train_wagon"], at(x, y, z), mat)
        fill = 0.35 + 0.5 * k  # the gauge scaled along z from its rear end
        place(parts["train_wagon_fill"], at(x, y, z + train_model.FILL_Z0) @ at(s=(1, 1, fill)) @ at(z=-train_model.FILL_Z0), mat)
        for bz in train_model.WAGON_BOGIES:
            place(parts["train_bogie"], at(x, y, z + bz), mat)
        z -= train_model.WAGON_COUPLER


def place_bot(parts, mat, x, y, z, yaw=0.0):
    f = at(x, y, z, ry=yaw)
    place(parts["constructor_bot_body"], f, mat)
    for k, r in enumerate(bot_model.ROTORS):
        place(parts["constructor_bot_rotor"], f @ at(*r, ry=0.7 * k), mat)


def place_late(parts, mat):
    """The robotics tower with a few bots about, the logic sensor, the power switch (one closed, one open), the LED
    panel and the capsule wreck (one shut, one with its hatch up); returns their shots."""
    rx, rz = ROBOPORT
    for name in ("roboport_body", "roboport_lamp", "roboport_screen"):
        place(parts[name], at(rx, 0, rz), mat)
    place(parts["roboport_ring"], at(rx + roboport.RING[0], roboport.RING[1], rz + roboport.RING[2], ry=0.3), mat)
    place_bot(parts, mat, rx + roboport.DOCK[0], roboport.DOCK[1], rz + roboport.DOCK[2])
    place_bot(parts, mat, rx + 2.6, 4.4, rz + 3.2, 0.6)
    place_bot(parts, mat, rx + 3.2, 0.0, rz + 2.2, -0.4)
    a, y = roboport.BAYS[0]
    place_bot(parts, mat, rx + math.sin(a) * 1.0, y - 0.45, rz + math.cos(a) * 1.0, a)
    place(player_marker(), at(rx + 2.9, 0, rz + 1.2), mat)
    lx, lz = LOGIC_SENSOR
    for name in ("logic_sensor_body", "logic_sensor_lamp"):
        place(parts[name], at(lx, 0, lz), mat)
    place(player_marker(), at(lx - 1.1, 0, lz), mat)
    wx, wz = POWER_SWITCH
    for k, turn in enumerate((0.0, -1.0)):
        x = wx + k * 2.0
        for name in ("power_switch_body", "power_switch_lamp"):
            place(parts[name], at(x, 0, wz), mat)
        hx, hy, hz = power_switch.LEVER
        place(parts["power_switch_lever"], at(x + hx, hy, wz + hz, rx=turn), mat)
    gx, gz = SIGN_PANEL
    for name in ("sign_panel_body", "sign_panel_screen"):
        place(parts[name], at(gx + 2.0, 0, gz), mat)
    place(player_marker(), at(gx + 4.0, 0, gz + 0.3), mat)
    cx, cz = CAPSULE
    for k, turn in enumerate((0.0, -1.9)):
        x = cx + k * 6.0
        for name in ("capsule_body", "capsule_beacon"):
            place(parts[name], at(x, 0, cz), mat)
        hx, hy, hz = capsule_model.HATCH
        place(parts["capsule_hatch"], at(x + hx, hy, cz + hz, rx=turn), mat)
    place(player_marker(), at(cx + 2.6, 0, cz + 0.4), mat)
    return {
        "roboport": ((rx + 9.0, 6.0, rz + 13.0), (rx, 4.4, rz), 35, (1100, 1300)),
        "roboport_back": ((rx - 10.0, 9.0, rz - 10.0), (rx, 4.6, rz), 35, (1100, 1300)),
        "roboport_top": ((rx + 4.0, 12.5, rz + 5.5), (rx, 7.6, rz), 35, (1200, 1000)),
        "roboport_cabinet": ((rx + 1.5, 1.9, rz + 7.0), (rx, 1.9, rz + 1.5), 35, (1200, 900)),
        "roboport_far": ((rx + 22.0, 5.0, rz + 30.0), (rx, 4.5, rz), 50, (1000, 900)),
        "bot": ((rx + 3.9, 0.55, rz + 3.3), (rx + 3.2, 0.15, rz + 2.2), 40, (1100, 900)),
        "bot_top": ((rx + 3.5, 1.3, rz + 2.9), (rx + 3.2, 0.15, rz + 2.2), 40, (1100, 900)),
        "logic_sensor": ((lx + 1.6, 1.9, lz + 3.6), (lx, 1.25, lz), 40, (900, 1200)),
        "logic_sensor_back": ((lx - 2.4, 2.4, lz - 2.8), (lx, 1.3, lz), 40, (900, 1200)),
        "power_switch": ((wx + 2.6, 2.0, wz + 5.0), (wx + 1.0, 1.4, wz), 40, (1300, 1000)),
        "power_switch_side": ((wx + 5.6, 2.6, wz + 2.0), (wx + 1.6, 1.4, wz), 40, (1200, 1000)),
        "power_switch_back": ((wx - 2.5, 3.0, wz - 4.0), (wx + 1.0, 1.4, wz), 40, (1300, 1000)),
        "sign_panel": ((gx + 3.8, 2.0, gz + 6.5), (gx + 2.0, 1.8, gz), 40, (1200, 1000)),
        "sign_panel_back": ((gx - 0.5, 2.6, gz - 5.5), (gx + 2.0, 1.7, gz), 40, (1200, 1000)),
        "capsule": ((cx + 4.5, 2.4, cz + 8.5), (cx + 3.0, 1.0, cz), 35, (1500, 900)),
        "capsule_side": ((cx + 13.5, 2.2, cz + 1.5), (cx + 4.0, 0.9, cz), 35, (1400, 900)),
        "capsule_back": ((cx - 3.0, 3.2, cz - 8.0), (cx + 3.0, 1.0, cz), 35, (1500, 900)),
        "capsule_bay": ((cx + 6.6, 1.7, cz + 4.2), (cx + 6.0, 0.9, cz + 1.6), 35, (1100, 900)),
        "late_far": ((rx + 14.0, 7.0, rz + 42.0), (rx + 13.0, 3.0, rz), 35, (1700, 800)),
    }


def render(directory, parts):
    os.makedirs(directory, exist_ok=True)
    scene, cam = setup_scene()
    mat = suit_material()
    for o in parts.values():
        o.hide_render = True
    ex, ez = EXTRACTOR
    for name in ("extractor_base", "extractor_drill", "extractor_head", "extractor_beacon"):
        place(parts[name], at(ex, 0, ez), mat)
    place(parts["extractor_fill"], at(ex, 0.55 * extractor.SCALE[1], ez, s=(1, 0.6, 1)), mat)
    gx, gz = GENERATOR
    for name in ("generator_body", "generator_fire", "generator_coils"):
        place(parts[name], at(gx, 0, gz), mat)
    fx, fy, fz = scaled(generator, *generator.FLYWHEEL)
    place(parts["generator_flywheel"], at(gx + fx, fy, gz + fz), mat)
    for name in ("pole_body", "pole_lamp"):
        place(parts[name], at(POLE[0], 0, POLE[1]), mat)
    sx, sz = SMELTER
    for name in ("smelter_body", "smelter_core", "smelter_lamp"):
        place(parts[name], at(sx, 0, sz), mat)
    fx, fy, fz = scaled(smelter, *smelter.FAN)
    place(parts["smelter_fan"], at(sx + fx, fy, sz + fz), mat)
    tx, tz = STORAGE
    place(parts["storage_body"], at(tx, 0, tz), mat)
    place(parts["storage_fill"], at(tx, storage.FILL_Y * storage.SCALE[1], tz, s=(1, 0.55, 1)), mat)
    for name, (x, z) in (("extractor_screen", EXTRACTOR), ("generator_screen", GENERATOR), ("smelter_screen", SMELTER), ("storage_screen", STORAGE)):
        place(parts[name], at(x, 0, z), mat)
    for z in (16.0, 17.2):
        place(parts["support_body"], at(4.0, 0, z), mat)
    for name in ("splitter_body", "splitter_rotor"):
        place(parts[name], at(-6.0, 0, 13.0), mat)
    place(parts["merger_body"], at(-6.0, 0, 18.0), mat)
    ax, az = ASSEMBLER
    for name in (k for k in parts if k.startswith("assembler_") and k not in ("assembler_press", "assembler_glass")):
        place(parts[name], at(ax, 0, az), mat)
    place(parts["assembler_press"], at(ax, -0.15, az), mat)  # mid-strike
    px, pz = PUMP
    for name in ("pump_body", "pump_lamp", "pump_screen"):
        place(parts[name], at(px, 0, pz), mat)
    place(parts["pump_rotor"], at(px + pump.ROTOR[0], pump.ROTOR[1], pz + pump.ROTOR[2]), mat)
    ux, uz = TURBINE
    for name in ("turbine_body", "turbine_lamp", "turbine_screen"):
        place(parts[name], at(ux, 0, uz), mat)
    place(parts["turbine_rotor"], at(ux + turbine.ROTOR[0], turbine.ROTOR[1], uz + turbine.ROTOR[2]), mat)
    for x, z in ((-12.5, -11.2), (-12.5, -6.0)):
        place(parts["pipe_support_body"], at(x, 0, z), mat)
    nx, nz = NEXUS
    for name in ("nexus_body", "nexus_lamp", "nexus_screen", "nexus_crystal", "nexus_flux"):
        place(parts[name], at(nx, 0, nz), mat)
    place(parts["nexus_ring"], at(nx, 0, nz, ry=0.3), mat)
    place(parts["smart_splitter_body"], at(14.0, 0, 24.0), mat)
    for name in ("lift_body", "lift_belt", "lift_lamp"):
        place(parts[name], at(18.0, 0, 24.0), mat)
    lx, lz = SOLAR
    for name in ("solar_body", "solar_lamp", "solar_screen"):
        place(parts[name], at(lx, 0, lz), mat)
    place(parts["solar_panel"], at(lx + solar.PIVOT[0], solar.PIVOT[1], lz + solar.PIVOT[2], rx=0.6), mat)
    bx, bz = BATTERY
    for name in ("battery_body", "battery_lamp", "battery_screen"):
        place(parts[name], at(bx, 0, bz), mat)
    place(parts["battery_fill"], at(bx, 0.55, bz, s=(1, 0.7, 1)), mat)
    place(player_marker(), at(bx + 1.6, 0, bz + 1.2), mat)
    dx, dz = DRONE_PORT
    for name in ("drone_port_body", "drone_port_lamp", "drone_port_screen"):
        place(parts[name], at(dx, 0, dz), mat)
    for k, (x, y, z, pod) in enumerate(((dx, 1.2, dz, True), (dx + 3.0, 4.5, dz + 6.0, False))):
        for name in ("drone_body", "drone_lights") + (("drone_pod",) if pod else ()):
            place(parts[name], at(x, y, z, ry=0.5 * k), mat)
        for rx, ry, rz in drone_model.ROTORS:
            place(parts["drone_rotor"], at(x + rx, y + ry, z + rz, ry=rx * rz), mat)
    place(player_marker(), at(dx + 3.4, 0, dz + 2.5), mat)
    for name in ("power_tower_body", "power_tower_insulators"):
        place(parts[name], at(TOWER[0], 0, TOWER[1]), mat)
    place(player_marker(), at(TOWER[0] + 2.6, 0, TOWER[1] + 1.5), mat)
    # the railway: a station with a train in it, a pillar carrying the track 6 m up, a train on open track
    rx, rz = STATION
    for name in ("train_station_body", "train_station_lamp", "train_station_screen"):
        place(parts[name], at(rx, 0, rz), mat)
    ry = train_station.RAIL_Y
    for z0, z1 in ((-25.0, -7.5), (7.5, 25.0)):
        place(preview_track(z0, z1), at(rx, 0, rz), mat)
    place_train(parts, mat, rx, ry, rz + 3.8, wagons=2)
    place(player_marker(), at(rx + 3.2, 1.2, rz - 3.0), mat)
    place(player_marker(), at(rx + 5.2, 0, rz + 4.5), mat)
    px, pz = PILLAR
    place(parts["rail_pillar_body"], at(px, PILLAR_Y, pz), mat)
    place(parts["rail_pillar_leg"], at(px, PILLAR_Y, pz, s=(1, PILLAR_Y, 1)), mat)
    place(preview_track(-9.0, 9.0), at(px, PILLAR_Y, pz), mat)
    place(player_marker(), at(px + 1.6, 0, pz + 1.2), mat)
    wx, wz = TRAIN
    place(preview_track(-14.0, 14.0), at(wx, 0, wz), mat)
    place_train(parts, mat, wx, ry, wz + 4.0)
    place(player_marker(), at(wx + 2.4, 0, wz + 6.5), mat)
    for x, z in ((4.2, 13.5), (4.0, -3.5), (ax + 1.0, az + 4.2), (ux + 3.0, uz + 4.5)):
        place(player_marker(), at(x, 0, z), mat)
    # the refining line: fluid tank (level at 65 %), gas collector, refinery, reactor
    kx, kz = FLUID_TANK
    for name in ("fluid_tank_body", "fluid_tank_lamp", "fluid_tank_screen"):
        place(parts[name], at(kx, 0, kz), mat)
    lx_, ly_, lz_ = fluid_tank.LEVEL
    place(parts["fluid_tank_level"], at(kx + lx_, ly_, kz + lz_, s=(1, 0.65, 1)), mat)
    place(player_marker(), at(kx + 2.6, 0, kz + 1.2), mat)
    cx, cz = GAS_COLLECTOR
    for name in ("gas_collector_body", "gas_collector_lamp", "gas_collector_screen"):
        place(parts[name], at(cx, 0, cz), mat)
    place(parts["gas_collector_rotor"], at(cx + gas_collector.ROTOR[0], gas_collector.ROTOR[1], cz + gas_collector.ROTOR[2], ry=0.2), mat)
    place(player_marker(), at(cx + 2.9, 0, cz + 1.6), mat)
    fx_, fz_ = REFINERY
    for name in ("refinery_body", "refinery_lamp", "refinery_screen"):
        place(parts[name], at(fx_, 0, fz_), mat)
    place(player_marker(), at(fx_ + 3.0, 0, fz_ + 2.6), mat)
    qx, qz = REACTOR
    for name in ("reactor_body", "reactor_core", "reactor_lamp", "reactor_screen"):
        place(parts[name], at(qx, 0, qz), mat)
    place(player_marker(), at(qx + 3.2, 0, qz + 3.4), mat)
    # the manufacturer, its arm turned a little off the fixture
    mx, mz = MANUFACTURER
    for name in ("manufacturer_body", "manufacturer_lamp", "manufacturer_screen"):
        place(parts[name], at(mx, 0, mz), mat)
    ax_, ay_, az_ = manufacturer.ARM
    place(parts["manufacturer_arm"], at(mx + ax_, ay_, mz + az_, ry=0.35), mat)
    place(player_marker(), at(mx - 1.0, 0, mz + 3.6), mat)
    shots = {
        "overview": ((-8.0, 7.0, 24.0), (3.0, 2.0, 6.0), 50, (1600, 1000)),
        "smelter": ((-5.6, 3.6, 17.5), (sx, 2.0, sz), 45, (1200, 1000)),
        "storage": ((3.0, 2.6, 18.0), (tx, 1.6, tz), 45, (1200, 1000)),
        "extractor": ((8.0, 4.6, -8.5), (ex, 2.8, ez), 45, (1200, 1200)),
        "extractor_console": ((-2.5, 2.2, -7.5), (ex, 1.6, ez - 1.9), 45, (1000, 900)),
        "smelter_screen": ((sx - 6.0, 2.2, sz + 1.5), (sx - 1.6, 1.6, sz), 45, (1000, 900)),
        "extractor_chute": ((7.4, 1.6, -4.0), (3.0, 0.9, -0.4), 45, (1000, 900)),
        "generator": ((2.4, 3.0, -5.0), (gx, 1.6, gz), 45, (1200, 900)),
        "generator_intake": ((5.0, 1.6, 7.6), (gx - 0.8, 1.0, gz + 1.6), 45, (1000, 900)),
        "pole": ((-4.5, 4.0, -6.0), (POLE[0], 4.0, POLE[1]), 50, (900, 1200)),
        "support": ((6.5, 1.8, 14.0), (4.0, 0.6, 16.6), 45, (1000, 900)),
        "routers": ((-0.5, 5.5, 15.5), (-6.0, 0.8, 15.5), 40, (1200, 1100)),
        "assembler": ((ax + 7.5, 4.2, az + 9.0), (ax, 2.2, az), 40, (1300, 1000)),
        "assembler_inputs": ((ax - 9.0, 2.6, az - 4.0), (ax - 2.0, 1.4, az), 40, (1200, 900)),
        "assembler_screen": ((ax - 1.0, 1.75, az + 5.0), (ax - 0.95, 1.75, az), 45, (1000, 800)),
        "pump": ((px + 6.0, 3.4, pz + 7.0), (px, 1.2, pz), 40, (1200, 1000)),
        "turbine": ((ux + 9.0, 5.5, uz + 10.0), (ux, 3.0, uz), 40, (1200, 1100)),
        "turbine_back": ((ux - 10.0, 4.5, uz - 6.0), (ux - 1.0, 2.6, uz - 1.0), 40, (1200, 1000)),
        "pipe_supports": ((-9.0, 2.2, -4.0), (-12.5, 1.0, -8.6), 40, (1000, 900)),
        "routers_side": ((-12.5, 2.4, 9.5), (-6.0, 0.9, 15.0), 40, (1200, 900)),
        "nexus": ((nx + 6.5, 4.2, nz + 8.0), (nx, 2.2, nz), 40, (1100, 1100)),
        "logistics": ((10.0, 4.8, 31.0), (16.5, 2.0, 24.0), 40, (1200, 1000)),
        "lift_window": ((24.0, 3.2, 21.0), (18.0, 2.9, 24.0), 40, (1000, 1100)),
        "power": ((-23.5, 3.6, 22.5), (-23.5, 1.4, 14.5), 40, (1300, 1000)),
        "solar_back": ((-30.0, 4.2, 9.0), (lx, 1.6, lz), 40, (1100, 1000)),
        "nexus_side": ((nx - 8.0, 2.2, nz - 3.0), (nx, 1.6, nz), 40, (1100, 900)),
        "drone_port": ((dx + 7.0, 5.0, dz + 9.0), (dx + 0.5, 1.8, dz), 40, (1300, 1000)),
        "drone_port_back": ((dx - 8.0, 4.0, dz - 7.0), (dx, 2.2, dz - 1.0), 40, (1200, 1000)),
        "tower": ((TOWER[0] + 14.0, 7.0, TOWER[1] + 16.0), (TOWER[0], 7.5, TOWER[1]), 35, (1000, 1300)),
        "tower_top": ((TOWER[0] + 5.0, 15.0, TOWER[1] + 6.0), (TOWER[0], 14.0, TOWER[1]), 35, (1200, 900)),
        "drone": ((dx + 5.5, 5.2, dz + 9.0), (dx + 3.0, 4.9, dz + 6.0), 35, (1200, 900)),
        "train_station": ((rx + 13.0, 8.0, rz + 15.0), (rx + 0.8, 2.6, rz), 30, (1400, 1000)),
        "train_station_outer": ((rx + 12.0, 3.0, rz - 6.0), (rx + 3.5, 1.8, rz), 32, (1300, 900)),
        "train_station_back": ((rx - 12.0, 6.0, rz - 13.0), (rx + 0.5, 2.8, rz), 30, (1400, 1000)),
        "train_station_platform": ((rx + 3.2, 2.9, rz - 7.5), (rx + 0.5, 2.6, rz + 2.0), 24, (1300, 900)),
        "train_pillar": ((px + 8.0, 7.5, pz + 9.0), (px, 4.0, pz), 32, (1000, 1100)),
        "train_pillar_cap": ((px + 3.0, 5.0, pz + 3.2), (px, 6.0, pz), 30, (1100, 900)),
        "train_front": ((wx + 6.0, 3.6, wz + 13.5), (wx, 2.0, wz + 3.0), 32, (1300, 900)),
        "train_rear": ((wx - 7.0, 4.5, wz - 12.5), (wx, 2.0, wz - 3.0), 32, (1300, 900)),
        "train_side": ((wx + 14.0, 2.6, wz), (wx, 2.0, wz), 28, (1500, 700)),
        "train_bogie": ((wx + 3.2, 1.1, wz + 9.5), (wx + 0.4, 0.7, wz + 6.5), 30, (1100, 800)),
        "fluid_tank": ((kx + 2.0, 4.0, kz + 11.5), (kx, 2.5, kz), 35, (1100, 1100)),
        "fluid_tank_side": ((kx + 9.5, 3.5, kz + 5.0), (kx, 2.5, kz), 35, (1100, 1100)),
        "fluid_tank_back": ((kx - 8.0, 5.5, kz - 7.5), (kx, 2.6, kz), 35, (1100, 1100)),
        "gas_collector": ((cx + 8.0, 4.8, cz + 10.0), (cx, 2.8, cz), 35, (1100, 1100)),
        "gas_collector_back": ((cx - 8.5, 7.5, cz - 8.0), (cx, 3.0, cz), 35, (1100, 1100)),
        "gas_collector_top": ((cx + 3.0, 11.0, cz + 4.5), (cx, 4.5, cz), 35, (1100, 1100)),
        "refinery": ((fx_ + 10.0, 5.5, fz_ + 12.0), (fx_, 3.2, fz_), 35, (1300, 1100)),
        "refinery_back": ((fx_ - 10.0, 6.5, fz_ - 11.0), (fx_, 3.2, fz_), 35, (1300, 1100)),
        "reactor": ((qx + 13.0, 6.5, qz + 15.5), (qx, 4.2, qz), 35, (1300, 1200)),
        "reactor_back": ((qx - 13.0, 7.0, qz - 13.0), (qx, 4.2, qz), 35, (1300, 1200)),
        "reactor_windows": ((qx + 2.5, 2.4, qz + 9.0), (qx, 2.3, qz + 2.0), 35, (1200, 900)),
        "reactor_vault": ((qx - 9.5, 3.4, qz - 6.5), (qx - 3.0, 1.0, qz - 1.0), 35, (1200, 900)),
        "reactor_vault_top": ((qx - 8.0, 6.0, qz + 0.5), (qx - 3.0, 1.0, qz - 1.0), 35, (1200, 900)),
        "manufacturer": ((mx + 11.0, 6.0, mz + 13.5), (mx, 3.0, mz), 35, (1300, 1100)),
        "manufacturer_back": ((mx - 11.0, 7.0, mz - 12.0), (mx, 3.0, mz), 35, (1300, 1100)),
        "manufacturer_inputs": ((mx - 12.0, 3.5, mz + 5.0), (mx - 2.5, 1.6, mz), 35, (1200, 900)),
        "manufacturer_bay": ((mx + 2.0, 2.2, mz + 7.5), (mx + 1.0, 1.6, mz + 0.8), 35, (1200, 900)),
        "manufacturer_top": ((mx + 5.0, 13.0, mz + 7.0), (mx, 4.0, mz), 35, (1200, 1000)),
    }
    shots.update(place_late(parts, mat))
    only = tuple(os.environ.get("PREVIEW_ONLY", "").split(","))  # comma-separated prefixes: render just those shots
    for name, (eye, target, lens, size) in shots.items():
        if any(only) and not name.startswith(only):
            continue
        shoot(scene, cam, os.path.join(directory, f"{name}.png"), eye, target, lens, size)
    night = {
        "train_night": ((rx + 13.0, 6.0, rz + 15.0), (rx + 0.8, 2.6, rz), 30, (1400, 1000)),
        "train_night_front": ((wx + 6.0, 3.6, wz + 13.5), (wx, 2.0, wz + 3.0), 32, (1300, 900)),
        "fluid_tank_night": shots["fluid_tank"],
        "gas_collector_night": shots["gas_collector"],
        "refinery_night": shots["refinery"],
        "reactor_night": shots["reactor"],
        "manufacturer_night": shots["manufacturer"],
    }
    night = {name: shot for name, shot in night.items() if not any(only) or name.startswith(only)}
    if night:
        # night: the sky and the sun dimmed so the emissive parts show
        scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.025
        bpy.data.objects["sun"].data.energy = 0.08
        for name, (eye, target, lens, size) in night.items():
            shoot(scene, cam, os.path.join(directory, f"{name}.png"), eye, target, lens, size)
