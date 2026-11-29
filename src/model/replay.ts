import { groupMembers } from './geometry'
import {
  isActivity,
  isAnnotation,
  isAssociation,
  isGroup,
  type DiagramEdge,
  type DiagramNode,
} from './types'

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
export function replaySteps(allEdges: DiagramEdge[]): ReplaySteps {
  const edges = allEdges.filter(isActivity)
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

/**
 * Ce qui est visible (cumulé) et mis en avant (étape courante) à l'étape `step` :
 * - acteurs et objets : à la première étape où l'une de leurs activités apparaît ;
 * - groupes : quand tous leurs acteurs/objets et les activités entre eux sont apparus ;
 * - annotations : avec l'élément ou le groupe auquel elles sont reliées (sinon toujours) ;
 * - associations : quand leurs deux extrémités sont visibles.
 */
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
  const activities = edges.filter(isActivity)

  // Étape d'apparition de chaque acteur / objet.
  const elementStep = new Map<string, number>()
  for (const edge of activities) {
    const edgeStep = steps.stepOfEdge.get(edge.id)
    if (edgeStep === undefined) continue
    for (const id of [edge.source, edge.target]) {
      if (existing.has(id)) elementStep.set(id, Math.min(elementStep.get(id) ?? edgeStep, edgeStep))
    }
    if (edgeStep > step) continue
    view.visibleEdges.add(edge.id)
    if (edgeStep === step) {
      view.currentEdges.add(edge.id)
      view.currentNodes.add(edge.source)
      view.currentNodes.add(edge.target)
    }
  }
  for (const [id, first] of elementStep) if (first <= step) view.visibleNodes.add(id)

  // Groupes : dernier de leurs membres ou de leurs activités internes.
  for (const group of nodes.filter(isGroup)) {
    const members = [...groupMembers(group, nodes)].filter((id) => elementStep.has(id))
    const inside = new Set(members)
    const internal = activities
      .filter((edge) => inside.has(edge.source) && inside.has(edge.target))
      .map((edge) => steps.stepOfEdge.get(edge.id) ?? steps.count)
    const groupStep = members.length
      ? Math.max(...members.map((id) => elementStep.get(id)!), ...internal)
      : steps.count
    if (groupStep <= step) view.visibleNodes.add(group.id)
  }

  // Annotations : avec l'une de leurs cibles ; non reliées : toujours visibles.
  const associations = edges.filter(isAssociation)
  for (const annotation of nodes.filter(isAnnotation)) {
    const targets = associations.flatMap((edge) =>
      edge.source === annotation.id
        ? [edge.target]
        : edge.target === annotation.id
          ? [edge.source]
          : [],
    )
    if (targets.length === 0 || targets.some((id) => view.visibleNodes.has(id))) {
      view.visibleNodes.add(annotation.id)
    }
  }
  for (const edge of associations) {
    if (view.visibleNodes.has(edge.source) && view.visibleNodes.has(edge.target)) {
      view.visibleEdges.add(edge.id)
    }
  }
  return view
}
