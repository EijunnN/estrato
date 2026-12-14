# Contributing to Estrato

Thanks for wanting to help. Estrato is a first-person, co-op factory-building game for the browser, set in an infinite procedural world. Code, models, ideas, tests and bug reports are all welcome.

## Getting started

```bash
bun install
bun run dev      # http://localhost:3000
```

To try co-op, open `http://localhost:3000/?room=my-room` in two tabs. With `&sandbox=1` the room starts with every recipe unlocked.

## Workflow

1. Fork the repository and create a branch from `main` (`feat/…`, `fix/…`, `docs/…`).
2. Keep changes small and focused: one pull request per topic.
3. Run `bun run check` before every commit (strict TypeScript, Biome and all the tests). A pull request with a failing check is not merged.
4. Open the pull request saying **what** changes, **why**, and how to try it. If it changes something visible, add a screenshot or a short video.

## Code conventions

- **Small files**: at most 200 lines per file and 8 files per folder (`tests/codebase.test.ts` enforces it). When something grows, split it by responsibility or into subfolders.
- **Strict typing**: no `any` and no `as unknown as`. Network messages and events are typed end to end.
- **Organised by domain**: each folder holds one thing (see [Architecture](docs/DEVELOPMENT.md#architecture)).
- **Shared logic in `src/shared/`**: the rules both client and server use (placement, cables, belts…) live there and must be deterministic.
- **The server decides**: every change to the game state is validated on the server; the client only predicts and draws.
- **GLSL in its own modules** (`*.glsl.ts`, `*Shader.ts`), apart from the logic.
- **Two languages**: every text a player reads goes through `t()` and exists in Spanish and English (see [Languages](docs/DEVELOPMENT.md#languages-es--en)). The tests fail on a missing key or a stray hard-coded string.
- Formatting with Biome (`bun run format`), 120 columns.

## 3D models

Models are not edited by hand: they come from Python scripts that run inside Blender (`tools/blender/`). To change a model, edit its script and regenerate the `.glb`:

```bash
blender -b -P tools/blender/machines/build.py -- --preview <folder>
```

Include both the script and the regenerated `.glb` in the pull request. The tests in `tests/assets/` check that every mesh the game expects is there.

## Reporting bugs and ideas

Open an issue with:

- what you expected and what happened;
- steps to reproduce it (room, position, what you had equipped);
- browser, operating system and, if you can, a screenshot and the console output (F3 shows performance).

Design ideas are welcome as issues too: describe the problem they solve in the gameplay loop.

## License

By contributing you agree that your contribution is published under the project's [MIT license](LICENSE).
