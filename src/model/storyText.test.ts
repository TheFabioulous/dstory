import { describe, expect, it } from 'vitest'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
} from './factories'
import {
  asSentence,
  storyGlossary,
  storyGroups,
  storyNotes,
  storySteps,
  storyText,
} from './storyText'
import type { IconKey } from './types'

const actor = (id: string, label = id, icon: IconKey = 'person') =>
  createElementNode(id, { x: 0, y: 0 }, { kind: 'actor', icon, label })
const object = (id: string, label = id, icon: IconKey = 'document') =>
  createElementNode(id, { x: 0, y: 0 }, { kind: 'workObject', icon, label })
const activity = (id: string, from: string, to: string, number: number | null, label: string) =>
  createActivityEdge(id, from, to, { label, number })

const nodes = [
  actor('client', 'client'),
  actor('vendeur', 'Vendeur'),
  object('commande', 'Commande'),
  object('facture', 'Facture'),
  object('sans', ''),
]

describe('asSentence', () => {
  it('majuscule initiale et point final, sans doubler la ponctuation', () => {
    expect(asSentence(['client', 'passe', 'Commande'])).toBe('Client passe Commande.')
    expect(asSentence(['Qui', 'valide ?'])).toBe('Qui valide ?')
    expect(asSentence([' ', ''])).toBe('')
  })
})

describe('storySteps', () => {
  it('une phrase par activité numérotée, prolongée par les activités objet → acteur', () => {
    const edges = [
      activity('a2', 'vendeur', 'facture', 3, 'envoie'),
      activity('a1', 'client', 'commande', 1, 'passe'),
      activity('a1b', 'commande', 'vendeur', null, 'à'),
    ]
    expect(storySteps(nodes, edges)).toEqual([
      { step: 1, sentences: ['Client passe Commande à Vendeur.'] },
      // Numérotation du replay : 1, 3 → étapes 1, 2.
      { step: 2, sentences: ['Vendeur envoie Facture.'] },
    ])
  })

  it('regroupe les activités de même numéro, signale le verbe manquant, nomme par l’icône', () => {
    const edges = [
      activity('a', 'client', 'commande', 1, 'remplit'),
      activity('b', 'vendeur', 'sans', 1, ''),
    ]
    expect(storySteps(nodes, edges)).toEqual([
      { step: 1, sentences: ['Client remplit Commande.', 'Vendeur … Document.'] },
    ])
  })

  it('une activité objet → acteur isolée forme sa propre phrase', () => {
    const edges = [
      activity('a', 'client', 'commande', 1, 'passe'),
      activity('b', 'facture', 'client', null, 'arrive chez'),
    ]
    expect(storySteps(nodes, edges)).toEqual([
      { step: 1, sentences: ['Client passe Commande.', 'Facture arrive chez client.'] },
    ])
  })

  it('rien à raconter sans activité', () => {
    expect(storySteps(nodes, [])).toEqual([])
  })
})

describe('storyText', () => {
  const input = {
    title: 'Commande',
    characteristics: {
      granularity: 'coarse' as const,
      purity: 'pure' as const,
      start: 'Le client a besoin de matériel.',
      end: 'Le matériel est livré.',
    },
    steps: [
      { step: 1, sentences: ['Client passe Commande.'] },
      { step: 2, sentences: ['Vendeur valide Commande.', 'Vendeur envoie Facture.'] },
    ],
  }

  it('en Markdown', () => {
    expect(storyText(input, true)).toBe(
      [
        '# Commande',
        '',
        '**Granularité** : Grossière · **Pureté** : Pure',
        '',
        '**Début** : Le client a besoin de matériel.',
        '',
        '1. Client passe Commande.',
        '2. Vendeur valide Commande. Vendeur envoie Facture.',
        '',
        '**Fin** : Le matériel est livré.',
        '',
      ].join('\n'),
    )
  })

  it('en texte brut, et un titre vide devient « Sans titre »', () => {
    expect(storyText({ title: ' ', steps: input.steps }, false)).toBe(
      [
        'Sans titre',
        '',
        '1. Client passe Commande.',
        '2. Vendeur valide Commande. Vendeur envoie Facture.',
        '',
      ].join('\n'),
    )
    expect(storyText(input, false)).toContain('Granularité : Grossière\nPureté : Pure')
  })
})

