(() => {
  'use strict';

  const D = window.FitnessData;
  const other = '其他记录';
  const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
  const dayName = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  const dayAt = date => new Date(date + 'T12:00:00');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function marker(split) {
    const dot = element('span', 'cal-marker');
    dot.dataset.calendarSplit = split;
    dot.setAttribute('aria-hidden', 'true');
    return dot;
  }

  function create({root, getDB, edit, energy}) {
    let selected = D.localDate();
    root.innerHTML = `
      <div class="cal-month">
        <div class="cal-toolbar">
          <button id="calendar-prev" type="button" class="icon-button" aria-label="上个月"></button>
          <h2 id="calendar-month" aria-live="polite"></h2>
          <button id="calendar-next" type="button" class="icon-button" aria-label="下个月"></button>
          <button id="calendar-today" type="button" class="text-button">今天</button>
        </div>
        <div class="cal-weekdays" aria-hidden="true"></div>
        <div class="cal-days" role="group" aria-labelledby="calendar-month"></div>
        <div class="cal-legend"></div>
      </div>
      <div id="calendar-snapshot">
        <div class="cal-summary">
          <h3 id="calendar-date" aria-live="polite"></h3>
          <button id="calendar-edit" type="button" class="text-button"></button>
        </div>
        <div class="cal-details"></div>
      </div>`;
    const find = selector => root.querySelector(selector);
    const days = find('.cal-days');
    const detail = find('.cal-details');
    const prev = find('#calendar-prev');
    const next = find('#calendar-next');
    const action = find('#calendar-edit');
    for (const name of ['周一','周二','周三','周四','周五','周六','周日']) {
      find('.cal-weekdays').append(element('span', '', name));
    }
    for (const split of [...D.SPLITS, other]) {
      const label = element('span', 'cal-label');
      label.append(marker(split), split);
      find('.cal-legend').append(label);
    }

    function snapshot(record) {
      detail.replaceChildren();
      find('#calendar-date').textContent = dayName.format(dayAt(selected));
      action.textContent = record ? '编辑记录' : '添加记录';
      if (!record) {
        detail.append(element('p', 'cal-empty', '当天暂无记录'));
        return;
      }
      const workout = record.workout || [];
      const splits = record.splits || [];
      const labels = element('div', 'cal-labels');
      for (const split of splits) {
        const label = element('span', 'cal-label');
        label.append(marker(split), split);
        labels.append(label);
      }
      const types = record.trainingTypes.filter(type => type !== '力量训练' || !splits.length);
      if (types.length) labels.append(element('span', '', types.join(' · ')));
      if (record.duration != null) labels.append(element('span', '', number.format(record.duration) + ' 分钟'));
      if (labels.childElementCount) detail.append(labels);

      const {kcal, source} = energy(record);
      const intake = D.intakeTotal(record);
      const grips = [record.gripLeft, record.gripRight].filter(value => value != null);
      const metrics = element('dl', 'cal-metrics');
      function metric(title, value, unit) {
        if (value == null) return;
        const item = element('div', '');
        item.append(element('dt', '', title), element('dd', '', number.format(value) + unit));
        metrics.append(item);
      }
      metric(source === '健康' ? '健康活动能量' : source === '手表' ? '手表活动能量' : '训练消耗估算', kcal, ' kcal');
      metric('训练平均心率', record.avgHeartRate, ' bpm');
      metric('体重', record.weight, ' kg');
      metric('摄入', intake, ' kcal');
      metric('体感疲劳', record.fatigue, ' / 10');
      metric('最高握力', grips.length ? Math.max(...grips) : null, ' kg');
      if (metrics.childElementCount) detail.append(metrics);
      const macros = element('div', 'cal-macros');
      for (const [name, value] of [['蛋白质', record.protein], ['碳水', record.carbs], ['脂肪', record.fat]]) {
        if (value != null) macros.append(element('span', '', name + ' ' + number.format(value) + ' g'));
      }
      if (macros.childElementCount) detail.append(macros);
      if (workout.length) {
        const list = element('ul', 'cal-workout');
        for (const item of workout) {
          const row = element('li', '');
          row.append(element('strong', '', item.name), element('span', '', D.describeSets(item.sets)));
          list.append(row);
        }
        detail.append(list);
      }
      if (!detail.childElementCount) {
        detail.append(element('p', 'cal-empty', record.weight != null ? '体重 ' + number.format(record.weight) + ' kg' : '已保存日常记录'));
      }
    }

    function render(date = selected) {
      const today = D.localDate();
      selected = date > today ? today : date;
      const active = dayAt(selected);
      const month = selected.slice(0, 7);
      const {records} = getDB();
      prev.disabled = month === '0001-01';
      next.disabled = month >= today.slice(0, 7);
      find('#calendar-month').textContent = active.getFullYear() + ' 年 ' + (active.getMonth() + 1) + ' 月';
      const cursor = dayAt(selected);
      cursor.setDate(1);
      const firstColumn = (cursor.getDay() + 6) % 7 + 1;
      const fragment = document.createDocumentFragment();
      while (cursor.getMonth() === active.getMonth()) {
        const key = D.localDate(cursor);
        const record = records[key];
        const button = element('button', 'cal-day', cursor.getDate());
        button.type = 'button';
        button.disabled = key > today;
        button.dataset.calendarDate = key;
        button.setAttribute('aria-pressed', String(key === selected));
        if (key === today) button.setAttribute('aria-current', 'date');
        if (cursor.getDate() === 1) button.style.gridColumnStart = firstColumn;
        const markers = element('span', 'cal-markers');
        const splits = record?.splits || [];
        if (record) for (const split of splits.length ? splits : [other]) markers.append(marker(split));
        button.append(markers);
        const description = splits.join('、') || record?.trainingTypes.join('、') || (record ? '已有记录' : '暂无记录');
        button.setAttribute('aria-label', dayName.format(cursor) + '，' + description);
        fragment.append(button);
        cursor.setDate(cursor.getDate() + 1);
      }
      const keepFocus = days.contains(document.activeElement);
      days.replaceChildren(fragment);
      if (keepFocus) days.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      snapshot(records[selected]);
    }

    function shiftMonth(delta) {
      const cursor = dayAt(selected);
      const day = cursor.getDate();
      // 先到目标月最后一天，避免从 31 日切换时跳过短月。
      cursor.setMonth(cursor.getMonth() + delta + 1, 0);
      cursor.setDate(Math.min(day, cursor.getDate()));
      render(D.localDate(cursor));
    }
    prev.addEventListener('click', () => shiftMonth(-1));
    next.addEventListener('click', () => shiftMonth(1));
    find('#calendar-today').addEventListener('click', () => render(D.localDate()));
    days.addEventListener('click', event => {
      const day = event.target.closest('[data-calendar-date]');
      if (day && !day.disabled) render(day.dataset.calendarDate);
    });
    action.addEventListener('click', () => edit(selected));
    return {render};
  }
  window.FormCalendar = {create};
})();
