import { FALLBACK_ICON, ICONS } from './icons'
import type { ElementKind, IconKey } from './types'

/** Icônes proposées dans la palette d'une story, dans l'ordre d'affichage (« icon set » d'egon). */
export type IconSet = { actors: IconKey[]; workObjects: IconKey[] }

export const ICON_SET_LIST: Record<ElementKind, keyof IconSet> = {
  actor: 'actors',
  workObject: 'workObjects',
}

export const DEFAULT_ICON_SET: IconSet = {
  actors: ['person', 'group', 'system'],
  workObjects: [
    'document',
    'mail',
    'conversation',
    'calendar',
    'database',
    'folder',
    'call',
    'info',
  ],
}

const FALLBACKS = new Set<IconKey>(Object.values(FALLBACK_ICON))

/** Toutes les icônes qu'on peut mettre dans un jeu (sans les icônes de repli des imports). */
export const SELECTABLE_ICONS: IconKey[] = (Object.keys(ICONS) as IconKey[]).filter(
  (key) => !FALLBACKS.has(key),
)

/** Une icône n'apparaît qu'une fois (acteur ou objet), sans icône de repli. */
export function normalizeIconSet(set: IconSet): IconSet {
  const seen = new Set<IconKey>(FALLBACKS)
  const keep = (list: IconKey[]) =>
    list.filter((key) => {
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  const actors = keep(set.actors)
  return { actors, workObjects: keep(set.workObjects) }
}

/** Ajoute au jeu les icônes utilisées par la story qui n'y figurent pas encore. */
export function withUsedIcons(set: IconSet, used: { kind: ElementKind; icon: IconKey }[]): IconSet {
  const next = { actors: [...set.actors], workObjects: [...set.workObjects] }
  const present = new Set([...next.actors, ...next.workObjects])
  for (const { kind, icon } of used) {
    if (present.has(icon) || FALLBACKS.has(icon)) continue
    next[ICON_SET_LIST[kind]].push(icon)
    present.add(icon)
  }
  return next
}

/** Place de l'icône dans le jeu : acteur, objet ou absente. */
export function iconPlace(set: IconSet, icon: IconKey): ElementKind | null {
  if (set.actors.includes(icon)) return 'actor'
  if (set.workObjects.includes(icon)) return 'workObject'
  return null
}

/** Range l'icône en acteur, en objet ou la retire ; une icône ajoutée va en fin de liste. */
export function placeIcon(set: IconSet, icon: IconKey, place: ElementKind | null): IconSet {
  if (iconPlace(set, icon) === place) return set
  const next = {
    actors: set.actors.filter((key) => key !== icon),
    workObjects: set.workObjects.filter((key) => key !== icon),
  }
  if (place) next[ICON_SET_LIST[place]].push(icon)
  return next
}

export const sameIconSet = (a: IconSet, b: IconSet) =>
  a.actors.join() === b.actors.join() && a.workObjects.join() === b.workObjects.join()

const normalizeText = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Recherche d'icône sur le libellé français, la clé ou le nom egon (sans accents ni casse). */
export function matchesIcon(icon: IconKey, query: string) {
  const needle = normalizeText(query.trim())
  if (!needle) return true
  const { label, egon } = ICONS[icon]
  return [label, icon, egon ?? ''].some((text) => normalizeText(text).includes(needle))
}
