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

// A fileira 3D só mostra filme com cartaz.
const poster = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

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

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`@simulation recusa e aprova um pedido fictício em ${viewport.width}px`, async ({ page, request }) => {
    test.skip(process.env.VITE_SIMULATED_PAYMENTS !== 'true', 'Requer o checkout de simulação');
    await page.setViewportSize(viewport);
    const title = `Sessão fictícia ${randomUUID()}`;
    const login = await request.post(api + '/auth/login', { data: organizer });
    const { access_token } = await login.json();
    const event = await request.post(api + '/events', {
      headers: { Authorization: `Bearer ${access_token}` },
      data: { title, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala fictícia', capacity: 2, price: 20 },
    });
    expect(event.ok()).toBeTruthy();
    await signIn(page, buyer);
    await page.locator('.event-card').filter({ hasText: title }).getByRole('button', { name: 'Garantir Ingresso' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(/Nenhuma cobrança/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Assento 1, available' }).press('Enter');
    await dialog.getByRole('button', { name: 'Criar pedido de teste' }).press('Enter');
    await expect(dialog.getByRole('status')).toContainText('Pedido de teste pendente');
    await dialog.getByRole('button', { name: 'Simular recusa' }).press('Enter');
    await expect(dialog.getByRole('alert')).toContainText('Simulação recusada');

    await dialog.getByRole('button', { name: 'Assento 1, available' }).press('Enter');
    await dialog.getByRole('button', { name: 'Assento 2, available' }).press('Enter');
    await dialog.getByRole('button', { name: 'Criar pedido de teste' }).press('Enter');
    await expect(dialog.getByRole('button', { name: 'Simular aprovação' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.getByText('Simulação aprovada. 2 ingressos de teste emitidos.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).last().press('Enter');
    await page.goto('/tickets');
    await expect(page.locator('.ticket-card').filter({ hasText: title })).toHaveCount(2);
  });
}

test('conta de portaria abre a validação e não vê os menus de compra ou gestão', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/auth/me', (route) => route.fulfill({
    json: { id: 10, name: 'Porteiro', email: 'portaria@example.com', role: 'GATEKEEPER' },
  }));
  await page.addInitScript(() => localStorage.setItem('access_token', 'gatekeeper-test-token'));
  await page.goto('/catalog');
  await expect(page).toHaveURL(/\/validate-tickets$/);
  await expect(page.getByRole('heading', { name: 'Portaria & Validação' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Validar Ingressos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Meus Ingressos' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gerenciar Eventos' })).toHaveCount(0);
  await page.goto('/tickets');
  await expect(page).toHaveURL(/\/validate-tickets$/);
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
    // Os dígitos do preço entram pela direita, como nos apps de banco.
    const price = form.getByLabel('Preço');
    await expect(price).toHaveValue('R$ 25,00');
    await price.press('ControlOrMeta+A');
    await price.press('Backspace');
    await expect(price).toHaveValue('');
    await price.pressSequentially('30');
    await expect(price).toHaveValue('R$ 0,30');
    await price.pressSequentially('50');
    await expect(price).toHaveValue('R$ 30,50');
    await form.getByRole('button', { name: 'Salvar Alterações' }).click();
    await expect(card.getByText('Capacidade: 3 lugares')).toBeVisible();
    await expect(card.getByText('R$ 30,50')).toBeVisible();
    await card.getByRole('button', { name: 'Cancelar sessão' }).click();
    const confirmation = operator.getByRole('dialog', { name: 'Cancelar sessão?' });
    await expect(confirmation.getByRole('button', { name: 'Voltar' })).toBeFocused();
    // Um clique rápido não cancela; é preciso segurar.
    const hold = confirmation.getByRole('button', { name: 'Segure para cancelar' });
    await hold.click();
    await operator.waitForTimeout(400);
    await expect(confirmation).toBeVisible();
    await hold.hover();
    await operator.mouse.down();
    await expect(card.getByText('Sessão cancelada', { exact: true })).toBeVisible();
    await operator.mouse.up();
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

test('sessão expirada retorna ao login sem confundir senha inválida', async ({ page }) => {
  await signIn(page, buyer);
  await page.route('**/tickets/me', (route) => route.fulfill({ status: 401, json: { detail: 'Token expirado' } }));
  await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Sua sessão expirou. Entre novamente para continuar.')).toBeVisible();
  await page.getByLabel('E-mail').fill(buyer.email);
  await page.getByLabel(/^Senha/).fill('senha-incorreta');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert').last()).toContainText(/inválid|incorret/i);
});

test('lê QR pela câmera e mantém validação manual', async ({ page, request, browser }) => {
  const title = `Leitura QR ${randomUUID()}`;
  const login = await request.post(api + '/auth/login', { data: organizer });
  const organizerToken = (await login.json()).access_token;
  const created = await request.post(api + '/events', {
    headers: { Authorization: `Bearer ${organizerToken}` },
    data: { title, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala QR', capacity: 2, price: 25 },
  });
  expect(created.ok()).toBeTruthy();
  await signIn(page, buyer);
  await page.locator('.event-card').filter({ hasText: title }).getByRole('button', { name: 'Garantir Ingresso' }).click();
  const purchase = page.getByRole('dialog');
  await purchase.getByRole('button', { name: 'Assento 1, available' }).click();
  await purchase.getByRole('button', { name: 'Confirmar compra' }).click();
  await expect(purchase.getByText('1 ingresso comprado com sucesso!')).toBeVisible();
  await purchase.getByRole('button', { name: 'Fechar', exact: true }).last().click();
  await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
  const ticket = page.locator('.ticket-card').filter({ hasText: title });
  await ticket.getByRole('button', { name: 'Ampliar QR Code' }).click();
  const qr = await page.getByRole('dialog').locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  const code = (await ticket.locator('.ticket-code-tag').textContent())!.replace('#', '').trim();

  const operator = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await operator.addInitScript((dataUrl) => {
      Object.defineProperty(navigator, 'mediaDevices', { value: {
        getUserMedia: async () => {
          const image = new Image();
          image.src = dataUrl;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = 400; canvas.height = 400;
          const context = canvas.getContext('2d')!;
          context.fillStyle = 'white'; context.fillRect(0, 0, 400, 400);
          const stream = canvas.captureStream(0);
          const [track] = stream.getVideoTracks() as CanvasCaptureMediaStreamTrack[];
          let tick = 0;
          const frames = setInterval(() => {
            if (track.readyState === 'ended') {
              clearInterval(frames);
              return;
            }
            // A câmera real se move; parado em 320px, o jsQR não lê cerca de 1 em 8 códigos.
            const size = [280, 300, 340][tick++ % 3];
            context.fillRect(0, 0, 400, 400);
            context.drawImage(image, (400 - size) / 2, (400 - size) / 2, size, size);
            track.requestFrame();
          }, 100);
          return stream;
        },
      } });
    }, qr);
    await signIn(operator, organizer);
    await operator.goto('/validate-tickets');
    await operator.getByRole('button', { name: 'Ativar câmera' }).click();
    await expect(operator.getByRole('status')).toContainText('Acesso Permitido', { timeout: 15000 });
    await expect(operator.getByRole('button', { name: 'Ativar câmera' })).toBeVisible();
    await operator.getByLabel('Código do ingresso').fill(code);
    await operator.getByRole('button', { name: 'Validar', exact: true }).click();
    await expect(operator.getByRole('status')).toContainText('Acesso Negado');
    await expect(operator.getByRole('status')).toContainText(/já foi utilizado/i);
  } finally {
    await operator.close();
  }
});

test('câmera negada mantém a entrada manual disponível', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: {
      getUserMedia: async () => { throw new DOMException('Negado', 'NotAllowedError'); },
    } });
  });
  await signIn(page, organizer);
  await page.goto('/validate-tickets');
  await page.getByRole('button', { name: 'Ativar câmera' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('Não foi possível acessar a câmera');
  await page.getByLabel('Código do ingresso').fill('INGRESSO-INEXISTENTE');
  await page.getByRole('button', { name: 'Validar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Acesso Negado');
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`galeria de cartazes navega e abre a compra (movimento: ${reducedMotion})`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion });
    const page = await context.newPage();
    const event = (id: number, title: string) => ({
      id, title, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Galeria',
      price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
    });
    await page.route('**/events', (route) => route.fulfill({ json: [event(1, 'Primeiro filme'), event(2, 'Segundo filme')] }));
    await page.route('**/events/2/seats', (route) => route.fulfill({ json: [] }));
    try {
      await signIn(page, buyer);
      const hall = page.getByRole('region', { name: 'Galeria de cartazes' });
      await expect(hall.getByRole('heading', { name: 'Primeiro filme' })).toBeVisible();
      const pause = hall.getByRole('button', { name: 'Pausar passeio' });
      if (reducedMotion === 'reduce') await expect(pause).toHaveCount(0);
      else await pause.click();
      await hall.getByRole('button', { name: 'Próximo cartaz' }).click();
      await expect(hall.getByRole('heading', { name: 'Segundo filme' })).toBeVisible();
      await hall.getByRole('button', { name: 'Garantir Ingresso' }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog').getByRole('heading', { name: 'Segundo filme' }).last()).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test(`busca, troca de tela e confete da compra (movimento: ${reducedMotion})`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion });
    const page = await context.newPage();
    const event = (id: number, title: string) => ({
      id, title, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Animada',
      price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
    });
    await page.route('**/events', (route) => route.fulfill({ json: [event(1, 'Primeiro filme'), event(2, 'Segundo filme')] }));
    await page.route('**/events/2/seats', (route) => route.fulfill({ json: [{ id: 7, seat_number: '7', status: 'AVAILABLE' }] }));
    await page.route('**/seats/hold', (route) => route.fulfill({ json: {} }));
    await page.route('**/tickets/checkout/batch', (route) => route.fulfill({ json: [] }));
    // Conta os confetes, porque o canvas some sozinho em poucos segundos.
    await page.addInitScript(() => {
      new MutationObserver((changes) => {
        for (const node of changes.flatMap((change) => [...change.addedNodes])) {
          if ((node as Element).classList?.contains('confetti')) document.documentElement.dataset.confetti = 'sim';
        }
      }).observe(document, { childList: true, subtree: true });
    });
    try {
      await signIn(page, buyer);
      const cards = page.locator('.event-card');
      await expect(cards).toHaveCount(2);
      await page.getByLabel('Buscar sessões').fill('segundo');
      await expect(cards).toHaveCount(1);
      await page.getByLabel('Buscar sessões').fill('');
      await expect(cards).toHaveCount(2);

      await cards.filter({ hasText: 'Segundo filme' }).getByRole('button', { name: 'Garantir Ingresso' }).click();
      const purchase = page.getByRole('dialog');
      await purchase.getByRole('button', { name: 'Assento 7, available' }).click();
      await purchase.getByRole('button', { name: 'Confirmar compra' }).click();
      await expect(purchase.getByText('1 ingresso comprado com sucesso!')).toBeVisible();
      const root = page.locator('html');
      if (reducedMotion === 'reduce') await expect(root).not.toHaveAttribute('data-confetti');
      else await expect(root).toHaveAttribute('data-confetti', 'sim');
      await expect(page.locator('.confetti')).toHaveCount(0, { timeout: 15000 });
      await purchase.getByRole('button', { name: 'Fechar', exact: true }).last().click();
      await expect(purchase).toHaveCount(0);

      await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
      await expect(page).toHaveURL(/\/tickets$/);
      await expect(page.getByRole('heading', { name: 'Meus Ingressos' })).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    } finally {
      await context.close();
    }
  });
}

test('liquid glass refrata a ficha e a janela, fica fora da barra, e limpa o filtro ao fechar', async ({ page }) => {
  const session = {
    id: 1, title: 'Sessão de vidro', description: null, date: new Date(Date.now() + 86400000).toISOString(),
    location: 'Sala Vidro', price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
  };
  await page.route('**/events', (route) => route.fulfill({ json: [session] }));
  await page.route('**/events/1/seats', (route) => route.fulfill({ json: [] }));
  await signIn(page, buyer);

  const refracted = /url\("?#liquid-glass-\d+/;
  await expect(page.locator('.row-panel')).toHaveAttribute('style', /liquid-glass-\d+/);
  await expect(page.locator('.app-header')).toHaveCSS('backdrop-filter', 'none');
  const filters = page.locator('filter[id^="liquid-glass-"]');
  await expect(page.locator('.event-card')).toHaveCount(1);
  const before = await filters.count();

  await page.locator('.event-card').getByRole('button', { name: 'Garantir Ingresso' }).click();
  const paper = page.getByRole('dialog');
  await expect.poll(() => paper.evaluate((element) => element.style.backdropFilter)).toMatch(refracted);
  await expect(filters).toHaveCount(before + 1);
  await page.keyboard.press('Escape');
  await expect(paper).toHaveCount(0);
  await expect(filters).toHaveCount(before);
});

test('a ficha guarda o filme em destaque enquanto o ponteiro vai até ela', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const event = (id: number) => ({
    id, title: `Filme ${id}`, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Onda',
    price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
  });
  await page.route('**/events', (route) => route.fulfill({ json: Array.from({ length: 15 }, (_, index) => event(index + 1)) }));
  await signIn(page, buyer);
  const title = page.locator('.row-title');
  // O nome aparece só no catálogo; a tela de login também tem uma fileira.
  await expect(title).toHaveAttribute('aria-label', 'Filme 1');
  await expect(page.locator('.row-stage canvas')).toBeVisible();
  await page.mouse.move(800, 620);
  await expect(title).not.toHaveAttribute('aria-label', 'Filme 1');
  const featured = await title.getAttribute('aria-label');
  // Passa por outros cartazes sem parar e entra na ficha.
  await page.mouse.move(520, 600);
  await page.mouse.move(200, 700);
  await page.waitForTimeout(600);
  await expect(title).toHaveAttribute('aria-label', featured!);
});

test('formulário de sessão: nomes acima dos campos e paginação sem vidro', async ({ page }) => {
  const movie = {
    tmdb_id: 1, title: 'Filme com nota', overview: null, release_date: '2026-05-01', vote_average: 7.04, poster_url: poster,
  };
  await page.route('**/tmdb/now-playing?*', (route) => route.fulfill({
    json: { results: [movie], page: Number(new URL(route.request().url()).searchParams.get('page')), total_pages: 3 },
  }));
  await signIn(page, organizer);
  await expect(page.getByRole('img', { name: 'Nota 7.0 de 10' })).toBeVisible();
  await expect(page.locator('.catalog-pagination .Mui-selected')).toHaveCSS('box-shadow', 'none');
  await page.getByRole('button', { name: 'Próxima página' }).click();
  await expect(page.getByRole('button', { name: 'Página 2', exact: true })).toHaveAttribute('aria-current', 'page');

  await page.locator('.movie-card').getByRole('button', { name: 'Criar evento' }).click();
  const fields = page.getByRole('dialog').locator('.MuiTextField-root');
  await expect(fields).toHaveCount(4);
  await expect.poll(() => fields.evaluateAll((all) => all.every((field) =>
    field.querySelector('label')!.getBoundingClientRect().bottom <= field.querySelector('.MuiOutlinedInput-root')!.getBoundingClientRect().top))).toBe(true);
});

test('login mostra os cartazes reais e continua usável sem eles', async ({ page }) => {
  let asked = 0;
  await page.route('https://image.tmdb.org/**', (route) => { asked += 1; return route.abort(); });
  await page.goto('/login');
  await expect.poll(() => asked).toBe(15);
  await expect(page.locator('.row-stage canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
});

test('cartaz com imagem entra de pé na fileira 3D', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const poster = Buffer.from((await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200; canvas.height = 300;
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = 'lime'; paint.fillRect(0, 0, 200, 150);
    paint.fillStyle = 'magenta'; paint.fillRect(0, 150, 200, 150);
    return canvas.toDataURL('image/png');
  })).split(',')[1], 'base64');
  await page.route('https://posters.test/**', (route) => route.fulfill({
    body: poster, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' },
  }));
  await page.route('**/events', (route) => route.fulfill({ json: [{
    id: 1, title: 'Filme com imagem', description: null, date: new Date(Date.now() + 86400000).toISOString(),
    location: 'Sala 3D', price: 20, capacity: 2, tmdb_id: null, poster_url: 'https://posters.test/1.png',
  }] }));
  // A primeira cor do cartaz, de cima para baixo, numa coluna da fileira.
  const firstTone = async () => {
    const shot = (await page.screenshot()).toString('base64');
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width; canvas.height = image.height;
      const paint = canvas.getContext('2d')!;
      paint.drawImage(image, 0, 0);
      const column = paint.getImageData(800, 0, 1, image.height).data;
      for (let at = 0; at < column.length; at += 4) {
        const [red, green, blue] = column.slice(at, at + 3);
        if (green > red + 40 && green > blue + 40) return 'verde';
        if (red > green + 40 && blue > green + 40) return 'magenta';
      }
      return 'nenhuma';
    }, shot);
  };
  try {
    await signIn(page, buyer);
    await expect(page.locator('.row-stage canvas')).toBeVisible();
    await expect.poll(firstTone).toBe('verde');
  } finally {
    await context.close();
  }
});

