import { expect, it } from 'vitest'
import { afterBoot, checkDue, eligibility, safeToSwitch, verify, type Manifest } from '../src/updates/policy'

const release: Manifest = {
  app: 'com.personal.pace', version: '1.1.0', channel: 'production',
  sequence: 14, minimum: 2, hash: 'a'.repeat(64), checksum: 'b'.repeat(512),
  sessionKey: 'a'.repeat(22) + '==:' + 'a'.repeat(342) + '==',
}
it('requires a compatible native code and prevents replay', () => {
  expect(eligibility(release, 1, 0, [])).toBe('apk')
  expect(eligibility(release, NaN, 0, [])).toBe('apk')
  expect(eligibility(release, 2, 14, [])).toBe('ok')
  expect(eligibility(release, 3, 15, [])).toBe('blocked')
})
it('rejects missing or invalid signatures and cross-channel or foreign releases', async () => {
  const pair = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
  }, true, ['sign', 'verify'])
  const base64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  const key = base64(await crypto.subtle.exportKey('spki', pair.publicKey))
  async function sign(body: unknown) {
    const payload = JSON.stringify(body)
    return { payload, signature: base64(await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5', pair.privateKey, new TextEncoder().encode(payload))) }
  }
  const signed = await sign(release)
  await expect(verify(signed, key, 'production')).resolves.toEqual(release)
  await expect(verify(signed, key, 'beta')).rejects.toThrow()
  await expect(verify({ payload: signed.payload }, key, 'production')).rejects.toThrow()
  await expect(verify({ ...signed, payload: signed.payload + ' ' }, key, 'production')).rejects.toThrow()
  await expect(verify(await sign({ ...release, app: 'other' }), key, 'production')).rejects.toThrow()
})
it('throttles automatic checks and allows an explicit check', () => {
  expect(checkDue(100, 101)).toBe(false)
  expect(checkDue(100, 900100)).toBe(true)
  expect(checkDue(100, 101, true)).toBe(true)
})
it('defers switching during running or paused timers, edits and backgrounding', () => {
  expect(safeToSwitch(1, false, true)).toBe(false)
  expect(safeToSwitch(0, true, true)).toBe(false)
  expect(safeToSwitch(0, false, false)).toBe(false)
  expect(safeToSwitch(0, false, true)).toBe(true)
})
it('quarantines the exact failed payload after a timeout or process death', () => {
  const trial = { id: 'trial', hash: release.hash }
  expect(afterBoot(trial, trial.id, undefined, [])).toEqual([])
  for (const failure of [trial.id, undefined]) {
    const blocked = afterBoot(trial, 'builtin', failure, [])
    expect(eligibility({ ...release, sequence: 17 }, 2, 0, blocked)).toBe('blocked')
    expect(afterBoot(trial, 'previous', failure, blocked)).toEqual(blocked)
  }
})
