/* Petra Daily Activity Tracker: the app (My day, Team monitor, Roster).
   It talks to its data through window.claude.use('db') and use('user'), which js/backend.js
   provides on top of Supabase (or the browser, in demo mode). backend.js loads this file
   only after someone has signed in. */
{
const $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const add=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const today=()=>iso(new Date());
const monday=s=>add(s,-((parse(s).getDay()+6)%7));
const fday=(s,o)=>parse(s).toLocaleDateString('en-GB',o||{weekday:'long',day:'numeric',month:'long'});
const ftime=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const nowHM=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ICON={
  call:'<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  email:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  visit:'<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>'};
const LABEL={call:'Call',email:'Email',visit:'Site visit'};
const WHO={call:'Who did you call?',email:'Who did you email?',visit:'Who did you meet?'};
const MIN=60, FIELDS=['summary','outcomes','next'];
const blank=()=>({acts:[],summary:'',outcomes:'',next:'',sentAt:0,late:false});

let db=null,U=null,uid=null,admin=false,ro=false,canWrite=true,live=false;
let day=blank(),dayDate=today(),dayReady=false,unsubDay=null,dayTimer=0,textTimer=0;
let mine={},parentOk=false,parentExists=false;
let team={},names={},sched={},mySched={},schedReady=false,schedExists=new Set(),editing=null,removing=null;
let TG={};   // daily targets per person on duty days: {email:{call,email,visit}}
const tgt=(id,k)=>TG[id]?.[k]??null;
const vt=(n,t,past)=>t==null?String(n):`<span class="${n>=t?'hit':past?'low':''}">${n}</span><small>/${t}</small>`;
let teamDate=today(),weekStart=monday(today()),selUid=null,lastToday=today(),viewAs=null;
let dayDocs={},daySubs={},subsDate=null;
const sid=()=>viewAs||uid,staffMode=()=>!admin||!!viewAs;
const SHIFT={office:'Office',field:'Field / site visits',remote:'Remote',off:'Off',leave:'Leave'};
const ONDUTY=new Set(['office','field','remote']);
const entryOf=(id,d)=>(admin?sched[id]?.days:(id===uid?mySched:null))?.[d]||null;
const isDuty=(id,d)=>ONDUTY.has(entryOf(id,d)?.type);
const hrs=e=>e?.start?e.start+(e.end?'–'+e.end:''):'';
let chain=Promise.resolve();

function setSaved(t,err){const e=$('#saved');e.textContent=t;e.classList.toggle('err',!!err)}
function note(t){const e=$('#note');e.textContent=t;e.hidden=!t}
const queue=fn=>chain=chain.then(fn).catch(e=>{console.error(e);setSaved(e?.code==='quota_exceeded'?'Storage is full. Ask the page owner to clear old data.':'Couldn’t save. Check your connection and try again.',true)});
const ready=()=>live&&canWrite&&dayReady&&parentOk&&!viewAs;
const counts=acts=>{const c={call:0,email:0,visit:0};for(const a of acts)if(a.type in c)c[a.type]++;return c};
const nm=id=>names[id]||(id===uid?'You':'Team member');
const actLi=(a,person,del)=>`<li><time>${esc(a.time)}</time><span class="ic ${a.type in ICON?a.type:'call'}">${ICON[a.type]||''}</span><div>${person?`<span class="who">${esc(person)}</span>`:''}<b>${esc(LABEL[a.type]||'Activity')}${a.who?' · '+esc(a.who):''}</b>${a.where?`<div class="m">${esc(a.where)}</div>`:''}<div class="m">${esc(a.purpose)}</div>${a.outcome?`<p>${esc(a.outcome)}</p>`:''}</div>${del||'<span></span>'}</li>`;
const histSrc=()=>viewAs?(team[viewAs]?.days||{}):mine;
const curType=()=>document.querySelector('input[name=atype]:checked')?.value||'call';

function statusOf(s,duty,date){
  if(s?.sent)return['sent',(s.late?'Sent late ':'Sent ')+ftime(s.sent)];
  if(s&&((s.c||0)+(s.e||0)+(s.v||0)>0||s.len>0))return['prog','In progress'];
  if(!duty)return['off','Off duty'];
  return date<today()?['miss','Missed']:['none','Not started'];
}

/* ---------- My day ---------- */
function renderDay(){
  const c=counts(day.acts),isToday=dayDate===today(),locked=!!day.sentAt,ok=ready();
  $('#d-title').textContent=isToday?'Today':(dayDate<today()?'Catching up':'Upcoming');
  $('#d-date').textContent=fday(dayDate,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('#d-back').hidden=isToday;
  const en=entryOf(sid(),dayDate),duty=isDuty(sid(),dayDate),dp=$('#d-duty');
  dp.hidden=!schedReady||!uid;dp.className='pill '+(duty?'duty':'off');
  dp.textContent=duty?`On duty · ${SHIFT[en.type]}${hrs(en)?' · '+hrs(en):''}`:(en?SHIFT[en.type]||'Not scheduled':'Not scheduled for this day');
  $('#d-tasks').hidden=!en?.tasks;$('#d-tasks').textContent=en?.tasks?'Assignments: '+en.tasks:'';
  for(const k in c)$('#n-'+k).innerHTML=vt(c[k],duty?tgt(sid(),k):null,false);
  $('#n-tnote').hidden=!(duty&&TG[sid()]);
  $('#n-status').textContent=locked?(day.late?'Sent late ':'Sent ')+ftime(day.sentAt):(day.acts.length||day.summary?'In progress':'Not started');
  const list=[...day.acts].sort((a,b)=>String(a.time).localeCompare(String(b.time)));
  $('#acts').innerHTML=list.length?list.map(a=>actLi(a,'',locked||!ok?'':`<button class="x" data-del="${esc(a.id)}" aria-label="Remove this activity">×</button>`)).join(''):'<li class="empty">Nothing logged yet for this day.</li>';
  for(const f of FIELDS){const el=$('#r-'+f);if(document.activeElement!==el)el.value=day[f]||'';el.disabled=locked||!ok}
  for(const e of document.querySelectorAll('#logform input,#logform select,#logform textarea,#logform button'))e.disabled=locked||!ok;
  $('#gate').hidden=locked;$('#sentbox').hidden=!locked;
  if(locked)$('#sent-t').textContent=`Report sent${day.late?' late':''} on ${fday(iso(new Date(day.sentAt)),{weekday:'short',day:'numeric',month:'short'})} at ${ftime(day.sentAt)}. This day is now locked.`;
  updateGate();renderHist();
}
function updateGate(){
  const n=day.acts.length,len=$('#r-summary').value.trim().length;
  $('#ck-acts').classList.toggle('ok',n>0);
  $('#ck-acts-t').textContent=n?`${n} ${n==1?'activity':'activities'} logged`:'Log at least one activity';
  $('#ck-rep').classList.toggle('ok',len>=MIN);
  $('#ck-rep-t').textContent=len>=MIN?'Summary written':`Write your summary (${len}/${MIN} characters)`;
  $('#send').disabled=!(n>0&&len>=MIN&&ready()&&!day.sentAt);
}
function renderHist(){
  const t=today();let h='';
  for(let i=13;i>=0;i--){const d=add(t,-i),duty=isDuty(sid(),d),[k,txt]=statusOf(histSrc()[d],duty,d);
    h+=`<button class="k-${k}${d===dayDate?' cur':''}" data-day="${d}" title="${esc(fday(d)+': '+txt)}" aria-label="${esc(fday(d)+': '+txt)}"><span>${esc(fday(d,{weekday:'short'}))}</span><b>${parse(d).getDate()}</b><i class="bar"></i></button>`}
  $('#hist').innerHTML=h;
}
function openDay(date){
  unsubDay?.();unsubDay=null;clearTimeout(dayTimer);clearTimeout(textTimer);textTimer=0;
  dayDate=date;dayReady=false;day=blank();renderDay();
  if(!db||!uid||(admin&&!viewAs))return;
  dayTimer=setTimeout(()=>{if(!dayReady)note('Your saved log can’t be reached yet. It will appear once the connection returns.')},10000);
  unsubDay=db.doc(`logs/${sid()}/days/${date}`).onSnapshot(s=>{
    const d=s.exists?s.data():{},next={...blank(),...d,acts:Array.isArray(d.acts)?d.acts:[]};
    for(const f of FIELDS)if(document.activeElement===$('#r-'+f)||textTimer)next[f]=day[f];
    day=next;
    if(!s.metadata.fromCache&&!dayReady){dayReady=true;clearTimeout(dayTimer);note(canWrite||viewAs?'':$('#note').textContent)}
    renderDay();
  },()=>{clearTimeout(dayTimer);note('Your log couldn’t load. Reopen the page to try again.')});
}
function persist(){
  if(!ready())return;
  const date=dayDate,body=JSON.parse(JSON.stringify(day)),c=counts(day.acts);
  const sum={c:c.call,e:c.email,v:c.visit,len:(day.summary||'').trim().length,sent:day.sentAt||0,late:!!day.late};
  mine={...mine,[date]:sum};setSaved('Saving…');
  queue(async()=>{
    await db.doc(`logs/${uid}/days/${date}`).set(body);
    const p=db.doc('logs/'+uid);
    if(parentExists)await p.update({days:{[date]:sum},u:Date.now()});
    else{await p.set({days:{...mine,[date]:sum},u:Date.now()});parentExists=true}
    setSaved(body.sentAt?'Report sent.':'Saved at '+ftime(Date.now()));
  });
  renderHist();
}
function pickType(t){const r=$('#at-'+t);if(r)r.checked=true;syncType()}
function syncType(){const t=curType();$('#f-where').hidden=t!=='visit';$('#who-l').textContent=WHO[t]}

$('#logform').addEventListener('submit',e=>{
  e.preventDefault();if(day.sentAt||!ready())return;
  const type=curType(),who=$('#a-who').value.trim(),where=$('#a-where').value.trim();
  if(!who){$('#formmsg').textContent='Add who you contacted.';$('#a-who').focus();return}
  if(type==='visit'&&!where){$('#formmsg').textContent='Add where the visit took place.';$('#a-where').focus();return}
  $('#formmsg').textContent='';
  day.acts=[...day.acts,{id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),type,time:$('#a-time').value||nowHM(),who,where:type==='visit'?where:'',purpose:$('#a-purpose').value,outcome:$('#a-outcome').value.trim(),at:Date.now()}];
  for(const i of['a-who','a-where','a-outcome'])$('#'+i).value='';
  $('#a-time').value=nowHM();
  persist();renderDay();$('#a-who').focus();
});
$('#acts').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b||day.sentAt||!ready())return;day.acts=day.acts.filter(a=>a.id!==b.dataset.del);persist();renderDay()});
for(const r of document.querySelectorAll('input[name=atype]'))r.addEventListener('change',syncType);
for(const b of document.querySelectorAll('[data-pick]'))b.addEventListener('click',()=>{pickType(b.dataset.pick);$('#a-who').focus()});
for(const f of FIELDS){const el=$('#r-'+f);
  el.addEventListener('input',()=>{day[f]=el.value;updateGate();setSaved('Unsaved changes…');clearTimeout(textTimer);textTimer=setTimeout(()=>{textTimer=0;persist()},1200)});
  el.addEventListener('blur',()=>{if(textTimer){clearTimeout(textTimer);textTimer=0;persist()}});
}
const flush=()=>{if(textTimer){clearTimeout(textTimer);textTimer=0;persist()}};
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});
$('#send').addEventListener('click',()=>{if($('#send').disabled)return;$('#dlg-day').textContent=fday(dayDate);$('#dlg').showModal()});
$('#dlg').addEventListener('close',()=>{
  if($('#dlg').returnValue!=='ok'||day.sentAt||!ready())return;
  for(const f of FIELDS)day[f]=$('#r-'+f).value;
  clearTimeout(textTimer);textTimer=0;
  day.sentAt=Date.now();day.late=dayDate<today();persist();renderDay();
});
$('#hist').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(b&&b.dataset.day!==dayDate)openDay(b.dataset.day)});
$('#d-back').addEventListener('click',()=>openDay(today()));

