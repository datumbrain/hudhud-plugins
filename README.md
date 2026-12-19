# Hudhud plugins

Plugins for [Hudhud](https://datumbrain.github.io/hudhud/), the pixel bird that lives on the edge of your Mac's screen. Plugins teach the bird new tricks: timers, reminders, little routines. Each runs in a sandbox inside the app and can only talk through the bird.

This repository is where plugins are submitted, reviewed and published. Once a plugin is merged it shows up in Hudhud under Settings > Plugins for everyone to install.

## Make one

- Start from [`examples/hello-bird`](examples/hello-bird).
- Read the [plugin guide](docs/guide.md) for the manifest, the `hudhud` API and the limits.
- Editor types are in [`sdk/hudhud.d.ts`](sdk/hudhud.d.ts).

## Submit one

1. Fork this repository and add your plugin as `plugins/<id>/` with `manifest.json`, `main.js` and `README.md`.
2. Run `node tools/check.mjs plugins/<id>` (Node 22, no install needed).
3. Open a pull request. CI runs the same check.
4. We read the code, try it, and merge. See [CONTRIBUTING.md](CONTRIBUTING.md) for what we look for.

Updates work the same way: change the files, bump `version`, open a pull request.

## How publishing works

On every merge to `main`, CI checks all plugins, builds `index.json` (each plugin's details, file list and SHA-256 hashes) and signs it with an ed25519 key held as a repository secret. It publishes the index and the files on this repository's GitHub Pages; that is data for the app, not a website. People browse plugins on the [Hudhud site](https://datumbrain.github.io/hudhud/#plugins), which reads the same index. Hudhud checks the signature against a public key built into the app, and installs a file only when its hash matches the index.

| Path | What |
| --- | --- |
| `plugins/` | Published plugins, one folder each |
| `examples/` | Templates, not published |
| `sdk/` | TypeScript types for the `hudhud` object |
| `docs/guide.md` | The plugin guide |
| `tools/check.mjs` | The checks CI runs on every pull request |
| `tools/build-index.mjs` | Builds and signs the published index |
| `tools/keygen.mjs` | Makes the signing key pair (maintainers, once) |
