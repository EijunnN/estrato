import type { CampaignState } from "../../shared/campaign/phases";
import { cargoStillNeeded } from "../../shared/campaign/phases";
import type { FirstJob } from "../../shared/net/campaignMsgs";
import type { ServerPlayer } from "../state/players";
import type { CampaignDeps } from "./deps";

// Intent only. Assignments never reserve inventory and do not outlive a connection.
export class FirstCrew {
  private jobs: FirstJob[] = [];
  constructor(private d: CampaignDeps) {}
  cycle(p: ServerPlayer, s: CampaignState) {
    if (s.phase !== 1 || s.completed || this.d.sandbox?.()) return;
    const id = p.info.id;
    const before = this.jobs.find((j) => j.id === id);
    const remaining = this.jobs.filter((j) => j.id !== id);
    const choices = ["ferrite_ingot", "copper_ingot"] as const;
    const item = choices
      .slice(before ? choices.indexOf(before.item) + 1 : 0)
      .find((i) => cargoStillNeeded(s, i) > 0 && !remaining.some((j) => j.item === i));
    if (item) remaining.push({ id, item, name: p.info.name });
    if (item || before) this.set(remaining);
  }
  greet(p: ServerPlayer) {
    if (this.jobs.length) this.d.send(p, { t: "firstCrew", jobs: this.jobs });
  }
  leave(id: number) {
    this.set(this.jobs.filter((j) => j.id !== id));
  }
  refresh(s: CampaignState) {
    if (this.jobs.length) this.set(this.jobs.filter((j) => s.phase === 1 && cargoStillNeeded(s, j.item) > 0));
  }
  private set(jobs: FirstJob[]) {
    if (jobs.length === this.jobs.length && jobs.every((j) => this.jobs.includes(j))) return;
    this.jobs = jobs;
    this.d.broadcast({ t: "firstCrew", jobs });
  }
}
