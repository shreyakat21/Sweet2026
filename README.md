# Sweet 2026

A cozy 3D cake game. Bake a cake with a friend, cover it in flags for everything you did in 2026, then blow out the candle.

## Run it

You need Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5180. The game server runs alongside it on port 3180 (check http://localhost:3180/health).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the client and server together |
| `npm run typecheck` | Checks types in every package |
| `npm test` | Tests the shared cake rules |
| `npm run build` | Builds the client into `client/dist` |
| `npm start` | Runs the server on `PORT`, or 3180 |

## Layout

- `shared/` has the design tokens, types, limits, and cake surface math used by both sides
- `server/` is the Node and Socket.io server
- `client/` is the Vite, React, and React Three Fiber app
  - `scene/` camera, lighting, table, bakery backdrop, effects
  - `cake/` stands, tiers, frosting, drips, toppings (all built in code)
  - `screens/` and `ui/` the 2D overlay

The bakery behind the cake is a small 3D room, drawn once at startup through a lens blur and reused as the background. The game lowers its own visual quality if the frame rate drops.

## Milestones

- [x] 1. Scene, stands, camera, landing page
- [x] 2. Solo cake builder
- [x] 3. Accomplishment flags
- [ ] 4. Candle, blow detection, fireworks
- [ ] 5. Save, gallery, PNG export
- [ ] 6. Multiplayer
- [ ] 7. Sounds, polish, deploy guide
