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
  label: string
  /** Teinte de référence (Tailwind 600), pour retrouver la couleur la plus proche d'une couleur egon. */
  hex: string
  /** Icône d'un acteur ou d'un objet. */
  iconClass: string
  /** Contour et fond d'un cadre de groupe. */
  frameClass: string
  /** Pastille du sélecteur. */
  swatchClass: string
}

export const COLORS: Record<ColorKey, ColorDefinition> = {
  red: {
    label: 'Rouge',
    hex: '#dc2626',
    iconClass: 'text-red-600 dark:text-red-400',
    frameClass: 'border-red-500 bg-red-500/5 dark:border-red-400',
    swatchClass: 'bg-red-500',
  },
  orange: {
    label: 'Orange',
    hex: '#ea580c',
    iconClass: 'text-orange-600 dark:text-orange-400',
    frameClass: 'border-orange-500 bg-orange-500/5 dark:border-orange-400',
    swatchClass: 'bg-orange-500',
  },
  amber: {
    label: 'Jaune',
    hex: '#d97706',
    iconClass: 'text-amber-600 dark:text-amber-400',
    frameClass: 'border-amber-500 bg-amber-500/5 dark:border-amber-400',
    swatchClass: 'bg-amber-500',
  },
  green: {
    label: 'Vert',
    hex: '#16a34a',
    iconClass: 'text-green-600 dark:text-green-400',
    frameClass: 'border-green-500 bg-green-500/5 dark:border-green-400',
    swatchClass: 'bg-green-500',
  },
  teal: {
    label: 'Turquoise',
    hex: '#0d9488',
    iconClass: 'text-teal-600 dark:text-teal-400',
    frameClass: 'border-teal-500 bg-teal-500/5 dark:border-teal-400',
    swatchClass: 'bg-teal-500',
  },
  blue: {
    label: 'Bleu',
    hex: '#2563eb',
    iconClass: 'text-blue-600 dark:text-blue-400',
    frameClass: 'border-blue-500 bg-blue-500/5 dark:border-blue-400',
    swatchClass: 'bg-blue-500',
  },
  violet: {
    label: 'Violet',
    hex: '#7c3aed',
    iconClass: 'text-violet-600 dark:text-violet-400',
    frameClass: 'border-violet-500 bg-violet-500/5 dark:border-violet-400',
    swatchClass: 'bg-violet-500',
  },
  pink: {
    label: 'Rose',
    hex: '#db2777',
    iconClass: 'text-pink-600 dark:text-pink-400',
    frameClass: 'border-pink-500 bg-pink-500/5 dark:border-pink-400',
    swatchClass: 'bg-pink-500',
  },
  gray: {
    label: 'Gris',
    hex: '#4b5563',
    iconClass: 'text-gray-500 dark:text-gray-400',
    frameClass: 'border-gray-500 bg-gray-500/10 dark:border-gray-400',
    swatchClass: 'bg-gray-500',
  },
}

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
