# SF Development Workspace

This branch is a safe development workspace for the SF: Shanghai FPS project.

## Source of truth

- Repository: https://github.com/cvandenbor8-ship-it/Sf
- Starting point: commit `24f51f7ee8a2e5c22c7fa0098b7810098c0f0aa6`
- Workspace branch: `sf-development-workspace`

Do not replace, delete, or broadly refactor existing game assets or systems without first inspecting their current implementation and preserving a working baseline.

## Project direction

Build a faithful, playable modernization of the original Soldier Front / Special Force experience. Preserve the recognizable map layout, geometry, routes, scale, gameplay flow, and visual identity. Upgrade the presentation toward a modern AAA first-person shooter, but do not redesign the environment into an unrelated map.

## Current priority: Shanghai industrial personnel doors

The current task is a faithful replacement of one specific blue-grey steel personnel-door variant only.

1. Match the original atlas tile and exact mapped door-face positions in the Shanghai GLTF.
2. Replace only the 17 verified faces for this variant with detailed steel door models: weathered blue-grey leaf, substantial frame, peephole, lock/lever, hinges, and overhead closer.
3. Preserve the original map openings, dimensions, wall positions, orientations, and routes.
4. Leave garage doors, house doors, and all other door variants untouched.
5. Keep Classic mode's original map appearance; show replacement models only in Remastered mode.
6. Review from street-level and overhead views before expanding to any other door style.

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

Deploy the personnel-door replacement to the GitHub Pages preview, inspect the result in-game, and adjust only after visual review. Do not start the separate house-door variants until explicitly requested.