describe('dictionnaire et définitions', () => {
  it('donne à chaque entrée sa définition, et l’ajoute au texte', () => {
    const glossary = storyGlossary(nodes, { commande: 'Demande d’achat du client.' })
    expect(glossary.workObjects[0]).toEqual({
      name: 'Commande',
      icon: 'document',
      definition: 'Demande d’achat du client.',
    })
    const steps = [{ step: 1, sentences: ['Client passe Commande.'] }]
    expect(storyText({ title: 'T', steps, glossary }, true)).toBe(
      [
        '# T',
        '',
        '1. Client passe Commande.',
        '',
        '## Dictionnaire',
        '',
        '- **Commande** : Demande d’achat du client.',
        '',
      ].join('\n'),
    )
    expect(storyText({ title: 'T', steps, glossary }, false)).toContain(
      'Dictionnaire\nCommande : Demande d’achat du client.',
    )
    // Sans définition, pas de section.
    expect(storyText({ title: 'T', steps, glossary: storyGlossary(nodes) }, true)).not.toContain(
      'Dictionnaire',
    )
  })
})

describe('storyGlossary', () => {
  it('acteurs et objets triés par nom, sans doublon, avec icône et couleur', () => {
    const copy = actor('client2', 'Client')
    const colored = createElementNode(
      'erp',
      { x: 0, y: 0 },
      { kind: 'actor', icon: 'system', label: 'ERP', color: 'blue' },
    )
    expect(storyGlossary([...nodes, copy, colored])).toEqual({
      actors: [
        { name: 'client', icon: 'person' },
        { name: 'ERP', icon: 'system', color: 'blue' },
        { name: 'Vendeur', icon: 'person' },
      ],
      workObjects: [
        { name: 'Commande', icon: 'document' },
        { name: 'Document', icon: 'document' },
        { name: 'Facture', icon: 'document' },
      ],
    })
  })
})

describe('groupes et notes', () => {
  // Éléments en (0, 0) : dans le cadre « Boutique », pas dans le cadre vide.
  const boutique = createGroupNode('g1', { x: -50, y: -50, width: 100, height: 100 }, 'Boutique')
  const vide = createGroupNode('g2', { x: 500, y: 500, width: 100, height: 100 }, ' ')
  const libre = createAnnotationNode('n1', { x: 0, y: 0 }, 'À revoir\n  avec le métier')
  const reliee = createAnnotationNode('n2', { x: 0, y: 0 }, 'Sous 48 h')
  const all = [...nodes, boutique, vide, libre, reliee]
  const links = [
    createAssociationEdge('as1', 'n2', 'facture'),
    createAssociationEdge('as2', 'g1', 'n2'),
  ]

  it('liste les groupes et leurs membres, triés', () => {
    expect(storyGroups(all)).toEqual([
      { name: 'Boutique', members: ['client', 'Commande', 'Document', 'Facture', 'Vendeur'] },
      { name: 'Groupe', members: [] },
    ])
  })

  it('liste les annotations, avec ce qu’elles commentent', () => {
    expect(storyNotes(all, links)).toEqual([
      { about: [], text: 'À revoir avec le métier' },
      { about: ['Facture', 'Boutique'], text: 'Sous 48 h' },
    ])
  })

  it('les ajoute au texte, avec le schéma en Markdown seulement', () => {
    const input = {
      title: 'T',
      steps: [],
      groups: storyGroups(all),
      notes: storyNotes(all, links),
      diagram: 'data:image/png;base64,AAAA',
    }
    expect(storyText(input, true)).toBe(
      [
        '# T',
        '',
        '![Schéma](data:image/png;base64,AAAA)',
        '',
        '## Groupes',
        '',
        '- **Boutique** : client, Commande, Document, Facture, Vendeur',
        '- **Groupe**',
        '',
        '## Notes',
        '',
        '- À revoir avec le métier',
        '- **Facture, Boutique** : Sous 48 h',
        '',
      ].join('\n'),
    )
    expect(storyText(input, false)).toBe(
      [
        'T',
        '',
        'Groupes',
        'Boutique : client, Commande, Document, Facture, Vendeur',
        'Groupe',
        '',
        'Notes',
        'À revoir avec le métier',
        'Facture, Boutique : Sous 48 h',
        '',
      ].join('\n'),
    )
  })
})