/* ---------- Team monitor ---------- */
function teamRows(d){
  const ids=[...new Set([...Object.keys(team),...Object.keys(sched)])];
  return ids.map(id=>{const s=team[id]?.days?.[d],du=isDuty(id,d);return{id,s,duty:du,shift:entryOf(id,d),st:statusOf(s,du,d),name:nm(id)}})
    .filter(r=>r.duty||r.s||r.id in sched).sort((a,b)=>(b.duty-a.duty)||a.name.localeCompare(b.name));
}
function renderTeam(){
  if(!admin)return;
  const d=teamDate,rows=teamRows(d);
  renderWeek();fillViewAs();
  $('#t-date').value=d;
  $('#t-title').textContent=d===today()?'Team today':fday(d,{weekday:'long'});
  $('#t-sub').textContent=fday(d,{day:'numeric',month:'long',year:'numeric'});
  const tot=rows.reduce((t,r)=>(t.c+=r.s?.c||0,t.e+=r.s?.e||0,t.v+=r.s?.v||0,t),{c:0,e:0,v:0});
  const onDuty=rows.filter(r=>r.duty),out=onDuty.filter(r=>r.st[0]!=='sent');
  $('#k-sent').textContent=`${onDuty.length-out.length}/${onDuty.length}`;
  const tsum=k=>{const xs=onDuty.map(r=>tgt(r.id,k)).filter(v=>v!=null);return xs.length?xs.reduce((a,b)=>a+b,0):null},past=d<today();
  $('#k-call').innerHTML=vt(tot.c,tsum('call'),past);$('#k-email').innerHTML=vt(tot.e,tsum('email'),past);$('#k-visit').innerHTML=vt(tot.v,tsum('visit'),past);
  $('#outline').textContent=!onDuty.length?'No one has a duty shift on this day. Set shifts in the Roster builder.':out.length?`Still to report: ${out.map(r=>r.name).join(', ')}`:'Everyone on duty has sent their report.';
  if(!rows.length){$('#t-wrap').innerHTML='<div class="empty-state">Nothing logged for this day yet. Staff appear here once they log, or once you give them a shift in the Roster builder.</div>';return}
  $('#t-wrap').innerHTML=`<table class="stack"><thead><tr><th>Name</th><th>Shift</th><th class="n">Calls</th><th class="n">Emails</th><th class="n">Visits</th><th>Report</th><th>Last 7 days</th></tr></thead><tbody>${rows.map(r=>{
    let dots='';for(let i=6;i>=0;i--){const dd=add(d,-i),k=statusOf(team[r.id]?.days?.[dd],isDuty(r.id,dd),dd);dots+=`<i class="k-${k[0]}${i===0?' cur':''}" title="${esc(fday(dd,{weekday:'short',day:'numeric'})+': '+k[1])}"></i>`}
    return`<tr${r.id===selUid?' class="sel"':''}><td><button class="nm" data-uid="${esc(r.id)}">${esc(r.name)}</button></td><td>${r.shift?esc(SHIFT[r.shift.type]||''):'<span class="m">—</span>'}</td><td class="n">${vt(r.s?.c||0,r.duty?tgt(r.id,'call'):null,d<today())}</td><td class="n">${vt(r.s?.e||0,r.duty?tgt(r.id,'email'):null,d<today())}</td><td class="n">${vt(r.s?.v||0,r.duty?tgt(r.id,'visit'):null,d<today())}</td><td><span class="st ${r.st[0]}">${esc(r.st[1])}</span></td><td><div class="dots">${dots}</div></td></tr>`}).join('')}</tbody></table>`;
}
function showDetail(id){selUid=id;renderTeam();renderDetail()}
function renderDetail(){
  const id=selUid,box=$('#detail');if(!id)return;
  const st=statusOf(team[id]?.days?.[teamDate],isDuty(id,teamDate),teamDate),d=dayDocs[id];
  const head=`<h2>${esc(nm(id))}</h2><p class="sub">${esc(fday(teamDate))} · <span class="st ${st[0]}">${esc(st[1])}</span></p>`;
  if(!d){box.innerHTML=head+`<p class="m">${team[id]?.days?.[teamDate]&&!(id in dayDocs)?'Loading…':'Nothing logged on this day.'}</p>`;return}
  const acts=Array.isArray(d.acts)?[...d.acts].sort((a,b)=>String(a.time).localeCompare(String(b.time))):[];
  box.innerHTML=head+`<ul class="acts">${acts.length?acts.map(a=>actLi(a)).join(''):'<li class="empty">No activities logged.</li>'}</ul>
    <div class="rep">${d.sentAt?'':'<p class="m" style="margin-top:16px">Report not sent yet. Showing the current draft.</p>'}
    <h3>Summary</h3><p>${esc(d.summary||'—')}</p><h3>Key outcomes &amp; leads</h3><p>${esc(d.outcomes||'—')}</p><h3>Plan for tomorrow</h3><p>${esc(d.next||'—')}</p></div>`;
}
function syncDaySubs(){
  if(!admin||!db)return;
  if(subsDate!==teamDate){for(const k in daySubs)daySubs[k]();daySubs={};dayDocs={};subsDate=teamDate}
  const d=teamDate;
  for(const id of Object.keys(team).filter(i=>team[i]?.days?.[d]).slice(0,55))
    if(!daySubs[id])daySubs[id]=db.doc(`logs/${id}/days/${d}`).onSnapshot(s=>{if(subsDate!==d)return;dayDocs={...dayDocs,[id]:s.exists?s.data():null};renderLive()},()=>{});
}
function renderLive(){if(!admin)return;renderFeed();renderReports();renderDetail()}
function renderFeed(){
  const ft=$('#f-type').value,fp=$('#f-person').value,ids=Object.keys(dayDocs).filter(i=>dayDocs[i]).sort((a,b)=>nm(a).localeCompare(nm(b)));
  const sel=$('#f-person');
  if(document.activeElement!==sel){sel.innerHTML='<option value="">Everyone</option>'+ids.map(i=>`<option value="${esc(i)}">${esc(nm(i))}</option>`).join('');sel.value=ids.includes(fp)?fp:''}
  const all=[];for(const id of ids)for(const a of(Array.isArray(dayDocs[id].acts)?dayDocs[id].acts:[]))all.push({a,id});
  $('#feed-n').textContent=all.length?`(${all.length})`:'';
  const list=all.filter(x=>(!ft||x.a.type===ft)&&(!sel.value||x.id===sel.value)).sort((x,y)=>String(y.a.time).localeCompare(String(x.a.time)));
  $('#feed').innerHTML=list.length?list.map(x=>actLi(x.a,nm(x.id))).join(''):`<li class="empty">${all.length?'No activities match these filters.':'No activities logged on this day yet.'}</li>`;
}
function renderReports(){
  const ids=Object.keys(dayDocs).filter(i=>dayDocs[i]&&(dayDocs[i].sentAt||(dayDocs[i].summary||'').trim()));
  ids.sort((a,b)=>{const x=dayDocs[a].sentAt||9e15,y=dayDocs[b].sentAt||9e15;return x-y||nm(a).localeCompare(nm(b))});
  const sent=ids.filter(i=>dayDocs[i].sentAt).length;$('#rep-n').textContent=`(${sent})`;
  const missing=teamRows(teamDate).filter(r=>r.duty&&r.st[0]!=='sent').map(r=>r.name);
  $('#rep-missing').textContent=missing.length?`No report sent yet: ${missing.join(', ')}.`:'';
  $('#reports').innerHTML=ids.length?ids.map(i=>{const d=dayDocs[i],c=counts(Array.isArray(d.acts)?d.acts:[]);
    return`<article class="repc${d.sentAt?'':' draft'}"><header><h3>${esc(nm(i))}</h3><span class="st ${d.sentAt?'sent':'prog'}">${d.sentAt?(d.late?'Sent late ':'Sent ')+ftime(d.sentAt):'Draft'}</span></header>
      <p class="m" style="margin-top:4px">${c.call} calls · ${c.email} emails · ${c.visit} site visits</p>
      <h4>Summary</h4><p>${esc(d.summary||'—')}</p>${d.outcomes?`<h4>Key outcomes &amp; leads</h4><p>${esc(d.outcomes)}</p>`:''}${d.next?`<h4>Plan for tomorrow</h4><p>${esc(d.next)}</p>`:''}</article>`}).join(''):'<div class="empty-state">No reports written for this day yet.</div>';
}
function renderWeek(){
  const ws=monday(teamDate),days=Array.from({length:7},(_,i)=>add(ws,i)),t=today();
  $('#wk-h').textContent=`Week of ${fday(ws,{day:'numeric',month:'long'})}`;
  const rows=[...new Set([...Object.keys(team),...Object.keys(sched)])].map(id=>{
    const r={id,name:nm(id),c:0,e:0,v:0,tc:null,te:null,tv:null,duty:0,sent:0,late:0,miss:0};
    for(const d of days){const s=team[id]?.days?.[d];r.c+=s?.c||0;r.e+=s?.e||0;r.v+=s?.v||0;if(s?.sent){r.sent++;if(s.late)r.late++}
      if(isDuty(id,d)){r.duty++;if(!s?.sent&&d<t)r.miss++;for(const[k,f]of[['call','tc'],['email','te'],['visit','tv']]){const x=tgt(id,k);if(x!=null)r[f]=(r[f]||0)+x}}}
    r.all=r.c+r.e+r.v;return r}).filter(r=>r.all||r.duty||r.sent||r.id in sched).sort((a,b)=>b.all-a.all||a.name.localeCompare(b.name));
  if(!rows.length){$('#weektab').innerHTML='<div class="empty-state">Nothing recorded this week yet.</div>';return}
  const max=Math.max(1,...rows.map(r=>r.all)),T=rows.reduce((t,r)=>{for(const k of['c','e','v','all','duty','sent','miss'])t[k]+=r[k];return t},{c:0,e:0,v:0,all:0,duty:0,sent:0,miss:0});
  $('#weektab').innerHTML=`<table class="stack"><thead><tr><th>Name</th><th>Activities</th><th class="n">Calls</th><th class="n">Emails</th><th class="n">Visits</th><th class="n">Duty days</th><th class="n">Reports sent</th><th class="n">Missed</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td><div class="wbar"><i style="width:${Math.round(r.all/max*100)}%"></i><b>${r.all}</b></div></td><td class="n">${vt(r.c,r.tc,days[6]<t)}</td><td class="n">${vt(r.e,r.te,days[6]<t)}</td><td class="n">${vt(r.v,r.tv,days[6]<t)}</td><td class="n">${r.duty}</td><td class="n">${r.sent}${r.late?` <span class="m">(${r.late} late)</span>`:''}</td><td class="n">${r.miss?`<span class="st miss">${r.miss}</span>`:'0'}</td></tr>`).join('')}
    <tr class="tot"><td>Team</td><td>${T.all}</td><td class="n">${T.c}</td><td class="n">${T.e}</td><td class="n">${T.v}</td><td class="n">${T.duty}</td><td class="n">${T.sent}</td><td class="n">${T.miss}</td></tr></tbody></table>`;
}
function setTeamDate(d){teamDate=d;syncDaySubs();renderTeam();renderLive()}
$('#t-wrap').addEventListener('click',e=>{const b=e.target.closest('[data-uid]');if(b)showDetail(b.dataset.uid)});
$('#f-type').addEventListener('change',renderFeed);$('#f-person').addEventListener('change',renderFeed);
for(const b of document.querySelectorAll('[data-jump]'))b.addEventListener('click',()=>document.getElementById(b.dataset.jump).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
$('#t-prev').addEventListener('click',()=>setTeamDate(add(teamDate,-1)));
$('#t-next').addEventListener('click',()=>setTeamDate(add(teamDate,1)));
$('#t-today').addEventListener('click',()=>setTeamDate(today()));
$('#t-date').addEventListener('change',e=>{if(e.target.value)setTeamDate(e.target.value)});
$('#t-copy').addEventListener('click',async()=>{
  const d=teamDate,rows=teamRows(d),tot=rows.reduce((t,r)=>(t.c+=r.s?.c||0,t.e+=r.s?.e||0,t.v+=r.s?.v||0,t),{c:0,e:0,v:0});
  const txt=[`Tracker Homes Unit: team activity, ${fday(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}`,`Reports sent: ${$('#k-sent').textContent} on duty`,`Calls ${tot.c} · Emails ${tot.e} · Site visits ${tot.v}`,'',...rows.map(r=>{const f=(n,k)=>{const x=r.duty?tgt(r.id,k):null;return x==null?n:`${n}/${x}`};return`- ${r.name}: ${r.st[1]} (${f(r.s?.c||0,'call')} calls, ${f(r.s?.e||0,'email')} emails, ${f(r.s?.v||0,'visit')} visits)`}),'',$('#outline').textContent].join('\n');
  try{await navigator.clipboard.writeText(txt);$('#t-copy').textContent='Copied'}catch{$('#t-copy').textContent='Copy blocked'}
  setTimeout(()=>$('#t-copy').textContent='Copy summary',1800);
});

/* ---------- Roster ---------- */
const weekDays=()=>Array.from({length:7},(_,i)=>add(weekStart,i));
function renderRoster(){
  $('#w-title').textContent=`Week of ${fday(weekStart,{weekday:'long',day:'numeric',month:'long'})}`;
  $('#w-copy').hidden=staffMode()||ro;$('#w-addm').hidden=true;
  staffMode()?renderMine():renderBuilder();
}
function renderBuilder(){
  const days=weekDays(),ids=Object.keys(sched).sort((a,b)=>nm(a).localeCompare(nm(b)));
  if(!ids.length){$('#w-body').innerHTML='<div class="empty-state" style="margin-top:28px">No staff accounts yet. Add your team as described in START-HERE.md; they appear here automatically. Then click a day to set each person’s shift.</div>';return}
  const head=days.map(d=>`<th class="${d===today()?'today':''}">${esc(fday(d,{weekday:'short',day:'numeric',month:'short'}))}</th>`).join('');
  const rows=ids.map(id=>`<tr><td><b>${esc(nm(id))}</b></td>${days.map(d=>{const e=entryOf(id,d),lab=fday(d)+', '+nm(id);
    return`<td><button ${ro?'aria-disabled="true" ':''}class="cell t-${e?esc(e.type):'none'}" data-cell="${esc(id)}" data-d="${d}" aria-label="${esc((e?'Edit ':'Set ')+'shift for '+lab)}"><b>${e?esc(SHIFT[e.type]||''):ro?'Not set':'+ Set shift'}</b>${hrs(e)?`<span>${esc(hrs(e))}</span>`:''}${e?.tasks?`<span class="tk">${esc(e.tasks)}</span>`:''}</button></td>`}).join('')}</tr>`).join('');
  const cov=days.map(d=>`<td>${ids.filter(id=>isDuty(id,d)).length}</td>`).join('');
  $('#w-body').innerHTML=`<div class="scroll" style="padding-top:28px"><table class="rt"><thead><tr><th>Team member</th>${head}</tr></thead><tbody>${rows}<tr class="cov"><td>On duty</td>${cov}</tr></tbody></table></div>
    <div class="legend"><span><i style="background:var(--navy)"></i>Office</span><span><i style="background:var(--orange)"></i>Field / site visits</span><span><i style="background:var(--sky)"></i>Remote</span><span><i style="background:#5E5E5E"></i>Leave</span><span><i style="background:transparent;border:1px solid var(--line)"></i>Off</span></div>
    <p class="m">Office, Field and Remote count as on duty: those people are expected to send a report that day. Each person sees only their own row.</p>`;
}
function renderMine(){
  let h='',n=0;
  const src=admin?(sched[sid()]?.days||{}):mySched;
  for(const d of weekDays()){const e=src[d]||null;if(ONDUTY.has(e?.type))n++;
    h+=`<div class="dayc${d===today()?' today':''}"><h3>${esc(fday(d,{weekday:'long',day:'numeric',month:'short'}))}</h3><span class="shift t-${e?esc(e.type):'none'}">${e?esc(SHIFT[e.type]||''):'Not scheduled'}</span>${hrs(e)?`<p class="m" style="margin:8px 0 0">${esc(hrs(e))}</p>`:''}${e?.tasks?`<p class="tasks">${esc(e.tasks)}</p>`:''}</div>`}
  $('#w-body').innerHTML=`<div class="week">${h}</div><p class="m">${!uid?'Sign in to see your schedule.':n?`You are on duty ${n} day${n>1?'s':''} this week.`:'No duty days set for you this week yet.'}</p>`;
}
function saveSched(id,patch){
  if(!admin||ro||!schedReady||!live||!Object.keys(patch).length)return;
  const cur=sched[id]||{},days={...(cur.days||{})};
  for(const k in patch)patch[k]?days[k]=patch[k]:delete days[k];
  sched={...sched,[id]:{...cur,days}};
  const exists=schedExists.has(id);schedExists.add(id);
  queue(async()=>{const r=db.doc('sched/'+id);exists?await r.update({days:patch,u:Date.now()}):await r.set({days,u:Date.now()})});
  renderRoster();renderTeam();
}
$('#w-body').addEventListener('click',e=>{
  if(ro)return;
  const c=e.target.closest('[data-cell]'),rm=e.target.closest('[data-rmm]');
  if(c){const id=c.dataset.cell,d=c.dataset.d,en=entryOf(id,d)||{type:'office',start:'08:00',end:'17:00',tasks:''};
    editing={id,d};$('#s-h').textContent=nm(id);$('#s-sub').textContent=fday(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    for(const r of document.querySelectorAll('input[name=stype]'))r.checked=r.value===en.type;
    $('#s-start').value=en.start||'';$('#s-end').value=en.end||'';$('#s-tasks').value=en.tasks||'';$('#s-rep').checked=false;
    $('#sdlg').showModal()}
  if(rm){removing=rm.dataset.rmm;$('#c-txt').textContent=`${nm(removing)} will be taken off the roster and lose all their scheduled shifts. Their activity logs are kept.`;$('#cdlg').showModal()}
});
$('#sdlg').addEventListener('close',()=>{
  const v=$('#sdlg').returnValue;if(!editing||v==='cancel'||!v){editing=null;return}
  const{id,d}=editing;editing=null;
  const en=v==='clear'?null:{type:document.querySelector('input[name=stype]:checked')?.value||'office',start:$('#s-start').value,end:$('#s-end').value,tasks:$('#s-tasks').value.trim()};
  if(en&&!ONDUTY.has(en.type)){en.start='';en.end=''}
  const patch={};
  if($('#s-rep').checked){const m=monday(d);for(let i=0;i<5;i++)patch[add(m,i)]=en}else patch[d]=en;
  saveSched(id,patch);
});
$('#cdlg').addEventListener('close',()=>{
  const id=removing;removing=null;if($('#cdlg').returnValue!=='ok'||!id||!admin)return;
  const{[id]:_,...rest}=sched;sched=rest;schedExists.delete(id);
  queue(()=>db.doc('sched/'+id).delete());renderRoster();renderTeam();
});
let searchTimer=0;
async function runSearch(){
  const res=$('#m-res');if(!U)return;
  try{
    const r=await U.search($('#m-search').value.trim()),hits=(Array.isArray(r)?r:(r?.results||r?.hits||[])).filter(h=>h&&h.id&&!(h.id in sched)).slice(0,6);
    for(const h of hits)if(h.name)names[h.id]=h.name;
    res.innerHTML=hits.map(h=>`<button data-addm="${esc(h.id)}">${esc(h.name||h.email||'Unnamed')}</button>`).join('')||'<span class="m" style="color:#fff">No one new found</span>';
  }catch{res.innerHTML='<span class="m" style="color:#fff">Search unavailable</span>'}
}
$('#m-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,250)});
$('#m-search').addEventListener('focus',runSearch);
$('#m-res').addEventListener('click',e=>{
  const b=e.target.closest('[data-addm]');if(!b||!admin||!schedReady||!live)return;const id=b.dataset.addm;
  if(!(id in sched)){sched={...sched,[id]:{days:{}}};schedExists.add(id);queue(()=>db.doc('sched/'+id).set({days:{},u:Date.now()}))}
  $('#m-search').value='';$('#m-res').innerHTML='';renderRoster();renderTeam();
});
$('#w-prev').addEventListener('click',()=>{weekStart=add(weekStart,-7);renderRoster()});
$('#w-next').addEventListener('click',()=>{weekStart=add(weekStart,7);renderRoster()});
$('#w-today').addEventListener('click',()=>{weekStart=monday(today());renderRoster()});
$('#w-copy').addEventListener('click',()=>{for(const id of Object.keys(sched)){const p={};for(const d of weekDays()){const src=entryOf(id,add(d,-7));if(src&&!entryOf(id,d))p[d]={...src}}saveSched(id,p)}});

/* ---------- Names, routing, start ---------- */
async function resolveNames(ids){
  const need=ids.filter(i=>i&&!(i in names));if(!need.length||!U)return;
  for(const i of need)names[i]='';
  try{const r=await U.profiles(need);for(const id of need){const p=Array.isArray(r)?r.find(x=>x?.id===id):r?.[id];names[id]=p?.name||''}}catch{}
  renderTeam();renderRoster();renderLive();
}
function route(){
  let v=location.hash.slice(1),sm=staffMode();
  if(!['day','team','weekly','roster','chat','help'].includes(v))v=sm?'day':'team';
  if((v==='team'||v==='weekly')&&sm)v='day';
  if(v==='day'&&!sm)v='team';
  if(v==='chat'&&ro)v='team';
  for(const k of['day','team','weekly','roster','chat','help']){$('#v-'+k).hidden=k!==v;const a=$('#nav-'+k);k===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}
}
function applyMode(){
  const sm=staffMode();
  $('#nav-team').hidden=sm;$('#nav-weekly').hidden=sm;$('#nav-day').hidden=!sm;
  $('#nav-roster').textContent=sm?'My schedule':ro?'Team roster':'Roster builder';
  $('#w-h1').textContent=sm?'My schedule':ro?'Team roster':'Roster builder';
  $('#w-help').textContent=sm?'Your shifts and assignments, set by your manager. Only you and your manager can see them.':ro?'Each team member’s shifts, hours and assignments, as set by the BDM. View only.':'Set each team member’s shift, hours and assignments for every day. Each person sees only their own schedule, never their colleagues’.';
  const rl=$('#role');rl.hidden=!uid;rl.className='role'+(sm?' staff':'');rl.textContent=sm?'Staff':ro?'Head of Department':'Business Development Manager';
  $('#viewas-w').hidden=!admin;$('#preview').hidden=!viewAs;$('#pv-name').textContent=viewAs?nm(viewAs):'';
  $('#who').textContent=viewAs?nm(viewAs):(names[uid]||'');
  route();renderRoster();
}
function fillViewAs(){
  const sel=$('#viewas');if(!admin||document.activeElement===sel)return;
  const ids=[...new Set([...Object.keys(team),...Object.keys(sched)])].filter(i=>i!==uid).sort((a,b)=>nm(a).localeCompare(nm(b)));
  const html=`<option value="">${ro?'Team dashboard':'BDM dashboard'}</option>`+ids.map(i=>`<option value="${esc(i)}">${esc(nm(i))} (staff view)</option>`).join('');
  if(sel.dataset.h!==html){sel.innerHTML=html;sel.dataset.h=html}
  sel.value=viewAs||'';
}
function setViewAs(id){
  viewAs=id||null;$('#viewas').value=viewAs||'';
  if(viewAs){location.hash='day';openDay(today())}else{unsubDay?.();unsubDay=null;day=blank();location.hash='team'}
  applyMode();renderDay();window.scrollTo(0,0);
}
$('#viewas').addEventListener('change',e=>setViewAs(e.target.value));
$('#pv-exit').addEventListener('click',()=>setViewAs(null));
addEventListener('hashchange',route);
setInterval(()=>{const t=today();if(t!==lastToday){const was=lastToday;lastToday=t;if(dayDate===was&&!textTimer)openDay(t);if(teamDate===was)setTeamDate(t);renderHist()}},60000);

async function start(){
  $('#a-time').value=nowHM();syncType();route();renderDay();renderRoster();
  const C=window.claude;
  if(!C?.use){note('Sign in to log activities.');return}
  [db,U]=await Promise.all([C.use('db'),C.use('user')]);
  if(!db||!U){note('Sign in to log activities and send your report.');return}
  uid=await U.id();
  if(!uid){note('Sign in to log activities and send your report.');return}
  admin=!!(await U.canEdit().catch(()=>false));ro=admin&&!!(await U.readOnly?.().catch(()=>false));
  const cw=await U.can('data.write').catch(()=>null);canWrite=cw!==false;live=true;
  if(!canWrite)note('Your account can’t save changes. Ask your BDM to check your access.');
  try{TG=(await U.targets?.())||{}}catch{TG={}}
  try{const me=await U.me();if(me?.name){names[uid]=me.name;$('#who').textContent=me.name}}catch{}
  applyMode();
  if(admin)db.collection('sched').onSnapshot(s=>{
    sched={};schedExists=new Set();for(const d of s.docs){sched[d.id]=d.data();schedExists.add(d.id)}
    if(!s.metadata.fromCache)schedReady=true;
    resolveNames(Object.keys(sched));renderRoster();renderTeam();renderDay();renderLive();
  },()=>{});
  else db.doc('sched/'+uid).onSnapshot(s=>{
    mySched=s.exists?{...(s.data().days||{})}:{};
    if(!s.metadata.fromCache)schedReady=true;
    renderDay();renderRoster();
  },()=>{});
  if(!admin)db.doc('logs/'+uid).onSnapshot(s=>{
    if(s.exists)mine={...(s.data().days||{})};else if(!parentExists)mine={};
    if(!s.metadata.fromCache){parentExists=parentExists||s.exists;parentOk=true}
    renderDay();
  },()=>note('Your history couldn’t load. Reopen the page to try again.'));
  if(!admin)openDay(today());
  if(admin){
    db.collection('logs').onSnapshot(s=>{
      team={};for(const d of s.docs)team[d.id]=d.data();
      resolveNames(Object.keys(team));syncDaySubs();renderTeam();renderLive();if(viewAs)renderHist();
    },()=>{});
    renderTeam();
  }
}
start();
}
