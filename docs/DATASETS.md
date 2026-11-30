# FEL-12 deterministic transaction datasets

This implements the preparation boundary in ADR-004. FEL-13 connects this engine through the explorer's React lifecycle hook and adds
shared domain processing and display formatting; see [Transaction Explorer](TRANSACTION-EXPLORER.md).
The engine itself does not mount UI, render a table, or run a benchmark.

## Version 1 contract

Identity is `{ version: 1, seed, size }`. The seed is an unsigned 32-bit integer
(0 through 4294967295); the exported default is 42. Size is exactly 10000, 50000,
or 100000. Unsupported versions, invalid seeds, and other sizes are rejected,
not coerced. Use the exported constants to construct configurations. A future
change to generation rules, catalogs, or ordering requires a new version.

The generator uses Mulberry32 with explicit 32-bit integer operations. It uses
neither `Math.random()` nor the current date. Timing uses `performance.now()` but
never influences records. The same identity produces identical records and raw
ordering across generation attempts. Sizes share a prefix for the same seed and
version because size does not alter the random stream.

Each record has exactly these eight readonly fields:

| Field | Representation and version 1 rules |
| --- | --- |
| `id` | String `TXN-000001` through `TXN-100000`, unique within a dataset. Raw order is ascending ID. IDs can repeat across dataset identities. |
| `date` | ISO calendar-date string `YYYY-MM-DD`, inclusive 2025-01-01 through 2025-12-31. Generated using UTC day arithmetic; it is not a local timestamp. |
| `merchant` | Fictional merchant from the fixed catalog below. |
| `category` | String associated with the selected merchant. |
| `type` | `credit` (incoming) or `debit` (outgoing); 50% probability each. |
| `amount` | Integer from 0 through 10000000 paise inclusive (INR 0.00–100000.00); uniform before deliberate ties. Never negative; direction is carried by `type`. |
| `status` | `success`, `pending`, `failed`, with probabilities 85%, 10%, 5%. |
| `paymentMethod` | `UPI`, `card`, `bank-transfer`, selected uniformly. |

REQUIREMENTS.md fixes the eight fields, credit/debit types, and integer-paise INR
representation; it delegates status/payment-method vocabularies to this dataset
definition. The exact status/payment-method values above follow the FEL-12 user
correction, rather than introducing `completed`, lowercase `upi`, or extra methods.

Merchant selection is uniform over these 12 pairs (two per category):

| Category | Merchants |
| --- | --- |
| groceries | Demo Green Basket; Demo Daily Pantry |
| dining | Demo Copper Cafe; Demo Saffron Kitchen |
| transport | Demo Metro Ride; Demo City Wheels |
| utilities | Demo Cloud Utilities; Demo Bright Power |
| shopping | Demo Paper Lantern; Demo Indigo Market |
| entertainment | Demo Silver Screen; Demo Melody Club |

Each row consumes six random draws, in order: merchant, date, type, amount,
status, payment method. Dates are uniform over 365 days before ties. Every 100th
record copies its predecessor's date and amount *after* consuming its usual draws,
providing deliberate sorting ties without changing stream consumption. Reported
probabilities are sampling rules, not guarantees of exact category counts.

The shared processor uses date-descending default order, with ascending
ID code-unit comparison as the tie-break for either date or amount sort direction.
Zero-padded ASCII IDs make that order unambiguous without locale dependence. It
sorts derived references rather than mutating cached records. Display INR with
two decimal places and explicit incoming/outgoing direction; parse calendar dates
without shifting the day into another timezone. FEL-13 supplies shared display formatters in the transaction domain.

## Public interface and ownership

```ts
import { createDatasetManager } from '../datasets/datasetManager'
import { defaultSeed, generationVersion } from '../datasets/types'

const manager = createDatasetManager()
const result = await manager.load({ version: generationVersion, seed: defaultSeed, size: 10000 })
if (result.status === 'ready') {
  // result.dataset.identity and result.dataset.records belong together.
  // result.source is 'worker' or 'cache'; result.timing is preparation metadata.
}
// The owning lifecycle must eventually call:
manager.dispose()
```

Create one manager per explorer owner, not per render or per table. Starting a
load returns a promise with a `ready`, `cancelled`, or `error` result.
`cancel()` settles current work as cancelled while retaining completed cache
entries. `dispose()` also clears the cache and permanently rejects later loads
with an error result; it is safe to call more than once. A retry is a new `load()`.
The FEL-13 controller clears the current display when preparation starts,
shows only a current `ready` result, and ignores cancelled results. Errors contain no
old dataset to accidentally relabel. React integration is implemented in FEL-13; the original FEL-12 verification below remains engine-only evidence.

The manager snapshots configuration before starting work. A new load supersedes
pending work, even if the new selection is cached or invalid. One current worker
exists per manager at most. Each cache miss creates a module worker using Vite's
`new Worker(new URL(..., import.meta.url), { type: 'module' })` bundling pattern.
Workers terminate after success/error, cancellation, or owner disposal; none stay
idle retaining a generated array. Restarting has startup overhead.

