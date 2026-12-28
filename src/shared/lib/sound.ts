let audioCtx: AudioContext | null = null

const getAudioContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) {
    try {
      audioCtx = new Ctx()
    } catch {
      return null
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

const playTone = (
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0,
) => {
  const ctx = getAudioContext()
  if (!ctx) return

  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(frequency, now)

  gain.gain.setValueAtTime(0.001, now)
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export const playDropSound = (rowIndex: number) => {
  const baseFreq = 190 + (5 - rowIndex) * 24
  playTone(baseFreq, 0.14, 'triangle', 0.1, 0.12)
  playTone(baseFreq * 0.65, 0.09, 'sine', 0.07, 0.24)
}

export const playWinSound = () => {
  playTone(523.25, 0.16, 'triangle', 0.09, 0.05) // C5
  playTone(659.25, 0.16, 'triangle', 0.09, 0.16) // E5
  playTone(783.99, 0.22, 'triangle', 0.1, 0.27)  // G5
  playTone(1046.5, 0.35, 'triangle', 0.1, 0.39)  // C6
}

export const playDrawSound = () => {
  playTone(349.23, 0.2, 'sine', 0.08, 0.05)
  playTone(293.66, 0.28, 'sine', 0.08, 0.22)
}

export const playClickSound = () => {
  playTone(540, 0.05, 'sine', 0.04, 0)
}
