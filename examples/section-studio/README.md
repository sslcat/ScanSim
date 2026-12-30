# Section Studio

I wanted to know how a text editor, a 3D model and an exercise score could agree while a learner was still editing. Section Studio lets you move a horizontal plane through three blocks, inspect the source behind a selection and replay a previous attempt. It builds on ScanSim’s [existing room sampler](../layout/geometry.ts).

![Chrome showing the live 3D view, inspector, synchronized source and a successful check](results/chrome-practice.png)

The three activities use synthetic geometry. The project is a programming and interaction design exercise. It has no participant accounts, clinical purpose, norming data or claims about learning outcomes.

## Try it locally

The example has its own package and lockfile. Run from the ScanSim repository root using Node 24 and npm. The paths also work in PowerShell.

```sh
cd examples/section-studio
npm ci --ignore-scripts
npm run check
npm test
npm run build
npm start
```

Open [localhost](http://127.0.0.1:3000). If that port is occupied, use `npm start -- --port 3400` and the matching URL. No root Vue packages, API keys, hosted account, Python or database are needed for this example. To run the optional browser checks after a production build, install Chrome and run these commands from this same directory.

```sh
npx playwright install firefox
npm run browser
npm run controls
npm run review
npm run benchmark
```

The commands start their own temporary loopback server and close it on completion. New output goes to the ignored `scratch/` folder. Browser verification needs WebGL 2. The app itself has a 2D fallback when the browser cannot create a context.

## Comparing two slices

I wanted the review screen to explain why a different height changed the result. Check the initial Overlap exercise at 90 cm, move to 141 cm and check again. Open Review and choose Compare on the first attempt. The plane moved up 51 cm, entered B and left C. Choosing Needs revision hides the correct row while retaining it as the comparison target.

![Chrome showing a comparison between the first attempt and the latest result for the same exercise](results/chrome-review.png)

[Phone layout in Firefox](results/firefox-review-mobile.png) · [Playwright observations](results/review.json) · [Practice guide](STUDY.md#comparing-attempts)

Each mounted editor gets a separate Redux Toolkit store. The [session slice](lib/session.ts) passes edits and score responses to the existing geometry workspace reducer. Only scored revisions enter the list. A selector compares a pinned revision with the newest result for that exercise across the retained 30 checks. It drops the pin when that revision expires. The [React view](app/History.tsx) uses Bootstrap layout utilities for wrapping controls and feedback. A refresh starts a new practice session. Enabling MongoDB adds an independent archive of preset positions, without saving the local review history.

Run `npm run review` after building. Playwright exercises the same production server in Chrome and Firefox with a real scoring request, keyboard selection, filtering, replay and a fresh load. The tests include a different exercise as the most recent item to catch accidental comparisons across layouts.

## Moving the plane one centimeter

A wide slider works well with a mouse. At phone width, hitting 141 cm instead of 140 can take several attempts. I added two step buttons and kept the keyboard controls of a native range input.

![Chrome with keyboard focus on the increase button at 141 cm](results/chrome-height.png)

[Small-screen view in Firefox](results/firefox-narrow-height.png) · [Recorded results](results/controls.json) · [Design decisions and exercises](STUDY.md#the-height-control)

The server renders the label, slider and output. After hydration, a custom element puts the original slider between two buttons in an open shadow root. The label stays associated with the input. A step reaches the same source editor and scoring code as a drag. Removing the element disconnects its observer.

Run `npm run controls` after the production build and Playwright browser setup. To reproduce the complete sequence from this folder with Chrome installed:

```sh
npm ci --ignore-scripts
npx playwright install firefox
npm run check
npm test
npm run build
npm run browser
npm run controls
```

The Chrome and Firefox tests check bounds, focus, keyboard controls, editor synchronization, unmounting, remounting and scoring. At widths of 360 and 1,320 CSS pixels, each axe-core 4.14.1 check of the control row passed 12 rules and reported zero violations. Two rules needed manual review in each run, covering contrast and label matching. The tests separately check the accessible names and calculated foreground/background contrast of the two step buttons, readout and score button. Ratios in the tested state ranged from 5.85 to 8.43. See the [test](tests/controls.ts) for the scope. Full-page conformance and screen-reader behavior remain unverified.

The test uses the [Playwright accessibility workflow](https://playwright.dev/docs/accessibility-testing). The control uses [HTML slots](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/slot), the [custom element lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) and the [native slider keyboard pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/).

### Two-minute walkthrough

1. In **Overlap**, check the initial height. A and C intersect the plane. The result identifies B as missing and C as extra.
2. Click the orange solid. Its line in CodeMirror and its row in the inspector become active. Select another block through the source or keyboard-accessible inspector. Drag to orbit.
3. Set the height to 141 cm using the slider or edit the slice line. Check the answer. Visit **Isolation**, then return to see the previous draft.
4. Change a block coordinate. The preview updates, while scoring pauses until the original arrangement is restored. An invalid line pauses the preview and shows the line number.
5. Open **Review** to replay an earlier attempt. Replay replaces the draft for that exercise. The session retains at most 30 attempts and keeps solved status separately. Reloading resets both. To revisit a cut after a reload, enable the [local archive](#local-archive).

![Firefox showing four real checks and replay controls](results/firefox-history.png)

[Small-screen capture at 390 pixels](results/chrome-narrow.png) · [Interview and debugging workshop](STUDY.md)

## Local archive

I wanted to reopen a useful cross section after a refresh without storing a person's editor buffer. An exercise and an integer height uniquely describe the view. The server can reconstruct the geometry and score it again.

![A saved 141 cm cut replayed in Chrome](results/archive-replay.png)

The feature is off by default. Use dedicated, local test instances bound to loopback. Start MongoDB on a port such as 27017 and, optionally, a Redis-compatible cache on 6379. Keep the web process on loopback too. The app uses the **scansim_studio** database, **slices_v1** collection and a **section-studio:v1:** cache prefix. Avoid sharing a cache between different databases. These services are for a trusted development machine.

```powershell
# After npm ci and npm run build
$env:SCANSIM_MONGO_PORT = "27017"
$env:SCANSIM_CACHE_PORT = "6379"  # omit for MongoDB only
npm start
```

Move the Overlap plane to 141 cm and choose **Check slice**. In **Review**, save the last check. Reload, return to **Review**, then choose **Open** twice, returning to Review between opens. A cold lookup reads MongoDB. A warm lookup can use the cache for up to 120 seconds. Neither replay awards credit. The list shows the 12 most recently created unique positions. Saving an earlier position again leaves its original timestamp intact.

![A live save and two other positions in the archive](results/archive-library.png)

```mermaid
flowchart LR
    View[Review tab] -->|PUT preset and height| Route[Local Next.js route]
    Route -->|Idempotent upsert or latest list| DB[(MongoDB)]
    View -->|GET one position| Route
    Route -->|Lookup| Cache[(Garnet)]
    Cache -->|Miss or unavailable| DB
    DB -->|Fill on miss| Cache
    Route -->|Recompute cuts| View
```

The [route](app/api/v1/slices/route.ts) accepts an empty PUT to `/api/v1/slices?lesson=overlap&height=141`. A new key returns 201 and a repeat returns 200. GET on the same URL replays the slice. GET without parameters reads the latest list directly from MongoDB. A versioned, unique key and a single-document upsert handle concurrent writes. Each record contains only that key, the preset, height and first save time. [Replay](lib/slices.ts) derives results from the original geometry even on a cache hit. If the database is reset or presets change, clear the dedicated test cache or bump the namespace and collection version before reuse.

### Reproduce the storage checks

I used Node 24.22.2, MongoDB Community 8.0.40, Microsoft Garnet 2.2.15 and Chrome 159 on Windows. These database servers are external prerequisites for this check. The MongoDB Node driver uses Apache-2.0 and the Redis client uses MIT. No server binaries or database files ship with the example.

```powershell
# Set these paths to your local executables. No running database is needed.
$env:MONGOD_BIN = (Get-Command mongod).Source
$env:GARNET_BIN = (Get-Command GarnetServer).Source
npm run check
npm test
npm run build
npm run archive
```

The [live test](tests/archive-live.ts) launches both processes with fresh data on temporary loopback ports, checks the database independently, opens Chrome and stops the temporary processes. Scratch data and logs stay in the ignored scratch directory. The [recorded run](results/archive.json) produced one new document and 15 repeat responses from 16 simultaneous saves. Chrome restored the 141 cm selection after a reload. With Garnet stopped, the same lookup fell back to MongoDB. This verifies behavior in a local failure scenario. It gives no throughput or production durability estimate. The cache ran on Garnet using the Redis protocol. A separate Redis server was not tested.

## Data flow

```mermaid
flowchart LR
    A[CodeMirror edits] --> B[Versioned draft per exercise]
    C[Height slider] --> D[Replace one token]
    D --> B
    B --> E[Typed parser and spans]
    E --> F[Three.js model and clipped samples]
    F --> G[Raycast and stable block ID]
    G --> H[Source selection and inspector]
    B --> I[POST /api/score]
    I --> J[Parse again and check fixed geometry]
    J --> K[Compare intersections with target set]
    K --> L{Current revision and exercise?}
    L -->|Yes| M[Feedback and replay]
    L -->|No| N[Ignore]
```

### The file format

```text
bays 3
slice 90

#       x   z  base top
block A 200 310  20 175
block B 600 235 125 260
block C 990 365  45 110
```

The floor is 12 by 6 metres. Every square footprint is two metres wide. Positions and height limits are whole centimetres. A block intersects the slice when `base ≤ height < top`. That convention removes ambiguity at coincident faces. The display converts to metres, while the scorer uses integer comparisons. Parsing retains token offsets for precise edits. It rejects overlapping footprints, duplicate labels, unknown instructions and out-of-bounds coordinates. The source is data and is never executed.

### When a response arrives late

The browser sends the exercise slug, source and revision. The [route](app/api/score/route.ts) accepts bounded JSON. The server checks the original block arrangement and bay count independently of the submitted height. Comments and ordering do not change the geometry. A client-provided score is rejected. The [reducer](lib/workspace.ts) commits feedback only to the matching request. Edits cancel pending work and move to another revision. No source is written to storage. Use only the supplied fictional examples.

This is a local practice tool. Answers are intentionally discoverable. It has no test integrity or user authentication. Review history lives in the active React session. With the optional archive enabled, people sharing a local instance can see the same saved positions. On context loss the elevation projects the blocks along one axis, which can hide depth. The inspector remains available.

## Verification and measurements

The 40 automated tests cover [review state](tests/session.test.ts), [the studio](tests/studio.test.ts) and [slice storage](tests/slices.test.ts). They include all 903 integer-height and activity combinations checked against three independently calculated intervals. The [browser run](results/browsers.json) exercised a mesh click, source navigation, invalid edits, keyboard movement, switching files during scoring, network failure and retry, replay, mobile layout, WebGL context loss and invalid input in Chrome 159 and Firefox 162. Both browsers ran locally through Playwright.

I compared resampling every wall on every move with caching the eight possible input layouts and clipping at the requested height. Before timing, both paths produced identical XYZ arrays for 120 cases. Windows 11, Intel Core Ultra 5 225U, Node 24.22.2, Next.js 16.5.2, Three.js 0.187.0. [Raw observations](results/benchmark.json) and [benchmark script](tests/benchmark.ts).

| Measurement | Samples | Median | p95 |
| --- | ---: | ---: | ---: |
| Generate layout and clip | 120 | 2.0058 ms | 2.7423 ms |
| Reuse layout and clip | 120 | 0.0376 ms | 0.0871 ms |
| Chrome input to synchronized editor and value | 36 | 16.8 ms | 17.1 ms |
| Firefox input to synchronized editor and value | 36 | 17 ms | 18 ms |

The first two rows time the geometry functions in Node. They alternate measurement order after 20 warm-up pairs, varying bay count from one to eight at 0.25 m spacing. In the two browser rows, the production build received six warm-ups then 36 synthetic slider inputs per browser at 1320 × 875. The timer stopped on the first animation frame observing both the updated output and source. Percentiles use nearest rank. Browser times are quantized by frame scheduling. They exclude physical input latency, proof of a painted GPU frame and network scoring. The small local result gives no estimate of large CAD scene performance.

## Code and dependency notes

The parser, scoring rules, interface, tests, examples and screenshots are project-specific. The Next.js package brings optional image processing dependencies. Only source, manifests and original results are included. The npm lock includes MIT, Apache-2.0, ISC, BSD, 0BSD, CC BY 4.0 (caniuse-lite) and LGPL-3.0-or-later terms for optional platform libraries. No installed modules, browser binaries or bundled third-party assets are redistributed. See [Next.js](https://nextjs.org/docs/app/getting-started/route-handlers), [CodeMirror](https://codemirror.net/docs/guide/), [Three.js](https://threejs.org/docs/pages/Raycaster.html) and [Playwright](https://playwright.dev/docs/browsers).
