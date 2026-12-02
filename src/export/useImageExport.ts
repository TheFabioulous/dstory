import i18n from '../i18n'
import { useReactFlow } from '@xyflow/react'
import { useState } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'
import { contentBounds, downloadDataUrl, imageFileName, type ImageOptions } from './imageExport'

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * Export de toute la story en image. Le rendu se fait sur une copie du diagramme, dans une iframe
 * cachée qui a le thème demandé : la page affichée ne change pas.
 * Renvoie un message d'erreur, ou `null` si tout s'est bien passé.
 */
export function useImageExport() {
  const { screenToFlowPosition } = useReactFlow()
  const [busy, setBusy] = useState(false)

  const exportImage = async (options: ImageOptions): Promise<string | null> => {
    const viewport = document.querySelector<HTMLElement>('.react-flow__viewport')
    if (!viewport) return i18n.t('imageExport.noDiagram')
    setBusy(true)
    try {
      // Pas d'anneau de sélection dans l'image.
      useDiagramStore.getState().clearSelection()
      await nextFrame()
      const bounds = contentBounds(viewport, useDiagramStore.getState().nodes, screenToFlowPosition)
      // Chargé à la demande : dom-to-svg (et postcss) n'alourdissent pas le démarrage.
      const { exportVector } = await import('./vectorExport')
      const dataUrl = await exportVector(viewport, bounds, options)
      const { shared, meta } = useStoryStore.getState()
      const title = shared?.document.title ?? meta?.title ?? 'story'
      downloadDataUrl(dataUrl, imageFileName(title, options.format))
      return null
    } catch (error) {
      return error instanceof Error
        ? i18n.t('imageExport.renderFailedWith', { message: error.message })
        : i18n.t('imageExport.renderFailed')
    } finally {
      setBusy(false)
    }
  }

  return { exportImage, busy }
}
