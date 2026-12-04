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
  function paint(session){
    const user=session?.user||null, logged=Boolean(user?.id);
    const set=(id,show,style='')=>{
      const el=document.getElementById(id);if(!el)return;
      el.hidden=!show;el.style.display=show?style:'none';
    };
    for(const el of document.querySelectorAll('[data-qc-member-nav]')){
      el.hidden=!logged;el.style.display=logged?'':'none';
    }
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
    snapshot={data:{session:session||null},error};
    window.qcPageSessionSnapshot=snapshot;
    if(!error)paint(session);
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
})();
