if (!window.QC_SUPABASE_URL || !window.QC_SUPABASE_PUBLISHABLE_KEY) {
  console.error('Supabase 配置缺失');
} else if (!window.supabase) {
  console.error('Supabase JS 尚未加载');
} else {
  const QC_AUTO_LOGIN_KEY='qc-auto-login';

  function qcAuthStoragePreference(){
    try{
      return localStorage.getItem(QC_AUTO_LOGIN_KEY) ?? '1';
    }catch(_){
      return null;
    }
  }

  const qcAuthStorage={
    getItem(key){
      try{
        const pref=qcAuthStoragePreference();
        if(pref==='1') return localStorage.getItem(key) ?? sessionStorage.getItem(key);
        if(pref==='0') return sessionStorage.getItem(key);
        // Legacy compatibility: existing users may already have a valid persistent session.
        return sessionStorage.getItem(key) ?? localStorage.getItem(key);
      }catch(_){
        return null;
      }
    },
    setItem(key,value){
      const pref=qcAuthStoragePreference();
      try{
        if(pref==='0'){
          sessionStorage.setItem(key,value);
          localStorage.removeItem(key);
        }else{
          localStorage.setItem(key,value);
          sessionStorage.removeItem(key);
        }
      }catch(_){}
    },
    removeItem(key){
      try{ localStorage.removeItem(key); }catch(_){}
      try{ sessionStorage.removeItem(key); }catch(_){}
    }
  };

  window.qcSetAutoLoginPreference=function(enabled){
    try{
      const key='sb-'+new URL(window.QC_SUPABASE_URL).hostname.split('.')[0]+'-auth-token';
      const previous=qcAuthStorage.getItem(key);
      // Move the existing SDK session before switching the storage preference.
      const target=enabled?localStorage:sessionStorage;
      const other=enabled?sessionStorage:localStorage;
      if(previous!==null) target.setItem(key,previous);
      localStorage.setItem(QC_AUTO_LOGIN_KEY,enabled?'1':'0');
      if(previous!==null) other.removeItem(key);
    }catch(_){}
  };

  window.qcGetAutoLoginPreference=function(){
    try{
      return localStorage.getItem(QC_AUTO_LOGIN_KEY)!=='0';
    }catch(_){
      return false;
    }
  };

  window.qcSupabase = window.supabase.createClient(
    window.QC_SUPABASE_URL,
    window.QC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth:{
        storage:qcAuthStorage,
        persistSession:true,
        autoRefreshToken:true,
        detectSessionInUrl:true
      }
    }
  );
}

/* Navigation-only membership hint. Protected data remains server/RLS gated. */
(function(){
  const sdk=window.qcSupabase;
  if(!sdk)return;
  const key='qc-member-nav-v1';
  let pending=null;
  let navPending=null;
  let authEpoch=0;
  // Share concurrent authoritative checks within a document, without
  // treating a browser-controlled navigation hint as authorization.
  window.qcVerifyPro=async function(){
    if(pending)return pending;
    const epoch=authEpoch;
    let timer;
    const request=Promise.race([
      Promise.resolve().then(()=>sdk.rpc('has_active_pro_access')),
      new Promise(resolve=>{timer=setTimeout(()=>resolve({data:null,error:new Error('Membership verification timeout')}),5000);})
    ]).then(result=>epoch===authEpoch?result:{data:null,error:new Error('Session changed')})
      .finally(()=>clearTimeout(timer));
    pending=request;
    try{return await request}finally{if(pending===request)pending=null;}
  };
  window.qcClearMemberNav=function(){try{sessionStorage.removeItem(key)}catch(_){}};
  window.qcMemberNavCheck=async function(session,force=false){
    const id=session?.user?.id;
    if(!id)return {data:false,error:null};
    if(!force){
      try{
        const c=JSON.parse(sessionStorage.getItem(key)||'null');
        if(c?.id===id && c.until>Date.now() && c.pro===true)
          return {data:true,error:null};
      }catch(_){}
    }
    if(navPending?.id===id)return navPending.promise;
    const promise=(async()=>{
      const result=await window.qcVerifyPro();
      if(!result.error && result.data===true){
        try{sessionStorage.setItem(key,JSON.stringify({id,pro:true,until:Math.min(Date.now()+60000,(session.expires_at||0)*1000)}))}catch(_){}
      }else window.qcClearMemberNav();
      return result;
    })();
    navPending={id,promise};
    try{return await promise}finally{if(navPending?.promise===promise)navPending=null}
  };
  let currentUser=null;
  sdk.auth.onAuthStateChange((event,session)=>{
    const id=session?.user?.id||null;
    if(event==='SIGNED_OUT'||event==='USER_UPDATED'||(currentUser&&currentUser!==id)){
      authEpoch++;pending=null;navPending=null;
      window.qcClearMemberNav();
    }
    currentUser=id;
  });
  // UI-only identity hint: never use it to authorize protected records.
  window.qcMemberNavHint=function(){
    try{
      const c=JSON.parse(sessionStorage.getItem(key)||'null');
      return c?.pro===true&&c.until>Date.now()?c:null;
    }catch(_){return null;}
  };
})();

/* Tab-scoped private snapshot cache. Callers must pass freshly verified access.
   Never store credentials or live settlement state here. */
(()=>{
 const prefix='qc-private-snapshot-v1:';
 const sdk=window.qcSupabase;if(!sdk)return;
 let user=null;
 function clear(){try{for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith(prefix))sessionStorage.removeItem(k);}}catch(_){}}
 sdk.auth.onAuthStateChange((event,session)=>{
   const next=session?.user?.id||null;
   if(event==='SIGNED_OUT'||event==='USER_UPDATED'||(user&&user!==next))clear();
   user=next;
 });
 const key=(access,kind,id)=>access?.isPro===true&&access?.loggedIn===true&&access.userId&&access.userId===user?prefix+access.userId+':'+kind+':'+id:null;
 window.qcPrivateSnapshot={
   read(access,kind,id,maxAge=({detail:86400000,overview:1800000,curated:1800000,league:86400000,profile:1800000}[kind]||60000)){try{const k=key(access,kind,id);if(!k)return null;const c=JSON.parse(sessionStorage.getItem(k)||'null');return c&&Date.now()-c.at>=0&&Date.now()-c.at<maxAge?c.value:null;}catch(_){return null;}},
   write(access,kind,id,value){try{const k=key(access,kind,id);if(k&&value)sessionStorage.setItem(k,JSON.stringify({at:Date.now(),value}));}catch(_){}},
   clear
 };
})();
