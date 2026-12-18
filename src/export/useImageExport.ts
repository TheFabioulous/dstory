import i18n from '../i18n'
import { useReactFlow } from '@xyflow/react'
import { useState } from 'react'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'
import { factorValues, hasCharacteristics, type Characteristics } from '../model/characteristics'
import {
  contentBounds,
  downloadDataUrl,
  imageFileName,
  type ImageCaption,
  type ImageOptions,
} from './imageExport'

/** Encart de l'image : titre, caractéristiques et phrases, traduits dans la langue courante. */
function imageCaption(title: string, characteristics: Characteristics): ImageCaption {
  const line = (key: 'start' | 'end', text: string | undefined) =>
    text?.trim()
      ? [
          {
            label: i18n.t('imageExport.captionLabel', {
              label: i18n.t(`characteristics.${key}`),
            }),
            text: text.trim(),
          },
        ]
      : []
  return {
    title,
    badges: factorValues(characteristics).map(([factor, value]) => ({
      factor,
      label: i18n.t(`characteristics.${value}`),
    })),
    lines: [...line('start', characteristics.start), ...line('end', characteristics.end)],
  }
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * Export de toute la story en image. Le rendu se fait sur une copie du diagramme, dans une iframe
 * cachée qui a le thème demandé : la page affichée ne change pas.
 * Renvoie un message d'erreur, ou `null` si tout s'est bien passé.
 */
export function useImageExport() {
  const { screenToFlowPosition } = useReactFlow()
  const [busy, setBusy] = useState(false)

  /** Image de toute la story (URL `data:`), sinon un message d'erreur. */
  const renderImage = async (
    options: ImageOptions,
  ): Promise<{ ok: true; dataUrl: string; title: string } | { ok: false; error: string }> => {
    const viewport = document.querySelector<HTMLElement>('.react-flow__viewport')
    if (!viewport) return { ok: false, error: i18n.t('imageExport.noDiagram') }
    setBusy(true)
    try {
      // Pas d'anneau de sélection dans l'image.
      useDiagramStore.getState().clearSelection()
      await nextFrame()
      const bounds = contentBounds(viewport, useDiagramStore.getState().nodes, screenToFlowPosition)
      // Chargé à la demande : dom-to-svg (et postcss) n'alourdissent pas le démarrage.
      const { exportVector } = await import('./vectorExport')
      const { shared, meta } = useStoryStore.getState()
      const title = shared?.document.title ?? meta?.title ?? 'story'
      const characteristics = shared ? shared.document.characteristics : meta?.characteristics
      const caption =
        options.caption && hasCharacteristics(characteristics)
          ? imageCaption(title, characteristics!)
          : null
      const dataUrl = await exportVector(viewport, bounds, options, caption)
      return { ok: true, dataUrl, title }
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? i18n.t('imageExport.renderFailedWith', { message: error.message })
            : i18n.t('imageExport.renderFailed'),
      }
    } finally {
      setBusy(false)
    }
  }

  /** Télécharge l'image ; renvoie un message d'erreur, ou `null` si tout s'est bien passé. */
  const exportImage = async (options: ImageOptions): Promise<string | null> => {
    const result = await renderImage(options)
    if (!result.ok) return result.error
    downloadDataUrl(result.dataUrl, imageFileName(result.title, options.format))
    return null
  }

  return { exportImage, renderImage, busy }
}
