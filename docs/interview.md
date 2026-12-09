# ScanSim interview guide

**Walk through a sagittal slice.** The slider updates a Vuex mutation. A watcher positions the plane and requests the selected slice via Express. NumPy fixes X in the Z/Y/X volume and returns rows of Z with columns of Y. Three.js maps the grayscale texture onto local Y/Z. The parent scanner transform moves both the plane and its axes.

**What does the camera change?** OrbitControls updates the camera view. Object coordinates stay scanner-local. Perspective projection uses the viewport aspect ratio, near/far clipping and the vertical field of view. A ResizeObserver updates the projection as the viewport changes.

**Where are the boundaries?** Vuex holds the view parameters, Vue owns component lifecycle and input, and Three.js owns GPU resources. The API owns request validation and service timeouts. Flask owns numeric slicing. Prisma owns persistence access. An aborted stale response never replaces the selected slice. Unmounting releases textures, controls, geometry and the renderer.

**How did you verify the integration?** Supertest checks malformed requests and an upstream failure without a network dependency. The Edge tests exercise the real proxy, Express, Flask and Postgres and assert known intensities at the center and edge. A keyboard test covers the Vue 2 contract and a browser interaction tests the migrated component. Screenshots illustrate the geometry; numeric assertions establish data behavior.

**What does a migration prove?** Applying the checked-in SQL to an empty PostgreSQL instance proves the initial schema deploys. The browser creates and restores a row across a page reload. For future schema changes, rehearse upgrades against old data and verify rollback or forward recovery.

**Why synthetic data?** Two analytic ellipsoids give deterministic ground truth without collecting patient data. No claim is made about scanner physics, clinical orientation, Hounsfield calibration, or DICOM support. For a larger volume, measure transfer and upload cost before choosing binary tiles, compression or volume rendering.

**Resume bullets for an independent project**
- Built a bilingual Vue 3 and Three.js viewer for orthogonal slices of a synthetic 3D NumPy volume, with Vuex-driven navigation and scanner-local coordinate transforms.
- Connected Flask imaging and PostgreSQL/Prisma presets through an Express API. Verified the initial database migration, input validation, and save-and-restore behavior using Jest, Supertest, and browser tests.