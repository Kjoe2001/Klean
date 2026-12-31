const INK="#121212",RED="#E5341D",GOLD="#FFC52E",CREAM="#FFF4E0",GREEN="#0F4D33";
// line icons, 24px grid, drawn in currentColor
const ICONS={
 Home:'<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
 Delivery:'<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h5l2-6h3"/><path d="M4 8h7v5H4z"/><path d="M16 6h2l1 5"/>',
 Budget:'<circle cx="12" cy="12" r="9"/><path d="M15.2 8.8a4.4 4.4 0 1 0 0 6.4M12 5.5v13"/>',
 Alerts:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
 Account:'<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-5.5 8-5.5s6.5 1.5 8 5.5"/>',
 Store:'<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5c0 1.5 1.2 2.5 2.7 2.5s2.6-1 2.6-2.5c0 1.5 1.2 2.5 2.7 2.5s2.7-1 2.7-2.5c0 1.5 1.1 2.5 2.6 2.5S20 11 20 9.5"/><path d="M5.5 12v8h13v-8M10 20v-4.5h4V20"/>',
 Location:'<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
 Time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
 Wallet:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M16 12.5h2"/><path d="M3 9h18"/>',
 Bag:'<path d="M5 8h14l-1 12H6z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
 Chat:'<path d="M4 5h16v11H9l-4 4v-4H4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" stroke-width="2.6"/>',
 MoMo:'<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M14 9.6a2.6 2.6 0 1 0 0 3.8M12.2 7.6v7.8"/>',
 Rating:'<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
 Call:'<path d="M6.5 3.5h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>',
 Receipt:'<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
 Done:'<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
 Close:'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
 Cold:'<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2"/>',
 Shield:'<path d="M12 3 19 6v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6z"/><path d="M12 8.5v4.5M12 16h.01"/>',
 Doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
 Camera:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7 10 4.5h4L15.5 7"/><circle cx="12" cy="13.5" r="3.5"/>',
 Check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
};
const TINT={Store:"g",Doc:"g",Receipt:"n",Cold:"g",Time:"y",Alerts:"y",Rating:"y",MoMo:"y",Delivery:"n",Bag:"y",Camera:"n",Chat:"n"};
// icon(name,size): bare line icon under 30px; a tinted rounded tile at 30px and up
function icon(name,size=22){
  const BMAP={Bag:"bag",Call:"call",Delivery:"delivery",Done:"done",Location:"location",MoMo:"momo",Receipt:"receipt",Store:"store",Time:"time",Budget:"budget",Alerts:"alerts",Account:"account",Chat:"askai",Rating:"rating",Home:"home",Close:"close",Wallet:"wallet",Gift:"gift",Deals:"deals"};
  if(window.FPI&&BMAP[name])return FPI.svg(BMAP[name],size>=30?"dp":"").replace("<svg ",`<svg width="${size}" height="${size}" style="flex:none;display:block" `);
  const svg=s=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block">${ICONS[name]}</svg>`;
  if(size<30)return svg(size);
  return `<span class="ic ${TINT[name]||""}" style="width:${size+4}px;height:${size+4}px">${svg(Math.round(size*.55))}</span>`;
}


