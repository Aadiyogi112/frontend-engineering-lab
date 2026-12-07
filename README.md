# Frontend Engineering Lab

**A React performance case study built around a financial transaction explorer.** Search, filter, and sort deterministic datasets of 10K, 50K, or 100K records. Switch between Normal and Optimized on the same dataset, then use Benchmarks to compare their rendering strategies under controlled conditions.

[Live demo on Cloudflare Pages](https://frontend-engineering-lab.pages.dev/) · [GitHub repository](https://github.com/Aadiyogi112/frontend-engineering-lab)

![Live application overview showing dataset size, rendering mode, and transaction summaries](docs/assets/screenshots/overview.png)

## Performance at a glance

| Metric | Before | After | Reduction |
| --- | ---: | ---: | ---: |
| React rendering (10K mount) | 159.4 ms | 2.9 ms | **98.2%** |
| Table DOM elements (10K mount) | 110,015 | 191 | **99.8%** |
| Initial minified JavaScript | 723.31 kB | 286.52 kB | **60.4%** |

![Historical 10K profiling comparison using separate zero-based scales for React render time and table DOM elements](docs/assets/charts/historical-10k-profiling.svg)

**Historical rendering evidence.** The first two rows are the supplied Normal and Optimized medians from a 10K initial mount in a production profiling build, with three measured repetitions and one warm-up per mode. The chart reconstructs that summary. Raw attempts and machine details were not supplied, so it shows no variability or cross-device claims.

![Initial minified JavaScript build output before and after lazy loading Benchmarks and Recharts](docs/assets/charts/initial-javascript.svg)

**Separate build-size evidence.** The last row compares uncompressed, minified Vite entry files before and after code splitting. Total emitted JS grew 0.3%, from 723.31 to 725.32 kB, as benchmark and chart code moved into lazy chunks. These sizes do not measure network transfer or page load time. [FEL-16 build report](docs/FEL-16-TECHNICAL-CLEANUP.md)

## Architecture and engineering decisions

**Stack:** React, TypeScript, Vite, Tailwind CSS, TanStack Virtual, Recharts, npm, ESLint, Jest, React Testing Library, Cypress, GitHub Actions, Docker/Nginx, and Cloudflare Pages.

![Data flow from deterministic Web Worker through the two-entry cache and shared search, filter and sort pipeline to either renderer, with the benchmark runner recording results before charts load](docs/assets/architecture/data-and-rendering.svg)

- **Data generation.** A Web Worker generates deterministic records off the main thread. A two-entry LRU cache makes recent dataset sizes cheaper to revisit while bounding the number of retained datasets. Worker delivery still has a transfer and handling cost.
- **Rendering.** Normal mounts every matching row. Optimized uses TanStack Virtual to mount the viewport plus overscan. Both use the same search, filter, and sort pipeline. Virtualization limits DOM growth while data storage and shared processing still scale with the workload.
- **Code splitting.** Vite loads Benchmarks separately from the app entry and loads Recharts when results need charts. This trims the initial entry at the cost of extra chunks.
- **Accessibility.** The interface includes a skip link, keyboard-scrollable table regions, sortable header state, and virtual row count/index semantics. Results have a numeric table alongside charts. Keyboard behavior is covered by Cypress. Screen-reader behavior across browsers and assistive technology still needs manual validation.

<details>
<summary>Normal and Optimized explorer screenshots</summary>

**Normal · 10K.** All matching rows mount in the table.

![Live Normal Transaction Explorer with the 10K dataset](docs/assets/screenshots/explorer-normal.png)

**Optimized · 10K.** The same records and controls with a virtualized table.

![Live Optimized Transaction Explorer with the same 10K dataset](docs/assets/screenshots/explorer-optimized.png)

</details>

## Benchmark methodology

The runner reuses the same dataset and initial selections, alternates implementation order, and mounts one table at a time. It excludes warm-ups from summaries, counts table elements after timing, and retains individual attempts alongside medians and min–max ranges. Mount timings exclude data preparation and initial shared processing. Charts load after the measured work and table cleanup.

React rendering is the sum of Profiler `actualDuration` in the table subtree through the settling boundary. It does not measure paint, isolated commit duration, input latency, or memory. Settling is a frame-based heuristic. Instrumentation, browser, hardware, viewport, and runtime load can affect results. Three runs describe one sequence. No 50K or 100K speedups are inferred, and large Normal runs can stall the tab. [Full protocol and limitations](docs/BENCHMARKS.md)

<details>
<summary>Live benchmark comparison screenshot</summary>

This separate 10K mount run used the hosted ordinary production build, with five measured repetitions and one warm-up per mode. The dashboard shows its own measured settling time and DOM counts. React rendering is unavailable in this build.

![Live Benchmarks results with a numeric table, observed settling and table DOM comparisons, and React rendering marked unavailable](docs/assets/screenshots/benchmarks-production.png)

</details>

## Run locally

Use Node.js 24 and npm. Vite prints the development URL.

```sh
npm ci
npm run dev
```

To collect your own React rendering measurements, use the production profiling build. In Benchmarks, select 10K and **Display prepared records**, set three repetitions and one warm-up, and review the run before starting.

```sh
npm run build:profile
npm run preview:profile
```

To serve the production application through Nginx with Docker, open <http://127.0.0.1:8080> after the container starts.

```sh
docker build -t fel-local .
docker run --rm -p 127.0.0.1:8080:8080 fel-local
```

## Tests and delivery

Jest and React Testing Library cover loading, recovery, stale requests, and theme behavior. Cypress checks renderer parity, keyboard navigation across a virtualized 50K dataset, and benchmark cleanup. GitHub Actions gates releases with lint, type checks, automated tests, and a production build. A release tag uploads the tested, checksum-verified archive to Cloudflare Pages. The release job verifies the live manifest and checks the SPA fallback and CSP header. The non-root Nginx container provides a portable production target.

[Testing strategy](docs/adr/011-testing-strategy.md) · [Deployment and rollback](docs/DEPLOYMENT.md) · [Showcase asset sources](docs/assets/README.md)
