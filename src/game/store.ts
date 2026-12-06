import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { campaignMissions, type AttributeKey, type Zone } from './content'

export type { Zone } from './content'
export type GraphicsProfile = 'battery' | 'balanced' | 'performance'
export type AudioChannel = 'master' | 'music' | 'environment' | 'effects' | 'orion'
export type Furniture = { id: number; floor: number; x: number; z: number; kind: 'plant' | 'lamp' | 'chair' | 'shelf' }
export type Attributes = { observation: number; engineering: number; insight: number }
export type Mission = (typeof campaignMissions)[number]
export type CampaignChoiceChapter = 'chapter-02' | 'chapter-03' | 'chapter-04'
export type CampaignChoices = Partial<Record<CampaignChoiceChapter, string>>
export type SaveSnapshot = {
  saveVersion: 2
  capturedAt: string
  camera: 'third' | 'first'
  position: { x: number; z: number }
  zone: Zone
  floor: number
  completed: string[]
  discoveries: string[]
  memories: string[]
  inventory: string[]
  furniture: number
  furnitureItems: Furniture[]
  storyChoice: 'transmit' | 'preserve' | null
  chapterChoices: CampaignChoices
  npcTrust: number
  attributes: Attributes
  sound: boolean
  graphics: GraphicsProfile
  volumes: Record<AudioChannel, number>
  voiceURI: string
  speechRate: number
  leftHanded: boolean
}
type GameState = {
  started: boolean
  camera: 'third' | 'first'
  position: { x: number; z: number }
  zone: Zone
  floor: number
  completed: string[]
  discoveries: string[]
  memories: string[]
  inventory: string[]
  furniture: number
  furnitureItems: Furniture[]
  storyChoice: 'transmit' | 'preserve' | null
  chapterChoices: CampaignChoices
  npcTrust: number
  attributes: Attributes
  sound: boolean
  graphics: GraphicsProfile
  volumes: Record<AudioChannel, number>
  voiceURI: string
  speechRate: number
  leftHanded: boolean
  setStarted: (value: boolean) => void
  setCamera: (value: 'third' | 'first') => void
  setPosition: (x: number, z: number) => void
  travel: (zone: Zone) => void
  setFloor: (floor: number) => void
  completeMission: (id: string) => boolean
  discover: (id: string) => void
  remember: (memory: string) => void
  addInventory: (item: string) => void
  chooseEnding: (choice: 'transmit' | 'preserve') => void
  chooseChapterOutcome: (chapter: CampaignChoiceChapter, choice: string) => boolean
  speakToSera: () => void
  addFurniture: () => void
  removeFurniture: () => void
  toggleSound: () => void
  setGraphics: (profile: GraphicsProfile) => void
  restoreSave: (snapshot: unknown) => boolean
  clearLocalSave: () => Promise<void>
  setVolume: (channel: AudioChannel, value: number) => void
  setVoiceURI: (voiceURI: string) => void
  setSpeechRate: (speechRate: number) => void
  toggleLeftHanded: () => void
  reset: () => void
}

let nextFurnitureId = Date.now()
const defaults = {
  started: false,
  camera: 'third' as const,
  position: { x: 0, z: 0 },
  zone: 'headquarters' as Zone,
  floor: 0,
  completed: [] as string[],
  discoveries: [] as string[],
  memories: [] as string[],
  inventory: [] as string[],
  furniture: 0,
  furnitureItems: [] as Furniture[],
  storyChoice: null as GameState['storyChoice'],
  chapterChoices: {} as CampaignChoices,
  npcTrust: 0,
  attributes: { observation: 0, engineering: 0, insight: 0 },
  sound: true,
  graphics: 'balanced' as GraphicsProfile,
  volumes: { master: .75, music: .3, environment: .45, effects: .55, orion: .8 },
  voiceURI: '',
  speechRate: 1,
  leftHanded: false,
}

