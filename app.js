/* ===========================================================
   生活志 LifeLog  —  app.js
   纯前端 · IndexedDB 本地优先 · GitHub 私有仓库跨设备同步
   =========================================================== */
'use strict';

/* ---------- 基础工具 ---------- */
const $  = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const pad2 = n => String(n).padStart(2,'0');
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const parseYMD = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const todayYMD = () => ymd(new Date());
const addDays = (s,n) => ymd(addDaysD(parseYMD(s),n));
const addDaysD = (d,n) => { const x=new Date(d); x.setDate(x.getDate()+n); return x; };
const b64enc = s => btoa(unescape(encodeURIComponent(s)));
const b64dec = b => decodeURIComponent(escape(atob(b)));
const esc = s => (s==null?'':String(s)).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const avg = a => a.length ? a.reduce((x,y)=>x+(+y||0),0)/a.length : null;
const cnNum = n => '零一二三四五六七八九十'.split('')[n] || n;
const MOOD = [['😔','1','失落'],['😕','2','低落'],['😐','3','平静'],['🙂','4','不错'],['😄','5','愉悦']];
const EX_TYPES = ['跑步','快走','骑行','游泳','力量','球类','瑜伽','徒步','健身操','其他'];
const MOOD_COLOR = {1:'#9a8d78',2:'#c2a07a',3:'#d2c5a8',4:'#e0a93b',5:'#c2553b'};

/* ---------- IndexedDB ---------- */
let DB=null;
function openDB(){
  return new Promise((res,rej)=>{
    const r=indexedDB.open('lifelog',1);
    r.onupgradeneeded=()=>{ const db=r.result; if(!db.objectStoreNames.contains('entries')) db.createObjectStore('entries',{keyPath:'date'}); };
    r.onsuccess=()=>{DB=r.result;res(DB);}; r.onerror=()=>rej(r.error);
  });
}
function idb(mode){ return DB.transaction('entries',mode).objectStore('entries'); }
function dbGet(date){ return new Promise(res=>{ const rq=idb('readonly').get(date); rq.onsuccess=()=>res(rq.result||null); rq.onerror=()=>res(null); }); }
function dbPut(entry){ return new Promise((res,rej)=>{ const rq=idb('readwrite').put(entry); rq.onsuccess=()=>res(); rq.onerror=()=>rej(rq.error); }); }
function dbDel(date){ return new Promise((res,rej)=>{ const rq=idb('readwrite').delete(date); rq.onsuccess=()=>res(); rq.onerror=()=>rej(rq.error); }); }
function dbAll(){ return new Promise(res=>{ const rq=idb('readonly').getAll(); rq.onsuccess=()=>res(rq.result||[]); rq.onerror=()=>res([]); }); }
function dbAllMap(){ return dbAll().then(a=>{ const m={}; a.forEach(e=>m[e.date]=e); return m; }); }

/* ---------- 设置 ---------- */
const LS_KEY='lifelog.settings';
let SET={ sync:{owner:'yaoyz16',repo:'lifelog-data',branch:'main',path:'data/lifelog.json',token:''}, theme:'light', pass:'' };
function loadSet(){ try{ const s=JSON.parse(localStorage.getItem(LS_KEY)||'{}'); SET.sync=Object.assign(SET.sync,s.sync||{}); if(s.theme)SET.theme=s.theme; if(s.pass!=null)SET.pass=s.pass; }catch(e){} }
function saveSet(){ localStorage.setItem(LS_KEY, JSON.stringify({sync:SET.sync, theme:SET.theme, pass:SET.pass})); }
/* 简易 SHA-256（密码哈希，不存明文） */
async function sha256(s){ const buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join(''); }

/* ---------- 跨视图状态 ---------- */
const STATE={ view:'today', date:todayYMD(), histYear:new Date().getFullYear(), histMonth:new Date().getMonth(),
  stat:{ period:'week', off:0 } };
let lastSha=null;

/* ===========================================================
   同步：GitHub 私有仓库
   =========================================================== */
const GH='https://api.github.com';
function syncConfigured(){ const s=SET.sync; return s.owner && s.repo && s.token; }
function ghHeaders(){ return { Authorization:'token '+SET.sync.token, Accept:'application/vnd.github+json' }; }

async function remoteGet(){
  const {owner,repo,branch,path}=SET.sync;
  const url=`${GH}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}?ref=${encodeURIComponent(branch)}`;
  const r=await fetch(url,{headers:ghHeaders()});
  if(r.status===404) return {data:null,sha:null};
  if(!r.ok) throw new Error('拉取失败 '+r.status);
  const j=await r.json(); return {data:JSON.parse(b64dec(j.content.replace(/\n/g,''))), sha:j.sha};
}
async function remotePut(jsonStr, sha){
  const {owner,repo,branch,path}=SET.sync;
  const url=`${GH}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`;
  const body={ message:'生活志同步 '+new Date().toISOString().slice(0,16).replace('T',' '), content:b64enc(jsonStr), branch };
  if(sha) body.sha=sha;
  const r=await fetch(url,{method:'PUT',headers:ghHeaders(),'Content-Type':'application/json', body:JSON.stringify(body)});
  if(r.status===409) return false;
  if(!r.ok){ const e=await r.json().catch(()=>({})); throw new Error('推送失败 '+(e.message||r.status)); }
  const j=await r.json(); lastSha=j.content?.sha||null; return true;
}

let syncBusy=false;
async function doSync(opts={}){
  if(!syncConfigured()){ setSyncDot('off'); return; }
  if(syncBusy) return; syncBusy=true; setSyncDot('syncing'); $('#syncBtn').title='同步中…';
  try{
    const local=await dbAllMap();
    const {data,sha}=await remoteGet();
    lastSha=sha;
    let pulled=false;
    if(data && data.entries){
      for(const [date,rem] of Object.entries(data.entries)){
        const loc=local[date];
        if(!loc || (rem.updatedAt||0) > (loc.updatedAt||0)){ await dbPut(rem); pulled=true; }
      }
    }
    const remoteMap=(data&&data.entries)||{};
    let needPush=false;
    for(const [date,loc] of Object.entries(local)){
      const rem=remoteMap[date];
      if(!rem || (loc.updatedAt||0) > (rem.updatedAt||0)){ needPush=true; break; }
    }
    if((opts.forcePush || needPush) && Object.keys(local).length){
      const payload={ version:1, app:'lifelog', exportedAt:new Date().toISOString(), entries:local };
      let ok=await remotePut(JSON.stringify(payload), lastSha);
      if(ok===false){
        const r2=await remoteGet(); lastSha=r2.sha;
        for(const [date,rem] of Object.entries((r2.data&&r2.data.entries)||{})){
          const loc=await dbGet(date); if(!loc || (rem.updatedAt||0)>(loc.updatedAt||0)) await dbPut(rem);
        }
        const local2=await dbAllMap();
        await remotePut(JSON.stringify({version:1,app:'lifelog',exportedAt:new Date().toISOString(),entries:local2}), lastSha);
      }
    }
    setSyncDot('ok'); $('#syncBtn').title='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    if(opts.toast!==false && pulled) toast('已拉取其他设备的更新','ok');
  }catch(e){
    console.warn(e); setSyncDot('err'); $('#syncBtn').title='同步失败：'+e.message;
    if(opts.toast!==false) toast('同步失败：'+e.message,'err');
  } finally { syncBusy=false; }
}
async function pushNow(){ return doSync({forcePush:true, toast:false}); }

function setSyncDot(s){ const d=$('#syncDot'); d.className='sync-dot '+(syncConfigured()||s==='syncing'?s:'off'); }

/* ===========================================================
   视图调度
   =========================================================== */
function setView(v){
  STATE.view=v;
  $$('.tab').forEach(t=>t.classList.toggle('active', t.dataset.view===v));
  $$('.view').forEach(s=>s.classList.toggle('active', s.id==='view-'+v));
  if(v==='today') renderToday();
  if(v==='history') renderHistory();
  if(v==='stats') renderStats();
  if(v==='settings') renderSettings();
}
function refreshCurrent(){ setView(STATE.view); }

