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
/* ISO 周号：周一为一周起点，跨年周归入其周四所在年份（ISO 8601） */
function isoWeek(d){
  const t=new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-day);
  const y=t.getUTCFullYear();
  const jan1=new Date(Date.UTC(y,0,1));
  return { year:y, week:Math.ceil((((t-jan1)/86400000)+1)/7) };
}
const MOOD = [['😔','1','失落'],['😕','2','低落'],['😐','3','平静'],['🙂','4','不错'],['😄','5','愉悦']];
const EX_TYPES = ['跑步','快走','骑行','游泳','力量','羽毛球','篮球','足球','瑜伽','徒步','健身操','其他'];
const MOOD_COLOR = {1:'#9a8d78',2:'#c2a07a',3:'#d2c5a8',4:'#e0a93b',5:'#c2553b'};
// 公历节日
const HOLIDAYS = {
  '01-01':'元旦','02-14':'情人节','03-08':'妇女节','03-12':'植树节','04-01':'愚人节','05-01':'劳动节','05-04':'青年节',
  '06-01':'儿童节','07-01':'建党节','08-01':'建军节','09-10':'教师节','09-03':'抗战胜利日','10-01':'国庆节','12-24':'长津湖',
  '12-30':'跨年前夕','12-31':'跨年'
};
function holidayFor(month, day){ return HOLIDAYS[`${pad2(month)}-${pad2(day)}`] || null; }

