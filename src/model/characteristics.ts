/**
 * Caractéristiques d'une story (facteurs de portée du Domain Storytelling) et phrases qui bornent
 * le récit. Toutes facultatives.
 */
export const GRANULARITIES = ['coarse', 'fine'] as const
export const POINTS_IN_TIME = ['asIs', 'toBe'] as const
export const PURITIES = ['pure', 'digitalized'] as const

export type Granularity = (typeof GRANULARITIES)[number]
export type PointInTime = (typeof POINTS_IN_TIME)[number]
export type Purity = (typeof PURITIES)[number]

export type Characteristics = {
  /** Grossière (vue d'ensemble, de bout en bout) ou fine (zoom sur une étape). */
  granularity?: Granularity
  /** As-is (aujourd'hui) ou to-be (demain). */
  time?: PointInTime
  /** Pure (le métier, sans les outils) ou digitalisée (avec les logiciels). */
  purity?: Purity
  /** Phrase de début du récit. */
  start?: string
  /** Phrase de fin du récit. */
  end?: string
}

/** Les trois facteurs, dans l'ordre d'affichage, avec leurs valeurs possibles. */
export const FACTORS = [
  { key: 'granularity', values: GRANULARITIES },
  { key: 'time', values: POINTS_IN_TIME },
  { key: 'purity', values: PURITIES },
] as const

export type Factor = (typeof FACTORS)[number]['key']

/** Sans valeur vide : un champ effacé est retiré (le document reste compact). */
export function cleanCharacteristics(characteristics: Characteristics): Characteristics {
  const clean: Characteristics = {}
  if (characteristics.granularity) clean.granularity = characteristics.granularity
  if (characteristics.time) clean.time = characteristics.time
  if (characteristics.purity) clean.purity = characteristics.purity
  const start = characteristics.start?.trim()
  const end = characteristics.end?.trim()
  if (start) clean.start = start
  if (end) clean.end = end
  return clean
}

export const hasCharacteristics = (characteristics: Characteristics | undefined) =>
  !!characteristics && Object.keys(cleanCharacteristics(characteristics)).length > 0

/** Facteurs renseignés, dans l'ordre d'affichage : `[['granularity', 'coarse'], …]`. */
export function factorValues(characteristics: Characteristics | undefined) {
  return FACTORS.flatMap(({ key }) => {
    const value = characteristics?.[key]
    return value ? [[key, value] as const] : []
  })
}

/**
 * Couleurs vives des pastilles, une par facteur (contour, fond teinté, texte contrasté ; teintes
 * claires en thème sombre). Partagées par l'application et l'encart de l'export image.
 */
export const FACTOR_BADGE_CLASSES: Record<Factor, string> = {
  granularity:
    'border border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:border-indigo-400 dark:text-indigo-200',
  time: 'border border-cyan-500 bg-cyan-500/15 text-cyan-800 dark:border-cyan-400 dark:text-cyan-200',
  purity:
    'border border-fuchsia-500 bg-fuchsia-500/15 text-fuchsia-700 dark:border-fuchsia-400 dark:text-fuchsia-200',
}
