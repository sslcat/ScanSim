# ScanSim · Interactive Medical Imaging Simulator

Explore a synthetic 33 × 33 × 33 volume in a browser. Rotate and zoom the scanner, move through three orthogonal planes, switch between English and Spanish, and save a view for later. All voxel intensities come from two ellipsoid equations. The application accepts no patient images and makes no diagnostic measurements.

![Synthetic scanner in the interactive viewer](docs/images/scanner.png)

## Architecture

```mermaid
flowchart LR
  UI[Vue 3 / Vuetify] --> State[Vuex axis and offset]
  State --> Plane[Three.js scanner-local plane]
  State --> API[Express API]
  API --> F[Flask / NumPy]
  F -->|grayscale pixels via Express| Plane
  UI -->|save and restore presets| API
  API --> Prisma --> PostgreSQL
```

The browser requests one slice per state change. An abort controller prevents slower responses overwriting a newer texture. The API validates the orientation and integer index and limits each upstream request to three seconds. Flask indexes a deterministic byte volume in Z/Y/X order. PostgreSQL stores only the name, axis, index and ID of a saved view. The scanner group rotates as a unit while the camera orbits in world space.

## Run locally

Use Node 22.12+ or Node 24, Python 3.11+ with compatible NumPy wheels, PostgreSQL, and a WebGL2 browser. Create an empty local development database owned by your test role. Set DATABASE_URL in the API and migration shells to the connection URI for that database. Supply credentials through your environment.

1. Run `npm ci`, `npx prisma generate` and `npm run migrate`. Check `npx prisma migrate status`.
2. In a Python virtual environment run `python -m pip install -r imaging/requirements.txt` and `python -m flask --app imaging/app.py run --host 127.0.0.1 --port 5000`.
3. In a second terminal run `npm run api`. Express listens on localhost port 3001. Set IMAGING_URL to override the Flask origin.
4. In a third terminal run `npm run dev -- --host 127.0.0.1 --port 5173`. Open http://127.0.0.1:5173. Vite forwards /api calls to Express.
5. Run `npm test` for isolated API tests and `npm run build` for the production frontend bundle. With all services running and a disposable database, run `npm run test:browser` for live integration. Tests default to installed Microsoft Edge. To use Chrome, set BROWSER_CHANNEL to chrome. Integration tests write a synthetic named preset and refresh the screenshots.

## API and geometry

| Operation | Behavior |
| --- | --- |
| GET /api/health | API liveness |
| GET /api/slices/{axis}/{index} | Axial, coronal or sagittal plane at index 0–32, returned with dimensions and grayscale rows |
| GET /api/presets | Saved views in creation order |
| POST /api/presets | Validate name (1–80 characters), axis and index, then persist the view |

Index 16 is the center voxel. The local plane offset is (index − 16) / 16. The plane spans 33/16 units including half a voxel beyond each endpoint. Axial texture columns/rows follow X/Y, coronal X/Z and sagittal Y/Z. This synthetic coordinate convention is independent of patient orientation or DICOM metadata.

![Spanish controls and restored sagittal view](docs/images/sagittal-es.png)

See the [migration exercise](docs/migration.md) and [interview guide](docs/interview.md). The screenshots are from local browser tests. The repository contains a local demonstration; it provides no hosted clinical service.
## Synthetic floor-layout exercise
Open /examples/layout/ in the local Vite server. The TypeScript example divides a 12 by 6 metre footprint into equal rectangular rooms, samples their 3 metre walls, and deduplicates shared samples. A Three.js point buffer supports height clipping and ray-based picking of the visible coordinates. It demonstrates geometry and interaction on synthetic points. It has no CAD importer or real survey data. Run npm run test:browser to exercise partitions, clipping boundaries and picking.

## Section Studio

[Open the interactive section exercise](examples/section-studio/README.md) to see how a 3D selection maps to a line of editable source. The example reuses the room geometry above in a separate Next.js app with three spatial tasks, a CodeMirror editor, a server-side checker and replay. Its package and tests run independently of the imaging stack.

![Local Section Studio browser run](examples/section-studio/results/chrome-practice.png)
