// T-096 y T-110 · Recorridos de la demo narrada (media/demo/script.json) y del tráiler vertical para redes
// (media/demo/trailer.json). Sin archivo de ritmo son E2E funcionales: API, OIDC, DB y dobles externos reales del
// stack propio, sin page.route ni API fabricada. Con /artifacts/control/demo-pacing.json o trailer-pacing.json
// (los copia media/demo/scripts/capture.sh) graban cuadros JPEG con page.screencast, marcan escenas, capítulos y
// cortes, y esperan la duración real de cada clip. Cuentas y datos ficticios, independientes por grabación. El
// formulario del proveedor OIDC de prueba queda dentro de un corte del montaje.
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { CDPSession, Locator, Page, TestInfo } from '@playwright/test';
import { control, expect, keyboardActivate, notesUrl, readiness, savedIndicator, test } from './fixtures';
import { createTab, notesResource } from './notes-tabs-helpers';
import { fakeMicrophone, prepareVoiceContext } from '../fixtures/voice-fixture';

type Pacing = { lead: number; scenes: Record<string, { voice: number; pause: number }> };
const readPacing = (file: string): Pacing | null => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);
const demoPacing = readPacing('/artifacts/control/demo-pacing.json');
const trailerPacing = readPacing('/artifacts/control/trailer-pacing.json');

// Al grabar, la traza queda apagada: abriría el screencast antes y fijaría su tamaño por defecto (800×450). Es una
// opción del worker: va al nivel del archivo, no dentro de un describe.
test.use({ launchOptions: fakeMicrophone, ...(demoPacing || trailerPacing ? { trace: 'off' as const } : {}) });
// Una acción trabada falla en un minuto en vez de agotar el tiempo de toda la grabación.
test.use({ actionTimeout: 60_000 });

// Mismos capítulos que media/demo/script.json (el contenedor de Playwright no monta media/).
const CHAPTERS: Record<string, [string, string]> = {
  C1: ['Ingreso', 'Cuenta ficticia y espacios'],
  C2: ['Notas en pestañas', 'Crear, escribir, enlazar y separar'],
  C3: ['Versiones e Historial', 'Guardar, comparar y restaurar'],
  C4: ['Referencias', 'Elementos propios y lectura al lado'],
  C5: ['Un solo editor', 'Títulos, listas, negrita y código'],
  C6: ['Voz', 'Grabar, revisar y guardar'],
  C7: ['Imagen', 'De una captura a texto'],
  C8: ['IA', 'Proveedor, fragmento y respuesta'],
  C9: ['Respaldo', 'Excel v5 con el contenido actual'],
  C10: ['En el teléfono', 'Pestañas, panel de notas e historial'],
};
const yesterdayLines = [
  'Daily: revisar el despliegue del ticket 1279',
  'Pendiente: ajustar el timeout del cliente HTTP a 30 s',
  'Bloqueo: esperar la revisión del PR de migraciones',
];
const tomorrow = 'Mañana: retomar la prueba de carga';
const todayLine = 'Hoy: desplegado en staging, falta la prueba de humo';
const draftLine = 'Probar: subir el timeout a 90 s';
const reference = { title: 'Runbook de despliegue', description: 'kubectl rollout status deploy/api -n staging' };
const mainTitle = 'Seguimiento del despliegue';
const freeTitle = 'Checklist de despliegue';
const sql = "SELECT id, estado\nFROM despliegues\nWHERE entorno = 'staging';";

/**
 * Cursor visible solo al grabar: sigue los eventos reales del mouse y marca cada clic. No intercepta eventos.
 * Reemplaza screencast.showActions, que en Playwright 1.64 pierde teclas al escribir con demora. En el tráiler
 * vertical (touch) es un punto de toque en lugar de la flecha.
 */
const cursorScript = (touch: boolean) => `(() => {
  const touch = ${touch};
  if (window.__demoCursor) return;
  window.__demoCursor = true;
  const install = () => {
    const cursor = document.createElement('div');
    cursor.setAttribute('aria-hidden', 'true');
    cursor.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;pointer-events:none;z-index:2147483647;'
      + 'transform:translate(-100px,-100px);filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))';
    if (touch) cursor.style.cssText += ';border-radius:50%;background:rgba(255,255,255,.38);border:2px solid rgba(255,255,255,.85)';
    else cursor.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2 3.8 7.2-2.6 1.4-3.8-7.3L4 20z" '
      + 'fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(cursor);
    const place = (x, y) => { cursor.style.transform = touch
      ? 'translate(' + (x - 13) + 'px,' + (y - 13) + 'px)' : 'translate(' + (x - 4) + 'px,' + (y - 2) + 'px)'; };
    window.__demoCursorTo = (x, y) => {
      cursor.style.transition = 'transform 520ms cubic-bezier(.4, 0, .2, 1)';
      place(x, y);
      setTimeout(() => { cursor.style.transition = 'none'; }, 540);
    };
    addEventListener('mousemove', (event) => place(event.clientX, event.clientY), { capture: true, passive: true });
    addEventListener('mousedown', (event) => {
      const ring = document.createElement('div');
      ring.setAttribute('aria-hidden', 'true');
      ring.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;width:34px;height:34px;border-radius:50%;'
        + 'border:3px solid rgba(255,183,77,.95);left:' + (event.clientX - 17) + 'px;top:' + (event.clientY - 17) + 'px;'
        + 'transition:transform .45s ease-out,opacity .45s ease-out;transform:scale(.4);opacity:1';
      document.documentElement.appendChild(ring);
      requestAnimationFrame(() => { ring.style.transform = 'scale(1.6)'; ring.style.opacity = '0'; });
      setTimeout(() => ring.remove(), 600);
    }, { capture: true, passive: true });
  };
  if (document.documentElement) install(); else addEventListener('DOMContentLoaded', install);
})()`;

