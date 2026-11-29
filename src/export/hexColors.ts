/** Couleur résolue en sRGB 8 bits, alpha compris (0–255). */
export type Rgba = [number, number, number, number]

/** Résout une couleur CSS quelconque (oklch, oklab, rgb, nom…) ; `null` si illisible. */
export type ColorResolver = (css: string) => Rgba | null

/** Attributs de couleur d'un SVG et l'attribut d'opacité qui porte leur alpha. */
const COLOR_ATTRIBUTES: Record<string, string | null> = {
  fill: 'fill-opacity',
  stroke: 'stroke-opacity',
  'stop-color': 'stop-opacity',
  'flood-color': 'flood-opacity',
  'lighting-color': null,
  color: null,
}

/** Valeurs à laisser telles quelles (pas une couleur, ou déjà sans équivalent hexa). */
const KEEP = /^(none|transparent|currentcolor|inherit|initial|unset|url\(.*\))$/i

const hex = (value: number) => value.toString(16).padStart(2, '0')

/**
 * Résolution par le navigateur : la couleur est peinte sur un pixel de canvas puis relue
 * (gère oklch, oklab, color-mix… sans réimplémenter les espaces de couleur).
 */
export function canvasColorResolver(): ColorResolver {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const cache = new Map<string, Rgba | null>()
  return (css) => {
    if (!context) return null
    const cached = cache.get(css)
    if (cached !== undefined) return cached
    // Couleur invalide : `fillStyle` garde la valeur précédente. On part donc d'un témoin connu.
    context.fillStyle = '#010203'
    context.fillStyle = css
    let result: Rgba | null = null
    if (context.fillStyle !== '#010203' || /^#0*10203$/i.test(css.trim())) {
      context.clearRect(0, 0, 1, 1)
      context.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
      result = [r, g, b, a]
    }
    cache.set(css, result)
    return result
  }
}

/**
 * Réécrit les couleurs d'un SVG en hexadécimal `#rrggbb` (lisible par tous les logiciels, à la
 * différence d'oklch). Une couleur translucide passe son alpha dans l'attribut d'opacité
 * correspondant (`fill-opacity`…), multiplié par celui déjà présent ; à défaut, `#rrggbbaa`.
 */
export function hexifySvgColors(svg: Element, resolve: ColorResolver) {
  const elements = [svg, ...svg.querySelectorAll('*')]
  for (const element of elements) {
    for (const [attribute, opacityAttribute] of Object.entries(COLOR_ATTRIBUTES)) {
      const value = element.getAttribute(attribute)?.trim()
      if (!value || KEEP.test(value)) continue
      const rgba = resolve(value)
      if (!rgba) continue
      const [r, g, b, a] = rgba
      const base = `#${hex(r)}${hex(g)}${hex(b)}`
      if (a === 255) {
        element.setAttribute(attribute, base)
      } else if (opacityAttribute) {
        const existing = Number(element.getAttribute(opacityAttribute) ?? '1')
        const opacity = (Number.isFinite(existing) ? existing : 1) * (a / 255)
        element.setAttribute(attribute, base)
        element.setAttribute(opacityAttribute, String(Math.round(opacity * 1000) / 1000))
      } else {
        element.setAttribute(attribute, `${base}${hex(a)}`)
      }
    }
  }
}
