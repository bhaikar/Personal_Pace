const key = 'pace-coin-sound'
let audio: AudioContext | undefined

export function soundEnabled() {
  return localStorage.getItem(key) === 'on'
}

// Mobile browsers require a gesture before playback, including after reload.
export function unlockSound() {
  if (!soundEnabled() || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  } catch {
    // A blocked audio device should never interrupt the check-in.
  }
}

export function setCoinSound(enabled: boolean) {
  localStorage.setItem(key, enabled ? 'on' : 'off')
  if (enabled) unlockSound()
  else if (audio) {
    void audio.close().catch(() => {})
    audio = undefined
  }
}

export function playCoin() {
  if (!soundEnabled() || audio?.state !== 'running') return
  const start = audio.currentTime + 0.34
  for (const frequency of [1050, 1575, 2630]) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.045, start + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.25)
  }
}
