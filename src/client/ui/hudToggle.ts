/**
 * Clean screenshots: F2 hides the on-screen HUD (and shows it again), like F1 in other games; `?hud=0` starts with
 * it hidden. Only the overlay goes: the game keeps running and taking input as usual.
 */
export function bindHudToggle(params: URLSearchParams) {
  const set = (hidden: boolean) => document.body.classList.toggle("no-hud", hidden);
  set(params.get("hud") === "0");
  window.addEventListener("keydown", (e) => {
    if (e.code !== "F2" || e.repeat) return;
    e.preventDefault();
    set(!document.body.classList.contains("no-hud"));
  });
}
