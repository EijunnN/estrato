<img src="assets/icon.svg" width="64" height="64" alt="">

# Estrato

Juego web de construcción de fábricas en primera persona, **cooperativo desde el día 0**, en un **mundo procedural infinito**.
Three.js + shaders propios · servidor autoritativo con Bun · sin assets externos (todo procedural).

## Arrancar

```bash
bun install
bun run dev          # http://localhost:3000  (cliente + servidor co-op con HMR)
```

Co-op: abre `http://<host>:3000/?room=mi-sala` en varias máquinas/pestañas.

| Script | Qué hace |
|---|---|
| `bun run dev` | Servidor de desarrollo con hot reload |
| `bun run start` | Producción |
| `bun run typecheck` | TypeScript estricto |
| `bun test` | Tests de protocolo, generación de mundo y lógica de sala |

Parámetros de URL para desarrollo: `quality=low|medium|high`, `pr=1` (pixel ratio máx.), `bloom=0|1`, `aa=0|1`, `shadow=2048`, `grass=8`.

## Controles

WASD moverse · Shift correr · Espacio saltar · Ctrl/C agacharse · Clic minar · E recoger ramas · F inspeccionar herramienta · H/1 guardar herramienta · Tab jugadores · F3 rendimiento

## Mundo

- Infinito y determinista: cada sala tiene una semilla (`roomSeed(nombre)`); servidor y clientes generan lo mismo en cualquier coordenada sin transferir el mapa.
- Yacimientos por **regiones de 192 m**, vegetación/rocas/ramas por **chunks de 64 m**. Los ids codifican su origen, así el servidor valida cualquier acción regenerando solo ese trozo.
- El servidor guarda únicamente **cambios** (yacimientos minados, ramas recogidas, inventarios).
- Cliente: streaming por presupuesto de ms/frame, LOD de terreno en 3 anillos con faldones, vegetación instanciada con 2 LODs.

## Arquitectura

```
src/
  shared/        Código común cliente/servidor (determinista)
    constants    Parámetros de simulación, red y minería
    protocol     Binario (movimiento, 22 B/jugador) + JSON (eventos)
    terrain      Campo de alturas natural infinito (continentes, montañas, lagos)
    worldgen     WorldGen: alturas + zonas niveladas, yacimientos por región, cachés
    vegetation   Biomas y contenido por chunk (árboles, rocas, ramas)
    ids          Tamaños de región/chunk e ids estables
    items        Registro data-driven de ítems y nodos
  server/        Bun.serve + WebSocket pub/sub
    Room         Sala co-op: autoritativa para nodos/inventarios, valida alcance y cooldown
  client/
    core/        Loop de paso fijo (60 Hz) con render interpolado, input, eventos
    render/      Renderer (HDR, bloom, ACES, SMAA, resolución dinámica), cielo, luz/sombras
    world/       ChunkManager (streaming+LOD), Ground (alturas exactas), césped GPU, agua, vegetación, yacimientos
    player/      Controlador cinemático, cámara, brazos FP con IK de 2 huesos + animación procedural
    entities/    Avatares remotos (rig procedural) con interpolación de snapshots
    systems/     Minería, partículas
    net/ audio/ ui/
```

### Decisiones de rendimiento
- Paso de simulación fijo + render interpolado: física estable a cualquier Hz.
- Césped: una sola draw call instanciada; envuelve toroidalmente alrededor de la cámara en el vertex shader y lee alturas de una textura → cero trabajo de CPU por frame.
- Viewmodel: compresión de profundidad en el vertex shader → nunca atraviesa paredes, sin pase extra.
- Post en un único pase fusionado (bloom + tonemapping + viñeta) sobre buffer half-float.
- Resolución dinámica: baja la escala si el frame supera ~19 ms y la recupera con margen.
- Red: movimiento binario a 20 Hz, broadcast con pub/sub nativo de Bun, interpolación con reloj de servidor estimado.
