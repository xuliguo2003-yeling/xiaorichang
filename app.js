/* ============================================================
   小日常 · 待办与习惯打卡
   纯原生 JavaScript，无依赖。数据保存在浏览器 localStorage。
   ============================================================ */

(() => {
  'use strict';

  /* ---------- 常量 ---------- */

  const STORAGE_KEY = 'xiaorichang.v1';
  const TONES = 5;
  const MAX_TASK_LEN = 80;
  const MAX_HABIT_LEN = 20;
  const TOAST_PLAIN_MS = 2600;
  const TOAST_ACTION_MS = 6500;
  const MILESTONES = new Set([3, 7, 14, 21, 30, 50, 66, 100, 150, 200, 300, 365]);
  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  const EMOJIS = [
    { char: '🌱', name: '小芽' },
    { char: '💧', name: '水滴' },
    { char: '📖', name: '书本' },
    { char: '🏃', name: '跑步' },
    { char: '🌙', name: '月亮' },
    { char: '🧘', name: '冥想' },
    { char: '🥗', name: '沙拉' },
    { char: '✍️', name: '书写' },
    { char: '🎨', name: '画画' },
    { char: '☀️', name: '太阳' },
    { char: '🧹', name: '打扫' },
    { char: '🎸', name: '吉他' },
    { char: '🛌', name: '休息' },
    { char: '💪', name: '力量' },
    { char: '🚶', name: '散步' },
    { char: '🤸', name: '舒展' },
  ];

  const ICONS = {
    checkSmall:
      '<svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.4 6.3 4.9 8.8 9.7 3.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check:
      '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.3 6.6 11.6 12.9 4.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    star:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3.7 2.55 5.17 5.7.83-4.12 4.02.97 5.68L12 16.72 6.9 19.4l.97-5.68L3.75 9.7l5.7-.83L12 3.7Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    edit:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14.7 5.3 4 4M4 20l1-4.2L16.4 4.4a1.4 1.4 0 0 1 2 0l1.2 1.2a1.4 1.4 0 0 1 0 2L8.2 19 4 20Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    trash:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.8 7l.9 12.1a1.4 1.4 0 0 0 1.4 1.3h5.8a1.4 1.4 0 0 0 1.4-1.3L17.2 7M10 11v5.4M14 11v5.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /* ---------- 小工具 ---------- */

  const $ = (id) => document.getElementById(id);

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch]);
  }

  function cleanText(value, maxLength) {
    return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength).trim();
  }

  function truncate(value, maxLength) {
    const chars = Array.from(String(value));
    return chars.length > maxLength ? `${chars.slice(0, maxLength).join('')}…` : String(value);
  }

  function uid() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
    return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function snapshot() {
    return JSON.parse(JSON.stringify(state));
  }

  function prefersReducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ---------- 日期 ---------- */

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function dateKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseDateKey(key) {
    const [year, month, day] = String(key).split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function shiftKey(key, days) {
    const date = parseDateKey(key);
    date.setDate(date.getDate() + days);
    return dateKey(date);
  }

  function isValidDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = parseDateKey(value);
    return dateKey(date) === value;
  }

  function mdLabel(key) {
    const date = parseDateKey(key);
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
  }

  function greetingForHour(hour) {
    if (hour < 5) return '夜深了';
    if (hour < 9) return '早上好';
    if (hour < 12) return '上午好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    if (hour < 23) return '晚上好';
    return '夜深了';
  }

  /* ---------- 状态 ---------- */

  function defaultState() {
    const now = Date.now();
    const seeds = [
      { name: '喝够 8 杯水', emoji: '💧', tone: 0 },
      { name: '读 20 分钟书', emoji: '📖', tone: 1 },
      { name: '活动一下身体', emoji: '🤸', tone: 2 },
    ];
    return {
      version: 1,
      tasks: [],
      habits: seeds.map((seed, index) => ({
        id: uid(),
        ...seed,
        createdAt: now + index,
        history: {},
      })),
    };
  }

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tasks) || !Array.isArray(raw.habits)) {
      return null;
    }

    const seenIds = new Set();
    const takeId = (value) => {
      if (typeof value === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(value) && !seenIds.has(value)) {
        seenIds.add(value);
        return value;
      }
      let id;
      do {
        id = uid();
      } while (seenIds.has(id));
      seenIds.add(id);
      return id;
    };

    const tasks = [];
    for (const item of raw.tasks) {
      if (!item || typeof item !== 'object') continue;
      const text = cleanText(item.text, MAX_TASK_LEN);
      if (!text) continue;
      const done = item.done === true;
      const doneAt = Number.isFinite(item.doneAt) ? item.doneAt : Date.now();
      tasks.push({
        id: takeId(item.id),
        text,
        done,
        important: item.important === true,
        createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        doneOn: done ? (isValidDateKey(item.doneOn) ? item.doneOn : dateKey()) : null,
        doneAt: done ? doneAt : null,
      });
    }

    const habits = [];
    for (const item of raw.habits) {
      if (!item || typeof item !== 'object') continue;
      const name = cleanText(item.name, MAX_HABIT_LEN);
      if (!name) continue;
      const history = {};
      if (item.history && typeof item.history === 'object') {
        for (const key of Object.keys(item.history)) {
          if (item.history[key] === true && isValidDateKey(key)) history[key] = true;
        }
      }
      const emoji =
        typeof item.emoji === 'string' && item.emoji.trim() && item.emoji.length <= 12
          ? item.emoji.trim()
          : '🌱';
      const tone =
        Number.isInteger(item.tone) && item.tone >= 0 && item.tone < TONES ? item.tone : habits.length % TONES;
      habits.push({
        id: takeId(item.id),
        name,
        emoji,
        tone,
        createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
        history,
      });
    }

    return { version: 1, tasks, habits };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const normalized = normalizeState(JSON.parse(raw));
        if (normalized) return normalized;
      }
    } catch (error) {
      console.warn('小日常：读取本地数据失败', error);
    }
    const fresh = defaultState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch (error) {
      console.warn('小日常：本地存储不可用', error);
    }
    return fresh;
  }

  let state = loadState();
  let today = dateKey();
  let editingTaskId = null;
  let pendingEmoji = EMOJIS[0].char;
  let storageWarned = false;
  let toastTimer = null;
  let toastAction = null;

  let els = {};

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn('小日常：保存失败', error);
      if (!storageWarned) {
        storageWarned = true;
        showToast('浏览器没能保存数据，记得导出备份', { duration: 4500 });
      }
      return false;
    }
  }

  /* ---------- 提示条 ---------- */

  function hideToast() {
    clearTimeout(toastTimer);
    toastTimer = null;
    toastAction = null;
    els.toast.classList.remove('is-visible');
  }

  function showToast(message, options = {}) {
    clearTimeout(toastTimer);
    toastAction = typeof options.onAction === 'function' ? options.onAction : null;
    els.toast.replaceChildren();

    const messageEl = document.createElement('span');
    messageEl.className = 'toast__message';
    messageEl.textContent = message;
    els.toast.appendChild(messageEl);

    if (toastAction) {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'toast__action';
      actionBtn.textContent = options.actionLabel || '撤销';
      actionBtn.addEventListener('click', () => {
        const action = toastAction;
        hideToast();
        if (action) action();
      });
      els.toast.appendChild(actionBtn);
    }

    els.toast.classList.add('is-visible');
    const duration = options.duration ?? (toastAction ? TOAST_ACTION_MS : TOAST_PLAIN_MS);
    toastTimer = setTimeout(() => {
      toastTimer = null;
      toastAction = null;
      els.toast.classList.remove('is-visible');
    }, duration);
  }

  function restoreSnapshot(before) {
    state = before;
    today = dateKey();
    editingTaskId = null;
    save();
    render();
    showToast('已撤销');
  }

  /* ---------- 彩纸 ---------- */

  function celebrate() {
    if (prefersReducedMotion()) return;
    const colors = ['#d97757', '#2f5d50', '#f2cc8f', '#8ab39b', '#e8a7a0', '#f7e8d3', '#e3a640'];
    for (let index = 0; index < 34; index += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.setProperty('--x', `${Math.random() * 100}vw`);
      piece.style.setProperty('--w', `${5 + Math.random() * 6}px`);
      piece.style.setProperty('--h', `${8 + Math.random() * 8}px`);
      piece.style.setProperty('--r', Math.random() > 0.45 ? '999px' : '2px');
      piece.style.setProperty('--c', colors[index % colors.length]);
      piece.style.setProperty('--dur', `${1100 + Math.random() * 900}ms`);
      piece.style.setProperty('--delay', `${Math.random() * 180}ms`);
      piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`);
      piece.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
      els.confettiLayer.appendChild(piece);
      piece.addEventListener('animationend', () => piece.remove(), { once: true });
    }
  }

  /* ---------- 渲染：头部与进度 ---------- */

  function renderHeader() {
    els.greeting.textContent = greetingForHour(new Date().getHours());
    const date = parseDateKey(today);
    els.dateText.textContent = `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
    els.weekdayText.textContent = WEEKDAYS[date.getDay()];
  }

  function getVisibleTasks() {
    return state.tasks.filter((task) => !task.done || task.doneOn === today);
  }

  function renderProgress() {
    const visible = getVisibleTasks();
    const taskTotal = visible.length;
    const taskDone = visible.filter((task) => task.done).length;
    const habitTotal = state.habits.length;
    const habitDone = state.habits.filter((habit) => habit.history[today] === true).length;
    const done = taskDone + habitDone;
    const total = taskTotal + habitTotal;
    const pct = total === 0 ? 0 : done === total ? 100 : Math.min(99, Math.round((done / total) * 100));

    els.progressPct.textContent = String(pct);
    els.ringFg.style.strokeDashoffset = String(100 - pct);
    els.ringFg.style.opacity = pct === 0 ? '0' : '1';
    els.progressBox.setAttribute('aria-valuenow', String(pct));
    els.progressBox.setAttribute('aria-valuetext', `今日进度 ${pct}%，已完成 ${done} 项，共 ${total} 项`);
    els.progressDetail.textContent =
      total === 0
        ? '从一件小事开始'
        : done === total
          ? `${done} / ${total} · 全部完成`
          : `${done} / ${total} 已完成`;
  }

  /* ---------- 渲染：待办 ---------- */

  function taskNode(task) {
    const editing = editingTaskId === task.id;
    const safe = escapeHTML(task.text);
    const classes = ['task'];
    if (task.done) classes.push('task--done');
    if (task.important && !task.done) classes.push('task--important');
    if (editing) classes.push('task--editing');

    const body = editing
      ? `<input class="task-edit" type="text" maxlength="${MAX_TASK_LEN}" value="${safe}" aria-label="编辑待办内容">`
      : `<span class="task-text">${safe}</span>`;

    let tail;
    if (editing) {
      tail = '<span class="task-edit-hint">回车保存 · Esc 取消</span>';
    } else {
      const star = task.done
        ? ''
        : `<button type="button" class="mini-btn star${task.important ? ' is-on' : ''}" data-action="star" aria-pressed="${task.important}" aria-label="${task.important ? '取消重点' : '标为重点'}：${safe}" title="${task.important ? '取消重点' : '标为重点'}">${ICONS.star}</button>`;
      tail = `<div class="task-actions">${star}<button type="button" class="mini-btn" data-action="edit" aria-label="编辑：${safe}" title="编辑">${ICONS.edit}</button><button type="button" class="mini-btn danger" data-action="delete" aria-label="删除：${safe}" title="删除">${ICONS.trash}</button></div>`;
    }

    return `<li class="${classes.join(' ')}" data-task-id="${task.id}">
      <label class="check"><input type="checkbox" data-action="toggle" ${task.done ? 'checked' : ''} aria-label="${task.done ? '标为未完成' : '标记完成'}：${safe}"><span class="check__box" aria-hidden="true">${ICONS.checkSmall}</span></label>
      ${body}
      ${tail}
    </li>`;
  }

  function renderTasks() {
    const visible = getVisibleTasks();
    const active = visible
      .filter((task) => !task.done)
      .sort((a, b) => Number(b.important) - Number(a.important) || b.createdAt - a.createdAt);
    const done = visible
      .filter((task) => task.done)
      .sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));

    if (editingTaskId && !visible.some((task) => task.id === editingTaskId)) {
      editingTaskId = null;
    }

    const total = visible.length;
    els.todoSummary.textContent =
      total === 0
        ? '今天还没有安排，慢慢想。'
        : active.length === 0
          ? '全部完成了，给自己一点掌声。'
          : `还有 ${active.length} 件小事，一件一件来。`;
    els.todoCount.hidden = total === 0;
    els.todoCount.textContent = `${done.length} / ${total}`;
    els.todoCount.setAttribute('aria-label', `已完成 ${done.length} 件，共 ${total} 件`);

    const parts = [];
    for (const task of active) parts.push(taskNode(task));
    if (done.length) {
      parts.push(`<li class="task-divider" aria-hidden="true"><span>已完成 · ${done.length}</span></li>`);
      for (const task of done) parts.push(taskNode(task));
    }

    els.taskList.innerHTML = parts.join('');
    els.taskList.hidden = total === 0;
    els.taskEmpty.hidden = total !== 0;
    els.todoFoot.hidden = total === 0;
    els.clearDoneBtn.hidden = done.length === 0;
  }

  function findTaskEl(id) {
    return els.taskList.querySelector(`[data-task-id="${id}"]`);
  }

  function focusTask(id, selector) {
    const root = findTaskEl(id);
    const target = root && root.querySelector(selector);
    if (target) target.focus({ preventScroll: true });
  }

  /* ---------- 待办交互 ---------- */

  function toggleTask(id, checked) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task || task.done === checked) return;
    hideToast();
    task.done = checked;
    if (checked) {
      task.doneOn = today;
      task.doneAt = Date.now();
    } else {
      task.doneOn = null;
      task.doneAt = null;
    }
    save();
    render();
    focusTask(id, '.check input');

    const visible = getVisibleTasks();
    if (checked && visible.length > 0 && visible.every((item) => item.done)) {
      celebrate();
      showToast('今日待办全部完成，漂亮！');
    }
  }

  function toggleStar(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    hideToast();
    task.important = !task.important;
    save();
    render();
    focusTask(id, '[data-action="star"]');
  }

  function beginEdit(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    hideToast();
    editingTaskId = id;
    render();
    const input = findTaskEl(id)?.querySelector('.task-edit');
    if (input) {
      input.focus();
      input.select();
    }
  }

  function commitEdit(rawValue) {
    if (!editingTaskId) return;
    const id = editingTaskId;
    editingTaskId = null;
    const task = state.tasks.find((item) => item.id === id);
    if (!task) {
      render();
      return;
    }
    const text = cleanText(rawValue, MAX_TASK_LEN);
    if (!text) {
      render();
      showToast('内容不能为空，原文已经帮你留着');
      focusTask(id, '[data-action="edit"]');
      return;
    }
    if (text !== task.text) {
      task.text = text;
      save();
    }
    render();
    focusTask(id, '[data-action="edit"]');
  }

  function cancelEdit() {
    if (!editingTaskId) return;
    const id = editingTaskId;
    editingTaskId = null;
    render();
    focusTask(id, '[data-action="edit"]');
  }

  function deleteTask(id) {
    const index = state.tasks.findIndex((item) => item.id === id);
    if (index === -1) return;
    hideToast();
    const before = snapshot();
    const [removed] = state.tasks.splice(index, 1);
    if (editingTaskId === id) editingTaskId = null;
    save();
    render();
    showToast(`已删除「${truncate(removed.text, 20)}」`, {
      actionLabel: '撤销',
      onAction: () => restoreSnapshot(before),
    });
    els.taskInput.focus({ preventScroll: true });
  }

  function clearCompleted() {
    const completed = state.tasks.filter((task) => task.done && task.doneOn === today);
    if (!completed.length) return;
    hideToast();
    const before = snapshot();
    state.tasks = state.tasks.filter((task) => !(task.done && task.doneOn === today));
    save();
    render();
    showToast(`已清除 ${completed.length} 件已完成待办`, {
      actionLabel: '撤销',
      onAction: () => restoreSnapshot(before),
    });
    els.taskInput.focus({ preventScroll: true });
  }

  function handleTaskSubmit(event) {
    event.preventDefault();
    const text = cleanText(els.taskInput.value, MAX_TASK_LEN);
    if (!text) {
      hideToast();
      els.taskInput.value = '';
      els.taskForm.classList.remove('shake');
      void els.taskForm.offsetWidth;
      els.taskForm.classList.add('shake');
      showToast('先写点什么吧');
      els.taskInput.focus();
      return;
    }
    hideToast();
    state.tasks.push({
      id: uid(),
      text,
      done: false,
      important: false,
      createdAt: Date.now(),
      doneOn: null,
      doneAt: null,
    });
    els.taskInput.value = '';
    save();
    render();
    els.taskInput.focus();
  }

  /* ---------- 渲染：习惯 ---------- */

  function getHabitStreak(habit, key) {
    let cursor = habit.history[key] ? key : shiftKey(key, -1);
    let streak = 0;
    while (habit.history[cursor] === true && streak < 3660) {
      streak += 1;
      cursor = shiftKey(cursor, -1);
    }
    return streak;
  }

  function streakText(checked, streak) {
    if (checked) return streak <= 1 ? '连续 1 天，开个好头' : `已连续 ${streak} 天`;
    if (streak > 0) return `已连续 ${streak} 天 · 今天还没打卡`;
    return '今天还没打卡';
  }

  function habitNode(habit) {
    const checked = habit.history[today] === true;
    const streak = getHabitStreak(habit, today);
    const safeName = escapeHTML(habit.name);
    const dots = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const key = shiftKey(today, -offset);
      const on = habit.history[key] === true;
      const classes = [];
      if (on) classes.push('is-on');
      if (offset === 0) classes.push('is-today');
      dots.push(
        `<i${classes.length ? ` class="${classes.join(' ')}"` : ''} title="${mdLabel(key)} · ${on ? '已打卡' : '未打卡'}"></i>`
      );
    }

    return `<div class="habit${checked ? ' is-checked' : ''}" data-tone="${habit.tone}" data-habit-id="${habit.id}">
      <button type="button" class="habit__toggle" data-action="toggle" aria-pressed="${checked}" aria-label="${checked ? '取消今天的打卡' : '今天打卡'}：${safeName}">
        <span class="habit__emoji" aria-hidden="true">${escapeHTML(habit.emoji)}</span>
        <span class="habit__info">
          <span class="habit__name">${safeName}</span>
          <span class="habit__sub">
            <span class="habit__dots" aria-hidden="true">${dots.join('')}</span>
            <span class="habit__streak">${escapeHTML(streakText(checked, streak))}</span>
          </span>
        </span>
        <span class="habit__check" aria-hidden="true">${ICONS.check}</span>
      </button>
      <button type="button" class="habit__del" data-action="delete" aria-label="删除习惯：${safeName}" title="删除这个习惯">${ICONS.trash}</button>
    </div>`;
  }

  function renderHabits() {
    const hasHabits = state.habits.length > 0;
    els.habitList.innerHTML = state.habits.map(habitNode).join('');
    els.habitList.hidden = !hasHabits;
    els.habitEmpty.hidden = hasHabits;
    els.habitTip.hidden = !hasHabits;
  }

  function findHabitEl(id) {
    return els.habitList.querySelector(`[data-habit-id="${id}"]`);
  }

  function focusHabit(id, selector) {
    const root = findHabitEl(id);
    const target = root && root.querySelector(selector);
    if (target) target.focus({ preventScroll: true });
  }

  /* ---------- 习惯交互 ---------- */

  function toggleHabit(id) {
    const habit = state.habits.find((item) => item.id === id);
    if (!habit) return;
    hideToast();
    const wasChecked = habit.history[today] === true;
    const wasAllChecked = state.habits.length > 0 && state.habits.every((item) => item.history[today] === true);

    if (wasChecked) {
      delete habit.history[today];
    } else {
      habit.history[today] = true;
    }

    save();
    render();
    focusHabit(id, '.habit__toggle');

    if (!wasChecked) {
      const streak = getHabitStreak(habit, today);
      const nowAllChecked = state.habits.length > 0 && state.habits.every((item) => item.history[today] === true);
      if (nowAllChecked && !wasAllChecked) {
        celebrate();
        showToast('今天的习惯全部打卡啦，真棒！');
      } else if (MILESTONES.has(streak)) {
        showToast(`连续 ${streak} 天，了不起！`);
      }
    }
  }

  function deleteHabit(id) {
    const habit = state.habits.find((item) => item.id === id);
    if (!habit) return;
    hideToast();
    const before = snapshot();
    state.habits = state.habits.filter((item) => item.id !== id);
    save();
    render();
    showToast(`已删除习惯「${truncate(habit.name, 14)}」`, {
      actionLabel: '撤销',
      onAction: () => restoreSnapshot(before),
    });
    els.addHabitBtn.focus({ preventScroll: true });
  }

  /* ---------- 新习惯弹窗 ---------- */

  function buildEmojiPicker() {
    els.emojiPicker.innerHTML = EMOJIS.map(
      (emoji) =>
        `<button type="button" class="emoji-option" data-emoji="${escapeHTML(emoji.char)}" aria-label="${escapeHTML(emoji.name)}" aria-pressed="false">${escapeHTML(emoji.char)}</button>`
    ).join('');
  }

  function syncEmojiPicker() {
    els.emojiPicker.querySelectorAll('.emoji-option').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.emoji === pendingEmoji));
    });
  }

  function setHabitError(message) {
    els.habitError.textContent = message || '';
    els.habitName.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function openHabitDialog() {
    hideToast();
    pendingEmoji = EMOJIS[0].char;
    syncEmojiPicker();
    els.habitName.value = '';
    setHabitError('');
    document.body.classList.add('modal-open');
    if (typeof els.habitDialog.showModal === 'function') {
      els.habitDialog.showModal();
    } else {
      els.habitDialog.setAttribute('open', '');
    }
    requestAnimationFrame(() => els.habitName.focus());
  }

  function closeHabitDialog() {
    document.body.classList.remove('modal-open');
    if (typeof els.habitDialog.close === 'function' && els.habitDialog.open) {
      els.habitDialog.close();
    } else {
      els.habitDialog.removeAttribute('open');
    }
  }

  function handleHabitSubmit(event) {
    event.preventDefault();
    const name = cleanText(els.habitName.value, MAX_HABIT_LEN);
    if (!name) {
      setHabitError('先给这个习惯起个名字吧。');
      els.habitName.focus();
      return;
    }
    if (state.habits.some((habit) => habit.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setHabitError('这个习惯已经在你的清单里啦。');
      els.habitName.select();
      return;
    }

    const counts = Array.from({ length: TONES }, () => 0);
    for (const habit of state.habits) counts[habit.tone] += 1;
    const tone = counts.indexOf(Math.min(...counts));
    const newHabit = {
      id: uid(),
      name,
      emoji: pendingEmoji,
      tone,
      createdAt: Date.now(),
      history: {},
    };
    state.habits.push(newHabit);
    save();
    closeHabitDialog();
    render();
    showToast(`「${truncate(name, 16)}」已加入，今天就可以开始。`);

    const newEl = findHabitEl(newHabit.id);
    const newButton = newEl && newEl.querySelector('.habit__toggle');
    if (newEl && newButton) {
      newButton.focus({ preventScroll: true });
      newEl.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }

  /* ---------- 备份 ---------- */

  function exportBackup() {
    hideToast();
    const payload = {
      app: 'xiaorichang',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `小日常-备份-${today}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('备份文件已导出。');
  }

  async function handleImportFile() {
    const file = els.importFile.files && els.importFile.files[0];
    els.importFile.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('这个文件有点大，不太像是小日常的备份。');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      const candidate =
        parsed && typeof parsed === 'object' && parsed.app === 'xiaorichang' && parsed.data
          ? parsed.data
          : parsed;
      const normalized = normalizeState(candidate);
      if (!normalized) throw new Error('invalid backup');
      hideToast();
      const before = snapshot();
      state = normalized;
      editingTaskId = null;
      save();
      render();
      showToast('备份已导入，数据恢复好了。', {
        actionLabel: '撤销',
        onAction: () => restoreSnapshot(before),
      });
    } catch (error) {
      console.warn('小日常：导入失败', error);
      showToast('这个文件读不懂，换一个小日常的备份试试。');
    }
  }

  /* ---------- 新的一天 ---------- */

  function checkNewDay() {
    const nowKey = dateKey();
    if (nowKey === today) return;
    today = nowKey;
    editingTaskId = null;
    hideToast();
    render();
    showToast('新的一天开始了，慢慢来。');
  }

  /* ---------- 主渲染 ---------- */

  function render() {
    const nowKey = dateKey();
    if (nowKey !== today) {
      today = nowKey;
      editingTaskId = null;
    }
    renderHeader();
    renderTasks();
    renderHabits();
    renderProgress();
  }

  /* ---------- 事件绑定与启动 ---------- */

  function bindEvents() {
    els.taskForm.addEventListener('submit', handleTaskSubmit);
    els.taskForm.addEventListener('animationend', (event) => {
      if (event.target === els.taskForm && event.animationName === 'shake') {
        els.taskForm.classList.remove('shake');
      }
    });
    els.taskList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const item = button.closest('[data-task-id]');
      if (!item) return;
      const action = button.dataset.action;
      if (action === 'star') toggleStar(item.dataset.taskId);
      else if (action === 'edit') beginEdit(item.dataset.taskId);
      else if (action === 'delete') deleteTask(item.dataset.taskId);
    });
    els.taskList.addEventListener('change', (event) => {
      const checkbox = event.target.closest('input[type="checkbox"][data-action="toggle"]');
      if (!checkbox) return;
      const item = checkbox.closest('[data-task-id]');
      if (item) toggleTask(item.dataset.taskId, checkbox.checked);
    });
    els.taskList.addEventListener('dblclick', (event) => {
      const textEl = event.target.closest('.task-text');
      if (!textEl) return;
      const item = textEl.closest('[data-task-id]');
      if (item) beginEdit(item.dataset.taskId);
    });
    els.taskList.addEventListener('keydown', (event) => {
      if (!event.target.classList || !event.target.classList.contains('task-edit')) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        commitEdit(event.target.value);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancelEdit();
      }
    });
    els.taskList.addEventListener('focusout', (event) => {
      if (event.target.classList && event.target.classList.contains('task-edit')) {
        commitEdit(event.target.value);
      }
    });
    els.clearDoneBtn.addEventListener('click', clearCompleted);

    els.habitList.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const item = button.closest('[data-habit-id]');
      if (!item) return;
      if (button.dataset.action === 'toggle') toggleHabit(item.dataset.habitId);
      else if (button.dataset.action === 'delete') deleteHabit(item.dataset.habitId);
    });

    els.addHabitBtn.addEventListener('click', openHabitDialog);
    els.habitCloseBtn.addEventListener('click', closeHabitDialog);
    els.habitCancelBtn.addEventListener('click', closeHabitDialog);
    els.habitDialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      setHabitError('');
    });
    els.habitDialog.addEventListener('click', (event) => {
      if (event.target === els.habitDialog) closeHabitDialog();
    });
    els.emojiPicker.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-emoji]');
      if (!button) return;
      pendingEmoji = button.dataset.emoji;
      syncEmojiPicker();
    });
    els.habitName.addEventListener('input', () => setHabitError(''));
    els.habitForm.addEventListener('submit', handleHabitSubmit);

    els.exportBtn.addEventListener('click', exportBackup);
    els.importBtn.addEventListener('click', () => els.importFile.click());
    els.importFile.addEventListener('change', handleImportFile);

    document.addEventListener('keydown', (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (els.habitDialog.open) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable="true"]')) return;
      event.preventDefault();
      els.taskInput.focus();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkNewDay();
    });
    window.addEventListener('focus', checkNewDay);
    setInterval(checkNewDay, 30000);
  }

  function init() {
    els = {
      greeting: $('greeting'),
      weekdayText: $('weekdayText'),
      dateText: $('dateText'),
      progressBox: $('progressBox'),
      ringFg: $('ringFg'),
      progressPct: $('progressPct'),
      progressDetail: $('progressDetail'),
      taskForm: $('taskForm'),
      taskInput: $('taskInput'),
      taskList: $('taskList'),
      taskEmpty: $('taskEmpty'),
      todoSummary: $('todoSummary'),
      todoCount: $('todoCount'),
      todoFoot: $('todoFoot'),
      clearDoneBtn: $('clearDoneBtn'),
      habitList: $('habitList'),
      habitEmpty: $('habitEmpty'),
      habitTip: $('habitTip'),
      addHabitBtn: $('addHabitBtn'),
      exportBtn: $('exportBtn'),
      importBtn: $('importBtn'),
      importFile: $('importFile'),
      habitDialog: $('habitDialog'),
      habitForm: $('habitForm'),
      habitName: $('habitName'),
      habitError: $('habitError'),
      emojiPicker: $('emojiPicker'),
      habitCloseBtn: $('habitCloseBtn'),
      habitCancelBtn: $('habitCancelBtn'),
      toast: $('toast'),
      confettiLayer: $('confettiLayer'),
    };

    buildEmojiPicker();
    bindEvents();
    render();
  }

  init();
})();
