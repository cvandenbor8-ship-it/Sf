# SF Development Workspace

This branch is a safe development workspace for the SF: Shanghai FPS project.

## Source of truth

- Repository: https://github.com/cvandenbor8-ship-it/Sf
- Starting point: commit `24f51f7ee8a2e5c22c7fa0098b7810098c0f0aa6`
- Workspace branch: `sf-development-workspace`

Do not replace, delete, or broadly refactor existing game assets or systems without first inspecting their current implementation and preserving a working baseline.

## Project direction

Build a faithful, playable modernization of the original Soldier Front / Special Force experience. Preserve the recognizable map layout, geometry, routes, scale, gameplay flow, and visual identity. Upgrade the presentation toward a modern AAA first-person shooter, but do not redesign the environment into an unrelated map.

## Current priority: Shanghai building windows

The immediate art/engineering focus is the windows and their integration into the existing map:

1. Inspect the original Shanghai map geometry, UVs, texture atlas, and current window reconstruction code.
2. Keep window placement aligned to the actual building openings and original facade proportions.
3. Improve frame depth, material realism, glass reflections/transmission, dirt, weathering, interior darkness, and variation.
4. Ensure every visible window opening is handled consistently, including ground and upper floors, small vents, barred windows, and wide factory windows.
5. Check the result from street-level first-person views and from an overhead/map inspection view.
6. Avoid decorative overlays or guessed window placement that does not match the underlying geometry.
7. Keep performance appropriate for a browser-based Three.js FPS; batch static geometry/materials where practical.

## Working rules

- Inspect before editing. Read the relevant source files and understand coordinate systems, UV atlas regions, transforms, and asset licensing.
- Make focused changes in small commits on this branch.
- Do not overwrite the default branch.
- Preserve existing controls, HUD, weapons, mobile support, and map behavior unless a task explicitly requires a change.
- Run the available checks after changes: `npm run lint` and `npm run build`.
- Report exactly which files changed, what was verified, and any remaining limitations.
- Do not claim a visual improvement has been completed until it has been rendered and inspected in the running scene.

## Local development

The project uses Vite. Typical commands:

```bash
npm install
npm run dev
```

Vite is configured to serve on port 3000. Use the browser preview at the local development URL printed by Vite.

For a production build:

```bash
npm run lint
npm run build
npm run preview
```

## Next task

Continue by inspecting the current window reconstruction implementation and the Shanghai scene-loading pipeline. Establish a repeatable visual baseline before modifying assets, then make and verify one focused window-quality improvement at a time.
