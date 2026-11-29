import type { DiagramEdge, DiagramNode } from './types'

export type ReplaySteps = {
  /** Nombre d'étapes (numéros distincts) ; 0 si aucune activité n'est numérotée. */
  count: number
  /** Étape (1…count) de chaque activité. */
  stepOfEdge: Map<string, number>
}

/**
 * Découpe la story en étapes : une étape par numéro d'activité distinct (numéros partagés =
 * même étape). Une activité sans numéro (objet → acteur) prolonge la phrase de l'activité
 * numérotée la plus précoce qui arrive sur cet objet ; à défaut, elle va à la dernière étape.
 */
export function replaySteps(edges: DiagramEdge[]): ReplaySteps {
  const numbers = [
    ...new Set(edges.map((e) => e.data?.number).filter((n): n is number => n != null)),
  ].sort((a, b) => a - b)
  const stepOfNumber = new Map(numbers.map((n, i) => [n, i + 1]))
  const count = numbers.length
  const stepOfEdge = new Map<string, number>()

  for (const edge of edges) {
    const number = edge.data?.number
    if (number != null) stepOfEdge.set(edge.id, stepOfNumber.get(number)!)
  }
  for (const edge of edges) {
    if (edge.data?.number != null) continue
    const incoming = edges
      .filter((other) => other.target === edge.source && other.data?.number != null)
      .map((other) => stepOfEdge.get(other.id)!)
    stepOfEdge.set(edge.id, incoming.length ? Math.min(...incoming) : Math.max(count, 1))
  }
  return { count, stepOfEdge }
}

export type ReplayView = {
  visibleNodes: Set<string>
  visibleEdges: Set<string>
  currentNodes: Set<string>
  currentEdges: Set<string>
}

/** Ce qui est visible (cumulé) et mis en avant (étape courante) à l'étape `step`. */
export function replayView(
  step: number,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  steps: ReplaySteps,
): ReplayView {
  const view: ReplayView = {
    visibleNodes: new Set(),
    visibleEdges: new Set(),
    currentNodes: new Set(),
    currentEdges: new Set(),
  }
  const existing = new Set(nodes.map((node) => node.id))
  for (const edge of edges) {
    const edgeStep = steps.stepOfEdge.get(edge.id)
    if (edgeStep === undefined || edgeStep > step) continue
    view.visibleEdges.add(edge.id)
    for (const id of [edge.source, edge.target]) if (existing.has(id)) view.visibleNodes.add(id)
    if (edgeStep === step) {
      view.currentEdges.add(edge.id)
      view.currentNodes.add(edge.source)
      view.currentNodes.add(edge.target)
    }
  }
  return view
}
