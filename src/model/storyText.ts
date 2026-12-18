import i18n from '../i18n'
import { factorValues, type Characteristics } from './characteristics'
import type { ColorKey } from './colors'
import { definitionOf, type Definitions } from './definitions'
import { iconLabel, type IconKey } from './icons'
import { replaySteps } from './replay'
import {
  isActivity,
  isElement,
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

export type StoryTextInput = {
  title: string
  characteristics?: Characteristics
  steps: StoryStep[]
  /** Dictionnaire : seules les entrées définies figurent dans le texte. */
  glossary?: { actors: GlossaryEntry[]; workObjects: GlossaryEntry[] }
}

/**
 * Le texte complet : titre, caractéristiques, début, étapes numérotées, fin.
 * `markdown` : titre en `#` et libellés en gras ; sinon du texte brut, à coller n'importe où.
 */
export function storyText(
  { title, characteristics, steps, glossary }: StoryTextInput,
  markdown: boolean,
) {
  const t = i18n.t
  const strong = (text: string) => (markdown ? `**${text}**` : text)
  const label = (key: 'start' | 'end' | 'granularity' | 'time' | 'purity') =>
    t('imageExport.captionLabel', { label: strong(t(`characteristics.${key}`)) })
  const name = title.trim() || t('defaults.untitled')
  const blocks: string[] = [markdown ? `# ${name}` : name]

  const factors = factorValues(characteristics)
  if (factors.length) {
    blocks.push(
      factors
        .map(([factor, value]) => `${label(factor)}${t(`characteristics.${value}`)}`)
        .join(markdown ? ' · ' : '\n'),
    )
  }
  const start = characteristics?.start?.trim()
  const end = characteristics?.end?.trim()
  if (start) blocks.push(`${label('start')}${start}`)
  if (steps.length) {
    blocks.push(steps.map(({ step, sentences }) => `${step}. ${sentences.join(' ')}`).join('\n'))
  }
  if (end) blocks.push(`${label('end')}${end}`)
  const defined = [...(glossary?.actors ?? []), ...(glossary?.workObjects ?? [])].filter(
    (entry) => entry.definition,
  )
  if (defined.length) {
    const lines = defined.map(
      ({ name, definition }) =>
        `${markdown ? '- ' : ''}${t('imageExport.captionLabel', { label: strong(name) })}${definition}`,
    )
    const heading = markdown ? `## ${t('storyText.glossary')}\n` : t('storyText.glossary')
    blocks.push([heading, ...lines].join('\n'))
  }
  return `${blocks.join('\n\n')}\n`
}
