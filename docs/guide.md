# Writing a Hudhud plugin

A plugin is a folder with a `manifest.json` and a JavaScript file. Hudhud runs it in a sandbox inside the app. It can only use the `hudhud` object described below: there is no file system, network, process or browser API. That is what makes it safe to install plugins written by other people.

## Try it locally

1. Copy `examples/hello-bird` to a folder of your own and change its `id`.
2. Load it in Hudhud: in Settings > Plugins, click **Open plugins folder** and put your folder there. Hudhud picks it up within a second. Turn it on and right-click the bird.
3. Edit `main.js` and save. The plugin restarts. If a script error stops it, the error shows on its card in Settings > Plugins.

Before you send it, run the same check CI runs:

```sh
node tools/check.mjs path/to/your-plugin
```

## manifest.json

```json
{
  "id": "water-break",
  "name": "Water break",
  "version": "1.0.0",
  "description": "Reminds you to drink some water.",
  "author": "Your name",
  "maintainer": "community",
  "settings": [
    { "key": "minutes", "type": "number", "label": "Every", "help": "Minutes", "default": 60, "min": 15, "max": 240, "step": 15 }
  ]
}
```

| Field | Rules |
| --- | --- |
| `id` | 2 to 40 lowercase letters, digits and dashes, starting with a letter. Same as the folder name. Never changes. |
| `name` | Up to 40 characters. |
| `version` | `MAJOR.MINOR.PATCH`. Bump it with every change. |
| `description` | Up to 200 characters. Shown in Settings. |
| `author` | You. |
| `maintainer` | `community`. Only Hudhud's own plugins use `hudhud`. |
| `main` | Optional, defaults to `main.js`. |
| `permissions` | `["location"]` if you read `hudhud.location`; otherwise leave it out. `idle` and `notifications` are reserved for upcoming APIs. |
| `settings` | Fields Hudhud draws on your plugin's card in Settings. |

Setting types: `number` (`min`, `max`, `step`), `boolean`, `text` (up to 200 characters) and `choice` (`options: [{ "value": "...", "label": "..." }]`). Every field needs a `key`, a `label` and a `default` that fits its type. Values the user saves are checked against the type and clamped to `min`/`max`. Changing a setting restarts the plugin.

## The hudhud object

Types for editors are in `sdk/hudhud.d.ts`.

| Call | What it does |
| --- | --- |
| `hudhud.say(text)` / `hudhud.say([lines], { sound: true })` | A speech bubble. Several lines play one after another (up to 4, 120 characters each). `sound` plays the alert sound: save it for things that matter. |
| `hudhud.after(seconds, fn)` | Runs `fn` once. Returns an id. |
| `hudhud.every(seconds, fn)` | Runs `fn` repeatedly, at least 1 second apart. Returns an id. |
| `hudhud.cancel(id)` | Stops a timer. |
| `hudhud.setMenu([{ label, onClick, detail, active }])` | Your items in the menu bar and the bird's right-click menu (up to 8, labels up to 40 characters), grouped apart from other plugins. Without `onClick` an item is an info row; `detail` shows in a column after the label (a time), `active` makes it bold and marks it "<- next". Call it again to change items, for example a countdown. |
| `hudhud.setStatus({ title, text, note, rows })` | Your card on the Settings home page: a small `title`, a big `text`, a green `note`, and up to 8 `rows` of `{ label, value, active, muted }` shown as tiles. `setStatus(null)` removes it. |
| `hudhud.on('click', fn)` | The bird was clicked, or Ask was picked. When any plugin listens, the bird says what the plugins say instead of introducing itself. |
| `hudhud.on('greet', fn)` | The bird has just appeared (Hudhud started). Same rule: your lines replace its "Hello! Good to see you." |
| `hudhud.openSettings(page)` | Opens Settings at `'location'` or `'plugins'`, e.g. to ask for a location you need. |
| `hudhud.location` | Needs the `location` permission. The user's saved place, `{ lat, lng, label, source }`, or `null` when none is set. Your plugin restarts when it changes, so read it once at the top. |
| `hudhud.sun.noon(date, place)`, `.rise(date, place)`, `.set(date, place)` | Solar noon, sunrise and sunset on the calendar day of `date` (a `Date` or ms, on the Mac's clock) at `place` (`{ lat, lng }`), as a `Date`. Worked out on the Mac. |
| `hudhud.sun.altitude(date, place, degrees, 'morning' \| 'evening')` | When the sun's centre is at `degrees` (negative below the horizon, `-18` for astronomical twilight). |
| `hudhud.sun.shadow(date, place, factor)` | The afternoon moment a shadow is `factor` times its object's height plus its noon shadow. |
| `hudhud.config` | The user's values for your settings. Read-only. |
| `hudhud.storage.get(key)` / `.set(key, value)` | Small JSON storage that survives restarts (64 KB). `set(key, undefined)` deletes. |
| `hudhud.log(...)` | Writes to Hudhud's log. |
| `hudhud.plugin` | `{ id, version }` |

Standard JavaScript is available (`Date`, `JSON`, `Math`, arrow functions, `let`/`const`, template strings). `Date` uses the Mac's clock and time zone. There is no `setTimeout`: use `hudhud.after`. Timers pause while the Mac sleeps but `Date.now()` does not, so for anything at a set time, compare against the clock on a short `every` rather than counting ticks.

Limits: a single callback may run for at most 1 second before it is stopped, a plugin can have up to 32 timers, and its callbacks queue up to 64 deep.

Coming with the plugin that needs it: `hudhud.on('idle' | 'active')` for screen-away timers.

Hudhud's own Prayers plugin (namaz times, built into the app) uses `location`, `sun`, `on`, info rows, `setStatus` and `openSettings`, and is a good model for anything that happens at set times of day.

## Being a good neighbour

- The bird is shared. Speak when it's useful, not on a fast loop. Use `sound` sparingly.
- Keep menu labels short. Show state in them ("Focus: 12 min left") or in your status card rather than in bubbles.
- Answer `click` only when you have something worth saying: everything that listens speaks on every click.
- Store only what you need, and never anything private: plugin storage is a plain JSON file on the user's Mac.
