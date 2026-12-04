/* 球场档案 · 精选方案正式会员入口
   Mirror league-entry.js: session => has_active_pro_access => load data.
   No curated data scripts or cache access are performed before Pro verification. */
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
 let authEpoch=0,userId=null,initialized=false,verified=false,assets=null;
 window.qcCuratedVerifiedAccess=()=>verified;
 const makeGate=(heading,desc,target,label)=>{
  gate.hidden=false;
  gate.innerHTML='<h2>'+heading+'</h2><p>'+desc+'</p>'+(target?'<a href="'+target+'">'+label+'</a>':'');
 };
 function hideCurated(){
  content.hidden=true;
  if(overlay)overlay.hidden=true;
  document.body.style.overflow='';
 }
 function showNav(session){
  const logged=Boolean(session?.user);
  for(const node of memberLinks){node.hidden=!logged;node.style.display=logged?'':'none';}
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
   assets=loadScript('internal-test/curated-lab-data-20261019.js?v=20261021publicclean1')
    .then(()=>loadScript('internal-test/curated-db-direct-20261022.js?v=20261202officialstart1'))
    .then(()=>loadScript('internal-test/curated-lab-20261019.js?v=20261202officialstart1'));
  }
  return assets;
 }
 async function verify(token){
  hideCurated();
  makeGate('正在核验会员权限','正在安全确认精选方案的访问资格。');
  try{
   const {data,error}=await sdk.rpc('has_active_pro_access');
   if(token!==authEpoch)return;
   if(error)throw error;
   if(data!==true){
    verified=false;makeGate('精选方案｜Pro会员专享','当前账号已登录，开通或续费 Pro 会员后即可查看三位分析师的精选方案。','profile.html','查看会员服务');
    return;
   }
   verified=true;
   makeGate('正在载入精选方案','会员权限已确认，正在读取最新方案。');
   await loadAssets();
   if(token!==authEpoch||!verified)return;
   content.hidden=false;
   gate.hidden=true;
  }catch(err){
   if(token!==authEpoch)return;
   verified=false;hideCurated();
   console.warn('精选会员校验/页面加载失败',err);
   makeGate('精选方案暂时无法加载','当前无法确认会员权限或加载数据，请刷新页面后重试。',null,null);
  }
 }
 function useSession(session){
  const next=session?.user?.id||null;
  if(initialized&&next===userId){showNav(session);return;}
  if(initialized&&userId&&next&&userId!==next&&assets){
   // Do not reuse a prior account's cached member page after a user switch.
   hideCurated();location.reload();return;
  }
  initialized=true;userId=next;
  const token=++authEpoch;
  verified=false;showNav(session);hideCurated();
  if(!next){makeGate('请先登录','登录并开通 Pro 会员后，即可查看精选方案。',loginUrl,'立即登录');return;}
  // Preload UI code only. Do not preload curated data or execute modules yet.
  for(const src of ['internal-test/curated-db-direct-20261022.js?v=20261202officialstart1','internal-test/curated-lab-20261019.js?v=20261202officialstart1']){
   const link=document.createElement('link');link.rel='preload';link.as='script';link.href=src;document.head?.appendChild(link);
  }
  Promise.resolve().then(()=>{if(token===authEpoch&&userId===next)verify(token);});
 }
 for(const id of ['navLogout','desktopLogout']){
  const b=$('#'+id);if(!b)continue;
  b.onclick=async e=>{
   e.preventDefault();
   ++authEpoch;verified=false;userId=null;hideCurated();showNav(null);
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
  if(document.hidden||!userId||!verified||checking)return;
  checking=true;const token=authEpoch;
  try{
   const {data,error}=await sdk.rpc('has_active_pro_access');
   if(token!==authEpoch)return;
   if(error||data!==true){verified=false;hideCurated();makeGate('精选方案｜Pro会员专享','会员权限需要重新确认；请续费或刷新页面。','profile.html','查看会员服务');}
  }catch(err){
   if(token===authEpoch){verified=false;hideCurated();makeGate('会员权限暂未验证','请检查网络连接后刷新页面。',null,null);}
  }finally{checking=false}
 });
})();