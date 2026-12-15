import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const api = 'http://127.0.0.1:9001';
const organizer = {
  email: 'organizador.demo@cinepass.com',
  password: 'Organizador@123',
};
const buyer = {
  email: 'cliente.demo@cinepass.com',
  password: 'Cliente@123',
};

async function signIn(page: Page, account: typeof buyer) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(account.email);
  await page.getByLabel(/^Senha/).fill(account.password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/catalog$/);
}

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('registra cliente, abre o menu e encerra a sessão', async ({ page }) => {
    const account = { email: `cine-${randomUUID()}@example.com`, password: 'test-only-password' };
    await page.goto('/register');
    await expect(page.locator('video')).toHaveCount(0);
    await page.getByLabel('Nome completo').fill('Cliente móvel');
    await page.getByLabel('E-mail').fill(account.email);
    await page.getByLabel(/^Senha/).fill(account.password);
    await page.getByLabel('Confirmar senha').fill(account.password);
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await signIn(page, account);
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    await expect(page.getByRole('heading', { name: 'Meus Ingressos' })).toBeVisible();
    await page.getByRole('button', { name: 'Abrir menu' }).click();
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test('compra, ajusta a capacidade e mantém o ingresso cancelado no histórico', async ({ page, request, browser }) => {
  const title = `Sessão E2E ${randomUUID()}`;
  const login = await request.post(api + '/auth/login', { data: organizer });
  expect(login.ok()).toBeTruthy();
  const { access_token } = await login.json();
  const created = await request.post(api + '/events', {
    headers: { Authorization: `Bearer ${access_token}` },
    data: {
      title,
      date: new Date(Date.now() + 86400000).toISOString(),
      location: 'Sala E2E',
      capacity: 2,
      price: 25,
    },
  });
  expect(created.ok()).toBeTruthy();

  await signIn(page, buyer);
  const listing = page.locator('.event-card').filter({ hasText: title });
  await listing.getByRole('button', { name: 'Garantir Ingresso' }).click();
  const purchase = page.getByRole('dialog');
  await purchase.getByRole('button', { name: 'Assento 1, available' }).click();
  await purchase.getByRole('button', { name: 'Assento 2, available' }).click();
  await purchase.getByRole('button', { name: 'Confirmar compra' }).click();
  await expect(purchase.getByText('2 ingressos comprados com sucesso!')).toBeVisible();
  await purchase.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
  const tickets = page.locator('.ticket-card').filter({ hasText: title });
  await expect(tickets).toHaveCount(2);
  const ticket = tickets.first();
  await expect(ticket.getByText('R$ 25,00')).toBeVisible();
  await expect(ticket.getByText('Válido', { exact: true })).toBeVisible();
  await ticket.getByRole('button', { name: 'Ampliar QR Code' }).click();
  await expect(page.getByRole('dialog').locator('canvas')).toBeVisible();

  const operator = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await signIn(operator, organizer);
    await operator.goto('/manage-events');
    const card = operator.locator('.manage-card').filter({ hasText: title });
    await card.getByRole('button', { name: 'Editar' }).click();
    const form = operator.getByRole('dialog');
    await form.getByLabel('Capacidade').fill('3');
    await form.getByRole('button', { name: 'Salvar Alterações' }).click();
    await expect(card.getByText('Capacidade: 3 lugares')).toBeVisible();
    await card.getByRole('button', { name: 'Cancelar sessão' }).click();
    const confirmation = operator.getByRole('dialog', { name: 'Cancelar sessão?' });
    await expect(confirmation.getByRole('button', { name: 'Voltar' })).toBeFocused();
    await confirmation.getByRole('button', { name: 'Confirmar cancelamento' }).click();
    await expect(card.getByText('Sessão cancelada', { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  } finally {
    await operator.close();
  }

  await page.reload();
  await expect(ticket.getByText('Cancelado', { exact: true })).toBeVisible();
  await expect(ticket.getByRole('button', { name: 'Ampliar QR Code' })).toHaveCount(0);
  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Sessões Disponíveis' })).toBeVisible();
  await expect(listing).toHaveCount(0);
});
