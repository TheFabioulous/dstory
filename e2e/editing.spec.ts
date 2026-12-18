import { expect, test } from '@playwright/test'
import {
  activityLabels,
  activityNumbers,
  annotations,
  canvas,
  connect,
  dropFromPalette,
  element,
  elements,
  groups,
  openApp,
  renameElement,
  waitSaved,
} from './helpers'

test.beforeEach(async ({ page }) => openApp(page))

test('construit une story : éléments, libellés, activités numérotées', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Document', 500, 250)
  await dropFromPalette(page, 'Système', 800, 250)
  await expect(elements(page)).toHaveCount(3)

  await renameElement(page, elements(page).nth(0), 'Client')
  await renameElement(page, elements(page).nth(1), 'Commande')
  await renameElement(page, elements(page).nth(2), 'ERP')

  await connect(page, element(page, 'Client'), element(page, 'Commande'), 'passe')
  await connect(page, element(page, 'ERP'), element(page, 'Commande'), 'enregistre')

  await expect(activityLabels(page)).toHaveText(['passe', 'enregistre'])
  await expect(activityNumbers(page)).toHaveText(['1', '2'])

  // Tout est conservé au rechargement (enregistrement automatique).
  await waitSaved(page)
  await page.reload()
  await expect(elements(page)).toHaveCount(3)
  await expect(activityLabels(page)).toHaveText(['passe', 'enregistre'])
})

test('refuse une activité entre deux acteurs', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Système', 600, 250)
  await elements(page).nth(0).click()
  await page.getByRole('button', { name: 'Connecter' }).click()
  await elements(page).nth(1).click()
  await expect(activityLabels(page)).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Activité' })).toHaveCount(0)
})

test('modifie le verbe et le numéro d’une activité au double-clic', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Document', 600, 250)
  await connect(page, elements(page).nth(0), elements(page).nth(1), 'écrit')

  await activityLabels(page).dblclick()
  await page.getByRole('textbox', { name: 'Numéro' }).fill('4')
  const verb = page.getByRole('textbox', { name: 'Activité' })
  await verb.fill('relit')
  await verb.press('Enter')
  await expect(activityLabels(page)).toHaveText('relit')
  await expect(activityNumbers(page)).toHaveText('4')
})

test('annule et rétablit (boutons et raccourcis)', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Document', 600, 250)
  await expect(elements(page)).toHaveCount(2)

  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(elements(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Rétablir' }).click()
  await expect(elements(page)).toHaveCount(2)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(elements(page)).toHaveCount(1)
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(elements(page)).toHaveCount(2)
})

test('supprime la sélection avec Suppr, l’activité liée part avec', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Document', 600, 250)
  await connect(page, elements(page).nth(0), elements(page).nth(1), 'lit')
  await expect(activityLabels(page)).toHaveCount(1)

  await elements(page).nth(1).click()
  await page.keyboard.press('Delete')
  await expect(elements(page)).toHaveCount(1)
  await expect(activityLabels(page)).toHaveCount(0)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(elements(page)).toHaveCount(2)
  await expect(activityLabels(page)).toHaveCount(1)
})

test('duplique la sélection (⌘D)', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 300, 250)
  await renameElement(page, elements(page).first(), 'Client')
  await element(page, 'Client').click()
  await page.keyboard.press('ControlOrMeta+d')
  await expect(element(page, 'Client')).toHaveCount(2)
})

test('change l’icône d’un élément', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 300, 250)
  await elements(page).first().click()
  await page.getByRole('button', { name: 'Changer l’icône' }).click()
  await page.getByRole('textbox', { name: 'Rechercher une icône' }).fill('Système')
  await page.getByRole('button', { name: 'Système', exact: true }).last().click()
  await expect(elements(page).first()).toContainText('Système')
})

test('ajoute une annotation reliée à un élément', async ({ page }) => {
  await dropFromPalette(page, 'Document', 300, 300)
  await dropFromPalette(page, 'Annotation', 600, 150)
  await expect(annotations(page)).toHaveCount(1)

  await annotations(page).dblclick()
  const text = page.getByRole('textbox', { name: 'Texte de l’annotation' })
  await text.fill('À valider')
  await text.press('ControlOrMeta+Enter')
  await expect(annotations(page)).toHaveText('À valider')

  // On relie depuis l'élément (l'annotation n'a pas de bouton « Connecter »).
  await elements(page).first().click()
  await page.getByRole('button', { name: 'Connecter' }).click()
  await annotations(page).click()
  await expect(page.locator('.react-flow__edge-association')).toHaveCount(1)
})

test('trace un cadre de groupe et le renomme', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 300, 300)
  await paletteItem(page).click()
  const area = page.getByTestId('frame-drawer')
  await expect(area).toBeVisible()
  const box = (await canvas(page).boundingBox())!
  await page.mouse.move(box.x + 150, box.y + 150)
  await page.mouse.down()
  await page.mouse.move(box.x + 450, box.y + 450, { steps: 5 })
  await page.mouse.up()
  await expect(groups(page)).toHaveCount(1)

  await groups(page).getByText('Groupe').dblclick()
  const name = page.getByRole('textbox', { name: 'Nom du groupe' })
  await name.fill('Boutique')
  await name.press('Enter')
  await expect(groups(page)).toContainText('Boutique')
})

test('Échap annule le mode « connecter »', async ({ page }) => {
  await dropFromPalette(page, 'Personne', 200, 250)
  await dropFromPalette(page, 'Document', 600, 250)
  await elements(page).nth(0).click()
  await page.getByRole('button', { name: 'Connecter' }).click()
  await expect(page.getByText('Cliquez sur l’élément cible')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Cliquez sur l’élément cible')).toHaveCount(0)
  await elements(page).nth(1).click()
  await expect(activityLabels(page)).toHaveCount(0)
})

const paletteItem = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: /^Cadre de groupe/ })
