import { describe, expect, it } from 'vitest'
import { emptyDocument } from './document'
import { decodeStory, encodeStory, sharedToken, shareUrl } from './shareLink'

const story = () => {
  const doc = emptyDocument('Commande client', new Date('2026-12-01T00:00:00.000Z'))
  return {
    ...doc,
    actors: [{ id: 'a', icon: 'person' as const, label: 'Client', x: 0, y: 0 }],
    workObjects: [{ id: 'd', icon: 'document' as const, label: 'Bon de commande', x: 200, y: 0 }],
    activities: [{ id: 'e', from: 'a', to: 'd', number: 1, label: 'remplit' }],
  }
}

describe('partage par lien', () => {
  it('fait l’aller-retour story → lien → story', async () => {
    const doc = story()
    const token = await encodeStory(doc)
    expect(token).toMatch(/^1\.[A-Za-z0-9_-]+$/)
    const url = shareUrl(token, { origin: 'https://dstory.example', pathname: '/' })
    expect(url).toBe(`https://dstory.example/#story=${token}`)
    const decoded = await decodeStory(sharedToken(new URL(url).hash)!)
    expect(decoded).toEqual({ ok: true, document: doc, repairs: [] })
  })

  it('compresse : le lien est plus court que le JSON', async () => {
    const doc = story()
    expect((await encodeStory(doc)).length).toBeLessThan(JSON.stringify(doc).length)
  })

  it('refuse un lien abîmé ou d’un autre format', async () => {
    const token = await encodeStory(story())
    const broken = await decodeStory(token.slice(0, -10))
    expect(broken).toEqual({ ok: false, error: 'Ce lien de partage est invalide ou incomplet.' })
    expect((await decodeStory('9.abc')).ok).toBe(false)
  })

  it('ne trouve une story que dans un fragment #story=', () => {
    expect(sharedToken('#story=1.abc')).toBe('1.abc')
    expect(sharedToken('#autre=1')).toBeNull()
    expect(sharedToken('')).toBeNull()
  })
})
