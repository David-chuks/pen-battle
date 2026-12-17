# Pen Battle — Phase 1: 3D Environment

This is the first implementation scaffold for Pen Battle. It creates the first-person school-desk environment with two procedural 3D ballpoint pens.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

## Phase 1 scope

Included:
- React + TypeScript + Vite application
- Three.js rendering through React Three Fiber
- Fixed perspective camera with portrait-aware framing
- Procedural school desk with a subtle wood-grain texture
- Procedural 3D ballpoint pen models
- Lighting, shadows and simple scene labels
- Responsive desktop/mobile layout

Not included yet:
- Rapier physics
- Flick interaction
- Turn management
- AI opponent
- Match rules or elimination
- Final authored GLB assets or recorded audio

## Architecture notes

The tabletop is rendered in 3D, but gameplay physics will be simulated on a 2D plane in the next phase. The physics plane's X/Y coordinates will map to the scene's X/Z tabletop coordinates. This keeps the tabletop simulation deterministic while preserving the first-person 3D presentation.

The desk grain is generated procedurally in the browser for this prototype. It is intentionally a subtle school-desk laminate rather than a highly patterned wood texture.
Development branch created for testing new Pen Battle features.