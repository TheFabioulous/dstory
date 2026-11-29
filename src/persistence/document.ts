import { z } from 'zod'
import { fr } from 'zod/locales'
import { canConnect } from '../model/activities'
import { createActivityEdge, createElementNode } from '../model/factories'
import { ICONS, iconsOfKind } from '../model/icons'
import type { DiagramEdge, DiagramNode, ElementKind, IconKey } from '../model/types'

// Messages de validation en français (affichés à l'utilisateur pour un document illisible).
z.config(fr())

export const DOCUMENT_FORMAT = 'dstory'
export const DOCUMENT_VERSION = 1

const iconKeys = Object.keys(ICONS) as [IconKey, ...IconKey[]]

const elementSchema = z.object({
  id: z.string().min(1),
  icon: z.enum(iconKeys),
  label: z.string(),
  x: z.number(),
  y: z.number(),
})

const activitySchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  number: z.number().int().min(1).nullable(),
  label: z.string(),
  bend: z.object({ along: z.number().min(0).max(1), offset: z.number() }).optional(),
})

export const documentSchema = z
  .object({
    format: z.literal(DOCUMENT_FORMAT),
    version: z.literal(DOCUMENT_VERSION),
    id: z.string().min(1),
    title: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    actors: z.array(elementSchema),
    workObjects: z.array(elementSchema),
    activities: z.array(activitySchema),
  })
  .superRefine((doc, ctx) => {
    const checkKind = (list: 'actors' | 'workObjects', kind: ElementKind) =>
      doc[list].forEach((element, i) => {
        if (ICONS[element.icon].kind !== kind) {
          ctx.addIssue({
            code: 'custom',
            path: [list, i, 'icon'],
            message: `l'icône « ${element.icon} » n'est pas un ${kind === 'actor' ? 'acteur' : 'objet'}`,
          })
        }
      })
    checkKind('actors', 'actor')
    checkKind('workObjects', 'workObject')

    const ids = new Set<string>()
    const all = [...doc.actors, ...doc.workObjects, ...doc.activities]
    all.forEach((item) => {
      if (ids.has(item.id)) {
        ctx.addIssue({ code: 'custom', path: ['id'], message: `id en double « ${item.id} »` })
      }
      ids.add(item.id)
    })

    const nodes = new Map(
      [...doc.actors, ...doc.workObjects].map((e) => [e.id, toNode(e)] as const),
    )
    doc.activities.forEach((activity, i) => {
      const source = nodes.get(activity.from)
      const target = nodes.get(activity.to)
      if (!source || !target) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', i],
          message: 'activité reliée à un élément inexistant',
        })
      } else if (!canConnect(source, target)) {
        ctx.addIssue({
          code: 'custom',
          path: ['activities', i],
          message: 'une activité doit relier un acteur et un objet',
        })
      }
    })
  })

export type DstoryDocument = z.infer<typeof documentSchema>
export type DocumentMeta = Pick<DstoryDocument, 'id' | 'title' | 'createdAt' | 'updatedAt'>
type ElementEntry = z.infer<typeof elementSchema>

/** `repairs` : corrections appliquées automatiquement au chargement (messages pour l'utilisateur). */
export type ParseResult =
  { ok: true; document: DstoryDocument; repairs: string[] } | { ok: false; error: string }

/**
 * Migrations des anciennes versions : `migrations[n]` transforme un document v`n` en v`n + 1`.
 * Vide en v1.
 */
const migrations: Record<number, (raw: Record<string, unknown>) => Record<string, unknown>> = {}

const idsOf = (list: unknown) =>
  new Set(
    (Array.isArray(list) ? list : [])
      .map((item) => (item as { id?: unknown })?.id)
      .filter((id): id is string => typeof id === 'string'),
  )

/**
 * Réparation des stories créées avant la règle « un acteur ne parle à un autre acteur qu'à travers
 * un objet » : les activités acteur → acteur sont retirées (les autres erreurs restent bloquantes).
 */
