const $ = id => document.getElementById(id);
const storeKey = 'health-ping-app-profiles-v2';
let profiles = {};
try { profiles = JSON.parse(localStorage.getItem(storeKey)) || {}; } catch {}

let current = null, mode = 'login', page = 'home', toastTimer;
let elderMode = false;
let activeCat = '全部';
const shown = new Set();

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

async function hashPassword(text) {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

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
    if (exists) {
      $('authError').textContent = '此名稱已存在，請改用其他名稱。';
      return;
    }
    if (pass.length < 4) {
      $('authError').textContent = '密碼至少需要 4 碼。';
      return;
    }
    if (pass !== confirmPass) {
      $('authError').textContent = '兩次輸入的密碼不一致。';
      return;
    }
    const passwordHash = await hashPassword(pass);
    Object.defineProperty(profiles, name, {
      value: { passwordHash, reminders: [] },
      writable: true,
      enumerable: true,
      configurable: true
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
  $('workspace').hidden = false;
  $('bottom').hidden = false;
  $('accountButton').hidden = false;
  $('modeToggle').hidden = false;
  $('accountButton').textContent = name.slice(0, 1);
  $('accountAvatar').textContent = name.slice(0, 1);
  $('accountName').textContent = name;
  $('greeting').textContent = name + '，這是你的照護安排。';
  $('filterDate').value = localDay(new Date());
  navigate('home');
  $('username').value = '';
  $('password').value = '';
  $('confirmPassword').value = '';
  $('authError').textContent = '';
};

function navigate(next) {
  page = next;
  $('homePage').hidden = page !== 'home';
  $('listPage').hidden = page !== 'list';
  $('accountPage').hidden = page !== 'account';
  document.querySelectorAll('.bottom button').forEach(b => b.classList.toggle('selected', b.dataset.page === page));
  render();
}

document.querySelectorAll('.bottom button').forEach(b => b.onclick = () => navigate(b.dataset.page));
$('accountButton').onclick = () => navigate('account');

$('modeToggle').onclick = () => {
  elderMode = !elderMode;
  document.body.classList.toggle('elder-mode', elderMode);
  $('modeToggle').classList.toggle('active', elderMode);
  $('modeToggle').textContent = elderMode ? '切回照護模式' : '長輩模式';
  $('elderHelpBanner').hidden = !elderMode;
  $('homeTitle').textContent = elderMode ? '今日安心提醒' : '我的照護';
  notify(elderMode ? '已切換為長輩模式（大字體與簡化按鈕）' : '已切換為照護模式');
  render();
};

$('quickHelpBtn').onclick = () => {
  notify('已送出「需要幫忙」通知給家屬／照護端（展示模式）');
};

$('logout').onclick = () => {
  current = null;
  elderMode = false;
  document.body.classList.remove('elder-mode');
  $('modeToggle').hidden = true;
  $('modeToggle').classList.remove('active');
  $('modeToggle').textContent = '長輩模式';
  $('elderHelpBanner').hidden = true;
  $('auth').hidden = false;
  $('workspace').hidden = true;
  $('bottom').hidden = true;
  $('accountButton').hidden = true;
  selectMode('login');
};

// 分類篩選
document.querySelectorAll('#categoryFilters button').forEach(btn => {
  btn.onclick = () => {
    activeCat = btn.dataset.cat;
    document.querySelectorAll('#categoryFilters button').forEach(b => b.classList.toggle('selected', b === btn));
    render();
  };
});

// 依分類產生精細表單欄位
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
  const due = new Date(item.due).getTime();
  return Date.now() - due >= 15 * 60 * 1000; // 超過 15 分鐘未確認 -> 待追蹤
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

    // 狀態標籤
    const badges = make('div', 'badges');
    if (item.helpNeeded && !item.done) badges.append(make('span', 'badge help', '已通知家屬協助'));
    if (overdue) badges.append(make('span', 'badge warn', '待追蹤（逾時 15 分未確認）'));
    if (item.category === '吃藥' && item.details?.stock !== '' && Number(item.details?.stock) <= 3 && !isNaN(Number(item.details?.stock))) {
      badges.append(make('span', 'badge stock', '存量預警：剩 ' + item.details.stock + ' 天'));
    }
    if (badges.childNodes.length) details.append(badges);

    // 細項內容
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
    if (lines.length) {
      const box = make('div', 'detail-tags');
      lines.forEach(t => box.append(make('div', '', t)));
      details.append(box);
    }
    if (item.notes) details.append(make('p', '', '備註：' + item.notes));

    head.append(details);
    card.append(head);

    // 按鈕區
    const actions = make('div', 'card-actions');
    const doneBtn = make('button', item.done ? 'btn-done checked' : 'btn-done', doneLabel(item.category, item.done));
    doneBtn.onclick = () => {
      item.done = !item.done;
      if (item.done) item.helpNeeded = false;
      persist();
      render();
      notify(item.done ? '已記錄完成（防重複確認）' : '已取消完成狀態');
    };
    actions.append(doneBtn);

    if (!item.done) {
      const helpBtn = make('button', 'btn-help', item.helpNeeded ? '已求助' : '需要幫忙');
      helpBtn.onclick = () => {
        item.helpNeeded = true;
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

  profiles[current].reminders.push({
    title,
    category,
    due: $('due').value,
    notes: $('notes').value.trim(),
    details,
    done: false,
    helpNeeded: false
  });
  persist();
  $('editor').close();
  render();
  notify('提醒已儲存');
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
      notify('照護提醒：' + item.title);
    }
    if (isOverdue(item)) changed = true;
  });
  if (changed) render();
}
setInterval(checkDue, 15000);
