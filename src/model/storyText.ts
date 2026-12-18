import i18n from '../i18n'
import { factorValues, type Characteristics } from './characteristics'
import type { ColorKey } from './colors'
import { definitionOf, type Definitions } from './definitions'
import { groupMembers } from './geometry'
import { iconLabel, type IconKey } from './icons'
import { replaySteps } from './replay'
import {
  isActivity,
  isAnnotation,
  isAssociation,
  isElement,
  isGroup,
  type DiagramActivity,
  type DiagramEdge,
  type DiagramElement,
  type DiagramNode,
} from './types'

/** Verbe absent : la phrase reste lisible et montre qu'il manque quelque chose. */
export const MISSING_VERB = '…'

/** Phrases d'une étape du récit (même numérotation que le replay : 1…n, sans trou). */
export type StoryStep = { step: number; sentences: string[] }

/** Nom affiché d'un acteur ou d'un objet : son libellé, sinon le nom de son icône. */
const nameOf = (element: DiagramElement | undefined) =>
  !element ? '?' : element.data.label.trim() || iconLabel(element.data.icon)

/** Majuscule initiale, point final (sauf ponctuation déjà présente). */
export function asSentence(words: string[]) {
  const text = words
    .map((word) => word.trim())
    .filter(Boolean)
    .join(' ')
  if (!text) return ''
  const capitalized = text.charAt(0).toLocaleUpperCase() + text.slice(1)
  return /[.!?…:]$/.test(capitalized) ? capitalized : `${capitalized}.`
}

/**
 * Le récit en phrases, étape par étape : « Client passe Commande à Vendeur. »
 * Une activité numérotée donne « source verbe cible » ; les activités sans numéro qui repartent
 * de sa cible dans la même étape la prolongent (« … à Vendeur »). Une activité qui ne prolonge
 * rien forme sa propre phrase.
 */
export function storySteps(nodes: DiagramNode[], edges: DiagramEdge[]): StoryStep[] {
  const elements = new Map(nodes.filter(isElement).map((node) => [node.id, node]))
  const activities = edges.filter(isActivity)
  const { stepOfEdge } = replaySteps(edges)
  const verb = (edge: DiagramActivity) => edge.data?.label.trim() || MISSING_VERB
  // Ordre de lecture dans une étape : numéro, puis ordre de création.
  const ordered = activities
    .map((edge, index) => ({ edge, index }))
    .sort(
      (a, b) =>
        (a.edge.data?.number ?? Infinity) - (b.edge.data?.number ?? Infinity) || a.index - b.index,
    )
    .map(({ edge }) => edge)

  const byStep = new Map<number, string[]>()
  const used = new Set<string>()
  const add = (step: number, sentence: string) =>
    byStep.set(step, [...(byStep.get(step) ?? []), sentence])

  for (const edge of ordered) {
    if (used.has(edge.id)) continue
    used.add(edge.id)
    const step = stepOfEdge.get(edge.id)!
    const words = [nameOf(elements.get(edge.source)), verb(edge), nameOf(elements.get(edge.target))]
    const continuations = ordered.filter(
      (other) =>
        !used.has(other.id) &&
        other.data?.number == null &&
        other.source === edge.target &&
        stepOfEdge.get(other.id) === step,
    )
    for (const next of continuations) {
      used.add(next.id)
      words.push(verb(next), nameOf(elements.get(next.target)))
    }
    add(step, asSentence(words))
  }

  return [...byStep.entries()]
    .sort(([a], [b]) => a - b)
    .map(([step, sentences]) => ({ step, sentences }))
}

/**
 * Entrée du dictionnaire : un nom, son icône et sa couleur (celles de sa première occurrence), et
 * sa définition s'il en a une.
 */
export type GlossaryEntry = { name: string; icon: IconKey; color?: ColorKey; definition?: string }

/**
 * Dictionnaire de la story : acteurs et objets de travail, triés par nom, sans doublon
 * (même nom et même icône, à la casse près : un élément copié plusieurs fois).
 */