function removeActorToActor(doc: Record<string, unknown>) {
  if (!Array.isArray(doc.activities)) return { doc, repairs: [] }
  const actors = idsOf(doc.actors)
  const activities = doc.activities.filter((activity) => {
    const { from, to } = (activity ?? {}) as { from?: unknown; to?: unknown }
    return !(actors.has(from as string) && actors.has(to as string))
  })
  const removed = doc.activities.length - activities.length
  if (removed === 0) return { doc, repairs: [] }
  return {
    doc: { ...doc, activities },
    repairs: [
      removed === 1
        ? '1 liaison acteur → acteur retirée (une activité doit passer par un objet).'
        : `${removed} liaisons acteur → acteur retirées (une activité doit passer par un objet).`,
    ],
  }
}

export function parseDocument(raw: unknown): ParseResult {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    (raw as { format?: unknown }).format !== DOCUMENT_FORMAT
  ) {
    return { ok: false, error: 'Ce n’est pas un document dstory.' }
  }
  let doc = raw as Record<string, unknown>
  const version = doc.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version > DOCUMENT_VERSION) {
    return { ok: false, error: `Version de document non supportée (${String(version)}).` }
  }
  for (let v = version; v < DOCUMENT_VERSION; v++) {
    const migrate = migrations[v]
    if (!migrate) return { ok: false, error: `Version de document non supportée (${v}).` }
    doc = migrate(doc)
  }
  const { doc: repaired, repairs } = removeActorToActor(doc)
  const result = documentSchema.safeParse(repaired)
  if (result.success) return { ok: true, document: result.data, repairs }
  const issue = result.error.issues[0]
  const where = issue.path.length ? ` (${issue.path.join('.')})` : ''
  return { ok: false, error: `Document invalide${where} : ${issue.message}` }
}

const toNode = (element: ElementEntry): DiagramNode =>
  createElementNode(
    element.id,
    { x: element.x, y: element.y },
    {
      icon: element.icon,
      label: element.label,
    },
  )

const toElement = (node: DiagramNode): ElementEntry => ({
  id: node.id,
  icon: node.data.icon,
  label: node.data.label,
  x: node.position.x,
  y: node.position.y,
})

const isKind = (kind: ElementKind) => {
  const keys = new Set(iconsOfKind(kind).map((icon) => icon.key))
  return (node: DiagramNode) => keys.has(node.data.icon)
}

/** Convertit l'état de l'éditeur en document (sans sélection ni mesures). */
export function toDocument(
  meta: DocumentMeta,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
): DstoryDocument {
  return {
    format: DOCUMENT_FORMAT,
    version: DOCUMENT_VERSION,
    ...meta,
    actors: nodes.filter(isKind('actor')).map(toElement),
    workObjects: nodes.filter(isKind('workObject')).map(toElement),
    activities: edges.map((edge) => ({
      id: edge.id,
      from: edge.source,
      to: edge.target,
      number: edge.data?.number ?? null,
      label: edge.data?.label ?? '',
      ...(edge.data?.bend ? { bend: { ...edge.data.bend } } : {}),
    })),
  }
}

export function fromDocument(doc: DstoryDocument): { nodes: DiagramNode[]; edges: DiagramEdge[] } {
  return {
    nodes: [...doc.actors, ...doc.workObjects].map(toNode),
    edges: doc.activities.map((a) =>
      createActivityEdge(a.id, a.from, a.to, {
        label: a.label,
        number: a.number,
        ...(a.bend ? { bend: a.bend } : {}),
      }),
    ),
  }
}

export function emptyDocument(title = 'Sans titre', now = new Date()): DstoryDocument {
  const iso = now.toISOString()
  return toDocument({ id: crypto.randomUUID(), title, createdAt: iso, updatedAt: iso }, [], [])
}
