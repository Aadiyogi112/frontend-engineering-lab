# FEL-16 Part C — Technical Cleanup

## Dependency security

The initial `npm audit` on 2026-12-02 reported 19 package findings: 1 critical and 18 moderate. All findings are in development dependencies used by linting, unit tests, or E2E tests. None is reachable from the application production dependency tree or emitted browser bundles.

| Package finding | Severity | Direct/transitive | Exposure | Available fix and decision |
| --- | --- | --- | --- | --- |
| `cross-spawn` | Critical | Transitive through ESLint, Cypress, and Jest helpers | Development only; command injection requires Windows batch-file spawning with attacker-influenced input | Fixed by the compatible non-forced update from 7.0.6 to 7.1.2. |
| `@jest/globals` | Moderate | Direct | Test only | Fixed by rolling the synchronized Jest toolchain back from 30.5.x to 30.4.x. |
| `babel-jest` | Moderate | Direct | Test only | Fixed by the synchronized 30.4.x rollback. |
| `jest` | Moderate | Direct | Test only | Remains in the 30.4.x report through `glob`; see the remediation constraint below. |
| `@jest/core` | Moderate | Transitive | Test only | Remains through Jest's `glob` dependency. |
| `@jest/expect` | Moderate | Transitive | Test only | Fixed by the synchronized 30.4.x rollback. |
| `@jest/reporters` | Moderate | Transitive | Test only | Remains through Jest's `glob` dependency. |
| `@jest/transform` | Moderate | Transitive | Test only | Fixed by the synchronized 30.4.x rollback. |
| `babel-plugin-istanbul` | Moderate | Transitive | Test coverage instrumentation only; coverage is not executed in production | Fixed by the synchronized rollback and compatible transitive resolution. |
| `glob` | Moderate | Transitive | Test file discovery only | Remains; the available npm fix returns Jest to 30.5.x and reintroduces the larger advisory set. |
| `jest-circus` | Moderate | Transitive | Test only | Remains through `jest-runtime`. |
| `jest-cli` | Moderate | Transitive | Test only | Remains through Jest core/config. |
| `jest-config` | Moderate | Transitive | Test only | Remains through `glob`. |
| `jest-resolve-dependencies` | Moderate | Transitive | Test only | Fixed by the synchronized 30.4.x rollback. |
| `jest-runner` | Moderate | Transitive | Test only | Remains through `jest-runtime`. |
| `jest-runtime` | Moderate | Transitive | Test only | Remains through `glob`. |
| `jest-snapshot` | Moderate | Transitive | Test only | Fixed by the synchronized 30.4.x rollback. |
| `minimatch` | Moderate | Transitive | Test file matching only | Remains under Jest's `glob`; no compatible override was added because it would violate the parent's supported dependency range. |
| `test-exclude` | Moderate | Transitive | Test coverage instrumentation only | Fixed by the synchronized rollback and compatible transitive resolution. |

After remediation, `npm audit` reports 10 moderate, 0 high, and 0 critical findings. The remaining findings are one direct package (`jest`) and nine transitive packages in the same development-only Jest/`glob` chain. `npm audit fix --force` was not used.

The registry currently exposes a remediation loop: moving to Jest 30.5.x fixes the 30.4.x `glob` chain but recreates the larger 30.5.x advisory set present in the initial audit. Staying on the synchronized 30.4.x versions produces fewer findings and keeps runtime exposure at zero. Revisit when Jest publishes a version whose full dependency graph clears both advisory sets; do not force an unsupported `glob` or `minimatch` override.

## TanStack Virtual and React Compiler

`react-hooks/incompatible-library` correctly reports that `useVirtualizer()` returns mutable functions that the React Compiler cannot safely memoize. It does not indicate stale state in the current table: the virtualizer is consumed within the same component, records provide stable item keys, and no returned function is passed into a memoized child.

`OptimizedTransactionTable` now uses React's `use no memo` directive. This makes the compiler's existing component-level opt-out explicit. Because the lint rule continues to report libraries that deliberately trigger that opt-out, the `useVirtualizer()` call has one documented line-level exception; the rule remains active for the rest of the file and project. Runtime virtualization behavior and the Normal/Optimized processing and benchmark methodology are unchanged.

## Bundle loading boundary

The benchmark feature is loaded as a separate React chunk, and Recharts is loaded only when completed benchmark results have compatible chart data. `BenchmarkResults` is unmounted while a run is busy, so chart download and module initialization begin only after the controlled run and table cleanup have finished. Accessible loading fallbacks preserve the Benchmarks navigation target and announce chart loading.

Production Vite output, measured from clean builds on the same working tree and toolchain:

| JavaScript | Before | After |
| --- | ---: | ---: |
| Initial entry | 723.31 kB / 212.76 kB gzip | 286.52 kB / 88.42 kB gzip |
| Deferred benchmark controls and runner | Included in entry | 20.81 kB / 7.42 kB gzip |
| Deferred comparison charts and Recharts | Included in entry | 417.99 kB / 119.21 kB gzip |
| Total emitted JavaScript | 723.31 kB / 212.76 kB gzip | 725.32 kB / 215.05 kB gzip |

The initial entry is 436.79 kB (60.4%) smaller, or 124.34 kB (58.4%) smaller gzip. Total emitted JavaScript grows by 2.01 kB (0.3%), or 2.29 kB (1.1%) gzip, from chunk boundaries and dynamic-import runtime overhead.

## CI quality gates

The single CI job now runs lint, application and test TypeScript checks, the four existing Node verification scripts, Jest/RTL, one production build, and the application Cypress specs against that built output. It caches npm data and the Cypress binary. The preview process has a bounded HTTP readiness check and an exit trap for cleanup; server startup, readiness, test, and test-failure exit codes all fail the job. The standalone worker-browser harness remains a separate specialized verification path documented in `DATASETS.md`; its deterministic Node coverage already runs through `verify:existing`.