test('o passeio da fileira para enquanto a janela de compra está aberta', async ({ page }) => {
  const event = (id: number, title: string) => ({
    id, title, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Passeio',
    price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
  });
  await page.route('**/events', (route) => route.fulfill({ json: [event(1, 'Primeiro filme'), event(2, 'Segundo filme')] }));
  await page.route('**/events/*/seats', (route) => route.fulfill({ json: [] }));
  await signIn(page, buyer);
  await expect(page.locator('.row-stage canvas')).toBeVisible();
  await page.locator('.event-card').first().getByRole('button', { name: 'Garantir Ingresso' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const title = await page.locator('.row-title').getAttribute('aria-label');
  // O passeio troca de filme a cada 4 s.
  await page.waitForTimeout(5000);
  await expect(page.locator('.row-title')).toHaveAttribute('aria-label', title!);
});

test('só a ficha abre a compra: os cartazes da fileira 3D não recebem clique', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const session = {
    id: 1, title: 'Filme da fileira', description: null, date: new Date(Date.now() + 86400000).toISOString(),
    location: 'Sala 3D', price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
  };
  await page.route('**/events', (route) => route.fulfill({ json: [session] }));
  await page.route('**/events/1/seats', (route) => route.fulfill({ json: [] }));
  try {
    await signIn(page, buyer);
    await expect(page.locator('.row-stage canvas')).toBeVisible();
    const row = page.getByRole('region', { name: 'Galeria de cartazes' });
    await row.click({ position: { x: 800, y: 620 } });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Fora dos botões, a ficha também abre.
    await page.locator('.row-title').click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Filme da fileira' }).last()).toBeVisible();
  } finally {
    await context.close();
  }
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`modo escuro troca as cores e continua após recarregar (movimento: ${reducedMotion})`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion, colorScheme: 'light' });
    const page = await context.newPage();
    // Guarda se a tinta rodou, porque a animação acaba em menos de um segundo.
    await page.addInitScript(() => {
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (typeof options === 'object' && options.pseudoElement === '::view-transition-new(root)') {
          const shapes = (frames as { clipPath: string[] }).clipPath;
          this.setAttribute('data-spread', shapes.every((shape) => CSS.supports('clip-path', shape)) ? 'tinta' : 'inválida');
        }
        return animate.call(this, frames, options);
      };
    });
    try {
      await page.goto('/login');
      const root = page.locator('html');
      const mode = page.getByRole('switch', { name: 'Modo escuro' });
      await expect(mode).not.toBeChecked();
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(246, 239, 225)');
      await mode.focus();
      await page.keyboard.press('Space');
      await expect(mode).toBeChecked();
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(8, 9, 11)');
      if (reducedMotion === 'reduce') await expect(root).not.toHaveAttribute('data-spread');
      else await expect(root).toHaveAttribute('data-spread', 'tinta');
      await expect(root).not.toHaveAttribute('data-spreading');

      await page.reload();
      await expect(mode).toBeChecked();
      await signIn(page, buyer);
      await expect(mode).toBeChecked();
      await mode.click();
      await expect(mode).not.toBeChecked();
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(246, 239, 225)');
    } finally {
      await context.close();
    }
  });
}

