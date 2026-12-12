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

/* Navigation-only membership hint. Protected data remains server/RLS gated. */
(function(){
  const sdk=window.qcSupabase;
  if(!sdk)return;
  const key='qc-member-nav-v1';
  let pending=null;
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
    if(pending?.id===id)return pending.promise;
    const promise=(async()=>{
      const result=await sdk.rpc('has_active_pro_access');
      if(!result.error && result.data===true){
        try{sessionStorage.setItem(key,JSON.stringify({id,pro:true,until:Math.min(Date.now()+60000,(session.expires_at||0)*1000)}))}catch(_){}
      }else window.qcClearMemberNav();
      return result;
    })();
    pending={id,promise};
    try{return await promise}finally{if(pending?.promise===promise)pending=null}
  };
  sdk.auth.onAuthStateChange((event)=>{
    if(event==='SIGNED_OUT'||event==='USER_UPDATED')window.qcClearMemberNav();
  });
})();