/* FULLPOT Riders: live app. Talks to /api/fullpot/rider/*. */
(function(){
"use strict";
const API="/api/fullpot/";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=(x,dec=true)=>`GH<span class="ced">₵</span>${(dec?Math.round(x*100)/100:Math.round(x)).toLocaleString("en-GH",{minimumFractionDigits:dec?2:0,maximumFractionDigits:dec?2:0})}`;
const mtxt=x=>"GH₵"+(Math.round((Number(x)||0)*100)/100).toFixed(2);
const img=pid=>`img/p-${encodeURIComponent(pid)}.webp`;
const LOGO="img/fp-logo.svg";
// FULLPOT launches in Spintex only. Add more zones here (and OPEN_AREAS on the server) as we grow.
const ZONES=["Spintex"];
const STAGE_L=["New order","Being picked","Packed and ready"];

async function call(path,body){
  const r=await fetch(API+path,body===undefined?{credentials:"same-origin"}:{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  let d={};try{d=await r.json()}catch(e){}
  if(!r.ok){const e=new Error(d.error||"Something went wrong. Please try again.");e.status=r.status;throw e}
  return d;
}

const R={screen:"boot",tab:"jobs",phone:"",code:"",otpSent:false,busy:false,rider:null,stats:null,job:null,offers:[],offer:null,left:0,skipped:{},
  hcode:"",photo:null,sheet:null,meta:{},geo:{},mapBig:false,done:null,toast:null,apply:{name:"",phone:"",zone:"Spintex",bike:"",plate:"",momo:""},me:null,online:false};
function set(p){Object.assign(R,p);render()}
function toast(t){R.toast=t;render();clearTimeout(toast.h);toast.h=setTimeout(()=>{R.toast=null;render()},2600)}
const fail=e=>{if(e.status===401||e.status===403&&R.screen!=="login"){set({screen:"login",rider:null,job:null,online:false});stopOnline()}toast(e.message)};

/* ---------- screen from job state ---------- */
function screenFor(j){
  if(!j)return "home";
  if(j.stop<j.stores.length)return j.status==="at_store"?"pick":"tostore";
  return j.status==="outside"?"handover":"tocust";
}
async function load(){
  try{const d=await call("rider/me");R.rider=d.rider;R.stats=d.stats;R.job=d.job;R.online=!!d.rider.online;R.contact=d.contact||{};R.tickets=d.tickets||[];
    if(R.job)R.online=true;
    set({screen:screenFor(R.job)});if(R.online)startOnline(false);
  }catch(e){if(e.status===401||e.status===403){set({screen:"login"});if(e.status===403)toast(e.message)}else{set({screen:"login"});toast(e.message)}}
}

/* ---------- online, location, offers ---------- */
let watch=null,poll=null,lastLoc=0,offerTimer=null;
function startOnline(announce){
  if(navigator.geolocation&&watch==null)watch=navigator.geolocation.watchPosition(p=>{
    R.me=[p.coords.latitude,p.coords.longitude];
    if(window.RMAP)RMAP.pos(p.coords);
    if(Date.now()-lastLoc>(R.job?20000:60000)){lastLoc=Date.now();call("rider/online",{lat:R.me[0],lng:R.me[1]}).catch(()=>{})}
  },()=>{if(announce)toast("Allow location so offers near you come first.")},{enableHighAccuracy:true,maximumAge:2000});
  clearInterval(poll);poll=setInterval(fetchOffers,10000);fetchOffers();
}
function stopOnline(){if(watch!=null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;clearInterval(poll);poll=null}
async function fetchOffers(){
  if(!R.online||R.job||R.screen==="login")return;
  try{const d=await call("rider/offers?area="+encodeURIComponent(R.rider.area||"near")+"&radius="+(R.rider.radius||8));R.offers=d.offers||[];R.meta=d;
    const nx=R.offers.find(o=>o.payable&&!R.skipped[o.id]);
    if(nx&&!R.offer&&R.screen==="home"&&R.tab==="jobs")showOffer(nx);else render();
  }catch(e){if(e.status===401||e.status===403)fail(e)}
}
function showOffer(o){
  R.offer=o;R.left=30;render();
  try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}
  clearInterval(offerTimer);offerTimer=setInterval(()=>{if(!R.offer)return clearInterval(offerTimer);R.left--;if(R.left<=0){clearInterval(offerTimer);R.skipped[R.offer.id]=1;R.offer=null;render();toast("Offer passed to the next rider")}else render()},1000);
}

/* ---------- map ---------- */
function pts(j){
  const st=j.stores.map(s=>[s.lat,s.lng]);
  const last=st[st.length-1]||[5.6,-0.18];
  const cust=j.lat?[Number(j.lat),Number(j.lng)]:[last[0]+.012,last[1]+.01];
  const start=R.me||[(st[0]||last)[0]+.006,(st[0]||last)[1]-.008];
  return [start,...st,cust];
}
function mapSVG(j,active){
  const W=390,H=290,P=pts(j);
  const la=P.map(p=>p[0]),lo=P.map(p=>p[1]);
  const pad=.18,minA=Math.min(...la),maxA=Math.max(...la),minO=Math.min(...lo),maxO=Math.max(...lo);
  const sx=(W*(1-2*pad))/Math.max(maxO-minO,.01),sy=(H*(1-2*pad)-40)/Math.max(maxA-minA,.01),s=Math.min(sx,sy);
  const cx=(minO+maxO)/2,cy=(minA+maxA)/2;
  const xy=P.map(p=>[W/2+(p[1]-cx)*s,H/2+28-(p[0]-cy)*s]);
  let g="";for(let i=0;i<9;i++)for(let k=0;k<7;k++){const h=(i*7+k*13)%7;g+=`<rect x="${i*46-10}" y="${k*46-6}" width="38" height="38" rx="5" fill="${h===0?"#E3EBDD":"#EFE7DA"}"/>`}
  let roads="";for(let i=0;i<10;i++)roads+=`<path d="M${i*46-14},-10 V310"/><path d="M-10,${i*46-10} H400"/>`;
  const leg=(a,b)=>` L${xy[b][0]},${xy[a][1]} L${xy[b][0]},${xy[b][1]}`;
  let d=`M${xy[0][0]},${xy[0][1]}`;for(let i=1;i<xy.length;i++)d+=leg(i-1,i);
  let dd=`M${xy[0][0]},${xy[0][1]}`;for(let i=1;i<=Math.min(active,xy.length-1);i++)dd+=leg(i-1,i);
  const label=(p,t,on)=>{const w=t.length*6.6+18;return `<g transform="translate(${p[0]},${p[1]+22})"><rect x="${-w/2}" y="-11" width="${w}" height="22" rx="11" fill="${on?INK:"#fff"}" filter="url(#sh)"/><text text-anchor="middle" y="4" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" font-size="11.5" fill="${on?"#fff":INK}">${esc(t)}</text></g>`};
  let pins="";
  j.stores.forEach((st,i)=>{const p=xy[i+1];pins+=`<circle cx="${p[0]}" cy="${p[1]}" r="9" fill="${GREEN}" stroke="#fff" stroke-width="3" filter="url(#sh)"/>`+label(p,st.name.split(" ")[0],active===i+1)});
  const h=xy[xy.length-1];
  pins+=`<g transform="translate(${h[0]-12},${h[1]-30})" filter="url(#sh)"><path d="M12 30s-11-9.5-11-17.5a11 11 0 0 1 22 0C23 20.5 12 30 12 30z" fill="${RED}" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#fff"/></g>`+label(h,(j.cust&&j.cust.name||"Customer").split(" ")[0],active===xy.length-1);
  const me=xy[0];
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" style="display:block"><defs><filter id="sh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-opacity=".18"/></filter></defs>${g}
  <g fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round">${roads}</g>
  <path d="${d}" fill="none" stroke="${RED}" stroke-opacity=".35" stroke-width="5" stroke-linejoin="round" stroke-dasharray="1 9" stroke-linecap="round"/>
  <path d="${dd}" fill="none" stroke="${RED}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>${pins}
  <g transform="translate(${me[0]},${me[1]})"><circle r="16" fill="${RED}" fill-opacity=".16"/><circle r="8" fill="${RED}" stroke="#fff" stroke-width="3" filter="url(#sh)"/></g></svg>`;
}
const navUrl=(lat,lng,q)=>lat?`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`:`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/* ---------- screens ---------- */
const nav=()=>`<div class="nav">${[["jobs","Delivery","Jobs"],["earn","Budget","Earnings"],["inbox","Alerts","Inbox"],["me","Account","Me"]].map(([k,ic,l])=>`<button class="${R.tab===k?"on":""}" data-go="${k}">${icon(ic,28)}<span>${l}</span></button>`).join("")}</div>`;
const field=(lab,html)=>`<div class="small muted" style="font-weight:600;margin-top:12px">${lab}</div><div style="margin-top:6px">${html}</div>`;
const inp=(id,val,ph,type="text",extra="")=>`<input id="${id}" type="${type}" value="${esc(val)}" placeholder="${esc(ph)}" ${extra} style="width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:14px;font:600 16px var(--f);background:#fff">`;

/* ---------- Install as an app (shared helper in js/install.js) ---------- */
const FPI=window.FPInstall||{card:()=>""};FPI.app="FULLPOT Riders";FPI.onchange=()=>render();
if("serviceWorker" in navigator)navigator.serviceWorker.register("/fullpot/rider-sw.js",{scope:"/fullpot/rider"}).catch(()=>{});
const installCard=where=>FPI.card(where==="me"?"settings":"top",{icon:"img/rider-icon-192.png",bg:"var(--grn)",margin:where==="login"?"20px 0 0":"14px 0 0"});
function sLogin(){
  return `<div style="flex:1;background:var(--red);display:flex;flex-direction:column;padding:34px 22px 26px;color:#fff;overflow-y:auto">
   <div class="row"><img src="${LOGO}" alt="FULLPOT" style="width:120px"><div class="sp"></div><span class="pill" style="background:rgba(255,255,255,.18);color:#fff">Riders</span></div>
   <h1 style="margin-top:30px;font-size:32px;line-height:1.08;color:#fff">Ride with FULLPOT.<br>Get paid every day.</h1>
   <p style="margin-top:10px;opacity:.9">Collect sealed bags at partner stores and deliver them nearby. Earnings go to your MoMo.</p>
   <div class="sp"></div>
   <div class="card" style="color:var(--ink);border:0;box-shadow:0 10px 30px rgba(0,0,0,.15);margin-top:20px">
     <div class="small muted" style="font-weight:600">Phone number</div>
     <div class="row" style="margin-top:6px;gap:8px"><b style="padding:13px 0">+233</b>${inp("ph",R.phone,"24 555 0123","tel",'inputmode="tel" autocomplete="tel"')}</div>
     ${R.otpSent?field("Code sent by SMS",inp("cd",R.code,"6-digit code","text",'inputmode="numeric" autocomplete="one-time-code" maxlength="6"')):""}
   </div>
   <button class="btn light" style="margin-top:16px" data-act="${R.otpSent?"verify":"sendotp"}" ${R.busy?"disabled":""}>${R.busy?"Please wait…":R.otpSent?"Start riding":"Send me a code"}</button>
   ${R.otpSent?`<button class="small" style="margin-top:12px;font-weight:800;color:#fff;text-decoration:underline" data-act="sendotp">Resend code</button>`:""}
   <p class="small" style="text-align:center;margin-top:14px;font-weight:600">New rider? <button style="color:#fff;font-weight:800;text-decoration:underline" data-act="toapply">Apply to ride with FULLPOT</button></p>
   ${installCard("login")}
  </div>`;
}
function sApply(){
  const a=R.apply;
  if(a.sent)return `<div class="scroll" style="padding-top:40px;text-align:center">${icon("Done",60)}<h1 style="margin-top:16px">Application sent</h1><p class="muted" style="margin-top:8px">We'll check your details and text ${esc(a.phone)} when you're approved. Then sign in with that number.</p><button class="btn" style="margin-top:24px" data-act="tologin">Back to sign in</button></div>`;
  return `<div class="scroll" style="padding-top:14px"><button class="small" style="font-weight:800" data-act="tologin">← Back</button>
   <h1 style="margin-top:10px">Apply to ride</h1><p class="small muted" style="margin-top:6px;font-weight:600">You need a motorbike, a Ghana Card and a rider licence. We'll call you to check your documents.</p>
   <label class="card row" style="margin-top:14px;cursor:pointer">${a.photo?`<img src="${a.photo}" style="width:56px;height:56px;border-radius:50%;object-fit:cover">`:icon("Camera",44)}<div style="flex:1"><b>${a.photo?"Photo added":"Add a clear photo of your face"}</b><div class="small muted" style="font-weight:700">Customers see it so they know who's at the door.</div></div><input type="file" accept="image/*" data-up="apply" style="display:none"></label>
   ${field("Full name",inp("ap_name",a.name,"As on your Ghana Card"))}
   ${field("Phone number",inp("ap_phone",a.phone,"24 555 0123","tel",'inputmode="tel"'))}
   ${field("Zone you want to ride",`<select id="ap_zone" style="width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:14px;font:600 16px var(--f);background:#fff"><option value="">Choose a zone</option>${ZONES.map(z=>`<option ${a.zone===z?"selected":""}>${z}</option>`).join("")}</select>`)}
   ${field("Motorbike",inp("ap_bike",a.bike,"e.g. Honda CG 125"))}
   ${field("Number plate",inp("ap_plate",a.plate,"e.g. M-24-GR 3381"))}
   ${field("MoMo number for payouts",inp("ap_momo",a.momo,"Same as phone if empty","tel"))}
   <button class="btn" style="margin-top:20px" data-act="apply" ${R.busy?"disabled":""}>${R.busy?"Sending…":"Send application"}</button></div>`;
}
function offerCard(j){
  return `<button class="card" style="width:100%;text-align:left;margin-bottom:14px;display:block;${j.payable?"":"opacity:.65"}" data-act="${j.payable?"offer":"unpaid"}" data-id="${esc(j.id)}">
    <div class="row" style="flex-wrap:wrap;row-gap:6px"><span class="pill ${j.stage===2?"green":"red"}">${STAGE_L[j.stage]||"Open"}</span><span class="pill">${j.stores.length} store${j.stores.length>1?"s":""} · ${j.n} item${j.n>1?"s":""}</span>${j.cold?`<span class="pill gold">Cold box</span>`:""}${j.pay.peak?`<span class="pill green">Peak +${money(j.pay.peak,false)}</span>`:""}${j.payable?"":`<span class="pill">Waiting for payment</span>`}<b class="t" style="font-size:22px;margin-left:auto">${money(j.pay.total)}</b></div>
    <div style="font-weight:800;margin-top:10px">${esc(j.stores.map(s=>s.name).join(" + "))}</div>${j.collect?`<div class="small" style="font-weight:800;margin-top:4px;color:var(--grn)">Customer pays you ${money(j.collect)} at the door</div>`:""}
    <div class="small muted" style="font-weight:700;margin-top:2px">to ${esc(j.area)} · ${j.dist} km · about ${j.mins} min${j.near!=null&&R.rider.area!=="near"?` · ${j.near} km from ${esc(R.rider.area)}`:j.away!=null?` · ${j.away} km from you`:""}</div></button>`;
}
function goalCard(st){const g=st.goal;if(!g||!g.ladder||!g.ladder.length)return "";const top=g.top[0],pct=Math.min(100,g.trips/top*100);
  return `<div class="card" style="margin-top:14px"><div class="row"><div style="flex:1"><div class="eb">Today's goal</div><h3 style="margin-top:3px">${g.trips} of ${top} trips</h3></div><b class="t" style="font-size:22px;color:var(--grn)">${money(g.earned,false)}</b></div>
   <div style="position:relative;height:12px;border-radius:8px;background:var(--line2);margin:12px 0 28px">${`<i style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:var(--grn);border-radius:8px"></i>`}${g.ladder.map(([n,v])=>`<span style="position:absolute;left:${Math.min(100,n/top*100)}%;top:-4px;transform:translateX(-100%);text-align:right"><i style="display:block;width:4px;height:20px;margin-left:auto;background:${g.trips>=n?"var(--grn)":"var(--ink)"};border-radius:2px"></i><b style="font-size:11px;white-space:nowrap">${n} · ${money(v,false)}</b></span>`).join("")}</div>
   <div class="small" style="font-weight:700;margin-top:6px">${g.next?`${g.next.left} more trip${g.next.left>1?"s":""} for <b style="color:var(--grn)">+${money(g.next.add,false)}</b>.`:`Top goal reached. Brilliant day!`} Bonuses land in your balance straight away. Missing a goal never takes anything off your trip pay.</div></div>`}
const peakNow=st=>{const r=st&&st.rates;if(!r||!r.peak_add)return false;const h=new Date().getUTCHours()+new Date().getUTCMinutes()/60;return String(r.peak_hours||"").split(",").some(x=>{const[a,b]=x.split("-").map(Number);return h>=a&&h<b})};
const areaName=()=>{const a=R.rider&&R.rider.area||"near";return a==="near"?"Near me":ZONES.includes(a)?a:ZONES[0]};
function sJobs(){
  const on=R.online,st=R.stats||{},first=(R.rider&&R.rider.name||"").split(" ")[0];
  const hr=new Date().getHours(),greet=hr<12?"Good morning":hr<17?"Good afternoon":"Good evening";
  return `<div class="scroll">
   <div class="row" style="margin-top:4px"><div><div class="eb">${greet}, ${esc(first)}</div><h1 style="margin-top:4px">${on?"You're on.":"Ready to ride?"}</h1></div><div class="sp"></div><img src="${LOGO}" alt="" style="width:64px"></div>
   <div class="card row" style="margin-top:14px;background:${on?"var(--grn)":"#fff"};color:${on?"#fff":"var(--ink)"};${on?"border:0":""}">
     <div style="flex:1"><h3>${on?"Online · "+esc(ZONES.includes(R.rider.zone)?R.rider.zone:ZONES[0]):"You're offline"}</h3><div class="small" style="font-weight:700;margin-top:4px;opacity:.85">${on?"Live orders in your area show below":"Go online to get offers near you"}</div></div>
     <button class="toggle ${on?"on":""}" data-act="toggle" aria-label="Online"><i></i></button></div>
   <div class="row" style="margin-top:16px;gap:12px;align-items:stretch">
     <div class="stat"><div class="eb">Today</div><b>${money(st.today||0,false)}</b></div>
     <div class="stat"><div class="eb">Trips</div><b>${st.tripsToday||0}</b></div>
     <div class="stat"><div class="eb">Rating</div><b>${st.rating||"New"}</b></div></div>
   ${peakNow(st)?`<div class="card row" style="margin-top:14px;background:var(--yell);border-color:#F3E2B3">${icon("Time",34)}<b class="small">Peak hours now: +${money(st.rates.peak_add,false)} on every trip you accept.</b></div>`:""}
   ${goalCard(st)}
   ${installCard("jobs")}
   ${on?`<div class="row" style="margin:22px 0 10px"><h2 style="flex:1">Live orders</h2><button class="pill ink" data-act="area">${icon("Location",16)} ${esc(areaName())}${R.rider.area!=="all"?" · "+(R.rider.radius||8)+" km":""} ▾</button></div>
   ${R.rider.area==="near"&&R.meta&&R.meta.located===false?`<div class="card" style="margin-bottom:12px;background:var(--yell)"><b class="small">Allow location to see orders near you, or pick an area.</b></div>`:""}
   ${R.offers.length?R.offers.map(offerCard).join("")+`<p class="small muted" style="text-align:center">Tap a trip to take it. Once you accept, no other rider can.</p>`:`<div class="card" style="text-align:center;padding:26px 16px">${icon("Time",44)}<h3 style="margin-top:10px">No orders in ${esc(areaName())} right now</h3><p class="small muted" style="margin-top:4px;font-weight:600">${R.meta&&R.meta.total?`${R.meta.total} open order${R.meta.total>1?"s":""} elsewhere. Widen your area to see them.`:"Stay online. We check for new orders every 10 seconds."}</p>${R.meta&&R.meta.total?`<button class="btn ghost sm" style="margin-top:12px" data-act="setarea" data-a="all">Show all of Accra</button>`:""}</div>`}`:
   `<div class="card" style="margin-top:22px;background:var(--yell);border-color:#F3E2B3"><div class="row">${icon("Time",44)}<div><h3>Busy from 18:00</h3><div class="small" style="font-weight:700;margin-top:3px">After-work orders peak 18:00 to 21:00.</div></div></div></div>`}
  </div>${nav()}`;
}
function sOffer(){
  const j=R.offer;
  return `<div class="sheet-bg" data-act="skip"><div class="sheet"><div class="grab"></div>
   <div class="row"><span class="pill red">New offer</span><span class="pill">${esc(j.id)}</span><div class="sp"></div>
     <div style="width:52px;height:52px;border-radius:50%;background:conic-gradient(var(--red) 0 ${R.left/30*360}deg,var(--line2) 0);display:flex;align-items:center;justify-content:center"><b style="width:36px;height:36px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px">${R.left}s</b></div></div>
   <div style="margin-top:12px"><div class="eb">You earn</div><div class="t" style="font-size:40px;margin-top:4px;color:var(--grn)">${money(j.pay.total)}</div>
   ${j.collect?`<div class="small" style="font-weight:800;margin-top:4px">The customer pays you ${money(j.collect)} rider fee at the door${j.pay.plus?`, and FULLPOT adds ${money(j.pay.plus)} to your balance`:""}.</div>`:""}
   <div class="small" style="font-weight:800;margin-top:4px">${j.dist} km · about ${j.mins} min · ${j.bags} bag${j.bags>1?"s":""}${j.pay.peak?` · includes +${money(j.pay.peak,false)} peak boost`:""}</div>
   ${(()=>{const g=(R.stats||{}).goal;return g&&g.next?`<div class="small" style="font-weight:700;margin-top:4px;color:var(--grn)">Trip ${g.trips+1} today${g.next.left===1?` · this one unlocks +${money(g.next.add,false)}`:` · ${g.next.left} to your next +${money(g.next.add,false)}`}</div>`:""})()}</div>
   <div class="card" style="margin-top:16px">
   ${j.stores.map((s,i)=>`<div class="stopline"><div class="rail"><div class="dot ${i?"g":"r"}"></div><div class="bar"></div></div><div style="padding-bottom:12px;flex:1"><div class="eb">Pickup ${i+1}</div><b>${esc(s.name)}</b><div class="small muted">${esc(s.area||"")}</div></div></div>`).join("")}
   <div class="stopline"><div class="rail"><div class="dot k"></div></div><div style="flex:1"><div class="eb">Drop-off</div><b>${esc(j.area)}</b><div class="small muted">${esc(j.meal)}${j.serv?`, for ${j.serv}`:""}</div></div></div></div>
   ${j.cold?`<div class="row" style="margin-top:14px;font-weight:800">${icon("Cold",34)}<span class="small">Has chicken, fish or meat. Keep it in your cold box.</span></div>`:""}
   <div class="row" style="gap:12px;margin-top:18px"><button class="btn ghost" style="flex:1" data-act="skip">Skip</button><button class="btn" style="flex:2" data-act="accept" ${R.busy?"disabled":""}>${R.busy?"…":"Accept trip"}</button></div>
  </div></div>`;
}
const stopsN=()=>R.job.stores.length+1;
function tripHead(){const n=stopsN(),cur=Math.min(R.job.stop,n-1);return `<div class="steps">${Array.from({length:n},(_,i)=>`<i class="${i<cur?"done":i===cur?"on":""}"></i>`).join("")}</div>`}
function mapTop(){return `<div class="tmap${R.mapBig?" big":""}"><div id="mapslot" class="slot"></div><div id="navb" class="navb"></div>
  <div class="mtools"><button id="recenter" class="mt" data-act="recenter" aria-label="Follow me">◎</button><button class="mt" data-act="overview" aria-label="Show whole trip">⤢</button><button class="mt" data-act="bigmap" aria-label="${R.mapBig?"Smaller map":"Bigger map"}">${R.mapBig?"▾":"▴"}</button></div>
  <div class="mfoot"><span class="pill ink">${esc(R.job.id)}</span><span class="pill gold" id="nav_left"></span></div></div>`}
function tripCtx(){
  const j=R.job,toCust=j.stop>=j.stores.length,first=j.cust.name.split(" ")[0];
  const cust=j.lat?[+j.lat,+j.lng]:R.geo[j.id]||null;
  const stops=j.stores.map((s,i)=>({lat:s.lat,lng:s.lng,n:String(i+1),kind:"store",label:s.name,done:i<j.stop,dest:!toCust&&i===j.stop}));
  if(cust)stops.push({lat:cust[0],lng:cust[1],kind:"cust",label:first,approx:!j.lat,dest:toCust});
  const pt=s=>s?[s.lat,s.lng]:null;
  if(toCust&&!j.lat&&R.geo[j.id]===undefined){R.geo[j.id]=null;call("rider/geocode?q="+encodeURIComponent([j.landmark,j.addr].filter(Boolean).join(", "))).then(d=>{if(d.at){R.geo[j.id]=d.at;render();toast("Customer has no pin. Map shows the address area, so call when close.")}}).catch(()=>{})}
  return {key:j.id+":"+j.stop,dest:toCust?cust:pt(j.stores[j.stop]),destLabel:toCust?first+"'s door":j.stores[j.stop].name,stops,from:toCust?pt(j.stores[j.stores.length-1]):pt(j.stores[j.stop-1])};
}
let wake=null;
async function keepAwake(on){try{if(on&&!wake&&navigator.wakeLock){wake=await navigator.wakeLock.request("screen");wake.addEventListener("release",()=>{wake=null})}else if(!on&&wake){await wake.release();wake=null}}catch(e){}}
function sToStore(){
  const j=R.job,s=j.stores[j.stop],its=j.items.filter(x=>x.store===s.id);
  return `${mapTop(j.stop+1,"Pickup "+(j.stop+1)+" of "+j.stores.length)}
  <div class="scroll" style="padding-top:14px">${tripHead()}
   <div class="eb">Stop ${j.stop+1} of ${stopsN()} · pickup</div>
   <div class="row" style="margin-top:6px"><h1 style="font-size:28px;flex:1">${esc(s.name)}</h1>${icon("Store",44)}</div>
   <div class="small" style="font-weight:700;margin-top:4px">${esc(s.area||"")} · FULLPOT counter</div>
   ${s.ready?`<div class="pill green" style="margin-top:8px">The store says your bags are packed and ready</div>`:""}
   <div class="ticket" style="margin-top:16px"><div class="eb">Show this at the counter</div><div class="t" style="font-size:34px;margin-top:4px;letter-spacing:.02em">${esc(j.id)}</div>
    <div class="small" style="font-weight:800;margin-top:6px">${its.length} item${its.length>1?"s":""} · ${Math.max(1,Math.ceil(its.length/4))} bag${its.length>4?"s":""}</div></div>
   <div class="row" style="gap:12px;margin-top:18px"><a class="btn ghost sm" style="flex:1" href="${navUrl(s.lat,s.lng,s.name)}" target="_blank" rel="noopener">${icon("Location",22)} Directions</a>${j.stop===0?`<button class="btn ghost sm" style="flex:1" data-act="release">Give back</button>`:""}</div>
   <button class="btn" style="margin-top:16px" data-act="arrived" ${R.busy?"disabled":""}>I'm at the store</button>${callUs()}</div>`;
}
function sPick(){
  const j=R.job,s=j.stores[j.stop],its=j.items.filter(x=>x.store===s.id);
  const got=its.filter(x=>j.checks[x.pid]).length,all=got===its.length;
  return `<div class="scroll" style="padding-top:10px">${tripHead()}
   <div class="row"><div style="flex:1"><div class="eb">${esc(s.name)}</div><h1 style="font-size:28px;margin-top:4px">Check the bags</h1></div><div class="t" style="font-size:26px">${got}/${its.length}</div></div>
   <p class="small" style="font-weight:700;margin-top:6px">Tick each item as you see it in the bag. Missing or damaged? Tap <b>Problem</b>.</p>
   <div class="card" style="margin-top:14px;padding:4px 14px">
   ${its.map(x=>{const c=j.checks[x.pid];return `<div class="item"><img src="${img(x.pid)}" alt="" onerror="this.src='img/fp-coin.svg'"><div style="flex:1;min-width:0"><b style="font-size:15px">${x.kg?x.qty+" kg":x.qty+" ×"} ${esc(x.name)}</b>${(j.swap||{})[x.pid]?`<div class="small" style="font-weight:800;color:#8a5a00;background:#fff3d6;border-radius:8px;padding:3px 7px;margin:3px 0">${esc(SWAP[j.swap[x.pid]]||SWAP.backup)}</div>`:""}<div class="small muted" style="font-weight:700">${c&&c.problem?`<span style="color:var(--red)">${esc(c.problem)}: ${c.action==="swap"?"swapped for "+esc(c.note):"left out, refund"}</span>`:`${esc(x.level)}${x.kg?" · protein, check the weight":x.unit?" · "+esc(x.unit):""}`}${x.cold?" · <b>cold</b>":""}</div>
     ${c?"":`<button class="small" style="font-weight:900;text-decoration:underline;margin-top:2px" data-act="problem" data-pid="${esc(x.pid)}">Problem</button>`}</div>
     <button class="tick ${c?"on":""}" data-act="tick" data-pid="${esc(x.pid)}" aria-label="Tick">${c?`<svg width="20" height="20" viewBox="0 0 20 20"><path d="M3,10 L8,15 L17,5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`:""}</button></div>`}).join("")}</div>
   <div class="row" style="margin-top:14px;font-weight:800">${icon("Bag",30)}<span class="small">Seal each bag with a FULLPOT sticker before you leave.</span></div>
   ${s.ready?"":`<p class="small muted" style="font-weight:700;margin-top:10px">Store not ready after 10 minutes? We remind them automatically. You can also call FULLPOT.</p>`}${callUs()}
   <button class="btn ${all?"":"ghost"}" style="margin-top:16px;${all?"":"opacity:.6"}" data-act="${all?"leavestore":"needall"}" ${R.busy?"disabled":""}>${all?(j.stop+1<j.stores.length?"Bags sealed · next store":"Bags sealed · go to "+esc(j.cust.name.split(" ")[0])):`Tick all ${its.length} items`}</button></div>`;
}
function sArea(){
  const cur=R.rider.area||"near",rad=R.rider.radius||8;
  return `<div class="sheet-bg" data-act="closesheet"><div class="sheet"><div class="grab"></div><h2>Where do you want orders?</h2>
   <p class="small muted" style="font-weight:600;margin-top:4px">FULLPOT runs in ${esc(ZONES.join(", "))} for now. You'll see orders with a store or the customer in this area.</p>
   <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px">${[["near","Near me"],...ZONES.map(z=>[z,z])].map(([k,l])=>`<button class="pill ${cur===k?"ink":""}" data-act="setarea" data-a="${esc(k)}">${esc(l)}</button>`).join("")}</div>
   ${cur!=="all"?`<div class="eb" style="margin-top:16px">Distance</div><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">${[3,5,8,12,20].map(k=>`<button class="pill ${rad===k?"ink":""}" data-act="setrad" data-r="${k}">${k} km</button>`).join("")}</div>`:""}
   <button class="btn" style="margin-top:18px" data-act="closearea">Done</button></div></div>`;
}
function sProblem(){
  const x=R.job.items.find(i=>i.pid===R.sheet.pid),k=R.sheet.kind||"Out of stock";
  return `<div class="sheet-bg" data-act="closesheet"><div class="sheet"><div class="grab"></div>
   <div class="row"><img src="${img(x.pid)}" onerror="this.src='img/fp-coin.svg'" style="width:56px;height:56px;border-radius:14px"><div><div class="eb">Problem with</div><h2 style="margin-top:4px">${esc(x.name)}</h2></div></div>
   <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">${["Out of stock","Damaged","Wrong item","Short"].map(t=>`<button class="pill ${k===t?"ink":""}" data-act="pkind" data-k="${t}">${t}</button>`).join("")}</div>
   ${field("Swapped for (if the store has something similar)",inp("swapnote",R.sheet.note||"",`e.g. another brand of ${x.name.toLowerCase()}`))}
   <p class="small" style="font-weight:700;margin-top:10px">We'll text ${esc(R.job.cust.name.split(" ")[0])} right away. A swap must cost the same or less.</p>
   <button class="btn" style="margin-top:14px" data-act="swap">Use this swap</button>
   <button class="btn ghost sm" style="margin-top:12px" data-act="refund">Leave it out and refund</button>
   <button class="btn ghost sm" style="margin-top:12px" data-act="appcall">${icon("Call",22)} Ask ${esc(R.job.cust.name.split(" ")[0])} first (free app call)</button></div></div>`;
}
function custCard(j){return `<div class="card" style="margin-top:14px;background:var(--yell)"><div class="row" style="align-items:flex-start">${icon("Location",30)}<div><div class="eb">Address</div><div style="font-weight:800;margin-top:3px">${esc(j.addr||"")}</div>${j.landmark?`<div class="small" style="font-weight:700;margin-top:3px">Landmark: ${esc(j.landmark)}</div>`:""}</div></div></div>`}
function sToCust(){
  const j=R.job;
  return `${mapTop(j.stores.length+1,j.slot?esc(j.slot):"Drop-off")}
  <div class="scroll" style="padding-top:14px">${tripHead()}
   <div class="eb">Stop ${stopsN()} of ${stopsN()} · drop-off</div>
   <div class="row" style="margin-top:6px"><h1 style="font-size:28px;flex:1">${esc(j.cust.name)}</h1>${(j.cash||0)+(j.collect||0)?`<span class="pill red">Collect ${money((j.cash||0)+(j.collect||0))}</span>`:`<span class="pill green">Paid</span>`}</div>
   ${custCard(j)}
   <div class="card row" style="margin-top:14px">${icon("Bag",34)}<div style="flex:1"><b>${j.bags} sealed bag${j.bags>1?"s":""}</b><div class="small muted" style="font-weight:700">${j.stores.length} store${j.stores.length>1?"s":""} · ${j.items.length} items${j.cold?" · cold box":""}</div></div></div>
   <a class="btn ghost sm" style="margin-top:14px" href="${navUrl(j.lat,j.lng,j.addr)}" target="_blank" rel="noopener">${icon("Location",22)} Directions${j.lat?"":" (address search)"}</a>
   ${callRow(j)}
   <div class="row" style="gap:12px;margin-top:10px"><a class="btn ghost sm" style="flex:1" href="tel:+233${esc(j.cust.phone)}">${icon("Call",22)} Phone call</a><a class="btn ghost sm" style="flex:1" href="sms:+233${esc(j.cust.phone)}?body=${encodeURIComponent("Hi, it's your FULLPOT rider with order "+j.id+".")}">${icon("Chat",22)} Text</a></div>
   <button class="btn" style="margin-top:16px" data-act="outside" ${R.busy?"disabled":""}>I'm outside</button></div>`;
}
// Free in-app call: rings the customer inside their FULLPOT app over data. The phone number stays hidden.
function callRow(j){
  return `<button class="btn sm" style="margin-top:12px;background:${GREEN};color:#fff" data-act="appcall">${icon("Call",22)} Call ${esc(j.cust.name.split(" ")[0])} in the app · free</button>`;
}
function sHandover(){
  const j=R.job,c=R.hcode,ok=c.length===4||R.photo;
  return `<div class="scroll" style="padding-top:10px">${tripHead()}
   <div class="eb">Handover · ${esc(j.id)}</div>
   <h1 style="font-size:28px;margin-top:6px">Ask ${esc(j.cust.name.split(" ")[0])} for their pot code</h1>
   <p class="small" style="font-weight:700;margin-top:8px">It's the 4-digit code in their FULLPOT app and texts. Hand over the bags only when it matches.${(j.cash||0)+(j.collect||0)?` Collect <b>${money((j.cash||0)+(j.collect||0))}</b> first${j.cash&&j.collect?` (ingredients ${money(j.cash)} + your rider fee ${money(j.collect)})`:j.collect?" (your rider fee, cash or MoMo)":" cash"}.`:""}</p>
   <div class="code" style="margin-top:18px">${[0,1,2,3].map(i=>`<span class="${i===c.length?"cur":""}">${c[i]||""}</span>`).join("")}</div>
   <div class="keys">${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(k=>k===""?"<span></span>":`<button data-act="key" data-k="${k}">${k}</button>`).join("")}</div>
   <label class="card row" style="width:100%;margin-top:16px;cursor:pointer">${icon("Camera",34)}<div style="flex:1"><b>${R.photo?"Doorstep photo added":"No answer? Add a doorstep photo"}</b><div class="small muted" style="font-weight:700">Only if no one answers. Leave the bags with a neighbour or security.</div></div>${R.photo?icon("Done",28):""}<input type="file" accept="image/*" capture="environment" id="photo" style="display:none"></label>
   ${callRow(j)}
   <button class="btn ${ok?"":"ghost"}" style="margin-top:16px;${ok?"":"opacity:.55"}" data-act="${ok?"finish":"needcode"}" ${R.busy?"disabled":""}>${R.busy?"Checking…":"Hand over the bags"}</button></div>`;
}
function sDone(){
  const j=R.done,p=j.pay;
  return `<div class="scroll" style="padding-top:40px"><div style="text-align:center">
     <div style="width:76px;height:76px;border-radius:50%;background:var(--grnl);color:var(--grn);display:flex;align-items:center;justify-content:center;margin:0 auto"><svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS.Check}</svg></div>
     <div class="eb" style="margin-top:18px">Delivered · ${esc(j.id)}</div><h1 style="margin-top:6px">Pot's full!</h1>
     <p class="muted" style="margin-top:6px">${esc((j.cust&&j.cust.name||"The").split(" ")[0])}'s ${esc(String(j.meal).toLowerCase())} is home.</p></div>
    <div class="card" style="margin-top:22px;box-shadow:var(--sh-2)">
     <div class="row"><span class="small muted" style="font-weight:600">You earned</span><div class="sp"></div><b class="t" style="font-size:28px;color:var(--grn)">${money(p.total)}</b></div>
     <div style="margin-top:10px;font-size:14px">${[["Rider fee the customer paid you",p.door],["Added by FULLPOT (Plus discount)",p.plus],["Pickup + drop-off",p.base],[`Distance · ${j.dist} km`,p.dist],["Extra store stop",p.stops],["Cold box",p.cold],["Peak boost",p.peak],["Minimum trip top-up",p.floor],[`Waiting${p.waitMin?" · "+p.waitMin+" min extra":""}`,p.wait]].filter(r=>r[1]).map(([a,b])=>`<div class="row" style="padding:8px 0;border-top:1px solid var(--line2)"><span class="muted">${a}</span><div class="sp"></div><b>${mtxt(b)}</b></div>`).join("")}</div>
     <p class="small muted" style="margin-top:8px">Tips from the customer's rating go 100% to you and are added to your balance.</p></div>
    ${(j.bonus||[]).length?`<div class="card" style="margin-top:14px;background:var(--grn);color:#fff;border:0;text-align:center"><div class="eb" style="color:rgba(255,255,255,.8)">Goal reached · ${j.bonus[j.bonus.length-1].level} trips</div><div class="t" style="font-size:34px;margin-top:4px">+${money(j.bonus.reduce((a,b)=>a+b.amount,0))}</div><div class="small" style="font-weight:700;margin-top:4px">Bonus added to your balance.</div></div>`:""}
    ${j.goal?goalCard({goal:j.goal}):""}
    <button class="btn" style="margin-top:22px" data-act="next">Next offer</button>
    <button class="btn ghost sm" style="margin-top:12px" data-act="break">Take a break</button></div>`;
}
function sEarn(){
  const st=R.stats||{days:[]},max=Math.max(50,...st.days.map(d=>d.v)),pend=(st.payouts||[]).find(p=>p.status==="requested");
  return `<div class="scroll"><div class="eb" style="margin-top:4px">Last 7 days</div>
   <h1 style="font-size:40px;margin-top:4px">${money(st.week||0)}</h1>
   <div class="card" style="margin-top:14px"><div class="bars">${st.days.map((d,i)=>`<div class="${i===6?"today":""}"><b style="font-size:11px">${Math.round(d.v)}</b><i style="height:${Math.max(3,d.v/max*100)}px"></i><span>${esc(d.label)}</span></div>`).join("")}</div></div>
   <div class="row" style="margin-top:14px;gap:12px;align-items:stretch"><div class="stat"><div class="eb">Trips</div><b>${st.weekTrips||0}</b></div><div class="stat"><div class="eb">Tips</div><b>${money(st.tips||0,false)}</b></div><div class="stat"><div class="eb">Bonuses</div><b>${money(st.bonusWeek||0,false)}</b></div><div class="stat"><div class="eb">All time</div><b>${st.trips||0}</b></div></div>
   <div class="card" style="margin-top:16px;background:var(--grn);color:#fff;border:0">
    <div class="row">${icon("MoMo",42)}<div style="flex:1"><div class="eb" style="color:rgba(255,255,255,.75)">${pend?"Payout being processed":"Ready to cash out"}</div><div class="t" style="font-size:28px;margin-top:3px">${money(pend?pend.amount:st.balance||0)}</div></div></div>
    <div class="small" style="font-weight:700;margin-top:6px;opacity:.9">MoMo · ${esc(R.rider.momo||R.rider.phone)}. FULLPOT sends payouts to your MoMo after checking them.</div>
    ${pend?"":`<button class="btn light sm" style="margin-top:12px" data-act="cashout" ${R.busy?"disabled":""}>Cash out ${money(st.balance||0)}</button>`}</div>
   <h2 style="margin:22px 0 8px">Recent trips</h2>
   ${st.recent&&st.recent.length?`<div class="card list" style="padding:2px 14px">${st.recent.map(t=>`<div class="li">${icon("Receipt",30)}<div style="flex:1"><b>${esc((t.stores||[]).join(" + ")||t.id)}</b><div class="small muted" style="font-weight:700">${esc(t.id)} · ${new Date(t.at).toLocaleString("en-GB",{weekday:"short",hour:"2-digit",minute:"2-digit"})}</div></div><b>${mtxt(t.pay)}</b></div>`).join("")}</div>`:`<p class="small muted">Your delivered trips show here.</p>`}
   ${(()=>{const r=st.rates;if(!r)return "";return `<h2 style="margin:22px 0 8px">How your pay works</h2><div class="card list" style="padding:2px 14px">${[["Every trip",`${mtxt(r.base)} pickup + drop-off`],["Distance",`${mtxt(r.km)} per km`],["Extra store",`${mtxt(r.stop)} each`],["Cold box",mtxt(r.cold)],["Peak hours",r.peak_add?`+${mtxt(r.peak_add)} (${esc(String(r.peak_hours).replace(/,/g,", "))})`:"—"],["Waiting",`${mtxt(r.wait_rate)}/min after ${r.wait_free} min`],["Never less than",`${mtxt(r.min_trip)} a trip`],["Daily goals",(r.goals||[]).map(g=>`${g[0]} trips ${mtxt(g[1])}`).join(" · ")],["Tips","100% yours"]].map(([a,b])=>`<div class="li"><div style="flex:1"><b>${a}</b></div><span class="small" style="font-weight:700">${b}</span></div>`).join("")}</div>`})()}</div>${nav()}`;
}
function sInbox(){
  const st=R.stats||{},rows=[...(st.notes||[]).map(n=>["Rating",`${n.stars} star${n.stars>1?"s":""} on ${n.id}`,(n.text?`“${n.text}”`:"No comment")+(n.tip?` · ${mtxt(n.tip)} tip`:""),n.at]),
    ...(st.payouts||[]).map(p=>["MoMo",p.status==="paid"?"Payout sent":p.status==="rejected"?"Payout not approved":"Payout requested",`${mtxt(p.amount)}${p.status==="paid"?" sent to your MoMo":p.status==="rejected"?". Contact rider support.":" is being processed."}`,p.paid_at||p.created_at])].sort((a,b)=>String(b[3]).localeCompare(String(a[3])));
  return `<div class="scroll"><h1 style="margin-top:4px">Inbox</h1>
   <div style="margin-top:14px">${rows.length?rows.map(x=>`<div class="card row" style="margin-bottom:12px;align-items:flex-start">${icon(x[0],38)}<div style="flex:1"><div class="row"><b>${esc(x[1])}</b><div class="sp"></div><span class="small muted">${x[3]?new Date(x[3]).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):""}</span></div><div class="small" style="font-weight:700;margin-top:3px">${esc(x[2])}</div></div></div>`).join(""):`<p class="small muted">Ratings from customers and payout updates show here.</p>`}</div></div>${nav()}`;
}
const SWAP={backup:"Store is out of this: they pack the closest match",call:"Store is out of this: FULLPOT is calling the customer. Wait for the store before you leave"};
const waNum=v=>String(v||"").replace(/\D/g,"").replace(/^0/,"233");
function callUs(){const k=R.contact||{};return k.phone||k.whatsapp?`<div class="row" style="gap:10px;margin-top:12px">${k.phone?`<a class="btn ghost sm" style="flex:1" href="tel:${esc(k.phone)}">${icon("Call",22)} Call FULLPOT</a>`:""}${k.whatsapp?`<a class="btn ghost sm" style="flex:1" href="https://wa.me/${waNum(k.whatsapp)}" target="_blank" rel="noopener">WhatsApp us</a>`:""}</div>`:""}
function helpCard(){const tk=R.tickets||[],k=R.contact||{};
  return `<h2 style="margin:22px 0 8px">Need FULLPOT?</h2>
   <div class="card"><p class="small muted" style="font-weight:600">A store isn't ready, a customer isn't answering, a pay problem, or an accident? Call us or send a message.</p>${callUs()}${k.hours?`<div class="small muted" style="font-weight:700;margin-top:6px">${esc(k.hours)}</div>`:""}
    <select id="rx_c" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:14px;margin-top:12px;font:inherit;background:#fff">${["Store problem","Customer problem","My pay","Accident or safety","App problem","Other"].map(c=>`<option>${c}</option>`).join("")}</select>
    <textarea id="rx_m" rows="3" maxlength="2000" placeholder="Write your message" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:14px;margin-top:8px;font:inherit"></textarea>
    <button class="btn sm" style="margin-top:10px" data-act="sendmsg">Send message</button>
    ${tk.slice(0,5).map(t=>`<div style="border-top:1px solid var(--line);margin-top:10px;padding-top:8px"><b style="font-size:14px">${esc(t.category)}${t.order_id?" · "+esc(t.order_id):""}</b><div class="small muted" style="font-weight:600">${esc(t.message)}</div>${t.reply?`<div class="small" style="font-weight:800;color:var(--green,#0F4D33)">FULLPOT: ${esc(t.reply)}</div>`:""}<div class="small muted" style="font-weight:700">${t.status==="resolved"?"Sorted":t.status==="in_progress"?"Working on it":"Received"}</div></div>`).join("")}</div>`}
function sMe(){
  const r=R.rider,st=R.stats||{},docs=r.docs||{},ini=r.name.split(" ").map(x=>x[0]).slice(0,2).join("").toUpperCase();
  const D=[["ghana_card","Ghana Card"],["licence","Rider licence (A)"],["insurance","Bike insurance"],["roadworthy","Roadworthy"]];
  return `<div class="scroll"><div class="card row" style="margin-top:4px;box-shadow:var(--sh-2)">
    <label style="position:relative;cursor:pointer">${r.photo?`<img src="${r.photo}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover;display:block">`:`<div style="width:64px;height:64px;border-radius:50%;background:var(--yell);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px">${esc(ini)}</div>`}<span style="position:absolute;right:-4px;bottom:-4px;background:var(--red);color:#fff;border-radius:50%;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-size:13px">${icon("Camera",14)}</span><input type="file" accept="image/*" data-up="photo" style="display:none"></label>
    <div style="flex:1"><h2>${esc(r.name)}</h2><div class="small muted" style="margin-top:3px">+233 ${esc(r.phone)} · ${esc(r.zone||"Accra")}</div></div></div>
   <div class="row" style="margin-top:16px;gap:12px;align-items:stretch"><div class="stat"><div class="eb">Rating</div><b>${st.rating||"New"}</b></div><div class="stat"><div class="eb">Trips</div><b>${st.trips||0}</b></div><div class="stat"><div class="eb">Balance</div><b>${money(st.balance||0,false)}</b></div></div>
   <div class="card" style="margin-top:16px"><div class="row">${icon("Delivery",38)}<div style="flex:1"><b>${esc(r.bike||"Motorbike")}</b><div class="small muted" style="font-weight:700">${esc(r.plate||"Plate not set")}</div></div><span class="pill green">Active</span></div></div>
   <h2 style="margin:22px 0 8px">Documents</h2>
   <p class="small muted" style="font-weight:600;margin-bottom:8px">Take a clear photo of each document. FULLPOT checks them and marks them verified.</p>
   <div class="card list" style="padding:2px 14px">${D.map(([k,l])=>{const v=docs[k]||"No photo yet",has=(r.docPhotos||[]).includes(k);return `<div class="li">${icon("Doc",30)}<div style="flex:1"><b>${l}</b><div class="small muted" style="font-weight:700">${esc(v)}</div></div>${/verified/i.test(v)?icon("Done",24):""}<label class="pill ${has?"":"red"}" style="cursor:pointer">${has?"Replace":"Upload"}<input type="file" accept="image/*" data-up="doc" data-doc="${k}" style="display:none"></label></div>`}).join("")}</div>
   ${helpCard()}
   ${installCard("me")}
   <div class="row" style="gap:12px;margin-top:18px"><a class="btn sm" style="flex:1" href="tel:112">${icon("Shield",22)} Emergency 112</a></div>
   <button class="small" style="display:block;margin:16px auto 0;font-weight:900;text-decoration:underline" data-act="logout">Log out</button></div>${nav()}`;
}
function render(){
  let h="";
  switch(R.screen){
    case "boot":h=`<div style="flex:1;display:flex;align-items:center;justify-content:center"><img src="${LOGO}" alt="FULLPOT" style="width:110px;opacity:.9"></div>`;break;
    case "login":h=sLogin();break;
    case "apply":h=sApply();break;
    case "home":h=R.tab==="earn"?sEarn():R.tab==="inbox"?sInbox():R.tab==="me"?sMe():sJobs();if(R.offer&&R.tab==="jobs")h+=sOffer();break;
    case "tostore":h=sToStore();break;
    case "pick":h=sPick();break;
    case "tocust":h=sToCust();break;
    case "handover":h=sHandover();break;
    case "done":h=sDone();break;
  }
  if(R.sheet)h+=R.sheet.area?sArea():sProblem();
  if(R.toast)h+=`<div class="toast" role="status">${esc(R.toast)}</div>`;
  const ae=document.activeElement,fid=ae&&ae.id,pos=fid&&ae.selectionStart;
  $("app").innerHTML=h;
  const slot=$("mapslot");if(slot&&window.RMAP&&R.job)RMAP.attach(slot,tripCtx());
  keepAwake(!!R.job&&["tostore","pick","tocust","handover"].includes(R.screen));
  if(fid&&$(fid)){$(fid).focus();try{$(fid).setSelectionRange(pos,pos)}catch(e){}}
}

/* ---------- inputs ---------- */
document.addEventListener("input",e=>{const t=e.target;
  if(t.id==="ph")R.phone=t.value;else if(t.id==="cd")R.code=t.value;else if(t.id==="swapnote"&&R.sheet)R.sheet.note=t.value;
  else if(t.id&&t.id.startsWith("ap_"))R.apply[t.id.slice(3)]=t.value;});
document.addEventListener("change",async e=>{const t=e.target;
  if(t.id==="ap_zone")R.apply.zone=t.value;
  if(t.dataset&&t.dataset.up&&t.files&&t.files[0]){const kind=t.dataset.up,doc=t.dataset.doc;
    try{const data=await shrink(t.files[0],kind==="doc"?1400:480,kind==="doc"?.7:.75);
      if(kind==="apply"){R.apply.photo=data;return render()}
      toast("Uploading…");const d=await call("rider/profile",kind==="photo"?{photo:data}:{doc,data});R.rider=d.rider;render();toast(kind==="photo"?"Profile photo updated":"Document sent for checking")}
    catch(x){toast(x.message||"Couldn't read that photo. Try again.")}return}
  if(t.id==="photo"&&t.files&&t.files[0]){try{R.photo=await shrink(t.files[0]);render()}catch(x){toast("Couldn't read that photo. Try again.")}}});
function shrink(file,max=900,qual=.6){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL("image/jpeg",qual))};im.onerror=no;im.src=u})}
const cleanPhone=p=>String(p||"").replace(/\D/g,"").replace(/^233/,"").replace(/^0/,"");

