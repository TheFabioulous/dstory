import { describe, expect, it } from 'vitest'
import { cleanCharacteristics, factorValues, hasCharacteristics } from './characteristics'

describe('caractéristiques', () => {
  it('retire les valeurs vides et les espaces superflus', () => {
    expect(
      cleanCharacteristics({ granularity: 'coarse', start: '  Le client commande.  ', end: ' ' }),
    ).toEqual({ granularity: 'coarse', start: 'Le client commande.' })
    expect(hasCharacteristics({ start: '   ' })).toBe(false)
    expect(hasCharacteristics(undefined)).toBe(false)
  })

  it('liste les facteurs renseignés dans l’ordre d’affichage', () => {
    expect(factorValues({ purity: 'pure', granularity: 'fine' })).toEqual([
      ['granularity', 'fine'],
      ['purity', 'pure'],
    ])
  })
})