/* ----- 今日 ----- */
function headerDate(dateStr){
  const d=parseYMD(dateStr);
  const w='日一二三四五六'[d.getDay()];
  const isToday = dateStr===todayYMD();
  return { num:d.getDate(), y:`${d.getFullYear()}`, ym:`${d.getMonth()+1}月`, w:`星期${w}` , isToday };
}
async function renderToday(){
  const root=$('#view-today'); const date=STATE.date;
  const e=await dbGet(date) || blankEntry(date);
  const h=headerDate(date);
  root.innerHTML=`
    <div class="hero">
      <div class="hero-num">${h.isToday?'今':h.num}</div>
      <div class="hero-meta">
        <div class="y">${h.y}</div>
        <div><span class="ym">${h.ym}</span> ${h.w} ${h.isToday?'· 今天':''}</div>
      </div>
    </div>
    <div class="date-nav">
      <button onclick="navDay(-1)" aria-label="前一天">‹</button>
      <div class="cur">${date}　${h.w}</div>
      <button onclick="navDay(1)" aria-label="后一天">›</button>
    </div>
    <div class="tracks">
      ${moodTile(e)} ${workTile(e)} ${exTile(e)} ${dietTile(e)}
      ${sleepTile(e)} ${bodyTile(e)} ${noteTile(e)}
    </div>`;
}
function navDay(n){ STATE.date=addDays(STATE.date,n); renderToday(); }

function blankEntry(date){ return { date, updatedAt:0, mood:{v:null,note:''}, sleep:{h:null,q:null}, work:{hours:null,tasks:[],summary:''}, exercise:[], diet:{breakfast:'',lunch:'',dinner:'',snacks:'',water:0,note:''}, weight:null, note:'', tags:[] }; }
function hasContent(e){ return (e.mood&&(e.mood.v!=null||e.mood.note))||(e.sleep&&(e.sleep.h!=null||e.sleep.q))||(e.work&&(e.work.hours||e.work.summary||e.work.tasks.length))||e.exercise.length||(e.diet&&(e.diet.breakfast||e.diet.lunch||e.diet.dinner||e.diet.note))||e.weight||e.note||(e.photos&&e.photos.length); }

function moodTile(e){ const m=MOOD.find(x=>x[1]==''+(e.mood?.v)); return tile('t-mood','心', m?`${m[2]}`:'心情',
    m?`<span class="quant">${m[0]} ${m[2]}</span>${e.mood.note?`<div class="small muted" style="margin-top:4px">${esc(e.mood.note)}</div>`:''}`:empt('点击记录今日心情'), 'mood'); }
function workTile(e){ const w=e.work||{}; const sum=[w.hours!=null?`<span class="quant">${w.hours}</span> 小时`:'', w.summary?esc(w.summary):'', w.tasks&&w.tasks.length?`<div class="tag-row">${w.tasks.map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>`:''].filter(Boolean).join(' · ');
  return tile('t-work','工','工作', sum||empt('今日工作记录'),'work'); }
function exTile(e){ const xs=e.exercise||[]; const total=xs.reduce((s,x)=>s+(+x.min||0),0);
  if(!xs.length) return tile('t-ex','运','运动',empt('今日运动'),'exercise');
  const byType={}; xs.forEach(x=>byType[x.type]=(byType[x.type]||0)+(+x.min||0));
  return tile('t-ex','运','运动', `<span class="quant">${total}</span> 分钟 · ${xs.length}项
     <div class="tag-row">${Object.entries(byType).map(([t,m])=>`<span class="chip on">${esc(t)} ${m}</span>`).join('')}</div>`, 'exercise'); }
function dietTile(e){ const d=e.diet||{}; const filled=[d.breakfast,d.lunch,d.dinner,d.snacks].filter(Boolean);
  if(!filled.length&&!(d.note)) return tile('t-diet','食','饮食',empt('今日饮食'),'diet');
  const meal=z=>z?esc(z):'<span class="muted">未记</span>';
  return tile('t-diet','食','饮食',
    `<div class="meals" style="margin-top:2px"><div><span class="small muted">早</span> ${meal(d.breakfast)}</div><div><span class="small muted">午</span> ${meal(d.lunch)}</div><div><span class="small muted">晚</span> ${meal(d.dinner)}</div><div><span class="small muted">加餐</span> ${meal(d.snacks)}</div></div>
     ${d.water?`<div class="small muted" style="margin-top:6px">饮水 ${d.water} 杯</div>`:''}${d.note?`<div class="small muted" style="margin-top:4px">${esc(d.note)}</div>`:''}`,'diet'); }
function sleepTile(e){ const s=e.sleep||{}; if(s.h==null&&!s.q) return tile('t-sleep','眠','睡眠',empt('今日睡眠'),'sleep');
  const q=['','','差','一般','较好','好'][s.q]||''; return tile('t-sleep','眠','睡眠',`<span class="quant">${s.h??'—'}</span> 小时 ${q?`· 质量 ${q}`:''}`,'sleep'); }
function bodyTile(e){ return tile('t-body','体','体重', e.weight?`<span class="quant">${e.weight}</span> kg`:`<span class="muted">未记录</span>`,'body'); }
function noteTile(e){
  let body=e.note?escapeBr(esc(e.note)):'';
  if(e.photos&&e.photos.length) body+=`<div class="tile-photos">${e.photos.slice(0,4).map(p=>`<img src="${p}" class="tile-photo" onclick="previewPhoto(this)">`).join('')}${e.photos.length>4?`<span class="tile-photo-more">+${e.photos.length-4}</span>`:''}</div>`;
  if(!body) body=`<span class="muted">写点什么…</span>`;
  return tile('t-note','记','手记', body,'note');
}
function escapeBr(s){ return s.replace(/\n/g,'<br>'); }
function empt(t){ return `<span class="track-empty">${t}</span>`; }
function tile(cls,ico,name,body,track){ return `<div class="track ${cls}" onclick="openEditor('${STATE.date}','${track}')">
   <div class="track-head"><div class="track-ico">${ico}</div><div class="track-name">${name}</div></div>
   <div class="track-body">${body}</div></div>`; }

/* ===========================================================
   日编辑器 (Modal)
   =========================================================== */
let EDIT_DATE=null, EDIT_FOCUS=null;
let EDITMOOD_V=null, EDITSLEEP_Q=null, EDITOR_EX=[], EDITOR_PHOTOS=[];
async function openEditor(date, focus){
  EDIT_DATE=date; EDIT_FOCUS=focus||null;
  const e=await dbGet(date) || blankEntry(date);
  EDITOR_EX = JSON.parse(JSON.stringify(e.exercise||[]));
  EDITOR_PHOTOS = JSON.parse(JSON.stringify(e.photos||[]));
  $('#modalTitle').textContent = date;
  $('#modalBody').innerHTML = editorHtml(e);
  $('#modal').hidden=false; document.body.style.overflow='hidden';
  renderMood(e.mood?.v ?? null); renderRate('sq', e.sleep?.q ?? null);
  renderExList();
  $$('#modalBody .mic-btn').forEach(b=>b.addEventListener('click',()=>micToggle(b.dataset.mic)));
  $$('#modalBody .focus-on').forEach(el=>el.classList.remove('focus-on'));
  if(focus){ setTimeout(()=>{ const el=$('#focus_'+focus); if(el){ el.classList.add('focus-on'); el.scrollIntoView({block:'start'}); } },60); }
}
function closeEditor(){ if(MIC_REC){ try{MIC_REC.stop();}catch(e){} } $('#modal').hidden=true; document.body.style.overflow=''; }
window.openEditor=openEditor; window.closeEditor=closeEditor;

