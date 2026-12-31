'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const {chromium} = require('playwright');

const entry = process.env.FORM_TEST_URL || 'http://127.0.0.1:8765/fitness-tracker/';
const chrome = process.env.CHROME_EXECUTABLE || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// Russel Orhii 在 Sheffield 的两场比赛，只录入深蹲和卧推的成功试举，单位 kg。
// https://ipf.powerlifting.sport/record/data/MSYmMSYmMS4wJiZDbGFzc2lj
// https://www.openpowerlifting.org/u/russelorhii
const first = {date:'2025-01-26', weight:82.84, squat:[307.5,323,338], bench:[192.5,200,202.5]};
const second = {date:'2026-01-31', weight:92.44, squat:[325,356], bench:[195,200,202.5]};
const card = id => '[data-workout="' + id + '"]';
const squat = card('back-squat');
const bench = card('bench-press');
const tap = (page, selector) => page.locator(selector).tap();
const fill = (page, name, amount) => page.locator('input[name="' + name + '"]').fill(String(amount));
const text = (page, selector) => page.locator(selector).textContent();
const setLabels = weights => weights.map(kg => kg + ' kg × 1 次').join(' / ');
const splits = ['上肢推', '下肢'];

async function session(directory, profile, width, run) {
  const context = await chromium.launchPersistentContext(path.join(directory, profile), {
    executablePath:chrome, headless:true, artifactsDir:path.join(directory, profile + '-artifacts'),
    viewport:{width,height:760}, hasTouch:true, isMobile:true
  });
  try {
    const page = await context.newPage();
    const failures = [];
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => failures.push(error.message));
    await page.goto(entry);
    assert.deepEqual(failures, []);
    await run(page);
    assert.deepEqual(failures, []);
  } finally {
    await context.close();
  }
}

// FDA 加州牛油果 30 g。只检查换算和手动热量优先级，独立会话不保存到比赛日。
// https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/raw-fruits-poster-text-version-accessible-version
async function nutrition(page) {
  await fill(page, 'protein', 1);
  await fill(page, 'carbs', 3);
  assert.match(await text(page, '#intake-value'), /—/);
  await fill(page, 'fat', 4.5);
  assert.match(await text(page, '#intake-value'), /56\.5 kcal/);
  await fill(page, 'intake', 50);
  assert.match(await text(page, '#intake-value'), /50 kcal/);
  await fill(page, 'intake', '');
  assert.match(await text(page, '#intake-value'), /56\.5 kcal/);
  console.log('营养素换算与手动摄入优先级通过');
}

async function fillSets(page, selector, weights) {
  const rows = page.locator(selector + ' .wk-set');
  for (const [index, kg] of weights.entries()) {
    if (index) await tap(page, selector + ' [data-add-set]');
    const row = rows.nth(index);
    await row.locator('[data-kg]').fill(String(kg));
    assert.equal(await row.locator('[data-reps]').evaluate(input => input.validity.valueMissing), true);
    if (!index && selector === squat) {
      assert.match(await text(page, '#energy-value'), /—/);
      await tap(page, '#save-record');
      assert.equal(await page.locator('#save-record').isEnabled(), true);
      assert.equal(await page.locator('#delete-record').isVisible(), false);
    }
    await row.locator('[data-reps]').fill('1');
  }
}

async function checkSets(page, selector, weights) {
  const current = await page.locator(selector + ' .wk-set').evaluateAll(rows => rows.map(row =>
    Array.from(row.querySelectorAll('input'), input => input.valueAsNumber)));
  assert.deepEqual(current, weights.map(kg => [kg, 1]));
}

async function saveAndOpenCalendar(page, meet, kcal) {
  await tap(page, '#save-record');
  await page.locator('#record-badge.saved').waitFor();
  assert.equal(await page.locator('#save-record').isDisabled(), true);
  assert.equal(await page.locator('#form-error').isVisible(), false);
  await tap(page, '[data-view=history]');
  const day = '[data-calendar-date="' + meet.date + '"]';
  await page.locator(day).waitFor();
  const markers = await page.locator(day + ' [data-calendar-split]').evaluateAll(nodes =>
    nodes.map(node => node.dataset.calendarSplit));
  assert.deepEqual(markers, splits);
  await tap(page, '#calendar-prev');
  assert.equal(await page.locator(day).count(), 0);
  await tap(page, '#calendar-next');
  await tap(page, day);
  assert.deepEqual(await page.locator('#calendar-snapshot .cal-label').allTextContents(), splits);
  assert.deepEqual(await page.locator('.cal-workout li strong').allTextContents(), ['杠铃深蹲','杠铃卧推']);
  assert.deepEqual(await page.locator('.cal-workout li span').allTextContents(),
    [setLabels(meet.squat), setLabels(meet.bench)]);
  assert.equal(await text(page, '.cal-metrics dt:text-is("训练消耗估算") + dd'), kcal + ' kcal');
  assert.equal(await text(page, '.cal-metrics dt:text-is("体重") + dd'), meet.weight + ' kg');
  await tap(page, '#calendar-edit');
  await page.locator('#view-today').waitFor();
  assert.equal(await page.locator('#record-date').inputValue(), meet.date);
}

