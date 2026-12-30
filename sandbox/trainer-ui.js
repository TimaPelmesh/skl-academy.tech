(function () {
  const app = window.TrainerApp;
  if (!app) return;

  const storeKey = 'skl-trainer-' + (app.id || location.pathname);
  let taskIndex = 0;
  let stepIndex = 0;
  let hintLevel = 0;
  let resetArmed = false;
  const done = {};
  const stepAt = {};
  const history = [];
  let historyAt = -1;

  const terminal = document.getElementById('terminal');
  const input = document.getElementById('cmd');
  const form = document.getElementById('prompt-form');

  function print(text) {
    terminal.textContent += text + '\n';
    terminal.scrollTop = terminal.scrollHeight;
  }

  function focusCmd() {
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function saveProgress() {
    stepAt[app.tasks[taskIndex].id] = stepIndex;
    const payload = {
      done: done,
      taskIndex: taskIndex,
      stepIndex: stepIndex,
      stepAt: stepAt,
      snap: app.snapshot ? app.snapshot() : null
    };
    try { localStorage.setItem(storeKey, JSON.stringify(payload)); } catch (e) {}
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(storeKey);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function stepsWord(n) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return 'шаг';
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return 'шага';
    return 'шагов';
  }

  function stepsDone(task, i) {
    if (done[task.id]) return task.steps.length;
    if (i === taskIndex) return stepIndex;
    return stepAt[task.id] || 0;
  }

  function progressValue() {
    let units = 0;
    app.tasks.forEach(function (task, i) {
      const total = task.steps.length || 1;
      units += Math.min(1, stepsDone(task, i) / total);
    });
    return Math.round((units / app.tasks.length) * 100);
  }

  function allDone() {
    return app.tasks.every(function (item) { return done[item.id]; });
  }

  function setStatus(text, kind) {
    const el = document.getElementById('status');
    el.textContent = text || '';
    el.className = 'status' + (kind ? ' is-' + kind : '');
  }

  function renderFacts() {
    const box = document.getElementById('case-facts');
    if (!box) return;
    const task = app.tasks[taskIndex];
    const facts = app.facts ? app.facts(task) : [];
    if (!facts.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = facts.map(function (fact) {
      return '<div class="fact' + (fact.done ? ' is-done' : '') + '"><span>' +
        esc(fact.label) + '</span><span>' + esc(fact.value) + '</span></div>';
    }).join('');
  }

  function segmentPath(a, b) {
    const mid = (a[1] + b[1]) / 2;
    return 'M ' + a[0] + ' ' + a[1] + ' C ' + a[0] + ' ' + mid + ', ' + b[0] + ' ' + mid + ', ' + b[0] + ' ' + b[1];
  }

  function roadSpots() {
    const row = 96;
    return app.tasks.map(function (_, i) {
      return [i % 2 === 0 ? 32 : 88, 28 + i * row];
    });
  }

  function paintStage(btn, task, i) {
    btn.className = 'stage' + (i % 2 ? ' is-flip' : '') + (i === taskIndex ? ' is-current' : '') + (done[task.id] ? ' is-done' : '');
    const icon = btn.querySelector('.stage-icon');
    if (icon) icon.textContent = done[task.id] ? '✓' : (app.icons[task.id] || String(i + 1));
  }

  function updateRoadFill() {
    document.querySelectorAll('.road-seg').forEach(function (seg, i) {
      const passed = !!(app.tasks[i] && done[app.tasks[i].id]);
      seg.classList.toggle('is-done', passed);
    });
  }

  function buildRoad() {
    const road = document.getElementById('road');
    if (!road) return;
    const spots = roadSpots();
    const height = 56 + app.tasks.length * 96;
    let paths = '';
    for (let i = 1; i < spots.length; i++) {
      const d = segmentPath(spots[i - 1], spots[i]);
      const passed = done[app.tasks[i - 1].id] ? ' is-done' : '';
      paths += '<path class="road-base" d="' + d + '"></path>' +
        '<path class="road-seg' + passed + '" d="' + d + '"></path>';
    }
    road.style.height = height + 'px';
    road.innerHTML = '<svg class="road-svg" viewBox="0 0 120 ' + height + '" preserveAspectRatio="none" aria-hidden="true">' +
      paths +
      '</svg>';
    const roadW = road.clientWidth || 320;
    app.tasks.forEach(function (task, i) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const x = (spots[i][0] / 120) * roadW;
      btn.style.top = (spots[i][1] - 26) + 'px';
      btn.style.left = Math.max(0, Math.min(roadW - 96, x - 48)) + 'px';
      btn.innerHTML = '<span class="stage-icon"></span><span class="stage-name">' + esc(task.title) + '</span>';
      btn.addEventListener('click', function () { openTask(i); });
      paintStage(btn, task, i);
      road.appendChild(btn);
    });
    road.dataset.ready = '1';
  }

  function renderTopics(scrollCurrent) {
    const road = document.getElementById('road');
    if (!road) return;
    if (!road.dataset.ready || road.querySelectorAll('.stage').length !== app.tasks.length) {
      buildRoad();
    } else {
      app.tasks.forEach(function (task, i) {
        const btn = road.querySelectorAll('.stage')[i];
        if (btn) paintStage(btn, task, i);
      });
    }
    updateRoadFill();
    if (scrollCurrent) {
      const current = road.querySelector('.stage.is-current');
      if (current) current.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderScene() {
    const box = document.getElementById('scene');
    if (!box) return;
    if (!app.scene) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = app.scene(app.tasks[taskIndex]);
  }

  function currentHint() {
    const task = app.tasks[taskIndex];
    if (hintLevel < 1 || stepIndex >= task.steps.length) return '';
    const hints = task.steps[stepIndex].hints || [];
    return hints[Math.min(hintLevel, hints.length) - 1] || '';
  }

  function renderSteps() {
    const task = app.tasks[taskIndex];
    const list = document.getElementById('step-list');
    const current = done[task.id] ? task.steps.length : stepIndex;
    const hint = currentHint();
    list.innerHTML = task.steps.map(function (step, i) {
      const state = i < current ? 'is-done' : (i === current && !done[task.id] ? 'is-current' : '');
      const mark = i < current ? '✓' : String(i + 1);
      const hintHtml = state === 'is-current' && hint
        ? '<span class="hint-inline">' + esc(hint) + '</span>'
        : '';
      return '<li class="' + state + '"><span class="mark">' + mark + '</span><span>' +
        esc(step.text) + hintHtml + '</span></li>';
    }).join('');
    const total = task.steps.length;
    const shown = done[task.id] ? total : Math.min(stepIndex + 1, total);
    document.getElementById('step-count').textContent = done[task.id]
      ? 'Уровень закрыт · ' + total + ' ' + stepsWord(total)
      : 'Шаг ' + shown + ' из ' + total;
    const hintBtn = document.getElementById('hint-btn');
    if (hintBtn) hintBtn.hidden = !!done[task.id];
  }

  function renderRecap() {
    const task = app.tasks[taskIndex];
    const box = document.getElementById('recap');
    const list = document.getElementById('recap-list');
    if (!done[task.id] || !task.recap || !task.recap.length) {
      box.hidden = true;
      return;
    }
    list.innerHTML = task.recap.map(function (line) { return '<li>' + esc(line) + '</li>'; }).join('');
    box.hidden = false;
  }

  function updateProgressUi() {
    const pct = progressValue();
    document.getElementById('progress-label').textContent = pct + '%';
    document.getElementById('progress-fill').style.width = pct + '%';
  }

  function renderBrief() {
    const task = app.tasks[taskIndex];
    document.getElementById('task-title').textContent = task.title;
    document.getElementById('task-goal').textContent = task.goal;
    document.getElementById('host-label').textContent = app.place(task);
    const skill = document.getElementById('case-skill');
    if (skill) skill.textContent = task.skill || task.title;
    document.getElementById('now-step').textContent = stepIndex < task.steps.length
      ? task.steps[stepIndex].text
      : 'Уровень закрыт. Можно открыть следующий слева или повторить команды.';
    document.getElementById('prompt-label').textContent = app.prompt();
    hintLevel = 0;
    setStatus(done[task.id] ? 'Уровень закрыт.' : '', done[task.id] ? 'ok' : '');
    renderSteps();
    renderFacts();
    renderScene();
    renderRecap();
  }

  function showSuccess(finished) {
    if (finished) {
      showFinish();
      return;
    }
    const modal = document.getElementById('success-modal');
    if (!modal) return;
    const task = app.tasks[taskIndex];
    document.getElementById('success-title').textContent = 'Уровень закрыт';
    document.getElementById('success-text').textContent =
      '«' + task.title + '» выполнен. Проверьте справку и переходите дальше.';
    const nextBtn = document.getElementById('success-next');
    nextBtn.hidden = taskIndex >= app.tasks.length - 1;
    modal.hidden = false;
    nextBtn.hidden ? document.getElementById('success-close').focus() : nextBtn.focus();
  }

  function hideSuccess() {
    const modal = document.getElementById('success-modal');
    if (modal) modal.hidden = true;
    focusCmd();
  }

  function showFinish() {
    const panel = document.getElementById('finish');
    if (!panel) return;
    document.getElementById('finish-topics').innerHTML = app.tasks.map(function (task) {
      return '<li>' + esc(app.place(task) + ' — ' + task.title) + '</li>';
    }).join('');
    document.getElementById('finish-cheat').textContent = (app.cheatSheet || []).join('\n');
    panel.hidden = false;
    document.getElementById('finish-close').focus();
  }

  function hideFinish() {
    const panel = document.getElementById('finish');
    if (panel) panel.hidden = true;
    focusCmd();
  }

  function openTask(i, restored) {
    if (app.tasks[taskIndex]) stepAt[app.tasks[taskIndex].id] = stepIndex;
    taskIndex = i;
    if (!restored) {
      stepIndex = done[app.tasks[i].id] ? app.tasks[i].steps.length : (stepAt[app.tasks[i].id] || 0);
    }
    input.value = '';
    app.enter(app.tasks[i]);
    if (!restored) {
      terminal.textContent = '';
      print(app.intro(app.tasks[i]));
    }
    renderTopics();
    renderBrief();
    updateProgressUi();
    saveProgress();
    focusCmd();
    const work = document.querySelector('.work');
    if (work) {
      work.scrollTop = 0;
      work.classList.remove('is-lesson-enter');
      void work.offsetWidth;
      work.classList.add('is-lesson-enter');
    }
    renderTopics(true);
  }

  function afterCommand(raw) {
    const task = app.tasks[taskIndex];
    renderFacts();
    renderScene();
    if (stepIndex >= task.steps.length) return;
    if (app.stepOk(taskIndex, stepIndex, raw)) {
      stepIndex += 1;
      print('Шаг выполнен.');
      if (stepIndex >= task.steps.length) {
        done[task.id] = true;
        print('Уровень «' + task.title + '» закрыт.');
        renderTopics();
        renderBrief();
        updateProgressUi();
        saveProgress();
        showSuccess(allDone());
        return;
      }
      renderTopics();
      renderBrief();
      setStatus('Шаг выполнен. Дальше: ' + task.steps[stepIndex].text, 'ok');
      updateProgressUi();
      saveProgress();
      return;
    }
    if (String(raw || '').trim()) {
      print('Шаг ещё не закрыт. Сейчас нужно: ' + task.steps[stepIndex].text);
      setStatus('Команда выполнена, но текущий шаг ещё не закрыт.', 'miss');
    }
  }

  function completeInput() {
    const typed = input.value;
    const task = app.tasks[taskIndex];
    const step = task.steps[Math.min(stepIndex, task.steps.length - 1)];
    if (typed && step && step.hints) {
      const hintHits = step.hints.filter(function (hint) {
        return /^[A-Za-z\/]/.test(hint) && hint.indexOf(typed) === 0 && hint !== typed;
      });
      if (hintHits.length === 1) {
        input.value = hintHits[0];
        return;
      }
    }
    if (!app.complete) return;
    const result = app.complete(typed);
    if (!result) return;
    if (typeof result === 'string') {
      input.value = result;
      return;
    }
    if (result.value) input.value = result.value;
    if (result.list && result.list.length > 1) print(result.list.join('  '));
  }

  function runLine(raw) {
    input.value = '';
    if (raw.trim() === 'clear') {
      terminal.textContent = '';
      return;
    }
    print(app.prompt() + ' ' + raw);
    const out = app.run(raw);
    if (out) print(out);
    document.getElementById('prompt-label').textContent = app.prompt();
    afterCommand(raw);
  }

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      form.requestSubmit();
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      completeInput();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      historyAt = historyAt < 0 ? history.length - 1 : Math.max(0, historyAt - 1);
      input.value = history[historyAt];
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyAt < 0) return;
      historyAt += 1;
      if (historyAt >= history.length) {
        historyAt = -1;
        input.value = '';
      } else {
        input.value = history[historyAt];
      }
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const raw = input.value;
    if (raw.trim()) {
      history.push(raw);
      historyAt = -1;
    }
    runLine(raw);
  });

  document.getElementById('hint-btn').addEventListener('click', function () {
    const task = app.tasks[taskIndex];
    if (stepIndex >= task.steps.length) return;
    const hints = task.steps[stepIndex].hints;
    hintLevel = Math.min(hintLevel + 1, hints.length);
    renderSteps();
    const current = document.querySelector('.step-list .is-current');
    if (current) current.scrollIntoView({ block: 'nearest' });
  });

  document.getElementById('reset-task').addEventListener('click', function () {
    done[app.tasks[taskIndex].id] = false;
    stepAt[app.tasks[taskIndex].id] = 0;
    stepIndex = 0;
    app.reset(app.tasks[taskIndex]);
    openTask(taskIndex);
  });

  function clearProgress() {
    resetArmed = false;
    if (resetAll) resetAll.textContent = 'Сбросить прогресс';
    Object.keys(done).forEach(function (key) { delete done[key]; });
    Object.keys(stepAt).forEach(function (key) { delete stepAt[key]; });
    stepIndex = 0;
    try { localStorage.removeItem(storeKey); } catch (e) {}
    app.tasks.forEach(function (task) { app.reset(task); });
    terminal.textContent = '';
    hideFinish();
    openTask(0);
  }

  const resetAll = document.getElementById('reset-progress');
  if (resetAll) {
    resetAll.addEventListener('click', function () {
      if (!resetArmed) {
        resetArmed = true;
        resetAll.textContent = 'Нажмите ещё раз, чтобы сбросить';
        setTimeout(function () {
          resetArmed = false;
          resetAll.textContent = 'Сбросить прогресс';
        }, 4000);
        return;
      }
      clearProgress();
    });
  }

  const successClose = document.getElementById('success-close');
  const successNext = document.getElementById('success-next');
  if (successClose) successClose.addEventListener('click', hideSuccess);
  if (successNext) {
    successNext.addEventListener('click', function () {
      hideSuccess();
      if (taskIndex < app.tasks.length - 1) openTask(taskIndex + 1);
    });
  }

  const finishClose = document.getElementById('finish-close');
  const finishAgain = document.getElementById('finish-again');
  if (finishClose) finishClose.addEventListener('click', hideFinish);
  if (finishAgain) {
    finishAgain.addEventListener('click', function () {
      clearProgress();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    hideSuccess();
    hideFinish();
  });

  document.getElementById('terminal').addEventListener('click', function () { focusCmd(); });

  const themeKey = 'skl-course-theme';
  const themeToggle = document.getElementById('theme-toggle');

  function applyTheme(dark) {
    document.documentElement.classList.toggle('dark-theme', dark);
    document.body.classList.toggle('dark-theme', dark);
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
      themeToggle.title = dark ? 'Светлая тема' : 'Тёмная тема';
    }
  }

  applyTheme(localStorage.getItem(themeKey) === 'dark');
  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      const dark = !document.documentElement.classList.contains('dark-theme');
      applyTheme(dark);
      try { localStorage.setItem(themeKey, dark ? 'dark' : 'light'); } catch (e) {}
    });
  }

  window.addEventListener('resize', function () {
    const road = document.getElementById('road');
    if (road) road.dataset.ready = '';
    renderTopics(false);
  });

  const saved = loadProgress();
  if (saved && saved.snap && app.restore) app.restore(saved.snap);
  if (saved && saved.done) {
    Object.keys(saved.done).forEach(function (key) { done[key] = saved.done[key]; });
  }
  if (saved && saved.stepAt) {
    Object.keys(saved.stepAt).forEach(function (key) { stepAt[key] = saved.stepAt[key]; });
  }
  if (saved && typeof saved.taskIndex === 'number') {
    taskIndex = Math.max(0, Math.min(app.tasks.length - 1, saved.taskIndex));
    stepIndex = saved.stepIndex || 0;
    openTask(taskIndex, true);
    terminal.textContent = '';
    print(app.intro(app.tasks[taskIndex]));
    print('Прогресс восстановлен.');
    if (allDone()) showFinish();
  } else {
    openTask(0);
  }
})();
