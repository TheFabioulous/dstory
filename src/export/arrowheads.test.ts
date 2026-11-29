import { describe, expect, it } from 'vitest'
import { arrowheadPoints, markerGeometry, parsePoints } from './arrowheads'

// Marqueur React Flow « arrowclosed » 18×18 sur une viewBox de 20 : 0,9 px par unité.
const reactFlowMarker = () => {
  const svg = new DOMParser().parseFromString(
    '<svg xmlns="http://www.w3.org/2000/svg"><marker id="m" markerWidth="18" markerHeight="18" ' +
      'viewBox="-10 -10 20 20" refX="0" refY="0"><polyline points="-5,-4 0,0 -5,4 -5,-4"/></marker></svg>',
    'image/svg+xml',
  )
  return svg.querySelector('marker')!
}

const round = (points: { x: number; y: number }[]) =>
  points.map((p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }))

describe('arrowheads', () => {
  it('lit la géométrie d’un marqueur React Flow', () => {
    expect(markerGeometry(reactFlowMarker())).toEqual({
      points: [
        { x: -5, y: -4 },
        { x: 0, y: 0 },
        { x: -5, y: 4 },
        { x: -5, y: -4 },
      ],
      scale: 0.9,
      refX: 0,
      refY: 0,
    })
  })

  it('pose la pointe au bout du trait, orientée vers la droite', () => {
    const geometry = markerGeometry(reactFlowMarker())!
    expect(round(arrowheadPoints({ x: 100, y: 50 }, { x: 99, y: 50 }, geometry, 1))).toEqual([
      { x: 95.5, y: 46.4 },
      { x: 100, y: 50 },
      { x: 95.5, y: 53.6 },
      { x: 95.5, y: 46.4 },
    ])
  })

  it('suit la direction du trait (vers le bas) et sa largeur', () => {
    const geometry = markerGeometry(reactFlowMarker())!
    expect(round(arrowheadPoints({ x: 0, y: 100 }, { x: 0, y: 99 }, geometry, 2))).toEqual([
      { x: 7.2, y: 91 },
      { x: 0, y: 100 },
      { x: -7.2, y: 91 },
      { x: 7.2, y: 91 },
    ])
  })

  it('analyse une liste de points', () => {
    expect(parsePoints('1,2 3.5,-4')).toEqual([
      { x: 1, y: 2 },
      { x: 3.5, y: -4 },
    ])
  })
})
