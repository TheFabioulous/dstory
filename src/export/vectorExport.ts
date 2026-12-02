import { elementToSVG } from 'dom-to-svg'
import { imageFrame, type ImageCaption, type ImageOptions } from './imageExport'
import type { Rect } from '../model/geometry'
import { canvasColorResolver, hexifySvgColors } from './hexColors'
import { renderInThemedFrame } from './themedFrame'

const PNG_PIXEL_RATIO = 2
const UNBOUNDED = 1e7

/**
 * SVG « vrai » (rect, text, path ; pas de foreignObject) du diagramme cadré sur `bounds`,
 * rendu dans le thème demandé sans toucher à la page.
 */
export async function renderVectorSvg(
  viewport: HTMLElement,
  bounds: Rect,
  options: ImageOptions,
  caption: ImageCaption | null = null,
): Promise<{ svg: string; width: number; height: number }> {
  const frame = imageFrame(bounds)
  const themed = await renderInThemedFrame(viewport, frame, options.theme, caption)
  const height = themed.height
  try {
    // Zone de capture illimitée : dom-to-svg ignore un <svg> dont la boîte ne croise pas la zone.
    // Or React Flow dessine chaque flèche dans un <svg> ancré à l'origine du diagramme : une story
    // éloignée de l'origine perdait toutes ses flèches. Le cadre de l'image est rétabli ensuite.
    const everything = new DOMRect(-UNBOUNDED / 2, -UNBOUNDED / 2, UNBOUNDED, UNBOUNDED)
    const svgDocument = elementToSVG(themed.root, { keepLinks: false, captureArea: everything })
    const svg = svgDocument.documentElement
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${height}`)
    removeOverflowMasks(svg)
    svg.setAttribute('width', String(frame.width))
    svg.setAttribute('height', String(height))
    if (!options.transparent) {
      const rect = svgDocument.createElementNS('http://www.w3.org/2000/svg', 'rect')
      rect.setAttribute('width', '100%')
      rect.setAttribute('height', '100%')
      rect.setAttribute('fill', themed.background)
      svg.insertBefore(rect, svg.firstChild)
    }
    // Couleurs en hexadécimal : oklch / oklab (Tailwind 4) ne sont pas lus par tous les logiciels.
    hexifySvgColors(svg, canvasColorResolver())
    return {
      svg: new XMLSerializer().serializeToString(svgDocument),
      width: frame.width,
      height,
    }
  } finally {
    themed.dispose()
  }
}

/**
 * dom-to-svg traduit chaque `overflow: hidden` en `<mask>` défini à l'intérieur du groupe qu'il
 * masque. Les navigateurs l'acceptent, mais d'autres lecteurs (Aperçu / Quick Look, logiciels de
 * dessin) masquent alors tout le groupe — flèches comprises. Rien n'a besoin d'être rogné dans un
 * diagramme : on retire ces masques.
 */
export function removeOverflowMasks(svg: Element) {
  svg.querySelectorAll('[mask]').forEach((element) => element.removeAttribute('mask'))
  svg.querySelectorAll('mask').forEach((mask) => mask.remove())
}

export const svgDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** PNG obtenu en dessinant le SVG dans un canvas (×2). */
export async function svgToPng(svg: string, width: number, height: number): Promise<string> {
  const image = new Image()
  image.src = svgDataUrl(svg)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * PNG_PIXEL_RATIO)
  canvas.height = Math.round(height * PNG_PIXEL_RATIO)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas indisponible')
  context.scale(PNG_PIXEL_RATIO, PNG_PIXEL_RATIO)
  context.drawImage(image, 0, 0, width, height)
  return canvas.toDataURL('image/png')
}

/** Image finale (data URL) au format demandé. */
export async function exportVector(
  viewport: HTMLElement,
  bounds: Rect,
  options: ImageOptions,
  caption: ImageCaption | null = null,
) {
  const { svg, width, height } = await renderVectorSvg(viewport, bounds, options, caption)
  return options.format === 'svg' ? svgDataUrl(svg) : svgToPng(svg, width, height)
}