async function firstMeet(page) {
  assert.equal(await page.locator('#training-types button').first().textContent(), '足球');
  await page.locator('#record-date').fill(first.date);
  await fill(page, 'weight', first.weight);
  await tap(page, '[data-split="下肢"]');
  await tap(page, '#workout-add');
  assert.equal(await page.locator('[data-pick=bench-press]').count(), 0);
  await tap(page, '[data-filter=all]');
  await page.locator('#workout-search').fill('卧推');
  await tap(page, '[data-pick=bench-press]');
  await tap(page, '#workout-apply');
  await tap(page, bench + ' [data-replace]');
  await tap(page, '[data-pick=back-squat]');
  await tap(page, '#workout-apply');
  assert.equal(await page.locator(bench).count(), 0);
  await fillSets(page, squat, first.squat);
  assert.match(await text(page, '#energy-value'), /17 kcal/);
  await tap(page, '[data-split="上肢推"]');
  await tap(page, '#workout-add');
  assert.equal(await page.locator('[data-pick=back-squat]').isDisabled(), true);
  await tap(page, '[data-pick=bench-press]');
  await tap(page, '#workout-apply');
  assert.match(await text(page, '#energy-value'), /17 kcal/);
  await fillSets(page, bench, first.bench);
  assert.match(await text(page, '#energy-value'), /27 kcal/);
  await saveAndOpenCalendar(page, first, 27);
  console.log('首次录入、分化筛选、替换、空组校验、消耗估算与日历通过');
}

async function secondMeet(page) {
  await page.locator('#record-date').fill(second.date);
  await page.locator(squat).waitFor({state:'detached'});
  await fill(page, 'weight', second.weight);
  await tap(page, '#workout-add');
  assert.match(await text(page, '[data-pick=back-squat] .wk-last'), /2025-01-26 · 3 组/);
  await tap(page, '[data-pick=bench-press]');
  await tap(page, '[data-pick=back-squat]');
  await tap(page, '#workout-apply');
  await tap(page, squat + ' [data-options]');
  await tap(page, squat + ' [data-up]');
  for (const [selector, key] of [[squat, 'squat'], [bench, 'bench']]) {
    assert.ok((await text(page, selector + ' .wk-last')).includes(setLabels(first[key])));
    await tap(page, selector + ' [data-use-last]');
    await checkSets(page, selector, first[key]);
    if (selector === squat) {
      await page.locator(squat + ' [data-remove-set]').last().tap();
      await tap(page, '#confirm-ok');
    }
    for (const [index, kg] of second[key].entries()) {
      await page.locator(selector + ' [data-kg]').nth(index).fill(String(kg));
    }
    await checkSets(page, selector, second[key]);
  }
  await saveAndOpenCalendar(page, second, 24);
  console.log('跨日查询、沿用组次、调整顺序与移除组次通过');
}

async function exportRecords(page, file) {
  await tap(page, '.topbar [data-action=settings]');
  const download = page.waitForEvent('download');
  await tap(page, '#export-data');
  await (await download).saveAs(file);
  const {records} = JSON.parse(await fs.readFile(file, 'utf8'));
  assert.deepEqual(Object.keys(records).sort(), [first.date, second.date]);
  for (const meet of [first, second]) {
    const record = records[meet.date];
    assert.equal(record.weight, meet.weight);
    assert.deepEqual(record.splits, splits);
    assert.equal(record.activeEnergy, null);
    assert.deepEqual(record.workout.map(item => item.id), ['back-squat','bench-press']);
    assert.deepEqual(record.workout.map(item => item.sets),
      [meet.squat, meet.bench].map(weights => weights.map(kg => ({kg, reps:1, seconds:null}))));
  }
  return records;
}

async function main() {
  const folder = path.resolve(__dirname, '..', '.work', 'daily.nosync');
  await fs.mkdir(folder, {recursive:true});
  const directory = await fs.mkdtemp(path.join(folder, 'training-'));
  const backup = path.join(directory, 'training.json');
  try {
    await session(directory, 'nutrition', 320, nutrition);
    await session(directory, 'training', 320, async page => {
      await firstMeet(page);
      await secondMeet(page);
      await exportRecords(page, backup);
    });
    await session(directory, 'restore', 390, async page => {
      await tap(page, '.topbar [data-action=settings]');
      assert.match(await text(page, '#backup-summary'), /^0 天记录/);
      await page.locator('#import-file').setInputFiles(backup);
      await page.locator('#backup-summary').filter({hasText:'2 天记录'}).waitFor();
      await tap(page, '#settings-dialog .sheet-footer button');
      await page.reload();
      await page.locator('#record-date').fill(first.date);
      await checkSets(page, squat, first.squat);
      assert.equal(await page.locator(squat + ' [data-use-last]').isVisible(), false);
      await page.locator('#record-date').fill(second.date);
      await checkSets(page, squat, second.squat);
      await checkSets(page, bench, second.bench);
      assert.match(await text(page, squat + ' .wk-last'), /2025-01-26 · 3 组/);
      const restored = await exportRecords(page, path.join(directory, 'restored.json'));
      assert.deepEqual(restored, JSON.parse(await fs.readFile(backup, 'utf8')).records);
      console.log('独立浏览器配置导入、重载及再次导出逐项核对通过');
    });
  } finally {
    await fs.rm(directory, {recursive:true});
  }
}
main();
