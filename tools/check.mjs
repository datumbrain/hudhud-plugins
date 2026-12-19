#!/usr/bin/env node
// Checks plugins the way the app will load them: the manifest rules, the
// file list, and a dry run of main.js against a stand-in hudhud object.
// Keep the rules in step with the app's internal/plugin (manifest.go and
// runtime.go).
//
//   node tools/check.mjs                 every folder under plugins/ and examples/
//   node tools/check.mjs plugins/foo     just these
//   node tools/check.mjs --base origin/main   also require a version bump for changed plugins
//   node tools/check.mjs --community          refuse maintainer "hudhud" (pull requests from forks)

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { execFileSync } from 'node:child_process'
import vm from 'node:vm'
import { pathToFileURL } from 'node:url'

const PERMISSIONS = ['location', 'idle', 'notifications']
const EVENTS = ['click', 'greet']
const PAGES = ['location', 'plugins']
const ALLOWED_FILES = /^(manifest\.json|main\.js|README\.md|icon\.png|[a-z0-9-]+\.js)$/
const MAX_FILE = 64 << 10
const ID = /^[a-z][a-z0-9-]{1,39}$/
const KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/
const VERSION = /^\d+\.\d+\.\d+$/

export function coerce(f, v) {
  switch (f.type) {
    case 'number': {
      if (typeof v !== 'number' || !Number.isFinite(v)) return [undefined, false]
      if (f.min !== undefined && v < f.min) v = f.min
      if (f.max !== undefined && v > f.max) v = f.max
      return [v, true]
    }
    case 'boolean': return [v, typeof v === 'boolean']
    case 'text': return [v, typeof v === 'string' && v.length <= 200]
    case 'choice': return [v, typeof v === 'string' && (f.options ?? []).some((o) => o.value === v)]
  }
  return [undefined, false]
}

export function checkManifest(m) {
  const errs = []
  if (!ID.test(m.id ?? '')) errs.push(`id "${m.id}": 2-40 lowercase letters, digits and dashes, starting with a letter`)
  if (!m.name || m.name.length > 40) errs.push('name must be 1-40 characters')
  if (!VERSION.test(m.version ?? '')) errs.push(`version "${m.version}" must be MAJOR.MINOR.PATCH`)
  if (m.maintainer !== 'hudhud' && m.maintainer !== 'community') errs.push('maintainer must be "hudhud" or "community"')
  if (!m.description || m.description.length > 200) errs.push('description must be 1-200 characters')
  if (!m.author) errs.push('author is required')
  for (const p of m.permissions ?? []) if (!PERMISSIONS.includes(p)) errs.push(`unknown permission "${p}"`)
  const seen = new Set()
  for (const f of m.settings ?? []) {
    if (!KEY.test(f.key ?? '') || seen.has(f.key)) errs.push(`setting key "${f.key}" is invalid or repeated`)
    seen.add(f.key)
    if (!f.label) errs.push(`setting "${f.key}" needs a label`)
    if (!coerce(f, f.default)[1]) errs.push(`setting "${f.key}" has a default that does not fit type "${f.type}"`)
  }
  return errs
}

