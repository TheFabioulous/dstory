import { expect, type Locator, type Page } from '@playwright/test'

/** Ouvre l'appli sur une bibliothèque vide (chaque test a son propre contexte, donc son stockage). */
export async function openApp(page: Page) {
  await page.goto('/')
  await expect(canvas(page)).toBeVisible()
}

export const canvas = (page: Page) => page.getByTestId('canvas')
export const elements = (page: Page) => page.getByTestId('element-node')
export const annotations = (page: Page) => page.getByTestId('annotation-node')
export const groups = (page: Page) => page.getByTestId('group-node')
export const activityLabels = (page: Page) => page.getByTestId('activity-label')
export const activityNumbers = (page: Page) => page.getByTestId('activity-number')

/** Élément du diagramme par son libellé affiché. */
export const element = (page: Page, label: string) =>
  elements(page).filter({ has: page.getByText(label, { exact: true }) })

/** Bouton de la palette (acteur, objet de travail, outil). */
export const paletteItem = (page: Page, label: string) =>
  page
    .getByRole('navigation', { name: 'Palette' })
    .getByRole('button', { name: label, exact: true })

/** Glisse un élément de la palette sur le canvas, au point (x, y) du canvas. */
export async function dropFromPalette(page: Page, label: string, x: number, y: number) {
  await paletteItem(page, label).dragTo(canvas(page), { targetPosition: { x, y } })
}

/** Renomme un élément : double-clic, saisie, Entrée. */
export async function renameElement(page: Page, node: Locator, label: string) {
  await node.dblclick()
  const input = page.getByRole('textbox', { name: 'Libellé' })
  await input.fill(label)
  await input.press('Enter')
}

/** Relie deux éléments avec le bouton « Connecter », puis saisit le verbe de l'activité. */
export async function connect(page: Page, from: Locator, to: Locator, verb: string) {
  await from.click()
  await page.getByRole('button', { name: 'Connecter' }).click()
  await to.click()
  const input = page.getByRole('textbox', { name: 'Activité' })
  await input.fill(verb)
  await input.press('Enter')
}

/** Ouvre le tiroir des stories. */
export async function openStories(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Stories' }).click()
  const drawer = page.getByRole('dialog', { name: 'Stories' })
  await expect(drawer).toBeVisible()
  return drawer
}

/** Importe un fichier par le bouton « Importer » du tiroir des stories. */
export async function importFile(page: Page, name: string, content: string | object) {
  const drawer = await openStories(page)
  const chooser = page.waitForEvent('filechooser')
  await drawer.getByRole('button', { name: /^Importer/ }).click()
  const text = typeof content === 'string' ? content : JSON.stringify(content)
  await (
    await chooser
  ).setFiles({
    name,
    mimeType: name.endsWith('.svg') ? 'image/svg+xml' : 'application/json',
    buffer: Buffer.from(text),
  })
}

/** Titre de la story ouverte, dans l'en-tête. */
export const storyTitle = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: 'Renommer la story' })

/** Attend l'enregistrement automatique (indicateur « Enregistré »). */
export async function waitSaved(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: 'Enregistré' })).toBeVisible()
}