function editorHtml(e){
  const m=e.mood||{}; const s=e.sleep||{}; const w=e.work||{}; const d=e.diet||{};
  const photos=e.photos||[];
  return `
  <div class="field smart-zone" id="focus_smart">
    <span class="label">✨ 智能录入（说一段话，自动填写各项）</span>
    ${micBar('smartInput')}
    <textarea id="smartInput" placeholder="如：今天心情不错，工作了8小时开会和写文档，早上跑步30分钟，早餐燕麦粥午餐米饭晚餐火锅，喝了6杯水，昨晚睡了7小时，体重72.5公斤" style="min-height:72px"></textarea>
    <button type="button" class="btn primary smart-go" onclick="smartFill()">识别并填写 ↑</button>
    <div class="smart-result" id="smartResult"></div>
  </div>

  <!-- 心绪 -->
  <div class="field sec-mood" id="focus_mood">
    <div class="sec-head"><span class="sec-ico">❀</span><span class="sec-title">心绪</span><span class="sec-sub">今日所感</span></div>
    <div class="moods" id="moodRow"></div>
    ${micBar('moodNote')}
    <textarea id="moodNote" style="margin-top:10px" placeholder="一句话心情…（选填）">${esc(m.note||'')}</textarea>
  </div>

  <!-- 安眠 -->
  <div class="field sec-sleep" id="focus_sleep">
    <div class="sec-head"><span class="sec-ico">☾</span><span class="sec-title">安眠</span><span class="sec-sub">一夜好梦</span></div>
    <div class="sleep-row">
      <input type="number" step="0.1" min="0" max="24" placeholder="时长（小时）" id="sleepH" value="${s.h??''}">
      <div class="sleep-q"><span class="mini-label">质量</span><div class="rate" id="sq"></div></div>
    </div>
  </div>

  <!-- 案牍（工作） -->
  <div class="field sec-work" id="focus_work">
    <div class="sec-head"><span class="sec-ico">案</span><span class="sec-title">案牍</span><span class="sec-sub">晨钟暮鼓</span></div>
    <div class="work-grid">
      <input type="number" step="0.5" min="0" placeholder="工时（小时）" id="workH" value="${w.hours??''}">
      <input type="text" placeholder="主要任务，逗号分隔" id="workT" value="${esc((w.tasks||[]).join(','))}">
    </div>
    ${micBar('workSum')}
    <textarea id="workSum" placeholder="工作摘要…（按🎤语音说）">${esc(w.summary||'')}</textarea>
  </div>

  <!-- 强健（运动） -->
  <div class="field sec-exercise" id="focus_exercise">
    <div class="sec-head"><span class="sec-ico">力</span><span class="sec-title">强健</span><span class="sec-sub">以动为常</span></div>
    <div class="ex-items" id="exList"></div>
    <button type="button" class="add-link" onclick="addEx()">＋ 添加一项运动</button>
  </div>

  <!-- 饮馔（饮食） -->
  <div class="field sec-diet" id="focus_diet">
    <div class="sec-head"><span class="sec-ico">饎</span><span class="sec-title">饮馔</span><span class="sec-sub">三餐有序</span></div>
    <div class="meals">
      <div class="meal-tag">早</div><input type="text" id="dietB" placeholder="早餐" value="${esc(d.breakfast||'')}">
      <div class="meal-tag">午</div><input type="text" id="dietL" placeholder="午餐" value="${esc(d.lunch||'')}">
      <div class="meal-tag">晚</div><input type="text" id="dietD" placeholder="晚餐" value="${esc(d.dinner||'')}">
      <div class="meal-tag">加</div><input type="text" id="dietS" placeholder="加餐 / 零食" value="${esc(d.snacks||'')}">
    </div>
    <div class="diet-extra">
      <input type="number" min="0" id="dietW" placeholder="饮水（杯）" value="${d.water||''}">
      <input type="text" id="dietN" placeholder="饮食备注（选填）" value="${esc(d.note||'')}">
    </div>
  </div>

  <!-- 度量（体重） -->
  <div class="field sec-body" id="focus_body">
    <div class="sec-head"><span class="sec-ico">秤</span><span class="sec-title">度量</span><span class="sec-sub">身体记录</span></div>
    <input type="number" step="0.1" min="0" id="weight" placeholder="体重 kg（选填）" value="${e.weight??''}">
  </div>

  <!-- 自由笔记 + 照片 -->
  <div class="field sec-note" id="focus_note">
    <div class="sec-head"><span class="sec-ico">墨</span><span class="sec-title">手记</span><span class="sec-sub">值得记住的</span></div>
    ${micBar('freeNote')}
    <textarea id="freeNote" placeholder="今天值得记住的…（按🎤语音说）" style="min-height:90px">${esc(e.note||'')}</textarea>
    <div class="photo-zone">
      <div class="photo-thumbs" id="photoThumbs">${photos.map((p,i)=>`<div class="photo-thumb"><img src="${p}" onclick="previewPhoto(this)"><button class="photo-del" onclick="delPhoto(${i})">✕</button></div>`).join('')}</div>
      <label class="photo-pick">📷 添加照片<input type="file" accept="image/*" multiple onchange="addPhotos(this)" hidden></label>
    </div>
  </div>`;
}
/* 语音输入条：micBar(targetId) 返回按钮 HTML，点击 toggle 录音 */
function micBar(targetId){
  const ua=navigator.userAgent;
  // 已知不支持 webkitSpeechRecognition 的国产浏览器，直接引导用输入法语音
  const blocked=/HuaweiBrowser|Quark|UBrowser|MQQBrowser|QQBrowser|MetaSr|LBBROWSER|baiduboxapp|micromessenger/i.test(ua);
  if(blocked) return `<div class="mic-bar"><span class="mic-hint">🎤 点输入框后用输入法的语音输入即可说话</span></div>`;
  if(!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return '<div class="mic-bar"><span class="mic-hint">🎤 点输入框后用输入法的语音输入即可说话</span></div>';
  return `<div class="mic-bar"><button type="button" class="mic-btn" data-mic="${targetId}"><span class="mic-i">🎤</span> 语音</button>
    <span class="mic-hint" data-hint="${targetId}">点一下说话，自动转文字追加</span></div>
    <div class="mic-trans" data-trans="${targetId}"></div>`;
}
/* 语音识别引擎 */
function getRec(){
  const C = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!C) return null;
  const r = new C();
  r.lang='zh-CN'; r.continuous=true; r.interimResults=true;
  return r;
}
let MIC_REC=null, MIC_TARGET=null, MIC_FINAL='';
function micToggle(targetId){
  if(MIC_REC && MIC_TARGET===targetId){ // 停止
    try{MIC_REC.stop();}catch(e){}
    return;
  }
  if(MIC_REC){ try{MIC_REC.stop();}catch(e){} }
  const rec=getRec(); if(!rec){ toast('当前浏览器不支持语音输入','err'); return; }
  MIC_REC=rec; MIC_TARGET=targetId; MIC_FINAL='';
  const btn=document.querySelector('.mic-btn[data-mic="'+targetId+'"]');
  const hint=document.querySelector('.mic-hint[data-hint="'+targetId+'"]');
  const trans=document.querySelector('.mic-trans[data-trans="'+targetId+'"]');
  const field=document.getElementById(targetId);
  if(field) MIC_FINAL=field.value;
  if(btn) btn.classList.add('rec');
  if(btn) btn.innerHTML='<span class="mic-i">■</span> 停止';
  if(hint){ hint.textContent='正在聆听…'; hint.classList.add('live'); }
  if(trans) trans.classList.add('show');
  rec.onresult=(ev)=>{
    let interim='';
    for(let i=ev.resultIndex;i<ev.results.length;i++){
      const t=ev.results[i][0].transcript;
      if(ev.results[i].isFinal) MIC_FINAL += t; else interim += t;
    }
    const shown=MIC_FINAL+interim;
    if(field) field.value=shown;
    if(trans) trans.textContent=shown || '（聆听中…）';
  };
  rec.onerror=(ev)=>{
    toast('语音识别出错：'+(ev.error||'未知'),'err');
    if(ev.error==='not-allowed'||ev.error==='service-not-allowed') toast('本浏览器不支持语音识别，请点输入框后用输入法的🎤语音输入','err');
  };
  rec.onend=()=>{
    if(btn){ btn.classList.remove('rec'); btn.innerHTML='<span class="mic-i">🎤</span> 语音'; }
    if(hint){ hint.textContent='点一下说话，自动转文字追加'; hint.classList.remove('live'); }
    if(trans){ setTimeout(()=>trans.classList.remove('show'),1500); }
    MIC_REC=null; MIC_TARGET=null;
  };
  rec.start();
}

/* ===========================================================
   智能录入：自然语言 → 结构化字段
   =========================================================== */