Messages carry request ID and dataset identity. Only the current owner/request
may insert a response into the cache. Old request IDs and already-settled callbacks
are ignored. A current response with a wrong dataset identity or malformed envelope
fails explicitly. Constructor/postMessage errors, worker errors, deserialization
errors, and generator error messages settle as failures and release listeners.
Cancellation terminates the worker rather than queueing a cancellation message
behind a synchronous generation loop. Already queued callbacks are still guarded.
The manager has no automatic timeout: an unresponsive worker must be cancelled or
disposed by its owner. The verification page's 30-second guard is a test limit,
not a benchmark target or a product timeout.

## Cache and memory

A Map implements the two-entry LRU, keyed by `version:seed:size`. Reads refresh
recency and return the same Dataset object and record array. Only successful,
current results are inserted. Updating an existing key does not evict another
entry. Failed and cancelled attempts do not enter the cache.

Contracts are readonly TypeScript, including each record and the returned array.
There is no per-record runtime freezing or main-thread schema walk. Consumers
must honor readonly contracts; JavaScript or unsafe casts can still mutate data.
The manager validates the bundled worker's envelope, identity, count, and timing;
it is not an importer for untrusted external transaction data.

Ordinary objects use structured cloning. Worker generation, serialization,
delivery, and garbage collection can temporarily hold multiple copies. Cache
capacity bounds only cache-held datasets: consumers, derived collections, in-flight
work, and test hashing add memory. Eviction/disposal releases references but does
not guarantee immediate garbage collection. No claim about memory usage or
performance improvement is made without measurement.

## Preparation timing boundaries

- `generationMs`: worker-local elapsed time around the pure generator, including
  its input validation and allocations; excludes worker startup and postMessage.
- `preparationMs`: main-thread elapsed time from `load()` entry until accepting and
  caching the received records (or retrieving a cache hit), before worker cleanup
  and promise-consumer rendering. Includes supersession handling, worker startup,
  messaging/clone delivery, scheduling delay, and envelope validation.
- Cache hits have `source: 'cache'` and `generationMs: null`, not a fabricated
  zero-duration generation. Failures/cancellations have no successful timing record.

The difference between those durations is not pure transfer time. These values
are preparation metadata, not table rendering, paint, interaction, or benchmark
results. Complete preparation before any future table measurement.

## Reproducible verification

Use the existing Node 24 environment (tested with 24.3.0), which executes these
TypeScript scripts with built-in type stripping; no dependency installation:

```sh
node scripts/verify-datasets.ts
npm run lint
npx tsc -b
npx tsc --ignoreConfig --noEmit --strict --target es2023 --module nodenext --moduleResolution nodenext --allowImportingTsExtensions --skipLibCheck --types node,vite/client scripts/verify-datasets.ts scripts/verify-dataset-worker.ts
npm run build
git diff --check
```

The script verifies all three sizes, reproducibility, fixed version-1 digests,
changed/boundary seeds, schema/vocabularies/ranges, ID uniqueness, deliberate ties,
LRU recency and replacement, reference reuse, stale messages, failures/retry,
cache-hit supersession, cancellation, and disposal. Controlled workers test failure
paths deterministically; they do not prove real browser worker integration.

For real Vite integration:

```sh
node scripts/verify-datasets.ts --browser
```

This first runs the assertions, builds a separate production HTML entry and worker
asset into an OS temporary directory, then serves it on loopback port 4174. Open
`http://127.0.0.1:4174/scripts/dataset-worker-check.html` and require every line to
report PASS. The browser checks actual worker generation for all sizes, fixed
version-1 digests, independent-worker repeatability, vocabulary, cache reference
reuse, supersession, explicit cancellation, and disposal. It does not modify the
application entry or add an application route. Stop with Ctrl+C to close the
server and remove its temporary output. The ordinary app build alone cannot verify
this currently unmounted engine.

These assertions are scoped verification, not adoption of a replacement test
framework. Jest/RTL/Cypress remain the approved future test stack. No CI changes
or benchmark runner are included. Cross-browser behavior, future React lifecycle
integration, and actual peak-memory profiling remain separate checks.

## FEL-12 implementation verification

Verified on 2026-11-30 with Node 24.3.0 and Vite 8.3.8:

- `node scripts/verify-datasets.ts`: passed all three record counts, full record
  contract checks, version-1 hashes, repeatability, different/boundary seeds, LRU,
  and controlled lifecycle/error scenarios.
- ESLint, application TypeScript checks, strict verification-script type checks,
  production application build, and `git diff --check`: passed.
- Separate Vite production harness: emitted an actual `dataset.worker-*.js` asset.
  Opened in Google Chrome using native browser controls; all three sizes matched
  the fixture hashes and passed independent-worker repeatability and cache identity.
  Real-worker supersession, cancellation, disposal, and disposed-manager rejection
  also passed. Failure paths were covered with controlled workers; native browser
  failure injection was not performed.

This is correctness evidence, not a performance comparison. Browser coverage is
limited to the tested Chrome installation; memory profiling and React integration
remain unverified. No dependencies, CI, theme, or app-shell functionality changed.
