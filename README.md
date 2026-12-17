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
| `npm test` | Tests the cake rules, the room rules, and the server over real sockets |
| `npm run build` | Builds the client into `client/dist` |
| `npm start` | Runs the server on `PORT`, or 3180 |

## Layout

- `shared/` has the design tokens, types, limits, and cake surface math used by both sides
- `server/` is the Node and Socket.io server
- `client/` is the Vite, React, and React Three Fiber app
  - `scene/` camera, lighting, table, bakery backdrop, effects
  - `cake/` stands, tiers, frosting, drips, toppings (all built in code)
  - `net/` the connection to the game server
  - `screens/` and `ui/` the 2D overlay

The bakery behind the cake is a small 3D room, drawn once at startup through a lens blur and reused as the background. The game lowers its own visual quality if the frame rate drops.

## Baking together

To try it on one computer:

1. Run `npm run dev` and open http://localhost:5180 in two tabs, side by side in separate windows if you can.
2. In the first, pick **Start Game**, type a name, and pick **Create a room**.
3. Pick **Copy invite link**, open it in the second tab, type another name, and pick **Join**.
4. Pick **I'm ready!** in both.

Each tab is its own player. Open the invite link in a new tab rather than using the browser's "Duplicate tab", which copies the first player's seat.

How it works:

- The server keeps the real cake. Your own edits show right away, and the server's answer settles any disagreement.
- You can undo only your own changes, and edit or remove only your own flags.
- If a connection drops or a page reloads, the player gets their seat back. A friend who can't return can be replaced by anyone with the code.
- Rooms live in the server's memory, so restarting the server closes them. Players keep the cake they were making and can finish it alone. An empty room is cleared after 30 minutes.
- Camera and microphone data is never sent, only the fact that someone blew.

When the client and server are on different hosts, build the client with `VITE_SERVER_URL` set to the server's address, and run the server with `CLIENT_ORIGIN` set to the client's address.

## Blowing out the candle

- The camera and microphone only work on `https://` or `localhost`. Browsers block them everywhere else.
- Video and sound are read on your device and never sent or stored. The face model (`client/public/models`) and its code are served by the game itself.
- Is it too easy or too hard to blow out? Change the thresholds in `shared/src/blowConfig.ts`.
- `@mediapipe/tasks-vision` is pinned to 0.10.17 on purpose. Version 1.4.0 sends usage metrics to Google.

## Saved cakes

Cakes are saved in this browser's local storage, so they stay on one device and go away if you clear the site's data. Each cake is its own entry (`sweet2026-cake-…`) and is checked by `parseSavedCake` in `shared/src/savedCake.ts` before it's shown.

## Milestones

- [x] 1. Scene, stands, camera, landing page
- [x] 2. Solo cake builder
- [x] 3. Accomplishment flags
- [x] 4. Candle, blow detection, fireworks
- [x] 5. Save, gallery, PNG export
- [x] 6. Multiplayer
- [ ] 7. Sounds, polish, deploy guide
