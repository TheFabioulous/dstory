import { useHotkeys } from '@mantine/hooks'
import { useEffect } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { FRAGMENT_MIME, readFragmentText } from '../persistence/fragment'
import { useStoryStore } from '../store/storyStore'
import { isReadOnly } from './readOnly'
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
    // Pendant le replay et l’aperçu d’une story partagée, le diagramme est en lecture seule.
    ['mod+Z', () => !isReadOnly() && undo()],
    ['mod+shift+Z', () => !isReadOnly() && redo()],
    ['mod+Y', () => !isReadOnly() && redo()],
    ['mod+D', () => !isReadOnly() && useDiagramStore.getState().duplicateSelection()],
    // preventDefault désactivé : hors replay, les flèches gardent leur rôle (déplacement au clavier).
    ['ArrowRight', () => replay.active && nextStep(replay.count), { preventDefault: false }],
    ['ArrowLeft', () => replay.active && prevStep(), { preventDefault: false }],
  ])

  // ⌘S fonctionne aussi pendant la saisie d'un libellé ; empêche la sauvegarde du navigateur.
  useHotkeys([['mod+S', () => saveNow()]], [], true)

  // Copier / couper / coller : événements du presse-papiers système (pas de demande d'autorisation),
  // ignorés pendant la saisie dans un champ et pendant le replay.
  useEffect(() => {
    const ignored = () => isReadOnly() || isTyping(document.activeElement)

    const onCopy = (event: ClipboardEvent, cut: boolean) => {
      if (ignored() || !event.clipboardData) return
      const fragment = useDiagramStore.getState().copySelection()
      if (!fragment) return
      const text = JSON.stringify(fragment)
      event.clipboardData.setData(FRAGMENT_MIME, text)
      event.clipboardData.setData('text/plain', text)
      event.preventDefault()
      if (cut) useDiagramStore.getState().deleteSelection()
    }
    const onPaste = (event: ClipboardEvent) => {
      if (ignored() || !event.clipboardData) return
      const text =
        event.clipboardData.getData(FRAGMENT_MIME) || event.clipboardData.getData('text/plain')
      const doc = text ? readFragmentText(text) : null
      if (!doc) return
      event.preventDefault()
      useDiagramStore.getState().pasteFragment(doc)
    }
    const copy = (event: ClipboardEvent) => onCopy(event, false)
    const cut = (event: ClipboardEvent) => onCopy(event, true)
    document.addEventListener('copy', copy)
    document.addEventListener('cut', cut)
    document.addEventListener('paste', onPaste)
    return () => {
      document.removeEventListener('copy', copy)
      document.removeEventListener('cut', cut)
      document.removeEventListener('paste', onPaste)
    }
  }, [])

  // Échap annule le tracé d'un cadre ou le mode « connecter », sinon quitte le replay. Écouté en phase de capture : un Tooltip Mantine ouvert
  // (survol du bouton « Connecter ») consomme sinon l'événement avant qu'il n'atteigne useHotkeys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const diagram = useDiagramStore.getState()
      if (diagram.pendingDrop) diagram.setPendingDrop(null)
      else if (diagram.drawingFrame) diagram.cancelDrawingFrame()
      else if (diagram.connectingFrom) cancelConnecting()
      else if (useReplayStore.getState().active) useReplayStore.getState().stop()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [cancelConnecting])
}

/** Saisie en cours dans un champ : les raccourcis d'édition du diagramme ne s'appliquent pas. */
function isTyping(element: Element | null) {
  if (!(element instanceof HTMLElement)) return false
  return element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName)
}
