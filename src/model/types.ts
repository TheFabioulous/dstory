import type { Edge, Node } from '@xyflow/react'
import type { ColorKey } from './colors'
import type { IconKey } from './icons'

export type { IconKey }

export type ElementKind = 'actor' | 'workObject'

export type ElementData = {
  /** Acteur ou objet : indépendant de l'icône (chez egon, toute icône peut servir aux deux). */
  kind: ElementKind
  icon: IconKey
  label: string
  /** Couleur de l'icône ; absente : couleur par défaut. */
  color?: ColorKey
}

export type GroupData = { label: string; color?: ColorKey }
export type AnnotationData = { text: string; color?: ColorKey }

/** Acteur ou work object. */
export type DiagramElement = Node<ElementData, 'element'>
/** Cadre nommé autour de plusieurs éléments (origine au coin haut-gauche). */
// Type React Flow « frame » (et non « group », qui a un style par défaut dans React Flow).
export type DiagramGroup = Node<GroupData, 'frame'>
/** Note de texte libre, reliable à un élément ou un groupe. */
export type DiagramAnnotation = Node<AnnotationData, 'annotation'>
export type DiagramNode = DiagramElement | DiagramGroup | DiagramAnnotation

export const isElement = (node: DiagramNode | undefined): node is DiagramElement =>
  node?.type === 'element'
export const isGroup = (node: DiagramNode | undefined): node is DiagramGroup =>
  node?.type === 'frame'
export const isAnnotation = (node: DiagramNode | undefined): node is DiagramAnnotation =>
  node?.type === 'annotation'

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
  /** Couleur du trait, de la pointe et de la pastille ; absente : couleur par défaut. */
  color?: ColorKey
}

export type DiagramActivity = Edge<ActivityData, 'activity'>
/** Liaison pointillée annotation ↔ élément ou groupe (ni flèche, ni numéro). */
export type DiagramAssociation = Edge<Record<string, never>, 'association'>
export type DiagramEdge = DiagramActivity | DiagramAssociation

export const isActivity = (edge: DiagramEdge | undefined): edge is DiagramActivity =>
  edge?.type === 'activity'
export const isAssociation = (edge: DiagramEdge | undefined): edge is DiagramAssociation =>
  edge?.type === 'association'
