# FEL-13 Transaction Explorer

Implemented on `feature/fel-13-transaction-explorer`; developer review pending.

## Ownership and behavior

`TransactionExplorer` is the single mounted owner of Overview and Explorer selections.
Its reducer retains dataset size, Normal mode, search, sort, status/type filters,
and a pending dataset request. Initial state is 10K, date descending, unrestricted
search and filters. Reset retains dataset, mode, and theme.

50K/100K activation requires Continue. Cancel/Escape leaves the committed dataset
and explorer selections unchanged and initiates no load for the requested size.
Returning to a large dataset after leaving it requires confirmation again. Search,
sorting, filters, reset, and preparation retry within the confirmed activation do
not prompt again. The persistent caution remains visible. This is the user's
FEL-13 adjustment to the original DESIGN.md confirmation policy.

The dataset hook creates a manager in effect setup, cancels superseded loads and
disposes it in owner cleanup. StrictMode replay creates a fresh manager rather
than reusing a disposed instance. Effect-local cancellation guards ignore old
promise completions; dataset activation revisions and retry identifiers prevent
old rows/counts from being displayed, including A → B → A and cache-hit races.
The existing worker and two-entry LRU are unchanged. Completion state references
the manager's dataset; tables never own copied datasets.

Shared React-independent processing trims and lowercases the query, searches only
merchant/ID, combines values within filters with OR and across filters/search with
AND, and sorts a derived reference array. ISO calendar-date strings sort
chronologically; paise amounts sort numerically irrespective of type. Equal
primary values always use ascending ID code-unit ordering, in either direction.
Counts come from the same matching collection. Display uses en-IN currency with
two decimals, explicit credit/incoming or debit/outgoing labels, and DD MMM YYYY
calendar dates with no timezone conversion.

Normal maps every processed record to one semantic table row. It has no row cap,
pagination, virtualization, memoized rows, deferred search, or debouncing of
processing. Only live-region announcements are coalesced (350 ms, cleaned up).
Optimized and Compare are visibly unavailable. No benchmarks or metrics are added.

## Verification performed

On 2026-11-30:

- `node scripts/verify-explorer.ts`: PASS. Fixed fixtures cover all four sort
  combinations, ascending ID ties, normalized search, non-searchable fields,
  OR/AND filter composition, empty results, source immutability, INR/calendar
  formatting, confirmation/cancellation/reset and selection continuity. All three
  generated sizes verify ordering, counts, unique matching IDs, and reference reuse.
- `node scripts/verify-datasets.ts`: PASS. All sizes and schema/digests, LRU,
  controlled worker stale responses, failures/retry, cancellation and disposal.
- `npm run lint`, `npx tsc -b`, `npm run build`, `git diff --check`: PASS.
- Strict verification-script TypeScript check: PASS using
  `npx tsc --ignoreConfig --noEmit --strict --target es2023 --module nodenext --moduleResolution nodenext --allowImportingTsExtensions --skipLibCheck --types node,vite/client scripts/verify-explorer.ts`.
- Limited native Chrome smoke: the development app with StrictMode and actual
  Vite worker loaded 10,000 matching transactions, all eight column headers,
  date-descending records, INR values and explicit direction labels. Unavailable
  modes and persistent caution were exposed in the accessibility tree.
  Browser attachment was unavailable (client network-policy support), and native
  interaction was stopped when the active browser changed during the next action.
  No search/filter/dialog interaction or responsive visual pass is claimed.

These are scoped assertions, not adoption of a new test framework. No packages,
CI, benchmark results, or performance claims were introduced. Engine checks do
not establish React lifecycle or DOM accessibility correctness by themselves.

## Remaining browser review

- Exercise search, both sorts and header synchronization, filters, reset, empty
  state, and preserved selections across every dataset size.
- Confirm Continue/Cancel/Escape, initial Cancel focus, trapped focus, inert
  background and trigger focus restoration; confirm no repeated dialog on edits.
- Check full unfiltered 50K/100K rendering without reducing the workload, including
  access to the final row. Record a stall/failure honestly if it occurs.
- Exercise rapid switching/cache hits, worker failure and Retry in React; inspect
  worker cleanup through StrictMode replay and unmount. No React lifecycle leak
  measurement or injected browser failure check has been performed.
- Review keyboard scrolling, screen-reader output, count announcements, both
  themes, 320/640/1024/1440 widths, zoom/text spacing, forced colors, and contrast.

## Known limitations

All-row rendering and synchronous shared processing can block interaction and
consume substantial memory; a warning cannot interrupt a blocked main thread.
The derived array allocates references, and worker structured cloning/cache
retention add memory. No processing optimization or measurement is claimed.
Native dialog and table semantics supply accessibility foundations, but assistive
technology and responsive review remain required before accessibility sign-off.
Browser coverage is limited to the initial Chrome load. Full Jest/RTL/Cypress
infrastructure remains unconfigured, as approved for this task.

# FEL-14 Optimized Transaction Explorer

