(() => {
  'use strict';
  const D = window.FitnessData;
  const [push, pull, legs] = D.SPLITS;
  const byCategory = {胸部: push, 肩部: push, 背部: pull, 腿部: legs};
  const byId = new Map([
    ...['triceps-pushdown', 'single-arm-triceps-pushdown'].map(id => [id, push]),
    ...['reverse-fly', 'biceps-curl', 'hammer-curl'].map(id => [id, pull]),
    ...['clean-deadlift', 'power-clean', 'power-snatch', 'snatch-balance', 'overhead-squat',
      'hip-airplane', 'hip-flexor-stretch', 'ankle-mobility', 'kettlebell-swing'].map(id => [id, legs])
  ]);
  const timed = new Set(['plank', 'hip-flexor-stretch', 'farmer-carry']);
  const builtIns = new Set(D.catalog.map(item => item.id));
  const one = (root, selector) => root.querySelector(selector);
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));
  const value = input => Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null;

  function division(exercise) {
    const id = D.presetFor(exercise)?.id;
    if (byId.has(id)) return byId.get(id);
    if (exercise.category === '手臂') {
      const primary = window.Anatomy.resolve(exercise).primary;
      if (primary.includes('triceps')) return push;
      if (primary.includes('biceps') || primary.includes('brachialis')) return pull;
    }
    return byCategory[exercise.category];
  }

  function create({root, picker, getDB, onChange, confirmAction, toast, openExercise}) {
    root.innerHTML = `
      <div class="wk-splits" role="group" aria-label="训练分化">
        ${D.SPLITS.map(name => `<button class="type-chip" type="button" data-split="${name}" aria-pressed="false">
          <span class="wk-region">${window.Anatomy.splitPreview(name)}</span><span>${name}</span>
        </button>`).join('')}
      </div>
      <div class="wk-list"></div>
      <button type="button" class="button primary" id="workout-add" aria-haspopup="dialog">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>选择动作
      </button>`;
    picker.setAttribute('aria-labelledby', 'workout-picker-title');
    picker.innerHTML = `
      <div class="sheet-header">
        <h2 id="workout-picker-title">选择动作</h2>
        <button type="button" class="icon-button" data-dismiss aria-label="取消选择" autofocus>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="wk-tools">
        <label class="search-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input id="workout-search" type="search" aria-label="搜索动作、器械或肌群" placeholder="动作、器械或肌群" autocomplete="off">
        </label>
        <div class="wk-filters" role="group" aria-label="动作筛选">
          <button type="button" data-filter="split">本次分化</button>
          <button type="button" data-filter="all">全部</button>
          <button type="button" data-filter="favorites">收藏</button>
          <button type="button" data-filter="custom">自建</button>
        </div>
      </div>
      <div id="workout-results"></div>
      <div class="sheet-footer">
        <span class="wk-caption" id="workout-selection" role="status"></span>
        <button type="button" class="button primary" id="workout-apply">加入训练</button>
      </div>`;

    const list = one(root, '.wk-list');
    const add = one(root, '#workout-add');
    const splits = all(root, '[data-split]');
    const results = one(picker, '#workout-results');
    const search = one(picker, '#workout-search');
    const apply = one(picker, '#workout-apply');
    const selection = one(picker, '#workout-selection');
    const cards = () => Array.from(list.children);
    const selected = () => splits.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.split);
    const previous = new Map();
    const chosen = new Set();
    let date, filter, replacing, manual;

    // 上次数据按所选日期向前查找，跳过只有动作名称的计划。
    function historyText(id) {
      const past = previous.get(id);
      return past ? `上次 ${past.date} · ${past.sets.length} 组\n${D.describeSets(past.sets)}` : '';
    }

    function renderHistory(card) {
      const id = card.dataset.workout;
      one(card, '.wk-last').textContent = historyText(id);
      one(card, '.wk-history').hidden = !previous.has(id);
      one(card, '[data-use-last]').hidden = !previous.has(id);
      one(card, '[data-view-movement]').hidden = !getDB().exercises.some(e => e.id === id);
    }

    function refresh() {
      previous.clear();
      for (const record of Object.values(getDB().records)) {
        if (record.date >= date) continue;
        for (const {id, sets} of record.workout) {
          if (sets.length && (!previous.has(id) || previous.get(id).date < record.date)) {
            previous.set(id, {date:record.date, sets});
          }
        }
      }
      cards().forEach(renderHistory);
      if (picker.open) renderResults();
    }

    function rowValues(row) {
      const kg = value(one(row, '[data-kg]'));
      const count = value(one(row, '.wk-count'));
      const seconds = one(row, 'select').value === 'seconds';
      return {kg, reps:seconds ? null : count, seconds:seconds ? count : null};
    }

    function read() {
      return {splits:selected(), workout:cards().map(card => ({
        id:card.dataset.workout,
        name:one(card, 'h3').textContent,
        sets:all(card, '.wk-set').map(rowValues).filter(s => s.kg !== null || s.reps !== null || s.seconds !== null)
      }))};
    }

    function syncRow(row, index) {
      const timedSet = one(row, 'select').value === 'seconds';
      const kg = one(row, '[data-kg]');
      const count = one(row, '.wk-count');
      count.toggleAttribute('data-seconds', timedSet);
      count.toggleAttribute('data-reps', !timedSet);
      count.max = timedSet ? 86400 : 9999;
      count.required = kg.value !== '';
      count.setCustomValidity(count.validity.valueMissing ? (timedSet ? '请填写这组的秒数' : '请填写这组的次数') : '');
      if (index === undefined) return;
      const group = '第 ' + (index + 1) + ' 组';
      one(row, '.wk-index').textContent = index + 1;
      kg.setAttribute('aria-label', group + '重量，千克');
      count.setAttribute('aria-label', group + (timedSet ? '秒数' : '次数'));
      one(row, 'select').setAttribute('aria-label', group + '计量单位');
      one(row, '[data-remove-set]').setAttribute('aria-label', '移除' + group);
    }

    function addRow(card, set = {}, mode) {
      const rows = one(card, '.wk-sets');
      const row = document.createElement('div');
      row.className = 'wk-set';
      row.innerHTML = `
        <span class="wk-index"></span>
        <input type="number" min="0" max="2000" step="any" inputmode="decimal" placeholder="—" data-kg>
        <input type="number" min="1" step="1" inputmode="numeric" placeholder="—" class="wk-count">
        <select><option value="reps">次</option><option value="seconds">秒</option></select>
        <button type="button" data-remove-set class="icon-button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>
        </button>`;
      one(row, '[data-kg]').value = set.kg ?? '';
      one(row, '.wk-count').value = set.reps ?? set.seconds ?? '';
      one(row, 'select').value = mode || (set.seconds != null ? 'seconds' : 'reps');
      syncRow(row, rows.children.length);
      rows.append(row);
      return row;
    }

    function makeCard({id,name,sets=[]}) {
      const card = document.createElement('article');
      card.dataset.workout = id;
      card.innerHTML = `
        <div class="wk-top">
          <h3></h3>
          <button type="button" class="text-button" data-replace>替换</button>
          <button type="button" class="icon-button" data-options aria-label="动作选项" aria-expanded="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h.5M12 12h.5M20 12h.5" stroke-width="4"/></svg>
          </button>
        </div>
        <div class="wk-options" hidden>
          <button type="button" data-view-movement>查看动作</button>
          <button type="button" data-up>上移</button>
          <button type="button" data-down>下移</button>
          <button type="button" class="danger" data-remove>移除</button>
        </div>
        <div class="wk-history">
          <span class="wk-last"></span>
          <button type="button" class="text-button" data-use-last>沿用上次</button>
        </div>
        <div class="wk-labels wk-caption" aria-hidden="true"><span>本次</span><span>重量 kg</span><span>次数 / 秒数</span></div>
        <div class="wk-sets"></div>
        <button type="button" class="text-button" data-add-set>＋ 添加一组</button>`;
      one(card, 'h3').textContent = name;
      card.setAttribute('aria-label', name);
      renderHistory(card);
      if (sets.length) sets.forEach(set => addRow(card, set));
      else {
        const prior = previous.get(id)?.sets[0];
        const preset = getDB().exercises.find(e => e.id === id);
        const seconds = prior ? prior.seconds !== null : preset && timed.has(D.presetFor(preset)?.id);
        addRow(card, {}, seconds ? 'seconds' : 'reps');
      }
      return card;
    }

    function updateOrder() {
      cards().forEach(card => {
        one(card, '[data-up]').disabled = !card.previousElementSibling;
        one(card, '[data-down]').disabled = !card.nextElementSibling;
      });
      add.disabled = list.children.length >= 100;
      add.lastChild.nodeValue = list.children.length ? '继续添加动作' : '选择动作';
    }

    function setSplits(names) {
      for (const button of splits) button.setAttribute('aria-pressed', String(names.includes(button.dataset.split)));
    }
    function load(record) {
      if (picker.open) picker.close();
      date = record.date;
      manual = Boolean(record.splits.length || record.workout.length);
      setSplits(record.splits);
      list.replaceChildren();
      refresh();
      list.append(...record.workout.map(makeCard));
      updateOrder();
    }

    function syncSelection() {
      selection.textContent = replacing
        ? '替换「' + one(replacing, 'h3').textContent + '」' : `已选 ${chosen.size} 个动作`;
      apply.disabled = !chosen.size;
      for (const button of all(results, '[data-pick]')) {
        const checked = chosen.has(button.dataset.pick);
        button.setAttribute('aria-pressed', String(checked));
        one(button, '.wk-select').textContent = button.disabled ? '已加入' : checked ? '已选择' : replacing ? '选择' : '＋';
      }
    }

    function renderResults() {
      const db = getDB();
      const query = D.searchKey(search.value);
      const groups = selected();
      const used = new Set(cards().map(card => card.dataset.workout));
      const favorites = new Set(db.favorites);
      const available = new Set(db.exercises.map(e => e.id));
      for (const id of chosen) if (!available.has(id)) chosen.delete(id);
      for (const button of all(picker, '[data-filter]')) {
        button.hidden = button.dataset.filter === 'split' && !groups.length;
        button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
      }
      const fragment = document.createDocumentFragment();
      for (const e of db.exercises) {
        if (filter === 'split' && !groups.includes(division(e))) continue;
        if (filter === 'favorites' && !favorites.has(e.id)) continue;
        if (filter === 'custom' && builtIns.has(e.id)) continue;
        const profile = window.Anatomy.resolve(e);
        if (query) {
          const terms = [e.name, ...D.searchNames(e), e.category, e.equipment,
            window.Anatomy.names([...profile.primary,...profile.secondary])];
          if (!terms.some(text => D.searchKey(text).includes(query))) continue;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.pick = e.id;
        button.disabled = used.has(e.id);
        button.innerHTML = '<span class="wk-model">' + window.Anatomy.preview(profile) +
          '</span><span class="wk-description"><strong></strong><span class="wk-info"></span><span class="wk-last"></span></span><span class="wk-select"></span>';
        one(button, 'strong').textContent = e.name;
        one(button, '.wk-info').textContent = [e.category, e.equipment].filter(Boolean).join(' · ');
        one(button, '.wk-last').textContent = historyText(e.id);
        fragment.append(button);
      }
      if (!fragment.childElementCount) {
        const message = document.createElement('p');
        message.className = 'wk-caption';
        message.textContent = filter === 'all' ? '没有匹配的动作' : '没有匹配的动作，可切换到「全部」';
        fragment.append(message);
      }
      results.replaceChildren(fragment);
      results.scrollTop = 0;
      syncSelection();
    }

    function choose(target = null) {
      replacing = target;
      chosen.clear();
      search.value = '';
      filter = selected().length ? 'split' : 'all';
      refresh();
      renderResults();
      apply.textContent = target ? '替换动作' : '加入训练';
      picker.showModal();
    }

    const filled = parent => all(parent,'input').some(input => input.value !== '' || input.validity.badInput);
    const confirmLoss = (card, action) => !filled(card) ||
      confirmAction(action === '沿用上次' ? '沿用上次组次？' : action + '动作？',
        '将清除「' + one(card, 'h3').textContent + '」本次填写的组次。', action, '取消');

    picker.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-dismiss')) picker.close();
      if (button.dataset.filter) {
        filter = button.dataset.filter;
        renderResults();
      }
      if (button.dataset.pick) {
        const id = button.dataset.pick;
        if (chosen.has(id)) chosen.delete(id);
        else {
          if (replacing) chosen.clear();
          if (!replacing && list.children.length + chosen.size >= 100) {
            selection.textContent = '每天最多选择 100 个动作';
            return;
          }
          chosen.add(id);
        }
        syncSelection();
      }
      if (button !== apply || !chosen.size) return;
      if (replacing && !await confirmLoss(replacing, '替换')) return;
      if (!picker.open) return;
      const exercises = Array.from(chosen, id => getDB().exercises.find(e => e.id === id));
      if (exercises.some(e => !e)) { renderResults(); return; }
      const added = exercises.map(makeCard);
      if (replacing) replacing.replaceWith(added[0]);
      else list.append(...added);
      if (!manual) {
        const inferred = exercises.map(division).filter(Boolean);
        setSplits(inferred);
        manual = inferred.length > 0;
      }
      picker.close();
      updateOrder();
      onChange();
      added[0].scrollIntoView({block:'start'});
    });

    search.addEventListener('input', renderResults);
    add.addEventListener('click', () => choose());
    for (const button of splits) button.addEventListener('click', () => {
      manual = true;
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      onChange();
    });

    list.addEventListener('input', event => {
      const row = event.target.closest('.wk-set');
      syncRow(row, event.target.tagName === 'SELECT' ? Array.from(row.parentNode.children).indexOf(row) : undefined);
    });
    list.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      const card = button.closest('[data-workout]');
      const rows = one(card, '.wk-sets');
      if (button.hasAttribute('data-replace')) { choose(card); return; }
      if (button.hasAttribute('data-view-movement')) { openExercise(card.dataset.workout); return; }
      if (button.hasAttribute('data-options')) {
        const options = one(card, '.wk-options');
        options.hidden = !options.hidden;
        button.setAttribute('aria-expanded', String(!options.hidden));
        return;
      }
      if (button.hasAttribute('data-add-set')) {
        if (rows.children.length === 100) { toast('每个动作最多 100 组'); return; }
        const row = addRow(card, {}, one(rows.lastElementChild, 'select').value);
        one(row, '[data-kg]').focus();
        return;
      }
      if (button.hasAttribute('data-remove-set')) {
        const row = button.closest('.wk-set');
        if (filled(row) && !await confirmAction('移除这组记录？',
          one(card, 'h3').textContent + ' · 第 ' + one(row, '.wk-index').textContent + ' 组', '移除', '取消')) return;
        if (!list.contains(card)) return;
        if (rows.children.length === 1) addRow(card, {}, one(row, 'select').value);
        row.remove();
        all(rows, '.wk-set').forEach(syncRow);
      } else if (button.hasAttribute('data-use-last')) {
        const previousSets = previous.get(card.dataset.workout)?.sets;
        if (!previousSets || !await confirmLoss(card, '沿用上次')) return;
        if (!list.contains(card)) return;
        rows.replaceChildren();
        for (const set of previousSets) addRow(card, set);
      } else if (button.hasAttribute('data-remove')) {
        if (!await confirmLoss(card, '移除') || !list.contains(card)) return;
        card.remove();
      } else if (button.hasAttribute('data-up') || button.hasAttribute('data-down')) {
        if (button.hasAttribute('data-up')) card.previousElementSibling.before(card);
        else card.nextElementSibling.after(card);
        one(card, '[data-options]').focus();
        card.scrollIntoView({block:'nearest'});
      } else return;
      updateOrder();
      onChange();
    });
    return {load, read, refresh};
  }
  window.FormWorkout = {create};
})();
