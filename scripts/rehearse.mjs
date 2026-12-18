import assert from 'node:assert/strict'
import { createDecipheriv, createHash, publicDecrypt, verify } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { generate, encryptBackup, decryptBackup, publicValues, withStore } from './key-material.mjs'
import { embed } from './embed.mjs'
import { keys, seal } from './sign.mjs'

const temp = 'android/app/build/pace-rehearsal'
mkdirSync(temp, { recursive: true })
const disposable = generate()
const phrase = 'disposable dry run only'
const saved = encryptBackup(disposable, phrase)
assert.throws(() => decryptBackup(saved, 'incorrect password'))
const material = decryptBackup(saved, phrase)
const pub = publicValues(material)
const cap = embed(JSON.parse(readFileSync('capacitor.config.json')), pub)
const pkg = JSON.parse(readFileSync('package.json'))
const archive = join(temp, 'web.zip')
execFileSync('jar', ['--create', '--no-manifest', '--file', archive, '-C', 'dist', '.'])
const zip = readFileSync(archive)
const privateKeys = keys(material)
for (const channel of ['production', 'beta']) {
  const { data, signed } = seal(zip, privateKeys, {
    channel, version: pkg.version, minimum: pkg.minNativeVersionCode, sequence: 1,
  })
  const signature = Buffer.from(signed.signature, 'base64')
  const manifestKey = { key: Buffer.from(cap.plugins.PaceUpdates.manifestKey, 'base64'), type: 'spki', format: 'der' }
  assert(verify('sha256', Buffer.from(signed.payload), manifestKey, signature))
  assert(!verify('sha256', Buffer.from(signed.payload + 'X'), manifestKey, signature))
  const record = JSON.parse(signed.payload)
  const [iv, wrapped] = record.sessionKey.split(':').map(v => Buffer.from(v, 'base64'))
  const key = cap.plugins.CapacitorUpdater.publicKey
  const aes = publicDecrypt(key, wrapped)
  const checksum = publicDecrypt(key, Buffer.from(record.checksum, 'hex'))
  const matches = ciphertext => {
    const decipher = createDecipheriv('aes-128-cbc', aes, iv)
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    return checksum.equals(createHash('sha256').update(plain).digest()) && plain.equals(zip)
  }
  assert(matches(data))
  data[0] ^= 1
  assert(!matches(data))
  console.log(channel + ' signed, verified, decrypted and rejected tampering')
}

const sdk = join(process.env.ANDROID_HOME, 'build-tools', '36.0.0', 'lib', 'apksigner.jar')
const apk = join(temp, 'disposable.apk')
withStore(material, (file, options) => {
  writeFileSync(file, Buffer.from(material.ANDROID_KEYSTORE_BASE64, 'base64'), { mode: 0o600 })
  execFileSync('java', ['-jar', sdk, 'sign', '--ks', file, '--ks-key-alias', material.ANDROID_KEY_ALIAS,
    '--ks-pass', 'env:STORE_PASS', '--key-pass', 'env:STORE_PASS', '--out', apk,
    'android/app/build/outputs/apk/release/app-release-unsigned.apk'], options)
  const verified = execFileSync('java', ['-jar', sdk, 'verify', '--print-certs', apk], { encoding: 'utf8' })
  assert(verified.includes(material.ANDROID_CERT_SHA256))
})
console.log('Verified disposable Android signature and backup recovery. Nothing published.')