test('sem escolha salva, o modo escuro segue o sistema', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  try {
    await page.goto('/login');
    await expect(page.getByRole('switch', { name: 'Modo escuro' })).toBeChecked();
  } finally {
    await context.close();
  }
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`esqueleto, busca que abre, aba, barra e ponteiro (movimento: ${reducedMotion})`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const event = (id: number) => ({
      id, title: `Filme ${id}`, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Ponteiro',
      price: 20, capacity: 2, tmdb_id: null, poster_url: poster,
    });
    let answer = () => {};
    const answered = new Promise<void>((resolve) => { answer = resolve; });
    await page.route('**/events', async (route) => { await answered; await route.fulfill({ json: [1, 2, 3, 4, 5, 6].map(event) }); });
    try {
      await signIn(page, buyer);
      await expect(page.locator('.event-grid[role="status"] .MuiSkeleton-root').first()).toBeVisible();
      answer();
      await expect(page.locator('.event-grid[role="status"]')).toHaveCount(0);

      const header = page.locator('.app-header');
      await expect(header).not.toHaveAttribute('data-scrolled');
      await page.mouse.move(640, 400);
      await page.mouse.wheel(0, 700);
      await expect(header).toHaveAttribute('data-scrolled');
      await expect(header).toHaveCSS('background-color', /\/ 0\.55\)|, 0\.55\)/);

      // Espera a inércia da roda acabar antes de medir posições.
      await expect.poll(async () => {
        const start = await page.evaluate(() => window.scrollY);
        await page.waitForTimeout(150);
        return await page.evaluate(() => window.scrollY) - start;
      }).toBe(0);
      // Fechada, só a lupa recebe o clique.
      const search = page.getByLabel('Buscar sessões');
      await search.evaluate((input) => input.scrollIntoView({ block: 'center' }));
      const box = (await page.locator('.search-reveal').boundingBox())!;
      await page.mouse.click(box.x + 40, box.y + box.height / 2);
      await expect(search).not.toBeFocused();
      await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2);
      await expect(search).toBeFocused();
      await page.keyboard.type('Filme 2');
      await expect(page.locator('.event-card')).toHaveCount(1);

      const card = page.locator('.event-card');
      await card.hover({ position: { x: 20, y: 60 } });
      const buy = card.getByRole('button', { name: 'Garantir Ingresso' });
      const moved = () => card.evaluate((element) => element.style.transform);
      if (reducedMotion === 'reduce') expect(await moved()).toBe('');
      else expect(await moved()).toContain('rotateX');
      await buy.hover({ position: { x: 12, y: 8 } });
      const pulled = await buy.evaluate((element) => element.style.translate);
      if (reducedMotion === 'reduce') expect(pulled).toBe('');
      else expect(pulled).not.toBe('');

      const active = page.locator('.app-topnav-active');
      const before = await active.evaluate((element) => element.style.clipPath);
      // Sai da página no meio da inércia: a tela nova começa no topo e fica lá.
      await page.mouse.wheel(0, 400);
      await page.getByRole('button', { name: 'Meus Ingressos', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Meus Ingressos' })).toBeVisible();
      await expect.poll(() => active.evaluate((element) => element.style.clipPath)).not.toBe(before);
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    } finally {
      await context.close();
    }
  });
}

