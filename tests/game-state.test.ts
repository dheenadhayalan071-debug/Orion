import { beforeEach, describe, expect, it } from 'vitest'
import { captureLocalSave, missions, useGameStore } from '../src/game/store'
import { chapters, pointsOfInterest } from '../src/game/content'

beforeEach(() => {
  useGameStore.getState().reset()
})

describe('authored mission progression', () => {
  it('defines five chapters whose authored objectives all resolve to a live district point', () => {
    expect(chapters).toHaveLength(5)
    expect(missions).toHaveLength(15)
    for (const mission of missions) {
      expect(pointsOfInterest.some(point => point.id === mission.point && point.zone === mission.zone)).toBe(true)
    }
  })

  it('rejects out-of-order objectives and grants each mission reward exactly once', () => {
    expect(useGameStore.getState().completeMission('signal')).toBe(false)
    expect(useGameStore.getState().completeMission('archive')).toBe(false)
    expect(useGameStore.getState().completed).toEqual([])
    expect(useGameStore.getState().completeMission('welcome')).toBe(true)
    expect(useGameStore.getState().completeMission('welcome')).toBe(false)
    expect(useGameStore.getState().attributes.insight).toBe(1)
    expect(useGameStore.getState().completeMission('signal')).toBe(true)
    expect(useGameStore.getState().attributes.engineering).toBe(1)
    expect(useGameStore.getState().completeMission('archive')).toBe(true)
    expect(useGameStore.getState().attributes.observation).toBe(1)
  })

  it('persists unique discoveries, inventory, and furniture by floor', () => {
    const game = useGameStore.getState()
    game.discover('carrier fragment')
    game.discover('carrier fragment')
    game.addInventory('Aether signal fragment')
    game.addFurniture()
    game.setFloor(4)
    useGameStore.getState().addFurniture()
    const state = useGameStore.getState()
    expect(state.discoveries).toEqual(['carrier fragment'])
    expect(state.inventory).toEqual(['Aether signal fragment'])
    expect(state.furnitureItems.map(item => item.floor)).toEqual([0, 4])
    state.removeFurniture()
    expect(useGameStore.getState().furnitureItems.map(item => item.floor)).toEqual([0])
  })

  it('validates imported portable saves and clamps untrusted values before applying them', () => {
    const restored = useGameStore.getState().restoreSave({
      saveVersion: 2,
      zone: 'institute',
      floor: 90,
      position: { x: 500, z: -500 },
      completed: ['archive', 'signal', 'welcome', 'unknown'],
      storyChoice: 'transmit',
      attributes: { observation: 900, engineering: -1, insight: 2 },
      furnitureItems: [{ id: 1, floor: 99, x: 900, z: 0, kind: 'plant' }, { id: 2, floor: 1, x: 0, z: 0, kind: 'script' }],
    })
    const state = useGameStore.getState()
    expect(restored).toBe(true)
    expect(state.zone).toBe('institute')
    expect(state.floor).toBe(4)
    expect(state.position).toEqual({ x: 3.8, z: -3.8 })
    expect(state.completed).toEqual(['welcome', 'signal', 'archive'])
    expect(state.storyChoice).toBeNull()
    expect(state.attributes).toEqual({ observation: 5, engineering: 0, insight: 2 })
    expect(state.furnitureItems).toEqual([{ id: 1, floor: 4, x: 3.5, z: 0, kind: 'plant' }])
  })

  it('rejects unsupported saves and never restores a finale choice before the final relay', () => {
    expect(useGameStore.getState().restoreSave({ saveVersion: 99 })).toBe(false)
    useGameStore.getState().restoreSave({ saveVersion: 2, completed: ['archive'], storyChoice: 'transmit' })
    expect(useGameStore.getState().completed).toEqual([])
    expect(useGameStore.getState().storyChoice).toBeNull()
  })

  it('round-trips a portable local backup without trusting its input', () => {
    const game = useGameStore.getState()
    game.completeMission('welcome')
    game.discover('Aether carrier fragment')
    game.addInventory('Novara access key')
    const backup = JSON.parse(JSON.stringify(captureLocalSave()))
    useGameStore.getState().reset()
    expect(useGameStore.getState().restoreSave(backup)).toBe(true)
    expect(useGameStore.getState().completed).toEqual(['welcome'])
    expect(useGameStore.getState().discoveries).toEqual(['Aether carrier fragment'])
    expect(useGameStore.getState().inventory).toEqual(['Novara access key'])
  })

  it('plays all five authored chapter chains in order and gates the final choice', () => {
    expect(missions).toHaveLength(15)
    expect(useGameStore.getState().completeMission('signal-pattern')).toBe(false)
    useGameStore.getState().chooseEnding('transmit')
    expect(useGameStore.getState().storyChoice).toBeNull()
    for (const mission of missions) {
      if (mission.id === 'archive-originals') { expect(useGameStore.getState().completeMission(mission.id)).toBe(false); expect(useGameStore.getState().chooseChapterOutcome('chapter-02', 'trace-source')).toBe(true) }
      if (mission.id === 'green-relay') { expect(useGameStore.getState().completeMission(mission.id)).toBe(false); expect(useGameStore.getState().chooseChapterOutcome('chapter-03', 'protect-witness')).toBe(true) }
      if (mission.id === 'stabilize-array') { expect(useGameStore.getState().completeMission(mission.id)).toBe(false); expect(useGameStore.getState().chooseChapterOutcome('chapter-04', 'open-relay')).toBe(true) }
      expect(useGameStore.getState().completeMission(mission.id)).toBe(true)
    }
    expect(useGameStore.getState().completed).toHaveLength(15)
    expect(useGameStore.getState().attributes).toEqual({ observation: 5, engineering: 5, insight: 5 })
    useGameStore.getState().chooseEnding('preserve')
    const backup = captureLocalSave()
    expect(backup.storyChoice).toBe('preserve')
    useGameStore.getState().reset()
    expect(useGameStore.getState().restoreSave(backup)).toBe(true)
    expect(useGameStore.getState().storyChoice).toBe('preserve')
    expect(useGameStore.getState().chapterChoices).toEqual({ 'chapter-02': 'trace-source', 'chapter-03': 'protect-witness', 'chapter-04': 'open-relay' })
    expect(useGameStore.getState().inventory).toEqual(expect.arrayContaining(['Passive carrier route map', 'Witness-protection record', 'Community relay charter']))
  })

  it('erases progress and saved recovery keys while leaving a clean default state', async () => {
    useGameStore.getState().completeMission('welcome')
    useGameStore.getState().discover('private record')
    await useGameStore.getState().clearLocalSave()
    const state = useGameStore.getState()
    expect(state.completed).toEqual([])
    expect(state.discoveries).toEqual([])
    expect(state.position).toEqual({ x: 0, z: 0 })
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('orion-local-save', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
      const request = db.transaction('saves', 'readonly').objectStore('saves').getAllKeys()
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    db.close()
    expect(keys).not.toContain('orion-save-v2:backup')
  })
})
