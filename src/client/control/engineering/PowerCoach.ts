import { MACHINES } from "../../../shared/data/machines";
import { type TechState, techDone } from "../../../shared/data/tech";
import { advice } from "../../../shared/engineering/power";
import { t } from "../../../shared/i18n/t";
import type { Hint } from "../../aura/guide";
import type { Alert } from "../Monitor";

export class PowerCoach {
  private steam?: boolean;
  private pending = false;
  private started?: number;
  private until = 0;
  private tipUntil = 0;
  private next = 0;
  private tip?: Hint;

  check(time: number, tech: TechState, alerts: Alert[], guided: boolean): Hint | undefined {
    const steam = techDone(tech, "steam");
    if (this.steam === false && steam && !tech.sandbox) this.pending = true;
    this.steam = steam;
    const grid = alerts.find((a) => a.grid)?.grid;
    if (!grid) this.started = undefined;
    else this.started ??= time;
    if (this.started !== undefined && time - this.started >= 3 && time >= this.next) {
      this.until = time + 10;
      this.next = time + 120;
    }
    if (grid && time < this.until) {
      const demand = Math.ceil(grid.demandKW),
        cap = Math.floor(grid.capacityKW);
      return {
        line: "power",
        headline: t("engineering.overload", { demand, cap }),
        action: `${advice(tech, demand - cap)} · G`,
      };
    }
    if (!grid) this.until = 0;
    if (!guided) return;
    if (this.pending && time >= this.until) {
      this.pending = false;
      this.tipUntil = time + 10;
      const n = MACHINES.turbine.outputKW / MACHINES.generator.outputKW;
      this.tip = {
        line: "generator",
        silent: true,
        headline: t("engineering.steamReady", { n }),
        action: t("engineering.learnWater"),
      };
    }
    if (time < this.tipUntil) return this.tip;
  }
}
