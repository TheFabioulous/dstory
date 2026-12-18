import { z } from 'zod'
import i18n from '../i18n'
import { linkKind } from '../model/activities'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
} from '../model/factories'
import { nodeRect } from '../model/geometry'
import { GRANULARITIES, POINTS_IN_TIME, PURITIES } from '../model/characteristics'
import { COLOR_KEYS } from '../model/colors'
import { ICONS } from '../model/icons'
import { DEFAULT_ICON_SET, normalizeIconSet, withUsedIcons, type IconSet } from '../model/iconSet'
import {
  isActivity,
  isAnnotation,
  isAssociation,
  isElement,
  isGroup,
  type DiagramEdge,
  type DiagramElement,
  type DiagramNode,
  type ElementKind,
  type IconKey,
} from '../model/types'

export const DOCUMENT_FORMAT = 'dstory'
export const DOCUMENT_VERSION = 1

const iconKeys = Object.keys(ICONS) as [IconKey, ...IconKey[]]

const elementSchema = z.object({
  id: z.string().min(1),
  icon: z.enum(iconKeys),
  label: z.string(),
  x: z.number(),
  y: z.number(),
  color: z.enum(COLOR_KEYS).optional(),
})

const characteristicsSchema = z.object({
  granularity: z.enum(GRANULARITIES).optional(),
  time: z.enum(POINTS_IN_TIME).optional(),
  purity: z.enum(PURITIES).optional(),
  start: z.string().optional(),
  end: z.string().optional(),
})

const iconSetSchema = z.object({
  actors: z.array(z.enum(iconKeys)),
  workObjects: z.array(z.enum(iconKeys)),
})

const activitySchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
  number: z.number().int().min(1).nullable(),
  label: z.string(),
  bend: z.object({ along: z.number().min(0).max(1), offset: z.number() }).optional(),
  color: z.enum(COLOR_KEYS).optional(),
})

const groupSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  /** Coin haut-gauche. */
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  color: z.enum(COLOR_KEYS).optional(),
})

const annotationSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  /** Coin haut-gauche. */
  x: z.number(),
  y: z.number(),
  color: z.enum(COLOR_KEYS).optional(),
})

const associationSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  to: z.string().min(1),
})

export const documentSchema = z
  .object({
    format: z.literal(DOCUMENT_FORMAT),
    version: z.literal(DOCUMENT_VERSION),
    id: z.string().min(1),
    title: z.string(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    /** Granularité, moment, pureté, phrases de début et de fin (facultatifs). */
    characteristics: characteristicsSchema.optional(),
    /** Définitions du dictionnaire, par nom en minuscules (cf. model/definitions). */
    definitions: z.record(z.string(), z.string()).optional(),
    actors: z.array(elementSchema),
    workObjects: z.array(elementSchema),
    activities: z.array(activitySchema),
    // Ajouts compatibles : absents des stories plus anciennes.
    groups: z.array(groupSchema).default([]),
    annotations: z.array(annotationSchema).default([]),
    associations: z.array(associationSchema).default([]),
    /** Palette de la story ; absente des stories plus anciennes (déduite au chargement). */
    iconSet: iconSetSchema.optional(),
  })
  .superRefine((doc, ctx) => {
    const ids = new Set<string>()
    const all = [
      ...doc.actors,
      ...doc.workObjects,
      ...doc.activities,
      ...doc.groups,
      ...doc.annotations,
      ...doc.associations,
    ]
    all.forEach((item) => {
      if (ids.has(item.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['id'],
          message: i18n.t('errors.duplicateId', { id: item.id }),
        })
      }
      ids.add(item.id)
    })

    const nodes = new Map(fromDocumentNodes(doc).map((node) => [node.id, node] as const))
    const checkLinks = (
      list: 'activities' | 'associations',
      expected: 'activity' | 'association',
      message: string,
    ) =>
      doc[list].forEach((link, i) => {
        const source = nodes.get(link.from)
        const target = nodes.get(link.to)
        if (!source || !target) {
          ctx.addIssue({
            code: 'custom',
            path: [list, i],
            message: i18n.t('errors.danglingLink'),
          })
        } else if (linkKind(source, target) !== expected) {
          ctx.addIssue({ code: 'custom', path: [list, i], message })
        }
      })
    checkLinks('activities', 'activity', i18n.t('errors.activityEnds'))
    checkLinks('associations', 'association', i18n.t('errors.associationEnds'))
  })

export type DstoryDocument = z.infer<typeof documentSchema>
export type DocumentMeta = Pick<
  DstoryDocument,
  'id' | 'title' | 'createdAt' | 'updatedAt' | 'characteristics' | 'definitions'
>
type ElementEntry = z.infer<typeof elementSchema>

/** `repairs` : corrections appliquées automatiquement au chargement (messages pour l'utilisateur). */
export type ParseResult =
  | { ok: true; document: DstoryDocument; repairs: string[]; origin?: 'egon' }
  | { ok: false; error: string }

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
    repairs: [i18n.t('repairs.actorToActor', { count: removed })],
  }
}

