import { z } from 'zod'
import { bendFromPoint, type Box } from '../../canvas/floating'
import i18n from '../../i18n'
import { nearestColor, type ColorKey } from '../../model/colors'
import { definitionOf, withDefinition, type Definitions } from '../../model/definitions'
import { EGON_ICONS, FALLBACK_ICON } from '../../model/icons'
import {
  DEFAULT_ICON_SET,
  normalizeIconSet,
  withUsedIcons,
  type IconSet,
} from '../../model/iconSet'
import type { ElementKind, IconKey } from '../../model/types'
import {
  DOCUMENT_FORMAT,
  DOCUMENT_VERSION,
  parseDocument,
  type DstoryDocument,
  type ParseResult,
} from '../document'

/*
 * Lecture des fichiers egon.io (.egn v4 et .egn.svg), d'après le format documenté par egon
 * (aucun code d'egon n'est repris). Un .egn est un JSON { iconSet, domainStory } où
 * domainStory.businessObjects liste acteurs, objets, activités, groupes, annotations et liaisons.
 */

const ACTOR = 'domainStory:actor'
const WORK_OBJECT = 'domainStory:workObject'
/** Taille par défaut d'un acteur / objet egon (x, y = coin haut-gauche). */
const EGON_ELEMENT_SIZE = 75
/** En deçà (px), un coude egon est considéré comme aligné : pas de courbure. */
const BEND_THRESHOLD = 4

const pointSchema = z.object({ x: z.number(), y: z.number() })
const businessObjectSchema = z
  .object({
    id: z.string().min(1),
    type: z.string(),
    name: z.string().nullish(),
    text: z.string().nullish(),
    x: z.number().nullish(),
    y: z.number().nullish(),
    width: z.number().nullish(),
    height: z.number().nullish(),
    number: z.number().nullish(),
    source: z.string().nullish(),
    target: z.string().nullish(),
    waypoints: z.array(pointSchema.extend({ original: pointSchema.nullish() })).nullish(),
    pickedColor: z.string().nullish(),
    /** Définition du dictionnaire egon. */
    description: z.string().nullish(),
  })
  .passthrough()
type BusinessObject = z.infer<typeof businessObjectSchema>

const egonSchema = z
  .object({
    domainStory: z
      .object({ title: z.string().nullish(), businessObjects: z.array(z.unknown()) })
      .passthrough(),
  })
  .passthrough()
export type EgonFile = z.infer<typeof egonSchema>

export const isEgonFileName = (name: string) => /\.(egn|dst)(\s*\(\d+\))?(\.svg)?$/i.test(name)

/** Contenu JSON reconnu comme un export egon (actuel ou ancien). */
export const looksLikeEgon = (json: unknown) =>
  typeof json === 'object' &&
  json !== null &&
  ('domainStory' in json || 'dst' in json || Array.isArray(json))

/**
 * Décodage d'un SVG egon, dans l'ordre utilisé par egon lui-même : egon écrit les marqueurs et le
 * JSON sous forme de texte, avec « -- » → « –– » et les chevrons en %3C / %3E (les marqueurs
 * apparaissent donc comme « %3CDST%3E … %3C/DST%3E »). Certains outils ré-encodent en plus les
 * guillemets en entités HTML.
 */
const unsanitizeEgonSvg = (text: string) =>
  text
    .replaceAll('––', '--')
    .replaceAll('&#34;', '"')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#43;', '+')
    .replaceAll('&#61;', '=')
    .replaceAll('%3C', '<')
    .replaceAll('%3E', '>')

/** JSON egon d'un fichier : directement (.egn), ou caché dans un .egn.svg entre <DST> et </DST>. */
export function extractEgonJson(
  fileName: string,
  text: string,
): { ok: true; json: unknown } | { ok: false; error: string } {
  const isSvg = /\.svg$/i.test(fileName) || text.trimStart().startsWith('<')
  let source = text
  if (isSvg) {
    const decoded = unsanitizeEgonSvg(text)
    const start = decoded.indexOf('<DST>')
    const end = decoded.indexOf('</DST>', start)
    if (start === -1 || end === -1) {
      return { ok: false, error: i18n.t('egon.noStoryInSvg') }
    }
    // Ancienne variante : la story était placée dans un commentaire XML.
    source = decoded
      .slice(start + '<DST>'.length, end)
      .replaceAll('<!--', '')
      .replaceAll('-->', '')
  }
  try {
    return { ok: true, json: JSON.parse(source) }
  } catch {
    return { ok: false, error: i18n.t('egon.invalidJson') }
  }
}

