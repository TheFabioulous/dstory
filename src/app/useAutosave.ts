import { useEffect } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'

export const AUTOSAVE_DELAY = 500

/**
 * Enregistre la story courante après chaque modification (avec un délai), jamais pendant un drag.
 * Renvoie la fonction d'arrêt.
 */
export function startAutosave(delay = AUTOSAVE_DELAY) {
  let timer: ReturnType<typeof setTimeout> | undefined

  const check = () => {
    const story = useStoryStore.getState()
    if (!story.meta || story.applying || useDiagramStore.getState().dragSnapshot) return
    if (!story.isDirty()) return
    story.markPending()
    clearTimeout(timer)
    timer = setTimeout(() => useStoryStore.getState().saveNow(), delay)
  }

  const stopDiagram = useDiagramStore.subscribe(check)
  const stopStory = useStoryStore.subscribe((state, previous) => {
    if (
      state.meta?.title !== previous.meta?.title ||
      state.meta?.characteristics !== previous.meta?.characteristics ||
      state.meta?.definitions !== previous.meta?.definitions
    )
      check()
  })
  // localStorage est synchrone : on peut enregistrer sans retenir la fermeture de la page.
  const onUnload = () => {
    if (useStoryStore.getState().isDirty()) useStoryStore.getState().saveNow()
  }
  window.addEventListener('beforeunload', onUnload)

  return () => {
    clearTimeout(timer)
    stopDiagram()
    stopStory()
    window.removeEventListener('beforeunload', onUnload)
  }
}

export function useAutosave() {
  useEffect(() => startAutosave(), [])
}
