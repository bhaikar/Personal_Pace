import { createPublicKey } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

export function embed(config, { OTA_BUNDLE_PUBLIC, OTA_MANIFEST_PUBLIC }) {
  const read = b64 => {
    const key = createPublicKey({ key: Buffer.from(b64, 'base64'), type: 'spki', format: 'der' })
    assert.equal(key.asymmetricKeyType, 'rsa')
    assert.equal(key.asymmetricKeyDetails.modulusLength, 2048)
    return key
  }
  assert.equal(config.appId, 'com.personal.pace')
  const updater = config.plugins.CapacitorUpdater
  assert.equal(updater.autoUpdate, 'off')
  assert.equal(updater.statsUrl, '')
  assert.equal(updater.httpsOnly, true)
  const bundle = read(OTA_BUNDLE_PUBLIC)
  assert(!bundle.equals(read(OTA_MANIFEST_PUBLIC)))
  updater.publicKey = bundle.export({ type: 'pkcs1', format: 'pem' })
  config.plugins.PaceUpdates = { manifestKey: OTA_MANIFEST_PUBLIC }
  return config
}
if (process.argv[2] === '--android') {
  const file = 'android/app/src/main/assets/capacitor.config.json'
  const config = embed(JSON.parse(readFileSync(file, 'utf8')), process.env)
  writeFileSync(file, JSON.stringify(config, null, 2))
}
