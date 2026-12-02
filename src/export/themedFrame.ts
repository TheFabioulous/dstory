import { bakeArrowheads } from './arrowheads'
import { keepInImage, type ImageCaption, type ImageTheme } from './imageExport'
import { FACTOR_BADGE_CLASSES } from '../model/characteristics'

export type ThemedFrame = {
  document: Document
  /** Contenu de l'image : l'encart éventuel, puis le conteneur `.react-flow` de la copie. */
  root: HTMLElement
  /** Hauteur totale de l'image (encart compris). */
  height: number
  /** Couleur de fond du thème (celle du `body` Mantine). */
  background: string
  dispose: () => void
}

const nextFrame = (win: Window) =>
  new Promise<void>((resolve) => win.requestAnimationFrame(() => resolve()))

/**
 * Copie le viewport React Flow dans une iframe cachée qui a son propre thème : la page affichée ne
 * change pas (pas de clignotement). Les feuilles de style de la page sont recopiées ; le thème est
 * posé sur la racine de l'iframe (Mantine et Tailwind `dark:`) et sur le conteneur (React Flow).
 */
export async function renderInThemedFrame(
  viewport: HTMLElement,
  frame: { width: number; height: number; transform: string },
  theme: ImageTheme,
  caption: ImageCaption | null = null,
): Promise<ThemedFrame> {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('aria-hidden', 'true')
  iframe.tabIndex = -1
  iframe.width = String(frame.width)
  // Place pour un encart (sa hauteur réelle est mesurée une fois mis en page).
  iframe.height = String(frame.height + (caption ? 600 : 0))
  // Hors écran (et non masquée : une iframe invisible n'a pas de mise en page fiable).
  iframe.className = 'pointer-events-none fixed top-0 -left-[100000px] border-0'
  document.body.appendChild(iframe)

  const dispose = () => iframe.remove()
  try {
    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if (!doc || !win) throw new Error('iframe indisponible')
    doc.open()
    doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>')
    doc.close()

    // Mêmes styles que la page (balises <style> en dev, <link> en production).
    const loads: Promise<unknown>[] = []
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
      const copy = doc.importNode(node, true) as HTMLElement
      if (copy.tagName === 'LINK') {
        loads.push(new Promise((resolve) => copy.addEventListener('load', resolve, { once: true })))
      }
      doc.head.appendChild(copy)
    })
    await Promise.all(loads)

    doc.documentElement.setAttribute('data-mantine-color-scheme', theme)
    doc.body.className = 'm-0 bg-transparent'

    const root = doc.createElement('div')
    root.className = 'flex flex-col bg-transparent'
    root.setAttribute('style', `width:${frame.width}px`)
    if (caption) root.appendChild(captionElement(doc, caption))
    const diagram = doc.createElement('div')
    // bg-transparent : React Flow peint son propre fond sur `.react-flow` ; le fond de l'image est
    // ajouté séparément (ou omis s'il est transparent).
    diagram.className = `react-flow ${theme} relative shrink-0 overflow-hidden bg-transparent`
    diagram.setAttribute('style', `width:${frame.width}px;height:${frame.height}px`)
    root.appendChild(diagram)
    const clone = doc.importNode(viewport, true) as HTMLElement
    clone.style.transform = frame.transform
    // Retire ce qui n'a rien à faire dans l'image (poignées, redimensionnement…).
    clone.querySelectorAll<HTMLElement>('*').forEach((element) => {
      if (!keepInImage(element)) element.remove()
    })
    diagram.appendChild(clone)
    doc.body.appendChild(root)

    await doc.fonts?.ready
    await nextFrame(win)
    bakeArrowheads(root)
    splitWrappedText(root)
    await nextFrame(win)
    const background =
      win.getComputedStyle(doc.documentElement).getPropertyValue('--mantine-color-body').trim() ||
      (theme === 'dark' ? '#242424' : '#ffffff')
    return { document: doc, root, height: root.offsetHeight, background, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

/**
 * dom-to-svg écrit chaque nœud texte sur une seule ligne (compressée par `textLength`). Un texte
 * qui passe à la ligne (retour explicite ou retour automatique) est donc découpé : un `<span>` par
 * mot et un `<br>` par retour explicite, pour que chaque morceau garde sa position.
 */
export function splitWrappedText(root: HTMLElement) {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const wrapped: Text[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text
    if (!text.data.trim()) continue
    const range = doc.createRange()
    range.selectNodeContents(text)
    // getClientRects : plusieurs rectangles = texte renvoyé à la ligne (absent sous jsdom).
    const lines = range.getClientRects?.().length ?? 1
    if (text.data.includes('\n') || lines > 1) wrapped.push(text)
  }
  for (const text of wrapped) {
    const fragment = doc.createDocumentFragment()
    text.data.split('\n').forEach((line, index) => {
      if (index > 0) fragment.appendChild(doc.createElement('br'))
      for (const part of line.split(/(\s+)/)) {
        if (!part) continue
        if (/^\s+$/.test(part)) fragment.appendChild(doc.createTextNode(part))
        else {
          const word = doc.createElement('span')
          word.textContent = part
          fragment.appendChild(word)
        }
      }
    })
    text.replaceWith(fragment)
  }
}

/** Encart en haut de l'image : titre, pastilles des caractéristiques, début et fin. */
function captionElement(doc: Document, caption: ImageCaption) {
  const box = doc.createElement('div')
  box.className = 'flex flex-col gap-2 px-8 pt-6 pb-2 font-sans text-gray-800 dark:text-gray-100'
  const title = doc.createElement('div')
  title.className = 'text-xl font-semibold'
  title.textContent = caption.title
  box.appendChild(title)
  if (caption.badges.length) {
    const badges = doc.createElement('div')
    badges.className = 'flex flex-wrap gap-1.5'
    for (const badge of caption.badges) {
      const pill = doc.createElement('span')
      pill.className = `rounded-full px-2.5 py-0.5 text-xs font-semibold ${FACTOR_BADGE_CLASSES[badge.factor]}`
      pill.textContent = badge.label
      badges.appendChild(pill)
    }
    box.appendChild(badges)
  }
  for (const line of caption.lines) {
    const row = doc.createElement('div')
    row.className = 'text-sm'
    const label = doc.createElement('span')
    label.className = 'font-semibold'
    // Le libellé porte sa ponctuation (« Début : » / « Start: »).
    label.textContent = line.label
    row.append(label, doc.createTextNode(line.text))
    box.appendChild(row)
  }
  return box
}