// A stand-in for hudhud.sun: checks the arguments like the app does and
// returns plausible times (noon at 12, rise at 6, set at 18), not real ones.
function sunStandIn() {
  const day = (d, name) => {
    if (d === undefined || d === null) return new Date()
    // Dates made inside the sandbox are not this realm's Date.
    if (Object.prototype.toString.call(d) === '[object Date]') return new Date(d.getTime())
    if (typeof d === 'number') return new Date(d)
    throw new TypeError(`sun.${name}: the first argument must be a Date or a time in ms`)
  }
  const place = (p, name) => {
    if (!p || typeof p.lat !== 'number' || typeof p.lng !== 'number' || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180)
      throw new TypeError(`sun.${name}: the second argument must be a place {lat, lng}`)
  }
  const at = (d, hours) => { const t = new Date(d); t.setHours(0, 0, 0, 0); return new Date(t.getTime() + hours * 3600e3) }
  return Object.freeze({
    noon: (d, p) => { place(p, 'noon'); return at(day(d, 'noon'), 12) },
    rise: (d, p) => { place(p, 'rise'); return at(day(d, 'rise'), 6) },
    set: (d, p) => { place(p, 'set'); return at(day(d, 'set'), 18) },
    altitude(d, p, deg, when) {
      place(p, 'altitude')
      if (typeof deg !== 'number' || Math.abs(deg) > 90 || (when !== 'morning' && when !== 'evening'))
        throw new TypeError("sun.altitude: give degrees (-90 to 90) and 'morning' or 'evening'")
      return at(day(d, 'altitude'), when === 'morning' ? 6 + deg / 15 : 18 - deg / 15)
    },
    shadow(d, p, k) {
      place(p, 'shadow')
      if (typeof k !== 'number' || k <= 0 || k > 10) throw new TypeError('sun.shadow: factor must be above 0 and at most 10')
      return at(day(d, 'shadow'), 14 + k)
    },
  })
}

// A dry run: load main.js with a hudhud object that records what it does,
// then fire each menu item, event handler and timer once. Nothing real
// happens. place is what hudhud.location holds (with the permission).
export function dryRun(code, manifest, place = null) {
  const errs = []
  const config = {}
  for (const f of manifest.settings ?? []) config[f.key] = f.default
  const timers = []
  let menu = []
  let said = 0
  const handlers = []
  const store = {}
  const hudhud = {
    config: Object.freeze(config),
    plugin: Object.freeze({ id: manifest.id, version: manifest.version }),
    say(lines) {
      const arr = typeof lines === 'string' ? [lines] : lines
      if (!Array.isArray(arr)) throw new TypeError('say: a string or an array of strings')
      said++
    },
    after(s, fn) { if (typeof fn !== 'function') throw new TypeError('after: fn'); timers.push(fn); return timers.length },
    every(s, fn) { if (typeof fn !== 'function') throw new TypeError('every: fn'); timers.push(fn); return timers.length },
    cancel() {},
    setMenu(items) {
      items = items ?? []
      if (items.length > 8) throw new TypeError('setMenu: at most 8 items')
      for (const it of items) {
        if (!it || !it.label) throw new TypeError('setMenu: each item needs a label')
        if (it.onClick != null && typeof it.onClick !== 'function') throw new TypeError('setMenu: onClick must be a function')
      }
      menu = items
    },
    setStatus(st) {
      if (st == null) return
      if ((st.rows ?? []).length > 8) throw new TypeError('setStatus: at most 8 rows')
    },
    on(event, fn) {
      if (!EVENTS.includes(event) || typeof fn !== 'function') throw new TypeError(`on: event must be one of ${EVENTS.join(', ')}, with a function`)
      handlers.push([event, fn])
    },
    openSettings(page) {
      if (!PAGES.includes(page)) throw new TypeError(`openSettings: page must be one of ${PAGES.join(', ')}`)
    },
    sun: sunStandIn(),
    storage: {
      get: (k) => (k in store ? JSON.parse(store[k]) : undefined),
      set: (k, v) => {
        if (v === undefined) delete store[k]
        else store[k] = JSON.stringify(v)
        if (JSON.stringify(store).length > 64 << 10) throw new Error('storage is over 64 KB')
      },
    },
    log() {},
  }
  if ((manifest.permissions ?? []).includes('location')) hudhud.location = place ? Object.freeze({ ...place }) : null
  // Only the language itself: no require, process, fetch or timers.
  const ctx = vm.createContext({ hudhud }, { codeGeneration: { strings: false, wasm: false } })
  // Every call runs inside the context with the app's 1 second limit.
  const run = (label, src) => {
    try { vm.runInContext(src, ctx, { filename: 'main.js', timeout: 1000 }) } catch (e) {
      errs.push(`${label}: ${e && e.message ? e.message : e}`)
    }
  }
  run('main.js', code)
  for (const [i, it] of [...menu].entries()) {
    if (!it.onClick) continue // an info row
    ctx.__fn = it.onClick
    run(`menu item ${i} "${it.label}"`, '__fn()')
  }
  for (const [ev, fn] of handlers) {
    ctx.__fn = fn
    run(`on("${ev}")`, '__fn()')
  }
  for (const [i, fn] of timers.slice(0, 32).entries()) {
    ctx.__fn = fn
    run(`timer ${i}`, '__fn()')
  }
  return { errs, menu: menu.map((m) => m.label), timers: timers.length, said }
}