function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('orion-local-save', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('saves')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
const volatileSaves = new Map<string, string>()
const localStorageFallback: StateStorage = {
  getItem: (name) => { try { return window.localStorage.getItem(name) ?? volatileSaves.get(name) ?? null } catch { return volatileSaves.get(name) ?? null } },
  setItem: (name, value) => { try { window.localStorage.setItem(name, value) } catch { volatileSaves.set(name, value) } },
  removeItem: (name) => { try { window.localStorage.removeItem(name) } catch { /* memory fallback follows */ } volatileSaves.delete(name) },
}
const indexedDbStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const db = await database()
      const cached = await new Promise<string | null>((resolve, reject) => {
        const request = db.transaction('saves', 'readonly').objectStore('saves').get(name)
        request.onsuccess = () => resolve((request.result as string | undefined) ?? null)
        request.onerror = () => reject(request.error)
      })
      const validSave = (value: string | null): value is string => {
        if (value === null) return false
        try { const parsed = JSON.parse(value) as { state?: unknown }; return Boolean(parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object') } catch { return false }
      }
      if (validSave(cached)) return cached
      if (cached !== null) {
        const backup = await new Promise<string | null>((resolve, reject) => {
          const request = db.transaction('saves', 'readonly').objectStore('saves').get(`${name}:backup`)
          request.onsuccess = () => resolve((request.result as string | undefined) ?? null)
          request.onerror = () => reject(request.error)
        })
        if (validSave(backup)) {
          await new Promise<void>((resolve, reject) => {
            const transaction = db.transaction('saves', 'readwrite')
            const request = transaction.objectStore('saves').put(backup, name)
            request.onsuccess = () => resolve()
            request.onerror = () => reject(request.error)
          })
          return backup
        }
      }
      const legacy = window.localStorage.getItem(name)
      if (legacy !== null) {
        await indexedDbStorage.setItem(name, legacy)
        window.localStorage.removeItem(name)
        return legacy
      }
      const previous = window.localStorage.getItem('orion-save-v1')
      if (previous !== null) {
        const parsed = JSON.parse(previous) as { state?: Record<string, unknown> }
        const upgraded = JSON.stringify({ state: { ...parsed.state, zone: 'headquarters', floor: 0, inventory: [], furnitureItems: [], storyChoice: null, npcTrust: 0, attributes: { observation: 0, engineering: 0, insight: 0 }, graphics: 'balanced', volumes: { master: .75, music: .3, environment: .45, effects: .55, orion: .8 } }, version: 2 })
        await indexedDbStorage.setItem(name, upgraded)
        window.localStorage.removeItem('orion-save-v1')
        return upgraded
      }
      return null
    } catch {
      return localStorageFallback.getItem(name)
    }
  },
  setItem: async (name, value) => {
    try {
      const db = await database()
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('saves', 'readwrite')
        const records = transaction.objectStore('saves')
        const previous = records.get(name)
        previous.onsuccess = () => {
          if (typeof previous.result === 'string') records.put(previous.result, `${name}:backup`)
          records.put(value, name)
        }
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
      })
    } catch {
      localStorageFallback.setItem(name, value)
    }
  },
  removeItem: async (name) => {
    try {
      const db = await database()
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('saves', 'readwrite')
        const records = transaction.objectStore('saves')
        records.delete(name)
        records.delete(`${name}:backup`)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
      })
    } catch {
      localStorageFallback.removeItem(name)
    }
  },
}

export const missions: Mission[] = campaignMissions
const choiceOptions: Record<CampaignChoiceChapter, readonly string[]> = {
  'chapter-02': ['trace-source', 'controlled-ping'],
  'chapter-03': ['publish-testimony', 'protect-witness'],
  'chapter-04': ['open-relay', 'keep-private'],
}
const choiceUnlocks: Record<CampaignChoiceChapter, string> = {
  'chapter-02': 'coast-reply',
  'chapter-03': 'sera-testimony',
  'chapter-04': 'network-witness',
}
const choiceGates: Record<string, CampaignChoiceChapter> = {
  'archive-originals': 'chapter-02',
  'green-relay': 'chapter-03',
  'stabilize-array': 'chapter-04',
}
const choiceEvidence: Record<CampaignChoiceChapter, Record<string, string>> = {
  'chapter-02': { 'trace-source': 'Passive carrier route map', 'controlled-ping': 'Low-power return handshake' },
  'chapter-03': { 'publish-testimony': 'Public testimony release', 'protect-witness': 'Witness-protection record' },
  'chapter-04': { 'open-relay': 'Community relay charter', 'keep-private': 'Custodian-only network key' },
}

