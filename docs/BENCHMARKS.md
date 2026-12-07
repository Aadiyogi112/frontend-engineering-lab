# FEL-15 benchmark protocol

Implementation on `feature/fel-15-performance-benchmarks`; developer review and
real-browser acceptance pending. This document describes the instrument, not measured
performance results. No demonstration samples or fabricated measurements ship.

## Build and dependencies

npm verified `recharts@3.11.3` and `react-is@19.3.1` before installation; installed
React is `19.3.1`. Both additions are exact pins. Recharts' internal Redux dependencies
do not introduce Redux into application state ownership. Existing dependency versions
are preserved. The existing `cross-spawn` audit warning remains outside this task.

- `npm run build` / `npm run preview`: ordinary production; React rendering duration
  is Unavailable. Completion never depends on Profiler callbacks.
- `npm run build:profile` / `npm run preview:profile`: production with
  `react-dom/client` aliased to the installed `react-dom/profiling` entry point.
  Output goes to ignored `dist-profile`; the ordinary build remains in `dist`.
- `npm run dev`: development diagnostics with StrictMode. These observations cannot
  be grouped with either production mode. Do not infer production behavior from them.

Metadata records build mode, commit/working-tree marker and a source/config/lockfile
fingerprint. Browser UA/platform/concurrency are reported hints. Hardware model, thermal
state, power mode, other applications, extensions and CPU load remain unknown.
Development HMR is not a supported evidence-collection workflow: rebuild and reload
before collecting comparison evidence. No profiling callbacks means Unavailable even
in a build that requested profiling; the run still terminates normally.

## Execution and ownership

The default is 10K, initial display, one warm-up per implementation and five measured
repetitions. Users can explicitly choose 1–10 repetitions and 0–3 warm-ups. Every
sequence requires Review and run → Continue, showing size, exact workload and total
attempts. 50K/100K Normal may freeze the browser; confirming a sequence approves only
that sequence. No automatic retry, skipped heavy workload or replacement sample occurs.

The ordinary explorer retains its reducer/selections while its table is unmounted,
its dataset request is suspended, its announcement timer is cleaned up and processing is paused. The dedicated benchmark
surface uses the unchanged Normal/Optimized components, one at a time. It is inert
during measurement so user table interactions cannot change the workload. Cancel and
navigation remain outside the inert surface. Compare mode retains selections and
mounts no explorer table. Theme controls are disabled and resolved appearance is held;
a pending system appearance change takes effect after cleanup.

A fresh instance of the existing dataset manager prepares one immutable dataset per
sequence. The same record references supply every attempt; initial ordered references
are prepared once. The existing explorer cache may remain retained in memory, so this
is not a cold-process or minimum-memory experiment. The benchmark manager is disposed
at the end. Retained results contain metadata/numbers, never datasets or DOM nodes.

Lifecycle: capture → prepare → setup processing → warm-up/restore → measure → count →
unmount/cleanup → next attempt → dispose run resources → publish results/charts.
Table cleanup acknowledgement precedes result publication. Charts are unmounted during
runs and animations are disabled. No concurrent inactive table, results chart update,
or DOM counting traversal occurs inside measured timing intervals.

Every attempt remounts its implementation at scroll top/left. An interaction first
mounts and settles the unrestricted, date-descending starting state outside the measured
interaction; the exact target selections are then processed and committed without
remounting the table. Supported workloads are initial display, merchant/ID search,
date/amount sorting in either direction, and the explicit success-AND-debit filter.
Selecting date descending from the default is a recorded no-op selection workload;
it is not evidence about a changed ordering. Search may legitimately produce no matches.
These are scripted selection updates, not trusted keyboard/input events or INP.

Order alternates Normal/Optimized then Optimized/Normal across rounds, including
warm-ups. Warm-ups are labeled and retained, excluded from summaries. Every measured
attempt begins with a fresh table mount; code/JIT/dataset may be warm. No forced GC,
cache-flushing claim, row memoization, debounce or processing optimization is introduced.

## Exact boundaries

| Observation | Start | End / scope |
| --- | --- | --- |
| Dataset preparation (ms) | Existing manager load entry | Accepted records/cache result, including delivery handling. Worker generation is its own field, null for cache hits. |
| Initial processing (ms) | Immediately before shared `processTransactions` | Immediately after return, once per sequence, excluded from table timings. |
| Interaction processing (ms) | Immediately before shared `processTransactions` on target selections | Immediately after return. Included within interaction wall time. Initial-display samples use null (excluded), never a fabricated zero. |
| Request/action to commit observation (ms) | Observer setup completed, immediately before processing/request scheduling | Wrapper layout-effect acknowledgement of the requested props. Includes scheduling, React work and commit-related overhead; does not isolate commit duration. |
| React rendering (ms) | Profiler-reported work in the table subtree | Sum of `actualDuration` callbacks through the settling boundary, including nested virtualizer updates. Individual phase/start/commit timestamps retained. Not `commitTime - startTime`; not isolated commit duration. |
| Observed settling (ms) | Same start as request/action timing | Two consecutive animation-frame observations with unchanged scroll-region geometry and no observed subtree mutation/host resize/Profiler commit. A heuristic; not confirmed paint or user-perceived completion. |
| Table DOM elements | After timing and observers close | Table element plus all element descendants; excludes text/comment nodes, hint, controls, host and charts. Mounted `tbody tr` counted separately. Empty state has zero table elements. |
| DOM counting overhead (ms) | Before the scoped counting traversals | After both traversals. Reported individually, outside table timing. |

