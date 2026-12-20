import { networkPage } from "../../petro/networkPage";
import { blueprintPage } from "../blueprints/blueprintPage";
import { guidePage } from "../guide/guidePage";
import { mapPage } from "../map/mapPage";
import { techPage } from "../tech/techPage";
import type { Page, PageId, Selection } from "./context";
import { craftPage } from "./craftPage";
import { gearPage } from "./gearPage";
import { inventoryPage } from "./inventoryPage";
import { machinePage } from "./machinePage";

/** Every wrist-menu page by id. */
export const PAGES: Record<PageId, Page> = {
  craft: craftPage,
  inventory: inventoryPage,
  gear: gearPage,
  map: mapPage,
  tech: techPage,
  guide: guidePage,
  blueprints: blueprintPage,
  machine: machinePage,
  network: networkPage,
};

/** What the menu shows the first time it opens. */
export const FIRST_SELECTION: Selection = {
  page: "craft",
  category: "extraction",
  recipe: "extractor",
  item: "ferrite_ore",
  search: "",
  searching: false,
  machine: null,
  tech: "logistics",
  guide: 0,
  need: 0,
};
