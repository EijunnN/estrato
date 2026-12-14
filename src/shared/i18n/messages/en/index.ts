import type { Translated } from "../../t";
import { build } from "./build";
import { campaign } from "./campaign";
import { CLIENT } from "./client";
import { codex } from "./codex";
import { guide } from "./guide";
import { horizon } from "./horizon";
import { rules } from "./rules";
import { SERVER } from "./server";
import { status } from "./status";

export const EN: Translated = { build, campaign, codex, guide, horizon, rules, status, ...SERVER, ...CLIENT };
