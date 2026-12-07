# FEL-17 deployment

Cloudflare Pages Direct Upload serves the Vite production output at the root of
the Pages hostname. The Docker image provides portable production execution and
a local Nginx test target. A Pages release only needs the tested static archive.

## Verify locally

Use the existing Node 24 dependencies and a running Docker engine.

```sh
npm run lint
npx tsc -b
npm run test:types
npm run verify:existing
npm test -- --runInBand
npm run build
node scripts/verify-deployment.mjs

revision=$(git rev-parse HEAD)
if [ -n "$(git status --porcelain)" ]; then revision="$revision-working-tree"; fi
docker build --build-arg FEL_BUILD_REVISION="$revision" -t fel-local .
docker run --rm --name fel-local -p 127.0.0.1:4173:8080 -d fel-local
docker exec fel-local nginx -t
docker inspect --format '{{.State.Health.Status}}' fel-local
bash scripts/smoke-container.sh
npm run test:e2e
docker stop fel-local
```

Wait for the health status to read `healthy`. Stop any Vite preview already
using port 4173. The build embeds the full commit and source fingerprint in
benchmark metadata. Keep the `-working-tree` suffix for uncommitted builds.
The runtime uses an unprivileged user on port 8080 and serves only static files.

## Account setup and release

An account owner sets up a **Direct Upload** Pages project with production
branch `main`. Use its assigned `<project>.pages.dev` address. In GitHub,
create a `production` environment, restrict deployments to release tags,
and configure required reviewers if the repository plan supports them.
Protect creation and modification of release tags with a repository ruleset
where available. Configure these environment values:

- Variables `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_PAGES_PROJECT`.
- Secret `CLOUDFLARE_API_TOKEN` scoped to the target account with Cloudflare
  Pages Edit permission. Keep token values out of local files and build output.

Push an approved, unused `vMAJOR.MINOR.PATCH` tag pointing to the intended
commit on `main`. The workflow checks tag format and ancestry, calls the
existing quality workflow, and archives its tested output with a SHA-256
checksum. The production job verifies the archive, uploads it to Pages via
pinned Wrangler, and checks that the live release manifest and SPA endpoint
respond. Cloudflare records the tag as the deployment message and the full
commit as deployment metadata. The Actions summary records the archive
checksum and production URL, and Wrangler's log reports the deployment URL.
The deployed `/release.json` identifies the version and commit.

## Rollback

In Cloudflare **Workers & Pages → project → Deployments**, select the prior
successful **production** deployment using the tag, commit, and deployment
URL, then choose **Rollback to this deployment**. Confirm production
`/release.json` matches that release and reload the app in a fresh tab. Check
dataset loading, Optimized mode, and the Compare charts. Coordinate with any
pending release before rolling back. If Pages has expired the desired
deployment, the account owner can verify the retained archive checksum and
Direct Upload its extracted contents to the production branch. Availability
of that fallback depends on Actions artifact retention.

## Costs, security, and troubleshooting

- The Pages free tier supports static requests on the included hostname.
  Pages file and deployment limits and GitHub Actions minutes and artifact
  storage still apply. Pages keeps the current deployment and its 100 most
  recent deployments, with a 30-day retention window for older deployments.
  See [Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
  and [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/).
- Pages reads `public/_headers` from the build output and uses its built-in
  SPA fallback. A root `404.html` would disable that fallback. Pages manages
  edge compression and caching. A missing asset can receive the SPA document
  on Pages, so check the status **and** MIME type when diagnosing stale chunks.
  Nginx returns 404 for missing `/assets/` resources and sends immutable
  caching for fingerprinted assets. It requires revalidation for the HTML shell.
- Both policies allow same-origin scripts and the module worker. The inline
  theme bootstrap requires the CSP hash, and inline styles support the
  virtualized table and charts. If the theme snippet changes, compute the hash
  from the built HTML and update both header files. For CSP errors, inspect
  the browser console and the actual response headers. For chunk errors after
  a release or rollback, reload the page and check the requested asset URL.
- If Wrangler uploads a preview or fails authentication, verify the Pages
  project's production branch, account ID, and the environment-scoped token.
  If the production smoke check fails after upload, check the deployment
  record and roll back if necessary. Keep base images and Wrangler pins
  current through reviewed updates.
