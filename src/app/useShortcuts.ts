import { useHotkeys } from '@mantine/hooks'
import { useEffect } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'

/** Raccourcis globaux (ignorés pendant la saisie dans un champ). Suppr/Backspace sont gérés par React Flow. */
export function useShortcuts() {
  const undo = useDiagramStore((state) => state.undo)
  const redo = useDiagramStore((state) => state.redo)
  const cancelConnecting = useDiagramStore((state) => state.cancelConnecting)
  const saveNow = useStoryStore((state) => state.saveNow)

  useHotkeys([
    ['mod+Z', undo],
    ['mod+shift+Z', redo],
    ['mod+Y', redo],
  ])

  // ⌘S fonctionne aussi pendant la saisie d'un libellé ; empêche la sauvegarde du navigateur.
  useHotkeys([['mod+S', () => saveNow()]], [], true)

  // Échap annule le mode « connecter ». Écouté en phase de capture : un Tooltip Mantine ouvert
  // (survol du bouton « Connecter ») consomme sinon l'événement avant qu'il n'atteigne useHotkeys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && useDiagramStore.getState().connectingFrom) cancelConnecting()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [cancelConnecting])
}
