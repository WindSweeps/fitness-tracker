'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const entry = new URL(process.env.FORM_TEST_URL || 'http://127.0.0.1:8765/fitness-tracker/');
const widths = [320, 390, 760, 761, 1024, 1440];
const detail = '#exercise-dialog';
const panel = '#muscle-panel';
const bench = '.exercise-open[data-exercise="bench-press"]';

async function checkWidth(page, selector) {
  const dimensions = await page.locator(selector).evaluate(element => ({
    viewport: document.documentElement.clientWidth,
    left: element.getBoundingClientRect().left,
    right: element.getBoundingClientRect().right,
    content: element.scrollWidth,
    available: element.clientWidth,
  }));
  const message = selector + ' 横向溢出 ' + JSON.stringify(dimensions);
  assert.ok(dimensions.left >= -1 && dimensions.right <= dimensions.viewport + 1, message);
  assert.ok(dimensions.content <= dimensions.available + 1, message);
}

async function inspectExercise(page, id) {
  await page.locator('.exercise-open[data-exercise="' + id + '"]').tap();
  await page.locator(panel).waitFor();
  const hasMotion = await page.evaluate(id => Boolean(FormMotion.get(id)), id);
  assert.equal(await page.locator('#motion').isVisible(), hasMotion, id);
  if (hasMotion) {
    await checkWidth(page, '#motion');
    await checkWidth(page, '#motion canvas');
    const position = page.locator('#motion-position');
    const toggle = page.locator('#motion-toggle');
    await page.waitForFunction(() => document.querySelector('#motion-position').valueAsNumber > 3);
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-label'), '播放');
    await position.press('Home');
    const first = await page.locator('#motion-phase').textContent();
    for (let i=0; i<4; i++) await position.press('PageUp');
    assert.notEqual(await page.locator('#motion-phase').textContent(), first, id);
    assert.equal(await position.inputValue(), '400');
    if (id === 'lu-raise') {
      await page.locator('#motion-speed').tap();
      assert.equal(await page.locator('#motion-speed').textContent(), '0.5×');
      await toggle.tap();
      await page.waitForFunction(() => document.querySelector('#motion-position').valueAsNumber > 420);
      await page.locator('#motion-speed').tap();
    }
  }
  await checkWidth(page, detail);
  await checkWidth(page, panel);
  const model = await page.locator(panel).evaluate((container, exerciseId) => {
    const profile = window.FormMuscles.profiles[exerciseId];
    const keys = Array.from(container.querySelectorAll('.muscle-key[data-key]'));
    const diagrams = Array.from(container.querySelectorAll('svg:has([data-muscle])'));
    const controls = keys.map(key => {
      const box = key.getBoundingClientRect();
      return {
        key: key.dataset.key,
        text: key.innerText,
        font: key.computedStyleMap().get('font-size').value,
        target: Math.min(box.width, box.height),
        clipped: key.scrollWidth > key.clientWidth + 1 || key.scrollHeight > key.clientHeight + 1,
      };
    });
    const zones = Array.from(container.querySelectorAll('svg path[data-muscle][data-role]'))
      .filter(zone => {
        const box = zone.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && getComputedStyle(zone).fill !== 'none';
      })
      .map(zone => [zone.dataset.role, zone.dataset.muscle]);
    return {
      profile, controls, zones,
      diagrams: diagrams.filter(svg => svg.getBoundingClientRect().width > 0).length,
    };
  }, id);
  assert.equal(model.diagrams, 2, id + ' 应显示正面和背面');
  assert.ok(model.profile.primary.length, id + ' 缺少目标肌群');
  for (const role of ['primary', 'secondary']) {
    for (const muscle of model.profile[role]) {
      const control = model.controls.find(item => item.key === muscle);
      assert.ok(control?.text.trim(), id + ' 缺少肌群名称 ' + muscle);
      assert.ok(!control.clipped && control.target >= 24, JSON.stringify(control));
      assert.ok(control.font >= 12 && control.font % 6 === 0, JSON.stringify(control));
      assert.ok(model.zones.some(([group, key]) => role === group && muscle === key),
        id + ' 缺少可见肌肉区域 ' + role + ' ' + muscle);
    }
  }
  assert.equal(new Set(model.controls.map(item => item.font)).size, 1, id + ' 肌群控件字号不一致');
  if (id === 'bench-press') {
    const pecs = page.locator(panel + ' .muscle-key[data-key="pecs"]');
    assert.ok(model.profile.primary.includes('pecs'));
    await pecs.tap();
    assert.equal(await pecs.getAttribute('aria-pressed'), 'true');
    await pecs.press('Enter');
    assert.equal(await pecs.getAttribute('aria-pressed'), 'false');
  }
  await page.locator('[data-close="exercise-dialog"]').tap();
  await page.locator(detail).waitFor({state:'hidden'});
}

