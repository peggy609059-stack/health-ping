const $ = id => document.getElementById(id);
const storeKey = 'health-ping-app-profiles-v2';
const fontKey = 'health-ping-font-scale';

let profiles = {};
try { profiles = JSON.parse(localStorage.getItem(storeKey)) || {}; } catch {}

let current = null, mode = 'login', page = 'home', toastTimer;
let role = 'caregiver';
let activeCat = '全部';
let activeAlertItem = null;
const shown = new Set();

// ---------- 字體縮放 A- / A / A+ ----------
const fontSteps = [0.9, 1, 1.15, 1.3];
let fontIndex = 1;
try {
  const saved = Number(localStorage.getItem(fontKey));
  if (!isNaN(saved) && saved >= 0 && saved < fontSteps.length) fontIndex = saved;
} catch {}

function applyFont() {
  document.documentElement.style.setProperty('--fs-scale', String(fontSteps[fontIndex]));
  $('fontDown').classList.toggle('active', fontIndex === 0);
  $('fontReset').classList.toggle('active', fontIndex === 1);
  $('fontUp').classList.toggle('active', fontIndex >= 2);
  try { localStorage.setItem(fontKey, String(fontIndex)); } catch {}
}
$('fontDown').onclick = () => { if (fontIndex > 0) fontIndex--; applyFont(); notify('字體已縮小'); };
$('fontReset').onclick = () => { fontIndex = 1; applyFont(); notify('字體已恢復預設'); };
$('fontUp').onclick = () => { if (fontIndex < fontSteps.length - 1) fontIndex++; applyFont(); notify('字體已放大'); };
applyFont();

function persist() {
  try { localStorage.setItem(storeKey, JSON.stringify(profiles)); return true; }
  catch { notify('無法儲存至瀏覽器'); return false; }
}

function notify(message) {
  $('toast').textContent = message;
  $('toast').style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').style.display = 'none', 3500);
}

function localDay(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

// 提示音（瀏覽器內建 Web Audio）+ 震動
function playAlertChime() {
  if ('vibrate' in navigator) {
    try { navigator.vibrate([220, 120, 220]); } catch {}
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.2 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.2);
      osc.stop(ctx.currentTime + i * 0.2 + 0.2);
    });
  } catch {}
}

