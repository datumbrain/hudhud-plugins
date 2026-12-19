#!/usr/bin/env node
// Makes the ed25519 key pair that signs index.json. Run once, by a
// maintainer, on your own machine:
//
//   node tools/keygen.mjs
//
// It writes hudhud-index-key.pem (private, never commit it) and prints the
// public key. Put the private key in the repository secret
// HUDHUD_INDEX_KEY, and the public key in the app, which only installs from
// an index signed with the matching private key.

import { generateKeyPairSync } from 'node:crypto'
import { writeFileSync, existsSync } from 'node:fs'

const file = 'hudhud-index-key.pem'
if (existsSync(file)) {
  console.error(`${file} already exists; not overwriting it`)
  process.exit(1)
}
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
const raw = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32)
console.log(`private key: ${file} (add it as the HUDHUD_INDEX_KEY secret, then delete or store it safely)`)
console.log(`public key (base64, for the app): ${raw.toString('base64')}`)
