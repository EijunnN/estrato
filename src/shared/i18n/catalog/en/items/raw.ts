import type { ItemTexts } from "./types";

export const EN_RAW_ITEMS = {
  ferrite_ore: {
    name: "Ferrite Ore",
    short: "Ferrite",
    description: "Dense rock with metallic veins. The basis of almost all industry.",
  },
  coal: {
    name: "Coal",
    short: "Coal",
    description: "Shiny black anthracite. The densest fuel: a single lump keeps a generator running for a long time.",
  },
  branches: {
    name: "Branches",
    short: "Branches",
    description: "Dry wood from the ground or from the trees you fell. Basic fuel for generators.",
  },
  logs: {
    name: "Logs",
    short: "Logs",
    description: "Solid wood from felled trees. Burns much longer than branches. Trees do not grow back.",
  },
  ferrite_ingot: {
    name: "Ferrite Ingot",
    short: "Ferrite Ing.",
    description: "Ferrite smelted and cast into bars. The material of the more advanced machines.",
  },
  copper_ore: {
    name: "Copper Ore",
    short: "Copper",
    description: "Dark rock with veins of green malachite. Smelted, it yields copper, the metal of electronics.",
  },
  copper_ingot: {
    name: "Copper Ingot",
    short: "Copper Ing.",
    description: "Copper cast into bars: soft and conductive. Assembled with ferrite into circuits.",
  },
  steel_beam: {
    name: "Steel Beam",
    short: "Beam",
    description: "Steel H-profile: ferrite alloyed with coal in the assembler. Heavy structure.",
  },
  circuit: {
    name: "Circuit",
    short: "Circuit",
    description: "Board with copper tracks on a ferrite base. The foundation of every smart machine.",
  },
  cable: {
    name: "Cable",
    short: "Cable",
    description:
      "A 4 m coil of conductive cable. Links a generator to a machine: the farther away, the more coils (max 30 m per span).",
  },
  belt: {
    name: "Conveyor Belt",
    short: "Belt",
    description:
      "A 2 m belt segment. Links one machine's output to another's input and carries items by itself; on the ground it rests on supports.",
  },
  pipe: {
    name: "Pipe",
    short: "Pipe",
    description:
      "Mk.1 · 300 L/min. A 2 m steel pipe segment. Carries water or gas (never both on the same network) from pumps and collectors to turbines, tanks, refineries and reactors; on the ground it rests on supports.",
  },
  titanium_ore: {
    name: "Titanium Ore",
    short: "Titanium",
    description: "Silvery rock with a violet sheen. Only found in toxic zones: wear a respirator.",
  },
  titanium_ingot: {
    name: "Titanium Ingot",
    short: "Titanium Ing.",
    description: "Smelted titanium: light, extremely hard and cold to the touch. For advanced industry.",
  },
  respirator: {
    name: "R-7 Respirator",
    short: "Respirator",
    description: "Mask with twin filter cartridges. Worn on the face, it gives full protection in a toxic atmosphere.",
  },
} satisfies ItemTexts;
