const $ = id => document.getElementById(id);
const storeKey = 'health-ping-app-profiles-v1';
let profiles = {};
try { profiles = JSON.parse(localStorage.getItem(storeKey)) || {}; } catch {}
let current = null, mode = 'login', page = 'home', toastTimer;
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
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function selectMode(next) {
  mode = next;
  $('loginTab').classList.toggle('selected', mode === 'login');
  $('registerTab').classList.toggle('selected', mode === 'register');
  $('authSubmit').textContent = mode === 'login' ? '登入' : '建立帳號';
  $('authHint').textContent = mode === 'login' ? '輸入本機已註冊的帳號名稱。' : '設定一個本機展示帳號名稱。';
  $('authError').textContent = '';
}
$('loginTab').onclick = () => selectMode('login');
$('registerTab').onclick = () => selectMode('register');
$('authForm').onsubmit = e => {
  e.preventDefault();
  const name = $('username').value.trim();
  if (!name) return;
  const exists = Object.hasOwn(profiles, name);
  if (mode === 'register' && exists) { $('authError').textContent = '此名稱已存在，請改用其他名稱。'; return; }
  if (mode === 'login' && !exists) { $('authError').textContent = '找不到本機帳號，請先註冊。'; return; }
  if (mode === 'register') {
    Object.defineProperty(profiles, name, {value: {reminders: []}, writable:true, enumerable:true, configurable:true});
    if (!persist()) return;
  }
  current = name;
  shown.clear();
  $('auth').hidden = true;
  $('workspace').hidden = false;
  $('bottom').hidden = false;
  $('accountButton').hidden = false;
  $('accountButton').textContent = name.slice(0,1);
  $('accountName').textContent = name;
  $('greeting').textContent = name + '，這是你的照護安排。';
  $('filterDate').value = localDay(new Date());
  navigate('home');
  $('username').value = '';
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
$('logout').onclick = () => {
  current = null;
  $('auth').hidden = false;
  $('workspace').hidden = true;
  $('bottom').hidden = true;
  $('accountButton').hidden = true;
  selectMode('login');
};
function make(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function drawList(target, items) {
  const root = $(target);
  root.replaceChildren();
  if (!items.length) root.append(make('div','empty','尚無提醒，點選新增提醒開始安排。'));
  items.sort((a,b) => a.due.localeCompare(b.due)).forEach(item => {
    const card = make('article','card');
    const symbol = make('div','symbol',item.category === '回診' ? '▤' : '✚');
    const details = make('div','details');
    details.append(make('small','',item.category+' · '+new Date(item.due).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})),make('h3','',item.title));
    if (item.notes) details.append(make('p','',item.notes));
    const button = make('button','',item.done ? '已完成' : '完成');
    button.onclick = () => {item.done = !item.done; persist(); render(); notify(item.done ? '已記錄完成' : '已取消完成');};
    card.append(symbol,details,button);
    root.append(card);
  });
}
function render() {
  if (current === null) return;
  const today = localDay(new Date());
  const items = profiles[current].reminders;
  const todays = items.filter(x => x.due.slice(0,10) === today);
  const done = todays.filter(x => x.done).length;
  $('count').textContent = todays.length;
  $('progress').style.width = (todays.length ? done / todays.length * 100 : 0) + '%';
  $('progressLabel').textContent = '已完成 '+done+' / '+todays.length;
  $('todayLabel').textContent = new Date().toLocaleDateString('zh-TW',{month:'long',day:'numeric',weekday:'short'});
  drawList('todayList',todays);
  drawList('allList',items.filter(x => x.due.slice(0,10) === $('filterDate').value));
}
$('filterDate').onchange = render;
document.querySelectorAll('.addButton').forEach(b => b.onclick = () => {
  $('reminderForm').reset();
  const d = new Date();
  $('due').value = localDay(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  $('editor').showModal();
});
$('cancel').onclick = () => $('editor').close();
$('reminderForm').onsubmit = e => {
  e.preventDefault();
  const title = $('remTitle').value.trim();
  if (!title || current === null) return;
  profiles[current].reminders.push({title,category:$('category').value,due:$('due').value,notes:$('notes').value.trim(),done:false});
  persist();
  $('editor').close();
  render();
  notify('提醒已儲存');
};
function checkDue() {
  if (current === null) return;
  const now = Date.now();
  profiles[current].reminders.forEach((item, index) => {
    const due = new Date(item.due).getTime();
    const id = current+'|'+index;
    if (!item.done && !shown.has(id) && now >= due && now - due < 60000) {
      shown.add(id);
      notify('照護提醒：'+item.title);
    }
  });
}
setInterval(checkDue,15000);
