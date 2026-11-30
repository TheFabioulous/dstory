import type { fr } from './fr'

/** Même arbre de clés que le français, chaque valeur étant une chaîne. */
type Strings<T> = { [K in keyof T]: T[K] extends string ? string : Strings<T[K]> }

export type Translation = Strings<typeof fr>
