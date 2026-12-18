import { describe, expect, it } from 'vitest'
import { bendPoint } from '../../canvas/floating'
import { EGON_CATALOG } from '../../model/egonIcons'
import { EGON_ICONS, ICONS } from '../../model/icons'
import { SELECTABLE_ICONS } from '../../model/iconSet'
import { readStoryFile } from '../storyFile'
import { extractEgonJson, readEgon, titleFromFileName } from './egonImport'
import { egonStory, egonSvg, egonV3Story, egonV3Svg, legacyEgonSvg } from './fixtures'

const convert = () => {
  const result = readEgon('commande.egn', JSON.stringify(egonStory))
  if (!result.ok) throw new Error(result.error)
  return result
}

describe('import egon', () => {
  it('reprend le titre et centre les éléments (boîte egon 75×75)', () => {
    const { document } = convert()
    expect(document.title).toBe('Commande en ligne')
    expect(document.actors.find((a) => a.id === 'shape_client')).toEqual({
      id: 'shape_client',
      icon: 'person',
      label: 'Client',
      x: 137.5,
      y: 137.5,
    })
  })

  it('fait correspondre les icônes egon et remplace les inconnues par une icône générique', () => {
    const { document, repairs } = convert()
    const icons = Object.fromEntries(
      [...document.actors, ...document.workObjects].map((e) => [e.id, [e.icon, e.label]]),
    )
    expect(icons.shape_vendeur).toEqual(['group', 'Vendeurs'])
    expect(icons.shape_appel).toEqual(['call', ''])
    expect(icons.shape_crayon).toEqual(['otherObject', 'Licorne'])
    expect(repairs).toContain('Icônes remplacées par une icône générique : Licorne (1).')
  })

  it('reprend les icônes egon hors palette, en acteur comme en objet', () => {
    const { document } = convert()
    expect(document.actors.find((a) => a.id === 'shape_livre')).toMatchObject({
      icon: 'book',
      label: 'Archiviste',
    })
  })

  it('reprend les descriptions egon comme définitions du dictionnaire', () => {
    const { document } = convert()
    expect(document.definitions).toEqual({ client: 'Personne qui commande du matériel.' })
  })

  it('reprend groupes et annotations (coin haut-gauche)', () => {
    const { document } = convert()
    expect(document.groups).toEqual([
      {
        id: 'shape_cadre',
        label: 'Front office',
        x: 50,
        y: 50,
        width: 400,
        height: 200,
        color: 'blue',
      },
    ])
    expect(document.annotations).toEqual([
      { id: 'shape_note', text: 'À valider', x: 600, y: 300, color: 'amber' },
    ])
  })

  it('conserve les numéros et numérote les activités d’acteur sans numéro', () => {
    const { document } = convert()
    const numbers = Object.fromEntries(document.activities.map((a) => [a.id, a.number]))
    // connection_4 (acteur → acteur) est écartée ; connection_3 (acteur, null) reçoit 2.
    expect(numbers).toEqual({ connection_1: 1, connection_2: null, connection_3: 2 })
    expect(document.activities.find((a) => a.id === 'connection_1')?.label).toBe('envoie')
  })

  it('convertit le coude principal en courbure qui passe par ce point', () => {
    const { document } = convert()
    const bent = document.activities.find((a) => a.id === 'connection_3')!
    expect(bent.bend).toBeDefined()
    const vendeur = { x: 500, y: 100, width: 75, height: 75 }
    const appel = { x: 300, y: 300, width: 75, height: 75 }
    const apex = bendPoint(vendeur, appel, bent.bend!)
    expect(apex.x).toBeCloseTo(537.5, 0)
    expect(apex.y).toBeCloseTo(450, 0)
    expect(document.activities.find((a) => a.id === 'connection_1')?.bend).toBeUndefined()
  })

  it('convertit les liaisons d’annotation et signale ce qui est ignoré', () => {
    const { document, repairs } = convert()
    expect(document.associations).toEqual([
      { id: 'connection_5', from: 'shape_note', to: 'shape_crayon' },
    ])
    expect(repairs).toContain(
      '1 activité ignorée (pas entre un acteur et un objet, ou élément manquant).',
    )
    expect(repairs).toContain('1 liaison ignorée (seules les liaisons d’annotation sont reprises).')
    expect(repairs).toContain('Couleurs des liaisons non reprises (elles suivent leur annotation).')
  })

  it('reprend les couleurs des éléments et des groupes (couleur de palette la plus proche)', () => {
    const { document } = convert()
    const byId = Object.fromEntries(
      [...document.actors, ...document.workObjects].map((e) => [e.id, e.color]),
    )
    expect(byId.shape_appel).toBe('red')
    expect(byId.shape_client).toBeUndefined()
    expect(document.groups[0].color).toBe('blue')
    expect(document.activities.find((a) => a.id === 'connection_1')?.color).toBe('green')
  })

  it('lit la story cachée dans un .egn.svg écrit comme egon (%3CDST%3E…%3C/DST%3E)', () => {
    const svg = egonSvg()
    expect(svg).toContain('%3CDST%3E')
    expect(svg).not.toContain('<DST>')
    const result = readEgon('commande.egn.svg', svg)
    expect(result.ok && result.document.actors.map((a) => a.label)).toEqual([
      'Client',
      'Vendeurs',
      'Archiviste',
    ])
    expect(result.ok && result.document.annotations[0].text).toBe('À valider')
  })

  it('restitue « -- » et les chevrons présents dans les textes', () => {
    const story = structuredClone(egonStory) as {
      domainStory: { businessObjects: Record<string, unknown>[] }
    }
    story.domainStory.businessObjects[0].name = 'Client <VIP> -- prioritaire'
    const result = readEgon('commande.egn.svg', egonSvg(story))
    expect(result.ok && result.document.actors[0].label).toBe('Client <VIP> -- prioritaire')
  })

  it('accepte la variante ancienne (commentaire XML, guillemets en entités)', () => {
    const result = readEgon('commande (2).egn.svg', legacyEgonSvg())
    expect(result.ok && result.document.title).toBe('Commande en ligne')
  })

  it('lit le format egon 1–3 ({ domain, dst }) d’un .egn.svg écrit par egon 3.x', () => {
    const result = readEgon('Commande matos_2026-11-29.egn.svg', egonV3Svg())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // Pas de titre dans ce format : nom du fichier sans extension ni date.
    expect(result.document.title).toBe('Commande matos')
    expect(result.document.actors.map((a) => a.label)).toEqual(['Client', 'Vendeurs', 'Archiviste'])
    expect(result.document.activities).toHaveLength(3)
    expect(result.document.associations).toHaveLength(1)
  })

  it('accepte `dst` encodé en chaîne JSON et un tableau à la racine', () => {
    const asString = { domain: '{}', dst: JSON.stringify(egonV3Story.dst) }
    expect(readEgon('story.dst', JSON.stringify(asString)).ok).toBe(true)
    expect(readEgon('story.dst', JSON.stringify(egonV3Story.dst)).ok).toBe(true)
  })

  it('déduit le titre du nom de fichier comme egon', () => {
    expect(titleFromFileName('Commande matos_2026-11-29.egn.svg')).toBe('Commande matos')
    expect(titleFromFileName('Livraison (2).egn')).toBe('Livraison')
    expect(titleFromFileName('vieux.dst')).toBe('vieux')
  })

  it('donne un message clair pour un SVG sans story ou un JSON inconnu', () => {
    expect(extractEgonJson('image.svg', '<svg><g/></svg>')).toEqual({
      ok: false,
      error: 'Ce SVG ne contient pas de story egon.',
    })
    expect(readEgon('autre.egn', JSON.stringify({ hello: 'world' }))).toEqual({
      ok: false,
      error: 'Ce fichier ne ressemble pas à une story egon.',
    })
  })

  it('est utilisé par l’import de fichier (extension ou contenu)', async () => {
    const byName = await readStoryFile(new File([JSON.stringify(egonStory)], 'story.egn'))
    expect(byName.ok && byName.origin).toBe('egon')
    const byContent = await readStoryFile(new File([JSON.stringify(egonStory)], 'story.json'))
    expect(byContent.ok && byContent.origin).toBe('egon')
  })

  it('a un équivalent Lucide pour chacune des 125 icônes intégrées d’egon', () => {
    const egonNames = Object.keys(EGON_ICONS)
    expect(egonNames).toHaveLength(125)
    expect(new Set(egonNames).size).toBe(125)
    for (const name of egonNames) expect(ICONS[EGON_ICONS[name]]?.Icon).toBeDefined()
    expect(Object.values(EGON_CATALOG).every((icon) => !!icon.Icon)).toBe(true)
  })

  it('ne propose pas les icônes génériques dans les jeux d’icônes', () => {
    expect(SELECTABLE_ICONS).not.toContain('otherActor')
    expect(SELECTABLE_ICONS).not.toContain('otherObject')
    expect(SELECTABLE_ICONS).toHaveLength(126) // les 125 d'egon + « Données »
  })

  it('reprend le jeu d’icônes egon, complété des icônes utilisées', () => {
    const result = readEgon('commande.egn.svg', egonV3Svg())
    if (!result.ok) throw new Error(result.error)
    // Jeu egon : Person en acteur, Book en objet. Book sert aussi d'acteur : il rejoint les acteurs.
    expect(result.document.iconSet?.actors).toEqual(['person', 'group', 'book'])
    expect(result.document.iconSet?.workObjects).toEqual(['book', 'document', 'call'])
  })

  it('sans jeu egon, part du jeu par défaut', () => {
    const { document } = convert()
    expect(document.iconSet?.actors).toEqual(['person', 'group', 'system', 'book'])
  })
})
