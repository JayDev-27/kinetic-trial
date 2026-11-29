# Kinetic Trial

**Replay one run under two hitbox rules.** Kinetic Trial is a browser experiment about what happens when a user clicks a moving control slightly behind its current position. It records twelve attempts, scores each with an exact and a swept hitbox, and gives each decision a scrubbable replay.

![Kinetic Trial in Chromium desktop, with the 3D hitbox diagram and experiment setup](docs/desktop.png)

## Why build it?

Moving-target acquisition research studies how timing and spatial control shape selection. The [2025 CHI multi-lane study](https://doi.org/10.1145/3706598.3713411) models timing and lane choice, and [a comparative evaluation of pointing and crossing](https://pmc.ncbi.nlm.nih.gov/articles/PMC12743128/) discusses expanding a moving target's activation area with a tail. Kinetic Trial turns that idea into an inspectable interaction prototype. Because both rules score the same recorded events, you can see exactly which decisions come from the rule change.

## Run it

Requires Node.js 22.12 or later with npm. From a checkout:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173. To inspect the production build, run `npm run build` and then `npm run preview`.

1. **Explore example results** opens a labeled synthetic run with six exact hits, three swept-only hits, two misses and one timeout.
2. **Start run** records the first primary click or tap for each of twelve targets. Choose moving or stationary targets and a 2.4- or 4-second deadline. Cancel from the panel or press Escape.
3. Choose a trial to read the outcome and measured distances. Move the timeline slider to inspect the target and its swept area at any point. **Jump to recorded moment** returns to the recorded position.
4. **Export JSON** downloads the versioned run with its seed, field dimensions, paths, event positions and times, and both distance calculations. Runs live in memory until you leave or reload.

<img src="docs/mobile.png" width="360" alt="Mobile Chromium replay showing a swept-only hit, scoring totals, target, and timeline">

## How scoring works

The exact hitbox is the disk at the browser event time. The swept hitbox is the union of that disk at every point in the previous 120 ms, clamped to the start of the trial. With linear motion, that union is a capsule. The scorer computes the point's distance to the current center and to the nearest point on the swept centerline, then compares each distance with the same radius. Stationary targets produce identical scores under both rules. Timeouts are reported separately from clicks outside both areas.

Targets cross six lanes in both directions in a seed-derived order. The arena and replay use CSS geometry. The explanatory Three.js/WebGL diagram responds to scrolling and has a static inline fallback. Reduced-motion preference starts the app in stationary mode and skips the animated diagram. The app has no backend, telemetry, external assets, or account requirement.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The model tests cover geometry, boundaries, reproducible trial generation and the example's expected counts. The browser suite checks the production preview in desktop Chromium and Pixel 7 emulation. It exercises pointer and touch capture, timeouts, cancellation, replay, export, the scroll-linked WebGL view and both fallback modes.

## Limits

- A swept-only hit can be intended or accidental. The experiment reports changed outcomes and does not measure intent, training effects or performance under two feedback policies.
- Each trial has one target on a straight path. There are no nearby competing controls, variable-speed trajectories, or multiple attempts per target.
- Browser event timestamps and animation frames approximate what was visible. This setup does not measure screen, device or OS latency. Target size and speed can vary with field dimensions, so cross-device totals are descriptive.
- The timed field needs a pointing device. The example, results and export controls can be used by keyboard.

The diagram, test data and screenshots are original to this project. Three.js, Vite and Playwright retain their respective upstream licenses.

## Trajectory instrument

A graduated plate makes the instantaneous target and its swept area visible as the page scrolls. The numbered replay strip uses the outcomes of the captured run and shares its selection with the trial picker. The stationary-target mode, example run, JSON format and scoring window use the existing model.

Instrument surfaces differ by brightness. The chartreuse target, selected trial and primary controls guide the eye through capture and replay. [Linear style study](https://styles.refero.design/style/90ce5883-bb24-4466-93f7-801cd617b0d1)

Parallel projection keeps the target legible while the plate tilts. [Three.js OrthographicCamera documentation](https://threejs.org/docs/pages/OrthographicCamera.html)

System sans and system monospace use locally installed fonts. The sighting plate, etched divisions and target geometry are procedural. The distributed Three.js MIT notice is in `public/licenses/Three-MIT.txt`.

## GitHub Pages build

The Pages workflow tests the project and publishes the contents of `dist/` from `main`. Its production build command is `npm run build`. The project site runs under `/kinetic-trial/`.
