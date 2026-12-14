import { Glob } from "bun";

/** Loads every shared module, so every table that calls `localize` is in the registry. */
export async function loadShared() {
  for await (const path of new Glob("src/shared/**/*.ts").scan("."))
    await import(`../../../${path.replaceAll("\\", "/")}`);
}

const LETTERS = /[áéíóúñü¿¡]/i;
const WORDS = new Set(
  `el la los las del de un una unos unas con sin para por que en es al se su sus muy hay ya tu tus cada entre sobre
  desde hasta como pero este esta esto ese esa otro otra tiene tienes necesitas elige conecta coloca carga pulsa une
  comando escribe sala salas fase fases lanzada inventario cinta cintas agua fase nexo yacimiento lleno llena vacío falta faltan demasiado lejos cerca antes aquí ahí`
    .split(/\s+/)
    .filter(Boolean),
);

/** The Spanish that gives a text away: its letters, or an everyday word no English sentence of the game uses. */
export function spanishIn(text: string): string | null {
  const letter = LETTERS.exec(text);
  if (letter) return letter[0];
  if (/ [yo] /.test(text)) return "y/o";
  return (
    text
      .toLowerCase()
      .match(/[a-z]+/g)
      ?.find((w) => WORDS.has(w)) ?? null
  );
}

/** `{name}` and `{n|one|many}` slots of a text, by name. */
export const slots = (text: string) =>
  [...new Set([...text.matchAll(/\{(\w+)(?:\|[^}]*)?\}/g)].map((m) => m[1]))].sort();
