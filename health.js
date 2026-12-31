(() => {
  'use strict';

  const D = window.FitnessData;
  const clock = new Intl.DateTimeFormat('zh-CN', {hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  const minutes = duration => Math.round(duration * 10) / 10;
  const overlaps = (a, b) => a !== b && a.start < b.end && b.start < a.end;

  function workouts(rows, date) {
    if (!Array.isArray(rows)) throw new Error('无法识别健康训练数据。');
    const unique = new Map();
    for (const row of rows) {
      const start = Date.parse(row.start);
      const end = Date.parse(row.end);
      if (!row.id || !row.name || !row.source || !D.TRAINING_TYPES.includes(row.type) ||
          row.type === '休息' || !(start < end) || D.localDate(new Date(start)) !== date ||
          !Number.isFinite(row.duration) || row.duration < 0 ||
          (row.activeEnergy !== null && (!Number.isFinite(row.activeEnergy) || row.activeEnergy < 0)) ||
          (row.avgHeartRate !== null && (!Number.isFinite(row.avgHeartRate) || row.avgHeartRate <= 0))) {
        throw new Error('健康训练的日期或数据无效，请检查“健康”中的记录。');
      }
      unique.set(row.id, {...row, start, end});
    }
    return [...unique.values()].sort((a, b) => a.start - b.start);
  }

  function totals(rows) {
    const duration = rows.reduce((sum, row) => sum + row.duration, 0);
    const energy = rows.every(row => row.activeEnergy !== null);
    const pulse = duration > 0 && rows.every(row => row.avgHeartRate !== null);
    return {
      trainingTypes: [...new Set(rows.map(row => row.type))],
      duration: minutes(duration),
      activeEnergy: energy ? Math.round(rows.reduce((sum, row) => sum + row.activeEnergy, 0)) : null,
      avgHeartRate: pulse ? Math.round(rows.reduce((sum, row) => sum + row.avgHeartRate * row.duration, 0) / duration) : null,
      sources: [...new Set(rows.map(row => row.source))]
    };
  }

  function metrics({duration, activeEnergy, avgHeartRate}) {
    const energy = activeEnergy === null ? '活动能量缺失' : Math.round(activeEnergy) + ' kcal';
    const pulse = avgHeartRate === null ? '心率缺失' : Math.round(avgHeartRate) + ' bpm';
    return [minutes(duration) + ' 分钟', energy, pulse].join(' · ');
  }

  function create({button, picker, getDate, apply, toast}) {
    const bridge = window.webkit?.messageHandlers?.formHealth;
    if (typeof bridge?.postMessage !== 'function') return;

    picker.setAttribute('aria-labelledby', 'health-title');
    picker.innerHTML = `
      <div class="sheet-header"><h2 id="health-title"></h2></div>
      <div class="sheet-body">
        <p id="health-status" role="status"></p>
        <div id="health-options" role="group" aria-label="选择训练"></div>
        <p class="muted" id="health-note" hidden>导入会替换训练类型、时长、活动能量和平均心率，保留动作与分化。缺失项留空，保存记录后生效。</p>
      </div>
      <div class="sheet-footer">
        <p id="health-summary" aria-live="polite" hidden></p>
        <button type="button" class="button secondary" id="health-cancel">取消</button>
        <button type="button" class="button primary" id="health-apply" disabled>导入所选训练</button>
      </div>`;
    const find = id => picker.querySelector('#health-' + id);
    const list = find('options');
    const summary = find('summary');
    const confirm = find('apply');
    let date;
    let entries = [];

    function status(message, error = false) {
      const node = find('status');
      node.className = error ? 'form-error' : 'muted';
      node.textContent = message;
      node.hidden = !message;
    }

    function addOption(row, rows) {
      const label = document.createElement('label');
      label.className = 'health-option';
      label.innerHTML = '<input type="checkbox"><span><strong></strong><small></small><small></small></span>';
      const input = label.querySelector('input');
      const conflict = rows.some(other => overlaps(row, other));
      input.checked = !conflict;
      label.querySelector('strong').textContent = clock.format(row.start) + '–' + clock.format(row.end) + ' · ' + row.name;
      const [source, details] = label.querySelectorAll('small');
      source.textContent = row.source;
      details.textContent = metrics(row);
      list.append(label);
      return {row, input, conflict};
    }

    function preview() {
      const selected = entries.filter(entry => entry.input.checked).map(entry => entry.row);
      for (const {row, input} of entries) {
        input.disabled = !input.checked && selected.some(other => overlaps(row, other));
      }
      const duplicate = selected.some((row, index) => index > 0 && overlaps(row, selected[index - 1]));
      const conflicts = entries.some(entry => entry.conflict);
      status(conflicts ? '重叠时段只能选择一条训练。取消勾选后可更换来源。' : '', duplicate);
      confirm.disabled = true;
      summary.hidden = false;
      if (!selected.length || duplicate) {
        summary.textContent = duplicate ? '请取消重复的训练' : '请选择训练';
        return;
      }
      const total = totals(selected);
      summary.textContent = '共 ' + selected.length + ' 项 · ' + metrics(total);
      try {
        const {trainingTypes, duration, activeEnergy, avgHeartRate} = total;
        D.normalizeRecord({date, trainingTypes, duration, activeEnergy, avgHeartRate});
      } catch (error) {
        if (!(error instanceof D.DataValidationError)) throw error;
        status('合计值超出记录范围，请检查所选训练。', true);
        return;
      }
      confirm.disabled = false;
      return total;
    }

    function current() {
      if (!picker.open) return false;
      if (date === getDate()) return true;
      picker.close();
      toast('日期已更改，请重新读取训练。');
      return false;
    }

    button.addEventListener('click', async () => {
      date = getDate();
      find('title').textContent = date + ' · 健康训练';
      status('正在读取苹果健康中的训练…');
      picker.showModal();
      button.disabled = true;
      try {
        const result = await bridge.postMessage({date});
        if (!current()) return;
        const rows = workouts(result, date);
        if (!rows.length) {
          status('当天没有可读取的训练。请核对日期、手表同步状态和「健康」中 FORM 的读取权限。');
          return;
        }
        entries = rows.map(row => addOption(row, rows));
        find('note').hidden = false;
        preview();
      } catch (error) {
        if (current()) status(error?.message || String(error), true);
      } finally {
        button.disabled = false;
      }
    });

    list.addEventListener('change', preview);
    confirm.addEventListener('click', () => {
      if (!current()) return;
      const total = preview();
      if (!total) return;
      apply(total);
      picker.close();
    });
    find('cancel').addEventListener('click', () => picker.close());
    picker.addEventListener('close', () => {
      entries = [];
      list.replaceChildren();
      summary.textContent = '';
      summary.hidden = true;
      find('note').hidden = true;
      confirm.disabled = true;
      status('');
    });
    button.hidden = false;
  }

  window.FormHealth = {create};
})();
