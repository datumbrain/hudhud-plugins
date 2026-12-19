#!/usr/bin/env node
// Builds what the app installs from, in _site/:
//
//   index.json       every plugin: manifest fields, file hashes, where to fetch
//   index.json.sig   ed25519 signature of index.json's exact bytes (base64)
//   p/<id>/<version>/<file>   the plugin files
//
// Data only: the page people browse is on the Hudhud site, which reads
// index.json from here.
//
// Signing needs the private key (PEM) in HUDHUD_INDEX_KEY; the app checks
// the signature against the public key built into it. Without the key it
// builds unsigned, or fails with --require-signature.
//
//   node tools/build-index.mjs [--require-signature]

import { readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, createPrivateKey, sign } from 'node:crypto'
import { checkManifest, pluginDirs } from './check.mjs'

const OUT = '_site'
const requireSig = process.argv.includes('--require-signature')

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const plugins = []
for (const dir of pluginDirs(['plugins'])) {
  const m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'))
  const errs = checkManifest(m)
  if (errs.length) {
    console.error(`${dir}: ${errs.join('; ')}`)
    process.exit(1)
  }
  const path = `p/${m.id}/${m.version}/`
  mkdirSync(join(OUT, path), { recursive: true })
  const files = []
  for (const f of readdirSync(dir).filter((f) => !f.startsWith('.')).sort()) {
    const b = readFileSync(join(dir, f))
    copyFileSync(join(dir, f), join(OUT, path, f))
    files.push({ name: f, size: statSync(join(dir, f)).size, sha256: createHash('sha256').update(b).digest('hex') })
  }
  plugins.push({
    id: m.id, name: m.name, version: m.version, description: m.description, author: m.author,
    maintainer: m.maintainer, permissions: m.permissions ?? [], minAppVersion: m.minAppVersion ?? '',
    path, files,
  })
}
plugins.sort((a, b) => (a.maintainer === b.maintainer ? a.name.localeCompare(b.name) : a.maintainer === 'hudhud' ? -1 : 1))

const index = JSON.stringify({ format: 1, generated: new Date().toISOString(), plugins }, null, 2) + '\n'
writeFileSync(join(OUT, 'index.json'), index)

const pem = process.env.HUDHUD_INDEX_KEY
if (pem) {
  const sig = sign(null, Buffer.from(index), createPrivateKey(pem))
  writeFileSync(join(OUT, 'index.json.sig'), sig.toString('base64') + '\n')
  console.log('signed index.json')
} else if (requireSig) {
  console.error('HUDHUD_INDEX_KEY is not set; refusing to publish an unsigned index')
  process.exit(1)
} else {
  console.warn('warning: HUDHUD_INDEX_KEY not set, index.json is unsigned')
}

console.log(`built ${plugins.length} plugin(s) into ${OUT}/`)
