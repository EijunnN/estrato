import { type ItemPort, type MachineType, machine } from "../data/catalog/machineDef";
import { MILL_ITEMS } from "./items";

function mill(type: MachineType & keyof typeof MILL_ITEMS, drawKW: number, height: number, inputs: number, rate = 0) {
  const ports: ItemPort[] = Array.from({ length: inputs }, (_, i) => ({
    kind: "in",
    x: (i - (inputs - 1) / 2) * 1.6,
    y: 0.9,
    z: -3,
    yaw: Math.PI,
  }));
  ports.push({ kind: "out", x: 0, y: 0.9, z: 3, yaw: 0 });
  return machine({
    type,
    item: type,
    name: MILL_ITEMS[type].name,
    drawKW,
    rate,
    ports,
    height,
    radius: 3.35,
    maxLinks: 2,
    capacity: 180,
    onDeposit: rate > 0,
    ...(type === "concrete_plant" ? { pipeLinks: 1, tank: 60, pipePort: { x: 3, y: 1, z: 0, yaw: Math.PI / 2 } } : {}),
  });
}
export const MILLS = {
  excavator: mill("excavator", 240, 7, 0, 0.5),
  extractor2: mill("extractor2", 165, 7.8, 0, 1),
  extractor3: mill("extractor3", 315, 9, 0, 2),
  crusher: mill("crusher", 95, 5.5, 1),
  rolling_mill: mill("rolling_mill", 105, 4, 1),
  wire_mill: mill("wire_mill", 75, 4.6, 1),
  foundry: mill("foundry", 300, 7.4, 3),
  mixer: mill("mixer", 150, 5.8, 3),
  concrete_plant: mill("concrete_plant", 120, 8, 1),
  press: mill("press", 195, 6.6, 2),
  chip_fab: mill("chip_fab", 260, 5.5, 3),
};
