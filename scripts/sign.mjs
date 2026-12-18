import { createCipheriv, createHash, createPrivateKey, createPublicKey,
  privateEncrypt, randomBytes, sign } from 'node:crypto'
import assert from 'node:assert/strict'

export function keys(env) {
  const read = name => {
    const key = createPrivateKey(Buffer.from(env[name], 'base64'))
    assert.equal(key.asymmetricKeyType, 'rsa')
    assert.equal(key.asymmetricKeyDetails.modulusLength, 2048)
    return key
  }
  const bundle = read('OTA_SIGNING_PRIVATE_KEY')
  const manifest = read('OTA_MANIFEST_PRIVATE_KEY')
  assert(!createPublicKey(bundle).equals(createPublicKey(manifest)))
  return { bundle, manifest }
}

// Capgo V2 expects an RSA-wrapped binary SHA-256 and a separate AES key per zip.
// A standard RSA signature also binds the Android ID, channel and native floor.
export function seal(zip, { bundle, manifest }, { channel, sequence, version, minimum }) {
  assert(zip.length > 0 && zip.length <= 20 * 1024 * 1024)
  assert(['production', 'beta'].includes(channel))
  assert(Number.isSafeInteger(sequence) && sequence > 0)
  assert(Number.isSafeInteger(minimum) && minimum >= 2)
  assert(/^\d+\.\d+\.\d+$/.test(version))
  const aes = randomBytes(16)
  const iv = randomBytes(16)
  const cipher = createCipheriv('aes-128-cbc', aes, iv)
  const data = Buffer.concat([cipher.update(zip), cipher.final()])
  const digest = createHash('sha256').update(zip).digest()
  const hash = digest.toString('hex')
  const payload = JSON.stringify({
    app: 'com.personal.pace', channel, sequence, version, minimum, hash,
    checksum: privateEncrypt(bundle, digest).toString('hex'),
    sessionKey: iv.toString('base64') + ':' + privateEncrypt(bundle, aes).toString('base64'),
  })
  const signature = sign('sha256', Buffer.from(payload), manifest).toString('base64')
  return { data, signed: { payload, signature }, hash }
}