type Element = { kind: ElementKind; icon: IconKey; label: string; box: Box; color: ColorKey | null }

const boxOfObject = (object: BusinessObject, defaultSize: number): Box => ({
  x: object.x ?? 0,
  y: object.y ?? 0,
  width: object.width || defaultSize,
  height: object.height || defaultSize,
})

const centerOf = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/** Point de passage le plus éloigné de la droite source → cible (coude principal d'egon). */
function farthestWaypoint(points: { x: number; y: number }[], from: Box, to: Box) {
  if (points.length < 3) return null
  const a = centerOf(from)
  const b = centerOf(to)
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  let best: { point: { x: number; y: number }; distance: number } | null = null
  for (const point of points.slice(1, -1)) {
    const distance =
      Math.abs((b.x - a.x) * (a.y - point.y) - (a.x - point.x) * (b.y - a.y)) / length
    if (!best || distance > best.distance) best = { point, distance }
  }
  return best && best.distance > BEND_THRESHOLD ? best.point : null
}

/**
 * Liste des éléments et titre d'un export egon, quelle que soit sa génération :
 * - v4 : `{ iconSet, domainStory: { title, businessObjects } }` ;
 * - v1–v3 (.dst, et .egn.svg d'egon 3.x) : `{ domain, dst }`, où `dst` est un tableau (ou une
 *   chaîne JSON) d'éléments suivis d'entrées `{ info }` (description) et `{ version }` ;
 * - plus ancien : directement ce tableau.
 */
type EgonContent = { title?: string | null; objects: unknown[]; iconSet: IconSet | null }

/**
 * Jeu d'icônes egon (`iconSet` en v4, `domain` avant) : `{ actors, workObjects }`, chacun un
 * dictionnaire nom → SVG (ou une liste de noms). Les icônes personnalisées sont ignorées.
 */
function egonIconSet(raw: object): IconSet | null {
  const source = 'iconSet' in raw ? raw.iconSet : 'domain' in raw ? raw.domain : null
  if (typeof source !== 'object' || source === null) return null
  const keys = (list: unknown): IconKey[] => {
    const names = Array.isArray(list)
      ? list.filter((name): name is string => typeof name === 'string')
      : typeof list === 'object' && list !== null
        ? Object.keys(list)
        : []
    return names.flatMap((name) => (Object.hasOwn(EGON_ICONS, name) ? [EGON_ICONS[name]] : []))
  }
  const set = {
    actors: keys((source as { actors?: unknown }).actors),
    workObjects: keys((source as { workObjects?: unknown }).workObjects),
  }
  return set.actors.length || set.workObjects.length ? normalizeIconSet(set) : null
}

function egonContent(raw: unknown): EgonContent | null {
  if (Array.isArray(raw)) return { objects: raw, iconSet: null }
  if (typeof raw !== 'object' || raw === null) return null
  const iconSet = egonIconSet(raw)
  if ('dst' in raw) {
    let dst = (raw as { dst: unknown }).dst
    if (typeof dst === 'string') {
      try {
        dst = JSON.parse(dst)
      } catch {
        return null
      }
    }
    return Array.isArray(dst) ? { objects: dst, iconSet } : null
  }
  const parsed = egonSchema.safeParse(raw)
  return parsed.success
    ? {
        title: parsed.data.domainStory.title,
        objects: parsed.data.domainStory.businessObjects,
        iconSet,
      }
    : null
}