async function hashPassword(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---------- 登入 / 註冊 ----------
function selectMode(next) {
  mode = next;
  $('loginTab').classList.toggle('selected', mode === 'login');
  $('registerTab').classList.toggle('selected', mode === 'register');
  $('confirmWrap').hidden = mode !== 'register';
  $('confirmPassword').required = mode === 'register';
  $('password').setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
  $('authSubmit').textContent = mode === 'login' ? '登入' : '建立帳號';
  $('authHint').textContent = mode === 'login'
    ? '輸入本機已註冊的帳號名稱與密碼。'
    : '設定本機展示帳號名稱與密碼（至少 4 碼）。';
  $('authError').textContent = '';
  $('password').value = '';
  $('confirmPassword').value = '';
}
$('loginTab').onclick = () => selectMode('login');
$('registerTab').onclick = () => selectMode('register');

$('authForm').onsubmit = async e => {
  e.preventDefault();
  const name = $('username').value.trim();
  const pass = $('password').value;
  const confirmPass = $('confirmPassword').value;
  if (!name || !pass) return;

  const exists = Object.hasOwn(profiles, name);

  if (mode === 'register') {
    if (exists) { $('authError').textContent = '此名稱已存在，請改用其他名稱。'; return; }
    if (pass.length < 4) { $('authError').textContent = '密碼至少需要 4 碼。'; return; }
    if (pass !== confirmPass) { $('authError').textContent = '兩次輸入的密碼不一致。'; return; }
    const passwordHash = await hashPassword(pass);
    Object.defineProperty(profiles, name, {
      value: { passwordHash, preferredRole: 'caregiver', reminders: [] },
      writable: true, enumerable: true, configurable: true
    });
    if (!persist()) return;
  } else {
    if (!exists) {
      $('authError').textContent = '帳號或密碼錯誤，請重新確認。';
      $('password').value = '';
      return;
    }
    const passwordHash = await hashPassword(pass);
    if (!profiles[name].passwordHash || profiles[name].passwordHash !== passwordHash) {
      $('authError').textContent = '帳號或密碼錯誤，請重新確認。';
      $('password').value = '';
      return;
    }
  }

  current = name;
  shown.clear();
  $('auth').hidden = true;
  $('roleGate').hidden = false;
  $('workspace').hidden = true;
  $('bottom').hidden = true;
  $('rolePill').hidden = true;
  $('accountButton').hidden = true;
  $('accountAvatar').textContent = name.slice(0, 1);
  $('accountButton').textContent = name.slice(0, 1);
  $('accountName').textContent = name;
  $('greeting').textContent = name + '，這是你的照護安排。';
  $('filterDate').value = localDay(new Date());
  $('username').value = '';
  $('password').value = '';
  $('confirmPassword').value = '';
  $('authError').textContent = '';
};

// 登入前直接看教學
$('authGuideBtn').onclick = () => {
  $('auth').hidden = true;
  $('workspace').hidden = false;
  $('bottom').hidden = true;
  $('guideBackBtn').hidden = false;
  ['homePage', 'listPage', 'accountPage'].forEach(id => $(id).hidden = true);
  $('guidePage').hidden = false;
};
$('guideBackBtn').onclick = () => {
  $('guidePage').hidden = true;
  $('workspace').hidden = true;
  $('auth').hidden = false;
  $('guideBackBtn').hidden = true;
};

// 教學分頁切換
$('guideTextTab').onclick = () => {
  $('guideTextTab').classList.add('selected');
  $('guideVideoTab').classList.remove('selected');
  $('guideTextPanel').hidden = false;
  $('guideVideoPanel').hidden = true;
};
$('guideVideoTab').onclick = () => {
  $('guideVideoTab').classList.add('selected');
  $('guideTextTab').classList.remove('selected');
  $('guideVideoPanel').hidden = false;
  $('guideTextPanel').hidden = true;
};

// ---------- 角色入口 ----------
function applyRole(nextRole, savePref = true) {
  role = nextRole;
  if (savePref && current && profiles[current]) {
    profiles[current].preferredRole = nextRole;
    persist();
  }
  const isElder = role === 'elder';
  document.body.classList.toggle('elder-mode', isElder);
  if (isElder && fontIndex < 2) { fontIndex = 2; applyFont(); }
  $('roleGate').hidden = true;
  $('workspace').hidden = false;
  $('bottom').hidden = false;
  $('rolePill').hidden = false;
  $('rolePill').textContent = isElder ? '長輩模式' : '照護模式';
  $('roleSub').textContent = isElder ? '長輩安心端' : '家屬照護端';
  $('accountButton').hidden = isElder;
  $('elderHelpBanner').hidden = !isElder;
  $('homeTitle').textContent = isElder ? '今日安心提醒' : '我的照護';
  $('guideBackBtn').hidden = true;
  navigate('home');
}

$('enterElder').onclick = () => { applyRole('elder'); notify('已進入長輩模式（字體已自動放大）'); };
$('enterCaregiver').onclick = () => { applyRole('caregiver'); notify('已進入照護模式'); };

function logoutNow() {
  if ('speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch {} }
  current = null;
  role = 'caregiver';
  document.body.classList.remove('elder-mode');
  $('roleGate').hidden = true;
  $('workspace').hidden = true;
  $('bottom').hidden = true;
  $('rolePill').hidden = true;
  $('accountButton').hidden = true;
  $('elderHelpBanner').hidden = true;
  $('auth').hidden = false;
  selectMode('login');
  notify('已登出');
}
$('gateLogout').onclick = logoutNow;
$('logout').onclick = logoutNow;

// 長輩端解鎖照護模式（驗證密碼）
$('elderUnlockBtn').onclick = () => {
  $('unlockPassword').value = '';
  $('unlockError').textContent = '';
  $('unlockDialog').showModal();
};
$('unlockCancel').onclick = () => $('unlockDialog').close();
$('unlockForm').onsubmit = async e => {
  e.preventDefault();
  if (!current || !profiles[current]) return;
  const hash = await hashPassword($('unlockPassword').value);
  if (hash !== profiles[current].passwordHash) {
    $('unlockError').textContent = '密碼不正確，無法切換至照護模式。';
    $('unlockPassword').value = '';
    return;
  }
  $('unlockDialog').close();
  applyRole('caregiver');
  notify('已驗證並切換至照護模式');
};

$('switchToElderBtn').onclick = () => { applyRole('elder'); notify('已切換至長輩模式'); };
$('switchRoleGateBtn').onclick = () => {
  $('workspace').hidden = true;
  $('bottom').hidden = true;
  $('roleGate').hidden = false;
};

$('quickHelpBtn').onclick = () => {
  playAlertChime();
  notify('已送出「需要幫忙」通知給家屬／照護端（展示模式）');
};

$('speakNextBtn').onclick = () => {
  if (!current) return;
  const today = localDay(new Date());
  const nextItem = profiles[current].reminders
    .filter(x => x.due.slice(0, 10) === today && !x.done)
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const text = nextItem
    ? `提醒您，接下來是${nextItem.category}：${nextItem.title}`
    : '今天的提醒都已經完成了，辛苦了。';
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW';
      window.speechSynthesis.speak(u);
    } catch {}
  }
  notify('🔊 ' + text);
};

