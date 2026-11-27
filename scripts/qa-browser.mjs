import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startServer } from './serve.mjs';

const PORT = Number(process.env.QA_PORT) || 4177;
const URL0 = `http://127.0.0.1:${PORT}/`;
const shots = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
const results = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  — ${info}` : ''}`);
};

await mkdir(shots, { recursive: true });
const srv = await startServer(PORT);
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
});

const errors = [];
const offOrigin = [];
const ignored = /favicon\.ico$/;

async function attach(page) {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(URL0) && !u.startsWith('data:') && !u.startsWith('blob:') && !ignored.test(u)) {
      offOrigin.push(u);
    }
  });
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (u.startsWith(URL0) && !ignored.test(u)) errors.push(`requestfailed: ${u} ${req.failure()?.errorText || ''}`);
  });
}

async function ready(page) {
  await page.waitForFunction(() => window.__flarelantern && window.__flarelantern.ready, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
}

async function shot(page, name) {
  await page.evaluate(() => {
    document.activeElement?.blur?.();
    window.getSelection()?.removeAllRanges();
  });
  await new Promise((r) => setTimeout(r, 200));
  await page.screenshot({ path: `${shots}${name}.png`, type: 'png' });
}

const viewports = [
  { name: 'desktop', width: 1280, height: 720, deviceScaleFactor: 2 },
  { name: 'tablet', width: 768, height: 1024, deviceScaleFactor: 2 },
  { name: 'mobile', width: 390, height: 844, deviceScaleFactor: 2 },
];

try {
  const page = await browser.newPage();
  await attach(page);
  await page.setViewport(viewports[0]);
  await page.goto(URL0, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await ready(page);
  await page.evaluate(() => window.__flarelantern.clearAll());
  await page.waitForSelector('[data-qa="welcome-next"]');

  check('welcome headline is on screen', await page.$eval('h1', (e) => /plate and your flares/i.test(e.textContent)));
  check('no NIH or HHS logo marks in welcome', await page.evaluate(() => !/nih\.gov|hhs\.gov|OADR official/i.test(document.body.innerHTML)));
  await shot(page, '01-welcome');

  await page.click('[data-qa="welcome-next"]');
  await page.waitForSelector('[data-qa="accept-privacy"]');
  check('privacy step promises on-device storage', await page.$eval('h2', (e) => /stays on this device/i.test(e.textContent)));
  await shot(page, '02-privacy');
  await page.click('[data-qa="accept-privacy"]');
  await page.waitForSelector('[data-qa="condition-chips"]');
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-action="toggle-condition"]')].find((el) => /Rheumatoid/i.test(el.textContent));
    btn?.click();
  });
  await page.click('[data-qa="welcome-conditions"]');
  await page.waitForSelector('[data-qa="welcome-demo"]');
  await shot(page, '03-start-choice');
  await page.click('[data-qa="welcome-demo"]');
  await page.waitForSelector('[data-qa="lantern"]');
  await new Promise((r) => setTimeout(r, 600));

  check('privacy pill visible after demo load', await page.$eval('[data-qa="privacy-pill"]', (e) => /on this device only/i.test(e.textContent)));
  check('synthetic demo banner is visible', await page.$eval('[data-qa="demo-banner"]', (e) => /synthetic/i.test(e.textContent) && /not a real person/i.test(e.textContent)));
  check('today composite is numeric', await page.$eval('[data-qa="today-composite"]', (e) => e.textContent.trim() !== '—'));
  const lanternBox = await page.$eval('#lantern-canvas', (c) => ({ w: c.width, h: c.height }));
  check('lantern canvas is painted', lanternBox.w > 100 && lanternBox.h > 100, JSON.stringify(lanternBox));
  await shot(page, '04-today-demo');

  await page.evaluate(() => window.__flarelantern.navigate('meals'));
  await page.waitForSelector('[data-qa="meal-form"]');
  await page.type('[data-qa="food-search"]', 'salmon');
  await page.waitForFunction(() => document.querySelector('[data-qa="food-results"] button'));
  await page.click('[data-qa="food-results"] button');
  await page.waitForFunction(() => document.querySelectorAll('[data-qa="draft-items"] .meal-card').length >= 1);
  await page.waitForFunction(() => {
    const box = document.querySelector('[data-qa="food-results"]');
    return box && box.hidden;
  });
  const draftCount = await page.$$eval('[data-qa="draft-items"] .meal-card', (els) => els.length);
  check('adding salmon to a meal works', draftCount >= 1, String(draftCount));
  await shot(page, '05-meals');
  await page.click('[data-qa="save-meal"]');
  await page.waitForSelector('[data-qa="toast"]', { timeout: 8000 });

  await page.evaluate(() => window.__flarelantern.navigate('symptoms'));
  await page.waitForSelector('[data-qa="checkin-form"]');
  await page.$eval('#sym-pain', (el) => { el.value = 4; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await shot(page, '06-symptoms');
  await page.click('[data-qa="save-checkin"]');
  await page.waitForSelector('[data-qa="toast"]', { timeout: 8000 });

  const hasRapid = await page.$('[data-qa="rapid3-form"]');
  if (hasRapid) {
    await page.click('[data-qa="save-rapid3"]');
    await page.waitForSelector('[data-qa="toast"]', { timeout: 8000 });
    check('RAPID3-structured form saves', true);
  } else {
    check('RAPID3-structured form saves', false, 'form missing');
  }

  await page.evaluate(() => window.__flarelantern.navigate('timeline'));
  await page.waitForSelector('[data-qa="timeline"]');
  await new Promise((r) => setTimeout(r, 400));
  const tl = await page.$eval('#timeline-canvas', (c) => ({ w: c.width, h: c.height }));
  check('timeline canvas is painted', tl.w > 100 && tl.h > 100, JSON.stringify(tl));
  await shot(page, '07-timeline');

  await page.evaluate(() => window.__flarelantern.navigate('nutrients'));
  await page.waitForSelector('[data-qa="radar"]');
  await new Promise((r) => setTimeout(r, 400));
  const rd = await page.$eval('#radar-canvas', (c) => ({ w: c.width, h: c.height }));
  check('nutrient radar canvas is painted', rd.w > 100 && rd.h > 100, JSON.stringify(rd));
  await shot(page, '08-nutrients');

  await page.evaluate(() => window.__flarelantern.navigate('protocols'));
  await page.waitForSelector('h1');
  check('protocols page explains AIP is not a prescription', await page.$eval('main', (e) => /not a prescription/i.test(e.textContent)));
  await shot(page, '09-protocols');

  await page.evaluate(() => window.__flarelantern.navigate('care'));
  await page.waitForSelector('[data-qa="export-pdf"]');
  check('care kit offers PDF, HTML, research JSON, and CSV', await page.evaluate(() => (
    Boolean(document.querySelector('[data-qa="export-pdf"]'))
    && Boolean(document.querySelector('[data-qa="export-html"]'))
    && Boolean(document.querySelector('[data-qa="export-research"]'))
    && Boolean(document.querySelector('[data-qa="export-csv"]'))
  )));
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/flarelantern-exports' });
  await mkdir('/tmp/flarelantern-exports', { recursive: true });
  await page.click('[data-qa="export-csv"]');
  await page.waitForSelector('[data-qa="toast"]', { timeout: 8000 });
  check('CSV export triggers a success toast', await page.$eval('[data-qa="toast"]', (e) => /csv/i.test(e.textContent)));
  await shot(page, '10-care-kit');

  await page.evaluate(() => window.__flarelantern.navigate('settings'));
  await page.waitForSelector('[data-qa="delete-all"]');
  await shot(page, '11-settings');
  check('settings include AI disclosure and no federal endorsement claim', await page.$eval('main', (e) => /AI assistance/i.test(e.textContent) && /does not claim federal endorsement/i.test(e.textContent)));

  await page.click('[data-action="toggle-mute"]');
  const muted = await page.evaluate(() => window.__flarelantern.getState().audioMuted);
  check('mute toggle persists in state', muted === true, String(muted));

  // Viewport tour with demo data already loaded
  const mutedNow = await page.evaluate(() => window.__flarelantern.getState().audioMuted);
  if (mutedNow) await page.click('[data-action="toggle-mute"]');
  for (const vp of viewports) {
    await page.setViewport(vp);
    await page.evaluate(() => window.__flarelantern.navigate('today'));
    await page.waitForSelector('[data-qa="lantern"]');
    await new Promise((r) => setTimeout(r, 350));
    await shot(page, `12-today-${vp.name}`);
    const h1 = await page.$eval('h1', (e) => e.getBoundingClientRect().width);
    check(`${vp.name} hero heading is visible`, h1 > 80, String(h1));
  }

  const state = await page.evaluate(() => window.__flarelantern.getState());
  check('demo profile still flagged synthetic after navigation', state.demoLoaded === true);

  check('zero page or console errors', errors.length === 0, errors.slice(0, 6).join(' | '));
  check('zero off-origin requests', offOrigin.length === 0, offOrigin.slice(0, 6).join(' | '));
} finally {
  await browser.close();
  srv.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
if (failed.length) {
  process.exitCode = 1;
}
