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
