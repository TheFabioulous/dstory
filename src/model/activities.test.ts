import { describe, expect, it } from 'vitest'
import { canConnect, linkKind, nextNumber, numberFor } from './activities'
import { createAnnotationNode, createAssociationEdge, createGroupNode } from './factories'
import type { DiagramEdge, DiagramElement, IconKey } from './types'

const kindFor = (icon: IconKey) =>
  ['person', 'group', 'system'].includes(icon) ? ('actor' as const) : ('workObject' as const)
const node = (id: string, icon: IconKey): DiagramElement => ({
  id,
  type: 'element',
  position: { x: 0, y: 0 },
  data: { kind: kindFor(icon), icon, label: id },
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

describe('linkKind', () => {
  const note = createAnnotationNode('note', { x: 0, y: 0 }, 'Note')
  const otherNote = createAnnotationNode('note2', { x: 0, y: 0 }, 'Note')
  const frame = createGroupNode('frame', { x: 0, y: 0, width: 100, height: 100 }, 'Groupe')

  it('activité entre acteur et objet, association entre annotation et élément ou groupe', () => {
    expect(linkKind(actor, doc)).toBe('activity')
    expect(linkKind(note, actor)).toBe('association')
    expect(linkKind(doc, note)).toBe('association')
    expect(linkKind(note, frame)).toBe('association')
  })

  it('refuse tout le reste', () => {
    expect(linkKind(actor, otherActor)).toBeNull()
    expect(linkKind(doc, mail)).toBeNull()
    expect(linkKind(frame, actor)).toBeNull()
    expect(linkKind(note, otherNote)).toBeNull()
    expect(linkKind(note, note)).toBeNull()
    expect(linkKind(frame, frame)).toBeNull()
  })

  it('les associations ne comptent pas dans la numérotation', () => {
    expect(nextNumber([edge(2), createAssociationEdge('a', 'note', 'actor')])).toBe(3)
  })
})
