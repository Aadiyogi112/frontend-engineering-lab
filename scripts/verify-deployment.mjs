import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const html = readFileSync('dist/index.html', 'utf8')
const pages = readFileSync('dist/_headers', 'utf8')
const nginx = readFileSync('deploy/nginx.conf', 'utf8')
assert.ok(!existsSync('dist/404.html'), 'A root 404.html disables Pages SPA fallback')

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.equal(inline.length, 1, 'Expected the inline theme bootstrap')
const hash = createHash('sha256').update(inline[0][1].replace(/\r\n?/g, '\n')).digest('base64')
const policy = pages.match(/^  Content-Security-Policy: (.+)$/m)?.[1]
assert.ok(policy?.includes(`'sha256-${hash}'`), 'CSP hash must match built theme bootstrap')
assert.ok(policy.includes("worker-src 'self'"), 'CSP must allow the same-origin dataset worker')

for (const [, header, value] of pages.matchAll(/^  ([\w-]+): (.+)$/gm)) {
  assert.ok(nginx.includes(`add_header ${header} ${value} always;`) ||
    nginx.includes(`add_header ${header} "${value}" always;`), `Nginx must match Pages header ${header}`)
}

const revision = process.env.FEL_BUILD_REVISION
if (revision !== undefined) {
  const needle = new RegExp(`${revision}:[a-f0-9]{16}`)
  assert.ok(readdirSync('dist/assets').filter((name) => name.endsWith('.js')).some((name) =>
    needle.test(readFileSync(`dist/assets/${name}`, 'utf8'))), 'Built JavaScript must contain the expected revision')
}
console.log('Deployment configuration checks passed.')
