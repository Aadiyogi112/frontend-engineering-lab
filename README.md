# Frontend Engineering Lab

A portfolio project demonstrating production-grade React engineering through practical experiments, measurable performance comparisons, and documented engineering decisions.

Built with React, TypeScript, and Vite, with ESLint and GitHub Actions for quality checks. The current application is a minimal foundation displaying the project heading.

## Planned initial module

The React Performance Lab will compare functionally equivalent baseline and optimized interfaces using deterministic datasets of 10,000, 50,000, and 100,000 records. Optimizations will be justified by measurements under comparable conditions, with results and trade-offs documented. These features are not implemented yet.

See [the project vision and scope](docs/PROJECT.md) for measurement goals and future modules.

## Development

With dependencies installed, run:

```sh
npm run dev
```

## Verification

See the [deployment runbook](docs/DEPLOYMENT.md) for the production container,
Cloudflare Pages releases, and rollback.

```sh
npm run lint
npx tsc -b
npm run build
npm test
npm run test:types
npm run verify:existing
```

After building, start `npm run preview -- --host 127.0.0.1 --strictPort`
in one terminal and run `npm run test:e2e` in another. The Cypress suite
uses the production preview on port 4173.

Jest covers explorer loading and recovery, stale dataset requests, and theme
behavior. Cypress covers explorer parity and reset, keyboard navigation and
virtualization at 50K, and one real benchmark run with cleanup. The existing
verification scripts cover deterministic data at all supported sizes,
transaction processing, and controlled benchmark cancellation and incomplete
runs.

For the standalone worker check, start `node scripts/verify-datasets.ts --browser`
and run the existing browser harness assertions through Cypress:

```sh
npm run test:e2e -- --config baseUrl=http://127.0.0.1:4174,specPattern=cypress/verification/dataset-worker.cy.ts
```