function semverGt(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i]
  return false
}

function checkFolder(dir, base, community) {
  const errs = []
  const files = readdirSync(dir).filter((f) => !f.startsWith('.'))
  for (const f of files) {
    const st = statSync(join(dir, f))
    if (st.isDirectory()) errs.push(`no subfolders allowed (${f}/)`)
    else if (!ALLOWED_FILES.test(f)) errs.push(`file not allowed: ${f}`)
    else if (st.size > MAX_FILE) errs.push(`${f} is over 64 KB`)
  }
  if (!files.includes('manifest.json')) return [`missing manifest.json`]
  let m
  try { m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) } catch (e) { return [`manifest.json: ${e.message}`] }
  errs.push(...checkManifest(m))
  if (community && m.maintainer !== 'community') errs.push('maintainer must be "community" in a contributed plugin')
  if (m.id && m.id !== basename(dir)) errs.push(`folder name must match id "${m.id}"`)
  const main = m.main || 'main.js'
  if (!existsSync(join(dir, main))) errs.push(`missing ${main}`)
  else {
    const code = readFileSync(join(dir, main), 'utf8')
    // A plugin with the location permission runs twice: with no place
    // saved, and with one.
    const places = (m.permissions ?? []).includes('location')
      ? [null, { lat: 31.5204, lng: 74.3587, label: 'Lahore, Pakistan', source: 'pin' }]
      : [null]
    for (const place of places) {
      const r = dryRun(code, m, place)
      const tag = places.length > 1 ? (place ? ' (with a place)' : ' (no place)') : ''
      errs.push(...r.errs.map((e) => e + tag))
      if (!r.errs.length) console.log(`  menu${tag}: ${JSON.stringify(r.menu)}, timers: ${r.timers}`)
    }
  }
  if (!files.includes('README.md')) errs.push('missing README.md (what it does, its settings)')
  if (base && dir.startsWith('plugins/')) {
    try {
      const old = JSON.parse(execFileSync('git', ['show', `${base}:${dir}/manifest.json`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
      const changed = execFileSync('git', ['diff', '--name-only', base, '--', dir], { encoding: 'utf8' }).trim()
      if (changed && !semverGt(m.version, old.version)) errs.push(`files changed, so bump version above ${old.version}`)
      if (old.maintainer !== m.maintainer) errs.push('maintainer cannot change')
    } catch { /* new plugin */ }
  }
  return errs
}

export const pluginDirs = (roots) => roots.flatMap((root) =>
  existsSync(root) ? readdirSync(root).filter((d) => !d.startsWith('.') && statSync(join(root, d)).isDirectory()).map((d) => `${root}/${d}`) : [])

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  let base = null
  const bi = args.indexOf('--base')
  if (bi >= 0) { base = args[bi + 1]; args.splice(bi, 2) }
  const ci = args.indexOf('--community')
  const community = ci >= 0
  if (community) args.splice(ci, 1)
  const dirs = args.length ? args : pluginDirs(['plugins', 'examples'])

  const ids = new Map()
  let failed = 0
  for (const dir of dirs) {
    console.log(dir)
    const errs = checkFolder(dir.replace(/\/$/, ''), base, community && dir.startsWith('plugins/'))
    try {
      const id = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')).id
      if (dir.startsWith('plugins/') && ids.has(id)) errs.push(`id "${id}" is also used by ${ids.get(id)}`)
      ids.set(id, dir)
    } catch {}
    for (const e of errs) console.log(`  error: ${e}`)
    if (errs.length) failed++
  }
  console.log(failed ? `\n${failed} of ${dirs.length} failed` : `\nall ${dirs.length} ok`)
  process.exit(failed ? 1 : 0)
}
