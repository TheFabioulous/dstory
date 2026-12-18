import { BaseEdge, getStraightPath, useInternalNode, type EdgeProps } from '@xyflow/react'
import { COLORS } from '../model/colors'
import { isAnnotation, type DiagramAssociation } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { boxOf, edgeParams } from './floating'

/**
 * Liaison annotation ↔ élément ou groupe : trait droit pointillé, sans flèche ni libellé, de la
 * couleur de son annotation.
 */
export function AssociationEdge({ id, source, target }: EdgeProps<DiagramAssociation>) {
  const sourceBox = boxOf(useInternalNode(source))
  const targetBox = boxOf(useInternalNode(target))
  const color = useDiagramStore((state) => {
    const note = state.nodes.find(
      (node) => (node.id === source || node.id === target) && isAnnotation(node),
    )
    return note && isAnnotation(note) ? note.data.color : undefined
  })
  if (!sourceBox || !targetBox) return null
  const { sx, sy, tx, ty } = edgeParams(sourceBox, targetBox)
  const [path] = getStraightPath({ sourceX: sx, sourceY: sy, targetX: tx, targetY: ty })
  return (
    <BaseEdge
      id={id}
      path={path}
      strokeDasharray="4 4"
      className={color ? COLORS[color].strokeClass : undefined}
    />
  )
}
