import { describe, expect, it } from 'vitest'
import { definitionKey, definitionOf, withDefinition } from './definitions'

describe('définitions', () => {
  it('une par nom, sans tenir compte de la casse ni des espaces autour', () => {
    expect(definitionKey('  Commande ')).toBe('commande')
    const definitions = withDefinition(undefined, 'Commande', '  Demande d’achat. ')
    expect(definitions).toEqual({ commande: 'Demande d’achat.' })
    expect(definitionOf(definitions, 'COMMANDE ')).toBe('Demande d’achat.')
    expect(definitionOf(definitions, 'Facture')).toBeUndefined()
  })

  it('remplace, et retire une définition vide', () => {
    const definitions = withDefinition({ commande: 'A', facture: 'B' }, 'commande', 'C')
    expect(definitions).toEqual({ commande: 'C', facture: 'B' })
    expect(withDefinition(definitions, 'Facture', '  ')).toEqual({ commande: 'C' })
    expect(withDefinition({}, '  ', 'Sans nom')).toEqual({})
  })
})
