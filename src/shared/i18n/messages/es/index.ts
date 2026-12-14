import { build } from "./build";
import { campaign } from "./campaign";
import { CLIENT } from "./client";
import { codex } from "./codex";
import { guide } from "./guide";
import { horizon } from "./horizon";
import { rules } from "./rules";
import { SERVER } from "./server";
import { status } from "./status";

/** Every sentence of the rules in Spanish, by domain: the source the other languages follow (see i18n/t.ts). */
export const ES = { build, campaign, codex, guide, horizon, rules, status, ...SERVER, ...CLIENT };
