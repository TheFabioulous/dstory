import { useReplayStore } from '../store/replayStore'
import { useStoryStore } from '../store/storyStore'

/**
 * Diagramme en lecture seule : pendant le replay, et pendant l'aperçu d'une story partagée
 * (pas encore dans la bibliothèque).
 */
export function useReadOnly() {
  const replaying = useReplayStore((state) => state.active)
  const viewingShared = useStoryStore((state) => state.shared !== null)
  return replaying || viewingShared
}

/** Même règle, hors composant (raccourcis clavier). */
export const isReadOnly = () =>
  useReplayStore.getState().active || useStoryStore.getState().shared !== null
