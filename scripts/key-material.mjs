import { createCipheriv, createDecipheriv, createHash, generateKeyPairSync,
  createPublicKey, randomBytes, scryptSync } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { keys } from './sign.mjs'

const key = (passphrase, salt) => scryptSync(passphrase, salt, 32,
  { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 })
const b64 = buffer => Buffer.from(buffer).toString('base64')
const raw = value => Buffer.from(value, 'base64')
export function encryptBackup(material, passphrase) {
  assert(passphrase.length >= 16)
  const salt = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(passphrase, salt), iv)
  const bytes = Buffer.concat([cipher.update(JSON.stringify(material), 'utf8'), cipher.final()])
  return JSON.stringify({ format: 1, salt: b64(salt), iv: b64(iv), tag: b64(cipher.getAuthTag()), data: b64(bytes) })
}
export function decryptBackup(text, passphrase) {
  const { format, salt, iv, tag, data } = JSON.parse(text)
  assert.equal(format, 1)
  const cipher = createDecipheriv('aes-256-gcm', key(passphrase, raw(salt)), raw(iv))
  cipher.setAuthTag(raw(tag))
  return JSON.parse(Buffer.concat([cipher.update(raw(data)), cipher.final()]).toString('utf8'))
}

export function publicValues(material) {
  const { bundle, manifest } = keys(material)
  const encode = k => b64(createPublicKey(k).export({ type: 'spki', format: 'der' }))
  return { OTA_BUNDLE_PUBLIC: encode(bundle), OTA_MANIFEST_PUBLIC: encode(manifest) }
}

export function withStore(material, action) {
  const dir = mkdtempSync(join(tmpdir(), 'pace-sign-'))
  const file = join(dir, 'pace.p12')
  const options = { env: { ...process.env, STORE_PASS: material.ANDROID_KEYSTORE_PASSWORD } }
  try {
    return action(file, options)
  } finally {
    if (existsSync(file)) unlinkSync(file)
    rmdirSync(dir)
  }
}
export function generate() {
  const rsa = () => b64(generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
    .export({ type: 'pkcs8', format: 'pem' }))
  const password = randomBytes(32).toString('hex')
  const material = {
    OTA_SIGNING_PRIVATE_KEY: rsa(), OTA_MANIFEST_PRIVATE_KEY: rsa(),
    ANDROID_KEY_ALIAS: 'pace', ANDROID_KEYSTORE_PASSWORD: password, ANDROID_KEY_PASSWORD: password,
    OTA_PUBLISH_EMAIL: 'pace-' + randomBytes(12).toString('hex') + '@publisher.invalid',
    OTA_PUBLISH_PASSWORD: randomBytes(32).toString('base64url') + 'aA1!',
  }
  return withStore(material, (file, options) => {
    const common = ['-keystore', file, '-storetype', 'PKCS12', '-alias', 'pace', '-storepass:env', 'STORE_PASS']
    const make = spawnSync('keytool', ['-genkeypair', ...common, '-keyalg', 'RSA',
      '-keysize', '3072', '-validity', '15000', '-dname', 'CN=Pace Android'], options)
    if (make.status !== 0) throw Error('JDK keytool failed')
    const cert = spawnSync('keytool', ['-exportcert', ...common], options)
    if (cert.status !== 0) throw Error('Certificate export failed')
    return { ...material, ANDROID_KEYSTORE_BASE64: b64(readFileSync(file)),
      ANDROID_CERT_SHA256: createHash('sha256').update(cert.stdout).digest('hex') }
  })
}
