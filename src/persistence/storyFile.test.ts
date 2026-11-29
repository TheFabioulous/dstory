import { describe, expect, it } from 'vitest'
import { emptyDocument, parseDocument } from './document'
import { MAX_STORY_FILE_SIZE, fileNameFor, readStoryFile, serializeStory } from './storyFile'

const fileOf = (content: string, name = 'story.dstory.json') =>
  new File([content], name, { type: 'application/json' })

describe('fileNameFor', () => {
  it('produit un nom de fichier lisible', () => {
    expect(fileNameFor('Commande client')).toBe('commande-client.dstory.json')
    expect(fileNameFor('Réception & expédition (v2) !')).toBe('reception-expedition-v2.dstory.json')
    expect(fileNameFor('  ')).toBe('story.dstory.json')
  })
})

describe('readStoryFile', () => {
  it('lit une story valide (aller-retour fidèle)', async () => {
    const doc = emptyDocument('Commande')
    const result = await readStoryFile(fileOf(serializeStory(doc)))
    expect(result).toEqual({ ok: true, document: doc, repairs: [] })
    expect(parseDocument(JSON.parse(serializeStory(doc)))).toEqual(result)
  })

  it('refuse un JSON invalide et un fichier qui n’est pas une story', async () => {
    expect(await readStoryFile(fileOf('{'))).toEqual({
      ok: false,
      error: 'Fichier illisible : JSON invalide.',
    })
    expect(await readStoryFile(fileOf('{"format":"egon"}'))).toEqual({
      ok: false,
      error: 'Ce n’est pas un document dstory.',
    })
  })

  it('refuse un fichier trop volumineux sans le lire', async () => {
    const big = fileOf('{}')
    Object.defineProperty(big, 'size', { value: MAX_STORY_FILE_SIZE + 1 })
    const result = await readStoryFile(big)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('trop volumineux')
  })

  it('répare une liaison acteur → acteur', async () => {
    const doc = emptyDocument('Ancienne')
    doc.actors.push(
      { id: 'p', icon: 'person', label: 'Personne', x: 0, y: 0 },
      { id: 'g', icon: 'group', label: 'Groupe', x: 200, y: 0 },
    )
    doc.activities.push({ id: 'x', from: 'p', to: 'g', number: 1, label: '' })
    const result = await readStoryFile(fileOf(JSON.stringify(doc)))
    expect(result.ok && result.document.activities).toEqual([])
    expect(result.ok && result.repairs).toHaveLength(1)
  })
})
