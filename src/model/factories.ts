import { MarkerType, type XYPosition } from '@xyflow/react'
import type { ActivityData, DiagramEdge, DiagramNode, ElementData } from './types'

/** Construction des nœuds et edges React Flow, partagée par l'éditeur et le chargement de documents. */
export const createElementNode = (
  id: string,
  position: XYPosition,
  data: ElementData,
): DiagramNode => ({
  id,
  type: 'element',
  position,
  data,
})

export const createActivityEdge = (
  id: string,
  source: string,
  target: string,
  data: ActivityData,
): DiagramEdge => ({
  id,
  type: 'activity',
  source,
  target,
  markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
  data,
})
