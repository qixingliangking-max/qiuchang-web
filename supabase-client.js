if (!window.QC_SUPABASE_URL || !window.QC_SUPABASE_PUBLISHABLE_KEY) {
  console.error('Supabase 配置缺失');
} else if (!window.supabase) {
  console.error('Supabase JS 尚未加载');
} else {
  const QC_AUTO_LOGIN_KEY='qc-auto-login';

  function qcAuthStoragePreference(){
    try{
      return localStorage.getItem(QC_AUTO_LOGIN_KEY);
    }catch(_){
      return null;
    }
  }

  const qcAuthStorage={
    getItem(key){
      try{
        const pref=qcAuthStoragePreference();
        if(pref==='1') return localStorage.getItem(key);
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
      localStorage.setItem(QC_AUTO_LOGIN_KEY,enabled?'1':'0');
    }catch(_){}
  };

  window.qcGetAutoLoginPreference=function(){
    try{
      return localStorage.getItem(QC_AUTO_LOGIN_KEY)==='1';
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

/* One SDK session restoration per page; early navigation only.
   No cached entitlement or private data. No SDK calls in auth callbacks. */
(()=>{
  const sdk=window.qcSupabase;
  if(!sdk)return;
  let snapshot=null,resolveReady,timer;
  const ready=new Promise(resolve=>{resolveReady=resolve;});
  const hintKey='qc-member-nav-hint-v1';
  let known=null,proRead=null,proReadAt=0,proReadUser=null;
  const readHint=id=>{try{const h=JSON.parse(sessionStorage.getItem(hintKey)||'null');return h?.id===id&&h.until>Date.now()?h:null;}catch(_){return null;}};
  window.qcPaintMemberNav=session=>{
    const id=session?.user?.id||null;
    const allowed=Boolean(id&&(known?.id===id&&known.until>Date.now()?known.allowed:readHint(id)?.allowed));
    for(const el of document.querySelectorAll('[data-qc-member-nav]')){el.hidden=!allowed;el.style.display=allowed?'':'none';}
  };
  window.qcNoteProAccess=(id,allowed)=>{
    if(!id||snapshot?.data?.session?.user?.id!==id)return;
    known={id,allowed:allowed===true,until:Date.now()+90000};
    try{sessionStorage.setItem(hintKey,JSON.stringify(known));}catch(_){}
    window.qcPaintMemberNav(snapshot.data.session);
  };
  // Authenticated read-only requests avoid the SDK auth-lock queue.
  // Membership is still checked on the server, and no private data is cached.
  let authGeneration=0;
  window.qcReadAuthorized=async(path,options={},session=null)=>{
    const current=snapshot?.data?.session;
    const s=current||session;
    if(!s?.user?.id||!s.access_token||(snapshot&&!current)||(session&&current&&session.user?.id!==current.user?.id))throw Error('SESSION_CHANGED');
    const id=s.user.id,gen=authGeneration;
    if(!['/rpc/has_active_pro_access','/rpc/qc_member_league_directory_v1'].includes(path)&&!path.startsWith('/jc_overview_prediction_snapshots?'))throw Error('UNSUPPORTED_READ');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),path==='/rpc/has_active_pro_access'?4000:8000);
    try{
      const res=await fetch(window.QC_SUPABASE_URL.replace(/\/$/,'')+'/rest/v1'+path,{method:options.method||'GET',body:options.body,cache:'no-store',signal:controller.signal,headers:{apikey:window.QC_SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+s.access_token,'Content-Type':'application/json',Accept:'application/json'}});
      if(!res.ok)throw Error('MEMBER_READ_HTTP_'+res.status);
      const data=await res.json();
      if(gen!==authGeneration||snapshot?.data?.session?.user?.id!==id)throw Error('SESSION_CHANGED');
      return {data,error:null};
    }finally{clearTimeout(timer);}
  };
  // Cache only the navigation display hint. The protected reads always verify
  // Pro on the server, and the hint cannot authorize any protected payload.
  window.qcGetPageProAccess=async(force=false)=>{
    const result=await window.qcReadPageSession();
    if(result?.error)return {data:null,error:result.error};
    const id=result?.data?.session?.user?.id;
    if(!id)return {data:false,error:null};
    if(!force&&proRead&&proReadUser===id&&Date.now()-proReadAt<30000)return proRead;
    proReadUser=id;proReadAt=Date.now();
    proRead=Promise.resolve().then(()=>window.qcReadAuthorized('/rpc/has_active_pro_access',{method:'POST',body:'{}'},result.data.session)).then(res=>{
      if(!res.error)window.qcNoteProAccess(id,res.data===true);return res;
    }).catch(error=>({data:null,error}));
    return proRead;
  };
  function paint(session){
    const user=session?.user||null, logged=Boolean(user?.id);
    const set=(id,show,style='')=>{
      const el=document.getElementById(id);if(!el)return;
      el.hidden=!show;el.style.display=show?style:'none';
    };
    window.qcPaintMemberNav(session);
    set('navLogin',!logged,'block');set('navRegister',!logged,'block');
    set('navProfile',logged,'block');set('navLogout',logged,'block');
    set('desktopLogin',!logged,'inline-flex');set('desktopRedeem',logged,'inline-flex');
    set('desktopAccount',logged,'inline-flex');set('desktopLogout',logged,'inline-flex');
    const account=document.getElementById('desktopAccount');
    if(account){
      const id=user?.id||'';
      if(account.dataset.qcNavUser!==id){
        account.dataset.qcNavUser=id;
        account.textContent=user?.email?user.email.split('@')[0]:'个人中心';
      }
    }
  }
  function settle(session,error=null){
    const before=snapshot?.data?.session?.user?.id||null,after=session?.user?.id||null;
    if(before!==after)authGeneration++;
    if(!after||before&&before!==after){known=null;proRead=null;try{sessionStorage.removeItem(hintKey);}catch(_){}}
    snapshot={data:{session:session||null},error};
    window.qcPageSessionSnapshot=snapshot;
    if(!error){
      window.qcFootballPaintSession?.(session);
      paint(session);
      const memberPage=document.getElementById('leagueRecordRoot')||document.getElementById('curatedMemberGate')||document.getElementById('jcLiveCards');
      if(after&&!memberPage&&document.querySelectorAll('[data-qc-member-nav]').length)
        setTimeout(()=>{if(snapshot?.data?.session?.user?.id===after)window.qcGetPageProAccess().catch(()=>{});},0);
    }
    if(error)window.qcFootballAuthUnavailable?.();
    if(resolveReady){
      clearTimeout(timer);
      const done=resolveReady;resolveReady=null;
      setTimeout(()=>done(snapshot),0);
    }
  }
  window.qcReadPageSession=()=>snapshot?Promise.resolve(snapshot):ready;
  sdk.auth.onAuthStateChange((event,session)=>{
    if(['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','USER_UPDATED','PASSWORD_RECOVERY'].includes(event))
      settle(event==='SIGNED_OUT'?null:session);
  });
  timer=setTimeout(()=>{
    if(snapshot)return;
    Promise.resolve().then(()=>sdk.auth.getSession()).then(({data,error})=>{
      if(!snapshot)settle(data?.session||null,error||null);
    }).catch(error=>{if(!snapshot)settle(null,error);});
  },800);
  setTimeout(()=>{if(!snapshot)settle(null,Error('SESSION_RESTORE_TIMEOUT'));},5000);
})();
