# Section Studio

I wanted to know how a text editor, a 3D model and an exercise score could agree while a learner was still editing. Section Studio lets you move a horizontal plane through three blocks, inspect the source behind a selection and replay a previous attempt. It builds on ScanSim’s [existing room sampler](../layout/geometry.ts).

![Chrome showing the live 3D view, inspector, synchronized source and a successful check](results/chrome-practice.png)

The three activities use synthetic geometry. The project is a programming and interaction design exercise. It has no participant accounts, clinical purpose, norming data or claims about learning outcomes. Codex assisted with the implementation, browser checks, benchmarks, screenshots and documentation.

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
npm run benchmark
```

The commands start their own temporary loopback server and close it on completion. New output goes to the ignored `scratch/` folder. Browser verification needs WebGL 2. The app itself has a 2D fallback when the browser cannot create a context.

### Two-minute walkthrough

1. In **Overlap**, check the initial height. A and C intersect the plane. The result identifies B as missing and C as extra.
2. Click the orange solid. Its line in CodeMirror and its row in the inspector become active. Select another block through the source or keyboard-accessible inspector. Drag to orbit.
3. Set the height to 141 cm using the slider or edit the slice line. Check the answer. Visit **Isolation**, then return to see the previous draft.
4. Change a block coordinate. The preview updates, while scoring pauses until the original arrangement is restored. An invalid line pauses the preview and shows the line number.
5. Open **Review** to replay an earlier attempt. Replay replaces the draft for that exercise. The session retains at most 30 attempts and keeps solved status separately. A reload starts over.

![Firefox showing four real checks and replay controls](results/firefox-history.png)

[Small-screen capture at 390 pixels](results/chrome-narrow.png) · [Interview and debugging workshop](STUDY.md)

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

This is a local practice tool. Answers are intentionally discoverable. It has no test integrity, authentication or durable history features. Review history lives in the active React session. On context loss the elevation projects the blocks along one axis, which can hide depth. The inspector remains available.

## Verification and measurements

The [30 automated tests](tests/studio.test.ts) include all 903 integer-height and activity combinations checked against three independently calculated intervals. The [browser run](results/browsers.json) exercised a mesh click, source navigation, invalid edits, keyboard movement, switching files during scoring, network failure and retry, replay, mobile layout, WebGL context loss and invalid input in Chrome 159 and Firefox 162. Both browsers ran locally through Playwright.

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
