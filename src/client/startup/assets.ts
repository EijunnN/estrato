const json = globalThis.document?.getElementById?.("asset-paths")?.textContent;
const paths: Record<string, string> = json ? JSON.parse(json) : {};
export const asset = (name: string) => paths[name] ?? name;
export const split = !!paths["/assets/machines/machines-advanced.glb"];

export function canPrefetch() {
  const network = (globalThis.navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    ?.connection;
  return !network?.saveData && !network?.effectiveType?.includes("2g");
}

export function once<T>(fn: () => Promise<T>) {
  let pending: Promise<T> | undefined;
  return () =>
    (pending ??= fn().catch((error) => {
      pending = undefined;
      throw error;
    }));
}
