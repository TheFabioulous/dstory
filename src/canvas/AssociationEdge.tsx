import { BaseEdge, getStraightPath, useInternalNode, type EdgeProps } from '@xyflow/react'
import type { DiagramAssociation } from '../model/types'
import { boxOf, edgeParams } from './floating'

/** Liaison annotation ↔ élément ou groupe : trait droit pointillé, sans flèche ni libellé. */
export function AssociationEdge({ id, source, target }: EdgeProps<DiagramAssociation>) {
  const sourceBox = boxOf(useInternalNode(source))
  const targetBox = boxOf(useInternalNode(target))
  if (!sourceBox || !targetBox) return null
  const { sx, sy, tx, ty } = edgeParams(sourceBox, targetBox)
  const [path] = getStraightPath({ sourceX: sx, sourceY: sy, targetX: tx, targetY: ty })
  return <BaseEdge id={id} path={path} strokeDasharray="4 4" />
}