async function checkSearch(page, input) {
  const names = [
    ['pendlay-row', '潘德雷划船', 'Pendlay Row'],
    ['conventional-deadlift', '传统硬拉'],
    ['clean-deadlift', '举重硬拉', 'Clean Deadlift'],
    ['power-clean', '高翻', 'Power Clean'],
    ['power-snatch', '高抓', 'Power Snatch'],
    ['snatch-balance', '抓举支撑', 'Snatch Balance'],
    ['overhead-squat', '过头蹲', 'Overhead Squat'],
    ['incline-machine-press', '器械上斜卧推'],
    ['decline-machine-press', '器械下斜卧推'],
    ['machine-chest-press', '器械卧推'],
    ['machine-row', '器械划船'],
    ['iso-lateral-pulldown', '大剪刀下拉'],
    ['pec-fly', 'pec fly', 'PecDeck', '蝴蝶机夹胸'],
    ['lu-raise', '吕小军飞鸟', 'Lu Raise'],
    ['single-arm-triceps-pushdown', '孤立单臂三头下压'],
    ['pallof-press', '帕洛夫推', 'Pallof Press'],
    ['hip-airplane', '髋飞机', 'Hip Airplane', '髋关节飞机'],
  ];
  for (const [id, ...terms] of names) {
    assert.ok(await page.evaluate(id => Boolean(FormMotion.get(id)), id), id);
    for (const term of terms) {
      await input.fill(term);
      assert.equal(await page.locator('.exercise-open[data-exercise="' + id + '"]').count(), 1, term);
    }
  }
  await input.fill('硬拉');
  assert.equal(await page.locator('.exercise-open').count(), 3);
  await input.clear();
}

async function testLibrary(context) {
  const failures = [];
  context.on('page', page => page.on('pageerror', error => failures.push(error.message)));
  context.on('response', response => {
    if (response.status() >= 400) failures.push(response.url() + ' ' + response.status());
  });
  const page = await context.newPage();
  const response = await page.goto(entry.href);
  assert.ok(response.ok(), '无法访问应用入口');
  const ids = await page.evaluate(() => window.FitnessData.catalog.map(item => item.id));
  assert.ok(ids.includes('bench-press') && ids.includes('back-squat'));
  assert.equal(await page.locator('#training-types button').first().innerText(), '足球');
  for (const width of widths) {
    await page.setViewportSize({width, height:844});
    await page.locator('[data-view=library]').tap();
    await page.locator(bench).waitFor();
    await checkWidth(page, 'html');
    await checkWidth(page, '#view-library');
    const input = page.locator('#exercise-search');
    await input.fill('胸大肌');
    await page.locator(bench).waitFor();
    assert.equal(await page.locator('.exercise-open[data-exercise="back-squat"]').count(), 0);
    await input.clear();
    assert.equal(await page.locator('.exercise-open').count(), ids.length);
    if (width === 390) await checkSearch(page, input);
    for (const id of width === 390 ? ids : ['bench-press','lu-raise']) await inspectExercise(page, id);
    await page.locator('[data-view=today]').tap();
    assert.deepEqual(failures, []);
    console.log('动作库交互与尺寸通过', width, 'px', width === 390 ? ids.length : 2, '个动作');
  }

  // 关闭首次访问页面，断开浏览器网络后重新打开应用，排除原有页面内存的影响。
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  assert.match(await page.locator('#offline-status').textContent(), /可离线使用/);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  const reopened = await offline.goto(entry.href);
  assert.ok(reopened.ok() && reopened.fromServiceWorker(), '离线入口未由服务工作线程提供');
  assert.equal(await offline.evaluate(() => navigator.onLine), false);
  await offline.locator('[data-view=library]').tap();
  await inspectExercise(offline, 'bench-press');
  await inspectExercise(offline, 'hip-airplane');
  await offline.emulateMedia({reducedMotion:'reduce'});
  await offline.locator('[data-exercise="lu-raise"]').tap();
  assert.equal(await offline.locator('#motion-toggle').getAttribute('aria-label'), '播放');
  await offline.locator('#motion-toggle').tap();
  await offline.waitForFunction(() => document.querySelector('#motion-position').valueAsNumber > 5);
  await offline.locator('#edit-exercise').tap();
  assert.equal(await offline.locator('#motion').isVisible(), false);
  await offline.locator('[data-close="exercise-dialog"]').tap();
  await offline.locator(detail).waitFor({state:'hidden'});
  assert.deepEqual(failures, []);
  console.log('断网重开后，动作库和肌肉定位可用');
}

async function main() {
  const work = path.resolve(__dirname, '..', '.work');
  await fs.mkdir(work, {recursive:true});
  const directory = await fs.mkdtemp(path.join(work, 'mobile-'));
  const context = await chromium.launchPersistentContext(path.join(directory, 'profile'), {
    artifactsDir: path.join(directory, 'artifacts'),
    executablePath: process.env.CHROME_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, viewport:{width:390, height:844}, isMobile:true, hasTouch:true,
  });
  try {
    await testLibrary(context);
  } finally {
    await context.close();
    await fs.rm(directory, {recursive:true});
  }
}

main();
