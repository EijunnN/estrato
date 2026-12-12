import { ITEMS, type ItemId } from "../../shared/data/items";
import { TECH_BY_ID, type TechId } from "../../shared/data/tech";
import { matches } from "../holo/codex/search";
import { fold } from "../holo/pages/context";
export type Result = { name: string; item: ItemId } | { name: string; tech: TechId };
export function search(query: string) {
  const q = fold(query.trim());
  const result: Result[] = matches(q).map((item) => ({ name: ITEMS[item].name, item }));
  for (const tech of Object.values(TECH_BY_ID))
    if (fold(`${tech.name} ${tech.description}`).includes(q)) result.push({ name: tech.name, tech: tech.id });
  const rank = (r: Result) => {
    const name = fold(r.name);
    return name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : 3;
  };
  return result.sort((a, b) => rank(a) - rank(b));
}
// Bounded recursive descent. No executable input, implicit multiplication or non-finite results.
export function calculate(raw: string) {
  if (!raw || raw.length > 80) return null;
  const src = raw.replaceAll(",", ".");
  const tokens = src.match(/\d+(?:\.\d+)?|\.\d+|[()+*/-]/g);
  if (!tokens || tokens.join("") !== src.replace(/\s/g, "")) return null;
  let i = 0;
  function atom(): number {
    const t = tokens?.[i++];
    if (t === "-" || t === "+") return (t === "-" ? -1 : 1) * atom();
    if (t !== "(") return Number(t);
    const value = expr();
    return tokens?.[i++] === ")" ? value : NaN;
  }
  function term() {
    let a = atom();
    while (tokens?.[i] === "*" || tokens?.[i] === "/") a = tokens[i++] === "*" ? a * atom() : a / atom();
    return a;
  }
  function expr() {
    let a = term();
    while (tokens?.[i] === "+" || tokens?.[i] === "-") a = tokens[i++] === "+" ? a + term() : a - term();
    return a;
  }
  const result = expr();
  return i === tokens.length && Number.isFinite(result) ? Number(result.toPrecision(12)) : null;
}