test('cancelamento pelo teclado dispensa segurar', async ({ page }) => {
  const session = {
    id: 1, title: 'Sessão teclado', description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala',
    price: 20, capacity: 2, tmdb_id: null, poster_url: null, cancelled_at: null, organizer_id: 1,
  };
  await page.route('**/tmdb/now-playing?*', (route) => route.fulfill({ json: { results: [], page: 1, total_pages: 1 } }));
  await page.route('**/events/mine', (route) => route.fulfill({ json: [session] }));
  await page.route('**/events/1', (route) => route.fulfill({ json: { cancelled_at: new Date().toISOString() } }));
  await signIn(page, organizer);
  await page.goto('/manage-events');
  await page.getByRole('button', { name: 'Cancelar sessão' }).click();
  await expect(page.getByRole('button', { name: 'Voltar' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Sessão cancelada', { exact: true })).toBeVisible();
  await expect(page.locator('.MuiAlert-root .drawn-check')).toBeVisible();
});

test('a fileira só mostra filmes com cartaz, e a lista mostra todos', async ({ page }) => {
  const event = (id: number, title: string, poster_url: string | null) => ({
    id, title, description: null, date: new Date(Date.now() + 86400000).toISOString(), location: 'Sala Cartaz',
    price: 20, capacity: 2, tmdb_id: null, poster_url,
  });
  await page.route('https://posters.test/**', (route) => route.fulfill({ status: 404 }));
  await page.route('**/events', (route) => route.fulfill({ json: [
    event(1, 'Sem imagem', null), event(2, 'Imagem quebrada', 'https://posters.test/2.png'),
    event(3, 'Com cartaz', poster), event(4, 'Também com cartaz', poster),
  ] }));
  await signIn(page, buyer);
  await expect(page.locator('.event-card:not([aria-hidden])')).toHaveCount(4);
  const title = page.locator('.row-title');
  await expect(title).toHaveAttribute('aria-label', 'Com cartaz');
  await page.getByRole('button', { name: 'Pausar passeio' }).click();
  await page.getByRole('button', { name: 'Próximo cartaz' }).click();
  await expect(title).toHaveAttribute('aria-label', 'Também com cartaz');
  await page.getByRole('button', { name: 'Próximo cartaz' }).click();
  await expect(title).toHaveAttribute('aria-label', 'Com cartaz');
  await page.locator('.row-title').click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Com cartaz' }).last()).toBeVisible();
});