// ---------- 導覽 ----------
function navigate(next) {
  if (role === 'elder' && next !== 'home' && next !== 'guide') next = 'home';
  page = next;
  $('homePage').hidden = page !== 'home';
  $('listPage').hidden = page !== 'list';
  $('guidePage').hidden = page !== 'guide';
  $('accountPage').hidden = page !== 'account';
  document.querySelectorAll('.bottom button[data-page]').forEach(b => b.classList.toggle('selected', b.dataset.page === page));
  render();
}
document.querySelectorAll('.bottom button[data-page]').forEach(b => b.onclick = () => navigate(b.dataset.page));
$('accountButton').onclick = () => navigate('account');

document.querySelectorAll('#categoryFilters button').forEach(btn => {
  btn.onclick = () => {
    activeCat = btn.dataset.cat;
    document.querySelectorAll('#categoryFilters button').forEach(b => b.classList.toggle('selected', b === btn));
    render();
  };
});

// ---------- 明顯提醒彈窗 ----------
function showAlertDialog(item, isOverdueAlert = false) {
  activeAlertItem = item;
  $('alertBadge').textContent = isOverdueAlert ? '⚠ 待追蹤提醒（逾時未確認）' : '🔔 時間到了！';
  $('alertTitle').textContent = `${catIcon(item.category)} ${item.title}`;
  $('alertSub').textContent = item.category + ' · ' + new Date(item.due).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const box = $('alertDetails');
  box.replaceChildren();
  const lines = getDetailLines(item);
  lines.forEach(t => box.append(make('div', '', t)));
  if (item.notes) box.append(make('div', '', '備註：' + item.notes));
  $('alertDoneBtn').textContent = doneLabel(item.category, false);
  playAlertChime();
  if (!$('alertDialog').open) $('alertDialog').showModal();
}

