import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { egonStory } from '../src/persistence/egon/fixtures'
import { commandeStory } from './fixtures'
import {
  activityLabels,
  annotations,
  dropFromPalette,
  elements,
  groups,
  importFile,
  openApp,
  openStories,
  storyTitle,
  waitSaved,
} from './helpers'

test.beforeEach(async ({ page }) => openApp(page))

/** Liste des stories du tiroir. */
const storyList = (page: Page) =>
  page.getByRole('dialog', { name: 'Stories' }).getByRole('list', { name: 'Stories enregistrées' })

async function renameStory(page: Page, title: string) {
  await storyTitle(page).click()
  const input = page.getByRole('textbox', { name: 'Titre de la story' })
  await input.fill(title)
  await input.press('Enter')
  await expect(storyTitle(page)).toHaveText(title)
}

async function storyMenu(page: Page, title: string, item: string | RegExp) {
  await page.getByRole('button', { name: `Actions pour ${title}` }).click()
  await page.getByRole('menuitem', { name: item }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

test('renomme la story ouverte et la retrouve dans la liste', async ({ page }) => {
  await renameStory(page, 'Livraison')
  await openStories(page)
  await expect(storyList(page).getByRole('button', { name: /^Livraison/ })).toBeVisible()
})

test('crée une story et passe de l’une à l’autre', async ({ page }) => {
  await renameStory(page, 'Première')
  await dropFromPalette(page, 'Personne', 300, 250)
  await waitSaved(page)

  const drawer = await openStories(page)
  await drawer.getByRole('button', { name: 'Nouvelle story' }).click()
  await expect(storyTitle(page)).toHaveText('Sans titre')
  await expect(elements(page)).toHaveCount(0)

  await openStories(page)
  await storyList(page)
    .getByRole('button', { name: /^Première/ })
    .click()
  await expect(storyTitle(page)).toHaveText('Première')
  await expect(elements(page)).toHaveCount(1)
})

test('duplique puis supprime une story (avec confirmation)', async ({ page }) => {
  await renameStory(page, 'Original')
  await openStories(page)
  await storyMenu(page, 'Original', 'Dupliquer')
  await expect(storyList(page).getByRole('button', { name: /^Copie de Original/ })).toBeVisible()

  await storyMenu(page, 'Copie de Original', 'Supprimer')
  const confirm = page.getByRole('dialog', { name: 'Supprimer la story ?' })
  await expect(confirm).toContainText('« Copie de Original » sera définitivement supprimée')
  await confirm.getByRole('button', { name: 'Supprimer' }).click()
  await expect(storyList(page).getByRole('button', { name: /^Copie de Original/ })).toHaveCount(0)
  await expect(storyList(page).getByRole('button', { name: /^Original/ })).toBeVisible()
})

test('range une story dans un dossier', async ({ page }) => {
  await renameStory(page, 'Rangée')
  const drawer = await openStories(page)
  await drawer.getByRole('button', { name: 'Nouveau dossier' }).click()
  const name = page.getByRole('textbox', { name: 'Nom du dossier' })
  await name.fill('Ventes')
  await name.press('Enter')

  await page.getByRole('button', { name: 'Actions pour Rangée' }).click()
  await page.getByRole('menuitem', { name: 'Déplacer vers' }).hover()
  await page.getByRole('menuitem', { name: 'Ventes' }).click()
  await expect(storyList(page).getByRole('button', { name: /^Rangée/ })).toHaveCount(0)

  const folders = drawer.getByRole('list', { name: 'Dossiers' })
  await expect(folders.getByRole('button', { name: /^Ventes/ })).toContainText('1 story')
  await folders.getByRole('button', { name: /^Ventes/ }).click()
  await expect(storyList(page).getByRole('button', { name: /^Rangée/ })).toBeVisible()
  // Le dossier de la story ouverte apparaît dans l'en-tête.
  await expect(page.getByRole('button', { name: /^Dossier Ventes/ })).toBeVisible()
})

test('importe une story DStory, puis gère le conflit à la réimportation', async ({ page }) => {
  await importFile(page, 'commande.dstory.json', commandeStory())
  await expect(storyTitle(page)).toHaveText('Commande de matériel')
  await expect(elements(page)).toHaveCount(4)
  await expect(activityLabels(page)).toHaveText(['passe', 'valide', 'envoie'])
  await expect(groups(page)).toContainText('Boutique')
  await expect(annotations(page)).toHaveText('Sous 48 h')

  await importFile(page, 'commande.dstory.json', commandeStory())
  const conflict = page.getByRole('dialog', { name: 'Cette story existe déjà' })
  await conflict.getByRole('button', { name: 'Garder les deux' }).click()
  await openStories(page)
  await expect(storyList(page).getByRole('button', { name: /^Commande de matériel/ })).toHaveCount(
    2,
  )
})

test('refuse un fichier qui n’est pas une story', async ({ page }) => {
  await importFile(page, 'faux.json', { hello: 'world' })
  await expect(
    page.getByRole('alert').filter({ hasText: 'Import / export impossible' }),
  ).toBeVisible()
})

test('importe une story egon et signale ce qui n’est pas repris', async ({ page }) => {
  await importFile(page, 'commande.egn', egonStory)
  await expect(storyTitle(page)).toHaveText(/Commande en ligne/)
  await expect(elements(page).first()).toBeVisible()
  await expect(page.getByText('Import egon : à savoir')).toBeVisible()
  await expect(page.getByText(/Couleurs des liaisons non reprises/)).toBeVisible()
})

test('exporte la story en fichier et la réimporte à l’identique', async ({ page }) => {
  await importFile(page, 'commande.dstory.json', commandeStory())
  await expect(storyTitle(page)).toHaveText('Commande de matériel')
  await openStories(page)
  const download = page.waitForEvent('download')
  await storyMenu(page, 'Commande de matériel', 'Exporter')
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.dstory\.json$/)
  const doc = JSON.parse(await readFile((await file.path())!, 'utf8'))
  expect(doc).toMatchObject({
    format: 'dstory',
    title: 'Commande de matériel',
    characteristics: { granularity: 'coarse', start: 'Le client a besoin de matériel.' },
  })
  expect(doc.activities).toHaveLength(3)
  expect(doc.annotations[0]).toMatchObject({ text: 'Sous 48 h', color: 'violet' })
})

test('sauvegarde toute la bibliothèque et la restaure par fusion', async ({ page, browser }) => {
  await renameStory(page, 'Alpha')
  await importFile(page, 'commande.dstory.json', commandeStory())
  await expect(storyTitle(page)).toHaveText('Commande de matériel')

  const drawer = await openStories(page)
  const download = page.waitForEvent('download')
  await drawer.getByRole('button', { name: 'Sauvegarder la bibliothèque' }).click()
  const backup = await readFile((await (await download).path())!, 'utf8')
  await expect(drawer.getByText(/Dernière sauvegarde/)).toBeVisible()

  // Restauration dans un navigateur neuf (bibliothèque vide).
  const other = await browser.newPage({ locale: 'fr-FR' })
  await openApp(other)
  await importFile(other, 'bibliotheque.json', backup)
  await expect(other.getByRole('alert').filter({ hasText: 'Bibliothèque restaurée' })).toBeVisible()
  await expect(storyList(other).getByRole('button', { name: /^Alpha/ })).toBeVisible()
  await expect(
    storyList(other).getByRole('button', { name: /^Commande de matériel/ }),
  ).toBeVisible()
  await other.close()
})