function parseSmart(text){
  const t=text.replace(/\s+/g,' ').trim();
  const r={ mood:null, moodNote:'', sleepH:null, sleepQ:null, workH:null, workTasks:[], workSum:'',
    exercise:[], diet:{breakfast:'',lunch:'',dinner:'',snacks:'',water:0,note:''}, weight:null, note:'' };
  if(!t) return r;
  let used=[]; // 标记已消耗的文本片段，剩余作为笔记

  // --- 心情 ---
  // 用关键词表匹配
  const MOOD_KW=[['愉悦|开心|高兴|快乐|很棒|超好|极佳|美滋滋|哈哈|😁|😄',5],
    ['不错|挺好|还行|可以|良好|不错',4],
    ['一般|普通|凑合|平淡|还行吧|没感觉',3],
    ['低落|不好|糟糕|郁闷|烦躁|难受|心烦|累|疲惫|emo',2],
    ['失落|很差|崩溃|抑郁|难受极|痛苦|丧',1]];
  for(const [re,v] of MOOD_KW){ const m=t.match(re); if(m){ r.mood=v; r.moodNote=m[0]; break; } }

  // --- 睡眠时长 ---
  let sm=t.match(/睡(?:了|觉|眠)?\s*(\d+(?:\.\d+)?)\s*小时/) || t.match(/(\d+(?:\.\d+)?)\s*小时.*睡/) || t.match(/睡眠\s*(\d+(?:\.\d+)?)/);
  if(sm){ r.sleepH=+sm[1]; used.push(sm[0]); }
  // 睡眠质量
  if(/睡(?:得|的).*(?:好|香|沉|踏实|不错)/.test(t)||/睡眠.*(?:好|优|佳)/.test(t)) r.sleepQ=4;
  else if(/睡(?:得|的).*(?:一般|还行)/.test(t)) r.sleepQ=3;
  else if(/睡(?:得|的).*(?:差|不好|浅|辗转|失眠|多梦|易醒)/.test(t)) r.sleepQ=2;

  // --- 工作时长 ---
  let wm=t.match(/(?:工作|上班|加班|工时|干活)[^0-9]*?(\d+(?:\.\d+)?)\s*小时/) || t.match(/(\d+(?:\.\d+)?)\s*小时.*(?:工作|上班|加班|干活)/);
  if(!wm) wm=t.match(/加班\s*(\d+(?:\.\d+)?)\s*小时/);
  if(wm){ r.workH=+wm[1]; used.push(wm[0]); }

  // --- 工作任务/摘要 ---
  let wt=t.match(/(?:主要|任务|做了|工作内容|内容)[是为：:\s]+([^，。；,;]{2,40})/);
  if(wt){ r.workTasks=wt[1].split(/[、,，和及]/).map(s=>s.trim()).filter(Boolean); r.workSum=''; used.push(wt[0]); }
  // 另一种：工作X小时后面紧跟的内容当摘要
  let ws=t.match(/(?:工作|上班|加班)\s*\d+(?:\.\d+)?\s*小时[,，]?\s*([^，。；,;]{4,60})/);
  if(ws && !r.workSum){ r.workSum=ws[1].trim(); used.push(ws[0]); }

  // --- 运动 ---
  const EX_MAP={'跑步|跑了个步|跑了|慢跑|跑步机':'跑步','快走|步行|走路|散步':'快走',
    '骑行|骑车|自行车|单车':'骑行','游泳|游了':'游泳','力量|举铁|健身|撸铁|器械':'力量',
    '羽毛球|篮球|足球|乒乓球|网球|球类|打球':'球类','瑜伽':'瑜伽','徒步|爬山|登山| hiking':'徒步',
    '健身操|跳操|有氧|操课':'健身操','跳绳':'其他'};
  // 按句分割来找运动
  const segs=t.split(/[，。；,!！\n]+/);
  for(const seg of segs){
    for(const [re,type] of Object.entries(EX_MAP)){
      const mm=seg.match(new RegExp(re));
      if(mm){
        const dm=seg.match(/(\d+)\s*(?:分钟|min|分\b)/);
        if(dm){ r.exercise.push({type,min:+dm[1],note:''}); used.push(seg); }
        else { // 没有分钟数的，尝试估算或记0
          r.exercise.push({type,min:0,note:'时长未说明'}); used.push(seg);
        }
        break;
      }
    }
  }

  // --- 饮食 ---
  const meals=[['breakfast','早餐|早饭|早上吃|早晨吃|早饭是'],['lunch','午餐|午饭|中午吃|午餐是'],
    ['dinner','晚餐|晚饭|晚上吃|晚餐是'],['snacks','加餐|零食|下午茶|夜宵|点心']];
  for(const [key,re] of meals){
    const mm=t.match(new RegExp('(?:'+re+')[是为：:\s]+([^，。；,;]{2,30})'));
    if(mm){ r.diet[key]=mm[1].trim(); used.push(mm[0]); }
  }
  // 紧凑写法：早餐XX午餐XX晚餐XX
  const compact=t.match(/早餐\s*([^午晚加夜零，。;\s]{2,15})\s*午餐\s*([^晚加夜零，。;\s]{2,15})\s*晚餐\s*([^加夜零，。;\s]{2,15})/);
  if(compact){ r.diet.breakfast=compact[1]; r.diet.lunch=compact[2]; r.diet.dinner=compact[3]; used.push(compact[0]); }

  // --- 饮水 ---
  let water=t.match(/(?:喝|饮水|喝水|饮水量)[^0-9]*?(\d+)\s*杯/) || t.match(/(\d+)\s*杯水/) || t.match(/(\d+)\s*杯.*水/);
  if(water){ r.diet.water=+water[1]; used.push(water[0]); }

  // --- 体重 ---
  let wg=t.match(/(?:体重|称重|秤|称了)[^0-9]*?(\d+(?:\.\d+)?)\s*(公斤|kg|KG|斤)/)
       || t.match(/(\d+(?:\.\d+)?)\s*(公斤|kg|KG)\b/)
       || t.match(/(\d+(?:\.\d+)?)\s*(斤)(?=$|[，。；,\s])/);
  if(wg){ let v=+wg[1]; const isJin=wg[2]==='斤'; if(isJin) v=v/2; r.weight=+v.toFixed(1); used.push(wg[0]); }

  // --- 自由笔记（剩余内容） ---
  let leftover=t;
  for(const u of used){ leftover=leftover.replace(u,' '); }
  leftover=leftover.replace(/[，。；,;:\s]+/g,' ').trim();
  // 去掉过于碎片的词
  if(leftover && leftover.length>=4) r.note=leftover;

  return r;
}

function smartFill(){
  const txt=$('#smartInput').value.trim();
  if(!txt){ toast('请先输入一段话','err'); return; }
  const r=parseSmart(txt);
  const parts=[];
  // 填心情
  if(r.mood!=null){ EDITMOOD_V=r.mood; renderMood(r.mood); if(r.moodNote)$('#moodNote').value=r.moodNote; parts.push('心情 '+MOOD[r.mood-1][2]); }
  // 填睡眠
  if(r.sleepH!=null){ $('#sleepH').value=r.sleepH; parts.push('睡眠 '+r.sleepH+'h'); }
  if(r.sleepQ!=null){ EDITSLEEP_Q=r.sleepQ; renderRate('sq',r.sleepQ); }
  // 填工作
  if(r.workH!=null){ $('#workH').value=r.workH; parts.push('工时 '+r.workH+'h'); }
  if(r.workTasks.length){ $('#workT').value=r.workTasks.join(','); parts.push('任务 '+r.workTasks.length+'项'); }
  if(r.workSum){ $('#workSum').value=r.workSum; }
  // 填运动（追加到现有）
  if(r.exercise.length){
    for(const ex of r.exercise){ // 去重
      if(!EDITOR_EX.some(x=>x.type===ex.type && x.min===ex.min)) EDITOR_EX.push(ex);
    }
    renderExList();
    parts.push('运动 '+r.exercise.map(e=>e.type+(e.min?(' '+e.min+'分'):'')).join('、'));
  }
  // 填饮食
  if(r.diet.breakfast){ $('#dietB').value=r.diet.breakfast; parts.push('早餐'); }
  if(r.diet.lunch){ $('#dietL').value=r.diet.lunch; parts.push('午餐'); }
  if(r.diet.dinner){ $('#dietD').value=r.diet.dinner; parts.push('晚餐'); }
  if(r.diet.snacks){ $('#dietS').value=r.diet.snacks; }
  if(r.diet.water){ $('#dietW').value=r.diet.water; parts.push('饮水 '+r.diet.water+'杯'); }
  // 填体重
  if(r.weight!=null){ $('#weight').value=r.weight; parts.push('体重 '+r.weight+'kg'); }
  // 填笔记
  if(r.note){ const fn=$('#freeNote'); fn.value=(fn.value?fn.value+'\n':'')+r.note; parts.push('笔记'); }

  // 反馈
  const res=$('#smartResult');
  if(parts.length){ res.innerHTML='<span class="smart-ok">✅ 已识别并填写：'+parts.join(' · ')+'</span>'; toast('已填写 '+parts.length+' 项','ok'); }
  else { res.innerHTML='<span class="smart-warn">⚠️ 未识别到结构化内容，可手动填写或调整说法</span>'; toast('未识别到内容，可手动填写','err'); }
  // 滚动到第一个填好的字段
  setTimeout(()=>{ const order=['moodRow','sleepH','workH','exList','dietB','weight','freeNote'];
    for(const id of order){ const el=$('#'+id); if(el && (el.value || el.querySelector('.sel'))) { el.closest('.field')?.scrollIntoView({block:'center'}); break; } } },100);
}

