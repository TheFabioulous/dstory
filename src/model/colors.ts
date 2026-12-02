import i18n from '../i18n'

/**
 * Palette fixe des couleurs d'éléments et de cadres : des teintes nommées, chacune déclinée pour
 * le thème clair et le thème sombre (lisibles aussi dans l'export image).
 * Les classes Tailwind sont écrites en entier pour que Tailwind les génère.
 */
export const COLOR_KEYS = [
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
  'gray',
] as const

export type ColorKey = (typeof COLOR_KEYS)[number]

export type ColorDefinition = {
  /** Teinte de référence (Tailwind 600), pour retrouver la couleur la plus proche d'une couleur egon. */
  hex: string
  /** Icône d'un acteur ou d'un objet. */
  iconClass: string
  /** Contour et fond d'un cadre de groupe. */
  frameClass: string
  /** Pastille du sélecteur. */
  swatchClass: string
  /** Trait d'une activité. */
  strokeClass: string
  /** Pointe de flèche d'une activité (contour et remplissage). */
  arrowClass: string
  /** Pastille du numéro d'une activité. */
  badgeClass: string
}

export const COLORS: Record<ColorKey, ColorDefinition> = {
  red: {
    hex: '#dc2626',
    iconClass: 'text-red-600 dark:text-red-400',
    frameClass: 'border-red-500 bg-red-500/5 dark:border-red-400',
    swatchClass: 'bg-red-500',
    strokeClass: 'stroke-red-600 dark:stroke-red-400',
    arrowClass: 'fill-red-600 stroke-red-600 dark:fill-red-400 dark:stroke-red-400',
    badgeClass: 'bg-red-600 text-white dark:bg-red-400 dark:text-gray-900',
  },
  orange: {
    hex: '#ea580c',
    iconClass: 'text-orange-600 dark:text-orange-400',
    frameClass: 'border-orange-500 bg-orange-500/5 dark:border-orange-400',
    swatchClass: 'bg-orange-500',
    strokeClass: 'stroke-orange-600 dark:stroke-orange-400',
    arrowClass: 'fill-orange-600 stroke-orange-600 dark:fill-orange-400 dark:stroke-orange-400',
    badgeClass: 'bg-orange-600 text-white dark:bg-orange-400 dark:text-gray-900',
  },
  amber: {
    hex: '#d97706',
    iconClass: 'text-amber-600 dark:text-amber-400',
    frameClass: 'border-amber-500 bg-amber-500/5 dark:border-amber-400',
    swatchClass: 'bg-amber-500',
    strokeClass: 'stroke-amber-600 dark:stroke-amber-400',
    arrowClass: 'fill-amber-600 stroke-amber-600 dark:fill-amber-400 dark:stroke-amber-400',
    badgeClass: 'bg-amber-600 text-white dark:bg-amber-400 dark:text-gray-900',
  },
  green: {
    hex: '#16a34a',
    iconClass: 'text-green-600 dark:text-green-400',
    frameClass: 'border-green-500 bg-green-500/5 dark:border-green-400',
    swatchClass: 'bg-green-500',
    strokeClass: 'stroke-green-600 dark:stroke-green-400',
    arrowClass: 'fill-green-600 stroke-green-600 dark:fill-green-400 dark:stroke-green-400',
    badgeClass: 'bg-green-600 text-white dark:bg-green-400 dark:text-gray-900',
  },
  teal: {
    hex: '#0d9488',
    iconClass: 'text-teal-600 dark:text-teal-400',
    frameClass: 'border-teal-500 bg-teal-500/5 dark:border-teal-400',
    swatchClass: 'bg-teal-500',
    strokeClass: 'stroke-teal-600 dark:stroke-teal-400',
    arrowClass: 'fill-teal-600 stroke-teal-600 dark:fill-teal-400 dark:stroke-teal-400',
    badgeClass: 'bg-teal-600 text-white dark:bg-teal-400 dark:text-gray-900',
  },
  blue: {
    hex: '#2563eb',
    iconClass: 'text-blue-600 dark:text-blue-400',
    frameClass: 'border-blue-500 bg-blue-500/5 dark:border-blue-400',
    swatchClass: 'bg-blue-500',
    strokeClass: 'stroke-blue-600 dark:stroke-blue-400',
    arrowClass: 'fill-blue-600 stroke-blue-600 dark:fill-blue-400 dark:stroke-blue-400',
    badgeClass: 'bg-blue-600 text-white dark:bg-blue-400 dark:text-gray-900',
  },
  violet: {
    hex: '#7c3aed',
    iconClass: 'text-violet-600 dark:text-violet-400',
    frameClass: 'border-violet-500 bg-violet-500/5 dark:border-violet-400',
    swatchClass: 'bg-violet-500',
    strokeClass: 'stroke-violet-600 dark:stroke-violet-400',
    arrowClass: 'fill-violet-600 stroke-violet-600 dark:fill-violet-400 dark:stroke-violet-400',
    badgeClass: 'bg-violet-600 text-white dark:bg-violet-400 dark:text-gray-900',
  },
  pink: {
    hex: '#db2777',
    iconClass: 'text-pink-600 dark:text-pink-400',
    frameClass: 'border-pink-500 bg-pink-500/5 dark:border-pink-400',
    swatchClass: 'bg-pink-500',
    strokeClass: 'stroke-pink-600 dark:stroke-pink-400',
    arrowClass: 'fill-pink-600 stroke-pink-600 dark:fill-pink-400 dark:stroke-pink-400',
    badgeClass: 'bg-pink-600 text-white dark:bg-pink-400 dark:text-gray-900',
  },
  gray: {
    hex: '#4b5563',
    iconClass: 'text-gray-500 dark:text-gray-400',
    frameClass: 'border-gray-500 bg-gray-500/10 dark:border-gray-400',
    swatchClass: 'bg-gray-500',
    strokeClass: 'stroke-gray-500 dark:stroke-gray-400',
    arrowClass: 'fill-gray-500 stroke-gray-500 dark:fill-gray-400 dark:stroke-gray-400',
    badgeClass: 'bg-gray-500 text-white dark:bg-gray-400 dark:text-gray-900',
  },
}

