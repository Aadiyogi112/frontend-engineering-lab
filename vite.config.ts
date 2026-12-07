import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
const fingerprint = createHash('sha256')
function hashSources(directory: string) {
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = `${directory}/${entry.name}`
    if (entry.isDirectory()) hashSources(path)
    else fingerprint.update(path).update(readFileSync(path))
  }
}
hashSources('src')
for (const path of ['vite.config.ts', 'package-lock.json']) fingerprint.update(readFileSync(path))
const sourceFingerprint = fingerprint.digest('hex').slice(0, 16)
let revision = 'unknown'
const buildRevision = process.env.FEL_BUILD_REVISION
if (buildRevision !== undefined) {
  if (!/^[a-f0-9]{40}(-working-tree)?$/.test(buildRevision)) {
    throw new Error('FEL_BUILD_REVISION must be a full Git SHA, optionally suffixed with -working-tree.')
  }
  revision = buildRevision
} else {
  try {
    revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()) revision += '-working-tree'
  } catch { /* Unknown is surfaced in benchmark metadata. */ }
}

export default defineConfig(({ mode }) => ({
  resolve: mode === 'profile' ? { alias: [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] } : undefined,
  define: { 'import.meta.env.VITE_BUILD_REVISION': JSON.stringify(`${revision}:${sourceFingerprint}`) },
  build: { outDir: mode === 'profile' ? 'dist-profile' : 'dist' },
  plugins: [react(), tailwindcss()],
}))
