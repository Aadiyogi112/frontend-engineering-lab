# FEL-18 showcase assets

## Application screenshots

Captured on 2026-12-07 in headless Google Chrome 158 using Cypress 16.5.0 against the [live Cloudflare Pages release](https://frontend-engineering-lab.pages.dev/release.json), `v1.0.0` at `907d40e11dfd98b83abf7820e8c2600a90d974c2`. The captures use the app’s light theme and synthetic transactions.

| View | File | Capture state |
| --- | --- | --- |
| Overview | [PNG](screenshots/overview.png) | 10K records selected in Normal mode |
| Normal Explorer | [PNG](screenshots/explorer-normal.png) | 10K mounted rows, unfiltered and sorted by date descending |
| Optimized Explorer | [PNG](screenshots/explorer-optimized.png) | Same 10K records, order and filters, with virtualized rows |
| Benchmark comparison | [PNG](screenshots/benchmarks-production.png) | 10K mount on ordinary production, five measured repetitions and one warm-up per mode, ten successful measured attempts |

The benchmark screenshot records a separate production run. It reports React rendering as unavailable. Its timing and counts belong to that run and were not used to reconstruct the historical profiling chart.

## Reusable graphics

The SVGs are editable source images. The 1520-pixel-wide PNGs are ready for upload to social platforms.

| Graphic | Editable | Upload | Evidence |
| --- | --- | --- | --- |
| Historical 10K production profiling | [SVG](charts/historical-10k-profiling.svg) | [PNG](charts/historical-10k-profiling.png) | Supplied historical medians for a 10K mount with three measured repetitions and one warm-up per mode. Raw attempts and machine details were not supplied. |
| Initial minified JavaScript | [SVG](charts/initial-javascript.svg) | [PNG](charts/initial-javascript.png) | [FEL-16 Vite build output](../FEL-16-TECHNICAL-CLEANUP.md#bundle-loading-boundary). Uncompressed entry sizes, separate from profiling. |
| Transaction explorer and benchmarks | [SVG](architecture/data-and-rendering.svg) | [PNG](architecture/data-and-rendering.png) | [Dataset manager](../../src/datasets/datasetManager.ts), [shared processing](../../src/domain/transactions/processTransactions.ts), and [benchmark runner](../../src/features/benchmarks/runner.ts). |
