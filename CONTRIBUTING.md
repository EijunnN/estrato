# Contribuir a Estrato

¡Gracias por querer ayudar! Estrato es un juego web de construcción de fábricas en primera persona, cooperativo y en un mundo procedural infinito. Toda ayuda suma: código, modelos, ideas, pruebas y reportes de errores.

## Cómo empezar

```bash
bun install
bun run dev      # http://localhost:3000
```

Para probar el co-op abre `http://localhost:3000/?room=mi-sala` en dos pestañas. Con `&sandbox=1` la sala nace con todas las recetas desbloqueadas.

## Flujo de trabajo

1. Haz un fork y crea una rama desde `main` (`feat/…`, `fix/…`, `docs/…`).
2. Haz cambios pequeños y enfocados: un pull request por tema.
3. Ejecuta `bun run check` antes de cada commit (TypeScript estricto, Biome y todos los tests). Un PR con el check en rojo no se fusiona.
4. Abre el pull request explicando **qué** cambia, **por qué** y cómo probarlo. Si cambia algo visible, añade una captura o un vídeo corto.

## Convenciones del código

- **Archivos pequeños**: como mucho 200 líneas por archivo y 8 archivos por carpeta (`tests/codebase.test.ts` lo comprueba). Si algo crece, divídelo por responsabilidad o en subcarpetas.
- **Tipado estricto**: sin `any` ni `as unknown as`. Los mensajes de red y los eventos van tipados de punta a punta.
- **Organización por dominio**: cada carpeta agrupa una sola cosa (ver la sección Arquitectura del README).
- **Lógica compartida en `src/shared/`**: las reglas que usan cliente y servidor (colocación, cables, cintas…) viven ahí y deben ser deterministas.
- **El servidor manda**: cualquier cambio de estado del juego se valida en el servidor; el cliente solo predice y muestra.
- **GLSL en módulos propios** (`*.glsl.ts`, `*Shader.ts`), separado de la lógica.
- Formato con Biome (`bun run format`), 120 columnas.

## Modelos 3D

Los modelos no se editan a mano: salen de scripts de Python que se ejecutan dentro de Blender (`tools/blender/`). Para cambiar un modelo, edita su script y regenera el `.glb`:

```bash
blender -b -P tools/blender/machines/build.py -- --preview <carpeta>
```

Incluye en el PR el script y el `.glb` regenerado. Los tests de `tests/assets/` comprueban que estén todas las mallas que el juego espera.

## Reportar errores e ideas

Abre un issue con:

- qué esperabas y qué pasó;
- pasos para reproducirlo (sala, posición, qué tenías equipado);
- navegador, sistema operativo y, si puedes, una captura y la salida de la consola (F3 muestra el rendimiento).

Las ideas de diseño también son bienvenidas como issue: describe el problema que resuelven en el ciclo de juego.

## Licencia

Al contribuir aceptas que tu aportación se publique bajo la [licencia MIT](LICENSE) del proyecto.
