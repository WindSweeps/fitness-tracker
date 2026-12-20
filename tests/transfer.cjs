'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require('playwright');

const entry = process.env.FORM_TEST_URL || 'http://127.0.0.1:8765/fitness-tracker/';
const chrome = process.env.CHROME_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

async function exportFile(page, file) {
  await page.locator('.topbar [data-action=settings]').tap();
  const request = page.waitForEvent('download');
  await page.locator('#export-data').tap();
  await (await request).saveAs(file);
  await page.locator('#settings-dialog .sheet-footer button').tap();
}

async function transfer(context, directory) {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.goto(entry);
  const tap = selector => page.locator(selector).tap();
  const measure = async selector => {
    const display = await page.locator(selector).evaluate(node => {
      const sizes = new Set();
      const overflow = new Set();
      for (const item of node.querySelectorAll('*')) {
        if (!item.getClientRects().length || item.closest('svg,.sr-only')) continue;
        if ([...item.childNodes].some(t => t.nodeType === 3 && t.textContent.trim())) sizes.add(getComputedStyle(item).fontSize);
        if (item.clientWidth && item.scrollWidth > item.clientWidth+2 && item.tagName !== 'INPUT') {
          overflow.add(item.localName + '.' + item.className);
        }
      }
      return {sizes:[...sizes], overflow:[...overflow]};
    });
    console.log(selector, display);
    assert.deepEqual(display.overflow, []);
  };
  await measure('#view-today');
  await tap('[data-view=history]');
  await measure('#view-history');
  await tap('[data-view=library]');
  await measure('#view-library');
  await tap('[data-favorite="back-squat"]');
  await page.locator('[data-favorite="back-squat"][aria-pressed=true]').waitFor();
  const original = path.join(directory, 'catalog.json');
  await exportFile(page, original);
  await tap('[data-exercise=bench-press]');
  await measure('#exercise-dialog');
  await tap('#edit-exercise');
  await tap('#muscle-settings summary');
  await measure('#exercise-dialog');
  await tap('#muscle-options [data-key=forearms][data-assign=secondary]');
  await tap('#preview-muscles');
  await page.locator('#muscle-panel [data-muscle=forearms][data-role=secondary]').first().waitFor();
  await tap('#save-exercise');
  await page.locator('#exercise-dialog').waitFor({state:'hidden'});
  await tap('#new-exercise');
  await page.locator('#exercise-name').fill('哑铃卧推');
  await page.locator('#exercise-category').selectOption('胸部');
  await page.locator('#exercise-equipment').fill('哑铃');
  for (const [key,role] of [['pecs','primary'], ['frontDelts','secondary'], ['triceps','secondary']]) {
    await tap('#muscle-options [data-key=' + key + '][data-assign=' + role + ']');
  }
  await tap('#save-exercise');
  await page.locator('#exercise-dialog').waitFor({state:'hidden'});
  await page.reload();
  const find = async () => {
    await page.locator('#exercise-search').fill('胸大肌');
    await page.getByRole('button', {name:'哑铃卧推，胸大肌',exact:true}).tap();
    await page.locator('.muscle-key[data-key=pecs]').waitFor();
    await page.locator('#muscle-panel [data-muscle=triceps][data-role=secondary]').first().waitFor();
    await tap('[data-close=exercise-dialog]');
  };
  await find();
  const backup = path.join(directory, 'archive.json');
  await exportFile(page, backup);
  await tap('.topbar [data-action=settings]');
  await page.locator('#import-file').setInputFiles(original);
  await tap('#confirm-ok');
  await page.locator('#settings-dialog .sheet-footer button').tap();
  await tap('[data-exercise=bench-press]');
  assert.equal(await page.locator('#muscle-panel .muscle-key[data-key=forearms]').count(), 0);
  await tap('[data-close=exercise-dialog]');
  await tap('.topbar [data-action=settings]');
  await page.locator('#import-file').setInputFiles(backup);
  await tap('#confirm-ok');
  await page.locator('#settings-dialog .sheet-footer button').tap();
  await tap('[data-exercise=bench-press]');
  await page.locator('#muscle-panel .muscle-key[data-key=forearms]').waitFor();
  await tap('[data-close=exercise-dialog]');
  await find();
  assert.deepEqual(failures, []);
  console.log('自建动作、编辑肌群、备份恢复均通过。');
}

async function main() {
  const folder = path.resolve(__dirname, '..', '.work');
  await fs.mkdir(folder,{recursive:true});
  const directory = await fs.mkdtemp(path.join(folder,'transfer-'));
  const context = await chromium.launchPersistentContext(path.join(directory,'profile'), {
    executablePath:chrome, headless:true, artifactsDir:path.join(directory,'artifacts'),
    viewport:{width:320,height:680}, hasTouch:true, isMobile:true
  });
  try {
    await transfer(context, directory);
  } finally {
    await context.close();
    await fs.rm(directory,{recursive:true});
  }
}
main();