/** Titre déduit du nom de fichier, comme egon : sans extension ni suffixe de date `_AAAA-MM-JJ`. */
export const titleFromFileName = (fileName: string) =>
  fileName
    .replace(/(\s*\(\d+\))?(\.(egn|dst))?(\s*\(\d+\))?\.(svg|egn|dst|json)$/i, '')
    .replace(/_\d{4}-\d{2}-\d{2}$/, '')
    .trim()

/** Convertit un export egon en document DStory (puis validé comme n'importe quelle story). */
export function egonToDocument(raw: unknown, fileName: string, now = new Date()): ParseResult {
  const content = egonContent(raw)
  if (!content) return { ok: false, error: i18n.t('egon.notEgon') }

  const warnings: string[] = []
  const objects: BusinessObject[] = []
  let invalid = 0
  for (const entry of content.objects) {
    // Entrées de métadonnées des anciens formats ({ info }, { version }) : pas des éléments.
    if (typeof entry === 'object' && entry !== null && !('type' in entry)) continue
    const object = businessObjectSchema.safeParse(entry)
    if (object.success) objects.push(object.data)
    else invalid++
  }

  // Acteurs et objets.
  const elements = new Map<string, Element>()
  let definitions: Definitions = {}
  const unknownIcons = new Map<string, number>()
  for (const object of objects) {
    const kind: ElementKind | null = object.type.startsWith(ACTOR)
      ? 'actor'
      : object.type.startsWith(WORK_OBJECT)
        ? 'workObject'
        : null
    if (!kind) continue
    const iconName =
      object.type.slice(kind === 'actor' ? ACTOR.length : WORK_OBJECT.length) ||
      (kind === 'workObject' ? 'Document' : 'Person')
    const known = Object.hasOwn(EGON_ICONS, iconName) ? EGON_ICONS[iconName] : undefined
    if (!known) unknownIcons.set(iconName, (unknownIcons.get(iconName) ?? 0) + 1)
    const icon = known ?? FALLBACK_ICON[kind]
    // Sans nom, une icône inconnue garde au moins son nom egon comme libellé.
    const label = object.name?.trim() || (known ? '' : iconName)
    elements.set(object.id, {
      kind,
      icon,
      label,
      box: boxOfObject(object, EGON_ELEMENT_SIZE),
      // Couleur egon (hex libre) ramenée à la plus proche de la palette ; noir : par défaut.
      color: nearestColor(object.pickedColor),
    })
    // Dictionnaire egon : la première description d'un nom devient sa définition.
    const description = object.description?.trim()
    if (label && description && !definitionOf(definitions, label)) {
      definitions = withDefinition(definitions, label, description)
    }
  }
  if (unknownIcons.size) {
    const list = [...unknownIcons].map(([name, count]) => `${name} (${count})`).join(', ')
    warnings.push(i18n.t('egon.genericIcons', { list }))
  }

  const groups = objects
    .filter((object) => object.type === 'domainStory:group')
    .map((object) => {
      const box = boxOfObject(object, 0)
      const color = nearestColor(object.pickedColor)
      return {
        id: object.id,
        label: object.name?.trim() || i18n.t('defaults.group'),
        x: box.x,
        y: box.y,
        width: object.width || 300,
        height: object.height || 200,
        ...(color ? { color } : {}),
      }
    })
  const annotations = objects
    .filter((object) => object.type === 'domainStory:textAnnotation')
    .map((object) => {
      const color = nearestColor(object.pickedColor)
      return {
        id: object.id,
        text: object.text ?? object.name ?? '',
        x: object.x ?? 0,
        y: object.y ?? 0,
        ...(color ? { color } : {}),
      }
    })
  const annotationIds = new Set(annotations.map((annotation) => annotation.id))
  const groupIds = new Set(groups.map((group) => group.id))

  // Activités : uniquement acteur ↔ objet ; numéros conservés, complétés comme le fait egon.
  let skippedActivities = 0
  const activities: DstoryDocument['activities'] = []
  const pendingNumbers: DstoryDocument['activities'] = []
  for (const object of objects.filter((o) => o.type === 'domainStory:activity')) {
    const source = object.source ? elements.get(object.source) : undefined
    const target = object.target ? elements.get(object.target) : undefined
    if (!source || !target || source.kind === target.kind) {
      skippedActivities++
      continue
    }
    const points = (object.waypoints ?? []).map((point) => point.original ?? point)
    const apex = farthestWaypoint(points, source.box, target.box)
    const number =
      object.number != null && Number.isInteger(object.number) && object.number >= 1
        ? object.number
        : null
    const color = nearestColor(object.pickedColor)
    const activity = {
      id: object.id,
      from: object.source!,
      to: object.target!,
      number,
      label: object.name?.trim() ?? '',
      ...(apex ? { bend: bendFromPoint(source.box, target.box, apex) } : {}),
      ...(color ? { color } : {}),
    }
    activities.push(activity)
    if (number === null && source.kind === 'actor') pendingNumbers.push(activity)
  }
  let next = activities.reduce((max, activity) => Math.max(max, activity.number ?? 0), 0)
  for (const activity of pendingNumbers) activity.number = ++next
  if (skippedActivities) {
    warnings.push(i18n.t('egon.skippedActivities', { count: skippedActivities }))
  }

  // Liaisons : annotation ↔ élément ou groupe → association.
  let skippedConnections = 0
  const associations: DstoryDocument['associations'] = []
  for (const object of objects.filter((o) => o.type === 'domainStory:connection')) {
    const ends = [object.source ?? '', object.target ?? '']
    const isTarget = (id: string) => elements.has(id) || groupIds.has(id)
    const valid =
      (annotationIds.has(ends[0]) && isTarget(ends[1])) ||
      (annotationIds.has(ends[1]) && isTarget(ends[0]))
    if (valid) associations.push({ id: object.id, from: ends[0], to: ends[1] })
    else skippedConnections++
  }
  if (skippedConnections) {
    warnings.push(i18n.t('egon.skippedConnections', { count: skippedConnections }))
  }

  // Les liaisons d'annotation prennent la couleur de leur annotation : la leur est perdue.
  const uncolored = objects.filter(
    (object) =>
      object.type === 'domainStory:connection' && nearestColor(object.pickedColor) !== null,
  )
  if (uncolored.length) {
    warnings.push(i18n.t('egon.uncoloredLinks'))
  }
  if (invalid) {
    warnings.push(i18n.t('egon.invalidElements', { count: invalid }))
  }

  const iso = now.toISOString()
  const egonTitle = content.title?.trim()
  const title =
    egonTitle && !/^<\s*title\s*>$/i.test(egonTitle)
      ? egonTitle
      : titleFromFileName(fileName) || i18n.t('defaults.egonStory')

  const toElement = ([id, element]: [string, Element]) => {
    const center = centerOf(element.box)
    const color = element.color ? { color: element.color } : {}
    return { id, icon: element.icon, label: element.label, x: center.x, y: center.y, ...color }
  }
  const document: DstoryDocument = {
    format: DOCUMENT_FORMAT,
    version: DOCUMENT_VERSION,
    id: crypto.randomUUID(),
    title,
    createdAt: iso,
    updatedAt: iso,
    actors: [...elements].filter(([, e]) => e.kind === 'actor').map(toElement),
    workObjects: [...elements].filter(([, e]) => e.kind === 'workObject').map(toElement),
    activities,
    groups,
    annotations,
    associations,
    // Jeu egon (sinon celui par défaut), complété des icônes utilisées par la story.
    iconSet: withUsedIcons(content.iconSet ?? DEFAULT_ICON_SET, [...elements.values()]),
    ...(Object.keys(definitions).length ? { definitions } : {}),
  }

  // Même validation (et mêmes réparations) qu’une story DStory.
  const result = parseDocument(document)
  if (!result.ok)
    return { ok: false, error: i18n.t('egon.notConvertible', { error: result.error }) }
  return { ...result, repairs: [...warnings, ...result.repairs], origin: 'egon' }
}

/** Lecture complète d'un fichier egon (.egn ou .egn.svg). */
export function readEgon(fileName: string, text: string): ParseResult {
  const extracted = extractEgonJson(fileName, text)
  return extracted.ok ? egonToDocument(extracted.json, fileName) : extracted
}
