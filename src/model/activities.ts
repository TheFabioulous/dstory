import { ICONS } from './icons'
import type { DiagramEdge, DiagramNode } from './types'

const kindOf = (node: DiagramNode) => ICONS[node.data.icon].kind

/**
 * Règle de connexion : une activité relie toujours un acteur et un work object (dans un sens ou dans
 * l'autre). Deux acteurs ne se parlent qu'à travers un objet, et deux objets ne sont jamais reliés.
 */
export function canConnect(source: DiagramNode | undefined, target: DiagramNode | undefined) {
  if (!source || !target) return false
  return kindOf(source) !== kindOf(target)
}

export function nextNumber(edges: DiagramEdge[]) {
  return edges.reduce((max, edge) => Math.max(max, edge.data?.number ?? 0), 0) + 1
}

/** Une activité partant d'un acteur ouvre une nouvelle étape numérotée ; depuis un objet, elle la prolonge. */
export function numberFor(source: DiagramNode, edges: DiagramEdge[]) {
  return kindOf(source) === 'actor' ? nextNumber(edges) : null
}
