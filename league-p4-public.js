/* P4 shadow rating reader for verified Pro league archive users only.
   Team ratings are pulled on expansion, never preloaded or cached across sessions.
   This is a research-only shadow rating, not a published match prediction. */
(()=>{
 'use strict';
 const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=(v,d=1)=>v===null||v===undefined||v===''?'—':(Number.isFinite(Number(v))?Number(v).toFixed(d):'—');
 const row=(label,value)=>'<div class="p3-small"><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>';
 function hostHtml(comp,teamName,season){
   return '<div class="p3-legacy-host" data-p4-host data-league-code="'+esc(comp?.code||'')+
     '" data-season="'+esc(season||'')+'" data-team-name="'+esc(teamName||'')+'">'+
     '<div class="p3-loading">展开后核验并读取P4影子评级。</div></div>';
 }
 function render(x){
   const r=x.ratings||{},link=x.p3_link||{};
   const low=Boolean(link.low_confidence_baseline);
   const updated=x.updated_at?new Date(x.updated_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'—';
   return '<div class="p3-legacy-wrap">'+
      '<div class="p3-legacy-titlebar"><div><strong>P4｜综合评级（影子参考）</strong>'+
      '<span>'+esc(x.team_name)+'｜'+esc(x.season)+'｜'+esc(x.model_version)+'</span></div></div>'+
      '<div class="p3-grid">'+
       row('综合评分',num(r.overall,2))+row('联赛评级排名',x.league_rank??'—')+
       row('进攻',num(r.attack))+row('防守',num(r.defence))+
      '</div>'+
      '<section class="p3-section"><div class="p3-head"><strong>主客场与阵容评分</strong>'+
      '<span>仅用于数据研究，不代表赛果概率</span></div>'+
      '<div class="p3-summary">'+
       row('主场',num(r.home))+row('客场',num(r.away))+
       row('近期',num(r.recent))+row('半场',num(r.half))+row('阵容',num(r.squad))+
      '</div></section>'+
      '<section class="p3-section"><div class="p3-head"><strong>P3→P4数据证据</strong>'+
      '<span>'+esc(x.quality)+'</span></div>'+
      '<div class="p3-summary">'+
       row('使用正式P3能力评分',link.used?'是':'否')+
       row('赛后阵容核验场次',link.postmatch_roster_matches??'—')+
       row('最新赛后阵容来源',link.latest_roster_source||'待补')+
       row('P3能力评分样本',link.sample_matches??'—')+
       row('质量等级',low?'低置信·沿用能力基线':'正常评级')+
      '</div></section>'+
      '<div class="p3-loading" style="padding:12px">'+
       (low?'本队最新阵容已核验，但球员能力仍沿用历史基线，权重已降低。':'当前为P4影子评级，尚未应用于网站正式赛前预测。')+
       ' 更新时间：'+esc(updated)+'（北京时间）</div></div>';
 }
 async function load(host){
   if(!host||host.dataset.loaded==='1'||host.dataset.loading==='1')return;
   if(window.qcLeagueVerifiedAccess?.()!==true){
     host.innerHTML='<div class="p3-loading">当前账号无联赛档案访问权限。</div>';return;
   }
   host.dataset.loading='1';
   host.innerHTML='<div class="p3-loading">正在安全读取P4影子评级…</div>';
   try{
     if(!window.qcSupabase)throw Error('missing-client');
     const auth=await window.qcSupabase.auth.getSession();
     if(auth.error||!auth.data?.session)throw Error('login-required');
     const {data,error}=await window.qcSupabase.rpc('get_league_team_p4',{
       p_team_query:host.dataset.teamName||'',
       p_league_code:host.dataset.leagueCode||'',
       p_season:host.dataset.season||''
     });
     if(error)throw error;
     if(!data?.ok||data?.status!=='P4_SHADOW_VALID')throw Error(data?.status||'not-ready');
     if(window.qcLeagueVerifiedAccess?.()!==true){
       host.innerHTML='<div class="p3-loading">会员权限已变化，数据已隐藏。</div>';return;
     }
     host.innerHTML=render(data);
     host.dataset.loaded='1';
   }catch(err){
     console.warn('P4 shadow rating not ready',err);
     host.innerHTML='<div class="p3-loading">P4暂不可读取，请重新展开或稍后重试。</div>';
   }finally{delete host.dataset.loading;}
 }
 window.QCP4={hostHtml,load};
})();