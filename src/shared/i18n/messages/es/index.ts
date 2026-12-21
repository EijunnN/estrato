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

/** Every sentence of the rules in Spanish, by domain: the source the other languages follow (see i18n/t.ts). */
export const ES = {
  operator,
  engineering,
  build,
  campaign,
  codex,
  guide,
  horizon,
  petro,
  rules,
  status,
  ...SERVER,
  ...CLIENT,
};
