import type { Translated } from "../../t";
import { build } from "./build";
import { campaign } from "./campaign";
import { CLIENT } from "./client";
import { codex } from "./codex";
import { engineering } from "./engineering";
import { guide } from "./guide";
import { horizon } from "./horizon";
import { operator } from "./operator";
import { petro } from "./petro";
import { rules } from "./rules";
import { SERVER } from "./server";
import { status } from "./status";

export const EN: Translated = {
  petro,
  operator,
  engineering,
  build,
  campaign,
  codex,
  guide,
  horizon,
  rules,
  status,
  ...SERVER,
  ...CLIENT,
};
