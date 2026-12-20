const encoder = new TextEncoder()
const decode = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
async function key() {
  const raw = decode(Deno.env.get('PACE_INTEGRATIONS_KEY') ?? '')
  if (raw.length !== 32) throw Error('Configuration unavailable')
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
}
export async function seal(value: string, binding: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(binding) },
    await key(),
    encoder.encode(value),
  )
  return btoa(String.fromCharCode(...iv, ...new Uint8Array(cipher)))
}
export async function unseal(box: string, binding: string) {
  const bytes = decode(box)
  const clear = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: bytes.slice(0, 12),
      additionalData: encoder.encode(binding),
    },
    await key(),
    bytes.slice(12),
  )
  return new TextDecoder().decode(clear)
}