function renderMood(v){ EDITMOOD_V=(v==null?null:+v); $('#moodRow').innerHTML=MOOD.map(o=>`<div class="mood-opt ${(''+EDITMOOD_V)==o[1]?'sel':''}" onclick="pickMood('${o[1]}')">${o[0]}</div>`).join(''); }
function pickMood(v){ EDITMOOD_V=(EDITMOOD_V==+v?null:+v); renderMood(EDITMOOD_V); }
function renderRate(id,v){ EDITSLEEP_Q=(v==null?null:+v); $('#'+id).innerHTML=[1,2,3,4,5].map(n=>`<button type="button" class="${EDITSLEEP_Q==n?'sel':''}" onclick="pickRate('${n}')">${['差','中','良','好','优'][n-1]||n}</button>`).join(''); }
function pickRate(n){ EDITSLEEP_Q=(EDITSLEEP_Q==+n?null:+n); renderRate('sq',EDITSLEEP_Q); }
function addEx(){ EDITOR_EX.push({type:'跑步',min:0,note:''}); renderExList(); }
function rmEx(i){ EDITOR_EX.splice(i,1); renderExList(); }
function setEx(i,k,v){ if(!EDITOR_EX[i])return; if(k==='min') EDITOR_EX[i].min=+v||0; else EDITOR_EX[i][k]=v; }
function renderExList(){ $('#exList').innerHTML=EDITOR_EX.map((x,i)=>`
  <div class="ex-item">
    <select onchange="setEx(${i},'type',this.value)">${EX_TYPES.map(t=>`<option ${t===x.type?'selected':''}>${t}</option>`).join('')}</select>
    <input type="number" min="0" placeholder="分钟" value="${x.min||''}" oninput="setEx(${i},'min',this.value)">
    <button class="del" onclick="rmEx(${i})">✕</button>
  </div>`).join(''); }