/* ---------- actions ---------- */
async function job(act,body){R.busy=true;render();try{const d=await call("rider/job/"+act,body||{});R.busy=false;if(d.job!==undefined)R.job=d.job;return d}catch(e){R.busy=false;fail(e);if(e.status===404){R.job=null;set({screen:"home"})}throw e}}
const A={

  async sendotp(){const ph=cleanPhone(R.phone);if(!/^[235]\d{8}$/.test(ph))return toast("Enter your Ghana mobile number, like 24 555 0123.");
    R.busy=true;render();try{const d=await call("rider/otp/send",{phone:ph});R.busy=false;R.otpSent=true;if(d.test){R.code=d.code;toast("Test mode: your code is filled in.")}else toast("Code sent by SMS.");render()}catch(e){R.busy=false;render();toast(e.message)}},
  async verify(){const ph=cleanPhone(R.phone),c=String(R.code).replace(/\D/g,"");if(c.length!==6)return toast("Enter the 6-digit code from the text.");
    R.busy=true;render();try{await call("rider/otp/verify",{phone:ph,code:c});R.busy=false;R.otpSent=false;R.code="";await load()}catch(e){R.busy=false;render();toast(e.message)}},
  toapply(){R.apply.phone=R.apply.phone||R.phone;set({screen:"apply"})},tologin(){R.apply.sent=false;set({screen:"login"})},
  async apply(){const a=R.apply,ph=cleanPhone(a.phone);if(a.name.trim().length<3)return toast("Enter your full name.");if(!/^[235]\d{8}$/.test(ph))return toast("Enter a Ghana mobile number.");if(!a.zone)return toast("Choose the zone you want to ride.");
    R.busy=true;render();try{const d=await call("rider/apply",{...a,phone:ph,momo:cleanPhone(a.momo)||ph,sent:undefined});R.busy=false;
      if(d.status==="active"){R.phone=ph;set({screen:"login"});toast("You're already approved. Sign in with your number.")}else{a.sent=true;render()}}catch(e){R.busy=false;render();toast(e.message)}},
  async toggle(){const on=!R.online;try{await call("rider/online",{online:on});R.online=on;if(on){startOnline(true);toast("You're online.")}else{stopOnline();R.offers=[];R.offer=null}render()}catch(e){fail(e)}},
  area(){set({sheet:{area:true}})},
  closearea(){set({sheet:null});fetchOffers()},
  async setarea(b){const a=b.dataset.a;R.rider.area=a;render();if(a==="near"&&!R.me)toast("Allow location so we can find orders near you.");
    try{const d=await call("rider/profile",{area:a});R.rider=d.rider}catch(e){toast(e.message)}if(!R.sheet)fetchOffers();else render()},
  async setrad(b){R.rider.radius=+b.dataset.r;render();try{const d=await call("rider/profile",{radius:+b.dataset.r});R.rider=d.rider;render()}catch(e){toast(e.message)}},
  unpaid(){toast("The customer hasn't paid yet. You can take it once payment comes in.")},
  recenter(){window.RMAP&&RMAP.recenter()},
  overview(){window.RMAP&&RMAP.overview()},
  bigmap(){R.mapBig=!R.mapBig;render();window.RMAP&&RMAP.resize()},
  offer(b){const o=R.offers.find(x=>x.id===b.dataset.id);if(o){delete R.skipped[o.id];showOffer(o)}},
  skip(){if(!R.offer)return;R.skipped[R.offer.id]=1;R.offer=null;clearInterval(offerTimer);render();toast("Skipped. Skips don't lower your rating.")},
  async accept(){const id=R.offer.id;R.busy=true;render();try{const d=await call("rider/accept",{id});R.busy=false;clearInterval(offerTimer);R.offer=null;R.job=d.job;R.hcode="";R.photo=null;set({screen:screenFor(R.job)})}
    catch(e){R.busy=false;clearInterval(offerTimer);R.offer=null;R.skipped[id]=1;R.offers=R.offers.filter(o=>o.id!==id);render();toast(e.message);fetchOffers()}},
  async arrived(){await job("arrived");set({screen:"pick"})},
  async tick(b){const pid=b.dataset.pid,on=!R.job.checks[pid];R.job.checks[pid]=on?{ok:true}:undefined;if(!on)delete R.job.checks[pid];render();
    try{const d=await call("rider/job/check",{pid,ok:on});R.job=d.job;render()}catch(e){fail(e)}},
  needall(){toast("Tick every item first, or report a problem")},
  problem(b){set({sheet:{pid:b.dataset.pid,kind:"Out of stock",note:""}})},
  pkind(b){R.sheet.kind=b.dataset.k;render()},
  closesheet(b,e){if(e.target===b)set({sheet:null})},
  async swap(){const s=R.sheet;if(!String(s.note||"").trim())return toast("Write what you picked instead, or tap Leave it out.");try{await job("check",{pid:s.pid,problem:s.kind,action:"swap",note:s.note});set({sheet:null});toast("Swap saved. Customer notified.")}catch(e){}},
  async refund(){const s=R.sheet;try{await job("check",{pid:s.pid,problem:s.kind,action:"refund"});set({sheet:null});toast("Item left out. Customer will be refunded.")}catch(e){}},
  async leavestore(){await job("picked");R.hcode="";R.photo=null;set({screen:screenFor(R.job)});if(R.job.stop>=R.job.stores.length)toast("Customer notified: you're on the way.")},
  async release(){if(!confirm("Give this trip back so another rider can take it?"))return;await job("release",{reason:"rider gave back"});set({screen:"home"});toast("Trip given back.")},
  appcall(){const j=R.job;if(!j)return;if(!window.FPCall)return toast("App calls aren't ready. Use the phone call.");
    FPCall.start({name:j.cust.name,photo:null,tel:j.cust.phone?"tel:+233"+j.cust.phone:""})},
  async outside(){await job("outside");set({screen:"handover"});toast("Customer told you're outside.")},
  key(b){const k=b.dataset.k;if(k==="⌫")R.hcode=R.hcode.slice(0,-1);else if(R.hcode.length<4)R.hcode+=k;render()},
  needcode(){toast("Enter the 4-digit code from the customer")},
  async finish(){if(R.hcode.length!==4&&!confirm("Leave the bags without the code? Your doorstep photo will be sent to the customer and FULLPOT."))return;
    const cust=R.job.cust;try{const d=await job("deliver",R.hcode.length===4?{code:R.hcode}:{photo:R.photo});R.done={...d.done,cust};R.stats=d.stats;R.job=null;R.hcode="";R.photo=null;set({screen:"done"})}catch(e){if(R.hcode.length===4){R.hcode="";render()}}},
  next(){set({screen:"home",tab:"jobs",done:null});fetchOffers()},
  async break(){try{await call("rider/online",{online:false})}catch(e){}R.online=false;stopOnline();set({screen:"home",tab:"jobs",done:null,offers:[]})},
  async cashout(){if(!confirm(`Cash out ${mtxt(R.stats.balance)} to MoMo ${R.rider.momo||R.rider.phone}?`))return;R.busy=true;render();try{const d=await call("rider/cashout",{});R.stats=d.stats;R.busy=false;render();toast("Payout requested. FULLPOT sends it to your MoMo.")}catch(e){R.busy=false;render();toast(e.message)}},
  async sendmsg(b){const m=(document.getElementById("rx_m").value||"").trim();if(!m)return toast("Write your message first");b.disabled=true;
    try{const d=await call("rider/support",{message:m,category:document.getElementById("rx_c").value,order_id:R.job?R.job.id:null});R.tickets=d.tickets||[];document.getElementById("rx_m").value="";toast("Sent. FULLPOT will get back to you.");render()}catch(e){b.disabled=false;toast(e.message)}},
  async logout(){try{await call("rider/logout",{})}catch(e){}stopOnline();set({screen:"login",rider:null,job:null,online:false,offers:[]})},
};
document.addEventListener("click",e=>{
  const g=e.target.closest("[data-go]");if(g){set({tab:g.dataset.go});if(g.dataset.go!=="jobs")refreshStats();else fetchOffers();return}
  const b=e.target.closest("[data-act]");if(!b)return;
  const a=b.dataset.act;
  if(a==="skip"&&b.classList.contains("sheet-bg")&&e.target!==b)return;
  if(b.disabled)return;
  const f=A[a];if(f)Promise.resolve(f(b,e)).catch(()=>{});
});
async function refreshStats(){try{const d=await call("rider/me");R.stats=d.stats;R.rider=d.rider;R.contact=d.contact||R.contact;R.tickets=d.tickets||R.tickets;if(!R.sheet&&!(document.activeElement&&document.activeElement.id==="rx_m"))render()}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&R.rider&&!R.busy){call("rider/me").then(d=>{R.stats=d.stats;R.rider=d.rider;const was=R.job;R.job=d.job;if(!d.job&&was&&R.screen!=="done"){set({screen:"home"});toast("Your trip was cancelled or reassigned.")}else render()}).catch(()=>{})}});
// keep the job in sync (admin can cancel or reassign)
setInterval(()=>{if(R.job&&!R.busy&&document.visibilityState==="visible")call("rider/me").then(d=>{R.contact=d.contact||R.contact;R.tickets=d.tickets||R.tickets;if(!d.job&&R.job&&R.screen!=="done"){R.job=null;set({screen:"home"});toast("Your trip was cancelled or reassigned.")}
    else if(d.job&&R.job&&d.job.id===R.job.id){const before=JSON.stringify([R.job.swap,R.job.items.length,R.job.stores.map(x=>x.ready)]);R.job.swap=d.job.swap;R.job.items=d.job.items;R.job.stores.forEach((x,i)=>{if(d.job.stores[i])x.ready=d.job.stores[i].ready});
      if(before!==JSON.stringify([R.job.swap,R.job.items.length,R.job.stores.map(x=>x.ready)])&&!R.sheet){render();toast("The order was updated by the store or customer.")}}}).catch(()=>{})},30000);

function clock(){const c=$("clock");if(c)c.textContent=new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}
function fit(){const ph=document.querySelector(".phone");if(innerWidth<=800){ph.style.zoom=1;return}ph.style.zoom=Math.min(1,(innerHeight-40)/864).toFixed(3)}
addEventListener("resize",fit);fit();clock();setInterval(clock,20000);
render();load();
})();
