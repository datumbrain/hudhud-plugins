---
name: hudhud-plugin
description: Build, test and submit a plugin for Hudhud, the pixel bird desktop pet for macOS. Use when the user wants to make, change or publish a Hudhud plugin, or asks for the bird to do something new (a timer, reminder, routine), or to open a pull request to datumbrain/hudhud-plugins.
---

# Hudhud plugin

Hudhud is a macOS desktop pet: a pixel bird on the edge of the screen. Plugins teach it new tricks. A plugin is a folder with `manifest.json`, `main.js` and `README.md`. Hudhud runs `main.js` in a sandbox, and the plugin can only use the `hudhud` object below. Plugins are submitted as pull requests to https://github.com/datumbrain/hudhud-plugins and published after review.

## Before you write code

- Find out what the bird should do, when it should speak, what goes in its menu, and what the user should be able to change in Settings.
- Check it fits the API. There is **no** network, file, clipboard, notification, shell, `setTimeout` or browser API, and no access to other apps. If the idea needs one of those, say so plainly and offer what is possible instead. Never invent an API.
- Pick an `id`: 2 to 40 lowercase letters, digits and dashes, starting with a letter (e.g. `water-break`). Check that `plugins/<id>/` doesn't exist yet in the repo.

## Get the repo

```sh
gh repo fork datumbrain/hudhud-plugins --clone
cd hudhud-plugins
git checkout -b plugin/<id>
cp -R examples/hello-bird plugins/<id>
```

Without `gh`, fork on GitHub and clone the fork. Work only inside `plugins/<id>/`.

## manifest.json

```json
{
  "id": "water-break",
  "name": "Water break",
  "version": "1.0.0",
  "description": "Reminds you to drink some water.",
  "author": "Your name or GitHub handle",
  "maintainer": "community",
  "settings": [
    { "key": "minutes", "type": "number", "label": "Every", "help": "Minutes", "default": 60, "min": 15, "max": 240, "step": 15 },
    { "key": "sound", "type": "boolean", "label": "Play a sound", "default": false },
    { "key": "tone", "type": "choice", "label": "Tone", "default": "gentle", "options": [{ "value": "gentle", "label": "Gentle" }, { "value": "pushy", "label": "Pushy" }] },
    { "key": "line", "type": "text", "label": "What the bird says", "default": "Water time!" }
  ]
}
```

Rules, all checked by CI:

