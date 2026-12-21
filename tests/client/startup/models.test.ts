import { expect, test } from "bun:test";
import { Mesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MACHINE_PARTS } from "../../../src/client/machines/machineLibrary";
import { splitLibrary } from "../../../tools/web/split";

async function fingerprint(bytes: Uint8Array) {
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, "");
  const result = new Map<string, string>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const hash = new Bun.CryptoHasher("sha256");
    hash.update(JSON.stringify(node.matrix.elements));
    const geometry = node.geometry;
    for (const name of Object.keys(geometry.attributes).sort()) {
      const a = geometry.getAttribute(name);
      hash.update(JSON.stringify([name, a.itemSize, a.normalized, a.array.constructor.name]));
      hash.update(a.array);
    }
    hash.update(geometry.index.array);
    result.set(node.name, hash.digest("hex"));
  });
  return result;
}
for (const name of ["machines", "gravity"])
  test(`web split keeps every ${name} mesh, attribute, index and LOD`, async () => {
    const bytes = await Bun.file(`assets/machines/${name}.glb`).bytes();
    const [initial, advanced] = await Promise.all(splitLibrary(bytes).map(fingerprint));
    const original = await fingerprint(bytes);
    expect(initial.size + advanced.size).toBe(original.size);
    expect(new Map([...initial, ...advanced])).toEqual(original);
    expect(advanced.size).toBeGreaterThan(0);
    if (name === "machines") {
      for (const part of [
        ...MACHINE_PARTS.extractor,
        ...MACHINE_PARTS.generator,
        ...MACHINE_PARTS.storage,
        ...MACHINE_PARTS.smelter,
        ...MACHINE_PARTS.support,
        ...MACHINE_PARTS.pole,
        "rail_pillar_leg",
        "capsule_body",
        "constructor_bot_body",
      ])
        expect(initial.has(part)).toBe(true);
    } else expect(initial.has("anomaly_rock")).toBe(true);
  });