export function storyGlossary(nodes: DiagramNode[], definitions?: Definitions) {
  const glossary = { actors: [] as GlossaryEntry[], workObjects: [] as GlossaryEntry[] }
  const seen = new Set<string>()
  for (const element of nodes.filter(isElement)) {
    const name = nameOf(element)
    const key = `${element.data.kind}|${element.data.icon}|${name.toLocaleLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    const entry: GlossaryEntry = { name, icon: element.data.icon }
    if (element.data.color) entry.color = element.data.color
    const definition = definitionOf(definitions, name)
    if (definition) entry.definition = definition
    glossary[element.data.kind === 'actor' ? 'actors' : 'workObjects'].push(entry)
  }
  const byName = (a: GlossaryEntry, b: GlossaryEntry) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  glossary.actors.sort(byName)
  glossary.workObjects.sort(byName)
  return glossary
}

/** Groupe (cadre) et les noms de ce qu'il contient : acteurs, objets, sous-groupes. */
export type StoryGroup = { name: string; members: string[] }

/** Nom affiché d'un nœud : acteur / objet (cf. nameOf), groupe, sinon `undefined`. */
function nodeName(node: DiagramNode | undefined) {
  if (isElement(node)) return nameOf(node)
  if (isGroup(node)) return node.data.label.trim() || i18n.t('defaults.group')
  return undefined
}

const byLocale = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

/** Les groupes de la story, triés par nom, avec leurs membres (triés aussi, sans doublon). */
export function storyGroups(nodes: DiagramNode[]): StoryGroup[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  return nodes
    .filter(isGroup)
    .map((group) => ({
      name: nodeName(group)!,
      members: [
        ...new Set(
          [...groupMembers(group, nodes)]
            .map((id) => nodeName(byId.get(id)))
            .filter((name): name is string => !!name),
        ),
      ].sort(byLocale),
    }))
    .sort((a, b) => byLocale(a.name, b.name))
}

/** Annotation, avec les noms de ce qu'elle commente (vide : note libre). */
export type StoryNote = { about: string[]; text: string }

/** Les annotations, dans leur ordre de création ; texte sur une ligne. */
export function storyNotes(nodes: DiagramNode[], edges: DiagramEdge[]): StoryNote[] {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const links = edges.filter(isAssociation)
  return nodes.filter(isAnnotation).flatMap((note) => {
    const text = note.data.text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
    if (!text) return []
    const about = links
      .filter((link) => link.source === note.id || link.target === note.id)
      .map((link) => nodeName(byId.get(link.source === note.id ? link.target : link.source)))
      .filter((name): name is string => !!name)
    return [{ about: [...new Set(about)], text }]
  })
}

export type StoryTextInput = {
  title: string
  characteristics?: Characteristics
  steps: StoryStep[]
  /** Dictionnaire : seules les entrées définies figurent dans le texte. */
  glossary?: { actors: GlossaryEntry[]; workObjects: GlossaryEntry[] }
  groups?: StoryGroup[]
  notes?: StoryNote[]
  /** Image du schéma (URL `data:`), insérée dans le Markdown seulement. */
  diagram?: string
}

/**
 * Le texte complet : titre, caractéristiques, début, étapes numérotées, fin.
 * `markdown` : titre en `#` et libellés en gras ; sinon du texte brut, à coller n'importe où.
 */
export function storyText(
  { title, characteristics, steps, glossary, groups = [], notes = [], diagram }: StoryTextInput,
  markdown: boolean,
) {
  const t = i18n.t
  const strong = (text: string) => (markdown ? `**${text}**` : text)
  /** « Libellé : » (« Label: » en anglais), en gras dans le Markdown. */
  const labelled = (label: string, text: string) =>
    `${t('imageExport.captionLabel', { label: strong(label) })}${text}`
  const label = (key: 'start' | 'end' | 'granularity' | 'time' | 'purity', text: string) =>
    labelled(t(`characteristics.${key}`), text)
  /** Section titrée : liste à puces en Markdown, une ligne par entrée en texte brut. */
  const section = (heading: string, lines: string[]) =>
    markdown
      ? `## ${heading}\n\n${lines.map((line) => `- ${line}`).join('\n')}`
      : [heading, ...lines].join('\n')
  const name = title.trim() || t('defaults.untitled')
  const blocks: string[] = [markdown ? `# ${name}` : name]

  const factors = factorValues(characteristics)
  if (factors.length) {
    blocks.push(
      factors
        .map(([factor, value]) => label(factor, t(`characteristics.${value}`)))
        .join(markdown ? ' · ' : '\n'),
    )
  }
  if (markdown && diagram) blocks.push(`![${t('storyText.diagram')}](${diagram})`)
  const start = characteristics?.start?.trim()
  const end = characteristics?.end?.trim()
  if (start) blocks.push(label('start', start))
  if (steps.length) {
    blocks.push(steps.map(({ step, sentences }) => `${step}. ${sentences.join(' ')}`).join('\n'))
  }
  if (end) blocks.push(label('end', end))
  if (groups.length) {
    blocks.push(
      section(
        t('storyText.groups'),
        groups.map(({ name, members }) =>
          members.length ? labelled(name, members.join(', ')) : strong(name),
        ),
      ),
    )
  }
  if (notes.length) {
    blocks.push(
      section(
        t('storyText.notes'),
        notes.map(({ about, text }) => (about.length ? labelled(about.join(', '), text) : text)),
      ),
    )
  }
  const defined = [...(glossary?.actors ?? []), ...(glossary?.workObjects ?? [])].filter(
    (entry) => entry.definition,
  )
  if (defined.length) {
    blocks.push(
      section(
        t('storyText.glossary'),
        defined.map(({ name, definition }) => labelled(name, definition!)),
      ),
    )
  }
  return `${blocks.join('\n\n')}\n`
}