Instrumentation is not free: timestamps, callbacks, MutationObserver deliveries,
ResizeObserver notifications and per-frame geometry reads add overhead. Geometry reads
can force layout. Profiler adds build-specific overhead. Setup is outside the stopwatch;
collection callbacks necessarily run during it. No overhead is subtracted or estimated.
DOM counting allocates collections after timing and may affect subsequent GC; alternating
order and warm-ups do not eliminate that influence. Follow-up work after the heuristic
boundary may be missed. The first layout acknowledgement is deliberately separate from
settling, particularly for the virtualizer's follow-up sizing work.

## Integrity, cancellation and statistics

Configuration, dataset identity, initial/target selections, method version, viewport/DPR/
visual viewport scale, held theme, build fingerprint and order are recorded. Browser
visibility, viewport or applied-theme changes abort the sequence as Incomplete. The
measurement records actual region width/height/scroll height. Renderer-specific native
versus grid column geometry remains unchanged and must be considered in interpretation.

Each measured/setup display has a 30-second deadline, independent of profiler availability.
Dataset preparation has a separate 30-second deadline. Cancel uses AbortController;
observers, animation frames, timers, dataset work and table resources are cleaned up.
Callbacks after an attempt terminates cannot append samples. Failure, cancellation or
incompletion stops the sequence, retains its outcome and identifies unattempted work.

A timeout/cancel cannot preempt synchronous React/DOM work or a blocked main thread.
Its handler can only act when control returns. A permanently frozen/crashed/reloaded tab
cannot retain outcomes in session-only memory; losing that evidence is a limitation,
never a zero-duration success. No browser-kill or persistent watchdog infrastructure exists.

For each metric, show all successful measured samples, count, median and min–max. No
outlier trimming or cherry-picked retry. One success is a single observation, not an
established variability estimate. Failed/incomplete/cancelled runs show their available
absolute samples but no percentages or comparative charts. A metric also needs the full
requested successful sample count on both sides to produce a comparison. Missing React
samples never become zeros. Lower-is-better reduction is `(Normal - Optimized) / Normal`
with a positive Normal denominator; negative values are labeled regressions.

Comparisons are within the captured sequence. The compatibility function also rejects
mismatched datasets/configurations/initial or target selections/environment/methods and
unknown revisions. No chart pools historical runs or bridges unmeasured dataset sizes.
Each run has separate duration/count charts and an authoritative numeric table. Raw
attempts and exact metadata remain inspectable. Results are memory-only and disappear
on reload. No automatic eviction silently removes attempts; long sessions can grow memory.

## Coverage and verification

Confirmed paint, isolated commit duration, real-input latency/INP, component-specific
re-render counts and attributable memory are unavailable/not measured. Network is not
applicable to generated transaction workloads. Core Web Vitals and bundle size require
separate application-level procedures. A successful benchmark does not complete FEL-14
keyboard/screen-reader/virtualized-access acceptance.

Checks performed on 2026-12-01:

- npm verification: exact approved versions available; react-is matches React.
- `node scripts/verify-benchmarks.ts`: PASS. Controlled clocks/observers verify ordinary
  completion without Profiler, profile callback aggregation, missing callbacks, quiet
  window reset, cancellation, deadline, failure, late callbacks and resource cleanup.
  Pure checks cover configuration, alternating order, snapshots, statistics, incompatible
  or missing attempts and Compare selection continuity. These fixtures are not browser
  performance observations and are never published by the application.
- `node scripts/verify-benchmark-runner.ts`: PASS. Simulated browser/React adapters
  exercise actual runner orchestration, both profiler availability modes, same dataset
  references, interaction update identity, cleanup before return, cancellation (including final cleanup), render
  failure and viewport invalidation. This is not real React/browser integration evidence.
- `node scripts/verify-explorer.ts`, `node scripts/verify-datasets.ts`: PASS at all sizes.
- Strict standalone TypeScript checks of both benchmark verification scripts: PASS.
- ESLint: no errors, existing TanStack incompatible-library warning retained.
- TypeScript, ordinary production build, profiling production build, diff checks: PASS.
  Both builds report the bundle-size warning from the chart-containing entry chunk;
  no warning limit was changed or rule disabled.
- One focused browser integration session began with the ordinary 10K preview. Browser
  attachment failed because of desktop network-policy support. Native Chrome fallback
  was interrupted by an active-application change before the preview was verified.
  Further UI control stopped. Neither production variant has verified live benchmark
  results; no actual performance samples or speedup claims were collected.

Manual acceptance still required in both previews: begin at 10K/one repetition/no
warm-up; confirm ordinary production finishes with React duration Unavailable, profiling
produces real callbacks, only one table exists, results publish after cleanup, counts and
geometry are correct, Cancel/visibility/resize failures cannot yield comparisons, theme
hold and explorer selection continuity work, dialog focus returns, charts have usable
keyboard/screen-reader alternatives. Then explicitly confirm the 50K/100K matrix and
repeatable workloads, recording stalls honestly. No 50K/100K browser workload was run.

During resumed review, removed page-scroll invalidation: the runner itself changes
document height when mounting/clearing its surface, which can clamp page scroll without
a viewport change. Viewport/DPR/scale, visibility and held theme still invalidate runs.
Cancellation during final cleanup now marks the run Cancelled before publication.

The resumed native Chrome review loaded ordinary production at 10K and exposed the
benchmark dataset/workload/repetition controls and Not Measured state in its accessibility
tree. Active-window changes again interrupted control before starting a run. The user
was offered a coordinated Chrome review window; runtime measurements in both builds
remain unverified. The production page loading is not evidence that benchmark execution
or profiling callbacks work in the browser.
