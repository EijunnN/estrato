import type { ItemId } from "../../../shared/data/items";
import { t } from "../../../shared/i18n/t";

export const questions = [
  "engineering.powerQ",
  "engineering.waterQ",
  "engineering.storageQ",
  "engineering.outputQ",
  "engineering.fuelQ",
  "engineering.freightQ",
  "engineering.nuclearQ",
  "engineering.stoppedQ",
  "engineering.seamQ",
] as const;
export type Example = { items: ItemId[]; steps: string[] };
export function example(index: number): Example {
  switch (index) {
    case 1:
      return {
        items: ["pump", "pipe", "turbine"],
        steps: [t("engineering.startPump"), t("engineering.branchPump"), t("engineering.cooling")],
      };
    case 2:
      return {
        items: ["smelter", "belt", "storage"],
        steps: [t("engineering.storeIn"), t("engineering.storeOut")],
      };
    case 3:
      return {
        items: ["extractor", "splitter", "smelter", "merger"],
        steps: [t("engineering.split"), t("engineering.supply")],
      };
    case 4:
      return {
        items: ["extractor", "coal", "belt", "generator"],
        steps: [t("engineering.fuelIn"), t("engineering.fuelStart")],
      };
    case 5:
      return {
        items: ["storage", "train_station", "rail", "train_station"],
        steps: [t("engineering.railRoute"), t("engineering.railStart")],
      };
    case 6:
      return {
        items: ["uranium_ore", "refinery", "fuel_rod", "reactor"],
        steps: [t("engineering.refine"), t("engineering.cool")],
      };
    case 8:
      return {
        items: ["excavator", "crusher", "concrete_plant", "concrete"],
        steps: [t("engineering.seamStart"), t("engineering.seamConcrete")],
      };
    default:
      return {
        items: ["generator", "cable", "extractor", "storage"],
        steps: [t("engineering.diagnosis"), t("engineering.grid")],
      };
  }
}
