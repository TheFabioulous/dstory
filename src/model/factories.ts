import { MarkerType, type XYPosition } from '@xyflow/react'
import type { ColorKey } from './colors'
import type { Rect } from './geometry'
import type {
  ActivityData,
  DiagramActivity,
  DiagramAnnotation,
  DiagramAssociation,
  DiagramElement,
  DiagramGroup,
  ElementData,
} from './types'

/** Construction des nœuds et edges React Flow, partagée par l'éditeur et le chargement de documents. */
export const createElementNode = (
  id: string,
  position: XYPosition,
  data: ElementData,
): DiagramElement => ({
  id,
  type: 'element',
  position,
  data,
})

export const GROUP_DEFAULT_SIZE = { width: 320, height: 200 }
export const GROUP_MIN_SIZE = { width: 120, height: 80 }

export type { Rect } from './geometry'

/** Groupe : repéré par son coin haut-gauche, derrière tout le reste (edges compris). */
export const createGroupNode = (
  id: string,
  rect: Rect,
  label: string,
  color?: ColorKey,
): DiagramGroup => ({
  id,
  type: 'frame',
  position: { x: rect.x, y: rect.y },
  origin: [0, 0],
  width: rect.width,
  height: rect.height,
  zIndex: -1,
  data: color ? { label, color } : { label },
})

/** Annotation : repérée par son coin haut-gauche (largeur fixe, cf. AnnotationNode). */
export const createAnnotationNode = (
  id: string,
  position: XYPosition,
  text: string,
  color?: ColorKey,
): DiagramAnnotation => ({
  id,
  type: 'annotation',
  position,
  origin: [0, 0],
  data: color ? { text, color } : { text },
})

export const createActivityEdge = (
  id: string,
  source: string,
  target: string,
  data: ActivityData,
): DiagramActivity => ({
  id,
  type: 'activity',
  source,
  target,
  markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
  data,
})

export const createAssociationEdge = (
  id: string,
  source: string,
  target: string,
): DiagramAssociation => ({
  id,
  type: 'association',
  source,
  target,
  data: {},
})
