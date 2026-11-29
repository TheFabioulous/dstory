import type { Edge, Node } from '@xyflow/react'

export type ElementKind = 'actor' | 'workObject'

export type IconKey =
  'person' | 'group' | 'system' | 'document' | 'mail' | 'conversation' | 'calendar' | 'database'

export type ElementData = {
  icon: IconKey
  label: string
}

export type DiagramNode = Node<ElementData, 'element'>

/**
 * Courbure manuelle d'une activité, relative aux deux éléments (repère centre source → centre cible) :
 * `along` = fraction de l'axe (0,05–0,95), `offset` = distance signée (px) le long de la normale.
 */
export type Bend = { along: number; offset: number }

export type ActivityData = {
  label: string
  /** Numéro de séquence ; `null` pour une activité qui part d'un objet (suite de la même phrase). */
  number: number | null
  /** Absent : tracé automatique. */
  bend?: Bend
}

export type DiagramEdge = Edge<ActivityData, 'activity'>
