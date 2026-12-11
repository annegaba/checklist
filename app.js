(() => {
  const ITEMS_KEY = 'petal.items.v1';
  const DAY_KEY = 'petal.day.v1';
  const THEME_KEY = 'petal.theme.v1';
  const defaultItems = [
    { id: 'water', name: 'Drink a glass of water', nudge: true },
    { id: 'bed', name: 'Make the bed', nudge: false },
    { id: 'plants', name: 'Water the plants', nudge: true },
    { id: 'tidy', name: 'Tidy one little corner', nudge: false },
    { id: 'walk', name: 'Step outside for a few minutes', nudge: true }
  ];
  const $ = (id) => document.getElementById(id);
  let items = loadItems();
  let checks = loadChecks();
  let nudgeTimer = null;
  let toastTimer = null;
  let installPrompt = null;

  function dayStamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function loadItems() {
    try { const stored = JSON.parse(localStorage.getItem(ITEMS_KEY)); return Array.isArray(stored) ? stored : defaultItems.map(x => ({ ...x })); }
    catch { return defaultItems.map(x => ({ ...x })); }
  }
  function loadChecks() {
    try {
      const saved = JSON.parse(localStorage.getItem(DAY_KEY));
      if (saved && saved.date === dayStamp()) return saved.checks || {};
    } catch {}
    localStorage.setItem(DAY_KEY, JSON.stringify({ date: dayStamp(), checks: {} }));
    return {};
  }
  function save() { localStorage.setItem(ITEMS_KEY, JSON.stringify(items)); localStorage.setItem(DAY_KEY, JSON.stringify({ date: dayStamp(), checks })); }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function render() {
    const list = $('routineList');
    list.innerHTML = '';
    $('emptyState').hidden = items.length > 0;
    $('itemCount').textContent = items.length;
    items.forEach(item => {
      const done = Boolean(checks[item.id]);
      const row = document.createElement('article');
      row.className = `routine-item${done ? ' done' : ''}`;
      row.innerHTML = `<label class="check-wrap" aria-label="Mark ${escapeHtml(item.name)} complete"><input type="checkbox" ${done ? 'checked' : ''}><span class="checkmark" aria-hidden="true">${done ? '✓' : ''}</span></label><span class="ritual-name">${escapeHtml(item.name)}</span><label class="nudge-control"><span>Nudge me</span><span class="switch"><input type="checkbox" aria-label="Random nudge for ${escapeHtml(item.name)}" ${item.nudge ? 'checked' : ''}><span class="slider"></span></span></label><button class="delete-button" aria-label="Delete ${escapeHtml(item.name)}" title="Delete ritual">×</button>`;
      const checkbox = row.querySelector('.check-wrap input');
      checkbox.addEventListener('change', () => { checks[item.id] = checkbox.checked; save(); render(); });
      const nudge = row.querySelector('.nudge-control input');
      nudge.addEventListener('change', () => { item.nudge = nudge.checked; save(); scheduleNudge(); });
      row.querySelector('.delete-button').addEventListener('click', () => { items = items.filter(x => x.id !== item.id); delete checks[item.id]; save(); render(); scheduleNudge(); });
      list.appendChild(row);
    });
    const complete = items.filter(x => checks[x.id]).length;
    const pct = items.length ? Math.round(complete / items.length * 100) : 0;
    $('progressText').textContent = `${complete} of ${items.length} complete`;
    $('progressPercent').textContent = `${pct}%`;
    $('progressRing').style.setProperty('--pct', `${pct}%`);
    $('progressRing').setAttribute('aria-label', `${pct} percent complete`);
    $('progressMessage').textContent = !items.length ? 'Plant a ritual to get started.' : pct === 100 ? 'What a lovely little day you made.' : complete ? 'You’re making lovely progress.' : 'A fresh day is full of possibility.';
    $('todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday:'long', month:'long', day:'numeric' }).format(new Date()).toUpperCase();
  }
  function notifyPermission() {
    if (!('Notification' in window)) { $('permissionText').textContent = 'Notifications are not supported in this browser'; $('permissionButton').disabled = true; return; }
    const granted = Notification.permission === 'granted';
    $('permissionText').textContent = granted ? 'Notifications are enabled' : Notification.permission === 'denied' ? 'Blocked in browser settings' : 'Allow notifications for nudges';
    $('permissionButton').textContent = granted ? 'Enabled' : 'Enable';
    $('permissionButton').disabled = granted || Notification.permission === 'denied';
  }
  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600); }
  function scheduleNudge() {
    clearTimeout(nudgeTimer);
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const eligible = items.filter(x => x.nudge && !checks[x.id]);
    if (!eligible.length) return;
    const now = new Date();
    const start = new Date(now); start.setHours(11,0,0,0);
    const end = new Date(now); end.setHours(21,0,0,0);
    if (now >= end) return;
    const lower = Math.max(now.getTime() + 30000, start.getTime());
    const when = lower + Math.random() * Math.max(0, end.getTime() - lower);
    nudgeTimer = setTimeout(() => {
      const pending = items.filter(x => x.nudge && !checks[x.id]);
      if (pending.length) {
        const item = pending[Math.floor(Math.random() * pending.length)];
        const title = 'A little nudge from Petal';
        const options = { body: `Whenever you're ready: ${item.name}`, tag: `petal-${dayStamp()}-${item.id}`, icon: './petal-icon.svg' };
        if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(registration => registration.showNotification(title, options)).catch(() => { try { new Notification(title, options); } catch {} });
        else { try { new Notification(title, options); } catch {} }
        scheduleNudge();
      }
    }, Math.max(0, when - now.getTime()));
  }

  $('themeSelect').value = localStorage.getItem(THEME_KEY) || 'rose';
  document.body.dataset.theme = $('themeSelect').value === 'rose' ? '' : $('themeSelect').value;
  $('themeSelect').addEventListener('change', e => { localStorage.setItem(THEME_KEY, e.target.value); document.body.dataset.theme = e.target.value === 'rose' ? '' : e.target.value; document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.body).getPropertyValue('--bg').trim(); });
  $('addButton').addEventListener('click', () => { $('addForm').hidden = false; $('newItem').focus(); });
  $('cancelAdd').addEventListener('click', () => { $('addForm').hidden = true; $('newItem').value = ''; });
  $('addForm').addEventListener('submit', e => { e.preventDefault(); const name = $('newItem').value.trim(); if (!name) return; items.push({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, name, nudge: false }); save(); render(); $('newItem').value = ''; $('addForm').hidden = true; toast('A new ritual has taken root.'); });
  $('settingsButton').addEventListener('click', () => { notifyPermission(); $('settingsDialog').showModal(); });
  $('permissionButton').addEventListener('click', async () => { try { await Notification.requestPermission(); } catch {} notifyPermission(); scheduleNudge(); if (Notification.permission === 'granted') toast('Your gentle nudges are ready.'); });
  $('settingsDialog').addEventListener('click', e => { if (e.target === $('settingsDialog')) $('settingsDialog').close(); });
  function showInstallGuide() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const android = /android/i.test(navigator.userAgent);
    const steps = ios
      ? ['Open this page in Safari.', 'Tap the Share button at the bottom of the screen.', 'Scroll down and choose “Add to Home Screen”, then tap Add.']
      : android
        ? ['Open this page in Chrome.', 'Tap the ⋮ menu in the top corner.', 'Choose “Install app” or “Add to Home screen”, then confirm.']
        : ['Open this page in Chrome or Edge.', 'Use the install icon in the address bar, or open the browser menu.', 'Choose “Install Petal” or “Install this site as an app”.'];
    $('installIntro').textContent = ios ? 'Add Petal from Safari so it opens in its own app-like window.' : 'Install Petal for a tidy, app-like window and one-tap access.';
    $('installSteps').innerHTML = steps.map((step, i) => `<div class="install-step"><span class="step-number">${i + 1}</span><p>${step}</p></div>`).join('');
    $('installDialog').showModal();
  }
  $('installButton').addEventListener('click', async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
    } else showInstallGuide();
  });
  $('installDone').addEventListener('click', () => $('installDialog').close());
  $('installDialog').addEventListener('click', e => { if (e.target === $('installDialog')) $('installDialog').close(); });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; $('installButton').innerHTML = 'Install Petal <span>↗</span>'; });
  window.addEventListener('appinstalled', () => { document.body.classList.add('installed'); toast('Petal is ready on your home screen.'); });
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) document.body.classList.add('installed');
  if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (dayStamp() !== JSON.parse(localStorage.getItem(DAY_KEY) || '{}').date) { checks = loadChecks(); render(); } scheduleNudge(); } });
  window.addEventListener('focus', () => { if (dayStamp() !== JSON.parse(localStorage.getItem(DAY_KEY) || '{}').date) { checks = loadChecks(); render(); } scheduleNudge(); });
  render(); scheduleNudge();
})();