Implemented on `feature/fel-14-optimized-explorer`; developer review and browser
acceptance remain pending. The FEL-13 sections above are historical evidence.

## Implementation and comparison boundaries

npm verified `@tanstack/react-virtual@3.14.31` before installation. It is pinned
exactly, with `@tanstack/virtual-core@3.19.16` resolved in the lockfile. No existing
package versions changed. No additional table or test framework was installed.

The same mounted controller, dataset hook/manager, reducer and processing pipeline
serve both implementations. Only the active table mounts. Mode changes preserve
all selections and do not increment dataset activation revisions or reload data.
Entering Normal at 50K/100K remains pending behind the existing modal; Continue
commits the requested mode/size, while Cancel/Escape preserves the previous state.
Optimized dataset changes do not require the Normal warning. Compare stays disabled.

NormalTransactionTable is unchanged. OptimizedTransactionTable owns its virtualizer
and local scroll/measurement lifecycle. It uses stable transaction IDs, overscan 5,
a 48px initial estimate and the existing 36rem maximum-height scroll region.
Semantic table elements use explicit table/rowgroup/row/header/cell roles because
CSS grid changes their layout. Rows are absolutely positioned using TanStack's
virtual offsets within a relative body of total virtual height; there are no
spacer rows. One eight-column grid template aligns headers and cells independently
of the mounted records. The sticky header's measured height supplies scroll margin
and scroll padding. Actual rows are measured, not constrained to the estimate.

ResizeObserver watches header dimensions to invalidate cached sizes after layout
changes; TanStack observes mounted rows and the viewport. Owned observers disconnect
on cleanup and the adapter owns its scroll/measurement cleanup. Scroll updates stay
inside Optimized and do not rerun shared processing. Search/sort/filter/dataset
changes reset vertical scrolling without moving focus or resetting on every new
processed-array reference. Mode remounts also start at the beginning.

No row memoization, processing cache, debounce, deferred update, additional worker,
pagination, measurement instrumentation or charts were added. Shared processing
remains synchronous and can block. DOM work is bounded by the visible range plus
overscan, while data/derived references and measurement metadata scale with data.
Column sizing differs from Normal's automatic native layout; record actual viewport
and row geometry in future comparisons. No speedup or full MVP acceptance is claimed.

## Accessibility behavior and pending verification

The named scroll region remains a single Tab stop; mounted rows contain no focusable
controls. Header sort buttons stay mounted during scrolling and sorting. Home/End
on the region target the first/last matching index; native arrow/Page Up/Page Down
scrolling remains available. Logical ARIA row counts include the header, and data
row indices are their ordered index plus two. Counts and announcements still come
from the shared controller, never the virtual range.

Browser find and printing cannot be assumed to include unmounted rows. Screen-reader
virtual-cursor navigation may differ from DOM focus and must be tested with actual
assistive technology. Explicit roles and indices do not establish conformance.

## Verification on 2026-12-01

- `npm view @tanstack/react-virtual@3.14.31 version dependencies peerDependencies --json`:
  PASS, exact version available and React 19 supported.
- `node scripts/verify-explorer.ts`: PASS, shared processing at 10K/50K/100K,
  reducer mode round-trips, Normal confirmation/cancellation, reset and dataset
  revision continuity. Added headless virtualizer checks for first/middle/last
  indices, stable IDs, bounded ranges and dynamic size changes.
- Headless 576px/48px range checks returned 17 items at each endpoint and 22 in
  the middle for all three sizes. These are virtualizer calculations, **not
  observed mounted DOM counts or screen-reader access**.
- `node scripts/verify-datasets.ts`: PASS for all sizes and manager lifecycle checks.
- `npx tsc -b`, `npm run build`, strict verification-script type check and
  `git diff --check`: PASS.
- `npm run lint`: exit 0, no errors, one `react-hooks/incompatible-library` warning
  for TanStack's mutable virtualizer API. No rule was suppressed. React Compiler
  is not configured; virtualizer results are consumed directly within the component.
- One focused browser session attempted: browser attachment was blocked by the
  desktop application's network-policy support. Native Chrome fallback loaded the
  actual 10K Normal table and exposed all eight headers, counts and initial values
  in its accessibility tree. The active tab changed before Optimized interaction;
  UI control stopped to avoid interfering with user browsing.
- Consequently, actual Normal/Optimized browser parity, mounted row counts,
  first/middle/last keyboard and screen-reader access, scroll stability, column
  alignment, responsive/zoom/theme review and React observer cleanup remain
  **unverified**. Headless checks do not substitute for this acceptance review.
- npm audit reports an existing critical `cross-spawn` advisory in the development
  dependency tree. The lockfile's existing packages are unchanged; no unapproved
  package upgrades or audit fixes were applied.

Before acceptance, perform the remaining focused browser matrix at 10K/50K/100K,
including full Normal workloads (record stalls honestly), mode-dialog Continue/
Cancel/Escape, off-screen access, search/filter/sort/reset from a deep scroll,
resize/text spacing, 320/640/1024/1440 widths, both themes and assistive technology.
