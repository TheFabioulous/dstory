import { useHotkeys } from '@mantine/hooks'
import { useEffect } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { useStoryStore } from '../store/storyStore'
import { useReplay } from './useReplay'

/** Raccourcis globaux (ignorés pendant la saisie dans un champ). Suppr/Backspace sont gérés par React Flow. */
export function useShortcuts() {
  const undo = useDiagramStore((state) => state.undo)
  const redo = useDiagramStore((state) => state.redo)
  const cancelConnecting = useDiagramStore((state) => state.cancelConnecting)
  const saveNow = useStoryStore((state) => state.saveNow)
  const replay = useReplay()
  const nextStep = useReplayStore((state) => state.next)
  const prevStep = useReplayStore((state) => state.prev)

  useHotkeys([
    // Pendant le replay, le diagramme est en lecture seule.
    ['mod+Z', () => !replay.active && undo()],
    ['mod+shift+Z', () => !replay.active && redo()],
    ['mod+Y', () => !replay.active && redo()],
    // preventDefault désactivé : hors replay, les flèches gardent leur rôle (déplacement au clavier).
    ['ArrowRight', () => replay.active && nextStep(replay.count), { preventDefault: false }],
    ['ArrowLeft', () => replay.active && prevStep(), { preventDefault: false }],
  ])

  // ⌘S fonctionne aussi pendant la saisie d'un libellé ; empêche la sauvegarde du navigateur.
  useHotkeys([['mod+S', () => saveNow()]], [], true)

  // Échap annule le tracé d'un cadre ou le mode « connecter », sinon quitte le replay. Écouté en phase de capture : un Tooltip Mantine ouvert
  // (survol du bouton « Connecter ») consomme sinon l'événement avant qu'il n'atteigne useHotkeys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const diagram = useDiagramStore.getState()
      if (diagram.drawingFrame) diagram.cancelDrawingFrame()
      else if (diagram.connectingFrom) cancelConnecting()
      else if (useReplayStore.getState().active) useReplayStore.getState().stop()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [cancelConnecting])
}
