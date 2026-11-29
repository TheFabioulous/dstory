import { describe, expect, it } from 'vitest'
import { canConnect, nextNumber, numberFor } from './activities'
import type { DiagramEdge, DiagramNode, IconKey } from './types'

const node = (id: string, icon: IconKey): DiagramNode => ({
  id,
  type: 'element',
  position: { x: 0, y: 0 },
  data: { icon, label: id },
})
const edge = (number: number | null): DiagramEdge => ({
  id: crypto.randomUUID(),
  source: 'a',
  target: 'b',
  type: 'activity',
  data: { label: '', number },
})

const actor = node('actor', 'person')
const otherActor = node('other', 'system')
const doc = node('doc', 'document')
const mail = node('mail', 'mail')

describe('canConnect', () => {
  it('autorise acteur → objet et objet → acteur', () => {
    expect(canConnect(actor, doc)).toBe(true)
    expect(canConnect(doc, actor)).toBe(true)
  })

  it('refuse acteur → acteur, objet → objet, les boucles et les nœuds absents', () => {
    expect(canConnect(actor, otherActor)).toBe(false)
    expect(canConnect(doc, mail)).toBe(false)
    expect(canConnect(actor, actor)).toBe(false)
    expect(canConnect(actor, undefined)).toBe(false)
  })
})

describe('numérotation', () => {
  it('commence à 1 puis prend le max + 1 (numéros partagés compris)', () => {
    expect(nextNumber([])).toBe(1)
    expect(nextNumber([edge(1), edge(null), edge(3), edge(3)])).toBe(4)
  })

  it('numérote depuis un acteur, pas depuis un objet', () => {
    expect(numberFor(actor, [edge(1)])).toBe(2)
    expect(numberFor(doc, [edge(1)])).toBeNull()
  })
})