$('alertDoneBtn').onclick = () => {
  if (!activeAlertItem) return;
  activeAlertItem.done = true;
  activeAlertItem.doneAt = new Date().toISOString();
  activeAlertItem.helpNeeded = false;
  persist();
  $('alertDialog').close();
  render();
  notify('已記錄完成時間（防重複吃藥）');
};
$('alertSnoozeBtn').onclick = () => {
  if (!activeAlertItem) return;
  const d = new Date(Date.now() + 5 * 60 * 1000);
  activeAlertItem.due = localDay(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  persist();
  $('alertDialog').close();
  render();
  notify('已延後 5 分鐘再提醒');
};
$('alertCloseBtn').onclick = () => $('alertDialog').close();

$('openUrgentBtn').onclick = () => {
  if (!current) return;
  const today = localDay(new Date());
  const urgent = profiles[current].reminders
    .filter(x => x.due.slice(0, 10) === today && isOverdue(x))
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  if (urgent) showAlertDialog(urgent, true);
};

// 展示測試按鈕
$('testAlertBtn').onclick = () => {
  showAlertDialog({
    title: '早飯後降血壓藥（測試）',
    category: '吃藥',
    due: localDay(new Date()) + 'T08:00',
    details: { timing: '飯後服用', dose: '白色圓錠 1 顆', caution: '避開葡萄柚', stock: '2' },
    notes: '配溫開水吞服'
  }, false);
};

$('seedDemoBtn').onclick = () => {
  if (!current) return;
  const now = new Date();
  const past = new Date(now.getTime() - 25 * 60 * 1000);
  const soon = new Date(now.getTime() + 60 * 60 * 1000);
  const fmt = d => localDay(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  profiles[current].reminders.push(
    {
      title: '高血壓藥（範例）',
      category: '吃藥',
      due: fmt(past),
      notes: '配溫開水吞服',
      details: { timing: '飯後服用', dose: '白色圓錠 1 顆', caution: '避開葡萄柚', stock: '2' },
      done: false, doneAt: null, helpNeeded: false
    },
    {
      title: '心臟內科就醫（範例）',
      category: '就醫',
      due: fmt(soon),
      notes: '提早 15 分鐘插卡報到',
      details: { location: '2 樓 12 診', transport: '家屬陪同', checklist: '健保卡、身分證、目前藥單' },
      done: false, doneAt: null, helpNeeded: false
    }
  );
  persist();
  render();
  notify('已載入範例資料（含 1 筆逾時待追蹤提醒）');
};

// ---------- 表單細項 ----------
function renderDetailFields() {
  const cat = $('category').value;
  const box = $('detailFields');
  if (cat === '吃藥') {
    box.innerHTML = `
      <label>時段與餐別
        <select id="d_timing">
          <option>飯前 30 分鐘</option>
          <option>隨餐服用</option>
          <option>飯後服用</option>
          <option>睡前服用</option>
          <option>固定間隔（每 8/12 小時）</option>
        </select>
      </label>
      <label>劑量與外觀核對<input id="d_dose" maxlength="80" placeholder="例如：白色圓錠 1 顆 / 眼藥水右眼 1 滴"></label>
      <label>特殊禁忌 / 注意事項<input id="d_caution" maxlength="100" placeholder="例如：避開葡萄柚與牛奶、服後坐直 30 分鐘"></label>
      <label>藥量剩餘天數（≤ 3 天自動預警）<input id="d_stock" type="number" min="0" max="90" placeholder="例如：5"></label>
    `;
  } else if (cat === '就醫') {
    box.innerHTML = `
      <label>院區 / 科別 / 診間<input id="d_location" maxlength="80" placeholder="例如：馬偕醫院 2 樓 12 診"></label>
      <label>交通與陪同<input id="d_transport" maxlength="80" placeholder="例如：復康巴士 08:20 / 家屬陪同"></label>
      <label>行前證件與病史小抄<input id="d_checklist" maxlength="120" value="健保卡、身分證、目前藥單、血壓血糖紀錄"></label>
    `;
  } else {
    box.innerHTML = `
      <label>倒數階段提醒
        <select id="d_stage">
          <option>回診當天</option>
          <option>回診前 3 天確認</option>
          <option>回診前 7 天確認</option>
          <option>連續處方箋到期前領藥</option>
        </select>
      </label>
      <label>空腹 / 禁食 / 停藥前置<input id="d_fasting" maxlength="100" placeholder="例如：前晚 12 點後禁食（可喝少量白開水）"></label>
      <label>本次要問醫師的問題 / 檢驗<input id="d_questions" maxlength="120" placeholder="例如：近期頭暈紀錄、查看抽血報告"></label>
    `;
  }
}
$('category').onchange = renderDetailFields;
renderDetailFields();

function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

function isOverdue(item) {
  if (item.done) return false;
  return Date.now() - new Date(item.due).getTime() >= 15 * 60 * 1000;
}

function catIcon(cat) {
  if (cat === '就醫') return '🏥';
  if (cat === '複診') return '📅';
  return '💊';
}

function doneLabel(cat, done) {
  if (done) return '已完成 ✓';
  if (cat === '吃藥') return '我吃完了';
  if (cat === '複診') return '已完成回診';
  return '已完成就醫';
}

function getDetailLines(item) {
  const lines = [];
  const d = item.details || {};
  if (item.category === '吃藥') {
    if (d.timing) lines.push('時段：' + d.timing);
    if (d.dose) lines.push('劑量核對：' + d.dose);
    if (d.caution) lines.push('禁忌注意：' + d.caution);
  } else if (item.category === '就醫') {
    if (d.location) lines.push('院區診間：' + d.location);
    if (d.transport) lines.push('交通陪同：' + d.transport);
    if (d.checklist) lines.push('攜帶清單：' + d.checklist);
  } else if (item.category === '複診') {
    if (d.stage) lines.push('提醒階段：' + d.stage);
    if (d.fasting) lines.push('前置準備：' + d.fasting);
    if (d.questions) lines.push('問診備忘：' + d.questions);
  }
  return lines;
}

function drawList(target, items) {
  const root = $(target);
  root.replaceChildren();
  if (!items.length) {
    root.append(make('div', 'empty', '尚無提醒，點選新增提醒開始安排。'));
    return;
  }

  items.sort((a, b) => a.due.localeCompare(b.due)).forEach(item => {
    const overdue = isOverdue(item);
    const cls = ['card'];
    if (item.done) cls.push('is-done');
    else if (item.helpNeeded) cls.push('is-help');
    else if (overdue) cls.push('is-overdue');

    const card = make('article', cls.join(' '));
    const head = make('div', 'card-head');
    head.append(make('div', 'symbol', catIcon(item.category)));

    const details = make('div', 'details');
    const timeStr = new Date(item.due).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    details.append(make('small', '', item.category + ' · ' + timeStr));
    details.append(make('h3', '', item.title));

    const badges = make('div', 'badges');
    if (item.done && item.doneAt) {
      const t = new Date(item.doneAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
      badges.append(make('span', 'badge', '已於 ' + t + ' 確認'));
    }
    if (item.helpNeeded && !item.done) badges.append(make('span', 'badge help', '已通知家屬協助'));
    if (overdue) badges.append(make('span', 'badge warn', '待追蹤（逾時 15 分未確認）'));
    if (item.category === '吃藥' && item.details?.stock !== '' && Number(item.details?.stock) <= 3 && !isNaN(Number(item.details?.stock))) {
      badges.append(make('span', 'badge stock', '存量預警：剩 ' + item.details.stock + ' 天'));
    }
    if (badges.childNodes.length) details.append(badges);

    const lines = getDetailLines(item);
    if (lines.length) {
      const box = make('div', 'detail-tags');
      lines.forEach(t => box.append(make('div', '', t)));
      details.append(box);
    }
    if (item.notes) details.append(make('p', '', '備註：' + item.notes));

    head.append(details);
    card.append(head);

    const actions = make('div', 'card-actions');
    const doneBtn = make('button', item.done ? 'btn-done checked' : 'btn-done', doneLabel(item.category, item.done));
    doneBtn.onclick = () => {
      // 長輩模式取消完成前二次確認，防誤觸
      if (item.done && role === 'elder') {
        if (!confirm(`確定要取消「${item.title}」的完成紀錄嗎？`)) return;
      }
      item.done = !item.done;
      item.doneAt = item.done ? new Date().toISOString() : null;
      if (item.done) item.helpNeeded = false;
      persist();
      render();
      notify(item.done ? '已記錄完成時間（防重複吃藥）' : '已取消完成狀態');
    };
    actions.append(doneBtn);

    if (!item.done) {
      const helpBtn = make('button', 'btn-help', item.helpNeeded ? '已求助' : '需要幫忙');
      helpBtn.onclick = () => {
        item.helpNeeded = true;
        playAlertChime();
        persist();
        render();
        notify('已標記「需要幫忙」，提醒家屬追蹤');
      };
      actions.append(helpBtn);
    }

    const delBtn = make('button', 'btn-del caregiver-only', '刪除');
    delBtn.onclick = () => {
      const arr = profiles[current].reminders;
      const idx = arr.indexOf(item);
      if (idx > -1) {
        arr.splice(idx, 1);
        persist();
        render();
        notify('已刪除提醒');
      }
    };
    actions.append(delBtn);

    card.append(actions);
    root.append(card);
  });
}

function render() {
  if (current === null) return;
  const today = localDay(new Date());
  const items = profiles[current].reminders;
  const todays = items.filter(x => x.due.slice(0, 10) === today);
  const done = todays.filter(x => x.done).length;
  const overdueCount = todays.filter(isOverdue).length;

  $('count').textContent = todays.length;
  $('progress').style.width = (todays.length ? done / todays.length * 100 : 0) + '%';
  $('progressLabel').textContent = '已完成 ' + done + ' / ' + todays.length;
  $('overdueBadge').hidden = overdueCount === 0;
  $('overdueBadge').textContent = '待追蹤 ' + overdueCount + ' 項';
  $('urgentAlertBar').hidden = overdueCount === 0;
  $('urgentBarText').textContent = `目前有 ${overdueCount} 項提醒超過 15 分鐘尚未確認。`;
  $('todayLabel').textContent = new Date().toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'short' });

  drawList('todayList', todays);

  const filtered = items.filter(x => {
    const matchDate = x.due.slice(0, 10) === $('filterDate').value;
    const matchCat = activeCat === '全部' || x.category === activeCat;
    return matchDate && matchCat;
  });
  drawList('allList', filtered);
}

$('filterDate').onchange = render;

document.querySelectorAll('.addButton').forEach(b => b.onclick = () => {
  $('reminderForm').reset();
  renderDetailFields();
  const d = new Date();
  $('due').value = localDay(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  $('editor').showModal();
});
$('cancel').onclick = () => $('editor').close();

$('reminderForm').onsubmit = e => {
  e.preventDefault();
  const title = $('remTitle').value.trim();
  if (!title || current === null) return;
  const category = $('category').value;
  const repeat = Number($('repeatDays').value) || 1;
  const baseDate = new Date($('due').value);
  let details = {};
  if (category === '吃藥') {
    details = {
      timing: $('d_timing').value,
      dose: $('d_dose').value.trim(),
      caution: $('d_caution').value.trim(),
      stock: $('d_stock').value.trim()
    };
  } else if (category === '就醫') {
    details = {
      location: $('d_location').value.trim(),
      transport: $('d_transport').value.trim(),
      checklist: $('d_checklist').value.trim()
    };
  } else {
    details = {
      stage: $('d_stage').value,
      fasting: $('d_fasting').value.trim(),
      questions: $('d_questions').value.trim()
    };
  }

  for (let i = 0; i < repeat; i++) {
    const d = new Date(baseDate.getTime());
    d.setDate(d.getDate() + i);
    const dueStr = localDay(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    profiles[current].reminders.push({
      title,
      category,
      due: dueStr,
      notes: $('notes').value.trim(),
      details: { ...details },
      done: false,
      doneAt: null,
      helpNeeded: false
    });
  }
  persist();
  $('editor').close();
  render();
  notify(repeat > 1 ? `已一次建立 ${repeat} 天提醒` : '提醒已儲存');
};

function checkDue() {
  if (current === null) return;
  const now = Date.now();
  let changed = false;
  profiles[current].reminders.forEach((item, index) => {
    const due = new Date(item.due).getTime();
    const id = current + '|' + index + '|' + item.due;
    if (!item.done && !shown.has(id) && now >= due && now - due < 60000) {
      shown.add(id);
      showAlertDialog(item, false);
    }
    if (isOverdue(item)) changed = true;
  });
  if (changed) render();
}
setInterval(checkDue, 15000);
