# Sweet 2026

A cozy 3D cake game. Bake a cake with a friend, cover it in flags for everything you did in 2026, then blow out the candle.

### [Play it here](https://shreyakat21.github.io/Sweet2026/)

It runs in your browser on a computer or phone, with nothing to install and no account.

## How to play

1. Open **https://shreyakat21.github.io/Sweet2026/** and pick **Start Game**.
2. Type your name, then choose how to bake:
   - **With a friend:** pick **Create a room** and send them the code or the invite link. Baking starts when you're both ready.
   - **On your own:** pick **Play solo**.
3. Build the cake: stand, shape, tiers, frosting, drip, and toppings. Not sure where to start? Pick **Surprise me** on the first step for a ready-made cake, then change anything you like.
4. Plant a flag for each thing you did in 2026.
5. Make a wish and blow out the candle. Turn on the camera and pucker up like you're blowing, blow into the microphone, or pick **Tap to blow**.
6. Watch the fireworks, then save your cake, get a picture of it, or share a link that opens it in 3D.

Baking with a friend? The heart button sends quick reactions, and the speech bubble opens a chat.

The first room of the day can take about a minute to open, because the free game server naps when nobody's playing. Solo baking starts right away.

## Run it on your computer

You need Node 20.19 or newer, or 22.12 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5180. The game server runs alongside it on port 3180 (check http://localhost:3180/health).

| Command | What it does |
|---|---|
| `npm run dev` | Starts the client and server together |
| `npm run dev:phone` | The same, and also opens the game to phones on your wifi |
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

The bakery behind the cake is a small 3D room, drawn once at startup through a lens blur and reused as the background.

## Playing on phones

Stop `npm run dev`, run `npm run dev:phone`, and open the `Network` address it prints on a phone that's on the same wifi. Windows may ask to let Node through the firewall. The camera and microphone stay off there, because browsers only allow them on `https://`, so use **Tap to blow**. The published site has no such limit.

Phones start in a lighter mode: smaller shadows, plain panels instead of frosted glass, and fewer sparkles. Any device that can't hold about 45 frames a second steps down further by itself. The levels are in `client/src/lib/quality.ts`.

## Sounds

Every sound is made in code in `client/src/lib/sound.ts`, so there are no audio files. `moments.ts` watches the cake and decides what happened, and `soundtrack.ts` picks the sound. The mute button is on every screen and is remembered.

## Baking together

To try it on one computer:

1. Run `npm run dev` and open http://localhost:5180 in two tabs, side by side in separate windows if you can.
2. In the first, pick **Start Game**, type a name, and pick **Create a room**.
3. Pick **Copy invite link**, open it in the second tab, type another name, and pick **Join**.
4. Pick **I'm ready!** in both.

Each tab is its own player. Open the invite link in a new tab rather than using the browser's "Duplicate tab", which copies the first player's seat.

How it works:

- The server keeps the real cake. Your own edits show right away, and the server's answer settles any disagreement.
- Both players share one view: the same step, the same camera angle, and each other's piping bag. If one is writing or placing something, they finish that first and then catch up.
- Every two seconds the game checks that it hasn't missed anything, and fixes it if it has. Nobody needs to refresh.
- You can undo only your own changes, and edit or remove only your own flags.
- **Surprise me** swaps the whole cake for both players. Flags stay, and whoever picked it can undo it in one go.
- Chat messages go through the server and stay in its memory only while the room is open. They're never saved to disk. If someone new takes over a seat, the old messages are cleared first.
- If a connection drops or a page reloads, the player gets their seat back. A friend who can't return can be replaced by anyone with the code.
- Rooms live in the server's memory. If the server restarts, the players' own copies reopen the room within a few seconds, though undo starts fresh. An empty room is cleared after 30 minutes.
- Camera and microphone data is never sent, only the fact that someone blew.

## Blowing out the candle

- The camera and microphone only work on `https://` or `localhost`. Browsers block them everywhere else.
- Video and sound are read on your device and never sent or stored. The face model (`client/public/models`) and its code are served by the game itself.
- Is it too easy or too hard to blow out? Change the thresholds in `shared/src/blowConfig.ts`.
- `@mediapipe/tasks-vision` is pinned to 0.10.17 on purpose. Version 1.4.0 sends usage metrics to Google.

## Saved cakes

A solo cake in progress survives a reload, but not closing the tab.

Cakes are saved in this browser's local storage, so they stay on one device and go away if you clear the site's data. Each cake is its own entry (`sweet2026-cake-…`) and is checked by `parseSavedCake` in `shared/src/savedCake.ts` before it's shown.

## Sharing a cake

**Copy link** (or **Share cake** on a phone) makes a link that opens the cake in 3D, for a cake you've just finished or one from Saved Cakes. Friends can turn it, read the flags, and get a picture, but not change it.

- The whole cake is packed into the link, after the `#`. Nothing is stored online, and browsers don't send that part to the web server.
- Anyone with the link can read the flags and the bakers' names, and a link can't be taken back.
- Links have to keep working once they're shared. The packing is in `shared/src/cakeLink.ts`. Cakes refer to flavors, toppings, and colors by their place in the lists in `types.ts` and `tokens.ts`, so only add new ones to the end. A test opens a link from the first version to catch mistakes.

## Putting it online

The game is files, which GitHub Pages hosts for free. Rooms also need the small server in `server/`, which Pages can't run. Without it, the site offers solo baking only.

### 1. The game, on GitHub Pages

1. On GitHub, open the repo's **Settings > Pages** and set **Source** to **GitHub Actions**. This is needed once.
2. Push to `main`, or open **Actions > Publish to GitHub Pages** and pick **Run workflow**.
3. The game appears at https://shreyakat21.github.io/Sweet2026/ in a few minutes.

Every push to `main` runs the tests and publishes again. The steps are in `.github/workflows/pages.yml`.

### 2. The server, on Render

1. Sign in at https://render.com and pick **New > Blueprint**. Choose this repo. `render.yaml` fills in the rest, including the free plan.
2. When it's live, open its address with `/health` on the end. You should see `{"ok":true}`.
3. On GitHub, open **Settings > Secrets and variables > Actions > Variables** and add `SERVER_URL` with the server's address, such as `https://sweet-2026-server.onrender.com`.
4. Run the **Publish to GitHub Pages** workflow again. **Start Game** now offers rooms.

If you gave Render the repo's public address instead of connecting your GitHub account, it doesn't update by itself. After changing `server/` or `shared/`, open the service on Render and pick **Manual Deploy**.

Render's free servers sleep after 15 quiet minutes and take about a minute to wake. The game says so while it waits. Restarts close any open rooms, but players keep their cakes.

**Railway instead:** make a project from this repo, set the start command to `npm start`, add a `CLIENT_ORIGIN` variable set to `https://shreyakat21.github.io`, then generate a domain under **Settings > Networking**. Carry on from step 2.

### If something's wrong

| What you see | What to check |
|---|---|
| The workflow stops at "configure-pages" | Pages isn't set to **GitHub Actions** yet |
| **Start Game** goes straight to baking alone | `SERVER_URL` is missing, or the workflow hasn't run since you added it |
| "We can't reach the bakery right now" | Open the server's `/health` address. If that works, `CLIENT_ORIGIN` on the server doesn't match the game's address |
| Friends lose each other at random | Run only one copy of the server. Rooms live in its memory |

### Settings

| Where | Name | What it is |
|---|---|---|
| Client build | `VITE_SERVER_URL` | The server's address. Leave it out when both share one address |
| Client build | `BASE_PATH` | Folder the game is served from, such as `/Sweet2026/` |
| Client build | `SITE_URL` | The game's full address. Chat apps need it to show the preview picture (`client/public/preview.jpg`) |
| Client build | `VITE_FILES_ONLY` | `true` hides rooms when there's no server address |
| Server | `CLIENT_ORIGIN` | Addresses allowed to connect, separated by commas |
| Server | `PORT` | Set by the host |

## Milestones

- [x] 1. Scene, stands, camera, landing page
- [x] 2. Solo cake builder
- [x] 3. Accomplishment flags
- [x] 4. Candle, blow detection, fireworks
- [x] 5. Save, gallery, PNG export
- [x] 6. Multiplayer
- [x] 7. Sounds, polish, deploy guide
