import { groupMembers } from '../model/geometry'
import { isActivity, isGroup, type DiagramEdge, type DiagramNode } from '../model/types'
import {
  DOCUMENT_FORMAT,
  DOCUMENT_VERSION,
  fromDocument,
  parseDocument,
  toDocument,
  type DstoryDocument,
} from './document'

/** Morceau de diagramme copié : les listes d'un document, sans titre ni dates. */
export const FRAGMENT_FORMAT = 'dstory-fragment'
export const FRAGMENT_MIME = 'application/x-dstory-fragment'

export type Fragment = Omit<
  DstoryDocument,
  'format' | 'id' | 'title' | 'createdAt' | 'updatedAt'
> & {
  format: typeof FRAGMENT_FORMAT
}

const FRAGMENT_META = {
  id: 'fragment',
  title: '',
  createdAt: '1970-01-01T00:00:00.000Z',
  updatedAt: '1970-01-01T00:00:00.000Z',
}

/**
 * Fragment des nœuds sélectionnés : les cadres emmènent leurs membres, et seuls les liens
 * dont les deux extrémités sont copiées sont gardés. `null` si rien n'est sélectionné.
 */
export function toFragment(nodes: DiagramNode[], edges: DiagramEdge[]): Fragment | null {
  const ids = new Set(nodes.filter((node) => node.selected).map((node) => node.id))
  for (const group of nodes.filter((node) => isGroup(node) && ids.has(node.id))) {
    for (const member of groupMembers(group, nodes)) ids.add(member)
  }
  if (ids.size === 0) return null
  const picked = nodes.filter((node) => ids.has(node.id))
  const links = edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target))
  const doc = toDocument(FRAGMENT_META, picked, links)
  const { format: _format, id: _id, title: _title, createdAt: _c, updatedAt: _u, ...lists } = doc
  return { ...lists, format: FRAGMENT_FORMAT, version: DOCUMENT_VERSION }
}

/** Valide un fragment (même schéma et mêmes réparations qu'une story) ; `null` s'il est illisible. */
export function parseFragment(raw: unknown): DstoryDocument | null {
  if (typeof raw !== 'object' || raw === null) return null
  if ((raw as { format?: unknown }).format !== FRAGMENT_FORMAT) return null
  const result = parseDocument({ ...raw, ...FRAGMENT_META, format: DOCUMENT_FORMAT })
  return result.ok ? result.document : null
}

export const readFragmentText = (text: string): DstoryDocument | null => {
  try {
    return parseFragment(JSON.parse(text))
  } catch {
    return null
  }
}

/**
 * Nœuds et liens à coller : nouveaux ids (liens suivis), position décalée de `offset`,
 * sélectionnés ; les numéros d'activité reprennent après `firstNumber - 1` en gardant
 * leur ordre et leurs égalités (`null` reste `null`).
 */
export function instantiateFragment(
  doc: DstoryDocument,
  offset: { x: number; y: number },
  firstNumber: number,
  newId: () => string = () => crypto.randomUUID(),
): { nodes: DiagramNode[]; edges: DiagramEdge[] } {
  const { nodes, edges } = fromDocument(doc)
  const ids = new Map<string, string>()
  const idOf = (old: string) => {
    let id = ids.get(old)
    if (!id) {
      id = newId()
      ids.set(old, id)
    }
    return id
  }
  const numbers = edges.flatMap((edge) =>
    isActivity(edge) && edge.data?.number != null ? [edge.data.number] : [],
  )
  const shift = numbers.length ? firstNumber - Math.min(...numbers) : 0

  return {
    nodes: nodes.map((node) => ({
      ...node,
      id: idOf(node.id),
      position: { x: node.position.x + offset.x, y: node.position.y + offset.y },
      selected: true,
    })),
    edges: edges.map((edge) => {
      const moved = {
        ...edge,
        id: idOf(edge.id),
        source: idOf(edge.source),
        target: idOf(edge.target),
      }
      if (!isActivity(edge) || edge.data?.number == null) return moved as DiagramEdge
      return { ...moved, data: { ...edge.data, number: edge.data.number + shift } } as DiagramEdge
    }),
  }
}
