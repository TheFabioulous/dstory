import { describe, expect, it } from 'vitest'
import { IMAGE_MAX_SIDE, imageFileName, imageFrame, keepInImage, unionRect } from './imageExport'

const element = (...classes: string[]) => {
  const node = document.createElement('div')
  node.classList.add(...classes)
  return node
}

describe('imageExport', () => {
  it('nomme le fichier d’après le titre', () => {
    expect(imageFileName('Réception client', 'png')).toBe('reception-client.png')
    expect(imageFileName('', 'svg')).toBe('story.svg')
  })

  it('cadre le contenu avec une marge, à l’échelle 1', () => {
    expect(imageFrame({ x: -100, y: 50, width: 400, height: 200 }, 32)).toEqual({
      width: 464,
      height: 264,
      transform: 'translate(132px, -18px) scale(1)',
    })
  })

  it('réduit un très grand diagramme pour rester sous la taille maximale', () => {
    const frame = imageFrame({ x: 0, y: 0, width: IMAGE_MAX_SIDE * 2, height: 100 }, 0)
    expect(frame.width).toBe(IMAGE_MAX_SIDE)
    expect(frame.transform).toBe('translate(0px, 0px) scale(0.5)')
  })

  it('calcule le contour de plusieurs rectangles', () => {
    expect(
      unionRect([
        { x: 0, y: 0, width: 10, height: 10 },
        { x: -5, y: 20, width: 10, height: 5 },
      ]),
    ).toEqual({ x: -5, y: 0, width: 15, height: 25 })
    expect(unionRect([])).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  })

  it('exclut poignées, redimensionnement et barre d’outils, garde le reste', () => {
    expect(keepInImage(element('react-flow__handle', 'source'))).toBe(false)
    expect(keepInImage(element('react-flow__resize-control', 'handle'))).toBe(false)
    expect(keepInImage(element('react-flow__node-toolbar'))).toBe(false)
    expect(keepInImage(element('react-flow__node'))).toBe(true)
  })
})
