/* 球场档案 · 精选方案正式会员入口
   Single authenticated initial data request includes server Pro authorization.
   Member page never restores a persistent plan cache. */
(()=>{
 'use strict';
 const sdk=window.qcSupabase;
 const gate=document.getElementById('curatedMemberGate');
 const content=document.getElementById('curatedContent');
 const overlay=document.getElementById('overlay');
 const $=q=>document.querySelector(q);
 if(!gate||!content)return;
 const memberLinks=[...document.querySelectorAll('[data-qc-member-nav="curated"],[data-qc-member-nav="league"]')];
 const loginUrl='login.html?v=20261029authhandoff5&next='+encodeURIComponent('curated.html');
 let authEpoch=0,userId=null,initialized=false,verified=false,assets=null,initialRead=null,lastVerifiedAt=0,activeSession=null;
 const inFlight=new Set();
 function cancelReads(){for(const c of inFlight)c.abort();inFlight.clear();}
 function deadline(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('LOAD_TIMEOUT')),ms);})]).finally(()=>clearTimeout(timer));}
 async function memberRequest(operation,day,token){
  if(token!==authEpoch||!userId)throw Error('SESSION_CHANGED');
  const session=window.qcPageSessionSnapshot?.data?.session||activeSession;
  if(session?.user?.id!==userId||!session.access_token)throw Error('SESSION_CHANGED');
  const controller=new AbortController();inFlight.add(controller);
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch(window.QC_SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/qc_curated_member_read_v1',{method:'POST',cache:'no-store',signal:controller.signal,headers:{apikey:window.QC_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({p_operation:operation,p_date:day})});
   if(!response.ok)throw Error('MEMBER_READ_HTTP_'+response.status);
   const data=await response.json();
   if(token!==authEpoch)throw Error('SESSION_CHANGED');return data;
  }finally{clearTimeout(timeout);inFlight.delete(controller);}
 }
 function showLoadingShell(){
  // Static empty shell only; no paid content or cached plans before authorization.
  content.inert=true;content.hidden=false;gate.hidden=true;document.body.classList.add('curated-booting');
  const band=document.getElementById('infoBand');if(band){band.style.display='';band.textContent='正在读取今日精选方案…';}
 }
 function finishLoading(){content.inert=false;content.hidden=false;gate.hidden=true;document.body.classList.remove('curated-booting');}
 window.qcCuratedMemberManaged=true;
 window.qcCuratedVerifiedAccess=()=>verified;
 const makeGate=(heading,desc,target,label)=>{
  gate.hidden=false;
  gate.innerHTML='<h2>'+heading+'</h2><p>'+desc+'</p>'+(target?'<a href="'+target+'">'+label+'</a>':'');
 };
 function hideCurated(){
  content.inert=true;content.hidden=true;
  if(overlay)overlay.hidden=true;
  document.body.style.overflow='';
 }
 function showNav(session){
  const logged=Boolean(session?.user);
  if(window.qcPaintMemberNav)window.qcPaintMemberNav(session);
  else for(const node of memberLinks){node.hidden=!logged;node.style.display=logged?'':'none';}
  for(const [id,on] of [['navLogin',!logged],['navProfile',logged],['navLogout',logged],['desktopLogin',!logged],['desktopAccount',logged],['desktopLogout',logged]]){
   const node=$( '#'+id );if(!node)continue;
   node.hidden=!on;node.style.display=on?'':'none';
  }
 }
 const menuBtn=$('#menuBtn'),drawer=$('#drawerBackdrop');
 if(menuBtn&&drawer){
  menuBtn.onclick=()=>{drawer.classList.add('open');menuBtn.setAttribute('aria-expanded','true');};
  drawer.onclick=e=>{if(e.target===drawer){drawer.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');}};
  drawer.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{drawer.classList.remove('open');menuBtn.setAttribute('aria-expanded','false')}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){drawer.classList.remove('open');menuBtn.setAttribute('aria-expanded','false');}});
 }
 function loadScript(src){
  return new Promise((resolve,reject)=>{
   const el=document.createElement('script');el.src=src;
   el.onload=resolve;el.onerror=()=>reject(new Error('精选数据模块加载失败'));
   document.body.appendChild(el);
  });
 }
 function loadAssets(){
  if(!assets){
   window.QC_CURATED_LAB_DATA={matches:[],selectedPlans:{}};
   assets=loadScript('internal-test/curated-db-direct-20261022.js?v=20261204mobilefast3')
    .then(()=>loadScript('internal-test/curated-lab-20261019.js?v=20261202officialstart1'));
  }
  return assets;
 }
 function businessDay(){
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day)-(+parts.hour<12?86400000:0)).toISOString().slice(0,10);
 }
 function deny(){
  verified=false;initialRead=null;++authEpoch;cancelReads();hideCurated();window.qcNoteProAccess?.(userId,false);
  makeGate('精选方案｜Pro会员专享','当前账号已登录，开通或续费 Pro 会员后即可查看三位分析师的精选方案。','profile.html','查看会员服务');
 }
 const operations={qc_v2_public:'day',qc_v2_replay_public:'replay',qc_v2_available_dates_public:'dates',qc_selection_display_public:'selection',qc_curated_addons_public:'addons'};
 window.qcCuratedMemberRead=async(name,args={})=>{
  const token=authEpoch,operation=operations[name],day=args.p_business_date??args.p_date??null;
  if(!verified||!userId||!operation)throw Error('PRO_REQUIRED');
  if(initialRead&&operation==='day'&&day===initialRead.day){const data=initialRead.payload;initialRead=null;return data;}
  const data=await memberRequest(operation,day,token);
  if(token!==authEpoch||!verified)throw Error('SESSION_CHANGED');
  if(data?.ok!==true){deny();throw Error('PRO_REQUIRED');}
  lastVerifiedAt=Date.now();window.qcNoteProAccess?.(userId,true);return data.payload;
 };
 async function verify(token){
  showLoadingShell();
  try{
   const day=businessDay();
   const data=await memberRequest('day',day,token);
   if(token!==authEpoch)return;
   if(data?.ok!==true){deny();return;}
   if(!data.payload||!Array.isArray(data.payload.analysts))throw Error('Invalid curated response');
   initialRead={day,payload:data.payload};
   verified=true;lastVerifiedAt=Date.now();window.qcNoteProAccess?.(userId,true);
   await deadline(loadAssets(),8000);
   const ready=await deadline(Promise.resolve(window.QC_CURATED_DB_READY),8000);
   if(token!==authEpoch||!verified)return;
   if(ready!==true)throw Error('INITIAL_PLAN_READ_FAILED');
   finishLoading();
  }catch(err){
   if(token!==authEpoch)return;
   verified=false;initialRead=null;cancelReads();hideCurated();
   console.warn('精选会员校验/页面加载失败',err?.name||'Error');
   makeGate('精选方案暂时无法加载','连接响应较慢，请重新读取。',null,null);
   const retry=document.createElement('button');retry.type='button';retry.className='curated-retry';retry.textContent='重新读取';retry.onclick=()=>location.reload();gate.appendChild(retry);
  }
 }
 function useSession(session){
  const next=session?.user?.id||null;
  activeSession=session||null;
  if(initialized&&next===userId){showNav(session);return;}
  if(initialized&&next&&userId!==next&&assets){
   // Do not reuse a prior account's cached member page after a user switch.
   hideCurated();location.reload();return;
  }
  initialized=true;userId=next;
  const token=++authEpoch;
  cancelReads();verified=false;initialRead=null;showNav(session);hideCurated();
  if(!next){makeGate('请先登录','登录并开通 Pro 会员后，即可查看精选方案。',loginUrl,'立即登录');return;}
  showLoadingShell();
  setTimeout(()=>{if(token===authEpoch&&userId===next)verify(token);},0);
 }
 for(const id of ['navLogout','desktopLogout']){
  const b=$('#'+id);if(!b)continue;
  b.onclick=async e=>{
   e.preventDefault();
   ++authEpoch;cancelReads();verified=false;initialRead=null;activeSession=null;userId=null;hideCurated();showNav(null);
   makeGate('请先登录','已退出登录。',loginUrl,'立即登录');
   try{await sdk.auth.signOut()}catch(err){console.warn('退出登录失败',err)}
   location.href='index.html';
  };
 }
 if(!sdk){
  showNav(null);makeGate('暂时无法确认登录状态','账号服务未就绪，请刷新页面后重试。',loginUrl,'前往登录');return;
 }
 let receivedEvent=false;
 sdk.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'){receivedEvent=true;useSession(null);}
  else if(event==='INITIAL_SESSION'||event==='SIGNED_IN'){receivedEvent=true;useSession(session);}
  else if(event==='TOKEN_REFRESHED'||event==='USER_UPDATED'){if(session?.user?.id===userId)activeSession=session;else useSession(session);}
 });
 const notice=setTimeout(()=>{
  if(!initialized)makeGate('正在确认登录状态','账号服务响应较慢；如未登录可前往登录页。',loginUrl,'前往登录');
 },1200);
 (window.qcReadPageSession?window.qcReadPageSession():Promise.resolve().then(()=>sdk.auth.getSession())).then(({data,error})=>{
  clearTimeout(notice);if(receivedEvent)return;if(error)throw error;
  useSession(data?.session||null);
 }).catch(err=>{
  clearTimeout(notice);if(receivedEvent)return;
  console.warn('精选入口读取登录会话失败',err);
  showNav(null);makeGate('登录状态暂时无法确认','请刷新页面后重试。',loginUrl,'前往登录');
 });
 // Recheck when the tab becomes visible, so expired membership never remains visible.
 let checking=false;
 document.addEventListener('visibilitychange',async()=>{
  if(document.hidden||!userId||!verified||checking||Date.now()-lastVerifiedAt<60000)return;
  checking=true;const token=authEpoch;
  try{
   const {data,error}=await sdk.rpc('has_active_pro_access');
   if(token!==authEpoch)return;
   if(error||data!==true){deny();}else{lastVerifiedAt=Date.now();window.qcNoteProAccess?.(userId,true);}
  }catch(err){
   if(token===authEpoch){verified=false;initialRead=null;++authEpoch;cancelReads();hideCurated();makeGate('会员权限暂未验证','请检查网络连接后刷新页面。',null,null);}
  }finally{checking=false}
 });
})();