- `id` matches the folder name and never changes.
- `name`: up to 40 characters. `description`: 1 to 200. `author`: required.
- `version`: `MAJOR.MINOR.PATCH`. Bump it with every change to an existing plugin.
- `maintainer`: always `community`. Only Hudhud's own plugins use `hudhud`.
- `permissions`: `["location"]` if the plugin reads `hudhud.location`, else leave out (`idle` and `notifications` are reserved for APIs that don't exist yet).
- `settings`: each needs a unique `key` (letters, digits, `_`), a `label` and a `default` that fits its `type`: `number` (optional `min`, `max`, `step`), `boolean`, `text` (up to 200 characters) or `choice` (`options`, the default must be one of them). Hudhud draws these in Settings and restarts the plugin when they change.
- Allowed files: `manifest.json`, `README.md`, `icon.png` and `.js` files, each under 64 KB, no subfolders.

## The hudhud object

| Call | What it does |
| --- | --- |
| `hudhud.say(text)` / `hudhud.say([lines], { sound: true })` | Speech bubble. Lines play one after another (up to 4, 120 characters each). `sound` plays the alert sound. |
| `hudhud.after(seconds, fn)` | Runs `fn` once. Returns an id. |
| `hudhud.every(seconds, fn)` | Runs `fn` repeatedly, at least 1 second apart. Returns an id. |
| `hudhud.cancel(id)` | Stops a timer. |
| `hudhud.setMenu([{ label, onClick, detail, active }])` | Replaces the plugin's items in the menu bar and the bird's right-click menu (up to 8, labels up to 40 characters). Without `onClick` an item is an info row; `detail` shows in a column (a time), `active` makes it bold. Call again to update. |
| `hudhud.setStatus({ title, text, note, rows })` | The plugin's card on the Settings home page; `rows` are `{ label, value, active, muted }` tiles (up to 8). `null` removes it. |
| `hudhud.on('click' \| 'greet', fn)` | The bird was clicked (or Ask picked), or just appeared. Plugins that answer replace the bird's own hello. |
| `hudhud.openSettings('location' \| 'plugins')` | Opens Settings at that page. |
| `hudhud.location` | Permission `location`: the saved place `{ lat, lng, label, source }`, or `null`. The plugin restarts when it changes. |
| `hudhud.sun.noon/rise/set(date, place)`, `.altitude(date, place, degrees, 'morning' \| 'evening')`, `.shadow(date, place, factor)` | When the sun is where on that calendar day, as a `Date`. `place` is `{ lat, lng }`. |
| `hudhud.config` | The user's values for the manifest's settings, read-only, e.g. `hudhud.config.minutes`. |
| `hudhud.storage.get(key)` / `hudhud.storage.set(key, value)` | JSON storage that survives restarts (64 KB). `set(key, undefined)` deletes. |
| `hudhud.log(...)` | Writes to Hudhud's log. |
| `hudhud.plugin` | `{ id, version }` |

Standard JavaScript works: `Date`, `JSON`, `Math`, `let`/`const`, arrow functions, template strings. Types are in `sdk/hudhud.d.ts`; start `main.js` with `/// <reference path="../../sdk/hudhud.d.ts" />`.

Limits: one callback may run at most 1 second (then it is stopped), at most 32 timers, and callbacks queue at most 64 deep. Do work in small steps, never in a busy loop.

## Writing main.js

- Top-level code runs once when the plugin starts: set up the menu and timers there.
- Keep state in variables; use `hudhud.storage` only for what must survive a restart (counts, the last date something happened).
- Show ongoing state in menu labels (`Focus: 12 min left`), refreshed with `hudhud.every(30, ...)`, rather than talking.
- Speak rarely and briefly. Use `sound` only when the user must notice.
- Readable code only: no minifying, no `eval`, no `new Function`, nothing built from strings and run.

Example:

```js
/// <reference path="../../sdk/hudhud.d.ts" />
let timer = null

function start() {
  if (timer !== null) hudhud.cancel(timer)
  timer = hudhud.every(hudhud.config.minutes * 60, () =>
    hudhud.say([hudhud.config.line, 'One glass. Go.'], { sound: hudhud.config.sound }))
  menu()
}

function stop() {
  if (timer !== null) hudhud.cancel(timer)
  timer = null
  menu()
}

function menu() {
  hudhud.setMenu(timer === null
    ? [{ label: 'Start water reminders', onClick: start }]
    : [{ label: 'Stop water reminders', onClick: stop }])
}

menu()
```

## README.md

Write for users: what the plugin does, what it says and when, and each setting. Keep it short.

## Check and test

```sh
node tools/check.mjs plugins/<id>
```

It needs Node 22 and nothing else. It validates the manifest and files, then loads `main.js` against a stand-in `hudhud` with no other globals and runs every menu item and timer once. Fix every error it prints.

Then ask the user to try it in Hudhud: Settings > Plugins > **Open plugins folder**, copy `plugins/<id>` there, turn it on, right-click the bird. Edits are picked up on save, and script errors show on the plugin's card. You can't run Hudhud yourself unless the user has it installed.

## Submit

```sh
git add plugins/<id>
git commit -m "Add <name> plugin"
git push -u origin plugin/<id>
gh pr create --repo datumbrain/hudhud-plugins --fill
```

Fill in the pull request template: what the plugin does and the checklist. Ask the user before pushing or opening the pull request, since both are public. CI runs the same check; a maintainer reviews and merges, and the plugin then appears in Hudhud for everyone.

For an update: change the files, bump `version`, and open a new pull request the same way.
