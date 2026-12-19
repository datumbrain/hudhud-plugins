#!/usr/bin/env node
// Builds the site the app installs from, in _site/:
//
//   index.json       every plugin: manifest fields, file hashes, where to fetch
//   index.json.sig   ed25519 signature of index.json's exact bytes (base64)
//   p/<id>/<version>/<file>   the plugin files
//   index.html       the catalogue for people, in the main site's look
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

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

// The page for people shares the main site's look: it loads that site's
// stylesheet, fonts and sprites, so the two never drift apart.
const SITE = 'https://datumbrain.github.io/hudhud/'
const REPO = 'https://github.com/datumbrain/hudhud-plugins'

// Built into the app (they live in its private repo), shown for context.
const builtIn = [
  { name: 'Prayers', description: "Namaz times for where you are, worked out on your Mac. The bird reminds you before each prayer and when it's time, and tells you the next one when you click it.", lines: ['Asr in 15 min (3:25 PM)', "It's Asr time!"] },
  { name: 'Pomodoro', description: 'Focus sessions and breaks, timed by the bird. It keeps quiet while you work and lets you know when to stop.', lines: ['Focus: 25 minutes. Go!', "Time's up. Take five."] },
]

const PERMISSION_NOTES = { location: 'Uses your saved location' }
const card = (p) => `
        <div class="shadow"><div class="px"><div class="fill">
          <h3>${esc(p.name)} <span class="tag pixel">v${esc(p.version)}</span></h3>
          <p>${esc(p.description)}</p>
          <div class="by">${p.maintainer === 'hudhud' ? 'By Hudhud' : 'By ' + esc(p.author)}${p.permissions.map((x) => ' &middot; ' + esc(PERMISSION_NOTES[x] ?? x)).join('')}</div>
        </div></div></div>`
const builtInCard = (p) => `
        <div class="shadow"><div class="px"><div class="fill">
          <h3>${esc(p.name)} <span class="tag pixel">Built in</span></h3>
          <p>${esc(p.description)}</p>
          ${p.lines.map((l) => `<div class="px line"><div class="fill">${esc(l)}</div></div>`).join('\n          ')}
        </div></div></div>`

const ours = plugins.filter((p) => p.maintainer === 'hudhud')
const theirs = plugins.filter((p) => p.maintainer !== 'hudhud')
const community = theirs.length
  ? `<div class="soon">${theirs.map(card).join('')}
      </div>`
  : `<div class="community">
        <p>No community plugins yet. Have an idea for the bird? Build it as a plugin and send it as a pull request; once it's reviewed it shows up here and in Settings for everyone to install.</p>
        <a class="btn ghost" href="${SITE}build-a-plugin/">Build a plugin</a>
      </div>`

writeFileSync(join(OUT, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hudhud plugins</title>
<meta name="description" content="Plugins for Hudhud, the pixel bird that lives on your Mac's screen. Install them from Settings > Plugins.">
<meta name="theme-color" content="#f6f1e6">
<link rel="icon" href="${SITE}favicon.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Silkscreen&family=Space+Grotesk:wght@500;700&family=Work+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${SITE}style.css">
<style>
  /* Top and bottom only: .wrap owns the side padding the header and footer share. */
  .catalogue { padding-top: 40px; padding-bottom: 88px; }
  .catalogue h1 { font-size: clamp(36px, 4.6vw, 54px); line-height: 1.04; }
  .catalogue h1 em { font-style: normal; color: var(--leaf); }
  .catalogue .lede { margin-top: 20px; font-size: 18px; color: var(--muted); max-width: 36em; }
  .catalogue .group-title:first-of-type { margin-top: 40px; }
  .soon .by { font-size: 14px; color: var(--muted); }
  .soon .tag.pixel { white-space: nowrap; }
</style>
</head>
<body>

<header class="top">
  <div class="wrap">
    <a class="brand pixel" href="${SITE}"><canvas id="logo" width="44" height="38"></canvas>Hudhud</a>
    <nav class="links">
      <a href="${SITE}">The app</a>
      <a href="${SITE}build-a-plugin/">Build a plugin</a>
      <a href="${REPO}/blob/main/docs/guide.md">Plugin guide</a>
      <a href="${REPO}">GitHub</a>
    </nav>
  </div>
</header>

<main class="wrap catalogue">
  <span class="kicker pixel">Plugins</span>
  <h1>Teach the bird <em>new tricks.</em></h1>
  <p class="lede">Every plugin here was read and reviewed before it was published. Install them in Hudhud from Settings &rsaquo; Plugins; each runs in a sandbox and can only talk through the bird.</p>

  <h2 class="group-title">Made by Hudhud</h2>
  <div class="soon">${builtIn.map(builtInCard).join('')}${ours.map(card).join('')}
  </div>

  <h2 class="group-title">From the community</h2>
  ${community}
</main>

<footer>
  <div class="wrap">
    <span>Hudhud is the Urdu and Arabic name for the hoopoe.</span>
    <span>Made by <a href="https://datumbrain.com">Datum Brain</a> &middot; <a href="${REPO}">Plugins on GitHub</a></span>
  </div>
</footer>

<script>
  // Logo: Chonchu standing still, crisp.
  const img = new Image()
  img.onload = () => {
    const g = document.getElementById('logo').getContext('2d')
    g.imageSmoothingEnabled = false
    g.drawImage(img, 0, 0, 44, 38, 0, 0, 44, 38)
  }
  img.src = '${SITE}sprites/chonchu.png'
</script>
</body>
</html>
`)
console.log(`built ${plugins.length} plugin(s) into ${OUT}/`)
