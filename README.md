# Pepsiman Runner

A complete, self-contained 3D arcade runner made with Three.js. Run through a sunlit coastal city, dodge delivery trucks, jump barriers, slide beneath gates, and collect cans to unleash Pepsi Rush.

![Running beside the pier on Pacific Coast](docs/previews/coast.webp)

[Title screen](docs/previews/menu.webp) · [Downtown](docs/previews/downtown.webp) · [Sunset Strip](docs/previews/sunset.webp) · [Phone layout](docs/previews/phone.webp) · [Original view](docs/previews/previous.webp)

## Play locally

The game requires WebGL 2 and browser hardware acceleration. With a copy of `exports/Pepsiman-Runner.html`, you can open that file directly in a browser and play offline.

To work on the game from source, use Node.js 18+.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173. All artwork, typefaces and game code load from the same location.

```sh
npm run build          # Static web build in dist/
npm run preview        # Serve that build locally
npm run build:offline  # Create a single portable exports/Pepsiman-Runner.html
npm test               # Gameplay, cues, graphics, rig and performance budget checks
```

Serve the web build from a static host or run the preview command. The offline copy lives in `exports/` so it survives a fresh web build. Each browser origin maintains its own scores and settings.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move left / right | ← / → or A / D | Swipe left / right, or touch buttons |
| Jump | ↑, W, or Space | Swipe up or ↑ button |
| Slide / dive from a jump | ↓ or S | Swipe down or ↓ button |
| Pause / resume | Esc or P | Pause button |
| Mute / unmute | M | Menu sound button or pause settings |
| Start / retry | Space or Enter | Run button |

## Game modes

- **Endless run** gives you three lives, increasing speed and a personal score to beat.
- **90-second rush** challenges you to score as much as possible before time runs out. Losing all three lives also ends the run.

Both modes save independent personal bests on the current device. A countdown prepares the player before starting or resuming. The game pauses when the tab becomes hidden or the window loses focus.

## Gameplay

- Cans earn 10 points, with a combo level added every 6 consecutive pickups, up to ×5. A 1.5-second gap or a collision breaks the streak. Rush preserves an earned combo but its magnet pickups cannot increase it.
- Fill the fizz meter through pickups, close calls, and missions. A three-second **Pepsi Rush** grants invincibility, a magnet across lanes, and double points on pickups and clears. It has a four-second recharge delay, and collisions drain 35% of the meter.
- After the short tutorial, traffic gates, full-width jump/slide rows, and mixed obstacles require active decisions. Speed rises from 20 to 40 m/s. Row spacing tightens from 1.7 to 1.05 seconds, with a small random variation. Every row has a clear or actionable route. Moving trucks stay out of the guaranteed route.
- Jump and slide missions require actually clearing a hazard. Empty-road inputs, tutorial forgiveness, and invincibility cannot complete them. Distance earns a flat 0.2 points per meter.
- Challenge records use a fresh local score table because the scoring rules changed. Previous records remain stored under the original key.
- Three rotating missions award bonus points and fizz. Survival missions reset their unfinished progress on a hit.
- Collisions cost one life and grant a short recovery window. The first jump and slide lessons offer a forgiving retry.
- Trucks require a lane change. Low striped barriers and barrels can be jumped. Overhead striped gates require a slide. Ramps launch the runner.
- Each 600 metres advances through Pacific Coast, Downtown, and Sunset Strip lighting.

## Graphics and sound

Open **Pause → Graphics** to switch rendering modes during a run. The interface stays at the display's native resolution.

| Mode | Appearance and performance |
| --- | --- |
| Auto | Starts with the full renderer on desktop and lighter effects on touch devices and CPUs with four or fewer logical cores. Adjusts resolution after sustained frame-rate changes. |
| High quality | Uses four-sample antialiasing, 2048-pixel shadows, wet-road reflections and screen-space ambient occlusion. The render buffer is capped at 4.2 million pixels. |
| Performance | Uses edge antialiasing and 1024-pixel shadows. Skips the extra reflection and occlusion passes. The buffer is capped at 1.65 million pixels. |

**Reduce motion** holds the menu still and reduces camera movement, screen effects and particles during play. The setting defaults to the operating system's motion preference. Music and effects are synthesized with Web Audio after the first interaction.

The three districts share a continuous street with animated palms, a moving Ferris wheel, ocean waves, parallax shop interiors and lighting that changes with distance. The runner uses a skinned model, articulated trainers and a reflective suit. Blue up arrows mark jumps, amber down arrows mark slides and red crosses warn of blocked lanes.

See [art sources and rendering notes](docs/ART.md) for the bundled model, scanned materials, sky panoramas and typefaces.

## Project layout

- `src/game/Game.js` — game states, scoring, health, modes, and integration
- `src/game/Player.js`, `CameraRig.js`, `Input.js` — character, camera, and controls
- `src/game/RunnerRig.js`, `Suit.js`, `Assets.js` — skinned runner, materials and asset loading
- `src/game/World.js`, `CityBatch.js`, `ObstacleArt.js` — city blocks, batching and obstacles
- `src/game/Daylight.js`, `Lens.js`, `Graphics.js` — lighting, post-processing and rendering modes
- `src/game/Obstacles.js`, `Collectibles.js` — obstacle patterns, collision, and pickups
- `src/game/Fizz.js`, `Missions.js` — boost and mission systems
- `src/game/Audio.js`, `FX.js`, `UI.js` — feedback, audio, menus, and HUD
- `scripts/` — automated regression checks

This fan-made arcade tribute has no affiliation with or endorsement from PepsiCo.
