import { ICONS } from './icons'
import {
  isActivity,
  isAnnotation,
  isElement,
  isGroup,
  type DiagramEdge,
  type DiagramElement,
  type DiagramNode,
} from './types'

export const kindOf = (node: DiagramElement) => ICONS[node.data.icon].kind

export type LinkKind = 'activity' | 'association'

/**
 * Règles de liaison :
 * - activité : toujours entre un acteur et un work object (dans un sens ou dans l'autre) ;
 * - association : entre une annotation et un élément ou un groupe ;
 * - tout le reste est refusé (acteur ↔ acteur, objet ↔ objet, boucle, groupe ↔ élément…).
 */
export function linkKind(
  source: DiagramNode | undefined,
  target: DiagramNode | undefined,
): LinkKind | null {
  if (!source || !target || source.id === target.id) return null
  if (isElement(source) && isElement(target)) {
    return kindOf(source) !== kindOf(target) ? 'activity' : null
  }
  const annotationWith = (a: DiagramNode, b: DiagramNode) =>
    isAnnotation(a) && (isElement(b) || isGroup(b))
  return annotationWith(source, target) || annotationWith(target, source) ? 'association' : null
}

export const canConnect = (source: DiagramNode | undefined, target: DiagramNode | undefined) =>
  linkKind(source, target) !== null

export function nextNumber(edges: DiagramEdge[]) {
  return (
    edges.filter(isActivity).reduce((max, edge) => Math.max(max, edge.data?.number ?? 0), 0) + 1
  )
}

/** Une activité partant d'un acteur ouvre une nouvelle étape numérotée ; depuis un objet, elle la prolonge. */
export function numberFor(source: DiagramElement, edges: DiagramEdge[]) {
  return kindOf(source) === 'actor' ? nextNumber(edges) : null
}
