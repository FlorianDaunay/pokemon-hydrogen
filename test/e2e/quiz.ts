/** Questionnaire du premier Pokemon : premiere reponse partout, puis l'espece voulue si on la nomme. */
import type { Page } from 'playwright-core';

export async function quiz(page: Page, starter?: string): Promise<void> {
  // Apres une capture, la fiche du Pokemon propose un surnom : les essais la referment.
  await page.addLocatorHandler(page.locator('.battle > .catch'), async () => { await page.locator('.battle > .catch').getByRole('button', { name: 'Non merci' }).click(); });
  while (await page.locator('.quiz .answers button').count()) await page.locator('.quiz .answers button').first().click();
  if (!starter) return;
  for (let i = 0; i < 12 && !(await page.locator('.trio').getByText(starter, { exact: true }).count()); i++) await page.getByRole('button', { name: "En voir d'autres" }).click();
  await page.locator('.trio').getByText(starter, { exact: true }).click();
}
