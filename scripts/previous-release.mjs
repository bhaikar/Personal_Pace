import assert from 'node:assert/strict'

// Return whether the pointer already exists. For an absent object, only insert:
// a failed read or a race must never overwrite a channel we did not inspect.
export async function checkPrevious({ data, error }, channel, sequence) {
  if (error) {
    assert(!data && ['400', '404'].includes(String(error.statusCode)), 'Cannot read channel')
    return false
  }
  assert(data && data.size > 0 && data.size <= 8192, 'Invalid pointer size')
  const envelope = JSON.parse(await data.text())
  const release = JSON.parse(envelope.payload)
  assert.equal(release.app, 'com.personal.pace')
  assert.equal(release.channel, channel)
  assert(Number.isSafeInteger(release.sequence) && release.sequence > 0 &&
    sequence > release.sequence, 'Stale or invalid release')
  return true
}
