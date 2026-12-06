import { useGameStore } from './store'

let context: AudioContext | null = null
let ambientNodes: { oscillators: OscillatorNode[]; master: GainNode; environment: GainNode; music: GainNode } | null = null

export function setAtmosphereVolumes() {
  if (!context || !ambientNodes) return
  const { volumes, sound } = useGameStore.getState()
  const now = context.currentTime
  ambientNodes.master.gain.setTargetAtTime(sound ? volumes.master : 0, now, .18)
  ambientNodes.environment.gain.setTargetAtTime(volumes.environment * .055, now, .18)
  ambientNodes.music.gain.setTargetAtTime(volumes.music * .025, now, .18)
}
export function voiceVolume() {
  const { volumes, sound } = useGameStore.getState()
  return sound ? Math.max(0, Math.min(1, volumes.master * volumes.orion)) : 0
}
export function ensureAtmosphere() {
  if (!useGameStore.getState().sound || typeof window === 'undefined') return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    if (ambientNodes) { setAtmosphereVolumes(); return }
    const master = context.createGain(), environment = context.createGain(), music = context.createGain()
    master.gain.value = useGameStore.getState().volumes.master
    environment.gain.value = useGameStore.getState().volumes.environment * .055
    music.gain.value = useGameStore.getState().volumes.music * .025
    environment.connect(master); music.connect(master); master.connect(context.destination)
    const oscillators = [55, 82.4, 110].map((frequency, index) => {
      const oscillator = context!.createOscillator()
      oscillator.type = index === 1 ? 'triangle' : 'sine'
      oscillator.frequency.value = frequency
      const layer = context!.createGain()
      layer.gain.value = index === 2 ? .16 : .35
      oscillator.connect(layer).connect(index === 2 ? music : environment)
      oscillator.start()
      return oscillator
    })
    ambientNodes = { oscillators, master, environment, music }
    setAtmosphereVolumes()
  } catch {
    // AudioContext is optional; browser playback policy and unsupported devices fail quietly.
  }
}
export function stopAtmosphere() {
  if (!ambientNodes || !context) return
  ambientNodes.master.gain.setTargetAtTime(0, context.currentTime, .35)
  const nodes = ambientNodes.oscillators
  window.setTimeout(() => nodes.forEach((oscillator) => { try { oscillator.stop() } catch { /* already stopped */ } }), 1500)
  ambientNodes = null
}
