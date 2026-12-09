import { expect, test } from "bun:test";
import { Glob } from "bun";

/** Small files and tidy folders: easier to read, review and keep improving. */
const MAX_LINES = 200;
const MAX_FILES_PER_FOLDER = 8;

async function sourceFiles(): Promise<string[]> {
  const out: string[] = [];
  for await (const path of new Glob("{src,tests}/**/*.{ts,css,html}").scan(".")) out.push(path);
  return out;
}

test(`every source file stays under ${MAX_LINES} lines`, async () => {
  const offenders: string[] = [];
  for (const path of await sourceFiles()) {
    const lines = (await Bun.file(path).text()).split("\n").length;
    if (lines > MAX_LINES) offenders.push(`${path} (${lines})`);
  }
  expect(offenders).toEqual([]);
});

test(`no folder holds more than ${MAX_FILES_PER_FOLDER} files (split by feature instead)`, async () => {
  const perFolder = new Map<string, number>();
  for (const path of await sourceFiles()) {
    const unix = path.replaceAll("\\", "/"); // Glob gives backslashes on Windows
    const dir = unix.slice(0, unix.lastIndexOf("/"));
    perFolder.set(dir, (perFolder.get(dir) ?? 0) + 1);
  }
  const crowded = [...perFolder].filter(([, n]) => n > MAX_FILES_PER_FOLDER).map(([d, n]) => `${d} (${n})`);
  expect(crowded).toEqual([]);
});