/** Línea de tiempo de la captura: cuadros y marcas con el mismo reloj (Date.now). */
class Timeline {
  private frames = 0;
  private cutStart: number | null = null;
  private cutTotal = 0;
  private sceneStart = 0;
  private sceneCut = 0;
  private dir: string;
  readonly capture: boolean;
  /** Tarjeta de apertura del tráiler, que se quita al empezar la escena siguiente. */
  closeHook?: () => Promise<void>;
  private cdp: CDPSession | null = null;
  private shooting: Promise<void> = Promise.resolve();
  /**
   * `touch` = tráiler vertical: cursor de toque y capturas CDP sucesivas a la resolución real del dispositivo
   * (432 × 768 a 2,5 = 1080 × 1920). page.screencast y Page.startScreencast entregan cuadros del tamaño CSS.
   */
  constructor(private page: Page, info: TestInfo, private pacing: Pacing | null,
    private size: { width: number; height: number }, private touch = false) {
    this.dir = info.outputPath('demo-capture');
    this.capture = pacing !== null;
  }
  private started = false;
  /** Solo escribe con la grabación iniciada: la preparación del tráiler (ingreso incluido) queda fuera de cámara. */
  private mark(entry: object) {
    if (this.capture && this.started) appendFileSync(`${this.dir}/markers.jsonl`, JSON.stringify({ t: Date.now(), ...entry }) + '\n');
  }
  async start() {
    if (!this.capture) return;
    mkdirSync(`${this.dir}/frames`, { recursive: true });
    if (this.touch) {
      // Capturas sucesivas: honran el DPR y llegan a 1080 × 1920. Cada cuadro lleva la hora de su pedido.
      const cdp = await this.page.context().newCDPSession(this.page);
      const viewport = this.page.viewportSize()!;
      const scale = this.size.width / viewport.width;
      this.cdp = cdp;
      this.shooting = (async () => {
        while (this.cdp) {
          const t = Date.now();
          // La sesión CDP propia no hereda el DPR emulado de Playwright: la escala va en el clip (1080 / 432 = 2,5).
          const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true,
            clip: { x: 0, y: 0, width: viewport.width, height: viewport.height, scale } }).catch(() => null);
          if (!shot) continue;
          const n = ++this.frames;
          const name = `f${String(n).padStart(6, '0')}.jpg`;
          writeFileSync(`${this.dir}/frames/${name}`, Buffer.from(shot.data, 'base64'));
          appendFileSync(`${this.dir}/frames.jsonl`, JSON.stringify({ n, t, file: name,
            viewportWidth: this.size.width, viewportHeight: this.size.height }) + '\n');
        }
      })();
    } else await this.page.screencast.start({
      size: this.size,
      quality: 92,
      onFrame: ({ data, viewportWidth, viewportHeight }) => {
        const n = ++this.frames;
        const name = `f${String(n).padStart(6, '0')}.jpg`;
        writeFileSync(`${this.dir}/frames/${name}`, data);
        appendFileSync(`${this.dir}/frames.jsonl`,
          JSON.stringify({ n, t: Date.now(), file: name, viewportWidth, viewportHeight }) + '\n');
      },
    });
    await this.page.context().addInitScript(cursorScript(this.touch));
    await this.page.evaluate(cursorScript(this.touch));
    this.started = true;
    this.mark({ type: 'start' });
  }
  async stop() {
    if (!this.capture) return;
    this.mark({ type: 'end' });
    if (this.cdp) {
      this.cdp = null;
      await this.shooting;
    } else await this.page.screencast.stop();
  }
  /**
   * Al grabar, anima solo el cursor dibujado hasta el centro del elemento; el mouse real salta al hacer clic.
   * Un recorrido con mouse.move por pasos y una pausa sobre el editor diario deja el clic sin mover el caret
   * en Chromium de Playwright (ensayo aislado de T-096), así que el gesto real se mantiene directo.
   */
  async move(target: Locator) {
    if (!this.capture) return;
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (!box) return;
    await this.page.evaluate(([x, y]) => (window as unknown as { __demoCursorTo?: (x: number, y: number) => void })
      .__demoCursorTo?.(x, y), [box.x + box.width / 2, box.y + box.height / 2]);
    await this.page.waitForTimeout(560);
  }
  async click(target: Locator) {
    await this.move(target);
    await target.click();
  }
  async hover(target: Locator) {
    await this.move(target);
    await target.hover();
  }
  /** Pausa visible solo al grabar. */
  async beat(ms: number) {
    if (this.capture) await this.page.waitForTimeout(ms);
  }
  cut(on: boolean) {
    if (!this.capture) return;
    const now = Date.now();
    if (on) this.cutStart = now;
    else if (this.cutStart !== null) {
      this.cutTotal += now - this.cutStart;
      this.sceneCut += now - this.cutStart;
      this.cutStart = null;
    }
    this.mark({ type: on ? 'cut-start' : 'cut-end' });
  }
  async chapter(id: string) {
    const [title, description] = CHAPTERS[id];
    this.mark({ type: 'chapter', id, title });
    if (!this.capture) return;
    await this.page.screencast.showChapter(title, { description, duration: 2200 });
    await this.page.waitForTimeout(2600);
  }
  async scene(id: string, body: () => Promise<void>) {
    this.sceneStart = Date.now();
    this.sceneCut = 0;
    this.mark({ type: 'scene', id });
    const pacing = this.pacing;
    if (pacing) {
      expect(pacing.scenes[id], `Pacing for ${id}`).toBeDefined();
      await this.page.waitForTimeout(pacing.lead * 1000);
    }
    await body();
    if (pacing) {
      const { voice, pause } = pacing.scenes[id];
      const target = this.sceneStart + this.sceneCut + (pacing.lead + voice + pause) * 1000;
      const wait = target - Date.now();
      if (wait > 0) await this.page.waitForTimeout(wait);
      else this.mark({ type: 'overrun', id, ms: -wait });
    }
    this.mark({ type: 'scene-end', id });
  }
  /** Tarjeta HTML a pantalla completa, solo al grabar. Devuelve cómo quitarla. */
  async overlay(html: string, dom = false): Promise<() => Promise<void>> {
    if (!this.capture) return async () => {};
    if (this.cdp || dom) {
      // Con CDP la tarjeta va en el DOM, por encima de la app y del punto de toque.
      const id = `demo-card-${Date.now()}`;
      await this.page.evaluate(([cardId, content, clickable]) => {
        const card = document.createElement('div');
        card.id = cardId;
        card.setAttribute('aria-hidden', 'true');
        // El selector del respaldo recibe clics y queda debajo del cursor dibujado; las tarjetas, encima de todo.
        card.style.cssText = clickable ? 'position:fixed;inset:0;z-index:2147483600'
          : 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
        card.innerHTML = content;
        document.documentElement.appendChild(card);
      }, [id, html, dom] as const);
      return async () => { await this.page.evaluate((cardId) => document.getElementById(cardId)?.remove(), id); };
    }
    const card = await this.page.screencast.showOverlay(html);
    return () => card.dispose();
  }
  async typeSlow(text: string) {
    await this.page.keyboard.type(text, { delay: this.capture ? 38 : 0 });
  }
}

async function providerLogin(page: Page, tl: Timeline, subject: string, name: string) {
  await keyboardActivate(page, 'link', 'Continuar con Google');
  tl.cut(true);
  await page.getByPlaceholder('Enter any user/subject').fill(subject);
  await page.locator('textarea[name="claims"]').fill(JSON.stringify({
    aud: ['starter-test'], name, email: `${subject}@example.invalid`, email_verified: true,
  }));
  await tl.click(page.getByRole('button', { name: 'Sign-in', exact: true }));
  await expect(page).toHaveURL(notesUrl);
  await expect(page.getByRole('button', { name: `Cuenta de ${name}`, exact: true })).toBeVisible();
  await expect(page.getByText('Todavía no hay notas', { exact: true })).toBeVisible();
  await page.waitForTimeout(tl.capture ? 600 : 0);
  tl.cut(false);
}

/** Espera que el autoguardado de la nota termine: debounce de 700 ms y «Guardado» estable. */
async function settle(page: Page) {
  await page.waitForTimeout(900);
  await expect(savedIndicator(page)).toBeVisible();
  await page.waitForTimeout(300);
  await expect(savedIndicator(page)).toBeVisible();
}