/* ---------- 黄历：农历·干支·宜忌·箴言 ---------- */
// 农历查找表 2000-2099 (index = year - 2000)，编码：bits0-3=闰月号, bits4-15=月大小, bit16=闰月大小
const LUNAR_INFO=[0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0,0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06b20,0x1a6c4,0x0aae0,0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4,0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0,0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160,0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a2d0,0x0d150,0x0f252];
const LUNAR_BASE=new Date(2000,1,5); // 农历2000年正月初一
const LU_MONTHS=['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
const LU_DAYS=['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
const STEMS=['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const ANIMALS=['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'];

function lYearDays(y){let i=LUNAR_INFO[y-2000];let s=348;for(let b=0x8000;b>0x8;b>>=1)s+=(i&b)?1:0;return s+leapDays(y);}
function leapMonth(y){return LUNAR_INFO[y-2000]&0xf;}
function leapDays(y){return leapMonth(y)?((LUNAR_INFO[y-2000]&0x10000)?30:29):0;}
function lMonthDays(y,m){return(LUNAR_INFO[y-2000]&(0x10000>>m))?30:29;}

function solar2lunar(y,m,d){
  const tgt=new Date(y,m-1,d); let off=Math.round((tgt-LUNAR_BASE)/86400000);
  if(off<0) return null;
  let ly,temp; for(ly=2000;ly<2100&&off>0;ly++){temp=lYearDays(ly);off-=temp;}
  if(off<0){off+=temp;ly--;}
  const lp=leapMonth(ly); let isLeap=false,lm;
  for(lm=1;lm<13&&off>=0;lm++){
    if(lp>0&&lm===lp+1&&!isLeap){lm--;isLeap=true;temp=leapDays(ly);}
    else{temp=lMonthDays(ly,lm);}
    if(isLeap&&lm===lp+1)isLeap=false;
    off-=temp;
  }
  if(off===0&&lp>0&&lm===lp+1){if(isLeap)isLeap=false;else{isLeap=true;lm--;}}
  if(off<0){off+=temp;lm--;}
  return{year:ly,month:lm,day:off+1,isLeap};
}
function lunarStr(l){ if(!l) return '—'; return (l.isLeap?'闰':'')+LU_MONTHS[l.month-1]+LU_DAYS[l.day-1]; }
function lunar2solar(ly,lm,ld,isLeap){
  let off=0;
  for(let y=2000;y<ly;y++) off+=lYearDays(y);
  for(let i=1;i<lm;i++){ off+=lMonthDays(ly,i); if(leapMonth(ly)===i) off+=leapDays(ly); }
  if(isLeap) off+=lMonthDays(ly,lm)+leapDays(ly);
  off+=ld-1;
  const tgt=new Date(LUNAR_BASE); tgt.setDate(tgt.getDate()+off);
  return {y:tgt.getFullYear(), m:tgt.getMonth()+1, d:tgt.getDate()};
}

function jdn(y,m,d){const a=Math.floor((14-m)/12);const yy=y+4800-a;const mm=m+12*a-3;return d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045;}
function ganzhiDay(y,m,d){const idx=(jdn(y,m,d)+49)%60;return STEMS[idx%10]+BRANCHES[idx%12];}
function ganzhiYear(y){return STEMS[(y-4)%10]+BRANCHES[(y-4)%12];}
function animalYear(y){return ANIMALS[(y-4)%12];}

const YI_LIST=['祭祀','祈福','出行','嫁娶','动土','安床','开市','交易','纳财','栽种','入学','求医','移徙','扫舍','修造','会友','纳畜','冠笄','立约','求职'];
const JI_LIST=['开市','动土','嫁娶','出行','安葬','破土','栽种','求医','移徙','诉讼','针灸','伐木','远行','投资'];
const YJ_DESC={
  '祭祀':'祭拜祖先或神明，以表敬意与感恩。',
  '祈福':'向神明祈求平安、健康、福运。',
  '出行':'出门旅行、出差、远行。',
  '嫁娶':'举办婚礼，男女成婚。',
  '动土':'开工建造、装修、挖掘土地。',
  '安床':'安置或移动床位，择吉日以求安眠顺利。',
  '开市':'商铺开业、开张做生意。',
  '交易':'买卖货物、签订交易合同。',
  '纳财':'购置产业、进货收账、接受馈赠。',
  '栽种':'种植作物、花木。',
  '入学':'入学读书、拜师求学。',
  '求医':'看病就医、服药治疗。',
  '移徙':'搬家、迁居。',
  '扫舍':'打扫房屋、清理住宅。',
  '修造':'修建房屋、修缮建筑。',
  '会友':'会见亲友、聚会社交。',
  '纳畜':'购买或收养牲畜、宠物。',
  '冠笄':'成年礼，男子加冠、女子及笄。',
  '立约':'签订契约、合同、协议。',
  '求职':'寻找工作、应聘面试。',
  '安葬':'处理丧葬事宜，下葬逝者。',
  '破土':'墓地动土，与"动土"（建房）不同。',
  '诉讼':'打官司、法律纠纷诉讼。',
  '针灸':'扎针灸治疗。',
  '伐木':'砍伐树木。',
  '远行':'长途旅行、出远门。',
  '投资':'投人资金理财、合伙做生意。'
};
function yiJi(y,m,d){const g=(jdn(y,m,d)+49)%60;const yi=[],ji=[];for(let i=0;i<3;i++){const v=YI_LIST[(g*7+i*13)%YI_LIST.length];if(!yi.includes(v))yi.push(v);}for(let i=0;i<2;i++){const v=JI_LIST[(g*11+i*17)%JI_LIST.length];if(!ji.includes(v))ji.push(v);}return{yi,ji};}

const QUOTES=['日日行，不怕千万里；常常做，不怕千万事。','不积跬步，无以至千里；不积小流，无以成江海。','今日事，今日毕。','千里之行，始于足下。','业精于勤，荒于嬉；行成于思，毁于随。','一寸光阴一寸金，寸金难买寸光阴。','路漫漫其修远兮，吾将上下而求索。','天行健，君子以自强不息。','地势坤，君子以厚德载物。','宝剑锋从磨砺出，梅花香自苦寒来。','少壮不努力，老大徒伤悲。','纸上得来终觉浅，绝知此事要躬行。','盛年不重来，一日难再晨。','莫等闲，白了少年头，空悲切。','勤能补拙，俭以养廉。','海纳百川，有容乃大。','静以修身，俭以养德。','锲而不舍，金石可镂。','工欲善其事，必先利其器。','三人行，必有我师焉。','学而不思则罔，思而不学则殆。','知之者不如好之者，好之者不如乐之者。','发奋识遍天下字，立志读尽人间书。','笨鸟先飞早入林。','世上无难事，只怕有心人。','有志者事竟成。','读书破万卷，下笔如有神。','黑发不知勤学早，白首方悔读书迟。','衣带渐宽终不悔，为伊消得人憔悴。','欲穷千里目，更上一层楼。'];
function dailyQuote(y,m,d){return QUOTES[(jdn(y,m,d))%QUOTES.length];}

/* ---------- 二十四节气（天文算法预计算，2024-2040） ---------- */
const TERM_NAMES=['立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至','小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒'];
const TERM_INFO={2024:'02-04,02-19,03-05,03-20,04-04,04-20,05-05,05-21,06-05,06-21,07-07,07-22,08-07,08-23,09-07,09-23,10-08,10-23,11-07,11-22,12-07,12-21,01-06,01-21',2025:'02-04,02-18,03-05,03-20,04-05,04-20,05-05,05-21,06-05,06-21,07-07,07-23,08-07,08-23,09-07,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2026:'02-04,02-19,03-06,03-21,04-05,04-20,05-05,05-21,06-06,06-21,07-07,07-23,08-07,08-23,09-08,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2027:'02-04,02-19,03-06,03-21,04-05,04-20,05-06,05-21,06-06,06-22,07-07,07-23,08-08,08-23,09-08,09-23,10-09,10-24,11-08,11-23,12-07,12-22,01-06,01-20',2028:'02-04,02-19,03-05,03-20,04-04,04-20,05-05,05-21,06-05,06-21,07-07,07-22,08-07,08-23,09-07,09-22,10-08,10-23,11-07,11-22,12-07,12-21,01-06,01-21',2029:'02-04,02-18,03-05,03-20,04-04,04-20,05-05,05-21,06-05,06-21,07-07,07-23,08-07,08-23,09-07,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2030:'02-04,02-19,03-06,03-21,04-05,04-20,05-05,05-21,06-06,06-21,07-07,07-23,08-07,08-23,09-08,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2031:'02-04,02-19,03-06,03-21,04-05,04-20,05-06,05-21,06-06,06-22,07-07,07-23,08-08,08-23,09-08,09-23,10-08,10-24,11-08,11-23,12-07,12-22,01-06,01-20',2032:'02-04,02-19,03-05,03-20,04-04,04-20,05-05,05-20,06-05,06-21,07-07,07-22,08-07,08-23,09-07,09-22,10-08,10-23,11-07,11-22,12-07,12-21,01-06,01-21',2033:'02-04,02-18,03-05,03-20,04-04,04-20,05-05,05-21,06-05,06-21,07-07,07-22,08-07,08-23,09-07,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2034:'02-04,02-19,03-06,03-21,04-05,04-20,05-05,05-21,06-06,06-21,07-07,07-23,08-07,08-23,09-08,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2035:'02-04,02-19,03-06,03-21,04-05,04-20,05-06,05-21,06-06,06-22,07-07,07-23,08-08,08-23,09-08,09-23,10-08,10-24,11-08,11-22,12-07,12-22,01-06,01-20',2036:'02-04,02-19,03-05,03-20,04-04,04-19,05-05,05-20,06-05,06-21,07-06,07-22,08-07,08-23,09-07,09-22,10-08,10-23,11-07,11-22,12-07,12-21,01-06,01-21',2037:'02-04,02-18,03-05,03-20,04-04,04-20,05-05,05-21,06-05,06-21,07-07,07-22,08-07,08-23,09-07,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2038:'02-04,02-19,03-05,03-21,04-05,04-20,05-05,05-21,06-06,06-21,07-07,07-23,08-07,08-23,09-08,09-23,10-08,10-23,11-07,11-22,12-07,12-22,01-05,01-20',2039:'02-04,02-19,03-06,03-21,04-05,04-20,05-06,05-21,06-06,06-21,07-07,07-23,08-08,08-23,09-08,09-23,10-08,10-24,11-08,11-22,12-07,12-22,01-06,01-20',2040:'02-04,02-19,03-05,03-20,04-04,04-19,05-05,05-20,06-05,06-21,07-06,07-22,08-07,08-22,09-07,09-22,10-08,10-23,11-07,11-22,12-07,12-21,01-06,01-21'};
function _termDates(y){ const s=TERM_INFO[y]; if(!s) return null; return s.split(',').map((v,i)=>({md:v,name:TERM_NAMES[i]})); }
function termForDate(y,m,d){ const ts=_termDates(y); if(!ts) return null; const md=`${pad2(m)}-${pad2(d)}`; return ts.find(t=>t.md===md)?.name||null; }
function termsInMonth(y,m){ const ts=_termDates(y); if(!ts) return {}; const r={}; for(const t of ts){ const [tm,td]=t.md.split('-'); if(+tm===m) r[+td]=t.name; } return r; }
function nextTerm(y,m,d){
  const tgt=parseYMD(`${y}-${pad2(m)}-${pad2(d)}`);
  for(const yr of [y,y+1]){ const ts=_termDates(yr); if(!ts) continue;
    for(const t of ts){ const [tm,td]=t.md.split('-'); const dt=new Date(yr,+tm-1,+td); if(dt>tgt) return {name:t.name,days:Math.round((dt-tgt)/86400000)}; } }
  return null;
}

function almanacHtml(dateStr){
  const d=parseYMD(dateStr); const y=d.getFullYear(),m=d.getMonth()+1,dd=d.getDate();
  const l=solar2lunar(y,m,dd);
  if(!l) return '<div class="card almanac"><div class="section-title">📜 黄历</div><div class="small muted">农历2000年以前的日期暂不支持</div></div>';
  const gz=ganzhiYear(l.year), an=animalYear(l.year), gd=ganzhiDay(y,m,dd);
  const r=yiJi(y,m,dd); const q=dailyQuote(y,m,dd);
  const term=termForDate(y,m,dd); const nt=term?null:nextTerm(y,m,dd);
  const termLine=term?`今日节气 · <b>${term}</b>`:nt?`下一节气 · <b>${nt.name}</b>（${nt.days===0?'今天':nt.days+'天后'}）`:'';
  return `<div class="card almanac">
    <div class="alm-head"><span class="alm-lunar">${lunarStr(l)}</span><span class="alm-gz">${gz}年 · 属${an} · ${gd}日</span></div>
    ${termLine?`<div class="alm-term">🌿 ${termLine}</div>`:''}
    <div class="alm-yj"><div class="alm-yi"><span class="yj-l">宜</span>${r.yi.map(s=>`<span class="yj-tag yi" onclick="yjTip(this,'${s}')">${s}</span>`).join('')}</div><div class="alm-ji"><span class="yj-l">忌</span>${r.ji.map(s=>`<span class="yj-tag ji" onclick="yjTip(this,'${s}')">${s}</span>`).join('')}</div></div>
    <div class="alm-quote">『${q}』</div>
  </div>`;
}
function yjTip(el,name){
  const desc=YJ_DESC[name]||'暂无解释';
  document.querySelectorAll('.yj-pop').forEach(p=>p.remove());
  const pop=document.createElement('div');
  pop.className='yj-pop';
  pop.innerHTML=`<div class="yj-pop-name">${name}</div><div class="yj-pop-desc">${desc}</div>`;
  document.body.appendChild(pop);
  const rect=el.getBoundingClientRect();
  pop.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-pop.offsetWidth-8))+'px';
  pop.style.top=(rect.bottom+6)+'px';
  setTimeout(()=>{pop.classList.add('show');},10);
  const close=(e)=>{ if(!pop.contains(e.target)){pop.remove();document.removeEventListener('click',close);} };
  setTimeout(()=>document.addEventListener('click',close),100);
}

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
let SET={ sync:{owner:'yaoyz16',repo:'lifelog-data',branch:'main',path:'data/lifelog.json',token:''}, theme:'light', pass:'', anniv:[], habits:[], habitLog:{} };
function loadSet(){ try{ const s=JSON.parse(localStorage.getItem(LS_KEY)||'{}');
  if(s.sync){ /* 令牌不从这里加载明文，只加载非敏感字段 + 密文 */
    SET.sync.owner=s.sync.owner||''; SET.sync.repo=s.sync.repo||'';
    SET.sync.branch=s.sync.branch||'main'; SET.sync.path=s.sync.path||'data/lifelog.json';
    SET.sync._tokenEnc=s.sync._tokenEnc||s.sync.tokenEnc||'';
    /* 兼容迁移：旧版明文 token → 解锁后自动加密存储 */
    if(s.sync.token && !SET.sync._tokenEnc){ SET.sync._migrateToken=s.sync.token; }
    SET.sync.token=''; /* 明文令牌只在解锁后从密文解出，放内存 */
  }
  if(s.theme)SET.theme=s.theme; if(s.pass)SET.pass=s.pass; if(s.anniv)SET.anniv=s.anniv; if(s.habits)SET.habits=s.habits; if(s.habitLog)SET.habitLog=s.habitLog; }catch(e){} }
function saveSet(){
  /* 令牌明文不写入 localStorage；只写密文（_tokenEnc） */
  const syncSafe={owner:SET.sync.owner, repo:SET.sync.repo, branch:SET.sync.branch, path:SET.sync.path, _tokenEnc:SET.sync._tokenEnc||''};
  localStorage.setItem(LS_KEY, JSON.stringify({sync:syncSafe, theme:SET.theme, pass:SET.pass, anniv:SET.anniv||[], habits:SET.habits||[], habitLog:SET.habitLog||{}}));
}
/* 简易 SHA-256（密码哈希，不存明文） */
async function sha256(s){ const buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join(''); }
/* 令牌加密存储：AES-GCM + PBKDF2，密钥从用户密码派生。
   localStorage 只存密文，XSS 拿到也无法直接使用。
   解密需要用户输入正确密码解锁后才进行。 */
const _SALT='lifelog-v1-salt';
async function deriveKey(password){
  const km=await crypto.subtle.importKey('raw', new TextEncoder().encode(password), {name:'PBKDF2'}, false, ['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2', salt:new TextEncoder().encode(_SALT), iterations:100000, hash:'SHA-256'}, km, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
}
async function encryptToken(token, password){
  if(!token||!password) return '';
  const key=await deriveKey(password);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const enc=await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, new TextEncoder().encode(token));
  const combined=new Uint8Array(iv.length+enc.byteLength);
  combined.set(iv); combined.set(new Uint8Array(enc), iv.length);
  return btoa(String.fromCharCode(...combined));
}
async function decryptToken(encStr, password){
  if(!encStr||!password) return '';
  try{
    const combined=Uint8Array.from(atob(encStr), c=>c.charCodeAt(0));
    const iv=combined.slice(0,12), data=combined.slice(12);
    const key=await deriveKey(password);
    const dec=await crypto.subtle.decrypt({name:'AES-GCM', iv}, key, data);
    return new TextDecoder().decode(dec);
  }catch(e){ return ''; }
}
let _passAttempts=0; // 密码错误计数

/* ---------- 跨视图状态 ---------- */
const STATE={ view:'today', date:todayYMD(), histYear:new Date().getFullYear(), histMonth:new Date().getMonth(),
  stat:{ period:'week', off:0 }, histSearch:'' };
let lastSha=null;

/* ===========================================================
   同步：GitHub 私有仓库
   =========================================================== */
const GH='https://api.github.com';
const GLOBAL_PASS='3ae3c8413a97645169af1c3b1e779484bae24150f5d1af7d8da3b940691c42c3'; // SHA-256 of app access password
function syncConfigured(){ const s=SET.sync; return s.owner && s.repo && s.token; }
function ghHeaders(){ return { Authorization:'token '+SET.sync.token, Accept:'application/vnd.github+json' }; }

async function remoteGet(){
  const {owner,repo,branch,path}=SET.sync;
  const url=`${GH}/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}?ref=${encodeURIComponent(branch)}&_t=${Date.now()}`;
  const r=await fetch(url,{headers:ghHeaders(),cache:'no-store'});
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

let syncBusy=false, pendingPush=false;
async function mergeAll(local, remote){
  const merged={}, st={pulled:false,needPush:false};
  for(const date of new Set([...Object.keys(local),...Object.keys(remote)])){
    const loc=local[date], rem=remote[date];
    if(loc&&rem){ const m=mergeEntries(loc,rem); merged[date]=m; if(m._changed){st.pulled=true;st.needPush=true;await dbPut(m);} }
    else if(rem){ merged[date]=rem; st.pulled=true; await dbPut(rem); }
    else { merged[date]=loc; st.needPush=true; }
  }
  return {merged,...st};
}
async function doSync(opts={}){
  if(!syncConfigured()){ setSyncDot('off'); return; }
  if(syncBusy){ if(opts.forcePush) pendingPush=true; return; }
  syncBusy=true; setSyncDot('syncing'); $('#syncBtn').title='同步中…';
  try{
    const local=await dbAllMap();
    const {data,sha}=await remoteGet();
    lastSha=sha;
    const {merged,pulled,needPush}=await mergeAll(local, (data&&data.entries)||{});
    // 同步设置（纪念日/习惯/打卡记录）——合并远端到本地
    let sc=false;
    if(data){
      const rn=new Set((SET.anniv||[]).map(a=>a.name+a.date));
      (data.anniv||[]).forEach(a=>{ if(!rn.has(a.name+a.date)){(SET.anniv=SET.anniv||[]).push(a);sc=true;} });
      (data.habits||[]).forEach(h=>{ if(!(SET.habits||[]).includes(h)){(SET.habits=SET.habits||[]).push(h);sc=true;} });
      Object.keys(data.habitLog||{}).forEach(k=>{ if(!SET.habitLog[k]){(SET.habitLog=SET.habitLog||{})[k]=data.habitLog[k];sc=true;} });
      if(sc) saveSet();
    }
    if((opts.forcePush || needPush || pendingPush || sc) && (Object.keys(merged).length || sc)){
      pendingPush=false;
      const payload={version:1,app:'lifelog',exportedAt:new Date().toISOString(),entries:merged,anniv:SET.anniv||[],habits:SET.habits||[],habitLog:SET.habitLog||{}};
      let ok=await remotePut(JSON.stringify(payload), lastSha);
      if(ok===false){
        const r2=await remoteGet(); lastSha=r2.sha;
        const {merged:m2}=await mergeAll(await dbAllMap(), (r2.data&&r2.data.entries)||{});
        await remotePut(JSON.stringify({version:1,app:'lifelog',exportedAt:new Date().toISOString(),entries:m2,anniv:SET.anniv||[],habits:SET.habits||[],habitLog:SET.habitLog||{}}), lastSha);
      }
    }
    setSyncDot('ok'); $('#syncBtn').title='已同步 '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    if(opts.toast!==false){
      if(pulled) toast('已拉取其他设备的更新','ok');
      else toast('已同步（本地最新）','ok');
    }
  }catch(e){ console.warn(e); setSyncDot('err'); $('#syncBtn').title='同步失败：'+e.message;
    if(opts.toast!==false) toast('同步失败：'+e.message,'err');
  } finally {
    syncBusy=false;
    if(pendingPush) setTimeout(()=>doSync({forcePush:true,toast:false}),500);
  }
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
function yearPct(){ const n=new Date(); const y=n.getFullYear(); const start=new Date(y,0,1); const end=new Date(y+1,0,1); return Math.min(100,Math.round((n-start)/(end-start)*100)); }
function headerDate(dateStr){
  const d=parseYMD(dateStr);
  const w='日一二三四五六'[d.getDay()];
  const isToday = dateStr===todayYMD();
  return { num:d.getDate(), y:`${d.getFullYear()}`, ym:`${d.getMonth()+1}月`, w:`星期${w}` , isToday };
}
async function renderToday(){
  const root=$('#view-today'); const date=STATE.date;
  const e=await dbGet(date) || blankEntry(date);
  const all=await dbAllMap();
  const h=headerDate(date);
  root.innerHTML=`
    <div class="year-prog">
      <div class="yp-bar"><div class="yp-fill" style="width:${yearPct()}%"></div></div>
      <span class="yp-text">${new Date().getFullYear()}年已过 ${yearPct()}%</span>
    </div>
    <div class="hero">
      <div class="hero-num">${h.isToday?'今':h.num}</div>
      <div class="hero-meta">
        <div class="y">${h.y}</div>
        <div><span class="ym">${h.ym}</span> ${h.w} ${h.isToday?'· 今天':''}</div>
      </div>
    </div>
    <div class="date-nav">
      <button onclick="navDay(-1)" aria-label="前一天">‹</button>
      <div class="cur">${date}　${h.w}${h.isToday?' · 今天':''}</div>
      ${h.isToday?'':`<button onclick="goToday()" class="today-btn" title="回到今天">今</button>`}
      <button onclick="navDay(1)" aria-label="后一天" ${date>=todayYMD()?'disabled':''}>›</button>
    </div>
    ${almanacHtml(date)}
    ${annivCard()}
    ${habitCard(date)}
    <button class="quick-add" onclick="openEditor('${date}','smart')">✨ 速记 — 说一段话，自动填写各项</button>
    ${compBar(e)}
    <div class="tracks">
      ${moodTile(e)} ${workTile(e)} ${exTile(e)} ${lifeTile(e)}
    </div>
    ${drinkCard(e, all)}
    ${await onThisDay(all,date)}
    ${await todayFooter(all)}
  `;
}
/* ----- 喝酒模块：多酒类 · 自然单位 · 纯酒精克数汇总 ----- */
const LIANG_JIN=10;                  // 1 斤 = 10 两
const CN_NUM={'一':1,'两':2,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'半':0.5};
/* 各酒类换算：1个自然单位 → 白酒当量(两) + 纯酒精克数 */
/* 白酒当量：1两=50ml@52%≈21g酒精为基准；酒精克数=体积×ABV×0.789 */
const DRINK_FACTORS={
  '白酒':{'两':1,   '斤':10},
  '啤酒':{'瓶':1.0, '听':0.6, '罐':1.0, '升':2.0},
  '红酒':{'杯':0.75,'瓶':3.7},
  '洋酒':{'杯':0.7, 'shot':0.5},
  '黄酒':{'碗':1.2, '杯':0.6, '瓶':2.9},
  '果酒':{'杯':0.5}
};
/* 纯酒精克数（每自然单位）：用于健康统计 */
const DRINK_GRAMS={
  '白酒':{'两':21,   '斤':210},
  '啤酒':{'瓶':20,   '听':13,  '罐':20,  '升':39},
  '红酒':{'杯':15,   '瓶':77},
  '洋酒':{'杯':14,   'shot':9},
  '黄酒':{'碗':24,   '杯':12,  '瓶':59},
  '果酒':{'杯':9}
};
/* 编辑器快捷选项 */
const DRINK_PRESETS=[
  {type:'白酒', emoji:'🍶', opts:[[1,'1两','两'],[2,'2两','两'],[5,'半斤','两'],[8,'8两','两'],[10,'1斤','斤'],[15,'1斤半','斤']]},
  {type:'啤酒', emoji:'🍺', opts:[[1,'1瓶','瓶'],[2,'2瓶','瓶'],[3,'3瓶','瓶'],[4,'4瓶','瓶'],[1,'1听','听'],[2,'2听','听']]},
  {type:'红酒', emoji:'🍷', opts:[[1,'1杯','杯'],[2,'2杯','杯'],[3,'3杯','杯'],[1,'1瓶','瓶']]},
  {type:'洋酒', emoji:'🥃', opts:[[1,'1杯','杯'],[2,'2杯','杯'],[3,'3杯','杯'],[2,'2shot','shot']]},
  {type:'黄酒', emoji:'🍶', opts:[[1,'1碗','碗'],[2,'2碗','碗'],[1,'1杯','杯']]},
];
const DRINK_STEP=[1,2,5];  // 卡片快捷加（白酒两）

function drinkVal(e){ return getDrinks(e).reduce((s,d)=>s+(+(d.liang ?? 0)||0),0); }
// 获取当天所有酒类记录（数组），兼容旧版单 drink 对象
function getDrinks(e){
  if(!e) return [];
  if(e.drinks && Array.isArray(e.drinks)) return e.drinks.filter(d=>d && (d.liang>0 || (d.amount>0 && d.type)));
  if(e.drink && (e.drink.liang>0 || e.drink.type)) return [e.drink];
  return [];
}
// 计算白酒当量
function drinkLiang(type, amount, unit){
  if(!type || !amount) return 0;
  const f=DRINK_FACTORS[type]||{};
  const factor=f[unit]||f[Object.keys(f)[0]]||1;
  return Math.round(amount*factor*10)/10;
}
// 计算纯酒精克数
function drinkGramsVal(type, amount, unit){
  if(!type || !amount) return 0;
  const g=DRINK_GRAMS[type]||{};
  const per=g[unit]||g[Object.keys(g)[0]]||0;
  return Math.round(amount*per);
}
// 从 entry 取酒精克数（支持多种酒）
function drinkGrams(e){
  return getDrinks(e).reduce((s,d)=>{
    if(d.type && d.amount!=null && d.unit) return s+drinkGramsVal(d.type, d.amount, d.unit);
    return s+Math.round((+(d.liang ?? d.n ?? 0)||0)*21);
  },0);
}
// 自然单位显示（支持多种酒）
function drinkText(e){
  const ds=getDrinks(e);
  if(!ds.length) return '没喝';
  return ds.map(d=>{
    const liang=+(d.liang ?? d.n ?? 0)||0;
    if(d.amount && d.unit && d.type) return d.amount+d.unit+d.type;
    if(d.type && d.type!=='白酒' && d.type!=='没喝') return liang+'两·'+d.type;
    return liang+' 两'+(liang>=10?'（'+r1(liang/LIANG_JIN)+'斤）':'');
  }).join(' + ');
}
function r1(v){ return Math.round(v*10)/10; }
function drinkSumIn(all, from, to){
  let grams=0;
  for(const e of Object.values(all)){ if(e.date>=from && e.date<=to) grams+=drinkGrams(e); }
  return grams;
}
// 按酒类分项汇总（返回 {总克数, 分项:[{type, amt, unit, grams}] }）
function drinkBreakdown(all, from, to){
  const map={}; let totalG=0;
  for(const e of Object.values(all)){
    if(e.date<from || e.date>to) continue;
    for(const d of getDrinks(e)){
      const g=(d.type && d.amount!=null && d.unit) ? drinkGramsVal(d.type, d.amount, d.unit) : Math.round((+(d.liang ?? d.n ?? 0)||0)*21);
      if(g<=0) continue;
      totalG+=g;
      const type=d.type||'白酒';
      if(!map[type]) map[type]={type, grams:0, count:0, unit:'', amt:0};
      map[type].grams+=g;
      if(d.amount!=null && d.unit){
        if(map[type].unit===d.unit) map[type].amt+=d.amount;
        else if(!map[type].unit){ map[type].unit=d.unit; map[type].amt=d.amount; }
      } else {
        const liang=+(d.liang ?? d.n ?? 0)||0;
        if(liang>0){ map[type].unit='两'; map[type].amt+=liang; }
      }
      map[type].count++;
    }
  }
  const items=Object.values(map).sort((a,b)=>b.grams-a.grams);
  return {totalG, items};
}
// 把分项汇总格式化为文字
function fmtBreakdown(bd){
  if(!bd.items.length) return '无记录';
  return bd.items.map(it=>{
    if(it.unit && it.amt){
      const amtStr = it.amt>=10 && it.unit==='两' ? r1(it.amt/LIANG_JIN)+'斤' : r1(it.amt)+it.unit;
      return `${it.type} ${amtStr}`;
    }
    return `${it.type} ${it.count}次`;
  }).join(' · ');
}
function lastDrinkDate(all){
  const ds=Object.values(all).filter(e=>drinkVal(e)>0).map(e=>e.date).sort();
  return ds.length?ds[ds.length-1]:null;
}
function drinkBuddy(arr){
  const map={};
  arr.forEach(e=>{
    const g=drinkGrams(e); if(g<=0) return;
    const whoStr=(e.drinkWho)||((e.drink&&e.drink.who)||'');
    if(!whoStr) return;
    whoStr.trim().split(/[\s,，、]+/).forEach(n=>{ if(n){ map[n]=map[n]||{days:0,grams:0}; map[n].days++; map[n].grams+=g; } });
  });
  const rows=Object.entries(map).sort((a,b)=>b[1].grams-a[1].grams);
  if(!rows.length) return '';
  const maxG=rows[0][1].grams;
  return `<div class="card"><div class="section-title">🍻 酒友汇总</div>
    <div class="drink-list">${rows.map(([n,d])=>`<div class="drink-edit-row"><span class="dl-date">${esc(n)}</span><span class="dl-bar"><i style="width:${Math.max(8,Math.round(d.grams/maxG*100))}%"></i></span><span class="dl-val">${d.grams}g · ${d.days} 次</span></div>`).join('')}</div>
    <div class="small muted" style="margin-top:8px">按酒精摄入量排序，${rows.length} 位酒友</div></div>`;
}
function liangNote(v){ return v>=LIANG_JIN ? `（${r1(v/LIANG_JIN)} 斤）` : ''; }
function drinkStreak(all){
  let n=0; let d=new Date();
  while(true){
    const ds=ymd(d); const e=all[ds];
    if(ds>todayYMD()){ d=addDaysD(d,-1); continue; }
    if(e && drinkVal(e)>0) break;
    if(e && hasContent(e)) n++;
    else if(ds!==todayYMD()) break;
    d=addDaysD(d,-1);
    if(n>365) break;
  }
  return n;
}
function drinkMonthTrend(all, date){
  const d=parseYMD(date);
  const thisM=drinkSumIn(all, ymd(new Date(d.getFullYear(),d.getMonth(),1)), ymd(new Date(d.getFullYear(),d.getMonth()+1,0)));
  const prevM=drinkSumIn(all, ymd(new Date(d.getFullYear(),d.getMonth()-1,1)), ymd(new Date(d.getFullYear(),d.getMonth(),0)));
  return { thisM, prevM, diff:thisM-prevM };
}
function drinkCard(e, all){
  const date=STATE.date, d=parseYMD(date), today=todayYMD();
  const dow=d.getDay()===0?6:d.getDay()-1;
  const ws=addDaysD(d,-dow), we=addDaysD(ws,6);
  const ms=new Date(d.getFullYear(), d.getMonth(), 1), me=new Date(d.getFullYear(), d.getMonth()+1, 0);
  const curGrams=drinkGrams(e);
  const wkBd=drinkBreakdown(all, ymd(ws), ymd(we));
  const moBd=drinkBreakdown(all, ymd(ms), ymd(me));
  const wkG=wkBd.totalG, moG=moBd.totalG;
  const ld=lastDrinkDate(all);
  let lastTxt='还没有记录';
  if(ld){
    const diff=Math.round((parseYMD(today)-parseYMD(ld))/86400000);
    lastTxt = diff===0 ? '今天' : diff===1 ? '昨天' : `${diff} 天前`;
  }
  const ldTxt = ld ? `${ld.slice(5).replace('-','/')} · ${drinkText(all[ld])}` : '';
  const sov=drinkStreak(all);
  // WHO 参考：男性每日≤25g，每月≤750g（安全饮酒量）
  const DAILY_SAFE=25, MONTH_SAFE=750;
  let warn='', warnCls='';
  if(curGrams===0 && date===today){
    if(sov>=7) { warn=`连续 ${sov} 天没喝，好样的！`; warnCls='drink-ok'; }
    else if(sov>0) { warn=`今天没喝，已连续 ${sov} 天`; warnCls='drink-ok'; }
    else warn='今天还没喝，继续保持';
  } else if(curGrams>0){
    const multi=(curGrams/DAILY_SAFE).toFixed(1);
    if(curGrams>=DAILY_SAFE*4){ warn=`今天 ${drinkText(e)}（${curGrams}g酒精，约安全量${multi}倍）`; warnCls='drink-bad'; }
    else if(curGrams>=DAILY_SAFE*2){ warn=`今天 ${drinkText(e)}（${curGrams}g，超量${multi}倍）`; warnCls='drink-warn'; }
    else if(curGrams>=DAILY_SAFE){ warn=`今天 ${drinkText(e)}（${curGrams}g，略超安全线）`; warnCls='drink-warn'; }
    else warn=`${drinkText(e)}（${curGrams}g酒精，适量）`;
  }
  const moPct=Math.min(100, Math.round(moG/MONTH_SAFE*100));
  const moBarCls=moG>=MONTH_SAFE?'drink-bad':moG>=MONTH_SAFE*0.6?'drink-warn':'drink-ok';
  const sovTxt = sov>0 ? `<div class="drink-stats"><div class="drink-sov"><b>${sov}</b><span>连续未饮天数</span></div></div>` : '';
  // 本周/本月分项文字
  const wkTxt=fmtBreakdown(wkBd);
  const moTxt=fmtBreakdown(moBd);
  return `<div class="card drink-card ${curGrams>=DAILY_SAFE*4?'dc-red':curGrams>=DAILY_SAFE*2?'dc-yellow':curGrams>0?'dc-light':''}">
    <div class="drink-head">
      <div class="section-title" style="margin:0">🍺 喝酒</div>
      <span class="drink-today">${date===today?'今天':date.slice(5).replace('-','/')}：<b>${drinkText(e)}</b>${curGrams>0?`（${curGrams}g酒精）`:''}${(()=>{const ds=getDrinks(e);const notes=ds.map(d=>d.note).filter(n=>n&&n!=='没喝'&&n!==d.type).join('，');return notes?` · ${esc(notes)}`:'';})()}${(()=>{const w=(e.drinkWho)||(e.drink&&e.drink.who)||'';return w?` · 和 ${esc(w)}`:'';})()}</span>
    </div>
    ${warn?`<div class="drink-warn-box ${warnCls}">${warn}</div>`:''}
    ${sovTxt}
    <div class="drink-stats">
      <div><b>${wkG>0?wkG+'g':'—'}</b><span>本周酒精</span></div>
      <div><b>${moG>0?moG+'g':'—'}</b><span>本月酒精</span></div>
      <div><b>${ld?ld.slice(5).replace('-','/'):'—'}</b><span>${ld?'最近 · '+lastTxt:'还没有记录'}</span></div>
    </div>
    <div class="drink-breakdown">
      <div class="db-row"><span class="db-l">本周</span><span class="db-v">${wkTxt}</span></div>
      <div class="db-row"><span class="db-l">本月</span><span class="db-v">${moTxt}</span></div>
    </div>
    <div class="drink-limit">
      <div class="dl-bar ${moBarCls}" style="background:linear-gradient(90deg,var(--clay) ${moPct}%,var(--line) ${moPct}%)"></div>
      <span class="dl-text">${moG}/${MONTH_SAFE}g · ${moPct>=100?'已超WHO安全线':'WHO建议月内≤'+MONTH_SAFE+'g'}</span>
    </div>
    <div class="drink-acts">
      ${DRINK_STEP.map((v,i)=>`<button type="button" onclick="addDrink('${date}',${v})" title="加 ${v} 两${v===5?'（半斤）':''}">${['＋1两','＋2两','＋半斤'][i]}</button>`).join('')}
      <button type="button" class="ghost" onclick="openEditor('${date}','drink')">改数量 / 备注</button>
    </div>
    <div class="drink-acts" style="margin-top:8px">
      <button type="button" class="vbtn" id="drinkVoiceBtn" onclick="drinkVoice('card','${date}')"><span class="mic-i">🎤</span> 语音记</button>
      ${curGrams>0?`<button type="button" class="ghost" onclick="addDrink('${date}',-999)">清零</button>`:''}
    </div>
    <div class="drink-tip" id="drinkTip"></div>
    <div class="drink-last">${ld?`最近一次 ${ldTxt} · `:''}换算基准：1两白酒≈21g酒精 · 1瓶啤酒≈20g</div>
  </div>`;
}
// 快捷加减（白酒两）— 追加到白酒记录或新建
async function addDrink(date, delta){
  const prev=await dbGet(date);
  const e=prev?JSON.parse(JSON.stringify(prev)):blankEntry(date);
  if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};
  const whoVal=(e.drinkWho)||(e.drink&&e.drink.who)||'';
  if(delta<=-999){ e.drinks=[]; e.drinkWho=whoVal; delete e.drink; }
  else {
    const ds=getDrinks(e);
    // 找白酒那条加量，没有就新建
    let bj=ds.find(d=>d.type==='白酒');
    const cur=bj?bj.liang:0;
    const liang=Math.max(0, r1(cur+delta));
    if(bj){ bj.liang=liang; bj.amount=liang; bj.unit='两'; }
    else { ds.push({liang, type:'白酒', amount:liang, unit:'两', note:'白酒'}); }
    e.drinks=ds; e.drinkWho=whoVal; delete e.drink;
  }
  e.updatedAt=Date.now(); e._ts.life=Date.now();
  if(hasContent(e)) await dbPut(e); else await dbDel(date);
  const g=drinkGrams(e);
  toast(g>0?`已记：${drinkText(e)}（${g}g酒精）`:'已清零','ok');
  pushNow(); refreshCurrent();
}
// 选酒快捷记录 — 追加到当天列表
async function quickDrink(date, type, amount, unit){
  const prev=await dbGet(date);
  const e=prev?JSON.parse(JSON.stringify(prev)):blankEntry(date);
  if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};
  const liang=drinkLiang(type, amount, unit);
  const ds=getDrinks(e);
  // 同类同单位合并
  let existing=ds.find(d=>d.type===type && d.unit===unit);
  if(existing){ existing.amount=(existing.amount||0)+amount; existing.liang=drinkLiang(type, existing.amount, unit); }
  else { ds.push({liang, type, amount, unit, note:type}); }
  e.drinks=ds;
  e.drinkWho=(e.drinkWho)||(e.drink&&e.drink.who)||'';
  e.updatedAt=Date.now(); e._ts.life=Date.now();
  delete e.drink;
  if(hasContent(e)) await dbPut(e); else await dbDel(date);
  const g=drinkGrams(e);
  toast(g>0?`已记：${amount}${unit}${type}（${g}g酒精）`:'已清零','ok');
  pushNow(); refreshCurrent();
}
window.addDrink=addDrink; window.quickDrink=quickDrink;

/* ===== 喝酒语音：说「喝了半斤」「八两白酒」「又喝了二两」 ===== */
let DRINK_REC=null, DRINK_BTN=null;
function drinkVoice(mode, date){
  if(DRINK_REC){ try{DRINK_REC.stop();}catch(e){} return; }          // 正在听 → 再点一次=停
  const tip=document.getElementById(mode==='card'?'drinkTip':'drinkTipM');
  const btn=document.getElementById(mode==='card'?'drinkVoiceBtn':'drinkVoiceBtnM');
  const C=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!C){
    if(tip) tip.textContent='这个浏览器不能直接语音，点输入框后用输入法的 🎤 说「喝了半斤」';
    toast('当前浏览器不支持语音，请用输入法语音输入','err');
    return;
  }
  const rec=new C(); rec.lang='zh-CN'; rec.continuous=false; rec.interimResults=true;
  DRINK_REC=rec; DRINK_BTN=btn;
  if(btn){ btn.classList.add('rec'); btn.dataset.old=btn.innerHTML; btn.innerHTML='<span class="mic-i">■</span> 在听…'; }
  if(tip) tip.textContent='🎤 请说：喝了半斤 / 八两白酒 / 一斤半 …';
  let finalTxt='', lastHeard='';
  rec.onresult=(ev)=>{
    let it='';
    for(let i=ev.resultIndex;i<ev.results.length;i++){ const t=ev.results[i][0].transcript; if(ev.results[i].isFinal) finalTxt+=t; else it+=t; }
    lastHeard=(finalTxt+it).trim();
    if(tip) tip.textContent='🎤 '+lastHeard;
  };
  rec.onerror=(ev)=>{
    if(tip) tip.textContent='语音出错：'+(ev.error||'未知')+(ev.error==='not-allowed'?'（请在系统/浏览器里允许麦克风）':'');
  };
  rec.onend=async ()=>{
    DRINK_REC=null;
    if(btn){ btn.classList.remove('rec'); btn.innerHTML=btn.dataset.old||btn.innerHTML; }
    const said=finalTxt.trim() || lastHeard;          // 有些手机只给 interim 没给 final，用最后听到的兜底
    if(said) await applyDrinkVoice(said, mode, date, tip);
    else if(tip) tip.textContent='没听到，再说一次（例如：喝了半斤）';
  };
  try{ rec.start(); }catch(e){ if(tip) tip.textContent='启动语音失败：'+(e.message||e); DRINK_REC=null; }
}
async function saveDrinkValue(date, liang, note, addOn){
  const prev=await dbGet(date);
  const e=prev?JSON.parse(JSON.stringify(prev)):blankEntry(date);
  if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};
  const ds=getDrinks(e);
  let bj=ds.find(d=>d.type==='白酒');
  if(liang===0){
    // 清零：移除白酒
    if(bj){ ds.splice(ds.indexOf(bj),1); }
    if(ds.length){ e.drinks=ds; } else { e.drinks=[]; }
    delete e.drink;
  } else {
    const cur=bj?bj.liang:0;
    const val=r1(liang+(addOn?cur:0));
    const oldNote=bj?bj.note:'';
    const keepNote=(oldNote==='没喝'&&val>0)?'':oldNote;
    if(bj){ bj.liang=val; bj.amount=val; bj.note=note||keepNote||'白酒'; }
    else { ds.push({liang:val, type:'白酒', amount:val, unit:'两', note:note||'白酒'}); }
    e.drinks=ds; delete e.drink;
  }
  e.updatedAt=Date.now(); e._ts.life=Date.now();
  if(hasContent(e)) await dbPut(e); else await dbDel(date);
  pushNow(); refreshCurrent();
  return liang===0?0:(bj?bj.liang:0);
}
window.saveDrinkValue=saveDrinkValue;
async function applyDrinkVoice(said, mode, date, tip){
  let dk=parseDrink(said);
  if(!dk){                                   // 语音只蹦出「一斤半」「八两」这种，没有“喝/酒”字样
    const lv=drinkInputToLiang(said);
    if(isFinite(lv)){
      const m=String(said).match(/半斤|没喝|(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*[斤两](半)?/);
      dk={ liang: lv, hit: m?m[0]:'', type:'' };
    }
  }
  // 酒类备注：啤酒/红酒/洋酒等
  if(dk && dk.type && dk.type!=='白酒'){
    note=(note?note+' ':'')+dk.type;
  }
  // 语音也存 amount/unit
  if(dk && dk.amount!=null){ window._drinkAmount=dk.amount; window._drinkUnit=dk.unit||''; }
  if(dk && dk.type){ window._drinkType=dk.type; }
  if(!dk || dk.liang==null){
    const msg='没听出几两（听到：'+said+'），试试说「喝了半斤」「八两白酒」';
    if(tip) tip.textContent=msg;
    if(mode!=='modal') toast(msg,'err');
    return;
  }
  // 备注：去掉数量词与口头语后的剩余内容
  let note=said.replace(dk.hit||'','').replace(/[，。,.!！?？、"“”]/g,'')
              .replace(/^(今天|今晚|晚上|刚才|刚刚|又|再|还|还有|还喝了|喝了?|喝的|饮酒|整了|咪了)+/,'').trim();
  const addOn=/(又|再|还|加了)/.test(said);
  const txt=dk.liang? (dk.liang+' 两') : '没喝';
  if(mode==='modal'){
    const dt=date || EDIT_DATE || STATE.date;
    const inp=document.getElementById('drinkL'); if(inp) inp.value=dk.liang;
    const nEl=document.getElementById('drinkNote');
    if(nEl){
      if(dk.liang>0 && nEl.value.trim()==='没喝') nEl.value='';       // 之前记的“没喝”清掉
      if(note) nEl.value=(nEl.value?nEl.value+' ':'')+note;
    }
    const val=await saveDrinkValue(dt, dk.liang, note, addOn);        // 说完就记上，不依赖点保存
    if(tip) tip.textContent='已记：'+txt+(note?' · '+note:'')+'（点保存可继续改备注）';
    toast(val?`已记：${val} 两${liangNote(val)}`:'已记：没喝','ok');
    return;
  }
  const dt=date || STATE.date;
  const before=drinkVal(await dbGet(dt) || {});
  const liang=await saveDrinkValue(dt, dk.liang, note, addOn);
  if(tip) tip.textContent='已记：'+txt+(addOn&&before?`（在 ${before} 两上加的）`:'')+(note?' · '+note:'');
  toast(liang?`已记：${liang} 两${liangNote(liang)}`:'已记：没喝','ok');
}
window.drinkVoice=drinkVoice; window.applyDrinkVoice=applyDrinkVoice;
function setDrinkVal(v){ const el=document.getElementById('drinkL'); if(el){ el.value=v; el.focus(); drinkInputHint(); }
  window._drinkType=''; window._drinkAmount=''; window._drinkUnit='';
  const h=document.getElementById('drinkHint'); if(h&&v===0) h.textContent='已选：没喝';
}
window.setDrinkVal=setDrinkVal;
// ===== 多酒类编辑器：列表管理 =====
window._drinkList=[];
// 初始化：从已有数据加载
function initDrinkEditor(drinks){
  window._drinkList = (drinks && drinks.length) ? JSON.parse(JSON.stringify(drinks)) : [];
  renderDrinkList();
  // 初始化单位下拉
  onDrinkTypeChange();
  updateDrinkHint();
}
// 添加当前表单中的酒到列表
function addDrinkToList(){
  const type=document.getElementById('drinkTypeSel')?.value||'白酒';
  const amt=parseFloat(document.getElementById('drinkAmt')?.value||'0');
  const unit=document.getElementById('drinkUnit')?.value||'';
  if(!amt || amt<=0 || !unit){ toast('请填数量和单位','err'); return; }
  const note=document.getElementById('drinkNote')?.value||'';
  const liang=drinkLiang(type, amt, unit);
  const g=drinkGramsVal(type, amt, unit);
  // 同类同单位合并
  let ex=window._drinkList.find(d=>d.type===type && d.unit===unit);
  if(ex){ ex.amount=(ex.amount||0)+amt; ex.liang=drinkLiang(type, ex.amount, unit); }
  else { window._drinkList.push({liang, type, amount:amt, unit, note:note||type}); }
  // 清空表单
  const amtEl=document.getElementById('drinkAmt'); if(amtEl) amtEl.value='';
  const noteEl=document.getElementById('drinkNote'); if(noteEl) noteEl.value='';
  renderDrinkList();
  toast(`已加：${amt}${unit}${type}（${g}g）`,'ok');
  updateDrinkHint();
}
window.addDrinkToList=addDrinkToList;
// 删除列表中某一项
function removeDrinkFromList(idx){
  window._drinkList.splice(idx,1);
  renderDrinkList();
  updateDrinkHint();
}
window.removeDrinkFromList=removeDrinkFromList;
// 清空列表
function clearDrinkList(){
  window._drinkList=[];
  renderDrinkList();
  updateDrinkHint();
}
window.clearDrinkList=clearDrinkList;
// 渲染已添加列表
function renderDrinkList(){
  const area=document.getElementById('drinkListArea');
  if(!area) return;
  if(!window._drinkList.length){ area.innerHTML=''; return; }
  const totalG=window._drinkList.reduce((s,d)=>s+(d.type&&d.amount!=null&&d.unit?drinkGramsVal(d.type,d.amount,d.unit):Math.round((d.liang||0)*21)),0);
  area.innerHTML=`<div class="drink-added-list">${window._drinkList.map((d,i)=>{
    const g=d.type&&d.amount!=null&&d.unit?drinkGramsVal(d.type,d.amount,d.unit):Math.round((d.liang||0)*21);
    const label=d.amount&&d.unit?d.amount+d.unit+d.type:d.liang+'两';
    return `<div class="drink-added-item"><span>${label}</span><span class="drink-added-g">${g}g</span><button type="button" class="drink-del" onclick="removeDrinkFromList(${i})">✕</button></div>`;
  }).join('')}</div><div class="drink-added-total">合计 ${totalG}g 酒精</div>`;
}
window.renderDrinkList=renderDrinkList;
window.initDrinkEditor=initDrinkEditor;
// 切换酒类时更新单位下拉和快捷按钮
function onDrinkTypeChange(){
  const type=document.getElementById('drinkTypeSel')?.value||'白酒';
  const factors=DRINK_FACTORS[type]||{两:1};
  const units=Object.keys(factors);
  const usel=document.getElementById('drinkUnit');
  if(usel){
    usel.innerHTML=units.map(u=>`<option value="${u}">${u}</option>`).join('');
    usel.value=units[0];
  }
  // 重填快捷按钮
  const q=document.getElementById('drinkQuick');
  if(q){
    const presets={白酒:[[1,'1两'],[2,'2两'],[5,'半斤'],[8,'8两'],[10,'1斤'],[15,'1斤半']],
      啤酒:[[1,'1瓶'],[2,'2瓶'],[3,'3瓶'],[6,'6瓶'],[12,'1箱']],
      红酒:[[1,'1杯'],[2,'2杯'],[3,'3杯'],[1,'1瓶']],
      洋酒:[[1,'1杯'],[2,'2杯'],[3,'3杯']],
      黄酒:[[1,'1碗'],[2,'2碗'],[1,'1杯']],
      果酒:[[1,'1杯'],[2,'2杯']]};
    const ps=presets[type]||[];
    const unit=units[0]||'两';
    q.innerHTML=ps.map(([amt,label])=>`<button type="button" class="drink-chip" onclick="pickDrink('${type}',${amt},'${unit}')">${label}</button>`).join('');
  }
  onDrinkManualChange();
}
window.onDrinkTypeChange=onDrinkTypeChange;
// 手动改数量/单位时同步
function onDrinkManualChange(){
  const type=document.getElementById('drinkTypeSel')?.value||'白酒';
  const amt=parseFloat(document.getElementById('drinkAmt')?.value||'0');
  const unit=document.getElementById('drinkUnit')?.value||'';
  if(amt>0 && unit){
    const liang=drinkLiang(type, amt, unit);
    const el=document.getElementById('drinkL'); if(el) el.value=liang;
    window._drinkType=type; window._drinkAmount=amt; window._drinkUnit=unit;
  } else {
    window._drinkType=type; window._drinkAmount=''; window._drinkUnit=unit;
  }
  updateDrinkHint();
}
window.onDrinkManualChange=onDrinkManualChange;
// 更新提示
function updateDrinkHint(){
  const h=document.getElementById('drinkHint'); if(!h) return;
  const type=window._drinkType||'', amt=window._drinkAmount, unit=window._drinkUnit;
  if(amt && unit && type){
    const g=drinkGramsVal(type, amt, unit);
    const liang=drinkLiang(type, amt, unit);
    h.textContent='✅ '+amt+unit+type+'（'+g+'g酒精 ≈'+liang+'两）';
  } else {
    const el=document.getElementById('drinkL');
    const v=parseFloat(el?.value||'0');
    if(v===0) h.textContent='已选：没喝';
    else h.textContent='= '+v+' 两（'+Math.round(v*21)+'g酒精）'+(v>=10?'（'+r1(v/LIANG_JIN)+'斤）':'');
  }
}
window.updateDrinkHint=updateDrinkHint;
function setDrinkType(v, type, amount, unit){ const el=document.getElementById('drinkL'); if(el){ el.value=v; el.focus(); drinkInputHint(); }
  window._drinkType=type||''; window._drinkAmount=amount||''; window._drinkUnit=unit||'';
  const h=document.getElementById('drinkHint'); if(h) h.textContent='已选：'+(amount||'')+unit+type+'（≈'+v+'两）';
}
window.setDrinkType=setDrinkType;
// 编辑器快捷选酒：填入隐藏字段 + 同步输入框 + 提示
function pickDrink(type, amount, unit){
  const liang=drinkLiang(type, amount, unit);
  const el=document.getElementById('drinkL'); if(el) el.value=liang;
  window._drinkType=type; window._drinkAmount=amount; window._drinkUnit=unit;
  // 同步输入框
  const amtEl=document.getElementById('drinkAmt'); if(amtEl) amtEl.value=amount;
  const unitEl=document.getElementById('drinkUnit'); if(unitEl) unitEl.value=unit;
  const typeEl=document.getElementById('drinkTypeSel'); if(typeEl) typeEl.value=type;
  const nEl=document.getElementById('drinkNote'); if(nEl && !nEl.value) nEl.value=type;
  updateDrinkHint();
}
window.pickDrink=pickDrink;
// 手动填入
function manualDrink(){
  const amt=parseFloat(document.getElementById('drinkAmt')?.value||'0');
  const unit=document.getElementById('drinkUnit')?.value||'两';
  const type=document.getElementById('drinkTypeSel')?.value||'白酒';
  if(!amt||amt<=0){ toast('请填数量','err'); return; }
  const liang=drinkLiang(type, amt, unit);
  const el=document.getElementById('drinkL'); if(el) el.value=liang;
  window._drinkType=type; window._drinkAmount=amt; window._drinkUnit=unit;
  const nEl=document.getElementById('drinkNote'); if(nEl) nEl.value=type;
  const h=document.getElementById('drinkHint');
  if(h) h.textContent='✅ '+amt+unit+type+'（≈'+liang+'两）';
}
window.manualDrink=manualDrink;
function compBar(e){
  const filled=[e.mood&&(e.mood.v!=null||e.mood.note)||e.note||e.photos?.length, e.work&&(e.work.hours||e.work.summary||e.work.tasks.length), e.exercise.length, (e.sleep&&(e.sleep.h!=null||e.sleep.q))||e.weight||(e.diet&&(e.diet.breakfast||e.diet.lunch||e.diet.dinner||e.diet.note))].filter(Boolean).length;
  return `<div class="comp-bar"><span class="comp-label">今日记录</span><span class="comp-dots">${[0,1,2,3].map(i=>`<span class="comp-dot ${i<filled?'on':''}"></span>`).join('')}</span><span class="comp-count">${filled}/4</span></div>`;
}
function navDay(n){ const nd=addDays(STATE.date,n); if(nd>todayYMD()) return; STATE.date=nd; renderToday(); }
async function onThisDay(all,date){
  const d=parseYMD(date),m=d.getMonth(),dd=d.getDate(),y=d.getFullYear();
  const past=Object.values(all).filter(e=>{ const ed=parseYMD(e.date); return ed.getMonth()===m&&ed.getDate()===dd&&ed.getFullYear()<y&&hasContent(e); })
    .sort((a,b)=>b.date<a.date?-1:1);
  if(!past.length) return '';
  return `<div class="card onthisday">
    <div class="section-title">📜 往年今日</div>
    ${past.map(e=>{ const ey=parseYMD(e.date).getFullYear(); const me=MOOD.find(o=>o[1]==''+(e.mood?.v));
      const snip=(e.mood?.note||e.note||e.work?.summary||'').slice(0,50);
      return `<div class="otd-row" onclick="openEditor('${e.date}')"><span class="otd-yr">${ey}年</span><span class="otd-mood">${me?me[0]:''}</span><span class="otd-snip">${esc(snip)}${snip.length>=50?'…':''}</span></div>`; }).join('')}
  </div>`;
}
function goToday(){ STATE.date=todayYMD(); renderToday(); }
function annivCard(){
  if(!SET.anniv||!SET.anniv.length) return '';
  const now=new Date();
  const todayStart=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  // 当前农历年（公历1月可能还在上一个农历年）
  const curLunar=solar2lunar(now.getFullYear(),now.getMonth()+1,now.getDate());
  const curLY=curLunar?curLunar.year:now.getFullYear();
  const computed=SET.anniv.map(a=>{
    const orig=parseYMD(a.date); if(!orig||isNaN(orig)) return null;
    let nextDate, dispDate='', annivYr=0;
    if(a.cal==='lunar'){
      const lm=orig.getMonth()+1, ld=orig.getDate();
      // 从当前农历年起搜3年，确保找到最近的下一次
      for(let yr of [curLY, curLY+1, curLY+2]){
        const s=lunar2solar(yr, lm, ld, false);
        const dt=new Date(s.y, s.m-1, s.d);
        if(dt>=todayStart){ nextDate=dt; annivYr=yr-orig.getFullYear(); break; }
      }
      dispDate=LU_MONTHS[lm-1]+LU_DAYS[ld-1];
    } else {
      let next=new Date(now.getFullYear(), orig.getMonth(), orig.getDate());
      if(next<todayStart) next=new Date(now.getFullYear()+1, orig.getMonth(), orig.getDate());
      nextDate=next;
      annivYr=nextDate.getFullYear()-orig.getFullYear();
      dispDate=`${orig.getMonth()+1}月${orig.getDate()}日`;
    }
    if(!nextDate) return null;
    const days=Math.ceil((nextDate-todayStart)/86400000);
    const tag=a.cal==='lunar'?'农历':'阳历';
    return {name:a.name, days, yr:annivYr, tag, dispDate, nextDate:ymd(nextDate)};
  }).filter(Boolean).sort((a,b)=>a.days-b.days);
  if(!computed.length) return '';
  return `<div class="card anniv-card"><div class="section-title">🎂 纪念日倒数</div>
    ${computed.map(a=>`<div class="anniv-row"><span class="anniv-days ${a.days<=7?'near':''}">${a.days===0?'🎉 今天':a.days+'天'}</span><span class="anniv-name">${esc(a.name)}</span><span class="anniv-meta">${a.dispDate} · ${a.tag}${a.yr>0?' · '+a.yr+'周年':''} · ${a.nextDate.slice(5)}</span></div>`).join('')}
  </div>`;
}

async function todayFooter(all){
  const logged=Object.values(all).filter(hasContent).length;
  const streak=computeStreak(all);
  // 今年第N天
  const now=new Date(); const jan1=new Date(now.getFullYear(),0,1);
  const dayOfYear=Math.floor((now-jan1)/86400000)+1;
  // 下一个节日
  let nextHol=null, nextDays=999;
  for(let dy=0;dy<=60;dy++){
    const dt=new Date(now); dt.setDate(dt.getDate()+dy);
    const h=holidayFor(dt.getMonth()+1, dt.getDate());
    if(h){ nextHol=h; nextDays=dy; break; }
  }
  // 本周小结
  const wkStart=addDaysD(now, -(now.getDay()===0?6:now.getDay()-1));
  const wkEnd=addDaysD(wkStart,6);
  const wkEntries=Object.values(all).filter(e=>{ const d=parseYMD(e.date); return d>=wkStart&&d<=wkEnd&&hasContent(e); });
  const wkMood=avg(wkEntries.map(e=>e.mood?.v).filter(v=>v!=null));
  const wkWork=wkEntries.reduce((s,e)=>s+(+e.work?.hours||0),0);
  const wkEx=wkEntries.reduce((s,e)=>s+(e.exercise||[]).reduce((a,x)=>a+(+x.min||0),0),0);
  const wkMoodStr=wkMood!=null?moodDesc(wkMood):'—';
  const todayStr=todayYMD();
  return `<div class="today-foot">
    <div class="ff-item"><span class="ff-n">${streak}</span><span class="ff-l">连续记录</span></div>
    <div class="ff-item"><span class="ff-n">${dayOfYear}</span><span class="ff-l">今年第${dayOfYear}天</span></div>
    <div class="ff-item"><span class="ff-n">${logged}</span><span class="ff-l">总记录天</span></div>
    ${nextHol?`<div class="ff-item"><span class="ff-n">${nextDays===0?'今天':nextDays+'天'}</span><span class="ff-l">${nextHol}</span></div>`:''}
  </div>
  <div class="card wk-sum">
    <div class="section-title">📋 本周小结（${ymd(wkStart).slice(5)} ~ ${ymd(wkEnd).slice(5)}）</div>
    <div class="wk-row"><span>记录</span><b>${wkEntries.length}天</b></div>
    <div class="wk-row"><span>平均心情</span><b>${wkMoodStr}</b></div>
    <div class="wk-row"><span>工作总计</span><b>${wkWork}小时</b></div>
    <div class="wk-row"><span>运动总计</span><b>${wkEx}分钟</b></div>
  </div>`;
}

function blankEntry(date){ return { date, updatedAt:0, _ts:{mood:0,work:0,exercise:0,life:0}, mood:{v:null,note:''}, sleep:{h:null,q:null}, work:{hours:null,tasks:[],summary:''}, exercise:[], diet:{breakfast:'',lunch:'',dinner:'',snacks:'',water:0,note:''}, drink:{liang:0,who:''}, weight:null, note:'', tags:[] }; }
/* 模块级合并：各模块独立比较时间戳，各自取更新的版本 */
const MOD_FIELDS={mood:['mood','note','photos'],work:['work'],exercise:['exercise'],life:['sleep','diet','drink','drinks','drinkWho','weight']};
function modTs(e,m){ return e._ts?.[m] ?? e.updatedAt ?? 0; }
function mergeEntries(loc,rem){
  if(!loc) return rem; if(!rem) return loc;
  const out={date:loc.date,_ts:{},updatedAt:Math.max(loc.updatedAt||0,rem.updatedAt||0)};
  let changed=false;
  for(const m of Object.keys(MOD_FIELDS)){
    const lt=modTs(loc,m), rt=modTs(rem,m);
    const src = rt>lt ? rem : loc;
    out._ts[m]=Math.max(lt,rt);
    for(const f of MOD_FIELDS[m]){ if(src[f]!==undefined) out[f]=JSON.parse(JSON.stringify(src[f])); else if(loc[f]!==undefined) out[f]=loc[f]; }
    if(rt>lt) changed=true;
  }
  out._changed=changed;
  return out;
}
function hasContent(e){ return (e.mood&&(e.mood.v!=null||e.mood.note))||(e.sleep&&(e.sleep.h!=null||e.sleep.q))||(e.work&&(e.work.hours||e.work.summary||e.work.tasks.length))||e.exercise.length||(e.diet&&(e.diet.breakfast||e.diet.lunch||e.diet.dinner||e.diet.note))||getDrinks(e).length>0||e.drinkWho||e.weight||e.note||(e.photos&&e.photos.length); }

function moodTile(e){
  const m=MOOD.find(x=>x[1]==''+(e.mood?.v));
  let body='';
  if(m) body=`<span class="quant">${m[0]} ${m[2]}</span>`;
  if(e.mood?.note) body+=`<div class="small muted" style="margin-top:4px">${esc(e.mood.note)}</div>`;
  if(e.note) body+=`<div class="small" style="margin-top:4px">${esc(e.note.slice(0,40))}${e.note.length>40?'…':''}</div>`;
  if(e.photos?.length) body+=`<div class="tile-photos" style="margin-top:4px">${e.photos.slice(0,3).map(p=>`<img src="${p}" class="tile-photo" onclick="previewPhoto(this)">`).join('')}</div>`;
  return tile('t-mood','心','心记', body||empt('今日心情·记一笔'),'mood');
}
function workTile(e){
  const w=e.work||{};
  const parts=[w.hours!=null?`<span class="quant">${w.hours}</span> 小时`:'', w.summary?esc(w.summary):''];
  if(w.tasks?.length) parts.push(`<div class="tag-row">${w.tasks.map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>`);
  const body=parts.filter(Boolean).join(' · ');
  return tile('t-work','工','工作', body||empt('今日工作'),'work');
}
function exTile(e){
  const xs=e.exercise||[]; const total=xs.reduce((s,x)=>s+(+x.min||0),0);
  if(!xs.length) return tile('t-ex','运','运动',empt('今日运动'),'exercise');
  return tile('t-ex','运','运动', `<span class="quant">${total}</span> 分钟 · ${xs.length}项
    <div class="tag-row">${xs.map(x=>`<span class="chip on">${esc(x.type)} ${x.min}</span>`).join('')}</div>`, 'exercise');
}
function lifeTile(e){
  const s=e.sleep||{}, d=e.diet||{};
  const parts=[];
  if(s.h!=null) parts.push(`睡眠 <span class="quant">${s.h}</span>h`);
  const meals=[d.breakfast,d.lunch,d.dinner].filter(Boolean);
  if(meals.length) parts.push(`三餐 ${meals.length}/3`);
  if(d.water) parts.push(`水 ${d.water}杯`);
  const ds=getDrinks(e); if(ds.length) parts.push(`酒 ${drinkText(e)}`);
  if(e.weight) parts.push(`<span class="quant">${e.weight}</span>kg`);
  return tile('t-life','居','起居', parts.length?parts.join(' · '):empt('睡眠·饮食·体重'),'life');
}
function empt(t){ return `<span class="track-empty">${t}</span>`; }
function tile(cls,ico,name,body,track){ return `<div class="track ${cls}" onclick="openEditor('${STATE.date}','${track}')">
   <div class="track-head"><div class="track-ico">${ico}</div><div class="track-name">${name}</div></div>
   <div class="track-body">${body}</div></div>`; }

/* ===========================================================
   日编辑器 (Modal) — 按模块独立编辑
   =========================================================== */
let EDIT_DATE=null, EDITOR_TRACK=null;
let EDITMOOD_V=null, EDITSLEEP_Q=null, EDITOR_EX=[], EDITOR_PHOTOS=[];
const TRACK_NAMES={smart:'速记',mood:'心记',work:'工作',exercise:'运动',life:'起居',drink:'喝酒'};

async function openEditor(date, track){
  if(date>todayYMD()){ toast('不能提前填写未来的内容','err'); return; }
  EDIT_DATE=date; EDITOR_TRACK=track||'mood';
  const e=await dbGet(date) || blankEntry(date);
  EDITOR_EX = JSON.parse(JSON.stringify(e.exercise||[]));
  EDITOR_PHOTOS = JSON.parse(JSON.stringify(e.photos||[]));
  $('#modalTitle').textContent = date+' · '+TRACK_NAMES[EDITOR_TRACK];
  $('#modalDelete').textContent = EDITOR_TRACK==='smart' ? '删除当日' : EDITOR_TRACK==='drink' ? '清零当日喝酒' : '清除此模块';
  $('#modalBody').innerHTML = editorHtml(e, EDITOR_TRACK);
  $('#modal').hidden=false; document.body.style.overflow='hidden';
  // 按需初始化控件
  if(EDITOR_TRACK==='mood') renderMood(e.mood?.v ?? null);
  if(EDITOR_TRACK==='life') renderRate('sq', e.sleep?.q ?? null);
  if(EDITOR_TRACK==='exercise') renderExList();
  if(EDITOR_TRACK==='drink') initDrinkEditor(getDrinks(e));
  $$('#modalBody .mic-btn').forEach(b=>b.addEventListener('click',()=>micToggle(b.dataset.mic)));
}
function closeEditor(){ if(MIC_REC){ try{MIC_REC.stop();}catch(e){} } $('#modal').hidden=true; document.body.style.overflow=''; }
window.openEditor=openEditor; window.closeEditor=closeEditor;
window.dbPut=dbPut; window.dbGet=dbGet; window.dbDel=dbDel;

function editorHtml(e, track){
  const m=e.mood||{}, s=e.sleep||{}, w=e.work||{}, d=e.diet||{}, photos=e.photos||[];

  if(track==='smart'){
    return `<div class="field smart-zone">
      <span class="label">✨ 智能速记</span>
      ${micBar('smartInput')}
      <textarea id="smartInput" placeholder="如：今天心情不错，工作8小时开会写文档，早上跑步30分钟，早餐燕麦粥午餐米饭晚餐火锅，喝水6杯，喝了半斤白酒，睡了7小时，体重72.5公斤" style="min-height:80px"></textarea>
      <button type="button" class="btn primary smart-go" onclick="smartSave()">识别并保存 ↑</button>
      <div class="smart-result" id="smartResult"></div>
    </div>`;
  }

  if(track==='mood'){
    return `
    <div class="field">
      <span class="label">心情</span>
      <div class="moods" id="moodRow"></div>
    </div>
    <div class="field">
      <span class="label">一句话心情</span>
      ${micBar('moodNote')}
      <textarea id="moodNote" placeholder="一句话心情…">${esc(m.note||'')}</textarea>
    </div>
    <div class="field">
      <span class="label">手记</span>
      ${micBar('freeNote')}
      <textarea id="freeNote" placeholder="今天值得记住的…" style="min-height:80px">${esc(e.note||'')}</textarea>
      <div class="photo-zone">
        <div class="photo-thumbs" id="photoThumbs">${photos.map((p,i)=>`<div class="photo-thumb"><img src="${p}" onclick="previewPhoto(this)"><button class="photo-del" onclick="delPhoto(${i})">✕</button></div>`).join('')}</div>
        <label class="photo-pick">📷 添加照片<input type="file" accept="image/*" multiple onchange="addPhotos(this)" hidden></label>
      </div>
    </div>`;
  }

  if(track==='work'){
    return `
    <div class="field">
      <span class="label">工作时长（小时）</span>
      <input type="number" step="0.5" min="0" id="workH" value="${w.hours??''}" placeholder="如 8">
    </div>
    <div class="field">
      <span class="label">主要任务</span>
      <input type="text" id="workT" value="${esc((w.tasks||[]).join(','))}" placeholder="逗号分隔，如 开会,写文档">
    </div>
    <div class="field">
      <span class="label">工作摘要</span>
      ${micBar('workSum')}
      <textarea id="workSum" placeholder="工作摘要…">${esc(w.summary||'')}</textarea>
    </div>`;
  }

  if(track==='exercise'){
    return `
    <div class="field">
      <span class="label">运动记录</span>
      <div class="ex-items" id="exList"></div>
      <button type="button" class="add-link" onclick="addEx()">＋ 添加一项运动</button>
    </div>`;
  }

  if(track==='drink'){
    const ds=getDrinks(e);
    const who=(e.drinkWho)||(e.drink&&e.drink.who)||'';
    return `
    <div class="field">
      <span class="label">今天喝了什么</span>
      <div id="drinkListArea" class="drink-list-area"></div>
      <div class="drink-edit-row">
        <select id="drinkTypeSel" onchange="onDrinkTypeChange()" class="drink-sel">
          ${['白酒','啤酒','红酒','洋酒','黄酒','果酒'].map(t=>`<option value="${t}" ${t==='白酒'?'selected':''}>${t}</option>`).join('')}
        </select>
        <input type="number" id="drinkAmt" class="drink-num" placeholder="数量" min="0" step="0.5" value="" oninput="onDrinkManualChange()">
        <select id="drinkUnit" class="drink-sel" onchange="onDrinkManualChange()">
          <option value="">单位</option>
        </select>
      </div>
      <div class="drink-edit-row" style="margin-top:6px">
        <button type="button" class="drink-chip" onclick="addDrinkToList()">＋ 再加一种酒</button>
        <button type="button" class="drink-chip drink-zero" onclick="clearDrinkList()">🚫 全部清空</button>
      </div>
      <div class="drink-quick" id="drinkQuick"></div>
      <div class="drink-tip" id="drinkHint"></div>
    </div>
    <div class="field">
      <span class="label">语音记</span>
      <div class="mic-bar">
        <button type="button" class="vbtn" id="drinkVoiceBtnM" onclick="drinkVoice('modal')"><span class="mic-i">🎤</span> 语音记</button>
        <span class="mic-hint">说「两瓶啤酒」「半斤白酒」可多次追加</span>
      </div>
      <div class="drink-tip" id="drinkTipM"></div>
    </div>
    <div class="field">
      <span class="label">备注</span>
      <input type="text" id="drinkNote" value="" placeholder="可选：如 跟同事聚餐">
    </div>
    <div class="field">
      <span class="label">跟谁喝</span>
      <input type="text" id="drinkWho" value="${esc(who)}" placeholder="人名，多个用空格隔开">
    </div>`;
  }  if(track==='life'){
    return `
    <div class="field">
      <span class="label">睡眠</span>
      <div class="sleep-row">
        <input type="number" step="0.1" min="0" max="24" placeholder="时长（小时）" id="sleepH" value="${s.h??''}">
        <div class="sleep-q"><span class="mini-label">质量</span><div class="rate" id="sq"></div></div>
      </div>
    </div>
    <div class="field">
      <span class="label">饮食</span>
      <div class="meals">
        <div class="meal-tag">早</div><input type="text" id="dietB" value="${esc(d.breakfast||'')}" placeholder="早餐">
        <div class="meal-tag">午</div><input type="text" id="dietL" value="${esc(d.lunch||'')}" placeholder="午餐">
        <div class="meal-tag">晚</div><input type="text" id="dietD" value="${esc(d.dinner||'')}" placeholder="晚餐">
        <div class="meal-tag">加</div><input type="text" id="dietS" value="${esc(d.snacks||'')}" placeholder="加餐">
      </div>
      <div class="diet-extra">
        <input type="number" min="0" id="dietW" placeholder="饮水（杯）" value="${d.water||''}">
        <input type="text" id="dietN" placeholder="饮食备注" value="${esc(d.note||'')}">
      </div>
    </div>
    <div class="field">
      <span class="label">喝酒（两）</span>
      <input type="text" id="drinkL" autocomplete="off" spellcheck="false" value="${(()=>{const ds=getDrinks(e);const bj=ds.find(d=>d.type==='白酒');return bj?bj.liang:''})()}" placeholder="数字（两）：5、7.5，或写 半斤 / 一斤半 / 三两；没喝留空" oninput="drinkInputHint()">
    </div>
    <div class="field">
      <span class="label">体重（kg）</span>
      <input type="number" step="0.1" min="0" id="weight" value="${e.weight??''}" placeholder="如 72.5">
    </div>`;
  }
  return '';
}
/* 语音输入条：micBar(targetId) 返回按钮 HTML，点击 toggle 录音 */
function micBar(targetId){
  const ua=navigator.userAgent;
  // 已知不支持 webkitSpeechRecognition 的国产浏览器，直接引导用输入法语音
  const blocked=/HuaweiBrowser|Quark|UBrowser|MQQBrowser|QQBrowser|MetaSr|LBBROWSER|baiduboxapp|micromessenger/i.test(ua)
    || !('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
  if(blocked) return `<div class="mic-bar"><span class="mic-hint">🎤 点输入框后用输入法的语音输入即可说话</span></div>`;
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
/* 「喝了几两」输入框 → 两：纯数字按两；带斤/两/半斤的说法交给 parseDrink；看不懂返回 NaN */
function drinkInputToLiang(str){
  const t=String(str==null?'':str).trim();
  if(!t) return 0;
  if(/^\d+(\.\d+)?$/.test(t)) return Math.round(+t*10)/10;
  if(/^\.\d+$/.test(t)) return Math.round(+t*10)/10;
  let dk=parseDrink(t) || parseDrink('喝了'+t);
  if(dk && dk.liang!=null && isFinite(dk.liang)) return dk.liang;
  return NaN;
}
function drinkInputHint(){
  const el=document.getElementById('drinkL'), h=document.getElementById('drinkHint');
  if(!el || !h) return;
  const raw=(el.value||'').trim();
  if(!raw){ h.textContent=''; return; }
  const v=parseFloat(raw)||0;
  if(isNaN(v)){ h.textContent='请选酒类或填数字'; return; }
  const dType=window._drinkType||'';
  if(dType && window._drinkAmount!=null && window._drinkUnit){
    h.textContent='✅ '+window._drinkAmount+window._drinkUnit+dType+'（≈'+v+'两）';
  } else {
    h.textContent='= '+v+' 两'+(v>=10?'（'+(Math.round(v/10*10)/10)+' 斤）':'')+(v===0?'（没喝）':'');
  }
}
window.drinkInputToLiang=drinkInputToLiang; window.drinkInputHint=drinkInputHint;
/* 从一段话里解析喝酒量（两）：返回 {liang, hit} 或 null */
function parseDrink(text){
  const t=String(text||'');
  const hasJiu=/酒|威士忌|白兰地|伏特加/.test(t);
  const hasHe=/(喝|饮|干杯|整了|咪了|来|开)/.test(t);
  if(!hasJiu && !hasHe) return null;
  if(/没喝|没喝酒|没饮酒|不喝|戒酒|禁酒/.test(t)) return { liang:0, hit:'', type:'', note:'没喝' };
  const num=v=> /^\d/.test(v) ? +v : (CN_NUM[v]||0);
  const r1n=v=>Math.round(v*10)/10;
  // 数字或中文数字类（含"两"=2）
  // 用正则字面量避免 new RegExp 的转义问题
  const RE_JIN=/(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*斤(半)?/;
  const RE_LIANG=/(\d+(?:\.\d+)?|[一二两三四五六七八九十])\s*两/;
  const RE_BEER1=/(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*(瓶|听|罐|升|ml)\s*(?:啤酒|啤)?/;
  const RE_BEER2=/(?:啤酒|啤)[^0-9一两二三四五六七八九十]*(\d+(?:\.\d+)?|[一两二三四五六七八九十])?\s*(瓶|听|罐|升|ml)?/;
  const RE_WINE1=/(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*(杯|瓶)\s*(?:红酒|葡萄酒|干红)?/;
  const RE_WINE2=/(?:红酒|葡萄酒|干红)[^0-9一两二三四五六七八九十]*(\d+(?:\.\d+)?|[一两二三四五六七八九十])?\s*(杯|瓶)?/;
  const RE_WHISKEY=/(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*杯/;
  const RE_HUANG=/(\d+(?:\.\d+)?|[一两二三四五六七八九十])\s*(碗|杯|瓶)/;

  // 1) 白酒当量
  let m=t.match(/半斤(半)?/);
  if(m) return { liang: m[1]?7.5:5, hit:m[0], type:'白酒' };
  m=t.match(RE_JIN);
  if(m && (/^\d/.test(m[1]) || hasJiu || /喝/.test(t))) return { liang: r1n(num(m[1])*10 + (m[2]?5:0)), hit:m[0], type:'白酒' };
  m=t.match(RE_LIANG);
  if(m) return { liang: r1n(num(m[1])), hit:m[0], type:'白酒' };

  // 2) 红酒（先于啤酒，避免"一杯"被截走）
  if(/(红酒|葡萄酒|干红)/.test(t)){
    m=t.match(RE_WINE1) || t.match(RE_WINE2);
    if(m){ const cnt=r1n(num(m[1]||'1')); const unit=m[2]||'杯';
      const factor=unit==='瓶'?2.0:0.4; return { liang:r1n(cnt*factor), hit:m[0], type:'红酒', amount:cnt, unit:unit }; }
  }

  // 3) 洋酒
  if(/(洋酒|威士忌|whisky|伏特加|白兰地|烈酒)/.test(t)){
    m=t.match(RE_WHISKEY);
    if(m){ const cnt=r1n(num(m[1])); return { liang:r1n(cnt*0.4), hit:m[0], type:'洋酒', amount:cnt, unit:'杯' }; }
  }

  // 4) 黄酒
  if(/(黄酒|米酒|绍兴)/.test(t)){
    m=t.match(RE_HUANG);
    if(m){ const cnt=r1n(num(m[1])); const f={'碗':0.3,'杯':0.15,'瓶':1.5}[m[2]]||0.3;
      return { liang:r1n(cnt*f), hit:m[0], type:'黄酒', amount:cnt, unit:m[2]||'碗' }; }
  }

  // 5) 啤酒
  if(/(啤|扎啤|精酿)/.test(t)){
    m=t.match(RE_BEER1) || t.match(RE_BEER2);
    if(m){
      const cnt=r1n(num(m[1]||'1')); const unit=m[2]||'瓶';
      const factor=BEER_UNITS[unit]||0.5;
      return { liang:r1n(cnt*factor), hit:m[0], type:'啤酒', amount:cnt, unit:unit };
    }
    m=t.match(/喝了?\s*瓶\s*啤/);
    if(m){ return { liang:0.5, hit:m[0], type:'啤酒', amount:1, unit:'瓶' }; }
  }

  // 6) 泛指"喝了酒"但无量 → 不猜
  return null;
}

function parseSmart(text){
  const t=text.replace(/\s+/g,' ').trim();
  const r={ mood:null, moodNote:'', sleepH:null, sleepQ:null, workH:null, workTasks:[], workSum:'',
    exercise:[], diet:{breakfast:'',lunch:'',dinner:'',snacks:'',water:0,note:''}, weight:null, drink:null, note:'' };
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

  // --- 运动 ---（具体球类各自映射，打球/球类归其他）
  const EX_MAP={'跑步|跑了个步|跑了|慢跑|跑步机':'跑步','快走|步行|走路|散步':'快走',
    '骑行|骑车|自行车|单车':'骑行','游泳|游了':'游泳','力量|举铁|健身|撸铁|器械':'力量',
    '羽毛球':'羽毛球','篮球':'篮球','足球':'足球','乒乓球':'乒乓球','网球':'网球','球类|打球':'其他',
    '瑜伽':'瑜伽','徒步|爬山|登山| hiking':'徒步',
    '健身操|跳操|有氧|操课':'健身操','跳绳':'其他'};
  // 时长提取：分钟 / 小时（阿拉伯数+中文数）
  const CN_DUR={'一':1,'两':2,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'半':0.5};
  function parseDur(s){
    let m=s.match(/(\d+(?:\.\d+)?)\s*分(?:钟)?/); if(m) return Math.round(+m[1]);
    m=s.match(/(\d+(?:\.\d+)?)\s*个?小时/); if(m) return Math.round(+m[1]*60);
    m=s.match(/(\d+(?:\.\d+)?)\s*(?:h|H)\b/); if(m) return Math.round(+m[1]*60);
    m=s.match(/([一两二三四五六七八九十半])\s*个?小时/); if(m) return Math.round((CN_DUR[m[1]]||0)*60);
    m=s.match(/([一两二三四五六七八九十半])\s*分/); if(m) return Math.round(CN_DUR[m[1]]||0);
    return 0;
  }
  // 按句分割来找运动
  const segs=t.split(/[，。；,!！\n]+/);
  for(const seg of segs){
    for(const [re,type] of Object.entries(EX_MAP)){
      const mm=seg.match(new RegExp(re));
      if(mm){
        const min=parseDur(seg);
        r.exercise.push({type,min,note:min?'':'时长未说明'});
        used.push(seg);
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
  const _cnw={'一':1,'两':2,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10};
  const _wn=s=> /^\d/.test(s) ? +s : (_cnw[s]||0);
  const _wnum='(\\d+|[一两二三四五六七八九十])';
  let water=t.match(new RegExp('(?:喝|饮水|喝水|饮水量)[^0-9一两二三四五六七八九十]*?'+_wnum+'\\s*杯(?!\\s*(?:酒|啤))'))
         || t.match(new RegExp(_wnum+'\\s*杯\\s*水'));
  if(water){ r.diet.water=_wn(water[1]); used.push(water[0]); }

  // --- 喝酒 ---
  const dk=parseDrink(t);
  if(dk){ r.drink=dk.liang; if(dk.type && dk.type!=='白酒'){ r.drinkType=dk.type; r.drinkAmount=dk.amount; r.drinkUnit=dk.unit; } }
  let tW=t;
  if(dk){ if(dk.hit) tW=tW.replace(dk.hit,' '); tW=tW.replace(/[^，。；,!！\n]*酒[^，。；,!！\n]*/g,' '); }   // 去掉讲酒那句，免得「一斤酒」被当成体重

  // --- 体重 ---
  let wg=tW.match(/(?:体重|称重|秤|称了)[^0-9]*?(\d+(?:\.\d+)?)\s*(公斤|kg|KG|斤)/)
       || tW.match(/(\d+(?:\.\d+)?)\s*(公斤|kg|KG)\b/)
       || tW.match(/(\d+(?:\.\d+)?)\s*(斤)(?=$|[，。；,\s])/);
  if(wg){ let v=+wg[1]; const isJin=wg[2]==='斤'; if(isJin) v=v/2; r.weight=+v.toFixed(1); used.push(wg[0]); }

  // --- 自由笔记（剩余内容） ---
  let leftover=t;
  for(const u of used){ leftover=leftover.replace(u,' '); }
  leftover=leftover.replace(/[，。；,;:\s]+/g,' ').trim();
  // 去掉过于碎片的词
  if(leftover && leftover.length>=4) r.note=leftover;

  return r;
}

function smartSave(){
  const txt=$('#smartInput').value.trim();
  if(!txt){ toast('请先输入一段话','err'); return; }
  const r=parseSmart(txt);
  const parts=[];
  // 直接构建/合并数据并保存（不经过 DOM）
  dbGet(EDIT_DATE).then(async prev=>{
    const e = prev ? JSON.parse(JSON.stringify(prev)) : blankEntry(EDIT_DATE);
    if(r.mood!=null){ e.mood.v=r.mood; if(r.moodNote) e.mood.note=r.moodNote; parts.push('心情 '+MOOD[r.mood-1][2]); }
    if(r.sleepH!=null){ e.sleep.h=r.sleepH; parts.push('睡眠 '+r.sleepH+'h'); }
    if(r.sleepQ!=null) e.sleep.q=r.sleepQ;
    if(r.workH!=null){ e.work.hours=r.workH; parts.push('工时 '+r.workH+'h'); }
    if(r.workTasks.length){ e.work.tasks=r.workTasks; parts.push('任务 '+r.workTasks.length+'项'); }
    if(r.workSum) e.work.summary=r.workSum;
    if(r.exercise.length){
      for(const ex of r.exercise){ if(!e.exercise.some(x=>x.type===ex.type&&x.min===ex.min)) e.exercise.push(ex); }
      parts.push('运动 '+r.exercise.map(x=>x.type+(x.min?(' '+x.min+'分'):'')).join('、'));
    }
    if(r.diet.breakfast){ e.diet.breakfast=r.diet.breakfast; parts.push('早餐'); }
    if(r.diet.lunch){ e.diet.lunch=r.diet.lunch; parts.push('午餐'); }
    if(r.diet.dinner){ e.diet.dinner=r.diet.dinner; parts.push('晚餐'); }
    if(r.diet.snacks) e.diet.snacks=r.diet.snacks;
    if(r.diet.water){ e.diet.water=r.diet.water; parts.push('饮水 '+r.diet.water+'杯'); }
    if(r.weight!=null){ e.weight=r.weight; parts.push('体重 '+r.weight+'kg'); }
    if(r.drink!=null){
      if(r.drinkType && r.drinkAmount!=null && r.drinkUnit){
        const liang=drinkLiang(r.drinkType, r.drinkAmount, r.drinkUnit);
        const ds=getDrinks(e);
        let ex=ds.find(d=>d.type===r.drinkType && d.unit===r.drinkUnit);
        if(ex){ ex.amount=(ex.amount||0)+r.drinkAmount; ex.liang=drinkLiang(r.drinkType, ex.amount, r.drinkUnit); }
        else { ds.push({liang, type:r.drinkType, amount:r.drinkAmount, unit:r.drinkUnit, note:r.drinkType}); }
        e.drinks=ds; delete e.drink;
        parts.push('喝酒 '+r.drinkAmount+r.drinkUnit+r.drinkType);
      } else if(r.drink>0){
        const ds=getDrinks(e);
        let bj=ds.find(d=>d.type==='白酒');
        if(bj){ bj.liang=r.drink; bj.amount=r.drink; }
        else { ds.push({liang:r.drink, type:'白酒', amount:r.drink, unit:'两', note:'白酒'}); }
        e.drinks=ds; delete e.drink;
        parts.push('喝酒 '+r.drink+'两');
      }
    }
    if(r.note){ e.note=(e.note?e.note+'\n':'')+r.note; parts.push('笔记'); }
    e.date=EDIT_DATE; e.updatedAt=Date.now();
    if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};
    if(r.workH!=null||r.workTasks.length||r.workSum) e._ts.work=Date.now();
    if(r.exercise.length) e._ts.exercise=Date.now();
    if(r.sleepH!=null||r.sleepQ!=null||r.diet.breakfast||r.diet.lunch||r.diet.dinner||r.diet.water||r.weight!=null||r.drink!=null) e._ts.life=Date.now();
    if(r.mood!=null||r.note) e._ts.mood=Date.now();
    if(parts.length){
      await dbPut(e);
      $('#smartResult').innerHTML='<span class="smart-ok">✅ 已保存：'+parts.map(esc).join(' · ')+'</span>';
      toast('已保存 '+parts.length+' 项','ok');
      pushNow(); refreshCurrent();
      setTimeout(closeEditor, 1200);
    } else {
      $('#smartResult').innerHTML='<span class="smart-warn">⚠️ 未识别到内容，调整说法再试</span>';
    }
  });
}
window.smartSave=smartSave;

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
  const date=EDIT_DATE, track=EDITOR_TRACK;
  const prev=await dbGet(date);
  const e = prev ? JSON.parse(JSON.stringify(prev)) : blankEntry(date);
  const val=id=>{ const el=document.getElementById(id); return el?el.value.trim():undefined; };
  const num=id=>{ const v=val(id); return v===''||v===undefined?null:+v; };
  e.date=date; e.updatedAt=Date.now();
  if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};

  // 只读取当前编辑器中实际存在的 DOM 字段，其余保持原值
  if(track==='mood'){
    e.mood={ v:EDITMOOD_V, note:val('moodNote')||'' };
    e.note=val('freeNote')||'';
    e.photos=EDITOR_PHOTOS.length?EDITOR_PHOTOS:undefined;
    e._ts.mood=Date.now();
  }
  if(track==='work'){
    e.work={ hours:num('workH'), tasks:(val('workT')||'').split(/[,，]/).map(s=>s.trim()).filter(Boolean), summary:val('workSum')||'' };
    e._ts.work=Date.now();
  }
  if(track==='exercise'){
    e.exercise=EDITOR_EX.filter(x=>x.min>0).map(x=>({type:x.type,min:+x.min||0,note:x.note||''}));
    e._ts.exercise=Date.now();
  }
  if(track==='drink'){
    // 如果表单里有未加入的酒，先加入列表
    const formAmt=parseFloat(document.getElementById('drinkAmt')?.value||'0');
    const formUnit=document.getElementById('drinkUnit')?.value||'';
    if(formAmt>0 && formUnit){ addDrinkToList(); }
    // 保存列表
    const dWho=val('drinkWho')||'';
    if(window._drinkList.length){
      e.drinks=window._drinkList;
      e.drinkWho=dWho;
      delete e.drink;
    } else {
      e.drinks=[];
      e.drinkWho=dWho;
      delete e.drink;
    }
    e._ts.life=Date.now();
    window._drinkList=[];
  }
  if(track==='life'){
    if(val('sleepH')!==undefined) e.sleep={ h:num('sleepH'), q:EDITSLEEP_Q };
    e.diet={ breakfast:val('dietB')||'', lunch:val('dietL')||'', dinner:val('dietD')||'', snacks:val('dietS')||'', water:+val('dietW')||0, note:val('dietN')||'' };
    if(val('weight')!==undefined) e.weight=num('weight');
    if(val('drinkL')!==undefined){ const lv=drinkInputToLiang(val('drinkL')); if(!isNaN(lv) && lv>0){ const ds=getDrinks(e); let bj=ds.find(d=>d.type==='白酒'); if(bj){ bj.liang=lv; bj.amount=lv; } else { ds.push({liang:lv, type:'白酒', amount:lv, unit:'两', note:'白酒'}); } e.drinks=ds; delete e.drink; } }
    e._ts.life=Date.now();
  }

  if(!hasContent(e)){ if(prev){ await dbDel(date); toast('已清空当日','ok'); } else toast('尚无内容','err'); }
  else { await dbPut(e); toast('已保存','ok'); }
  closeEditor(); pushNow(); refreshCurrent();
}
async function deleteEditor(){
  if(!EDIT_DATE) return;
  const track=EDITOR_TRACK;
  if(track==='smart'){ await dbDel(EDIT_DATE); toast('已删除当日','ok'); closeEditor(); pushNow(); refreshCurrent(); return; }
  const e=await dbGet(EDIT_DATE);
  if(!e){ toast('当日无内容','err'); closeEditor(); return; }
  if(track==='mood'){ e.mood={v:null,note:''}; e.note=''; e.photos=undefined; e._ts=e._ts||{}; e._ts.mood=Date.now(); }
  if(track==='work'){ e.work={hours:null,tasks:[],summary:''}; e._ts=e._ts||{}; e._ts.work=Date.now(); }
  if(track==='exercise'){ e.exercise=[]; e._ts=e._ts||{}; e._ts.exercise=Date.now(); }
  if(track==='drink'){ e.drinks=[]; e.drinkWho=''; delete e.drink; e._ts=e._ts||{}; e._ts.life=Date.now(); }
  if(track==='life'){ e.sleep={h:null,q:null}; e.diet={breakfast:'',lunch:'',dinner:'',snacks:'',water:0,note:''}; e.drinks=[]; e.drinkWho=''; delete e.drink; e.weight=null; e._ts=e._ts||{}; e._ts.life=Date.now(); }
  e.updatedAt=Date.now(); if(!e._ts) e._ts={mood:0,work:0,exercise:0,life:0};
  if(hasContent(e)){ await dbPut(e); toast(`已清除${TRACK_NAMES[track]}内容`,'ok'); }
  else { await dbDel(EDIT_DATE); toast('当日已无内容，记录已清空','ok'); }
  closeEditor(); pushNow(); refreshCurrent();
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
  const monthTerms=termsInMonth(y,m+1);
  for(let i=0;i<dow;i++) cells+='<div class="cal-cell empty"></div>';
  for(let d=1;d<=lastD;d++){ const ds=`${y}-${pad2(m+1)}-${pad2(d)}`; const e=all[ds]; const me=MOOD.find(o=>o[1]==''+(e?.mood?.v));
    const hol=holidayFor(m+1,d); const term=monthTerms[d]; const isFuture=ds>todayYMD();
    const mc=e?.mood?.v!=null?MOOD_COLOR[e.mood.v]:'';
    const hasD=drinkVal(e)>0;
    cells+=`<div class="cal-cell ${ds===todayYMD()?'today':''} ${e&&hasContent(e)?'has':''} ${hol||term?'is-hol':''} ${isFuture?'future':''}" ${mc?`style="background:linear-gradient(160deg,${mc}22,${mc}08)"`:''} ${isFuture?'':'onclick="openEditor(\''+ds+'\')"'} ${hol||term?`title="${hol||term}"`:''}>
      <span class="dnum">${d}${hasD?'<i class="drink-dot" title="有喝酒"></i>':''}</span>${me?`<span class="mood-e">${me[0]}</span>`:''}${hol||term?`<span class="cal-hol">${hol||term}</span>`:''}${e&&hasContent(e)?'<span class="fill-dot"></span>':''}</div>`; }
  // 本月节日列表
  let holList='';
  for(let d=1;d<=lastD;d++){ const h=holidayFor(m+1,d)||monthTerms[d]; if(h){ const ds=`${y}-${pad2(m+1)}-${pad2(d)}`; const wk=['日','一','二','三','四','五','六'][new Date(y,m,d).getDay()]; holList+=`<div class="hol-item ${ds===todayYMD()?'today':''}"><span class="hol-date">${pad2(m+1)}/${pad2(d)} 周${wk}</span><span class="hol-name">${h}</span></div>`; } }
  const ymLabel=`${y}年 ${m+1}月`;
  root.innerHTML=`
    <div class="cal-head">
      <div class="cal-nav"><button onclick="histShift(-1)">‹</button></div>
      <h3>${ymLabel}</h3>
      <div class="cal-nav"><button onclick="histShift(1)">›</button> <button onclick="histToday()" title="今天" style="font-size:14px">●</button></div>
    </div>
    <div class="search-bar"><input type="text" id="histSearch" placeholder="🔍 搜索笔记、工作、运动、饮食…" value="${esc(STATE.histSearch||'')}" oninput="doHistSearch(this.value)"></div>
    <div id="searchResults"></div>
    <div id="calContent">
    <div class="card" style="padding:14px">
      <div class="cal-grid">${['一','二','三','四','五','六','日'].map(w=>`<div class="cal-dow">${w}</div>`).join('')}${cells}</div>
      <div class="cal-legend"><span><i style="background:var(--sage)"></i>有记录</span><span><i style="background:var(--gold)"></i>喝酒</span><span><i style="background:var(--clay)"></i>今天</span></div>
    </div>
    ${holList?`<div class="card" style="margin-top:14px"><div class="section-title">📅 本月节日</div><div class="hol-list">${holList}</div></div>`:''}
    <div class="card" style="margin-top:14px">
      <div class="section-title">🔥 ${y} 年记录热力图</div>
      <div class="year-heat" id="yearHeat"></div>
      <div class="legend" style="margin-top:10px"><i class="loc" style="background:var(--bg2)"></i>无 <i class="loc" style="background:#e9d9c8"></i>少 <i class="loc" style="background:#d2875a"></i>中 <i class="loc" style="background:var(--clay)"></i>多 · 有心情按心情色显示</div>
      <div style="font-size:12px;color:var(--muted);margin-top:6px;text-align:center">点击任意日期可编辑当日记录</div>
    </div>
    </div>`;
  const box=$('#yearHeat'); if(box) box.innerHTML=yearHeatHtml(y, all);
  if(STATE.histSearch) doHistSearch(STATE.histSearch, all);
}
function histShift(n){ let m=STATE.histMonth+n, y=STATE.histYear; if(m<0){m=11;y--;} if(m>11){m=0;y++;} STATE.histMonth=m; STATE.histYear=y; renderHistory(); }
function histToday(){ const d=new Date(); STATE.histYear=d.getFullYear(); STATE.histMonth=d.getMonth(); renderHistory(); }
async function doHistSearch(q, allMap){
  STATE.histSearch=q;
  const box=$('#searchResults'); const cal=$('#calContent');
  if(!q||!q.trim()){ if(box) box.innerHTML=''; if(cal) cal.style.display=''; return; }
  if(!allMap) allMap=await dbAllMap();
  const ql=q.trim().toLowerCase();
  const hits=[];
  for(const [ds,e] of Object.entries(allMap)){
    if(!hasContent(e)) continue;
    const fields=[e.mood?.note, e.note, e.work?.summary, ...(e.work?.tasks||[]), ...(e.exercise||[]).map(x=>x.type+' '+(x.note||'')), e.diet?.note, e.diet?.breakfast, e.diet?.lunch, e.diet?.dinner].filter(Boolean);
    const text=fields.join(' ').toLowerCase();
    if(text.includes(ql)){
      let snippet=fields.find(f=>f.toLowerCase().includes(ql))||'';
      if(snippet.length>50) snippet=snippet.slice(0,50)+'…';
      hits.push({ds, snippet});
    }
  }
  hits.sort((a,b)=>a.ds<b.ds?1:-1);
  if(cal) cal.style.display='none';
  if(box) box.innerHTML=hits.length?`<div class="card"><div class="section-title">搜索结果（${hits.length}条）</div><div class="search-list">${hits.map(h=>`<div class="search-item" onclick="openEditor('${h.ds}')"><span class="search-date">${h.ds}</span><span class="search-snippet">${esc(h.snippet)}</span></div>`).join('')}</div></div>`:'<div class="card"><div class="section-title">未找到匹配记录</div></div>';
}
function yearHeatHtml(y, all){
  const start=new Date(y,0,1); const dowS=start.getDay()===0?6:start.getDay()-1;
  const real=[];
  for(let mo=0; mo<12; mo++){ const ld=new Date(y,mo+1,0).getDate(); for(let dd=1;dd<=ld;dd++) real.push(`${y}-${pad2(mo+1)}-${pad2(dd)}`); }
  const lead=[...Array(dowS).fill(null), ...real];
  // 月份标签：每列对应一周,在月初位置标注月份
  let monthLabels='';
  let lastMonth=-1;
  lead.forEach((ds,i)=>{ if(ds){ const mo=+ds.slice(5,7)-1; if(mo!==lastMonth && i%7===0){ monthLabels+=`<span class="heat-ml" style="grid-column:${Math.floor(i/7)+1}">${mo+1}月</span>`; lastMonth=mo; } else if(mo!==lastMonth && i%7!==0){ monthLabels+=`<span class="heat-ml" style="grid-column:${Math.floor(i/7)+2}">${mo+1}月</span>`; lastMonth=mo; } } });
  let html=monthLabels;
  lead.forEach(ds=>{
    if(ds===null){ html+='<div class="heat-c"></div>'; return; }
    const e=all[ds]; let lvl=0, moodColor='', moodEmoji='', tip=ds;
    if(e && hasContent(e)){
      let n=0;
      if(e.mood?.v!=null){n++; moodEmoji=MOOD.find(o=>o[1]==''+e.mood.v)?.[0]||''; moodColor=MOOD_COLOR[e.mood.v]||'';}
      if(e.sleep?.h!=null)n++; if(e.work?.hours||e.work?.summary)n++; if(e.exercise?.length)n++;
      if(e.diet&&(e.diet.breakfast||e.diet.lunch||e.diet.dinner))n++; if(e.weight)n++; if(e.note)n++;
      lvl=n>=5?4:n>=3?3:n>=1?2:0;
      // tooltip
      const parts=[];
      if(moodEmoji)parts.push(moodEmoji);
      const ds_text=drinkText(e); if(ds_text)parts.push(`🍺${ds_text}`);
      if(e.sleep?.h!=null)parts.push(`睡${e.sleep.h}h`);
      if(e.work?.hours)parts.push(`工作${e.work.h}h`);
      if(e.exercise?.length)parts.push(`运动${e.exercise.length}项`);
      tip=`${ds} ${parts.join(' · ')}`;
    }
    const isToday=ds===todayYMD();
    const isFuture=ds>todayYMD();
    const style=moodColor?`style="background:${moodColor};opacity:${0.4+lvl*0.15}"`:'';
    html+=`<div class="heat-c ${lvl?'l'+lvl:''} ${isToday?'today':''} ${isFuture?'future':''}" ${style} title="${esc(tip)}" onclick="openEditor('${ds}')"></div>`;
  });
  // 统计
  const logged=Object.values(all).filter(e=>e.date&&e.date.startsWith(String(y))&&hasContent(e)).length;
  const total=real.length;
  html=`<div class="heat-stats">📊 ${y}年已记录 <b>${logged}</b>/${total}天 · ${logged>0?Math.round(logged/total*100)+'%':'尚未开始'}</div>`+html;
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
    const iw=isoWeek(start);
    return {start,end,label:`${iw.year}年 第${iw.week}周`, sub:`${ymd(start)} ~ ${ymd(end)}`, type:'day'};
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
  const workTotal=r1(inRange.reduce((s,e)=>s+(+e.work?.hours||0),0));
  const exDays=inRange.filter(e=>(e.exercise||[]).length).length;
  const exMin=inRange.reduce((s,e)=>s+e.exercise.reduce((a,x)=>a+(+x.min||0),0),0);
  const drinkTotal=r1(inRange.reduce((s,e)=>s+drinkVal(e),0));
  const drinkDays=inRange.filter(e=>drinkVal(e)>0).length;
  const drinkRows=inRange.filter(e=>drinkVal(e)>0).map(e=>({date:e.date,liang:drinkVal(e)})).sort((a,b)=>b.date.localeCompare(a.date));
  const maxLi=drinkRows.reduce((m,r)=>Math.max(m,r.liang),0);
  const weightVals=inRange.filter(e=>e.weight).map(e=>({d:e.date,w:e.weight}));
  const streak=computeStreak(all);
  const buckets=bucketize(inRange, R);
  const moodDist=[1,2,3,4,5].map(v=>inRange.filter(e=>e.mood?.v===v).length);
  const sleepQDist=[1,2,3,4,5].map(v=>inRange.filter(e=>e.sleep?.q===v).length);
  const exByType={}; inRange.forEach(e=>(e.exercise||[]).forEach(x=>exByType[x.type]=(exByType[x.type]||0)+(+x.min||0)));
  const moodAvgStr = moodDesc(moodAvg);

  root.innerHTML=`
    <div class="search-bar" style="margin-bottom:14px"><input type="text" id="globalSearch" placeholder="🔍 搜索所有记录..." oninput="doSearch(this.value)" style="width:100%"></div>
    <div id="searchResults"></div>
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
      ${kpi('工作时长', r1(workTotal), '小时', workTotal?'':'muted')}
      ${kpi('运动天数', exDays, `天/${exMin}分`, exDays?'kpi-accent':'muted')}
      ${kpi('喝酒', r1(drinkTotal/LIANG_JIN), `斤/${drinkDays}天`, drinkTotal?'kpi-accent':'muted')}
      ${kpi('连续记录', streak, '天', streak?'kpi-accent':'muted')}
    </div>
    ${periodSummary(R, inRange, all)}
    <div class="card" style="margin-top:14px">
      <div class="section-title">${bucketLabel(R)} · 工作时长（小时）</div>
      <div class="chart">${barChart(buckets.map(b=>({l:b.label,v:b.work})),'h')}</div>
    </div>
    <div class="card">
      <div class="section-title">${bucketLabel(R)} · 心情趋势</div>
      <div class="chart">${lineChart(buckets.map(b=>({l:b.label,v:b.mood})), '#c2553b','心情')}</div>
    </div>
    <div class="card">
      <div class="section-title">${bucketLabel(R)} · 运动时长（分钟）</div>
      <div class="chart">${barChart(buckets.map(b=>({l:b.label,v:b.ex})),'min')}</div>
    </div>
    <div class="card">
      <div class="section-title">${bucketLabel(R)} · 喝酒（斤）</div>
      ${drinkTotal?`<div class="chart">${barChart(buckets.map(b=>({l:b.label,v:r1((b.drink||0)/LIANG_JIN)})),'斤')}</div>`:'<div class="note-empty">这段时间还没有喝酒记录</div>'}
    </div>
    ${drinkRows.length?`<div class="card">
      <div class="section-title">喝酒明细 · 几月几号 几两</div>
      <div class="drink-list">${drinkRows.map(r=>{ const e=all[r.date]; const who=(e&&(e.drinkWho||(e.drink&&e.drink.who)||''))||''; return `<div class="drink-edit-row"><span class="dl-date">${Number(r.date.slice(5,7))}月${Number(r.date.slice(8,10))}日 周${'日一二三四五六'[new Date(r.date+'T00:00:00').getDay()]}</span><span class="dl-bar"><i style="width:${Math.max(6,Math.round(r.liang/maxLi*100))}%"></i></span><span class="dl-val">${drinkText(e)}${who?' · '+esc(who):''}</span></div>`; }).join('')}</div>
      <div class="drink-total">合计 <b>${r1(drinkTotal/LIANG_JIN)}</b> 斤<span class="dt-sub">（${drinkTotal} 两）</span> · ${drinkDays} 天有喝 · 最多一天 ${maxLi} 两</div>
    </div>`:''}
    ${drinkBuddy(inRange)}
    <div class="card">
      <div class="section-title">运动类型分布</div>
      <div class="chart">${donut(exByType)}</div>
    </div>
    <div class="card">
      <div class="section-title">心情分布</div>
      <div class="chart">${moodBars(moodDist)}</div>
    </div>
    ${sleepQDist.some(v=>v)?`<div class="card"><div class="section-title">睡眠质量分布</div><div class="chart">${barChart(['差','中','良','好','优'].map((l,i)=>({l,v:sleepQDist[i]})),'天')}</div></div>`:''}
    ${lifeInsights(inRange)}
    ${weightVals.length>=2?`<div class="card"><div class="section-title">体重变化</div><div class="chart">${lineChart(weightVals.map(v=>({l:v.d.slice(5),v:v.w})), '#5b7a83','kg')}</div>
      <div class="small muted" style="margin-top:6px">${weightVals[0].w} → ${weightVals.at(-1).w} kg （${(weightVals.at(-1).w-weightVals[0].w>=0?'+':'')+(weightVals.at(-1).w-weightVals[0].w).toFixed(1)}）</div></div>`:''}
    ${yearHeatmap(all)}
    ${yearReport(all)}
  `;
}
/* 全文搜索 */
let _searchTimer=null;
async function doSearch(q){
  clearTimeout(_searchTimer); _searchTimer=setTimeout(async()=>{
    const box=$('#searchResults'); if(!q||q.trim().length<2){ box.innerHTML=''; return; }
    const all=await dbAllMap(); const kw=q.trim().toLowerCase();
    const hits=Object.values(all).filter(e=>{
      const fields=[e.mood?.note,e.note,e.work?.summary,e.diet?.note,(e.drinkWho||(e.drink&&e.drink.who)||''),drinkText(e),e.work?.tasks,JSON.stringify(e.diet||{}),e.tags].join(' ').toLowerCase();
      return fields.includes(kw);
    }).sort((a,b)=>b.date.localeCompare(a.date));
    box.innerHTML=hits.length?hits.slice(0,30).map(e=>{
      const me=MOOD.find(o=>o[1]==''+(e.mood?.v)); const snip=(e.mood?.note||e.note||e.work?.summary||e.diet?.note||'').slice(0,60);
      return `<div class="search-hit" onclick="openEditor('${e.date}')"><span class="sh-date">${e.date}</span>${me?`<span class="sh-mood">${me[0]}</span>`:''}<span class="sh-snip">${esc(snip)}${snip.length>=60?'…':''}</span></div>`;
    }).join(''):`<div class="note-empty">没有找到包含"${esc(q)}"的记录</div>`;
  },250);
}
/* 年度热力图 */
function yearHeatmap(all){
  const y=new Date().getFullYear(); const days=[];
  const jan1=new Date(y,0,1); const dec31=new Date(y,11,31);
  const total=Math.round((dec31-jan1)/86400000)+1;
  let logged=0;
  for(let i=0;i<total;i++){
    const d=new Date(jan1); d.setDate(d.getDate()+i);
    const ds=ymd(d); const e=all[ds];
    const has=e&&hasContent(e);
    if(has) logged++;
    days.push({ds,has,dow:d.getDay()});
  }
  // weekday columns, week rows (like GitHub)
  const weekdays='一二三四五六日';
  let html='<div class="card"><div class="section-title">📅 '+y+'年记录热力图（'+logged+'/'+total+'天）</div><div class="heat-wrap"><div class="heat-dows">'+weekdays.split('').map(w=>`<span class="heat-dow">${w}</span>`).join('')+'</div><div class="heat-grid">';
  days.forEach(d=>{
    const isFuture=d.ds>todayYMD();
    const cls=d.has?'heat-on':isFuture?'heat-future':'heat-off';
    html+=`<span class="heat-c ${cls}" title="${d.ds}" onclick="openEditor('${d.ds}')"></span>`;
  });
  html+='</div></div></div>';
  return html;
}
/* 周/月小结 */
function periodSummary(R, entries, all){
  if(entries.length===0) return '';
  const p=R.label;
  const logged=entries.length;
  const moodAvg=avg(entries.map(e=>e.mood?.v).filter(v=>v!=null));
  const me=moodAvg!=null?MOOD.find(o=>o[1]==''+Math.round(moodAvg)):null;
  const workTotal=r1(entries.reduce((s,e)=>s+(+e.work?.hours||0),0));
  const exEntries=entries.filter(e=>(e.exercise||[]).length);
  const exDays=exEntries.length;
  const exMin=entries.reduce((s,e)=>s+e.exercise.reduce((a,x)=>a+(+x.min||0),0),0);
  const exTypes={}; entries.forEach(e=>(e.exercise||[]).forEach(x=>exTypes[x.type]=(exTypes[x.type]||0)+1));
  const topEx=Object.entries(exTypes).sort((a,b)=>b[1]-a[1])[0];
  const drinkTotal=r1(entries.reduce((s,e)=>s+drinkVal(e),0));
  const drinkDays=entries.filter(e=>drinkVal(e)>0).length;
  const sleepAvg=avg(entries.map(e=>e.sleep?.h).filter(v=>v!=null));
  const wVals=entries.filter(e=>e.weight).map(e=>({d:e.date,w:e.weight})).sort((a,b)=>a.d.localeCompare(b.d));
  // 上期对比
  const prevR=periodRange(STATE.stat.period, STATE.stat.off-1);
  const prevEntries=Object.values(all).filter(e=>{const d=parseYMD(e.date);return d>=prevR.start&&d<=prevR.end&&hasContent(e);});
  const prevMood=prevEntries.length?avg(prevEntries.map(e=>e.mood?.v).filter(v=>v!=null)):null;
  const prevWork=prevEntries.length?r1(prevEntries.reduce((s,e)=>s+(+e.work?.hours||0),0)):0;
  let lines=[];
  // 记录天数
  lines.push(`${p}共记录 <b>${logged}</b> 天`);
  // 心情
  if(moodAvg!=null){
    let s=`平均心情 <b>${me?me[0]+' '+me[2]:'—'}</b>（${moodAvg.toFixed(1)}分）`;
    if(prevMood!=null){ const diff=moodAvg-prevMood; s+=diff>0.2?`，比上期↑${diff.toFixed(1)}`:diff<-0.2?`，比上期↓${(-diff).toFixed(1)}`:'，与上期持平'; }
    lines.push(s);
  }
  // 工作
  if(workTotal>0){ let s=`工作合计 <b>${workTotal}</b> 小时`; if(prevWork>0){ const d=workTotal-prevWork; s+=d>0?`，比上期多${d}h`:d<0?`，比上期少${-d}h`:''; } lines.push(s); }
  // 运动
  if(exDays>0) lines.push(`运动 <b>${exDays}</b> 天共 <b>${exMin}</b> 分钟${topEx?`，以${EX_TYPES[+topEx[0]]||topEx[0]}为主`:''}`);
  // 睡眠
  if(sleepAvg!=null) lines.push(`平均睡眠 <b>${sleepAvg.toFixed(1)}</b> 小时`);
  // 喝酒
  if(drinkTotal>0) lines.push(`喝酒 <b>${drinkDays}</b> 天共 <b>${r1(drinkTotal/LIANG_JIN)}</b> 斤${drinkDays>=3?'，注意控制':''}`);
  else lines.push(`未饮酒 🎉`);
  // 体重
  if(wVals.length>=2){ const diff=wVals.at(-1).w-wVals[0].w; lines.push(`体重 <b>${wVals[0].w}</b>→<b>${wVals.at(-1).w}</b> kg（${diff>=0?'+':''}${diff.toFixed(1)}）`); }
  return `<div class="card summary-card" style="margin-top:14px"><div class="section-title">📋 ${p}小结</div><div class="summary-text">${lines.map(l=>`<p>${l}</p>`).join('')}</div></div>`;
}

/* 年度报告 */
function yearReport(all){
  const y=new Date().getFullYear(); const entries=Object.values(all).filter(e=>{ const d=parseYMD(e.date); return d.getFullYear()===y&&hasContent(e); }).sort((a,b)=>a.date.localeCompare(b.date));
  if(entries.length<3) return '';
  const logged=entries.length;
  const moodAvg=avg(entries.map(e=>e.mood?.v).filter(v=>v!=null));
  const moodTop=entries.reduce((acc,e)=>{ if(e.mood?.v) acc[e.mood.v]=(acc[e.mood.v]||0)+1; return acc; },{});
  const topMood=Object.entries(moodTop).sort((a,b)=>b[1]-a[1])[0];
  const workTotal=r1(entries.reduce((s,e)=>s+(+e.work?.hours||0),0));
  const exMin=entries.reduce((s,e)=>s+e.exercise.reduce((a,x)=>a+(+x.min||0),0),0);
  const drinkTotal=r1(entries.reduce((s,e)=>s+drinkVal(e),0));
  const drinkDays=entries.filter(e=>drinkVal(e)>0).length;
  const wVals=entries.filter(e=>e.weight).map(e=>({d:e.date,w:e.weight}));
  const streak=computeStreak(all);
  const firstDate=entries[0].date;
  const me=topMood?MOOD.find(o=>o[1]==topMood[0]):null;
  const cards=[
    {icon:'📝',big:logged+'天',small:'有记录的日子'},
    {icon:me?me[0]:'😐',big:me?me[2]:'—',small:'最常出现的心情'+(topMood?` · ${topMood[1]}次`:'')},
    {icon:'💼',big:workTotal+'h',small:'工作总时长'},
    {icon:'🏃',big:exMin+'min',small:'运动总时长'},
    {icon:'🍺',big:drinkTotal>0?r1(drinkTotal/LIANG_JIN)+'斤':'0',small:drinkTotal>0?`${drinkDays}天有喝`:'未饮酒'},
    {icon:'🔥',big:streak+'天',small:'最长连续记录'},
  ];
  if(wVals.length>=2){ cards.push({icon:'⚖️',big:wVals[0].w+'→'+wVals.at(-1).w+'kg',small:'体重变化'}); }
  return `<div class="card year-report">
    <div class="section-title">📊 ${y}年度报告</div>
    <div class="yr-sub">从 ${firstDate.slice(5).replace('-','/')} 到今天</div>
    <div class="yr-grid">${cards.map(c=>`<div class="yr-cell"><div class="yr-ico">${c.icon}</div><div class="yr-big">${c.big}</div><div class="yr-small">${c.small}</div></div>`).join('')}</div>
    ${drinkTotal>0?`<div class="yr-tip">${drinkDays}天喝了${r1(drinkTotal/LIANG_JIN)}斤，${drinkDays>logged*0.3?'喝酒频率有点高，注意控制':'控制得还不错 👍'}</div>`:''}
  </div>`;
}
/* 习惯打卡 */
function habitCard(date){
  if(!SET.habits||!SET.habits.length) return '';
  const log=SET.habitLog||{};
  const now=new Date(); const y=now.getFullYear(); const m=now.getMonth();
  const stats=SET.habits.map((h,i)=>{
    let monCount=0, curStreak=0;
    let cur=parseYMD(date);
    while(log[ymd(cur)+'_'+i]){ curStreak++; cur=addDaysD(cur,-1); }
    const md=new Date(y,m,1); const me=new Date(y,m+1,0);
    for(let d=new Date(md); d<=me && d<=now; d.setDate(d.getDate()+1)){
      if(log[ymd(d)+'_'+i]) monCount++;
    }
    return {monCount, curStreak};
  });
  const totalChecks=stats.reduce((s,st)=>s+st.monCount,0);
  return `<div class="card habit-card"><div class="section-title">✅ 习惯打卡 <span class="habit-sum">本月 ${totalChecks}次</span></div>
    ${SET.habits.map((h,i)=>{
      const key=date+'_'+i; const done=log[key];
      const st=stats[i]||{};
      return `<div class="habit-row" onclick="toggleHabit(${i},'${date}')"><span class="habit-check ${done?'on':''}">${done?'✓':''}</span><span class="habit-name">${esc(h)}</span><span class="habit-meta">本月${st.monCount||0}次${(st.curStreak||0)>1?' · 连'+st.curStreak+'天':''}</span></div>`;
    }).join('')}
  </div>`;
}
function toggleHabit(i,date){
  const key=date+'_'+i; if(!SET.habitLog) SET.habitLog={};
  if(SET.habitLog[key]) delete SET.habitLog[key]; else SET.habitLog[key]=1;
  saveSet(); renderToday(); doSync({forcePush:true,toast:false});
}
function habitStreak(i,date,log){
  let n=0; let cur=parseYMD(date);
  while(log[ymd(cur)+'_'+i]){ n++; cur=addDaysD(cur,-1); }
  return n;
}
function setPeriod(p){ STATE.stat.period=p; STATE.stat.off=0; renderStats(); }
function shiftPeriod(n){ STATE.stat.off+=n; renderStats(); }
function kpi(k,v,u,cls){ return `<div class="stat"><div class="k">${k}</div><div class="v ${cls||''}">${v}<span class="u">${u||''}</span></div></div>`; }
function bucketLabel(R){ return R.type==='day'?'每日':R.type==='week'?'按周':'按月'; }
function computeStreak(all){
  let streak=0; let cur=todayYMD();
  if(!all[cur]||!hasContent(all[cur])) cur=addDays(cur,-1);
  while(all[cur]&&hasContent(all[cur])){ streak++; cur=addDays(cur,-1); }
  return streak;
}
function lifeInsights(arr){
  const withMood=arr.filter(e=>e.mood?.v!=null);
  if(withMood.length<4) return '';
  const rows=[];
  // 睡眠 vs 心情
  const goodSleep=withMood.filter(e=>e.sleep?.h>=7), poorSleep=withMood.filter(e=>e.sleep?.h!=null&&e.sleep.h<6);
  if(goodSleep.length>=2&&poorSleep.length>=2){
    const g=avg(goodSleep.map(e=>e.mood.v)), p=avg(poorSleep.map(e=>e.mood.v));
    if(Math.abs(g-p)>=0.3) rows.push(`睡眠≥7h的日子平均心情 <b>${g.toFixed(1)}</b>，不足6h的日子 <b>${p.toFixed(1)}</b>`);
  }
  // 运动 vs 心情
  const exMood=withMood.filter(e=>e.exercise?.length), noExMood=withMood.filter(e=>!e.exercise?.length);
  if(exMood.length>=2&&noExMood.length>=2){
    const e=avg(exMood.map(x=>x.mood.v)), n=avg(noExMood.map(x=>x.mood.v));
    if(Math.abs(e-n)>=0.3) rows.push(`运动的日子平均心情 <b>${e.toFixed(1)}</b>，未运动的日子 <b>${n.toFixed(1)}</b>`);
  }
  if(!rows.length) return '';
  return `<div class="card insight"><div class="section-title">💡 生活洞察</div>${rows.map(r=>`<div class="insight-row">${r}</div>`).join('')}</div>`;
}
function bucketize(inRange, R){
  const buckets=[];
  const dn = arr => r1(arr.reduce((s,e)=>s+drinkVal(e),0));
  if(R.type==='day'){
    let d=new Date(R.start);
    while(d<=R.end){ const ds=ymd(d); const day=inRange.filter(e=>e.date===ds);
      buckets.push({label:`${d.getMonth()+1}/${d.getDate()}`, work:day.reduce((s,e)=>s+(+e.work?.hours||0),0), mood:avgMood(day), ex:sumEx(day), drink:dn(day), date:ds}); d=addDaysD(d,1); }
  } else if(R.type==='week'){
    let d=new Date(R.start);
    while(d<=R.end){ const we=addDaysD(d,6); const wk=inRange.filter(e=>{const x=parseYMD(e.date);return x>=d&&x<=we;});
      const wn=isoWeek(d).week;
      buckets.push({label:`${d.getMonth()+1}/${d.getDate()}`, work:wk.reduce((s,e)=>s+(+e.work?.hours||0),0), mood:avgMood(wk), ex:sumEx(wk), drink:dn(wk)}); d=addDaysD(d,7); }
  } else {
    let d=new Date(R.start);
    while(d<=R.end){ const me=new Date(d.getFullYear(),d.getMonth()+1,0); const mo=inRange.filter(e=>{const x=parseYMD(e.date);return x>=d&&x<=me;});
      buckets.push({label:`${d.getMonth()+1}月`, work:mo.reduce((s,e)=>s+(+e.work?.hours||0),0), mood:avgMood(mo), ex:sumEx(mo), drink:dn(mo)}); d=new Date(d.getFullYear(),d.getMonth()+1,1); }
  }
  return buckets;
}
function sumEx(arr){ return arr.reduce((s,e)=>s+(e.exercise||[]).reduce((a,x)=>a+(+x.min||0),0),0); }
function avgMood(arr){ return arr.length?avg(arr.map(e=>e.mood?.v).filter(v=>v!=null)):null; }
function moodDesc(v){
  if(v==null) return '—';
  const r=Math.round(v), cl=MOOD[r-1];
  let s=`${cl[0]} ${cl[2]} <span class="mood-num">${v.toFixed(1)}</span>`;
  if(v<r-0.25 && r>1) s+=`<span class="mood-lean">偏${MOOD[r-2][2]}</span>`;
  else if(v>r+0.25 && r<5) s+=`<span class="mood-lean">偏${MOOD[r][2]}</span>`;
  return s;
}

/* 图表（纯 SVG，统一风格） */
function barChart(data, unit){
  const vals=data.map(d=>d.v||0);
  const max=Math.max(1,...vals);
  const n=data.length, W=720, H=140, padL=26, padR=14, padT=20, padB=24;
  const innerW=W-padL-padR, innerH=H-padT-padB, slot=innerW/n, bw=Math.min(34,slot*0.5);
  const grid=[0,.5,1].map(t=>{ const y=padT+(1-t)*innerH; return `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e0d6c0" stroke-dasharray="2 3"/><text x="${padL-6}" y="${y+3}" text-anchor="end" font-size="9" fill="#b3a489">${r1(max*t)}</text>`; }).join('');
  let bars='';
  data.forEach((d,i)=>{ const v=d.v||0;
    const x=padL+i*slot+(slot-bw)/2;
    if(v>0){ const h=Math.max(3,(v/max)*innerH), y=padT+innerH-h;
      bars+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="url(#bg)"/><text x="${(x+bw/2).toFixed(1)}" y="${(y-5).toFixed(1)}" text-anchor="middle" font-size="10" fill="#5a4f44" font-family="Georgia,serif">${v}</text>`;
    } else { bars+=`<circle cx="${(x+bw/2).toFixed(1)}" cy="${(padT+innerH).toFixed(1)}" r="1.5" fill="#d0c4ae"/>`; }
    bars+=`<text x="${(x+bw/2).toFixed(1)}" y="${(H-7).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#9a8d78" font-family="serif">${esc(d.l)}</text>`;
  });
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c8614a"/><stop offset="100%" stop-color="#a8442f"/></linearGradient></defs>${grid}${bars}</svg>`;
}
function lineChart(data, color='#c2553b', unit){
  const nonNull=data.map(d=>d.v).filter(v=>v!=null);
  if(nonNull.length<2) return `<div class="note-empty">数据不足，待积累更多记录后展示趋势</div>`;
  const min=Math.min(...nonNull), max=Math.max(...nonNull); const span=(max-min)||1;
  const W=720,H=160,pad=30; const n=data.length;
  const X=i=>pad+i*((W-2*pad)/Math.max(1,n-1));
  const Y=v=>v==null?null:(H-pad-((v-min)/span)*(H-2*pad));
  let path='',dots='',area='',started=false;
  data.forEach((d,i)=>{ const y=Y(d.v); if(y==null){started=false;return;}
    path+=`${started?'L':'M'}${X(i).toFixed(1)} ${y.toFixed(1)} `; started=true;
    dots+=`<circle cx="${X(i).toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#fbf7ee" stroke="${color}" stroke-width="2"/>`; });
  const firstPt=data.findIndex(d=>d.v!=null);
  const lastPt=n-1-[...data].reverse().findIndex(d=>d.v!=null);
  if(firstPt>=0&&lastPt>firstPt){ area=`M${X(firstPt).toFixed(1)} ${(H-pad).toFixed(1)} `+path.trim()+` L${X(lastPt).toFixed(1)} ${(H-pad).toFixed(1)} Z`; }
  const isMood=unit==='心情';
  const fmtVal=v=> isMood ? (MOOD[Math.round(v)-1]?.[0]||'')+(MOOD[Math.round(v)-1]?.[2]||'') : v.toFixed(1);
  const grid=[0,0.5,1].map(t=>{ const y=pad+t*(H-2*pad); const val=(min+t*span); return `<line x1="${pad}" y1="${y}" x2="${W-pad}" y2="${y}" stroke="#e0d6c0" stroke-dasharray="2 3"/><text x="${pad-8}" y="${y+3}" text-anchor="end" font-size="9.5" fill="#b3a489">${fmtVal(val)}</text>`; }).join('');
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity="0.15"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><g class="grid">${grid}</g><path d="${area}" fill="url(#lg)"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>
    <div class="legend"><i class="loc" style="background:${color}"></i>${unit||'心情'} 趋势 · ${data[0].l} ~ ${data.at(-1).l}</div>`;
}
function donut(data){
  const entries=Object.entries(data).filter(([,v])=>v>0);
  if(!entries.length) return `<div class="note-empty">暂无运动记录</div>`;
  const total=entries.reduce((s,[,v])=>s+v,0);
  const colors=['#c2553b','#6b8e6b','#e0a93b','#3f5e8c','#9b6b9e','#d2875a','#5b7a83','#a8442f','#c2a07a','#8a7b66'];
  let segs=''; entries.forEach(([k,v],i)=>{ const c=colors[i%colors.length]; const a0=entries.slice(0,i).reduce((s,[,x])=>s+x,0)/total*360; const a1=(a0+v/total*360);
    segs+=arcPath(60,60,48,a0,a1,c); });
  return `<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120">${segs}<circle cx="60" cy="60" r="28" fill="#fbf7ee"/><text x="60" y="57" text-anchor="middle" font-size="16" font-family="Georgia,serif" fill="#2b2622">${total}</text><text x="60" y="71" text-anchor="middle" font-size="8" fill="#9a8d78">分钟</text></svg>
    <div class="donut-legend">${entries.map(([k,v],i)=>`<div><i class="loc" style="background:${colors[i%colors.length]}"></i>${esc(k)} <b>${v}</b>分 <span class="muted">(${Math.round(v/total*100)}%)</span></div>`).join('')}</div></div>`;
}
function arcPath(cx,cy,r,a0,a1,fill){
  if(a1-a0>=359.999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  const p=(a)=>{ const rad=(a-90)*Math.PI/180; return [cx+r*Math.cos(rad), cy+r*Math.sin(rad)]; };
  const [x0,y0]=p(a0),[x1,y1]=p(a1); const large=a1-a0>180?1:0;
  return `<path d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" fill="${fill}"/>`;
}
function moodBars(dist){
  const max=Math.max(1,...dist);
  const colors=['#9a8d78','#c2a07a','#d2c5a8','#e0a93b','#c2553b'];
  return `<div class="mood-bars">${dist.map((v,i)=>`<div class="mb"><span class="mb-v">${v||''}</span><div class="mb-c" style="height:${Math.round((v/max)*72)}px;background:linear-gradient(180deg,${colors[i]},${colors[i]}77)"></div><span class="mb-l">${MOOD[i][0]} ${MOOD[i][2]}</span></div>`).join('')}</div>`;
}

/* ===========================================================
   设置
   =========================================================== */
function renderSettings(){
  ANNIV_CAL='solar';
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
      <div class="section-title">纪念日倒数</div>
      <p class="small muted" style="margin:-6px 0 12px">添加生日、结婚纪念日等，今日页会显示倒数天数。农历生日按农历月日算，每年自动换算。</p>
      ${(SET.anniv||[]).map((a,i)=>{
        let disp=a.date;
        if(a.cal==='lunar'){ const [yy,mm,dd]=a.date.split('-').map(Number); disp=LU_MONTHS[mm-1]+LU_DAYS[dd-1]; }
        return `<div class="setting-row"><div><div class="k">${esc(a.name)} <span class="chip ${a.cal==='lunar'?'on':''}" style="margin-left:4px;font-size:10px">${a.cal==='lunar'?'农历':'阳历'}</span></div><div class="d">${disp}</div></div><button class="btn danger" onclick="delAnniv(${i})">删除</button></div>`;
      }).join('')}
      <div class="row" style="margin-top:8px;gap:8px">
        <div class="field" style="flex:1"><span class="label">名称</span><input type="text" id="annivName" placeholder="如 生日"></div>
      </div>
      <div class="row" style="gap:8px;align-items:flex-end">
        <div class="field" style="flex:0 0 7em"><span class="label">年</span><input type="number" id="annivYr" placeholder="1988" min="1900" max="2100" inputmode="numeric" style="width:100%;box-sizing:border-box"></div>
        <div class="field" style="flex:1"><span class="label">月</span><select id="annivMo"></select></div>
        <div class="field" style="flex:1"><span class="label">日</span><select id="annivDy"></select></div>
      </div>
      <div class="field"><span class="label">历法</span>
        <div class="seg-bar" style="margin-bottom:8px">
          <div class="seg on" id="segSolar" onclick="setAnnivCal('solar')">阳历</div>
          <div class="seg" id="segLunar" onclick="setAnnivCal('lunar')">农历</div>
        </div>
        <div class="small muted" id="annivHint">阳历：直接输入公历日期。农历：输入公历日期表示对应的农历月日（如选3月15日 = 农历三月十五）。</div>
      </div>
      <button class="btn primary" onclick="addAnniv()">添加</button>
    </div>
    <div class="card">
      <div class="section-title">✅ 习惯打卡</div>
      <p class="small muted" style="margin:-6px 0 12px">添加想养成的习惯，今日页每天打勾，自动算连续天数。</p>
      ${(SET.habits||[]).map((h,i)=>`<div class="setting-row"><div><div class="k">${esc(h)}</div></div><button class="btn danger" onclick="delHabit(${i})">删除</button></div>`).join('')}
      <div class="row" style="margin-top:8px;gap:8px">
        <div class="field" style="flex:1"><input type="text" id="habitName" placeholder="如 看书/冥想/早起" onkeypress="if(event.key==='Enter')addHabit()"></div>
        <button class="btn primary" onclick="addHabit()">添加</button>
      </div>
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
      <p class="small muted">生活志 LifeLog · 数据存于你的私有 GitHub 仓库，本地浏览器仅作缓存。清除浏览数据后重新打开会自动从 GitHub 拉取全部记录。</p>
      <div style="margin-top:10px"><button class="btn danger" onclick="clearLocal()">清空本地数据</button></div>
    </div>
  `;
  setAnnivCal('solar');
}
async function saveSync(){
  SET.sync.owner=$('#s_owner').value.trim(); SET.sync.repo=$('#s_repo').value.trim();
  SET.sync.branch=$('#s_branch').value.trim()||'main'; SET.sync.path=$('#s_path').value.trim()||'data/lifelog.json';
  const tok=$('#s_token').value.trim();
  if(tok){ /* 有令牌输入 → 加密后存储 */
    const pwd=sessionStorage.getItem('lf_pwd')||'';
    if(pwd){ SET.sync.token=tok; SET.sync._tokenEnc=await encryptToken(tok, pwd); }
    else{ toast('请先解锁后再配置同步','err'); return; }
  } else { SET.sync.token=''; SET.sync._tokenEnc=''; }
  saveSet(); toast('已保存配置（令牌已加密存储）','ok'); renderSettings();
  await doSync({toast:true});
}
async function testSync(){
  const inp={ owner:$('#s_owner')?.value.trim()||'', repo:$('#s_repo')?.value.trim()||'', token:$('#s_token')?.value.trim()||'' };
  if(!inp.owner||!inp.repo){ toast('请填写 GitHub 用户名和仓库名','err'); return; }
  if(!inp.token){ toast('请填写访问令牌（PAT）','err'); return; }
  toast('正在测试同步…','ok');
  await saveSync();
  try{
    const {data,sha}=await remoteGet();
    toast('同步成功！'+(data?('远端有 '+Object.keys(data.entries||{}).length+' 天数据'):'远端暂无数据，下次记录会自动上传'),'ok');
    setSyncDot('ok'); $('#syncBtn').title='已同步';
  }catch(e){ setSyncDot('err'); toast('同步失败：'+e.message,'err'); }
}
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
let ANNIV_CAL='solar';
function setAnnivCal(v){ ANNIV_CAL=v; document.getElementById('segSolar').classList.toggle('on', v==='solar'); document.getElementById('segLunar').classList.toggle('on', v==='lunar');
  const mo=$('#annivMo'), dy=$('#annivDy'); if(!mo||!dy) return;
  if(v==='lunar'){ mo.innerHTML=LU_MONTHS.map((n,i)=>`<option value="${i+1}">${n}</option>`).join(''); dy.innerHTML=LU_DAYS.map((n,i)=>`<option value="${i+1}">${n}</option>`).join(''); }
  else{ mo.innerHTML=Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1}月</option>`).join(''); dy.innerHTML=Array.from({length:31},(_,i)=>`<option value="${i+1}">${i+1}日</option>`).join(''); }
  const h=document.getElementById('annivHint'); if(h) h.textContent=v==='lunar'?'农历：选农历月日，年份用于算周年。倒计时按每年农历换算对应公历。':'阳历：直接选年月日，每年固定这一天倒数。'; }
function addAnniv(){
  const name=$('#annivName').value.trim(), yr=$('#annivYr').value.trim(), mo=$('#annivMo').value, dy=$('#annivDy').value;
  if(!name||!yr||!mo||!dy){ toast('请填写名称和日期','err'); return; }
  if(!SET.anniv) SET.anniv=[];
  SET.anniv.push({name, date:`${yr}-${String(mo).padStart(2,'0')}-${String(dy).padStart(2,'0')}`, cal: ANNIV_CAL}); saveSet(); toast('已添加纪念日','ok'); renderSettings(); doSync({forcePush:true,toast:false});
}
function delAnniv(i){ SET.anniv.splice(i,1); saveSet(); renderSettings(); doSync({forcePush:true,toast:false}); }
function addHabit(){ const v=$('#habitName').value.trim(); if(!v){ toast('请输入习惯名称','err'); return; } if(!SET.habits) SET.habits=[]; SET.habits.push(v); saveSet(); toast('已添加习惯','ok'); renderSettings(); doSync({forcePush:true,toast:false}); }
function delHabit(i){ SET.habits.splice(i,1); saveSet(); renderSettings(); doSync({forcePush:true,toast:false}); }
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
  const passHash=GLOBAL_PASS||SET.pass;
  if(passHash && !sessionStorage.getItem('lf_unlocked')){ showLock(passHash); return; }
  /* 已解锁（同标签页刷新）：用 sessionStorage 中的密码恢复令牌 */
  if(sessionStorage.getItem('lf_unlocked') && sessionStorage.getItem('lf_pwd')){
    if(SET.sync._tokenEnc){
      SET.sync.token=await decryptToken(SET.sync._tokenEnc, sessionStorage.getItem('lf_pwd'));
    } else if(SET.sync._migrateToken){
      /* 兼容迁移：将旧版明文令牌加密存储 */
      SET.sync.token=SET.sync._migrateToken;
      SET.sync._tokenEnc=await encryptToken(SET.sync._migrateToken, sessionStorage.getItem('lf_pwd'));
      delete SET.sync._migrateToken;
      saveSet();
    }
  }
  startApp();
}
async function startApp(){
  _unlocked=true;
  const d=new Date();
  $('#todayLabel').textContent=`${d.getFullYear()}年 · ${cnNum(d.getMonth()+1)}月`;
  // Service Worker 已在 index.html 中注册，负责缓存管理和更新
  // GitHub 是数据源头：先拉取，再渲染
  if(syncConfigured()){
    setSyncDot('syncing'); $('#syncBtn').title='从 GitHub 拉取数据中…';
    $('#view-today').innerHTML='<div class="note-empty">正在从 GitHub 拉取数据…</div>';
    try{ await doSync({toast:false}); }
    catch(e){ $('#view-today').innerHTML='<div class="note-empty">同步失败：'+esc(e.message)+'<br>请检查网络后刷新重试</div>'; }
  }
  setView('today'); setSyncDot(syncConfigured()?'ok':'off');
  // 后台同步：页面可见时 + 每3分钟
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden && syncConfigured() && !syncBusy) doSync({toast:true}).then(()=>{ if(STATE.view==='today') renderToday(); }); });
  setInterval(()=>{ if(!document.hidden && syncConfigured() && !syncBusy) doSync({toast:false}).then(()=>{ if(STATE.view==='today') renderToday(); }); }, 180000);
}
let _unlocked=false;
/* 访问密码锁 */
async function showLock(passHash){
  passHash=passHash||GLOBAL_PASS||SET.pass;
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
      if(h===passHash){
        sessionStorage.setItem('lf_unlocked','1'); sessionStorage.setItem('lf_pwd',v); _passAttempts=0;
        /* 用密码解密令牌到内存，或迁移旧版明文令牌 */
        if(SET.sync._tokenEnc){ SET.sync.token=await decryptToken(SET.sync._tokenEnc, v); }
        else if(SET.sync._migrateToken){ SET.sync.token=SET.sync._migrateToken; SET.sync._tokenEnc=await encryptToken(SET.sync._migrateToken, v); delete SET.sync._migrateToken; saveSet(); }
        el.remove(); _unlocked=true; await startApp();
      }
      else { _passAttempts++; $('#lockErr').textContent=_passAttempts>=5?'错误次数过多，请30秒后再试':'密码不正确'; $('#lockInput').select();
        if(_passAttempts>=5){ $('#lockInput').disabled=true; $('#lockBtn').disabled=true; setTimeout(()=>{ $('#lockInput').disabled=false; $('#lockBtn').disabled=false; _passAttempts=0; },30000); }
      }
    };
    $('#lockBtn').addEventListener('click',go);
    $('#lockInput').addEventListener('keydown',e=>{ if(e.key==='Enter') go(); });
  }
  el.style.display='flex'; setTimeout(()=>$('#lockInput')?.focus(),100);
}
window.addEventListener('DOMContentLoaded', init);
