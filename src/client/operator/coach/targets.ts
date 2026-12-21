import { ITEMS } from "../../../shared/data/items";
import { FLUIDS, isFluid } from "../../../shared/fluids/kinds";
import { t as op } from "../../../shared/i18n/t";
import { contract } from "../../../shared/industry/contracts";
import type { Product } from "../../../shared/operator/chain";
import { C } from "../../holo/HoloUI";
import type { HoloContext } from "../../holo/pages/context";

export function targets(c: HoloContext) {
  const step = c.project;
  if (step === undefined || contract(step).phase > c.campaign.phase) return;
  const p = contract(step, c.classic);
  const goals = Object.entries({ ...p.rate, ...p.wet });
  c.ui.text(op("operator.certificationPerMinute"), 36, 403, {
    size: 14,
    color: C.amber,
    bold: true,
  });
  goals.forEach(([key, n], i) => {
    const id = key as Product;
    const fluid = isFluid(id);
    c.ui.button(
      `plan:${id}:${n}`,
      `${fluid ? FLUIDS[id].name : ITEMS[id].short} · ${n}${fluid ? " L" : ""}/min`,
      36 + (i % 2) * 287,
      425 + Math.floor(i / 2) * 40,
      274,
      35,
      true,
      C.amber,
      15,
    );
  });
}
