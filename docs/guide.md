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
| `permissions` | Leave it out for now. `idle` and `notifications` are reserved for upcoming APIs. |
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
| `hudhud.setMenu([{ label, onClick }])` | Your items in the bird's right-click menu and the menu bar (up to 5, labels up to 40 characters). Call it again to change labels, for example a countdown. |
| `hudhud.config` | The user's values for your settings. Read-only. |
| `hudhud.storage.get(key)` / `.set(key, value)` | Small JSON storage that survives restarts (64 KB). `set(key, undefined)` deletes. |
| `hudhud.log(...)` | Writes to Hudhud's log. |
| `hudhud.plugin` | `{ id, version }` |

Standard JavaScript is available (`Date`, `JSON`, `Math`, arrow functions, `let`/`const`, template strings). There is no `setTimeout`: use `hudhud.after`.

Limits: a single callback may run for at most 1 second before it is stopped, a plugin can have up to 32 timers, and its callbacks queue up to 64 deep.

Coming with the plugins that need them: `hudhud.on('click')` for clicks on the bird, `hudhud.on('idle' | 'active')` for screen-away timers, and the saved location.

## Being a good neighbour

- The bird is shared. Speak when it's useful, not on a fast loop. Use `sound` sparingly.
- Keep menu labels short. Show state in them ("Focus: 12 min left") rather than in bubbles.
- Store only what you need, and never anything private: plugin storage is a plain JSON file on the user's Mac.
