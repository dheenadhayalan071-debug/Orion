# ORION: The Protocol — release plan and implementation status

## Direction

Deliver the complete authored single-player story loop—exploration, evidence, local ORION, player choice and persistent HQ—then treat physical Android acceptance, performance measurements and production asset polish as release gates. The hosted backend/account paths are intentionally out of scope.

## Completed in this branch

### Playable foundation + five-chapter campaign

- [x] React/TypeScript/Vite and modular game-state/content boundaries.
- [x] Three.js / React Three Fiber WebGL scene, first-/third-person camera, keyboard, touch movement, right-side look drag, left-handed touch layout, collision and battery/balanced/performance rendering profiles.
- [x] Five playable HQ interiors plus Central Novara, Research Institute, Old Quarter, Azure Coast, Verdant Canopy and Sector 09 scenes; district travel unlocks through story progress.
- [x] Elevator/floor navigation through the HQ interface, persistent place/pick-up furniture customisation, city map, district travel, discoverable points, Sera Vale interaction/relationship.
- [x] Five authored campaign chapters with 15 prerequisite-gated field objectives, three mandatory stored decisions that add distinct evidence and gate later chapters, plus story rewards, attribute progression and a two-outcome ending choice.
- [x] Evidence archive, inventory inspection, mission-reward attributes (observation/engineering/insight), persistent memories and an authored finale choice.
- [x] Context-aware scripted local ORION, browser speech input/output, voice selection/rate/volume. No remote AI service.
- [x] IndexedDB primary save with schema versioning, legacy migration, automatic local backup, corrupt-save recovery and bounded import validation.
- [x] Cloud/account/backend dependencies removed for the single-player personal build; local IndexedDB save, validated portable backup import/export and explicit local erase controls.
- [x] Installable PWA metadata/prompt, generated same-origin shell/asset precache, offline fallback and connection status; no online game services.
- [x] Automated game-state tests for all five chapter chains/15 objectives, point-of-interest coverage, reward gates, portable backups, recovery-safe erase, furniture and unique discoveries.

### Validation done here

- `npm test`: **8/8 tests pass**, covering campaign order/finale gate, portable backup round-trip and erase coverage.
- `npm run build`: **passes** (client/config TypeScript + Vite production bundle). The 688 kB Three.js vendor chunk still triggers Vite's size advisory.
- `npm audit --audit-level=moderate`: **0 vulnerabilities**.
- `git diff --check`: **passes**. No physical device has been tested.
- Initial shell bundle defers the 3D scene; Three.js is still a 689 kB raw / 177 kB gzip chunk. No physical-device performance claim is made.

## Remaining work to satisfy the full release specification

### P1/P2 narrative and world production

1. Deepen the five-chapter narrative with outcome-specific scenes, later dialogue consequences and additional Sera/NPC arcs. The three intermediate decisions are recorded and gate progression, but do not yet create distinct scene branches; replayable chapter paths are not implemented.
2. Replace procedural district geometry with production environments, authored character models, animation, environmental documents/recordings, and richer scene-specific interactions. Current scenes are prototype geometry and interaction points.
3. Complete original soundtrack/ambience production, accessibility controls and expanded remapping. Weather, time-of-day and action sequences are not implemented; large-scale combat remains out of scope.
4. Expand progression beyond the five-step Observation/Engineering/Insight reward tracks and finish equipment/wardrobe/storage/room-layout options.

### Persistence and production operations

5. Verify local save recovery, first-run offline caching, portable export/import between real devices, and erase behavior in current target browsers; storage remains browser-managed and backups are unencrypted JSON.
6. Finish update-available notification and automated browser/device E2E coverage. Do not add telemetry or hosted accounts unless the product owner explicitly reverses the solo/offline requirement.
7. Add release asset compression/LOD/occlusion, load-time budgets, memory and GPU profiling; tune scene size and graphics presets from measurements.

### Physical release gate — not verified

The build is not a public release candidate until these checks pass on a physical Nothing Phone 4a and agreed fallback Android devices:

- [ ] Install from a fresh browser profile and add to home screen; verify cold-start/loading and update/resume behavior.
- [ ] Measure stable 30 FPS balanced and 60 FPS performance scenes; profile GPU/memory and a 30-minute session.
- [ ] Complete all five chapters end-to-end twice, including both finale choices, and verify travel, interaction, camera/input/collision across rotation.
- [ ] Refresh, background/resume, disconnect network, deny microphone, use low-battery profile, deny/disable storage, and recover a deliberately corrupt save.
- [ ] Verify local backup export/import, corrupt backup rejection, recovery-copy behavior and erase on target Android browsers; confirm no network account/API dependencies are required.
- [ ] Meet agreed app-shell startup, local-save latency, crash-free session and accessibility acceptance targets.

## Product boundaries

Multiplayer, trading, procedural worlds, unrestricted generated missions, huge continuously rendered maps, large-scale combat and external productivity integrations remain out of scope. Story canon remains authored; ORION is scripted locally and cannot change game state or canon.
