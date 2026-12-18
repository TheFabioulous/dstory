import { expect, test } from '@playwright/test'
import {
  activityLabels,
  annotations,
  canvas,
  connect,
  dropFromPalette,
  elements,
  groups,
  openApp,
  renameElement,
} from './helpers'

test.beforeEach(async ({ page }) => openApp(page))

test.describe('couleurs', () => {
  test('colore un élément, puis retire sa couleur', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 300, 250)
    const icon = elements(page).first().locator('svg').first()
    await elements(page).first().click()
    await page.getByRole('button', { name: 'Couleur', exact: true }).click()
    await page.getByRole('button', { name: 'Rouge' }).click()
    await expect(icon).toHaveClass(/text-red-600/)

    await page.getByRole('button', { name: 'Couleur', exact: true }).click()
    await page.getByRole('button', { name: 'Aucune couleur' }).click()
    await expect(icon).not.toHaveClass(/text-red-600/)
  })

  test('colore une annotation et sa liaison', async ({ page }) => {
    await dropFromPalette(page, 'Document', 300, 300)
    await dropFromPalette(page, 'Annotation', 600, 150)
    await elements(page).first().click()
    await page.getByRole('button', { name: 'Connecter' }).click()
    await annotations(page).click()

    await annotations(page).click()
    await page.getByRole('button', { name: 'Couleur', exact: true }).click()
    await page.getByRole('button', { name: 'Violet' }).click()
    await expect(annotations(page)).toHaveClass(/border-violet-500/)
    await expect(page.locator('.react-flow__edge-association path').first()).toHaveClass(
      /stroke-violet-600/,
    )
  })

  test('colore une activité (trait et pastille)', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 200, 250)
    await dropFromPalette(page, 'Document', 600, 250)
    await connect(page, elements(page).nth(0), elements(page).nth(1), 'lit')
    await activityLabels(page).click()
    await page.getByRole('button', { name: 'Couleur', exact: true }).click()
    await page.getByRole('button', { name: 'Vert' }).click()
    await expect(page.locator('.react-flow__edge-activity path').first()).toHaveClass(
      /stroke-green-600/,
    )
  })

  test('colore toute une sélection en une fois, annulable', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 200, 250)
    await dropFromPalette(page, 'Document', 500, 250)
    await dropFromPalette(page, 'Annotation', 800, 250)
    await elements(page).nth(0).click()
    await elements(page)
      .nth(1)
      .click({ modifiers: ['ControlOrMeta'] })
    await annotations(page).click({ modifiers: ['ControlOrMeta'] })

    await page.getByRole('button', { name: 'Couleur', exact: true }).click()
    await page.getByRole('button', { name: 'Orange' }).click()
    for (const node of await elements(page).all()) {
      await expect(node.locator('svg').first()).toHaveClass(/text-orange-600/)
    }
    await expect(annotations(page)).toHaveClass(/border-orange-500/)

    await page.keyboard.press('Escape')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(annotations(page)).not.toHaveClass(/border-orange-500/)
    await expect(elements(page).nth(0).locator('svg').first()).not.toHaveClass(/text-orange-600/)
  })
})

test.describe('sélection multiple', () => {
  test('aligne les éléments en haut', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 200, 150)
    await dropFromPalette(page, 'Document', 500, 350)
    await elements(page).nth(0).click()
    await elements(page)
      .nth(1)
      .click({ modifiers: ['ControlOrMeta'] })
    await page.getByRole('button', { name: 'Aligner / répartir' }).click()
    await page.getByRole('menuitem', { name: 'Aligner en haut' }).click()

    const [a, b] = await Promise.all([
      elements(page).nth(0).boundingBox(),
      elements(page).nth(1).boundingBox(),
    ])
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2)
  })

  test('encadre la sélection dans un groupe', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 200, 250)
    await dropFromPalette(page, 'Document', 500, 250)
    await elements(page).nth(0).click()
    await elements(page)
      .nth(1)
      .click({ modifiers: ['ControlOrMeta'] })
    await page.getByRole('button', { name: 'Encadrer dans un groupe' }).click()
    await expect(groups(page)).toHaveCount(1)
  })

  test('sélectionne au lasso (Maj + glisser)', async ({ page }) => {
    await dropFromPalette(page, 'Personne', 200, 250)
    await dropFromPalette(page, 'Document', 400, 250)
    const box = (await canvas(page).boundingBox())!
    await page.keyboard.down('Shift')
    await page.mouse.move(box.x + 100, box.y + 150)
    await page.mouse.down()
    await page.mouse.move(box.x + 500, box.y + 350, { steps: 5 })
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await expect(page.getByRole('button', { name: 'Aligner / répartir' })).toBeVisible()
  })
})

test('copie et colle la sélection', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await dropFromPalette(page, 'Personne', 300, 250)
  await renameElement(page, elements(page).first(), 'Client')
  await elements(page).first().click()
  await page.keyboard.press('ControlOrMeta+c')
  await page.keyboard.press('ControlOrMeta+v')
  await expect(elements(page)).toHaveCount(2)
  await expect(elements(page).nth(1)).toContainText('Client')
})

test('crée un élément relié en lâchant une flèche dans le vide', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 250, 300)
  const node = elements(page).first()
  await node.hover()
  const handle = page.locator('.react-flow__node .react-flow__handle-right').first()
  const start = (await handle.boundingBox())!
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(start.x + 300, start.y + 20, { steps: 10 })
  await page.mouse.up()

  // L'élément opposé à un acteur est un objet de travail : on choisit son icône.
  await page.getByRole('dialog').getByRole('button', { name: 'Document', exact: true }).click()
  await expect(elements(page)).toHaveCount(2)
  await expect(elements(page).nth(1)).toContainText('Document')
  await expect(page.getByRole('textbox', { name: 'Activité' })).toBeVisible()
})
