const $ = id => document.getElementById(id);
const localDate = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const today = localDate(new Date());
const key = 'health-ping-demo-v1';
const seed = () => [
 {id:'a', type:'服藥', title:'上午服藥提醒', day:today,time:'08:00',note:'依照藥袋與醫囑服用',done:false},
 {id:'b', type:'回診', title:'心臟內科回診',day:today,time:'10:30',note:'攜帶健保卡與相關就醫資料',done:false},
 {id:'c', type:'健康紀錄',title:'量血壓並記錄',day:today,time:'19:00',note:'依照個人照護計畫執行',done:false}
];
let items;
try { const saved=JSON.parse(localStorage.getItem(key)); items=Array.isArray(saved)?saved:seed(); } catch { items=seed(); }
let selected=today, view='today', toastTimer;
function save(){try{localStorage.setItem(key,JSON.stringify(items));}catch{toast('瀏覽器無法保存資料');}}
function toast(msg){$('toast').textContent=msg;$('toast').style.display='block';clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.display='none',2600);}
const labels={today:'照護總覽',calendar:'照護行程',medicine:'服藥提醒',family:'家庭照護'};
const descriptions={today:'把每一次回診與服藥，安排得更安心。',calendar:'查看不同日期的照護安排。',medicine:'管理服藥時間與完成回報。',family:'查看家庭照護成員與分工。'};
function dateText(day){return new Date(day+'T12:00:00').toLocaleDateString('zh-TW',{month:'long',day:'numeric',weekday:'short'});}
function element(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function render(){
 $('heading').textContent=labels[view];$('crumb').textContent=labels[view];$('subtitle').textContent=descriptions[view];
 document.querySelectorAll('.nav').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-current',b.dataset.view===view?'page':'false');});
 $('hero').hidden=view==='family';$('overviewHead').hidden=view==='family';$('layout').hidden=view==='family';$('familyView').hidden=view!=='family';
 $('heroTitle').textContent=view==='today'?'今天的照護安排':view==='medicine'?'服藥時間管理':'照護行程管理';
 const todays=items.filter(x=>x.day===today);
 $('heroDesc').textContent='今天共 '+todays.length+' 項提醒，已確認 '+todays.filter(x=>x.done).length+' 項。';
 $('listTitle').textContent=view==='medicine'?'服藥行程':'照護行程';
 $('dateLabel').textContent=dateText(selected);
 const list=items.filter(x=>x.day===selected&&(view!=='medicine'||x.type==='服藥')).sort((a,b)=>a.time.localeCompare(b.time));
 const timeline=$('timeline');timeline.replaceChildren();
 if(!list.length)timeline.append(element('div','empty','這一天尚無提醒，可新增照護提醒。'));
 list.forEach(x=>{
   const card=element('article','event');
   const icon=element('div','event-icon '+(x.type==='回診'?'visit':x.type==='健康紀錄'?'health':''),({'服藥':'✚','回診':'▤','健康紀錄':'♡','領藥':'✚'})[x.type]||'✚');
   const body=element('div','event-body');
   body.append(element('div','event-meta',x.time+' · '+x.type),element('h3','',x.title));
   if(x.note)body.append(element('p','',x.note));
   const btn=element('button','check'+(x.done?' done':''),x.done?'✓ 已確認':'確認完成');
   btn.onclick=()=>{x.done=!x.done;save();render();toast(x.done?'已記錄完成':'已取消完成確認');};
   card.append(icon,body,btn);timeline.append(card);
 });
 const completed=todays.filter(x=>x.done).length;
 $('bar').style.width=(todays.length?completed/todays.length*100:0)+'%';
 $('progressText').textContent='今日已確認 '+completed+' / '+todays.length+' 項';
}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{view=b.dataset.view;selected=today;render();});
function shift(n){const d=new Date(selected+'T12:00:00');d.setDate(d.getDate()+n);selected=localDate(d);render();}
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
$('add').onclick=()=>{$('form').reset();$('day').value=selected;$('type').value=view==='medicine'?'服藥':'服藥';$('modal').showModal();};
$('close').onclick=()=>$('modal').close();
$('form').onsubmit=e=>{e.preventDefault();const title=$('title').value.trim();if(!title)return;
 items.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2),type:$('type').value,title,day:$('day').value,time:$('time').value,note:$('note').value.trim(),done:false});
 selected=$('day').value;if(view==='medicine'&&$('type').value!=='服藥')view='calendar';save();$('modal').close();render();toast('提醒已儲存');
};
$('lineInfo').onclick=()=>$('info').showModal();$('infoClose').onclick=()=>$('info').close();
render();

/* 在此填入 LINE 官方帳號提供的加入好友網址，例如 https://lin.ee/xxxx */
const lineFriendUrl = 'https://lin.ee/7vfykqF';
if(lineFriendUrl.startsWith('https://lin.ee/') || lineFriendUrl.startsWith('https://line.me/R/ti/p/')){
 $('lineAdd').href=lineFriendUrl;
 $('lineAdd').hidden=false;
 $('linePending').hidden=true;
}
$('mobileLine').onclick=()=>$('info').showModal();


