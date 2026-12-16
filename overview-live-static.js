// Static-first public schedule reader.
// This file contains only public fixture, score/status and local crest paths.
// It never reads Pro snapshots or model/AI fields.
(function(){
  if(typeof window==='undefined') return;
  const memory=new Map();
  let manifestPromise=null;
  // Avoid a forced same-origin manifest roundtrip on rapid cross-page navigation.
  // The public fixture version index is reusable for at most 12 seconds.
  let manifestCheckedAt=0;
  const manifestReuseMs=12000;
  const manifestKey='qc-live-schedule-manifest-v1';
  const localKey=ds=>'qc-live-schedule-v1-'+ds;

  function readJson(key){
    try{ return JSON.parse(localStorage.getItem(key)||'null'); }catch(_){ return null; }
  }
  function writeJson(key,value){
    try{ localStorage.setItem(key,JSON.stringify(value)); }catch(_){}
  }
  function normalizeRows(payload,ds){
    const rows=Array.isArray(payload?.rows)?payload.rows:[];
    const count=Number(payload?.match_count||0);
    if(!rows.length || rows.length!==count || rows.some(m=>
      !m?.id || String(m.business_date||'')!==ds || !m.home_team_name || !m.away_team_name
    )) return null;
    const catalog=window.QC_TEAM_LOGO_CATALOG||{};
    return rows.map(row=>{
      const m={...row};
      const home=String(m.home_team_name||''),away=String(m.away_team_name||'');
      m._homeLogoUrl=catalog.by_team?.[home]||m._homeLogoUrl||'';
      m._awayLogoUrl=catalog.by_team?.[away]||m._awayLogoUrl||'';
      m._jcScheduleSnapshot=true;
      m._qcStaticLiveSchedule=true;
      m.jc_model_outputs=[];
      // Only publicly collected official odds are embedded in this static
      // schedule. Locked predictions and AI remain server-protected.
      const staticOdds=Array.isArray(m.jc_market_snapshots)
        ? m.jc_market_snapshots.filter(x=>x && ['had','hhad','crs','ttg','hafu'].includes(x.pool_code))
        : [];
      m.jc_market_snapshots=staticOdds;
      // If the public odds publisher has not run yet, the original safe
      // market hydration stays enabled as a backwards-compatible fallback.
      m._jcLatestSnapshotsLoaded=Boolean(m._jcMarketsComplete && staticOdds.length);
      m._jcModelsLoaded=false;
      m._jcModelsLoading=false;
      m._jcModelLoadFailed=false;
      return m;
    });
  }
  // Terminate stalled same-origin fetches, including a stalled response body.
  // Only public static files use this helper; Auth/RLS requests are unchanged.
  async function fetchPublicJSON(url,cache){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),3000);
    try{
      const res=await fetch(url,{cache,signal:controller.signal});
      if(!res.ok) throw new Error('public static HTTP '+res.status);
      return await res.json();
    }finally{clearTimeout(timer);}
  }
  async function loadManifest(force=false){
    const now=Date.now();
    const cached=readJson(manifestKey);
    if(!force && manifestPromise && now>=manifestCheckedAt &&
       now-manifestCheckedAt<manifestReuseMs) return manifestPromise;
    // Cache only the public version manifest, never Pro or FINAL content.
    if(!force && cached?.version===1 && cached?.dates &&
       Number.isFinite(Number(cached.checkedAt)) && Number(cached.checkedAt)>0 &&
       now>=Number(cached.checkedAt) && now-Number(cached.checkedAt)<manifestReuseMs){
      manifestCheckedAt=Number(cached.checkedAt);
      manifestPromise=Promise.resolve(cached);
      return manifestPromise;
    }
    manifestCheckedAt=now;
    manifestPromise=fetchPublicJSON('data/overview/live-schedule-manifest.json','no-cache')
      .then(value=>{
        if(value?.version!==1 || !value?.dates || typeof value.dates!=='object')
          throw new Error('invalid live schedule manifest');
        manifestCheckedAt=Date.now();
        writeJson(manifestKey,{...value,checkedAt:manifestCheckedAt});
        return value;
      })
      .catch(error=>{
        manifestPromise=null;
        if(cached?.version===1 && cached?.dates) return cached;
        throw error;
      });
    return manifestPromise;
  }
  // Share concurrent same-date reads; forced refresh remains independent.
  const pendingReads=new Map();
  function qcFetchLiveScheduleDate(dateStr,force=false){
    const ds=String(dateStr||'');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(ds)) return Promise.resolve(null);
    const key=ds+'|'+(force?'force':'normal');
    if(pendingReads.has(key)) return pendingReads.get(key);
    const work=readLiveScheduleDate(ds,force).finally(()=>{
      if(pendingReads.get(key)===work) pendingReads.delete(key);
    });
    pendingReads.set(key,work);
    return work;
  }
  async function readLiveScheduleDate(dateStr,force=false){
    const ds=String(dateStr||'');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(ds)) return null;
    const cached=memory.get(ds);
    const local=readJson(localKey(ds));
    // Public roster cache is retained until a validated replacement arrives.
    // Revalidate in the background; never block date navigation on the index.
    if(!force){
      const rows=local?.payload ? normalizeRows(local.payload,ds) : null;
      const result=cached?.result || (rows ? {data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true,fromLocalCache:true} : null);
      if(result){
        const version=cached?.version || local?.version;
        memory.set(ds,{version,result});
        loadManifest(false).then(manifest=>{
          const entry=manifest?.dates?.[ds];
          if(entry && entry.version!==version) return qcFetchLiveScheduleDate(ds,true);
        }).catch(()=>{});
        return result;
      }
    }
    // Active/future official odds change before kickoff. Verify the tiny
    // public version index before accepting a previously cached roster.
    // Completed history retains its original instant cache path.
    // The previous calendar day remains live until 10:00 Beijing.
    const beijingToday=new Date(Date.now()-2*3600000).toISOString().slice(0,10);
    let freshManifest=null;
    if(!force && ds>=beijingToday){
      try{ freshManifest=await loadManifest(false); }
      catch(error){ console.warn('公开赛程索引暂不可用，保留已验证缓存',error); }
    }
    const currentVersion=freshManifest?.dates?.[ds]?.version;
    if(!force && cached?.result && (!freshManifest || currentVersion===cached.version))
      return cached.result;
    if(!force && local?.payload && (!freshManifest || currentVersion===local.version)){
      const localRows=normalizeRows(local.payload,ds);
      if(localRows){
        const localResult={data:localRows,error:null,fromScheduleSnapshot:true,
          fromLiveStaticSchedule:true,fromLocalCache:true};
        memory.set(ds,{version:local.version,result:localResult});
        if(!freshManifest) loadManifest(true).then(async manifest=>{
          const entry=manifest.dates?.[ds];
          if(!entry || entry.version===local.version) return;
          const payload=await fetchPublicJSON(entry.file+'?v='+encodeURIComponent(entry.version),'force-cache');
          if(payload?.business_date!==ds || Number(payload.match_count)!==Number(entry.match_count)) return;
          const rows=normalizeRows(payload,ds);
          if(!rows) return;
          writeJson(localKey(ds),{version:entry.version,payload});
          const result={data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true};
          memory.set(ds,{version:entry.version,result});
        }).catch(()=>{});
        return localResult;
      }
    }
    try{
      const manifest=await loadManifest(force);
      const entry=manifest.dates?.[ds];
      if(!entry || typeof entry.file!=='string' || !/^[\w./-]+\.json$/.test(entry.file)) {
        if(local?.version && local?.payload) {
          const rows=normalizeRows(local.payload,ds);
          if(rows) return {data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true,fromLocalCache:true};
        }
        return null;
      }
      if(!force && local?.version===entry.version && local?.payload &&
         Number(local.payload.match_count)===Number(entry.match_count)){
        const rows=normalizeRows(local.payload,ds);
        if(rows){
          const result={data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true,fromLocalCache:true};
          memory.set(ds,{version:entry.version,result});
          // The manifest version and validated local row count agree.
          // A versioned immutable file needs no duplicate background download.
          return result;
        }
      }
      const payload=await fetchPublicJSON(entry.file+'?v='+encodeURIComponent(entry.version),'force-cache');
      if(payload?.business_date!==ds || Number(payload.match_count)!==Number(entry.match_count))
        throw new Error('live schedule integrity check failed');
      const rows=normalizeRows(payload,ds);
      if(!rows) throw new Error('live schedule row validation failed');
      writeJson(localKey(ds),{version:entry.version,payload});
      const result={data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true};
      memory.set(ds,{version:entry.version,result});
      return result;
    }catch(error){
      console.warn('静态赛程读取失败，回退兼容读取',ds,error);
      if(local?.payload){
        const rows=normalizeRows(local.payload,ds);
        if(rows) return {data:rows,error:null,fromScheduleSnapshot:true,fromLiveStaticSchedule:true,fromLocalCache:true};
      }
      return null;
    }
  }
  // Public fixture dates are visible as soon as intake publishes static JSON,
  // independently of whether the 12:00-next-10:00 business day has started.
  window.qcGetPublishedScheduleDates=async function(){
    try{
      const manifest=await loadManifest();
      return Object.keys(manifest?.dates||{}).filter(ds=>
        /^\d{4}-\d{2}-\d{2}$/.test(ds) &&
        manifest.dates[ds]?.match_count>0);
    }catch(error){
      console.warn('公开静态赛程日期索引暂不可用',error);
      return [];
    }
  };
  window.qcFetchLiveScheduleDate=qcFetchLiveScheduleDate;
  window.addEventListener('load',()=>{
    const tomorrow=new Date(Date.now()+8*3600000+86400000).toISOString().slice(0,10);
    qcFetchLiveScheduleDate(tomorrow).catch(()=>{});
  },{once:true});

})();