/** Selecciona `word` dentro del párrafo `index`, como una selección con el mouse. */
async function selectWord(editor: Locator, index: number, word: string) {
  await editor.evaluate((element, [at, text]) => {
    const paragraph = element.querySelectorAll('p')[at as number];
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent!.indexOf(text as string);
      if (start < 0) continue;
      (element as HTMLElement).focus();
      window.getSelection()!.setBaseAndExtent(node, start, node, start + (text as string).length);
      return;
    }
    throw new Error('Expected word');
  }, [index, word] as const);
}

/** Caret al final del párrafo `index` (-1 = último), como un clic al final de esa línea. */
async function caretAtEnd(editor: Locator, index: number) {
  await editor.evaluate((element, at) => {
    const paragraphs = [...element.querySelectorAll('p')];
    const paragraph = paragraphs.at(at);
    if (!paragraph) throw new Error('Expected paragraph');
    (element as HTMLElement).focus();
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(false);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  }, index);
}

async function selectParagraph(editor: Locator, index: number) {
  await editor.evaluate((element, at) => {
    const paragraph = element.querySelectorAll('p')[at];
    if (!paragraph) throw new Error('Expected paragraph');
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
  }, index);
}

test.describe(() => {
test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
test.describe.configure({ timeout: demoPacing ? 1_500_000 : 300_000 });
test('demo tour: every delivered feature from an empty account to the restored backup', async ({ page, context, identity }, info) => {
  await prepareVoiceContext(context);
  await control('reference-login');
  await readiness(page);
  const tl = new Timeline(page, info, demoPacing, { width: 1920, height: 1080 });
  const capture = tl.capture;
  const nav = page.getByRole('navigation', { name: 'Navegación principal' });
  const editor = page.getByRole('textbox', { name: 'Contenido' });
  const tab = (title: string) => page.getByRole('tab', { name: title, exact: true });
  const allNotes = page.getByRole('dialog', { name: 'Todas las notas' });
  const openAllNotes = async () => {
    await tl.click(page.getByRole('button', { name: /^Todas las notas/ }));
    await expect(allNotes).toBeVisible();
  };
  const openNote = async (title: string) => {
    await openAllNotes();
    await tl.click(allNotes.getByText(title, { exact: true }));
    await expect(tab(title)).toHaveAttribute('aria-selected', 'true');
  };
  const createNote = async (title: string) => {
    await tl.click(page.getByRole('button', { name: 'Nueva nota', exact: true }));
    const input = page.getByRole('textbox', { name: 'Título', exact: true });
    await expect(input).toBeFocused();
    await tl.typeSlow(title);
    await input.press('Enter');
    await expect(tab(title)).toHaveAttribute('aria-selected', 'true');
    await expect(editor).toHaveAttribute('contenteditable', 'true');
  };

  await page.goto('/login');
  await expect(page.getByRole('heading', { level: 1, name: 'Ingresar a DevNotes' })).toBeVisible();
  await tl.start();
  await tl.beat(800);

  // ---------- C1 · Ingreso ----------
  await tl.chapter('C1');
  await tl.scene('S01-bienvenida', async () => {
    await tl.beat(1500);
    await tl.hover(page.getByRole('link', { name: 'Continuar con Google' }));
  });
  await tl.scene('S02-ingreso', async () => {
    await tl.beat(1200);
    await providerLogin(page, tl, `e2e-ai-${identity}`, 'Ana Ejemplo');
    await expect(page.getByText('Todavía no hay notas', { exact: true })).toBeVisible();
  });
  await tl.scene('S03-navegacion', async () => {
    for (const name of ['Notas', 'Referencias', 'Voz', 'Imagen', 'Historial']) {
      await tl.hover(nav.getByRole('link', { name, exact: true }));
      await tl.beat(650);
    }
    await tl.hover(page.getByRole('banner').getByRole('status', { name: 'Servidor conectado' }));
    await tl.beat(900);
    await tl.hover(page.getByRole('button', { name: 'Elegir proveedor y modelo', exact: true }).first());
    await tl.beat(700);
    await tl.hover(page.getByRole('button', { name: 'Cuenta de Ana Ejemplo', exact: true }));
  });
  await tl.scene('S04-espacios', async () => {
    await tl.click(page.getByRole('button', { name: 'Espacio: Trabajo', exact: true }));
    await tl.beat(1400);
    await tl.click(page.getByRole('menuitemradio', { name: 'Personal', exact: true }));
    await expect(page.getByRole('button', { name: 'Espacio: Personal', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/space=personal/);
    await tl.beat(1800);
    await tl.click(page.getByRole('button', { name: 'Espacio: Personal', exact: true }));
    await tl.beat(700);
    await tl.click(page.getByRole('menuitemradio', { name: 'Trabajo', exact: true }));
    await expect(page.getByRole('button', { name: 'Espacio: Trabajo', exact: true })).toBeVisible();
  });

  // ---------- C2 · Notas ----------
  await tl.chapter('C2');
  await tl.scene('S05-nota-nueva', async () => {
    await createNote(mainTitle);
  });
  await tl.scene('S06-escribir', async () => {
    await tl.click(editor);
    for (const [index, line] of yesterdayLines.entries()) {
      if (index) await page.keyboard.press('Enter');
      await tl.typeSlow(line);
    }
    await expect(savedIndicator(page)).toBeVisible();
    await tl.beat(600);
    await tl.hover(page.getByRole('status', { name: 'Estado de guardado', exact: true }));
  });
  await tl.scene('S07-enlace', async () => {
    // El caret del diario se mueve con teclado: un clic con el autoguardado en vuelo no lo mueve (ver tarea).
    await settle(page);
    await tl.move(editor.locator('p').first());
    await selectWord(editor, 0, '1279');
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('1279');
    await expect(page.getByRole('button', { name: 'Enlace', exact: true })).toBeEnabled();
    await tl.beat(700);
    await tl.click(page.getByRole('button', { name: 'Enlace', exact: true }));
    const dialog = page.getByRole('dialog');
    await tl.beat(500);
    await tl.click(dialog.getByRole('textbox', { name: 'URL', exact: true }));
    await tl.typeSlow('https://example.test/tickets/1279');
    await tl.beat(400);
    await tl.click(dialog.getByRole('button', { name: 'Guardar', exact: true }));
    await expect(dialog).toBeHidden();
    await expect(editor.getByRole('link', { name: '1279' })).toBeVisible();
    await expect(savedIndicator(page)).toBeVisible();
  });
  await tl.scene('S08-separador', async () => {
    await settle(page);
    await tl.move(editor.locator('p').nth(2));
    await caretAtEnd(editor, 2);
    await page.keyboard.press('Enter');
    await tl.typeSlow('--50');
    await tl.beat(500);
    await page.keyboard.press('Enter');
    await expect(editor.locator('hr[data-type="separator"][data-width="50"]')).toBeVisible();
    await tl.typeSlow(tomorrow);
    await page.keyboard.press('Enter');
    await tl.typeSlow('---');
    await tl.beat(400);
    await page.keyboard.press('Enter');
    await expect(editor.locator('hr[data-type="separator"][data-width="100"]')).toBeVisible();
    await expect(savedIndicator(page)).toBeVisible();
  });
  await tl.scene('S09-version', async () => {
    await settle(page);
    const path = notesResource(page) + '/versions';
    const saved = page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === 'POST');
    await tl.click(page.getByRole('button', { name: 'Guardar versión', exact: true }));
    expect((await saved).status()).toBe(201);
    await expect(page.getByText(/^Versión guardada/)).toBeVisible();
  });
  await tl.scene('S10-pestanas', async () => {
    await tl.click(page.getByRole('button', { name: 'Cerrar pestaña ' + mainTitle, exact: true }));
    await expect(tab(mainTitle)).toHaveCount(0);
    await openNote(mainTitle);
    await expect(editor).toContainText(yesterdayLines[0]);
    await expect(savedIndicator(page)).toBeVisible();
  });
  await tl.scene('S11-copiar', async () => {
    await settle(page);
    await tl.move(editor.locator('p').last());
    await caretAtEnd(editor, -1);
    await tl.typeSlow(todayLine);
    await settle(page);
    await tl.click(page.getByRole('button', { name: 'Copiar nota', exact: true }));
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(todayLine);
  });

  // ---------- C3 · Versiones e Historial ----------
  await tl.chapter('C3');
  const versions = page.getByRole('region', { name: 'Versiones guardadas' });
  const detail = page.getByRole('region', { name: 'Detalle de versión' });
  await tl.scene('S12-otra-version', async () => {
    const path = notesResource(page) + '/versions';
    await tl.move(editor.locator('p').last());
    await caretAtEnd(editor, -1);
    const saved = page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === 'POST');
    await page.keyboard.press('Control+s');
    expect((await saved).status()).toBe(201);
    await expect(page.getByText(/^Versión guardada/)).toBeVisible();
    await tl.beat(500);
    await page.keyboard.press('Enter');
    await tl.typeSlow(draftLine);
    await settle(page);
  });
  await tl.scene('S13-historial', async () => {
    await tl.click(nav.getByRole('link', { name: 'Historial', exact: true }));
    await expect(page).toHaveURL('http://localhost/history?space=work');
    const notice = page.getByText('Las versiones se guardan 15 días y después se borran solas.');
    await expect(notice).toBeVisible();
    await tl.hover(notice);
    await tl.beat(1600);
    await tl.hover(versions.getByRole('button', { name: new RegExp(`${mainTitle}.*Actual`) }));
  });
  await tl.scene('S14-cambios', async () => {
    await tl.click(versions.getByRole('button', { name: new RegExp(`${mainTitle}.*Actual`) }));
    await expect(detail.getByRole('button', { name: 'Cambios', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const added = detail.getByText(draftLine, { exact: true });
    await expect(added).toBeVisible();
    await tl.beat(600);
    await tl.hover(added);
  });
  await tl.scene('S15-abrir-pestana', async () => {
    await tl.click(detail.getByRole('button', { name: 'Solo esta versión', exact: true }));
    const readOnly = detail.getByRole('textbox', { name: 'Versión de solo lectura' });
    await expect(readOnly).toContainText(todayLine);
    await expect(readOnly).not.toContainText(draftLine);
    await tl.beat(900);
    await tl.click(detail.getByRole('button', { name: 'Abrir en pestaña', exact: true }));
    const snapshot = page.getByRole('tab', { name: new RegExp(`^${mainTitle} · versión del`) });
    await expect(snapshot).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel').getByRole('textbox', { name: 'Versión de solo lectura' }))
      .toHaveAttribute('aria-readonly', 'true');
  });
  await tl.scene('S16-restaurar', async () => {
    await tl.click(page.getByRole('button', { name: 'Restaurar como actual', exact: true }));
    const confirm = page.getByRole('alertdialog', { name: '¿Restaurar esta versión?' });
    await expect(confirm).toBeVisible();
    await tl.beat(1200);
    await tl.click(confirm.getByRole('button', { name: 'Restaurar', exact: true }));
    await expect(page.getByRole('status').filter({ hasText: 'Versión restaurada' })).toBeVisible();
    await tl.beat(700);
    await tl.click(tab(mainTitle));
    await expect(editor).toContainText(todayLine);
    await expect(editor).not.toContainText(draftLine);
    await tl.beat(600);
    await tl.click(page.getByRole('button', { name: new RegExp(`^Cerrar pestaña ${mainTitle} · versión del`) }));
    await expect(tab(mainTitle)).toHaveAttribute('aria-selected', 'true');
  });

  // ---------- C4 · Referencias ----------
  await tl.chapter('C4');
  await tl.scene('S17-referencia-crear', async () => {
    await tl.click(nav.getByRole('link', { name: 'Referencias', exact: true }));
    await tl.beat(900);
    await tl.click(page.getByRole('button', { name: 'Crear elemento', exact: true }));
    await tl.click(page.getByRole('textbox', { name: 'Título' }));
    await tl.typeSlow(reference.title);
    await tl.click(page.getByRole('textbox', { name: 'Descripción', exact: true }));
    await tl.typeSlow(reference.description);
    await tl.click(page.getByRole('button', { name: 'Guardar', exact: true }));
    await expect(page.getByRole('heading', { name: reference.title, exact: true })).toBeVisible();
  });
  await tl.scene('S18-referencia-acciones', async () => {
    for (const name of [`Copiar título ${reference.title}`, `Editar ${reference.title}`, `Eliminar ${reference.title}`]) {
      await tl.hover(page.getByRole('button', { name, exact: true }));
      await tl.beat(600);
    }
    await tl.click(page.getByRole('button', { name: `Copiar descripción ${reference.title}`, exact: true }));
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(reference.description);
  });
  await tl.scene('S19-referencia-insertar', async () => {
    await tl.click(nav.getByRole('link', { name: 'Notas', exact: true }));
    await expect(editor).toContainText(todayLine);
    await settle(page);
    await tl.move(editor.locator('p').last());
    await caretAtEnd(editor, -1);
    await page.keyboard.press('Enter');
    await tl.typeSlow('Ver ');
    await page.keyboard.type('@');
    const picker = page.locator('[data-reference-picker]');
    await expect(picker).toBeVisible();
    await page.keyboard.type('Runbook', { delay: 100 });
    await tl.beat(600);
    await tl.click(picker.getByRole('button', { name: new RegExp(reference.title) }));
    await expect(picker).toBeHidden();
    const atom = editor.locator('[data-reference-id]');
    await expect(atom).toHaveText(`@${reference.title}`);
    await tl.beat(600);
    await tl.click(atom);
    await expect(page.getByText(reference.description)).toBeVisible();
    await tl.beat(2200);
    await page.keyboard.press('Escape');
  });
  await tl.scene('S20-lectura-al-lado', async () => {
    await tl.click(page.getByRole('button', { name: 'Más herramientas', exact: true }));
    const choices = page.getByRole('menu', { name: 'Más herramientas' });
    await tl.beat(500);
    await tl.click(choices.getByText('Abrir al lado', { exact: true }));
    const selector = page.getByRole('dialog', { name: 'Elegir una consulta' });
    await expect(selector.getByRole('region', { name: 'Versiones guardadas' })).toBeVisible();
    await tl.beat(900);
    await tl.click(selector.getByRole('region', { name: 'Versiones guardadas' }).getByRole('button').first());
    await expect(page.getByText(yesterdayLines[2]).last()).toBeVisible();
    await expect(editor).toContainText(todayLine);
  });

  // ---------- C5 · Un solo editor ----------
  await tl.chapter('C5');
  await tl.scene('S21-formato-nota', async () => {
    await tl.click(page.getByRole('button', { name: 'Cerrar consulta' }));
    await tl.click(page.getByRole('link', { name: 'Notas', exact: true }));
    await expect(page.getByRole('heading', { level: 1, name: 'Notas' })).toBeVisible();
    await tl.beat(700);
    await createNote(freeTitle);
    await tl.click(page.getByRole('textbox', { name: 'Contenido' }));
    for (const [index, line] of ['Antes de desplegar', 'Congelar merges', 'Correr migraciones', 'Prueba de humo'].entries()) {
      if (index) await page.keyboard.press('Enter');
      await tl.typeSlow(line);
    }
  });
  const body = page.getByRole('textbox', { name: 'Contenido' });
  await tl.scene('S22-listas', async () => {
    await tl.click(body.locator('p').nth(1));
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+Control+End');
    await tl.beat(500);
    await tl.click(page.getByRole('button', { name: 'Casillas', exact: true }));
    const first = body.getByRole('checkbox', { name: 'Casilla: Congelar merges' });
    await expect(first).toBeVisible();
    await tl.beat(600);
    await tl.click(first);
    await expect(first).toBeChecked();
  });
  await tl.scene('S23-titulos', async () => {
    await tl.click(body.locator('p').first());
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+End');
    await tl.click(page.getByRole('button', { name: 'Título 2', exact: true }));
    const heading = body.getByRole('heading', { level: 2 });
    await expect(heading).toHaveText('Antes de desplegar');
    await expect(body).toBeFocused();
    // El editor puede pisar la primera selección con la línea entera tras «Título 2» (T-096): se reintenta.
    await expect.poll(async () => {
      await heading.evaluate((element) => {
        const text = element.firstChild!;
        const start = text.textContent!.indexOf('desplegar');
        window.getSelection()!.setBaseAndExtent(text, start, text, start + 'desplegar'.length);
      });
      await page.waitForTimeout(150);
      return page.evaluate(() => window.getSelection()?.toString());
    }).toBe('desplegar');
    await tl.beat(600);
    await tl.click(page.getByRole('button', { name: 'Negrita', exact: true }));
    await expect(body.getByRole('heading', { level: 2 }).locator('strong')).toHaveText('desplegar');
  });
  await tl.scene('S24-codigo', async () => {
    // Tras elegir un formato, un clic en otra línea no mueve el caret en este Chromium; se ubica como en el diario.
    await tl.move(body.getByText('Prueba de humo'));
    await caretAtEnd(body, -1);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await tl.click(page.getByRole('button', { name: 'Bloque de código' }));
    await tl.beat(500);
    await body.getByRole('combobox', { name: 'Lenguaje del bloque de código' }).selectOption('sql');
    await page.evaluate(text => navigator.clipboard.writeText(text), sql);
    await body.press('Control+v');
    const card = body.locator('.free-note-code');
    await expect(card.locator('.code-keyword').first()).toHaveText('SELECT');
    await expect(body.getByRole('heading', { level: 2 })).toHaveText('Antes de desplegar');
    await expect(body.locator('li').last()).toHaveText('Prueba de humo');
    await page.evaluate(() => navigator.clipboard.writeText(''));
    await tl.beat(700);
    await tl.click(card.getByRole('button', { name: 'Copiar código' }));
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(sql);
  });
  await tl.scene('S25-eliminar', async () => {
    await settle(page);
    await tl.click(page.getByRole('button', { name: 'Cerrar pestaña ' + freeTitle, exact: true }));
    await expect(tab(freeTitle)).toHaveCount(0);
    await openNote(freeTitle);
    await expect(editor).toContainText('Congelar merges');
    await tl.beat(900);
    await openAllNotes();
    await tl.click(allNotes.getByRole('button', { name: 'Eliminar ' + freeTitle, exact: true }));
    const deletion = page.getByRole('alertdialog', { name: `¿Eliminar «${freeTitle}»?` });
    await expect(deletion).toBeVisible();
    await tl.beat(1400);
    await tl.click(deletion.getByRole('button', { name: 'Cancelar', exact: true }));
    await expect(deletion).toBeHidden();
    if (await allNotes.isVisible()) await page.keyboard.press('Escape');
    await expect(tab(freeTitle)).toBeVisible();
  });

  // ---------- C6 · Voz ----------
  await tl.chapter('C6');
  const voiceText = page.getByRole('textbox', { name: 'Texto de la nota' });
  await tl.scene('S26-voz-grabar', async () => {
    await tl.click(nav.getByRole('link', { name: 'Voz', exact: true }));
    await expect(page.getByRole('heading', { level: 1, name: 'Notas de voz' })).toBeVisible();
    await tl.beat(600);
    await tl.click(page.getByRole('button', { name: 'Grabar', exact: true }));
    await expect(page.getByRole('timer')).toHaveText(capture ? /^00:0[3-9]$/ : /^00:0[1-9]$/, { timeout: 15_000 });
    const transcribed = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/voice/transcriptions' && r.request().method() === 'POST');
    await tl.click(page.getByRole('button', { name: 'Detener y transcribir', exact: true }));
    expect((await transcribed).status()).toBe(200);
    await expect(voiceText).toHaveValue(/transcripción de prueba/);
  });
  await tl.scene('S27-voz-guardar', async () => {
    await voiceText.press('Control+End');
    await page.keyboard.press('Enter');
    await tl.typeSlow('Recordar: revisar los logs del job nocturno.');
    await tl.beat(400);
    await tl.click(page.getByRole('button', { name: 'Copiar', exact: true }));
    await expect(page.getByText('Texto copiado al portapapeles.', { exact: true })).toBeVisible();
    await tl.beat(600);
    const created = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/voice-notes' && r.request().method() === 'POST');
    await tl.click(page.getByRole('button', { name: 'Guardar', exact: true }));
    expect((await created).status()).toBe(201);
    await expect(page.getByRole('region', { name: 'Notas guardadas' })).toContainText('job nocturno');
  });

  // ---------- C7 · Imagen ----------
  await tl.chapter('C7');
  const image = page.getByRole('main');
  const extracted = image.getByRole('textbox', { name: 'Texto extraído' });
  await tl.scene('S28-imagen-extraer', async () => {
    await tl.click(nav.getByRole('link', { name: 'Imagen', exact: true }));
    await expect(page.getByRole('heading', { level: 1, name: 'Imagen a texto' })).toBeVisible();
    const zone = image.getByRole('group', { name: 'Zona para pegar una captura' });
    await tl.click(zone);
    await tl.beat(700);
    const bytes = [...readFileSync(fileURLToPath(new URL('../fixtures/ocr/terminal.png', import.meta.url)))];
    await zone.evaluate((node, data) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(new File([new Uint8Array(data)], 'captura.png', { type: 'image/png' }));
      node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
    }, bytes);
    await expect(image.getByRole('img', { name: 'Vista previa de la captura' })).toBeVisible();
    await tl.beat(1300);
    await tl.click(image.getByRole('button', { name: 'Extraer texto', exact: true }));
    await expect(extracted).toHaveValue(/ERR_CONNECTION_RESET/);
  });
  await tl.scene('S29-imagen-guardar', async () => {
    await extracted.press('Control+End');
    await tl.typeSlow(' (reintentar)');
    await tl.beat(400);
    await tl.click(image.getByRole('button', { name: 'Copiar texto', exact: true }));
    await expect(image.getByRole('status').filter({ hasText: 'Texto copiado' })).toBeVisible();
    await tl.beat(700);
    await tl.click(image.getByRole('button', { name: 'Guardar', exact: true }));
    await expect(image.getByRole('region', { name: 'Textos guardados' })).toContainText('ERR_CONNECTION_RESET');
  });

  // ---------- C8 · IA ----------
  await tl.chapter('C8');
  await tl.scene('S30-ia-selector', async () => {
    await tl.click(page.getByRole('button', { name: 'Elegir proveedor y modelo', exact: true }).first());
    const dialog = page.getByRole('dialog', { name: 'Proveedor y modelo' });
    await expect(dialog.getByRole('list', { name: 'Estado por modelo' })).toBeVisible();
    await tl.beat(1200);
    await dialog.getByLabel('Proveedor', { exact: true }).selectOption('workers');
    await tl.beat(900);
    await dialog.getByLabel('Modelo', { exact: true }).selectOption('@cf/openai/gpt-oss-120b');
    await expect(dialog.getByRole('list', { name: 'Estado por modelo' })).toBeVisible();
    await tl.beat(1400);
    await tl.click(dialog.getByRole('button', { name: 'Aplicar' }));
    await expect(dialog).toBeHidden();
  });
  await tl.scene('S31-ia-fragmento', async () => {
    await tl.click(nav.getByRole('link', { name: 'Notas', exact: true }));
    await tl.click(tab(mainTitle));
    await expect(editor).toContainText(yesterdayLines[1]);
    await settle(page);
    await tl.move(editor.locator('p').nth(1));
    await selectParagraph(editor, 1);
    await tl.beat(900);
    await tl.click(page.getByRole('button', { name: 'Consultar con IA' }));
    await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(yesterdayLines[1]);
    await expect(page.getByText('Se enviará a Cloudflare Workers AI · GPT OSS 120B')).toBeVisible();
  });
  await tl.scene('S32-ia-enviar', async () => {
    await tl.click(page.getByRole('textbox', { name: 'Mensaje' }));
    await tl.typeSlow('Proponé el próximo paso en una frase.');
    await tl.beat(400);
    await tl.click(page.getByRole('button', { name: 'Enviar', exact: true }));
    const answer = page.getByText(/Resultado ficticio @cf\/openai\/gpt-oss-120b/);
    await expect(answer).toBeVisible();
    await tl.beat(900);
    await tl.click(page.getByRole('button', { name: 'Copiar texto', exact: true }).last());
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Resultado ficticio');
  });
  await tl.scene('S33-ia-anadir', async () => {
    const remove = page.getByRole('button', { name: 'Quitar fragmento' });
    if (await remove.isVisible()) await remove.click();
    await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveCount(0);
    await tl.click(page.getByRole('button', { name: 'Añadir fragmento' }));
    const dialog = page.getByRole('dialog', { name: 'Añadir fragmento' });
    await tl.beat(700);
    await tl.beat(600);
    await dialog.getByLabel('Nota guardada').selectOption({ label: freeTitle });
    const stored = dialog.getByRole('textbox', { name: 'Texto guardado' });
    await expect(stored).toHaveValue(/Congelar merges/);
    await stored.focus();
    await stored.press('Control+a');
    await tl.beat(700);
    await tl.click(dialog.getByRole('button', { name: 'Añadir la selección' }));
    await expect(page.getByRole('textbox', { name: 'Fragmento a compartir' })).toHaveValue(/Congelar merges/);
  });

  // ---------- C9 · Respaldo ----------
  await tl.chapter('C9');
  const backup = info.outputPath('respaldo.xlsx');
  let backupName = 'respaldo.xlsx';
  await tl.scene('S34-datos', async () => {
    await tl.click(page.getByRole('button', { name: 'Cuenta de Ana Ejemplo', exact: true }));
    await tl.beat(700);
    await tl.click(page.getByRole('menuitem', { name: 'Datos de la cuenta', exact: true }));
    await expect(page.getByRole('heading', { level: 1, name: 'Datos de la cuenta' })).toBeVisible();
    const help = page.getByText(/^Incluye el contenido actual de cada nota; el historial de versiones no se exporta\./);
    await expect(help).toBeVisible();
    await tl.beat(800);
    await tl.hover(help);
  });
  await tl.scene('S35-exportar', async () => {
    const downloading = page.waitForEvent('download');
    await tl.click(page.getByRole('button', { name: 'Descargar Excel', exact: true }));
    const download = await downloading;
    await download.saveAs(backup);
    backupName = download.suggestedFilename();
    await expect(page.getByText(`Descarga lista: ${download.suggestedFilename()}`)).toBeVisible();
  });
  await tl.scene('S36-otra-cuenta', async () => {
    await tl.click(page.getByRole('button', { name: 'Cuenta de Ana Ejemplo', exact: true }));
    await tl.beat(600);
    await tl.click(page.getByRole('menuitem', { name: 'Cerrar sesión', exact: true }));
    await expect(page.getByRole('button', { name: /^Cuenta de / })).toHaveCount(0);
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1, name: 'Ingresar a DevNotes' })).toBeVisible();
    await tl.beat(700);
    await providerLogin(page, tl, `e2e-${randomUUID()}`, 'Bruno Ejemplo');
    await expect(page.getByText('Todavía no hay notas', { exact: true })).toBeVisible();
  });
  await tl.scene('S37-importar-vista', async () => {
    await tl.click(page.getByRole('button', { name: 'Cuenta de Bruno Ejemplo', exact: true }));
    await tl.beat(500);
    await tl.click(page.getByRole('menuitem', { name: 'Datos de la cuenta', exact: true }));
    await expect(page.getByRole('heading', { level: 1, name: 'Datos de la cuenta' })).toBeVisible();
    await tl.beat(600);
    await tl.hover(page.getByText(/^Elegí un archivo \.xlsx exportado desde DevNotes\./));
    await tl.beat(500);
    // El clic real abre el selector de archivos; Playwright lo intercepta y entrega el Excel descargado. Al grabar,
    // un selector dibujado en el DOM (genérico, no del sistema) muestra el archivo elegido y el clic en «Abrir».
    const choosing = page.waitForEvent('filechooser');
    await tl.click(page.getByLabel('Archivo de respaldo (.xlsx)', { exact: true }));
    const chooser = await choosing;
    if (tl.capture) {
      const close = await tl.overlay(filePicker(backupName), true);
      await tl.beat(700);
      await tl.move(page.locator('#demo-picker-file'));
      await tl.beat(600);
      await tl.click(page.locator('#demo-picker-open'));
      await close();
    }
    await chooser.setFiles(backup);
    const region = page.getByRole('region', { name: 'Contenido del archivo' });
    await expect(region).toBeVisible();
    await region.scrollIntoViewIfNeeded();
  });
  await tl.scene('S38-importar', async () => {
    const importButton = page.getByRole('button', { name: 'Importar', exact: true });
    await tl.hover(importButton);
    await tl.beat(500);
    await tl.click(importButton);
    const confirm = page.getByRole('dialog', { name: '¿Importar este archivo?' });
    await expect(confirm).toBeVisible();
    await tl.beat(1200);
    const imported = page.waitForResponse(r => new URL(r.url()).pathname === '/api/v1/portability/imports' && r.request().method() === 'POST');
    await tl.click(confirm.getByRole('button', { name: 'Confirmar importación', exact: true }));
    expect((await imported).ok()).toBe(true);
    await expect(confirm).toBeHidden();
  });
  await tl.scene('S39-recuperado', async () => {
    await tl.click(nav.getByRole('link', { name: 'Notas', exact: true }));
    await openNote(freeTitle);
    await expect(editor).toContainText('Congelar merges');
    await tl.beat(1100);
    await openNote(mainTitle);
    await expect(editor).toContainText(todayLine);
    await tl.beat(900);
    await tl.click(nav.getByRole('link', { name: 'Voz', exact: true }));
    await expect(page.getByRole('region', { name: 'Notas guardadas' })).toContainText('job nocturno');
    await tl.beat(1200);
    await tl.click(nav.getByRole('link', { name: 'Imagen', exact: true }));
    await expect(image.getByRole('region', { name: 'Textos guardados' })).toContainText('ERR_CONNECTION_RESET');
    await tl.beat(1200);
    await tl.click(nav.getByRole('link', { name: 'Referencias', exact: true }));
    await expect(page.getByRole('heading', { name: reference.title, exact: true })).toBeVisible();
  });
  await tl.scene('S40-sin-versiones', async () => {
    // XLSX v5 lleva solo el contenido actual: la cuenta nueva no recibe versiones.
    await tl.click(nav.getByRole('link', { name: 'Historial', exact: true }));
    await expect(page.getByText('Todavía no hay versiones guardadas.', { exact: true })).toBeVisible();
  });

  // ---------- C10 · En el teléfono ----------
  await tl.chapter('C10');
  await tl.scene('S41-movil', async () => {
    await tl.click(nav.getByRole('link', { name: 'Notas', exact: true }));
    await expect(editor).toContainText(todayLine);
    await tl.beat(500);
    await page.setViewportSize({ width: 390, height: 844 });
    const bottom = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(bottom.getByRole('link')).toHaveCount(5);
    await expect(bottom.getByRole('link').first()).toHaveAccessibleName('Notas');
    await expect(page.getByRole('tablist', { name: 'Notas abiertas' })).toBeVisible();
    await expect(page.getByRole('toolbar', { name: 'Herramientas del editor' })).toBeVisible();
  });
  await tl.scene('S42-movil-notas', async () => {
    await tl.click(page.getByRole('button', { name: /^Todas las notas/ }));
    const panel = page.getByRole('dialog', { name: 'Todas las notas' });
    await expect(panel.getByRole('textbox', { name: 'Buscar o crear nota…' })).toBeVisible();
    await tl.beat(900);
    await tl.click(panel.getByRole('button', { name: `Acciones de ${freeTitle}`, exact: true }));
    await expect(page.getByRole('menuitem', { name: 'Eliminar definitivamente', exact: true })).toBeVisible();
    await tl.beat(1400);
    await page.keyboard.press('Escape');
    await tl.beat(300);
    await tl.click(panel.getByRole('button', { name: 'Cerrar', exact: true }));
    await expect(panel).toHaveCount(0);
  });
  await tl.scene('S43-movil-historial', async () => {
    await expect(tab(mainTitle)).toHaveAttribute('aria-selected', 'true');
    // Tras abrir la nota desde el panel, la URL del teléfono puede quedar en /notes sin id.
    const saved = page.waitForResponse(r => r.request().method() === 'POST' && /\/free-notes\/[^/]+\/versions$/.test(new URL(r.url()).pathname));
    await tl.click(page.getByRole('button', { name: 'Guardar versión', exact: true }));
    expect((await saved).status()).toBe(201);
    await expect(page.getByText(/^Versión guardada/)).toBeVisible();
    await tl.beat(700);
    await tl.click(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Historial', exact: true }));
    const row = versions.getByRole('button', { name: new RegExp(`${mainTitle}.*Actual`) });
    await tl.click(row);
    await expect(detail.getByRole('button', { name: 'Volver' })).toBeFocused();
    await expect(detail.getByRole('button', { name: 'Restaurar', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(detail.getByRole('button', { name: 'Abrir en pestaña', exact: true })).toBeInViewport({ ratio: 1 });
    // El detalle queda en pantalla hasta los créditos; el regreso con «Volver» lo cubre note-history.spec.ts.
  });
  await tl.scene('S44-creditos', async () => {
    if (!capture) return;
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screencast.showOverlay(`
      <div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
        gap:18px;background:radial-gradient(circle at 50% 40%,#2a2d34,#15171b);color:#e8eaed;
        font-family:system-ui,'Segoe UI',Roboto,sans-serif;text-align:center">
        <div style="font-size:64px;font-weight:700;letter-spacing:-1px">Dev<span style="color:#ffb74d">Notes</span></div>
        <div style="font-size:24px;color:#b0b4ba">Recorrido completo</div>
        <div style="margin-top:28px;font-size:20px;line-height:1.7;color:#cfd2d6">
          Voz: Sofía, generada con ElevenLabs<br>Música original sintetizada para este recorrido<br>
          Datos, cuentas y proveedores de prueba</div>
      </div>`);
  });
  await tl.stop();
});
});

/** Selector de archivos genérico dibujado para la grabación de la demo (S37); no imita un sistema operativo concreto. */
const filePicker = (name: string) => `
  <div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);
    font-family:system-ui,'Segoe UI',Roboto,sans-serif;color:#e8eaed">
    <div style="width:600px;background:#202124;border:1px solid #3c4043;border-radius:10px;overflow:hidden;
      box-shadow:0 16px 48px rgba(0,0,0,.6)">
      <div style="padding:14px 18px;border-bottom:1px solid #3c4043;font-size:16px;font-weight:600">Elegir el respaldo</div>
      <div style="display:flex;min-height:190px">
        <div style="width:150px;padding:12px 0;border-right:1px solid #3c4043;font-size:14px;color:#bdc1c6">
          <div style="padding:7px 18px">Escritorio</div><div style="padding:7px 18px">Documentos</div>
          <div style="padding:7px 18px;background:#2d3036;color:#fff;border-left:3px solid #ffb74d">Descargas</div>
        </div>
        <div style="flex:1;padding:12px">
          <div id="demo-picker-file" style="display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:6px;
            background:#394457;font-size:14px"><span style="display:inline-block;width:22px;height:26px;border-radius:3px;
            background:#1e7e45;color:#fff;font-size:10px;font-weight:700;text-align:center;line-height:26px">XLSX</span>
            <span>${name}</span></div>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:10px;padding:12px 18px;border-top:1px solid #3c4043">
        <div style="padding:8px 16px;border:1px solid #5f6368;border-radius:6px;font-size:14px">Cancelar</div>
        <div id="demo-picker-open" style="padding:8px 20px;border-radius:6px;background:#8ab4f8;color:#202124;
          font-size:14px;font-weight:600;cursor:pointer">Abrir</div>
      </div>
    </div>
  </div>`;

/** Tarjeta de marca a pantalla completa del tráiler vertical (tema oscuro y ámbar de DevNotes). */
const brandCard = (top: string, bottom: string) => `
  <div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:22px;padding:0 28px;background:radial-gradient(circle at 50% 38%,#2a2d34,#15171b);color:#e8eaed;
    font-family:system-ui,'Segoe UI',Roboto,sans-serif;text-align:center">
    <div style="font-size:30px;font-weight:600;line-height:1.25;color:#cfd2d6">${top}</div>
    <div style="font-size:52px;font-weight:700;letter-spacing:-1px">Dev<span style="color:#ffb74d">Notes</span></div>
    <div style="font-size:20px;line-height:1.5;color:#b0b4ba">${bottom}</div>
  </div>`;

test.describe(() => {
// 432 × 768 CSS a 2,5 = cuadros 1080 × 1920 (9:16). Por debajo de 600 px la app usa su diseño de teléfono.
test.use({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
test.describe.configure({ timeout: trailerPacing ? 600_000 : 180_000 });
test('demo tour: compact vertical trailer with tabs, a saved version and its history', async ({ page, identity }, info) => {
  await control('reference-login');
  await readiness(page);
  const tl = new Timeline(page, info, trailerPacing, { width: 1080, height: 1920 }, true);
  const editor = page.getByRole('textbox', { name: 'Contenido', exact: true });
  const tab = (title: string) => page.getByRole('tab', { name: title, exact: true });
  const incident = 'Incidente 4812';
  const lines = ['Alertas de latencia en pagos', 'Revisar el canary de la API', 'Preparar el rollback'];
  const after = 'Canary estable: cerrar el incidente';

  // Preparación fuera de cámara: cuenta propia del tráiler y tres pestañas con datos ficticios.
  await page.goto('/login');
  await providerLogin(page, tl, `e2e-${identity}`, 'Carla Ejemplo');
  for (const [title, text] of [['Retro del sprint', 'Bien: pipeline en 6 minutos'],
    ['Comandos útiles', 'kubectl get pods -n pagos'], [incident, '']] as const) {
    const content = await createTab(page, title);
    if (text) {
      await content.fill(text);
      await settle(page);
    }
  }
  await tab('Retro del sprint').click();
  await expect(editor).toContainText('pipeline');
  await settle(page);
  // Sin tooltip de la pestaña en el primer cuadro.
  await page.mouse.move(216, 420);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await tl.start();

  await tl.scene('R01-gancho', async () => {
    const hook = await tl.overlay(brandCard('Tus notas técnicas<br>merecen algo mejor.', 'Notas a velocidad de código'));
    tl.closeHook = hook;
    await tl.beat(400);
  });
  await tl.scene('R02-pestanas', async () => {
    await tl.closeHook?.();
    await expect(page.getByRole('tablist', { name: 'Notas abiertas' })).toBeVisible();
    await tl.beat(700);
    await tl.click(tab('Comandos útiles'));
    await expect(editor).toContainText('kubectl');
    await tl.beat(900);
    await tl.click(tab(incident));
    await expect(tab(incident)).toHaveAttribute('aria-selected', 'true');
  });
  await tl.scene('R03-escribir', async () => {
    await tl.click(editor);
    for (const [index, line] of lines.entries()) {
      if (index) await page.keyboard.press('Enter');
      await tl.typeSlow(line);
    }
    await expect(savedIndicator(page)).toBeVisible();
  });
  await tl.scene('R04-formato', async () => {
    await settle(page);
    await tl.click(editor.locator('p').nth(1));
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+Control+End');
    await tl.beat(400);
    await tl.click(page.getByRole('button', { name: 'Casillas', exact: true }));
    const first = editor.getByRole('checkbox', { name: `Casilla: ${lines[1]}` });
    await expect(first).toBeVisible();
    await tl.beat(400);
    await tl.click(first);
    await expect(first).toBeChecked();
  });
  await tl.scene('R05-version', async () => {
    await settle(page);
    const path = notesResource(page) + '/versions';
    const saved = page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === 'POST');
    await tl.click(page.getByRole('button', { name: 'Guardar versión', exact: true }));
    expect((await saved).status()).toBe(201);
    await expect(page.getByText(/^Versión guardada/)).toBeVisible();
    await tl.beat(500);
    await tl.move(editor.locator('p').last());
    await caretAtEnd(editor, -1);
    await page.keyboard.press('Enter');
    await tl.typeSlow(after);
    await settle(page);
  });
  await tl.scene('R06-historial', async () => {
    await tl.click(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Historial', exact: true }));
    const row = page.getByRole('region', { name: 'Versiones guardadas' })
      .getByRole('button', { name: new RegExp(`${incident}.*Actual`) });
    await tl.click(row);
    const detail = page.getByRole('region', { name: 'Detalle de versión' });
    await expect(detail.getByRole('button', { name: 'Cambios', exact: true })).toHaveAttribute('aria-pressed', 'true');
    // La comparación muestra la línea nueva con «+» y su casilla como texto: «+ [ ] Canary…».
    await expect(detail.getByText(after)).toBeVisible();
    await expect(detail.getByRole('button', { name: 'Restaurar', exact: true })).toBeInViewport({ ratio: 1 });
  });
  await tl.scene('R07-cierre', async () => {
    await tl.overlay(brandCard('Pestañas, versiones<br>e historial.', 'Notas a velocidad de código<br>'
      + '<span style="font-size:15px;color:#8a8f96">Datos y cuentas de prueba · Voz: Sofía (ElevenLabs)</span>'));
  });
  await tl.stop();
});
});
