import { create } from 'zustand'

const SNAP_KEY = 'dstory:snap-grid'

/** Lecture tolérante du localStorage (navigation privée, stockage bloqué…). */
const readFlag = (key: string) => {
  try {
    return localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

type PreferencesState = {
  /** Grille magnétique : déplacements et créations accrochés à la grille. */
  snapToGrid: boolean
  toggleSnapToGrid: () => void
}

/** Préférences d'affichage, propres au navigateur (pas dans la story). */
export const usePreferencesStore = create<PreferencesState>()((set, get) => ({
  snapToGrid: readFlag(SNAP_KEY),
  toggleSnapToGrid: () => {
    const snapToGrid = !get().snapToGrid
    try {
      localStorage.setItem(SNAP_KEY, String(snapToGrid))
    } catch {
      // Préférence non retenue : sans conséquence.
    }
    set({ snapToGrid })
  },
}))
