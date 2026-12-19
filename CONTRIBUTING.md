# Contributing a plugin

Thanks for teaching the bird something new. Plugins run on other people's Macs, so every one is read by a maintainer before it is published.

## What CI checks

`node tools/check.mjs` runs on every pull request:

- the manifest follows the rules in the [guide](docs/guide.md), and the folder name matches its `id`
- only `manifest.json`, `README.md`, `icon.png` and `.js` files, each under 64 KB, with no subfolders
- `main.js` loads, and every menu item, `on` handler and timer runs once (with and without a saved place, if it asks for `location`), without errors and within the 1 second limit, against a stand-in `hudhud` object with no other globals
- a changed plugin has a higher `version`
- a pull request from a fork adds only `community` plugins

## What reviewers look for

- **Readable code.** No minified or obfuscated code, no `eval` or `new Function`, nothing built from strings at run time.
- **Does what it says.** The README and description match the behaviour.
- **Polite.** It doesn't talk all the time, use the sound for small things, or fill the menu.
- **Original.** Not a copy of another plugin with a new name, and no other app's name or branding.
- **Small and focused.** One plugin, one idea.

## Updates and ownership

The author of a plugin owns its updates. Pull requests that change someone else's plugin need their approval, except for fixes that keep it working with a new Hudhud release.

A plugin can be removed if it breaks, misbehaves or goes against these rules. Removing it from `plugins/` takes it out of the index; Hudhud stops offering it.
