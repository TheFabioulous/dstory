import { create } from 'zustand'
import { useStoryStore } from './storyStore'

type ReplayState = {
  active: boolean
  step: number
  /** Lance le replay à l'étape 1 (sans effet s'il n'y a aucune étape). */
  start: (count: number) => void
  next: (count: number) => void
  prev: () => void
  stop: () => void
}

export const useReplayStore = create<ReplayState>()((set, get) => ({
  active: false,
  step: 1,
  start: (count) => {
    if (count > 0) set({ active: true, step: 1 })
  },
  next: (count) => set({ step: Math.min(count, get().step + 1) }),
  prev: () => set({ step: Math.max(1, get().step - 1) }),
  stop: () => set({ active: false, step: 1 }),
}))

// Ouvrir une autre story arrête le replay.
useStoryStore.subscribe((state, previous) => {
  if (state.loadToken !== previous.loadToken && useReplayStore.getState().active) {
    useReplayStore.getState().stop()
  }
})