/** Nom d'une couleur dans la langue courante. */
export const colorLabel = (key: ColorKey) => i18n.t(`colors.${key}`)

export const isColorKey = (value: unknown): value is ColorKey =>
  typeof value === 'string' && (COLOR_KEYS as readonly string[]).includes(value)

const NAMED: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  orange: '#ffa500',
  yellow: '#ffff00',
  purple: '#800080',
  pink: '#ffc0cb',
  gray: '#808080',
  grey: '#808080',
}

/** `#rgb`, `#rrggbb` ou `#rrggbbaa` (ou un nom de couleur courant) → composantes RGB. */
function parseColor(value: string): [number, number, number] | null {
  const raw = (NAMED[value.trim().toLowerCase()] ?? value.trim()).toLowerCase()
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(raw)
  if (short) return short.slice(1).map((c) => parseInt(c + c, 16)) as [number, number, number]
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/.exec(raw)
  return long ? (long.slice(1).map((c) => parseInt(c, 16)) as [number, number, number]) : null
}

/**
 * Couleur de la palette la plus proche d'une couleur quelconque (ex. `pickedColor` d'egon).
 * Noir, blanc, presque noir / presque blanc, vide ou illisible : `null` (couleur par défaut).
 */
export function nearestColor(value: string | null | undefined): ColorKey | null {
  if (!value) return null
  const rgb = parseColor(value)
  if (!rgb) return null
  const [r, g, b] = rgb
  const lightness = (Math.max(r, g, b) + Math.min(r, g, b)) / 2
  if (lightness < 40 || lightness > 235) return null
  let best: ColorKey | null = null
  let bestDistance = Infinity
  for (const key of COLOR_KEYS) {
    const ref = parseColor(COLORS[key].hex)!
    const distance = (r - ref[0]) ** 2 + (g - ref[1]) ** 2 + (b - ref[2]) ** 2
    if (distance < bestDistance) {
      best = key
      bestDistance = distance
    }
  }
  return best
}
