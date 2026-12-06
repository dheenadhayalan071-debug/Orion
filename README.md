# ORION: The Protocol

A mobile-first, offline-capable single-player narrative adventure set in Novara. The playable campaign now spans five authored chapters and 15 gated objectives, across the five-floor headquarters, Central Novara, the Research Institute, Old Quarter, Azure Coast, Verdant Canopy, and Sector 09.

## Run, test, build

```sh
npm install
npm run dev       # Vite preview; entire game and scripted companion run locally
npm test          # mission/save-system tests
npm run build     # type-check app/config; then production bundle
```

Vercel deployment uses `vercel.json`. The browser's first-load bundle defers the WebGL game scene until it is needed. The generated Three.js scene chunk is large and has not been profiled on a physical Android device.

## Play the five-chapter campaign

- Start at the Atrium terminal to accept the Novara invitation. The Mission Log tracks all 15 objectives and shows locked prerequisites.
- Track an active objective to travel to its district and floor. Complete field interactions with **E / Space** or the on-screen button; the district map opens routes as the story reveals them.
- The campaign follows the first Aether signal, its source records, Novara’s hidden relay network, and the AETHER Protocol. Investigate the Institute, workshops, coastal receiver, green grid and Sector 09 node.
- After Chapters 02–04, make a field decision that adds distinct evidence and unlocks the next chapter; at the final relay, choose to transmit the signal or preserve the archive. Choices are saved locally and shown in the campaign debrief.
- Evidence, inventory, memories, Sera’s relationship, mission progress, camera, settings and placed HQ objects persist on the device.

### Controls

- **WASD / arrows:** move · **E / Space:** interact · **O:** ORION · **Escape:** pause.
- Touch: left virtual stick to move and drag on the right side to look; contextual ORION / interact controls remain in reach.
- Camera toggle preserves position. First-person and third-person both work in the WebGL scene.

## Persistence, privacy, and offline behavior

- IndexedDB is the primary local save. It has a versioned schema, automatic previous-save backup, v1 localStorage migration, portable-backup import validation, and a localStorage/in-memory fallback for restricted storage.
- The PWA manifest, install prompt, generated versioned service worker, full same-origin app/game/font precache, update notice, online/offline state, resume flow, and local scripted ORION fallback are included. Fonts are self-hosted. A first visit needs a connection to precache the production app and game assets.
- No telemetry or microphone access is activated automatically. Microphone permission is requested only after the player taps the voice-input control. Browser speech synthesis supports selectable installed voices, rate and voice-volume controls.
- This is a private, single-player, offline-first build: there are no accounts, cloud saves, telemetry, AI service endpoints, or backend dependencies. ORION is a fictional locally scripted companion.
- Use Settings → Private local save to export a JSON backup before changing devices, import a previously exported save after confirmation, or erase local story data and recovery copies. Keep backup files somewhere private; they are not encrypted by the game.
- Data stays in this browser profile on this device. A PWA first visit needs a connection to download app/game assets; after successful caching, the game is designed to open offline. Browser storage may still be cleared by the user or evicted by the OS, so periodic manual exports are recommended.

## Architecture

- `src/game/World.tsx`: Three.js / React Three Fiber world, five HQ interiors and six district scenes, player movement/collision and camera.
- `src/game/store.ts`: authored mission progression, story state, versioned IndexedDB saves, validation and local recovery.
- `src/game/content.ts`: Authored five-chapter mission chain, district point-of-interest data and prerequisite progression.
- `src/App.tsx`: cinematic menu, mobile HUD, input, mission/map/archive/inventory/HQ/settings/ORION interfaces.
- `src/game/audio.ts`: optional generated ambient bed respecting sound and volume settings.

## Release status

The playable build now includes all five campaign chapters, 15 ordered objectives and seven explorable locations, with the single-player/no-backend constraint preserved. It is **not yet a verified public release**: narrative branches and NPC arcs remain limited, environments use procedural geometry, original production art/audio are incomplete, and physical Nothing Phone 4a acceptance runs have not been performed. See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for outstanding gates. Automated build/tests pass; device FPS, launch time, offline/update behavior and long-session stability remain unmeasured.
