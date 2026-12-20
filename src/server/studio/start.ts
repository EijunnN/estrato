import studio from "../../studio/index.html";
import { serveAsset } from "../http/assets";
import { manifest } from "./manifest";

// Independent local art workspace. No rooms, save database or multiplayer sockets.
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.STUDIO_PORT ?? 3014),
  development: { hmr: false, console: false },
  routes: {
    "/studio": studio,
    "/studio/catalog": manifest,
    "/": (req) => Response.redirect(new URL("/studio", req.url)),
  },
  fetch(req) {
    return serveAsset(req) ?? new Response("Not found", { status: 404 });
  },
});
console.log(`Estrato · Model Studio  ${server.url}studio`);
