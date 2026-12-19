## Plugin

- Name and id:
- What it does, in one or two sentences:

## Checklist

- [ ] One folder, `plugins/<id>/`, with `manifest.json`, `main.js` and `README.md`
- [ ] `node tools/check.mjs plugins/<id>` passes
- [ ] Tried it in Hudhud (Settings > Plugins > Open plugins folder, or `HUDHUD_PLUGIN_DIR`)
- [ ] An update bumps `version` in `manifest.json`
- [ ] The code is readable: no minified or obfuscated code, nothing fetched or evaluated at run time