/* 照片处理：压缩上传、缩略图、预览、删除 */
async function addPhotos(input){
  const files=Array.from(input.files||[]);
  for(const f of files){
    if(!f.type.startsWith('image/')) continue;
    const dataUrl=await compressImg(f, 1280, 0.75);
    EDITOR_PHOTOS.push(dataUrl);
  }
  renderPhotoThumbs();
  input.value='';
}
function compressImg(file, maxW, quality){
  return new Promise((resolve)=>{
    const reader=new FileReader();
    reader.onload=e=>{
      const img=new Image();
      img.onload=()=>{
        let {width:w, height:h}=img;
        if(w>maxW){ h=Math.round(h*maxW/w); w=maxW; }
        const c=document.createElement('canvas'); c.width=w; c.height=h;
        const ctx=c.getContext('2d'); ctx.drawImage(img,0,0,w,h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.src=e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
function renderPhotoThumbs(){
  $('#photoThumbs').innerHTML=EDITOR_PHOTOS.map((p,i)=>`<div class="photo-thumb"><img src="${p}" onclick="previewPhoto(this)"><button class="photo-del" onclick="delPhoto(${i})">✕</button></div>`).join('');
}
function delPhoto(i){ EDITOR_PHOTOS.splice(i,1); renderPhotoThumbs(); }
function previewPhoto(imgEl){
  let ov=$('#photoPreview'); if(!ov){
    ov=document.createElement('div'); ov.id='photoPreview'; ov.className='photo-preview';
    ov.onclick=()=>{ ov.style.display='none'; };
    ov.innerHTML='<img>';
    document.body.appendChild(ov);
  }
  ov.querySelector('img').src=imgEl.src;
  ov.style.display='flex';
}
window.addPhotos=addPhotos; window.delPhoto=delPhoto; window.previewPhoto=previewPhoto;

async function saveEditor(){
  const date=EDIT_DATE;
  const prev=await dbGet(date);
  const e = prev ? JSON.parse(JSON.stringify(prev)) : blankEntry(date);
  const num=v=>{ v=(v??'').toString().trim(); return v===''?null:+v; };
  const txt=id=>{ const el=document.getElementById(id); return el?el.value:''; };
  e.date=date; e.updatedAt=Date.now();
  e.mood={ v:EDITMOOD_V, note:txt('moodNote').trim() };
  e.sleep={ h:num(txt('sleepH')), q:EDITSLEEP_Q };
  e.work={ hours:num(txt('workH')), tasks:txt('workT').split(/[,，]/).map(s=>s.trim()).filter(Boolean), summary:txt('workSum').trim() };
  e.exercise=EDITOR_EX.filter(x=>x.min>0).map(x=>({type:x.type,min:+x.min||0,note:x.note||''}));
  e.diet={ breakfast:txt('dietB').trim(), lunch:txt('dietL').trim(), dinner:txt('dietD').trim(), snacks:txt('dietS').trim(), water:+txt('dietW')||0, note:txt('dietN').trim() };
  e.weight=num(txt('weight'));
  e.note=txt('freeNote').trim();
  e.photos=EDITOR_PHOTOS.length?EDITOR_PHOTOS:undefined;
  if(!hasContent(e)){ if(prev){ await dbDel(date); toast('已清空当日','ok'); } else toast('尚无内容','err'); }
  else { await dbPut(e); toast('已保存','ok'); }
  closeEditor();
  pushNow(); refreshCurrent();
}
async function deleteEditor(){
  if(!EDIT_DATE) return; await dbDel(EDIT_DATE); toast('已删除当日','ok'); closeEditor(); pushNow(); refreshCurrent();
}

/* ===========================================================
   历程：日历 + 年度热力
   =========================================================== */
async function renderHistory(){
  const root=$('#view-history'); const y=STATE.histYear, m=STATE.histMonth;
  const all=await dbAllMap();
  const first=new Date(y,m,1), lastD=new Date(y,m+1,0).getDate();
  const dow=first.getDay()===0?6:first.getDay()-1;
  let cells='';
  for(let i=0;i<dow;i++) cells+='<div class="cal-cell empty"></div>';
  for(let d=1;d<=lastD;d++){ const ds=`${y}-${pad2(m+1)}-${pad2(d)}`; const e=all[ds]; const me=MOOD.find(o=>o[1]==''+(e?.mood?.v));
    cells+=`<div class="cal-cell ${ds===todayYMD()?'today':''} ${e&&hasContent(e)?'has':''}" onclick="openEditor('${ds}')">
      <span class="mood-e">${me?me[0]:''}</span><span class="dnum">${d}</span>${e&&hasContent(e)?'<span class="fill-dot"></span>':''}</div>`; }
  const ymLabel=`${y}年 ${m+1}月`;
  root.innerHTML=`
    <div class="cal-head">
      <div class="cal-nav"><button onclick="histShift(-1)">‹</button></div>
      <h3>${ymLabel}</h3>
      <div class="cal-nav"><button onclick="histShift(1)">›</button> <button onclick="histToday()" title="今天" style="font-size:14px">●</button></div>
    </div>
    <div class="card" style="padding:14px">
      <div class="cal-grid">${['一','二','三','四','五','六','日'].map(w=>`<div class="cal-dow">${w}</div>`).join('')}${cells}</div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="section-title">${y} 年记录热力</div>
      <div class="year-heat" id="yearHeat"></div>
      <div class="legend" style="margin-top:10px"><i class="loc" style="background:var(--bg2)"></i>无 <i class="loc" style="background:#e9d9c8"></i>少 <i class="loc" style="background:#d2875a"></i>中 <i class="loc" style="background:var(--clay)"></i>多</div>
    </div>`;
  const box=$('#yearHeat'); if(box) box.innerHTML=yearHeatHtml(y, all);
}
function histShift(n){ let m=STATE.histMonth+n, y=STATE.histYear; if(m<0){m=11;y--;} if(m>11){m=0;y++;} STATE.histMonth=m; STATE.histYear=y; renderHistory(); }
function histToday(){ const d=new Date(); STATE.histYear=d.getFullYear(); STATE.histMonth=d.getMonth(); renderHistory(); }
function yearHeatHtml(y, all){
  const start=new Date(y,0,1); const dowS=start.getDay()===0?6:start.getDay()-1;
  const real=[];
  for(let mo=0; mo<12; mo++){ const ld=new Date(y,mo+1,0).getDate(); for(let dd=1;dd<=ld;dd++) real.push(`${y}-${pad2(mo+1)}-${pad2(dd)}`); }
  const lead=[...Array(dowS).fill(null), ...real];
  let html='';
  lead.forEach(ds=>{ if(ds===null){ html+='<div class="heat-c"></div>'; return; }
    const e=all[ds]; let lvl=0;
    if(e && hasContent(e)){ let n=0; if(e.mood?.v!=null)n++; if(e.sleep?.h!=null)n++; if(e.work?.hours||e.work?.summary)n++; if(e.exercise?.length)n++; if(e.diet&&(e.diet.breakfast||e.diet.lunch||e.diet.dinner))n++; if(e.weight)n++; if(e.note)n++; lvl=n>=5?4:n>=3?3:n>=1?2:0; }
    html+=`<div class="heat-c ${lvl?'l'+lvl:''} ${ds===todayYMD()?'today':''}" title="${ds}"></div>`; });
  return html;
}

/* ===========================================================
   统计：周 / 月 / 季 / 年
   =========================================================== */
function periodRange(period, off=0){
  const today=new Date();
  if(period==='week'){
    const d=addDaysD(today, off*7);
    const dow=d.getDay()===0?6:d.getDay()-1;
    const start=addDaysD(d,-dow), end=addDaysD(start,6);
    const jan1=new Date(start.getFullYear(),0,1);
    const wk=Math.ceil(((start-jan1)/86400000)+jan1.getDay()/7+1);
    return {start,end,label:`${start.getFullYear()}年 第${wk}周`, sub:`${ymd(start)} ~ ${ymd(end)}`, type:'day'};
  }
  if(period==='month'){
    const y=today.getFullYear(), m=today.getMonth()+off;
    const start=new Date(y,m,1); const end=new Date(y,m+1,0);
    return {start,end,label:`${start.getFullYear()}年${cnNum((m%12+12)%12+1)}月`, sub:'', type:'week'};
  }
  if(period==='quarter'){
    const y=today.getFullYear(); let q=Math.floor(today.getMonth()/3)+off;
    let yy=y; while(q<1){q+=4;yy--;} while(q>4){q-=4;yy++;}
    const ms=(q-1)*3; const start=new Date(yy,ms,1); const end=new Date(yy,ms+3,0);
    return {start,end,label:`${yy}年 第${cnNum(q)}季度`, sub:`${ymd(start)} ~ ${ymd(end)}`, type:'month'};
  }
  const y=today.getFullYear()+off; const start=new Date(y,0,1), end=new Date(y,11,31);
  return {start,end,label:`${y} 年`, sub:'', type:'month'};
}
async function renderStats(){
  const root=$('#view-stats'); const p=STATE.stat.period, off=STATE.stat.off;
  const R=periodRange(p,off);
  const all=await dbAllMap();
  const inRange=Object.values(all).filter(e=>{ const d=parseYMD(e.date); return d>=R.start && d<=R.end && hasContent(e); })
    .sort((a,b)=>a.date<b.date?-1:1);
  const logged=inRange.length;
  const moodAvg=avg(inRange.map(e=>e.mood?.v).filter(v=>v!=null));
  const sleepAvg=avg(inRange.map(e=>e.sleep?.h).filter(v=>v!=null));
  const workTotal=inRange.reduce((s,e)=>s+(+e.work?.hours||0),0);
  const exDays=inRange.filter(e=>(e.exercise||[]).length).length;
  const exMin=inRange.reduce((s,e)=>s+e.exercise.reduce((a,x)=>a+(+x.min||0),0),0);
  const weightVals=inRange.filter(e=>e.weight).map(e=>({d:e.date,w:e.weight}));
  const streak=computeStreak(all);
  const buckets=bucketize(inRange, R);
  const moodDist=[1,2,3,4,5].map(v=>inRange.filter(e=>e.mood?.v===v).length);
  const exByType={}; inRange.forEach(e=>(e.exercise||[]).forEach(x=>exByType[x.type]=(exByType[x.type]||0)+(+x.min||0)));
  const moodAvgStr = moodAvg!=null ? (MOOD[Math.round(moodAvg)-1]?.[0]||'')+' '+moodAvg.toFixed(1) : '—';

  root.innerHTML=`
    <div class="period-bar">
      <div class="seg ${p==='week'?'on':''}" onclick="setPeriod('week')">周</div>
      <div class="seg ${p==='month'?'on':''}" onclick="setPeriod('month')">月</div>
      <div class="seg ${p==='quarter'?'on':''}" onclick="setPeriod('quarter')">季</div>
      <div class="seg ${p==='year'?'on':''}" onclick="setPeriod('year')">年</div>
    </div>
    <div class="range-nav">
      <button class="icon-btn" onclick="shiftPeriod(-1)" style="font-size:20px">‹</button>
      <div class="rng">${R.label}${R.sub?`<div class="small muted" style="text-align:center;font-family:var(--sans)">${R.sub}</div>`:''}</div>
      <button class="icon-btn" onclick="shiftPeriod(1)" style="font-size:20px">›</button>
    </div>
    <div class="stat-grid">
      ${kpi('记录天数', logged, '天', logged?'kpi-accent':'muted')}
      ${kpi('平均心情', moodAvgStr, '', moodAvg!=null?'kpi-accent':'muted')}
      ${kpi('平均睡眠', sleepAvg!=null?sleepAvg.toFixed(1):'—', '小时', sleepAvg!=null?'kpi-accent':'muted')}
      ${kpi('工作时长', workTotal, '小时', workTotal?'':'muted')}
      ${kpi('运动天数', exDays, `天/${exMin}分`, exDays?'kpi-accent':'muted')}
      ${kpi('连续记录', streak, '天', streak?'kpi-accent':'muted')}
    </div>
    <div class="card" style="margin-top:14px">
      <div class="section-title">${bucketLabel(R)} · 工作时长（小时）</div>
      <div class="chart">${barChart(buckets.map(b=>({l:b.label,v:b.work})))}</div>
    </div>
    <div class="card">
      <div class="section-title">${bucketLabel(R)} · 心情趋势</div>
      <div class="chart">${lineChart(buckets.map(b=>({l:b.label,v:b.mood})))}</div>
    </div>
    <div class="card">
      <div class="section-title">运动类型分布</div>
      <div class="chart">${donut(exByType)}</div>
    </div>
    <div class="card">
      <div class="section-title">心情分布</div>
      <div class="chart">${moodBars(moodDist)}</div>
    </div>
    ${weightVals.length>=2?`<div class="card"><div class="section-title">体重变化</div><div class="chart">${lineChart(weightVals.map(v=>({l:v.d.slice(5),v:v.w})), '#5b7a83','kg')}</div>
      <div class="small muted" style="margin-top:6px">${weightVals[0].w} → ${weightVals.at(-1).w} kg （${(weightVals.at(-1).w-weightVals[0].w>=0?'+':'')+(weightVals.at(-1).w-weightVals[0].w).toFixed(1)}）</div></div>`:''}
  `;
}
function setPeriod(p){ STATE.stat.period=p; STATE.stat.off=0; renderStats(); }
function shiftPeriod(n){ STATE.stat.off+=n; renderStats(); }
function kpi(k,v,u,cls){ return `<div class="stat"><div class="k">${k}</div><div class="v ${cls||''}">${v}<span class="u">${u||''}</span></div></div>`; }
function bucketLabel(R){ return R.type==='day'?'每日':R.type==='week'?'各周':'各月'; }
function computeStreak(all){
  let streak=0; let cur=todayYMD();
  if(!all[cur]||!hasContent(all[cur])) cur=addDays(cur,-1);
  while(all[cur]&&hasContent(all[cur])){ streak++; cur=addDays(cur,-1); }
  return streak;
}
function bucketize(inRange, R){
  const buckets=[];
  if(R.type==='day'){
    let d=new Date(R.start);
    while(d<=R.end){ const ds=ymd(d); const day=inRange.filter(e=>e.date===ds);
      buckets.push({label:'日'+'一二三四五六日'[d.getDay()], work:sum(day,'work'), mood:avgMood(day), date:ds}); d=addDaysD(d,1); }
  } else if(R.type==='week'){
    let d=new Date(R.start);
    while(d<=R.end){ const we=addDaysD(d,6); const wk=inRange.filter(e=>{const x=parseYMD(e.date);return x>=d&&x<=we;});
      const jan1=new Date(d.getFullYear(),0,1);
      const wn=Math.ceil(((d-jan1)/86400000)+jan1.getDay()/7+1);
      buckets.push({label:`W${wn}`, work:sum(wk,'work'), mood:avgMood(wk)}); d=addDaysD(d,7); }
  } else {
    let d=new Date(R.start);
    while(d<=R.end){ const me=new Date(d.getFullYear(),d.getMonth()+1,0); const mo=inRange.filter(e=>{const x=parseYMD(e.date);return x>=d&&x<=me;});
      buckets.push({label:`${d.getMonth()+1}月`, work:sum(mo,'work'), mood:avgMood(mo)}); d=new Date(d.getFullYear(),d.getMonth()+1,1); }
  }
  return buckets;
}
function sum(arr,key){ if(key==='work') return arr.reduce((s,e)=>s+(+e.work?.hours||0),0); return 0; }
function avgMood(arr){ return arr.length?avg(arr.map(e=>e.mood?.v).filter(v=>v!=null)):null; }

/* 图表（纯 SVG/CSS） */
function barChart(data){
  const max=Math.max(1,...data.map(d=>d.v||0));
  return `<div class="bar-chart">${data.map(d=>{ const h=Math.round(((d.v||0)/max)*118);
    return `<div class="bar"><div class="val">${d.v||0}</div><div class="col" style="height:${h}px"></div><div class="lbl">${esc(d.l)}</div></div>`; }).join('')}</div>`;
}
function lineChart(data, color='#c2553b', unit=''){
  const nonNull=data.map(d=>d.v).filter(v=>v!=null);
  if(nonNull.length<2) return `<div class="note-empty">数据不足，待积累更多记录后展示趋势</div>`;
  const min=Math.min(...nonNull), max=Math.max(...nonNull); const span=(max-min)||1;
  const W=720,H=150,pad=26; const n=data.length;
  const X=i=>pad+i*((W-2*pad)/Math.max(1,n-1));
  const Y=v=>v==null?null:(H-pad-((v-min)/span)*(H-2*pad));
  let path='',dots='',started=false;
  data.forEach((d,i)=>{ const y=Y(d.v); if(y==null){started=false;return;}
    path+=`${started?'L':'M'}${X(i).toFixed(1)} ${y.toFixed(1)} `; started=true;
    dots+=`<circle cx="${X(i).toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="${color}"/>`; });
  const grid=[0,0.5,1].map(t=>{ const y=pad+t*(H-2*pad); const val=(min+t*span); return `<line x1="${pad}" y1="${y}" x2="${W-pad}" y2="${y}"/><text x="${pad-5}" y="${y+3}" text-anchor="end" font-size="9" fill="#9a8d78">${val.toFixed(1)}</text>`; }).join('');
  return `<svg class="line-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%"><g class="grid">${grid}</g><path d="${path}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>
    <div class="legend"><i class="loc" style="background:${color}"></i>${unit||'心情'} 趋势 · ${data[0].l} ~ ${data.at(-1).l}</div>`;
}
function donut(data){
  const entries=Object.entries(data).filter(([,v])=>v>0);
  if(!entries.length) return `<div class="note-empty">暂无运动记录</div>`;
  const total=entries.reduce((s,[,v])=>s+v,0);
  const colors=['#c2553b','#6b8e6b','#e0a93b','#3f5e8c','#9b6b9e','#d2875a','#5b7a83','#a8442f','#c2a07a','#8a7b66'];
  let segs=''; entries.forEach(([k,v],i)=>{ const c=colors[i%colors.length]; const a0=entries.slice(0,i).reduce((s,[,x])=>s+x,0)/total*360; const a1=(a0+v/total*360);
    segs+=arcPath(60,60,48,a0,a1,c); });
  return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120">${segs}<circle cx="60" cy="60" r="28" fill="var(--paper)"/><text x="60" y="58" text-anchor="middle" font-size="15" font-family="Fraunces,serif" fill="#2b2622">${total}</text><text x="60" y="72" text-anchor="middle" font-size="8" fill="#9a8d78">分钟</text></svg>
    <div class="donut-legend">${entries.map(([k,v],i)=>`<div><i class="loc" style="background:${colors[i%colors.length]}"></i>${esc(k)} <b>${v}</b>分 (${Math.round(v/total*100)}%)</div>`).join('')}</div></div>`;
}
function arcPath(cx,cy,r,a0,a1,fill){
  if(a1-a0>=359.999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  const p=(a)=>{ const rad=(a-90)*Math.PI/180; return [cx+r*Math.cos(rad), cy+r*Math.sin(rad)]; };
  const [x0,y0]=p(a0),[x1,y1]=p(a1); const large=a1-a0>180?1:0;
  return `<path d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" fill="${fill}"/>`;
}
function moodBars(dist){
  const max=Math.max(1,...dist);
  return `<div class="bar-chart" style="height:120px">${dist.map((v,i)=>`<div class="bar"><div class="val">${v}</div><div class="col" style="height:${Math.round(v/max*96)}px;background:linear-gradient(180deg,${MOOD_COLOR[i+1]},${MOOD_COLOR[i+1]}99)"></div><div class="lbl">${MOOD[i][0]}</div></div>`).join('')}</div>`;
}

/* ===========================================================
   设置
   =========================================================== */
function renderSettings(){
  const root=$('#view-settings'); const s=SET.sync; const ok=syncConfigured();
  root.innerHTML=`
    <div class="card sync-form">
      <div class="section-title">GitHub 同步（跨设备）</div>
      <p class="small muted" style="margin:-6px 0 12px">数据存到你名下的私有仓库，手机与电脑各自填入同一张令牌即可同步；离线时数据留在本地浏览器。</p>
      <div class="field"><span class="label">用户名 / 组织</span><input type="text" id="s_owner" value="${esc(s.owner)}" placeholder="如 yaoyz16"></div>
      <div class="row"><div class="field"><span class="label">数据仓库</span><input type="text" id="s_repo" value="${esc(s.repo)}" placeholder="如 lifelog-data（私有）"></div>
        <div class="field"><span class="label">分支</span><input type="text" id="s_branch" value="${esc(s.branch)}" placeholder="main"></div></div>
      <div class="field"><span class="label">文件路径</span><input type="text" id="s_path" value="${esc(s.path)}" placeholder="data/lifelog.json"></div>
      <div class="field"><span class="label">访问令牌 (PAT)</span><input type="password" id="s_token" value="${esc(s.token)}" placeholder="fine-grained PAT，仅授权该仓库 contents 读写"></div>
      <div class="row">
        <button class="btn primary" onclick="saveSync()">保存并连接</button>
        <button class="btn" onclick="testSync()">测试同步</button>
      </div>
      <div class="sync-status ${ok?'':'muted'}" id="syncStatus">${ok?'已配置 · 可随时同步':'未配置（仅本地存储）'}</div>
      <details class="small muted" style="margin-top:10px">
        <summary>如何创建令牌？（点开查看步骤）</summary>
        <ol style="line-height:1.8;padding-left:18px">
          <li>GitHub → Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token。</li>
          <li>Repository access 选 <b>Only select repositories</b> → 选你的数据仓库（私有）。</li>
          <li>Permissions → Repository permissions → <b>Contents: Read and write</b>，其余保持 No access。</li>
          <li>生成后复制令牌，粘贴到上方「访问令牌」并保存。每台设备各填一次即可。</li>
        </ol>
      </details>
    </div>
    <div class="card">
      <div class="section-title">数据备份</div>
      <div class="setting-row"><div><div class="k">导出全部数据</div><div class="d">下载 JSON 文件留底</div></div><button class="btn" onclick="exportData()">导出</button></div>
      <div class="setting-row"><div><div class="k">导入数据</div><div class="d">从 JSON 恢复（按日期合并，取更新大者）</div></div><label class="btn">选择文件<input type="file" accept="application/json" id="importFile" hidden onchange="importData(this)"></label></div>
    </div>
    <div class="card">
      <div class="section-title">界面</div>
      <div class="setting-row"><div><div class="k">深色模式</div><div class="d">夜间使用更护眼</div></div>
        <button class="toggle ${SET.theme==='dark'?'on':''}" onclick="toggleTheme()"></button></div>
      <div class="setting-row"><div><div class="k">立即同步一次</div><div class="d">手动拉取 / 推送</div></div><button class="btn" onclick="manualSync()">同步</button></div>
    </div>
    <div class="card">
      <div class="section-title">应用访问密码 ${SET.pass?'<span class="chip on" style="margin-left:4px">已启用</span>':'<span class="small muted" style="margin-left:4px">未启用</span>'}</div>
      <p class="small muted" style="margin:-6px 0 12px">启用后，任何人打开此网址都需先输入密码才能看到界面，防止他人随意进入。仅锁当前设备浏览器。</p>
      ${SET.pass?`
        <div class="setting-row"><div><div class="k">关闭密码</div><div class="d">不再需要密码即可进入</div></div><button class="btn" onclick="removePass()">关闭</button></div>
        <div class="setting-row"><div><div class="k">修改密码</div><div class="d">设置新的访问密码</div></div><button class="btn" onclick="changePass()">修改</button></div>
      `:`
        <div class="field"><input type="password" id="newPass" placeholder="设置访问密码（至少3位）" autocomplete="new-password"></div>
        <button class="btn primary" onclick="setPass()">启用密码保护</button>
      `}
    </div>
    <div class="card">
      <div class="section-title">关于</div>
      <p class="small muted">生活志 LifeLog · 数据存于本地浏览器（IndexedDB）与你自己的私有 GitHub 仓库，无第三方服务器。<br>记录从 2027 年开始也无妨，任意日期均可补记与编辑。</p>
      <div style="margin-top:10px"><button class="btn danger" onclick="clearLocal()">清空本地数据</button></div>
    </div>
  `;
}
async function saveSync(){
  SET.sync.owner=$('#s_owner').value.trim(); SET.sync.repo=$('#s_repo').value.trim();
  SET.sync.branch=$('#s_branch').value.trim()||'main'; SET.sync.path=$('#s_path').value.trim()||'data/lifelog.json';
  SET.sync.token=$('#s_token').value.trim(); saveSet(); toast('已保存配置','ok'); renderSettings();
  await doSync({toast:true});
}
async function testSync(){ await saveSync(); await doSync({toast:true}); }
async function manualSync(){ await doSync({toast:true}); refreshCurrent(); }
function toggleTheme(){ SET.theme=SET.theme==='dark'?'light':'dark'; saveSet(); document.body.className='theme-'+SET.theme; renderSettings(); }
async function exportData(){
  const all=await dbAllMap(); const blob=new Blob([JSON.stringify({version:1,app:'lifelog',exportedAt:new Date().toISOString(),entries:all},null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`lifelog-${todayYMD()}.json`; a.click(); toast('已导出','ok');
}
async function importData(input){
  const f=input.files[0]; if(!f) return; const txt=await f.text();
  let j; try{ j=JSON.parse(txt); }catch(e){ toast('文件格式错误','err'); return; }
  const entries=j.entries||j; let n=0;
  for(const [date,rem] of Object.entries(entries)){ const loc=await dbGet(date); if(!loc||(rem.updatedAt||0)>=(loc.updatedAt||0)){ await dbPut(Object.assign(blankEntry(date),rem,{date})); n++; } }
  toast(`导入完成，更新 ${n} 天`,'ok'); refreshCurrent(); pushNow();
}
async function clearLocal(){
  if(!confirm('确定清空本地所有记录？不影响已同步到 GitHub 的数据。')) return;
  const all=await dbAll(); for(const e of all) await dbDel(e.date); toast('本地已清空','ok'); refreshCurrent();
}
/* 访问密码管理 */
async function setPass(){
 const v=$('#newPass').value.trim();
 if(v.length<3){ toast('密码至少3位','err'); return; }
 SET.pass=await sha256(v); saveSet(); toast('已启用密码保护，下次打开需输入密码','ok'); renderSettings();
}
async function removePass(){
 if(!confirm('确定关闭访问密码？关闭后任何人打开网址即可进入。')) return;
 SET.pass=''; saveSet(); toast('已关闭密码保护','ok'); renderSettings();
}
async function changePass(){
 const v=prompt('请输入新的访问密码（至少3位）');
 if(v===null) return;
 if(v.trim().length<3){ toast('密码至少3位','err'); return; }
 SET.pass=await sha256(v.trim()); saveSet(); toast('密码已修改','ok'); renderSettings();
}

/* ---------- Toast ---------- */
function toast(msg, type){ const t=document.createElement('div'); t.className='toast '+(type||''); t.textContent=msg;
  $('#toasts').appendChild(t); setTimeout(()=>{ t.style.opacity='0'; t.style.transition='.3s'; setTimeout(()=>t.remove(),300); },2400); }

/* ---------- 绑定 & 初始化 ---------- */
function bind(){
  $$('.tab').forEach(t=>t.addEventListener('click',()=>setView(t.dataset.view)));
  $('#syncBtn').addEventListener('click', manualSync);
  $('#modalSave').addEventListener('click', saveEditor);
  $('#modalDelete').addEventListener('click', deleteEditor);
  $('#modalPrev').addEventListener('click', ()=>{ const nd=addDays(EDIT_DATE,-1); closeEditor(); openEditor(nd); });
  $$('#modal [data-close]').forEach(el=>el.addEventListener('click', closeEditor));
  document.addEventListener('keydown', e=>{ if(e.key==='Escape'&&!$('#modal').hidden) closeEditor(); });
}
async function init(){
  loadSet(); document.body.className='theme-'+SET.theme;
  await openDB(); bind();
  if(SET.pass && !sessionStorage.getItem('lf_unlocked')){ showLock(); return; }  // 设了密码且本会话尚未解锁 → 锁屏
  _unlocked=true;
  startApp();
}
async function startApp(){
  _unlocked=true;
  const d=new Date();
  $('#todayLabel').textContent=`${d.getFullYear()}年 · ${cnNum(d.getMonth()+1)}月`;
  setView('today'); setSyncDot('off');
  if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
  if(syncConfigured()){ doSync({toast:false}).then(()=>{ if(STATE.view==='today') renderToday(); }); }
}
let _unlocked=false;
/* 访问密码锁 */
async function showLock(){
  const appbar=$('#main')?.parentElement; // 就盖在 body 上
  let el=$('#lockScr');
  if(!el){ el=document.createElement('div'); el.id='lockScr'; el.className='lock-scr';
    el.innerHTML=`<div class="lock-card"><div class="lock-mark">志</div><div class="lock-title">生活志</div>
      <p class="lock-sub">请输入访问密码</p>
      <input type="password" id="lockInput" placeholder="访问密码" autocomplete="off">
      <div class="lock-err" id="lockErr"></div>
      <button class="btn primary lock-go" id="lockBtn">进入</button></div>`;
    document.body.appendChild(el);
    const go=async()=>{ const v=$('#lockInput').value.trim(); if(!v) return;
      const h=await sha256(v);
      if(h===SET.pass){ sessionStorage.setItem('lf_unlocked','1'); el.remove(); _unlocked=true; await startApp(); }
      else { $('#lockErr').textContent='密码不正确'; $('#lockInput').select(); }
    };
    $('#lockBtn').addEventListener('click',go);
    $('#lockInput').addEventListener('keydown',e=>{ if(e.key==='Enter') go(); });
  }
  el.style.display='flex'; setTimeout(()=>$('#lockInput')?.focus(),100);
}
window.addEventListener('DOMContentLoaded', init);
