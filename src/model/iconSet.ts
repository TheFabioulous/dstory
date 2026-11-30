import { FALLBACK_ICON, ICONS, iconLabels } from './icons'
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

/**
 * Sans doublon dans une même liste ni icône de repli. Une icône peut figurer à la fois parmi
 * les acteurs et parmi les objets (comme chez egon, le type ne dépend pas de l'icône).
 */
export function normalizeIconSet(set: IconSet): IconSet {
  const keep = (list: IconKey[]) => [...new Set(list)].filter((key) => !FALLBACKS.has(key))
  return { actors: keep(set.actors), workObjects: keep(set.workObjects) }
}

/** Ajoute à chaque liste les icônes que la story utilise pour ce type et qui n'y sont pas. */
export function withUsedIcons(set: IconSet, used: { kind: ElementKind; icon: IconKey }[]): IconSet {
  const next = { actors: [...set.actors], workObjects: [...set.workObjects] }
  for (const { kind, icon } of used) {
    const list = next[ICON_SET_LIST[kind]]
    if (!list.includes(icon) && !FALLBACKS.has(icon)) list.push(icon)
  }
  return next
}

/** L'icône est-elle proposée pour ce type dans la palette ? */
export const hasIcon = (set: IconSet, kind: ElementKind, icon: IconKey) =>
  set[ICON_SET_LIST[kind]].includes(icon)

/** Ajoute (en fin de liste) ou retire une icône pour un type, sans toucher à l'autre. */
export function toggleIcon(
  set: IconSet,
  kind: ElementKind,
  icon: IconKey,
  enabled: boolean,
): IconSet {
  if (hasIcon(set, kind, icon) === enabled) return set
  const list = set[ICON_SET_LIST[kind]]
  return {
    ...set,
    [ICON_SET_LIST[kind]]: enabled ? [...list, icon] : list.filter((key) => key !== icon),
  }
}

export const sameIconSet = (a: IconSet, b: IconSet) =>
  a.actors.join() === b.actors.join() && a.workObjects.join() === b.workObjects.join()

const normalizeText = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Recherche d'icône sur le libellé français, la clé ou le nom egon (sans accents ni casse). */
export function matchesIcon(icon: IconKey, query: string) {
  const needle = normalizeText(query.trim())
  if (!needle) return true
  // Libellés dans toutes les langues, clé et nom egon : on trouve « livre » comme « book ».
  return [...iconLabels(icon), icon, ICONS[icon].egon ?? ''].some((text) =>
    normalizeText(text).includes(needle),
  )
}