export function parseDocument(raw: unknown): ParseResult {
  if (
    typeof raw !== 'object' ||
    raw === null ||
    (raw as { format?: unknown }).format !== DOCUMENT_FORMAT
  ) {
    return { ok: false, error: i18n.t('errors.notDstory') }
  }
  let doc = raw as Record<string, unknown>
  const version = doc.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version > DOCUMENT_VERSION) {
    return { ok: false, error: i18n.t('errors.unsupportedVersion', { version: String(version) }) }
  }
  for (let v = version; v < DOCUMENT_VERSION; v++) {
    const migrate = migrations[v]
    if (!migrate)
      return { ok: false, error: i18n.t('errors.unsupportedVersion', { version: String(v) }) }
    doc = migrate(doc)
  }
  const { doc: repaired, repairs } = removeActorToActor(doc)
  const result = documentSchema.safeParse(repaired)
  if (result.success) {
    const document = { ...result.data, iconSet: iconSetOf(result.data) }
    return { ok: true, document, repairs }
  }
  const issue = result.error.issues[0]
  const where = issue.path.length ? ` (${issue.path.join('.')})` : ''
  return { ok: false, error: i18n.t('errors.invalidDocument', { where, message: issue.message }) }
}

// Le type vient de la liste (actors / workObjects), pas de l'icône.
const toNode =
  (kind: ElementKind) =>
  (element: ElementEntry): DiagramElement =>
    createElementNode(
      element.id,
      { x: element.x, y: element.y },
      {
        kind,
        icon: element.icon,
        label: element.label,
        ...(element.color ? { color: element.color } : {}),
      },
    )

const toElement = (node: DiagramElement): ElementEntry => ({
  id: node.id,
  icon: node.data.icon,
  label: node.data.label,
  x: node.position.x,
  y: node.position.y,
  ...(node.data.color ? { color: node.data.color } : {}),
})

const isKind =
  (kind: ElementKind) =>
  (node: DiagramNode): node is DiagramElement =>
    isElement(node) && node.data.kind === kind

/** Nœuds d'un document (éléments, groupes, annotations), sans validation. */
function fromDocumentNodes(
  doc: Pick<DstoryDocument, 'actors' | 'workObjects' | 'groups' | 'annotations'>,
): DiagramNode[] {
  return [
    // Les groupes d'abord : ils restent derrière (zIndex -1 de toute façon).
    ...doc.groups.map((g) => createGroupNode(g.id, g, g.label, g.color)),
    ...doc.actors.map(toNode('actor')),
    ...doc.workObjects.map(toNode('workObject')),
    ...doc.annotations.map((a) => createAnnotationNode(a.id, { x: a.x, y: a.y }, a.text, a.color)),
  ]
}

/** Convertit l'état de l'éditeur en document (sans sélection ni mesures). */
export function toDocument(
  meta: DocumentMeta,
  nodes: DiagramNode[],
  edges: DiagramEdge[],
  iconSet?: IconSet,
): DstoryDocument {
  const actors = nodes.filter(isKind('actor')).map(toElement)
  const workObjects = nodes.filter(isKind('workObject')).map(toElement)
  return {
    format: DOCUMENT_FORMAT,
    version: DOCUMENT_VERSION,
    ...meta,
    actors,
    workObjects,
    activities: edges.filter(isActivity).map((edge) => ({
      id: edge.id,
      from: edge.source,
      to: edge.target,
      number: edge.data?.number ?? null,
      label: edge.data?.label ?? '',
      ...(edge.data?.bend ? { bend: { ...edge.data.bend } } : {}),
      ...(edge.data?.color ? { color: edge.data.color } : {}),
    })),
    groups: nodes.filter(isGroup).map((node) => {
      const { x, y, width, height } = nodeRect(node)
      const color = node.data.color ? { color: node.data.color } : {}
      return { id: node.id, label: node.data.label, x, y, width, height, ...color }
    }),
    annotations: nodes.filter(isAnnotation).map((node) => ({
      id: node.id,
      text: node.data.text,
      x: node.position.x,
      y: node.position.y,
      ...(node.data.color ? { color: node.data.color } : {}),
    })),
    associations: edges
      .filter(isAssociation)
      .map((edge) => ({ id: edge.id, from: edge.source, to: edge.target })),
    iconSet: iconSet ? normalizeIconSet(iconSet) : iconSetOf({ actors, workObjects }),
  }
}

/**
 * Jeu d'icônes d'une story : celui enregistré (dédoublonné), sinon le jeu par défaut complété
 * des icônes qu'elle utilise.
 */
export function iconSetOf(
  doc: Pick<DstoryDocument, 'actors' | 'workObjects' | 'iconSet'>,
): IconSet {
  if (doc.iconSet) return normalizeIconSet(doc.iconSet)
  return withUsedIcons(DEFAULT_ICON_SET, [
    ...doc.actors.map(({ icon }) => ({ kind: 'actor' as const, icon })),
    ...doc.workObjects.map(({ icon }) => ({ kind: 'workObject' as const, icon })),
  ])
}

export function fromDocument(doc: DstoryDocument): {
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  iconSet: IconSet
} {
  return {
    iconSet: iconSetOf(doc),
    nodes: fromDocumentNodes(doc),
    edges: [
      ...doc.activities.map((a) =>
        createActivityEdge(a.id, a.from, a.to, {
          label: a.label,
          number: a.number,
          ...(a.bend ? { bend: a.bend } : {}),
          ...(a.color ? { color: a.color } : {}),
        }),
      ),
      ...doc.associations.map((a) => createAssociationEdge(a.id, a.from, a.to)),
    ],
  }
}

export function emptyDocument(
  title = i18n.t('defaults.untitled'),
  now = new Date(),
): DstoryDocument {
  const iso = now.toISOString()
  return toDocument({ id: crypto.randomUUID(), title, createdAt: iso, updatedAt: iso }, [], [])
}