export const useGameStore = create<GameState>()(persist((set, get) => ({
  ...defaults,
  setStarted: (started) => set({ started }),
  setCamera: (camera) => set({ camera }),
  setPosition: (x, z) => set({ position: { x, z } }),
  travel: (zone) => set({ zone, position: { x: 0, z: 0 } }),
  setFloor: (floor) => set({ zone: 'headquarters', floor: Math.max(0, Math.min(4, floor)), position: { x: 0, z: 0 } }),
  completeMission: (id) => {
    const mission = missions.find((entry) => entry.id === id)
    const current = get()
    if (!mission || current.completed.includes(id) || (mission.prerequisite && !current.completed.includes(mission.prerequisite)) || (choiceGates[id] && !current.chapterChoices[choiceGates[id]])) return false
    const rewardAttribute: AttributeKey = mission.attribute
    set((state) => ({ completed: [...state.completed, id], attributes: { ...state.attributes, [rewardAttribute]: Math.min(5, state.attributes[rewardAttribute] + 1) } }))
    return true
  },
  discover: (id) => set((state) => ({ discoveries: state.discoveries.includes(id) ? state.discoveries : [...state.discoveries, id] })),
  remember: (memory) => set((state) => ({ memories: state.memories.includes(memory) ? state.memories : [...state.memories, memory] })),
  addInventory: (item) => set((state) => ({ inventory: state.inventory.includes(item) ? state.inventory : [...state.inventory, item] })),
  chooseEnding: (storyChoice) => set((state) => state.completed.includes('final-relay') ? { storyChoice } : {}),
  chooseChapterOutcome: (chapter, choice) => {
    const current = get()
    if (!choiceOptions[chapter].includes(choice) || !current.completed.includes(choiceUnlocks[chapter]) || current.chapterChoices[chapter]) return false
    const evidence = choiceEvidence[chapter][choice]
    set((state) => ({ chapterChoices: { ...state.chapterChoices, [chapter]: choice }, memories: [...state.memories, `Chapter ${chapter.slice(-2)} choice: ${choice}`], discoveries: state.discoveries.includes(evidence) ? state.discoveries : [...state.discoveries, evidence], inventory: state.inventory.includes(evidence) ? state.inventory : [...state.inventory, evidence] }))
    return true
  },
  speakToSera: () => set((state) => ({ npcTrust: Math.min(5, state.npcTrust + 1) })),
  addFurniture: () => set((state) => {
    const index = state.furnitureItems.length
    const spots = [[-2.3, 1.25], [2.25, 1.35], [-2.25, -.2], [2.25, -.15], [-1.45, 2.1], [1.5, 2.2]]
    const kinds: Furniture['kind'][] = ['plant', 'lamp', 'chair', 'shelf']
    const spot = spots[index % spots.length]
    nextFurnitureId = Math.max(nextFurnitureId, ...state.furnitureItems.map(item => item.id)) + 1
    return { furniture: state.furnitureItems.length + 1, furnitureItems: [...state.furnitureItems, { id: nextFurnitureId, floor: state.floor, x: spot[0], z: spot[1], kind: kinds[index % kinds.length] }] }
  }),
  removeFurniture: () => set((state) => {
    const target = [...state.furnitureItems].reverse().find((item) => item.floor === state.floor)
    if (!target) return state
    const furnitureItems = state.furnitureItems.filter((item) => item.id !== target.id)
    return { furniture: furnitureItems.length, furnitureItems }
  }),
  toggleSound: () => set((state) => ({ sound: !state.sound })),
  setGraphics: (graphics) => set({ graphics }),
  restoreSave: (snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') return false
    const source = snapshot as Record<string, unknown>
    if (source.saveVersion !== 2) return false
    const safeList = (value: unknown, limit: number) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, limit).map(item => item.slice(0, 180)) : []
    const position = source.position && typeof source.position === 'object' ? source.position as Record<string, unknown> : {}
    const numeric = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback
    const validZones: Zone[] = ['headquarters', 'central', 'old-quarter', 'azure-coast', 'institute', 'sector-09', 'verdant']
    const zone: Zone = validZones.includes(source.zone as Zone) ? source.zone as Zone : 'headquarters'
    const floor = Math.max(0, Math.min(4, Math.floor(numeric(source.floor, 0))))
    const requestedMissions = new Set(safeList(source.completed, 20))
    const completed: string[] = []
    for (const mission of missions) {
      if (requestedMissions.has(mission.id) && (!mission.prerequisite || completed.includes(mission.prerequisite))) completed.push(mission.id)
    }
    const furnitureItems = Array.isArray(source.furnitureItems) ? source.furnitureItems.slice(0, 50).flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const candidate = item as Record<string, unknown>
      if (!['plant','lamp','chair','shelf'].includes(String(candidate.kind))) return []
      return [{ id: numeric(candidate.id, Date.now()), floor: Math.max(0, Math.min(4, Math.floor(numeric(candidate.floor, 0)))), x: Math.max(-3.5, Math.min(3.5, numeric(candidate.x, 0))), z: Math.max(-3.5, Math.min(3.5, numeric(candidate.z, 0))), kind: candidate.kind as Furniture['kind'] }]
    }) : []
    const rawChoices = source.chapterChoices && typeof source.chapterChoices === 'object' ? source.chapterChoices as Record<string, unknown> : {}
    const chapterChoices = Object.fromEntries((Object.keys(choiceOptions) as CampaignChoiceChapter[]).flatMap(chapter => typeof rawChoices[chapter] === 'string' && choiceOptions[chapter].includes(rawChoices[chapter] as string) && completed.includes(choiceUnlocks[chapter]) ? [[chapter, rawChoices[chapter] as string]] : [])) as CampaignChoices
    const inputAttributes = source.attributes && typeof source.attributes === 'object' ? source.attributes as Record<string, unknown> : {}
    const attribute = (key: keyof Attributes) => Math.max(0, Math.min(5, Math.floor(numeric(inputAttributes[key], 0))))
    const inputVolumes = source.volumes && typeof source.volumes === 'object' ? source.volumes as Record<string, unknown> : {}
    const volume = (key: AudioChannel) => Math.max(0, Math.min(1, numeric(inputVolumes[key], defaults.volumes[key])))
    set({ ...defaults, started: true, camera: source.camera === 'first' ? 'first' : 'third', position: { x: Math.max(zone === 'headquarters' || zone === 'institute' ? -3.8 : -7.5, Math.min(zone === 'headquarters' || zone === 'institute' ? 3.8 : 7.5, numeric(position.x, 0))), z: Math.max(zone === 'headquarters' || zone === 'institute' ? -3.8 : -7.5, Math.min(zone === 'headquarters' || zone === 'institute' ? 3.8 : 7.5, numeric(position.z, 0))) }, zone, floor, completed, discoveries: safeList(source.discoveries, 200), memories: safeList(source.memories, 100), inventory: safeList(source.inventory, 100), furnitureItems, furniture: furnitureItems.length, storyChoice: completed.includes('final-relay') && (source.storyChoice === 'transmit' || source.storyChoice === 'preserve') ? source.storyChoice : null, chapterChoices, npcTrust: Math.max(0, Math.min(5, Math.floor(numeric(source.npcTrust, 0)))), attributes: { observation: attribute('observation'), engineering: attribute('engineering'), insight: attribute('insight') }, sound: source.sound !== false, graphics: source.graphics === 'battery' || source.graphics === 'performance' ? source.graphics : 'balanced', volumes: { master: volume('master'), music: volume('music'), environment: volume('environment'), effects: volume('effects'), orion: volume('orion') }, voiceURI: typeof source.voiceURI === 'string' ? source.voiceURI.slice(0, 256) : '', speechRate: Math.max(.75, Math.min(1.25, numeric(source.speechRate, 1))), leftHanded: source.leftHanded === true })
    return true
  },
  clearLocalSave: async () => {
    await indexedDbStorage.removeItem('orion-save-v2')
    await indexedDbStorage.removeItem('orion-save-v1')
    localStorageFallback.removeItem('orion-save-v2')
    localStorageFallback.removeItem('orion-save-v1')
    set({ ...defaults })
  },
  setVolume: (channel, value) => set((state) => ({ volumes: { ...state.volumes, [channel]: Math.max(0, Math.min(1, value)) } })),
  setVoiceURI: (voiceURI) => set({ voiceURI: voiceURI.slice(0, 256) }),
  setSpeechRate: (speechRate) => set({ speechRate: Math.max(.75, Math.min(1.25, speechRate)) }),
  toggleLeftHanded: () => set((state) => ({ leftHanded: !state.leftHanded })),
  reset: () => set({ ...defaults, started: true }),
}), {
  name: 'orion-save-v2',
  version: 2,
  storage: createJSONStorage(() => indexedDbStorage),
  merge: (persisted, current) => {
    const source = persisted && typeof persisted === 'object' ? persisted as Partial<GameState> : {}
    const allowedZones: Zone[] = ['headquarters', 'central', 'old-quarter', 'azure-coast', 'institute', 'sector-09', 'verdant']
    const requested = new Set(Array.isArray(source.completed) ? source.completed.filter((id): id is string => typeof id === 'string').slice(0, 32) : [])
    const completed: string[] = []
    for (const mission of missions) if (requested.has(mission.id) && (!mission.prerequisite || completed.includes(mission.prerequisite))) completed.push(mission.id)
    const zone = allowedZones.includes(source.zone as Zone) ? source.zone as Zone : 'headquarters'
    const bounds = zone === 'headquarters' || zone === 'institute' ? 3.8 : 7.5
    const savedPosition = source.position && typeof source.position === 'object' ? source.position as { x?: unknown; z?: unknown } : {}
    const coordinate = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(-bounds, Math.min(bounds, value)) : 0
    return { ...current, ...source, zone, position: { x: coordinate(savedPosition.x), z: coordinate(savedPosition.z) }, floor: typeof source.floor === 'number' && Number.isFinite(source.floor) ? Math.max(0, Math.min(4, Math.floor(source.floor))) : 0, completed, storyChoice: completed.includes('final-relay') && (source.storyChoice === 'transmit' || source.storyChoice === 'preserve') ? source.storyChoice : null, chapterChoices: Object.fromEntries((Object.keys(choiceOptions) as CampaignChoiceChapter[]).flatMap(chapter => { const value = (source.chapterChoices as CampaignChoices | undefined)?.[chapter]; return typeof value === 'string' && choiceOptions[chapter].includes(value) && completed.includes(choiceUnlocks[chapter]) ? [[chapter, value]] : [] })) as CampaignChoices }
  },
}))

export function captureLocalSave(): SaveSnapshot {
  const state = useGameStore.getState()
  return {
    saveVersion: 2,
    capturedAt: new Date().toISOString(),
    camera: state.camera,
    position: state.position,
    zone: state.zone,
    floor: state.floor,
    completed: state.completed,
    discoveries: state.discoveries,
    memories: state.memories,
    inventory: state.inventory,
    furniture: state.furniture,
    furnitureItems: state.furnitureItems,
    storyChoice: state.storyChoice,
    chapterChoices: state.chapterChoices,
    npcTrust: state.npcTrust,
    attributes: state.attributes,
    sound: state.sound,
    graphics: state.graphics,
    volumes: state.volumes,
    voiceURI: state.voiceURI,
    speechRate: state.speechRate,
    leftHanded: state.leftHanded,
  }
}
