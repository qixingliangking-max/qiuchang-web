function $(q, el=document){return el.querySelector(q)}
function $$(q, el=document){return [...el.querySelectorAll(q)]}
function setupDrawer(){const btn=$('#menuBtn'),bd=$('#drawerBackdrop'); if(!btn||!bd)return;btn.onclick=()=>bd.classList.add('open');bd.onclick=e=>{if(e.target===bd)bd.classList.remove('open')}}
function renderIndex(){
 const recap=$('#recapRows'),cards=$('#matchCards');if(!recap||!cards)return;
 recap.innerHTML=QC_DATA.recap.map(r=>`<tr class="${r.hit?'hit':''}"><td><b>${r.n}</b></td><td>${r.time}</td><td><span class="league-tag">${r.league}</span></td><td><span class="home">${r.home}</span><br><b class="score">${r.score}</b><br><span class="away">${r.away}</span></td><td>${r.hit?`<span class="hit-ring">${r.direction}</span>`:`<span class="pick">${r.direction}</span>`}</td><td><span class="pick">${r.goals}</span></td><td><span class="pick">${r.htft}</span></td></tr>`).join('');
 cards.innerHTML=QC_DATA.matches.map(m=>`<a class="match-card" href="match.html?id=${m.id}"><div class="match-top"><span>${m.n} · ${m.league}</span><span>${m.time}</span></div><div class="match-main"><div class="team">${m.home}</div><div class="versus">VS</div><div class="team right">${m.away}</div></div><div class="model-grid"><div class="model-chip"><b>模型方向</b><span>${m.direction}</span></div><div class="model-chip"><b>M7</b><span>${m.m7}</span></div><div class="model-chip"><b>M8</b><span>${m.m8}</span></div></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><span class="pill blue">半全场 ${m.htft}</span><span class="pill orange">区间 ${m.range}</span><span class="pill green">置信 ${m.confidence}</span></div></a>`).join('')
}

function qcEscape(value){
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function jcPoolLabel(code){
  return ({had:'胜平负',hhad:'让球胜平负',crs:'比分',ttg:'总进球',hafu:'半全场'})[code] || code;
}

function jcLatestPools(snapshots){
  const latest = {};
  for(const s of snapshots || []){
    const old = latest[s.pool_code];
    if(!old || new Date(s.captured_at || 0) > new Date(old.captured_at || 0)) latest[s.pool_code] = s;
  }
  return latest;
}

function jcOutcomeLabel(poolCode,key){
  const k=String(key ?? '').trim();
  const common={h:'主胜',d:'平',a:'客胜'};
  if(poolCode==='had' || poolCode==='hhad') return common[k] || k;

  if(poolCode==='ttg'){
    const m=k.match(/^s([0-7])$/i);
    if(m) return m[1]==='7' ? '7+球' : m[1]+'球';
    return k;
  }

  if(poolCode==='hafu'){
    const map={
      hh:'胜/胜',hd:'胜/平',ha:'胜/负',
      dh:'平/胜',dd:'平/平',da:'平/负',
      ah:'负/胜',ad:'负/平',aa:'负/负'
    };
    return map[k] || k;
  }

  if(poolCode==='crs'){
    const special={
      's-1sh':'胜其他','s-1sd':'平其他','s-1sa':'负其他',
      's1sh':'胜其他','s1sd':'平其他','s1sa':'负其他'
    };
    if(special[k]) return special[k];
    const m=k.match(/^s(\d{2})s(\d{2})$/i);
    if(m) return Number(m[1])+'-'+Number(m[2]);
    return k;
  }

  return k;
}

function jcOutcomeSort(poolCode,entries){
  const order={
    had:['h','d','a'],
    hhad:['h','d','a'],
    ttg:['s0','s1','s2','s3','s4','s5','s6','s7'],
    hafu:['hh','hd','ha','dh','dd','da','ah','ad','aa']
  }[poolCode];
  if(!order) return entries;
  return [...entries].sort((x,y)=>{
    const xi=order.indexOf(String(x[0]));
    const yi=order.indexOf(String(y[0]));
    return (xi<0?999:xi)-(yi<0?999:yi);
  });
}

function jcOutcomeSummary(pool, poolCode){
  if(!pool || !pool.outcomes) return '—';
  const o = pool.outcomes;
  let entries = Array.isArray(o)
    ? o.map((x,i)=>[x.key || x.label || x.labelZh || String(i+1), x.odds ?? x.value ?? x])
    : Object.entries(o);

  if(!entries.length) return '—';
  entries=jcOutcomeSort(poolCode,entries);

  const limit = poolCode==='crs' ? 40 : 12;
  return entries.slice(0,limit).map(([k,v])=>{
    let val=v;
    let label=jcOutcomeLabel(poolCode,k);
    if(v && typeof v === 'object'){
      val = v.odds ?? v.value ?? v.fixedBonus ?? v.sp ?? '';
      label = v.labelZh || v.label || label;
    }
    return val === '' ? String(label) : String(label)+' '+String(val);
  }).join(' · ');
}

function jcDateTime(m){
  const d = m.match_date || m.business_date || '';
  const t = (m.match_time || '').slice(0,5);
  return [d,t].filter(Boolean).join(' ');
}


function qcBeijingToday(){
  const parts=new Intl.DateTimeFormat('zh-CN',{
    timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date());
  const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return map.year+'-'+map.month+'-'+map.day;
}

function qcBeijingBusinessToday(){
  // 竞彩足球展示日按北京时间切换：
  // 当天赛事通常从中午12点后开始并延续到次日10点前；
  // 00:00-09:59仍归前一竞彩日，10:00起切到新的竞彩日（10-12点为预备窗口）。
  const parts=new Intl.DateTimeFormat('zh-CN',{
    timeZone:'Asia/Shanghai',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'
  }).formatToParts(new Date());
  const map=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  const calendarDate=map.year+'-'+map.month+'-'+map.day;
  const hour=Number(map.hour||0);
  return hour<10 ? qcAddDays(calendarDate,-1) : calendarDate;
}

function qcAddDays(dateStr,days){
  const d=new Date(dateStr+'T12:00:00+08:00');
  d.setUTCDate(d.getUTCDate()+days);
  return d.toLocaleDateString('en-CA',{timeZone:'Asia/Shanghai'});
}

function qcDateLabel(ds){
  const d=new Date(ds+'T12:00:00+08:00');
  if(Number.isNaN(d.getTime())) return ds;
  return (d.getMonth()+1)+'月'+d.getDate()+'日 '+d.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'});
}

function jcBusinessDate(m){
  // 竞彩足球必须按官方销售日/竞彩编号所属星期归档。
  // 例如“周二002”即使 09-23 02:00 开球，也属于 09-22 周二页面。
  return m?.business_date || m?.match_date || '';
}

// The 10/15 周四007 match was postponed: keep its immutable source record
// and complete 14-row static snapshot, but exclude it from published lists.
// Scope this exception to the original business date/fixture, so it cannot
// hide a rescheduled match on a future date.
function qcJcIsVisibleMatch(m){
  return !(jcBusinessDate(m)==='2026-10-15' &&
    String(m?.match_num||'')==='周四007');
}

function qcRenderDateCalendar(selectedDate,availableDates,onSelect,noteText='选择有比赛数据的日期'){
  const box=$('#jcDatePopover');
  if(!box) return;

  const dates=(availableDates||[])
    .map(x=>String(x||''))
    .filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x))
    .sort();
  const avail=new Set(dates);
  const selectedMonth=/^\d{4}-\d{2}/.test(selectedDate||'')
    ? String(selectedDate).slice(0,7)
    : qcBeijingToday().slice(0,7);
  const minMonth=(dates[0]||selectedDate||qcBeijingToday()).slice(0,7);
  const maxMonth=(dates[dates.length-1]||selectedDate||qcBeijingToday()).slice(0,7);
  const monthOptions=[...new Set(dates.map(x=>x.slice(0,7)))];
  if(!monthOptions.includes(selectedMonth)) monthOptions.push(selectedMonth);
  monthOptions.sort();

  function monthShift(monthKey,delta){
    const [y,m]=monthKey.split('-').map(Number);
    const d=new Date(Date.UTC(y,m-1+delta,1,4));
    return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');
  }

  function renderMonth(viewMonth){
    const [year,month]=viewMonth.split('-').map(Number);
    const first=new Date(Date.UTC(year,month-1,1,4));
    const firstWeek=(first.getUTCDay()+6)%7;
    const daysInMonth=new Date(Date.UTC(year,month,0,4)).getUTCDate();
    const canPrev=viewMonth>minMonth;
    const canNext=viewMonth<maxMonth;

    let cells='';
    for(let i=0;i<firstWeek;i++) cells+='<span class="jc-cal-cell empty"></span>';
    for(let day=1;day<=daysInMonth;day++){
      const ds=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
      const has=avail.has(ds);
      const cls=['jc-cal-cell',has?'has-data':'no-data',ds===selectedDate?'selected':''].filter(Boolean).join(' ');
      cells+='<button type="button" class="'+cls+'" data-date="'+ds+'" '+(has?'':'disabled')+'>'+day+'</button>';
    }

    const monthSelectOptions=monthOptions.map(key=>{
      const [oy,om]=key.split('-').map(Number);
      return '<option value="'+key+'" '+(key===viewMonth?'selected':'')+'>'+oy+'年'+om+'月</option>';
    }).join('');

    box.innerHTML=
      '<div class="jc-cal-note">'+qcEscape(noteText)+'</div>'+
      '<div class="jc-cal-head">'+
        '<button type="button" class="jc-cal-month-btn" data-cal-shift="-1" aria-label="上一个月" '+(canPrev?'':'disabled')+'>‹</button>'+
        '<select class="jc-cal-month-select" aria-label="选择月份">'+monthSelectOptions+'</select>'+
        '<button type="button" class="jc-cal-month-btn" data-cal-shift="1" aria-label="下一个月" '+(canNext?'':'disabled')+'>›</button>'+
      '</div>'+
      '<div class="jc-cal-week"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>'+
      '<div class="jc-cal-grid">'+cells+'</div>';

    const monthSelect=$('.jc-cal-month-select',box);
    if(monthSelect) monthSelect.onchange=()=>{
      if(monthSelect.value) renderMonth(monthSelect.value);
    };
    box.querySelectorAll('.jc-cal-month-btn').forEach(btn=>{
      btn.onclick=e=>{
        e.preventDefault();
        e.stopPropagation();
        if(btn.disabled) return;
        renderMonth(monthShift(viewMonth,Number(btn.dataset.calShift||0)));
      };
    });
    box.querySelectorAll('.jc-cal-cell.has-data').forEach(btn=>{
      btn.onclick=()=>{onSelect(btn.dataset.date);box.hidden=true;};
    });
  }

  renderMonth(selectedMonth);
}


function jcPoolNumber(pool,key){
  if(!pool || !pool.outcomes) return null;
  const raw=pool.outcomes[key];
  if(raw==null) return null;
  if(typeof raw==='object') return raw.odds ?? raw.value ?? raw.fixedBonus ?? raw.sp ?? null;
  return raw;
}

function jcApiLiveInfo(m){
  const p=m?._apiFootballLive || null;
  const short=String(p?.status?.short || '').trim().toUpperCase();
  const elapsed=Number(p?.status?.elapsed);
  const home=p?.goals?.home;
  const away=p?.goals?.away;
  const htHome=p?.score?.halftime?.home;
  const htAway=p?.score?.halftime?.away;
  const finished=['FT','AET','PEN','CANC','ABD','AWD','WO'].includes(short);
  const notStarted=['NS','TBD','PST'].includes(short);
  const started=Boolean(short && !notStarted) || (home!=null && away!=null && Number.isFinite(elapsed));
  const current=(started && home!=null && away!=null)?String(home)+'-'+String(away):'';
  const ht=(htHome!=null && htAway!=null)?String(htHome)+'-'+String(htAway):'';
  return {short,elapsed:Number.isFinite(elapsed)?elapsed:null,started,finished,current,ht};
}

function jcMatchStatusLabel(m,today){
  const api=jcApiLiveInfo(m);
  const rawStatus=String(m?.raw?.matchStatusName || m?.match_status || '').trim();
  const officialFt=String(m?.raw?.sectionsNo999 || '').trim();

  // Public UI intentionally has no live-score state. Backend may keep polling,
  // but scores/minutes are only exposed after the match is confirmed finished.
  if(api.finished || officialFt || /完成|结束|finished/i.test(rawStatus)) return '完赛';

  if(api.short==='PST' || /延期/.test(rawStatus)) return '延期';
  if(api.short==='CANC' || /取消/.test(rawStatus)) return '取消';
  if(api.short==='ABD' || /中止/.test(rawStatus)) return '中止';

  return '未开赛';
}

// A final settlement is authoritative only when the backend marks the match
// completed AND has written the full-time result. In-play numbers are ignored.
function qcIsConfirmedFinal(m){
  const status=String(m?.raw?.matchStatusName||'')+' '+String(m?.match_status||'');
  const ft=String(m?.raw?.sectionsNo999||'').trim();
  const ht=String(m?.raw?.sectionsNo1||'').trim();
  // Full + half are both required before freezing a settlement; an FT-only
  // partial row must keep polling and must not create an incomplete hit card.
  return /(?:已结束|完赛|已完成|finished|final)/i.test(status) &&
    /^\d{1,2}[:\-]\d{1,2}$/.test(ft) && /^\d{1,2}[:\-]\d{1,2}$/.test(ht);
}

// Apply the settlement atomically once per fixture. Never copy other dynamic
// properties across: fixture, odds, crests, FINAL and pregame report are frozen.
function qcApplyOnceFinal(old,fresh){
  if(!old || !fresh || qcIsConfirmedFinal(old) || !qcIsConfirmedFinal(fresh))
    return old;
  return {
    ...old,
    match_status:fresh.match_status||old.match_status,
    raw:{
      ...(old.raw||{}),
      sectionsNo999:fresh.raw.sectionsNo999,
      sectionsNo1:fresh.raw.sectionsNo1||old.raw?.sectionsNo1||'',
      matchStatusName:fresh.raw.matchStatusName||'已结束'
    }
  };
}

function jcScoreInfo(m){
  const officialFt=String(m?.raw?.sectionsNo999 || '').trim().replace(':','-');
  const officialHt=String(m?.raw?.sectionsNo1 || '').trim().replace(':','-');
  const api=jcApiLiveInfo(m);
  const rawStatus=String(m?.raw?.matchStatusName || m?.match_status || '').trim();
  const finished=api.finished || /(?:已结束|完赛|已完成|finished|final)/i.test(rawStatus);
  const ft=finished ? (officialFt || api.current || '') : '';
  const ht=finished ? (officialHt || api.ht || '') : '';
  // Keep actual started state internally for access/automation logic, but never
  // surface an in-progress score through the public render helpers.
  const started=api.started || Boolean(officialFt);
  const current=finished ? ft : '';
  return {ft,ht,current,started,finished,elapsed:api.elapsed,statusShort:api.short};
}

function jcShouldFetchLive(m){
  const t=new Date(m?.kickoff_at || '').getTime();
  if(!Number.isFinite(t)) return false;
  const now=Date.now();
  // 覆盖开赛前20分钟至赛后约26小时，方便昨日回看读取已缓存完赛比分。
  return t<=now+20*60*1000 && t>=now-26*60*60*1000;
}

async function jcAttachLiveScores(rows){
  // Browsers never call the score-recovery Edge Function directly.
  // The backend ESPN/API-Football recovery chain writes confirmed status/scores to jc_matches;
  // frontend pages only read those persisted rows, preventing user traffic from amplifying quota usage.
  return rows||[];
}

function jcRelativeDayLabel(dateStr,today){
  if(dateStr===today) return '今天';
  if(dateStr===qcAddDays(today,1)) return '明天';
  if(dateStr===qcAddDays(today,2)) return '后天';
  return '';
}

function jcRenderOddsMini(pools){
  const had=pools.had;
  const hhad=pools.hhad;
  const cell=v=>v==null?'<span class="muted-dash">—</span>':qcEscape(v);
  return '<div class="jc-mini-odds">'+
    '<div class="jc-mini-head"><span>玩法</span><span>主胜</span><span>平局</span><span>客胜</span></div>'+
    '<div class="jc-mini-row"><b class="jc-play-tag blue">胜平负</b><strong>'+cell(jcPoolNumber(had,'h'))+'</strong><strong>'+cell(jcPoolNumber(had,'d'))+'</strong><strong>'+cell(jcPoolNumber(had,'a'))+'</strong></div>'+
    '<div class="jc-mini-row"><b class="jc-play-tag orange">让球胜平负'+(hhad?.goal_line?' '+qcEscape(hhad.goal_line):'')+'</b><strong>'+cell(jcPoolNumber(hhad,'h'))+'</strong><strong>'+cell(jcPoolNumber(hhad,'d'))+'</strong><strong>'+cell(jcPoolNumber(hhad,'a'))+'</strong></div>'+
  '</div>';
}

function jcRenderLeagueFilters(rows,activeLeague,onChange){
  const box=$('#jcLeagueFilters');
  if(!box) return;
  const counts={};
  rows.forEach(m=>{
    const league=m.league_name || m.league_short_name || '其他';
    counts[league]=(counts[league]||0)+1;
  });
  const leagues=Object.keys(counts);
  const all=[{key:'全部',label:'全部赛事',count:rows.length},...leagues.map(x=>({key:x,label:x,count:counts[x]}))];
  box.innerHTML=all.map(item=>
    '<button type="button" class="'+(activeLeague===item.key?'active':'')+'" data-league="'+qcEscape(item.key)+'">'+
      '<span class="jc-filter-check">'+(activeLeague===item.key?'✓':'')+'</span>'+
      '<span class="jc-filter-name">'+qcEscape(item.label)+'</span>'+
      '<b>'+item.count+'</b>'+
    '</button>'
  ).join('');
  $('button',box).forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      onChange(btn.dataset.league || '全部');
    };
  });
}

function jcRenderCompactFixtures(rows,today,emptyText){
  if(!rows.length) return '<div class="profile-card">'+qcEscape(emptyText || '暂无比赛')+'</div>';
  const ordered=[...rows].sort((a,b)=>String(a.match_num||'').localeCompare(String(b.match_num||''),'zh-CN',{numeric:true}));
  return '<div class="jc-compact-list">'+ordered.map(m=>{
    const score=jcScoreInfo(m);
    const status=jcMatchStatusLabel(m,today);
    const league=qcEscape(m.league_name || m.league_short_name || '—');
    const num=qcEscape(m.match_num || '竞彩');
    const time=qcEscape((m.match_time || '').slice(0,5) || '—');
    const home=qcEscape(m.home_team_name || '—');
    const away=qcEscape(m.away_team_name || '—');
    const middle=score.current?qcEscape(score.current):'VS';
    const ht=score.ht?'<span class="jc-compact-ht">半 '+qcEscape(score.ht)+'</span>':'';
    return '<a class="jc-compact-match" href="jc-match.html?id='+encodeURIComponent(m.id)+'">'+
      '<div class="jc-compact-top"><span><b>'+num+'</b><em>'+league+'</em></span><time>'+time+'</time></div>'+
      '<div class="jc-compact-main">'+
        '<strong class="jc-compact-team">'+home+'</strong>'+
        '<div class="jc-compact-score"><b>'+middle+'</b>'+ht+'</div>'+
        '<strong class="jc-compact-team away">'+away+'</strong>'+
      '</div>'+
      '<div class="jc-compact-status">'+qcEscape(status)+'</div>'+
    '</a>';
  }).join('')+'</div>';
}

function jcRenderFutureGrid(rows,today){
  return jcRenderCompactFixtures(rows,today,'这一天暂时没有符合筛选条件的比赛。');
}


function jcRenderTodayLayout(rows,today){
  return jcRenderCompactFixtures(rows,today,'今天暂时没有采集到竞彩足球赛程。');
}


function jcResultTextByScore(score){
  const parts=String(score||'').split('-').map(Number);
  if(parts.length!==2 || parts.some(n=>!Number.isFinite(n))) return '—';
  return parts[0]>parts[1]?'主胜':parts[0]<parts[1]?'客胜':'平';
}

function jcShortResultByScore(score){
  const parts=String(score||'').split('-').map(Number);
  if(parts.length!==2 || parts.some(n=>!Number.isFinite(n))) return '—';
  return parts[0]>parts[1]?'胜':parts[0]<parts[1]?'负':'平';
}

function jcHandicapResult(score,goalLine){
  const parts=String(score||'').split('-').map(Number);
  const line=Number(goalLine);
  if(parts.length!==2 || parts.some(n=>!Number.isFinite(n)) || !Number.isFinite(line)) return '';
  const adjusted=parts[0]+line;
  const r=adjusted>parts[1]?'胜':adjusted<parts[1]?'负':'平';
  const label=(line>0?'+':'')+String(line);
  return label+'让'+r;
}

let qcAccessStatePromise=null;
let qcLastAccessState=null;

// One shared SDK session read for page startup. Only the Supabase server
// determines access to protected prediction/report rows.
let qcSharedSessionPromise=null;
let qcSharedSessionBound=false;
let qcInitialAuthEventPromise=null;
let qcInitialAuthEventResolve=null;
function qcGetSharedSession(forceFresh=false){
  if(!window.qcSupabase)
    return Promise.resolve({data:{session:null},error:null});
  // After login.html returns to the site, the INITIAL_SESSION race may have
  // resolved to an empty value before restored storage becomes available.
  // A retry must make a NEW SDK read, never await the same settled guest result.
  if(forceFresh){
    const refreshed=Promise.resolve()
      .then(()=>window.qcSupabase.auth.getSession())
      .catch(error=>({data:{session:null},error}));
    return refreshed.then(result=>{
      if(result?.data?.session) qcSharedSessionPromise=Promise.resolve(result);
      return result;
    });
  }
  if(!qcSharedSessionBound){
    qcSharedSessionBound=true;
    // Supabase emits INITIAL_SESSION once the SDK restores its storage state.
    // Accept that authoritative SDK event even if an earlier getSession()
    // remains queued behind a mobile WebView auth/refresh lock.
    qcInitialAuthEventPromise=new Promise(resolve=>{
      qcInitialAuthEventResolve=resolve;
    });
    window.qcSupabase.auth.onAuthStateChange((event,session)=>{
      // Never await an SDK auth call inside the callback (auth-lock safety).
      if(['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED',
          'USER_UPDATED','PASSWORD_RECOVERY'].includes(event)){
        const current={data:{session:session||null},error:null};
        qcSharedSessionPromise=Promise.resolve(current);
        if(qcInitialAuthEventResolve){
          qcInitialAuthEventResolve(current);
          qcInitialAuthEventResolve=null;
        }
      }
    });
  }
  if(!qcSharedSessionPromise){
    // Exactly one primed SDK read, raced against its auth-state event.
    // Neither route grants Pro: has_active_pro_access remains mandatory.
    const sdkRead=(window.qcHomeEarlySession
      ? Promise.resolve(window.qcHomeEarlySession)
      : Promise.resolve().then(()=>window.qcSupabase.auth.getSession()))
      .catch(error=>({data:{session:null},error}));
    qcSharedSessionPromise=Promise.race([sdkRead,qcInitialAuthEventPromise]);
  }
  return qcSharedSessionPromise;
}

// Mobile embedded browsers sometimes leave the SDK lock or a network RPC
// unresolved. Fail closed after a finite deadline rather than freezing the
// protected homepage behind '正在确认登录状态' forever.
function qcAuthDeadline(work,ms){
  let timer;
  return Promise.race([
    Promise.resolve(work).then(value=>({timeout:false,value})),
    new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true,value:null}),ms);})
  ]).finally(()=>clearTimeout(timer));
}
async function qcGetAccessState(force=false,_unusedBundle=null){
  if(force) qcAccessStatePromise=null;
  if(qcAccessStatePromise) return qcAccessStatePromise;

  // Restored September's two-step flow: one session, one server Pro check.
  // The small home pre-reader performs the same steps ahead of app.js,
  // and the main app reuses its single checked result.
  qcAccessStatePromise=(async()=>{
    if(!window.qcSupabase){
      qcLastAccessState={loggedIn:false,isPro:false,verificationPending:true};
      return qcLastAccessState;
    }
    if(!force && window.qcHomeEarlyAccessPromise){
      qcLastAccessState=await window.qcHomeEarlyAccessPromise;
      return qcLastAccessState;
    }
    let knownUserId=null;
    try{
      const checked=await qcAuthDeadline((async()=>{
        const {data:sessionData,error:sessionError}=
          await qcGetSharedSession(force);
        if(sessionError) throw sessionError;
        const session=sessionData?.session||null;
        if(!session) return {loggedIn:false,isPro:false};
        knownUserId=session.user?.id||null;
        const {data:isPro,error:proError}=
          await (window.qcVerifyPro ? window.qcVerifyPro() : window.qcSupabase.rpc('has_active_pro_access'));
        if(proError) throw proError;
        return {loggedIn:true,isPro:isPro===true,userId:session.user?.id||null};
      })(),4000);
      qcLastAccessState=checked.timeout
        ? {loggedIn:Boolean(knownUserId),isPro:false,userId:knownUserId,verificationPending:true}
        : checked.value;
      return qcLastAccessState;
    }catch(error){
      console.warn('读取会员权限失败',error);
      qcLastAccessState={loggedIn:Boolean(knownUserId),isPro:false,
        userId:knownUserId,verificationPending:true};
      return qcLastAccessState;
    }
  })();
  return qcAccessStatePromise;
}

function qcMatchHasStarted(m){
  const score=jcScoreInfo(m);
  if(score.started || score.finished) return true;
  const kickoff=new Date(m?.kickoff_at||'').getTime();
  return Number.isFinite(kickoff) && kickoff<=Date.now();
}

function qcCanViewPrematchContent(m,access){
  // Core prediction and analysis content is Pro-only at every match stage.
  return Boolean(access?.loggedIn && access?.isPro);
}

function qcPremiumGateHtml(access,kind='prediction',scope='today'){
  const loggedIn=Boolean(access?.loggedIn);
  const isAi=kind==='ai';
  const dayLabel=scope==='selected'?'当日':'今日';

  const title=isAi
    ? (loggedIn?'订阅后查看完整赛前分析报告':'登录后查看完整赛前分析报告')
    : (loggedIn?'订阅后查看'+dayLabel+'预测':'登录后查看'+dayLabel+'预测');

  const desc=isAi
    ? (loggedIn
      ? '本场报告涵盖双方实力、方向依据、比赛进程及比分分析，开通或续费 Pro 后可查看完整内容。'
      : '本场报告涵盖双方实力、方向依据、比赛进程及比分分析，登录后可查看完整内容。')
    : (loggedIn
      ? dayLabel+'预测包含本站 AI 玩法推荐与比分判断，开通或续费 Pro 后查看。如需开通或续费，请联系管理员。'
      : dayLabel+'预测包含本站 AI 玩法推荐与比分判断，需要登录后查看。');

  const primaryHref=loggedIn
    ? (isAi?'profile.html':'profile.html')
    : 'login.html?v=20261029authhandoff5&next='+encodeURIComponent(location.pathname+location.search);
  const primaryText=loggedIn
    ? (isAi?'订阅查看完整报告':'进入个人中心')
    : '立即登录';

  return '<div class="qc-premium-gate">'+
    '<div class="qc-premium-lock" aria-hidden="true">🔒</div>'+
    '<h3>'+qcEscape(title)+'</h3>'+
    '<p>'+qcEscape(desc)+'</p>'+
    '<a class="qc-premium-primary" href="'+primaryHref+'">'+qcEscape(primaryText)+'</a>'+
  '</div>';
}

function jcPublicModel(m){
  const list=Array.isArray(m?.jc_model_outputs)?m.jc_model_outputs:[];
  return list.find(x=>x?.is_locked===true && x?.is_current===true && x?.stage==='FINAL') || list[0] || null;
}

function jcModelTopText(model){
  const top=Array.isArray(model?.top_scores)?model.top_scores:[];
  return top.length?top.join('｜'):'待生成';
}

function jcShortTeamPick(text,m){
  let s=String(text||'').trim();
  const home=String(m?.home_team_name||'').trim();
  const away=String(m?.away_team_name||'').trim();
  const variants=[
    [home,home.replace(/亚运男足|U23|亚足/g,'').trim()],
    [away,away.replace(/亚运男足|U23|亚足/g,'').trim()]
  ];
  for(const [full,short] of variants){
    if(full && short && full!==short) s=s.replace(full,short);
  }
  return s;
}

function jcCompactResultPick(text,m){
  const s=String(text||'')
    .replace(/[｜|]\s*[ABC](?:[+-])?\s*$/i,'')
    .replace(/\s*(?:评级|等级|置信等级)\s*[：:]?\s*[ABC](?:[+-])?\s*$/i,'')
    .replace(/\s+/g,'').trim();
  if(!s) return '待生成';

  const home=String(m?.home_team_name||'').replace(/\s+/g,'').trim();
  const away=String(m?.away_team_name||'').replace(/\s+/g,'').trim();
  const homeShort=home.replace(/亚运男足|U23|亚足/g,'');
  const awayShort=away.replace(/亚运男足|U23|亚足/g,'');
  const hasTeam=(name,short)=>Boolean((name&&s.includes(name))||(short&&short!==name&&s.includes(short)));
  const homeHit=hasTeam(home,homeShort);
  const awayHit=hasTeam(away,awayShort);

  if(/分胜负|主胜.*客胜|客胜.*主胜/.test(s)) return '胜 / 负';
  if(/主队?不败/.test(s) || (homeHit && /不败/.test(s))) return '胜 / 平';
  if(/客队?不败/.test(s) || (awayHit && /不败/.test(s))) return '平 / 负';
  if(/^主胜$/.test(s) || (homeHit && /胜/.test(s))) return '胜';
  if(/^客胜$/.test(s) || (awayHit && /胜/.test(s))) return '负';
  if(/^平局?$/.test(s)) return '平';

  return jcShortTeamPick(text,m);
}

function jcCompactHandicapPick(text){
  const source=String(text||'待生成').replace(/\s+/g,'');
  const lineMatch=source.match(/^([+-]?\d+(?:\.\d+)?)\s*[｜|]\s*(.+)$/);
  const picksSource=lineMatch ? lineMatch[2] : source;
  return picksSource
    .replace(/[＋+]/g,'/')
    .replace(/[｜|]/g,'/')
    .split('/').map(x=>x.trim()).filter(Boolean).join(' / ');
}

// Public display only: preserve the original official handicap line without
// changing the independent handicap choices or the settlement calculation.
function jcDisplayOfficialHandicap(model){
  const choices=jcCompactHandicapPick(model?.handicap_direction);
  const embedded=String(model?.handicap_direction||'').match(/^([+-]\d+(?:\.\d+)?)\s*[｜|]/)?.[1];
  const raw=String(model?.raw_input?.handicap_line??embedded??'').trim();
  if(!/^[+-]\d+(?:\.\d+)?$/.test(raw)||/[（(][+-]\d+(?:\.\d+)?[）)]/.test(choices)) return choices;
  return choices+'（'+raw+'）';
}

function jcHasOrdinaryResult(m){
  return (m?.jc_market_snapshots||[]).some(s=>s?.pool_code==='had');
}

function jcDisplayModelDirection(model,m){
  // Locked direction stays the source of truth.
  // When ordinary HAD is unavailable, the locked direction already uses
  // the handicap-result vocabulary; show the actual protected choices directly.
  if(!jcHasOrdinaryResult(m)){
    const pick=jcCompactHandicapPick(model?.direction);
    if(/^让(?:胜|平|负)(?:\s*\/\s*让(?:胜|平|负))+$/.test(pick)) {
      // The core direction is the choice vocabulary only.  Never append a
      // handicap number here; it belongs only to the independent official
      // handicap field rendered by jcDisplayOfficialHandicap.
      // This also covers static prediction snapshots which intentionally
      // project only the probability and handicap line from raw_input.
      return pick;
    }
  }
  return jcCompactResultPick(model?.direction,m);
}

function jcDisplaySinglePick(model,m){
  // Same rule for the locked single selection when ordinary HAD is absent.
  if(!jcHasOrdinaryResult(m)){
    const pick=jcCompactHandicapPick(model?.single_pick);
    if(/^让(?:胜|平|负)$/.test(pick)) return '让球单选｜'+pick;
  }
  return jcCompactResultPick(model?.single_pick,m);
}

function jcDisplaySingleSuffix(model,m){
  // Website language rule: single pick always carries its locked probability.
  // For matches without ordinary HAD, the stored single_pick is already the
  // handicap single selected at lock time, so the probability still applies.
  const p=model?.raw_input?.single_prob;
  if(p==null || p==='') return '';
  const n=Number(p);
  const decimals=String(p).split('.')[1]?.length||0;
  const precision=Math.max(1,Math.min(2,decimals));
  return '｜'+(Number.isFinite(n)?n.toFixed(precision):String(p))+'%';
}

function jcUsesHandicapDirection(model,m){
  const choices=jcCompactHandicapPick(model?.direction).split('/').map(x=>x.trim()).filter(Boolean);
  if(choices.length && choices.every(x=>/^让[胜平负]$/.test(x))) return true;
  return !jcHasOrdinaryResult(m);
}

function jcOverviewActualDirection(model,m,score){
  const reviewOverride=String(model?.raw_input?.review_direction_result||'').trim();
  if(reviewOverride) return reviewOverride;
  if(!jcUsesHandicapDirection(model,m)) return jcShortResultByScore(score?.ft);
  const hhad=jcLatestPools(m?.jc_market_snapshots||[]).hhad;
  const line=model?.raw_input?.handicap_line ?? hhad?.goal_line;
  if(line==null || String(line).trim()==='') return '';
  const full=jcHandicapResult(score?.ft,line);
  return String(full||'').replace(/^[+-]?\d+(?:\.\d+)?/,'');
}

function jcOverviewDirectionChoices(model,m){
  // Keep grading/hit logic on the locked raw choices; public labels such as
  // “让球双选” and “让球单选” are display-only.
  const raw=jcUsesHandicapDirection(model,m)
    ? jcCompactHandicapPick(model?.direction)
    : jcCompactResultPick(model?.direction,m);
  let choices=String(raw||'').split('/').map(x=>x.trim()).filter(Boolean);
  if(!choices.length) return [];
  const single=jcUsesHandicapDirection(model,m)
    ? jcCompactHandicapPick(model?.single_pick)
    : jcCompactResultPick(model?.single_pick,m);
  if(single && !String(single).includes('/')){
    const idx=choices.indexOf(single);
    if(idx>0) choices=[choices[idx],...choices.filter((_,i)=>i!==idx)];
  }
  return [...new Set(choices)];
}

function jcPrekickLatestPools(m){
  const kickoff=new Date(m?.kickoff_at||'').getTime();
  const snaps=(m?.jc_market_snapshots||[]).filter(s=>{
    const t=new Date(s?.captured_at||0).getTime();
    return !Number.isFinite(kickoff) || !Number.isFinite(t) || t<=kickoff;
  });
  return jcLatestPools(snaps);
}

function jcFootballHitOddsHtml(m,model,score){
  if(!model || !score?.finished || !score?.ft) return '';
  const pools=jcPrekickLatestPools(m);
  const hits=[];

  const actual=jcShortResultByScore(score.ft);
  const directionChoices=jcOverviewDirectionChoices(model,m);
  const hhad=pools.hhad;
  // Ordinary HAD and handicap-only HHAD are two different official plays.
  // A handicap-only match has no HAD odds: grade its locked main direction
  // against the handicap result, never against the ordinary FT result.
  if(!jcUsesHandicapDirection(model,m)){
    const hadKey={胜:'h',平:'d',负:'a'}[actual];
    const hadOdd=hadKey?jcPoolNumber(pools.had,hadKey):null;
    if(directionChoices.includes(actual) && hadOdd!=null){
      hits.push({kind:'胜平负',label:actual,odds:hadOdd});
    }
  }else if(hhad?.goal_line!=null){
    const handicapActual=String(jcHandicapResult(score.ft,model?.raw_input?.handicap_line ?? hhad.goal_line)||'')
      .replace(/^[+-]?\d+(?:\.\d+)?/,'');
    const handicapKey={让胜:'h',让平:'d',让负:'a'}[handicapActual];
    const directionOdd=handicapKey?jcPoolNumber(hhad,handicapKey):null;
    if(directionChoices.includes(handicapActual) && directionOdd!=null){
      hits.push({kind:'让球方向',label:handicapActual,odds:directionOdd});
    }
  }

  if(hhad?.goal_line!=null){
    const full=jcHandicapResult(score.ft,hhad.goal_line);
    const handicapLabel=String(full||'').replace(/^[+-]?\d+(?:\.\d+)?/,'');
    const handicapChoices=jcCompactHandicapPick(model.handicap_direction)
      .split('/').map(x=>x.trim()).filter(Boolean);
    const hk={让胜:'h',让平:'d',让负:'a'}[handicapLabel];
    const ho=hk?jcPoolNumber(hhad,hk):null;
    if(handicapChoices.includes(handicapLabel) && ho!=null){
      hits.push({kind:'让球',label:handicapLabel,odds:ho});
    }
  }

  const top=Array.isArray(model.top_scores)?model.top_scores.map(String):[];
  if(top.includes(String(score.ft))){
    const parts=String(score.ft).split('-').map(Number);
    if(parts.length===2 && parts.every(Number.isFinite)){
      const key='s'+String(parts[0]).padStart(2,'0')+'s'+String(parts[1]).padStart(2,'0');
      const odd=jcPoolNumber(pools.crs,key);
      if(odd!=null) hits.push({kind:'比分',label:String(score.ft),odds:odd});
    }
  }

  // Parse the entire score, not one character from each side: 10-1 is 11.
  const scoreParts=String(score.ft||'').match(/^(\d{1,2})-(\d{1,2})$/);
  const totalGoals=scoreParts?Number(scoreParts[1])+Number(scoreParts[2]):null;
  const goalChoices=String(model.goal_range||'').match(/[0-7](?:\+)?球/g)||[];
  const goalLabel=totalGoals>=7?'7+球':totalGoals+'球';
  if(totalGoals!=null && goalChoices.some(x=>x.replace('球','')===String(totalGoals) || (x.startsWith('7')&&totalGoals>=7))){
    const odd=jcPoolNumber(pools.ttg,'s'+Math.min(totalGoals,7));
    if(odd!=null) hits.push({kind:'总进球',label:goalLabel,odds:odd});
  }

  const ht=score.ht;
  if(ht && model.htft_top1 || ht && model.htft_top2){
    const htft=jcShortResultByScore(ht)+'/'+actual;
    const choices=[model.htft_top1,model.htft_top2].filter(Boolean).map(String);
    if(choices.includes(htft)){
      const map={'胜/胜':'hh','胜/平':'hd','胜/负':'ha','平/胜':'dh','平/平':'dd','平/负':'da','负/胜':'ah','负/平':'ad','负/负':'aa'};
      const odd=jcPoolNumber(pools.hafu,map[htft]);
      if(odd!=null) hits.push({kind:'半全场',label:htft,odds:odd});
    }
  }

  if(!hits.length) return '';
  return '<div class="jc-card-hit-play">'+
    '<div class="jc-card-hit-title"><span class="qc-mobile-hit-heading">赛前预测命中'+
      '<span class="qc-mobile-hit-count"> · '+hits.length+'项</span></span>'+
      '<span class="qc-mobile-report-link">玩法分析报告 <span aria-hidden="true">›</span></span></div>'+
    '<div class="jc-card-hit-items qc-hit-count-'+hits.length+'">'+hits.map(x=>
      '<span class="jc-card-hit-chip" title="赛前预测命中｜'+qcEscape(x.kind)+'">'+
        '<small>'+qcEscape(x.kind)+'</small><b>'+qcEscape(x.label)+'</b><em>'+qcEscape(x.odds)+'</em>'+
      '</span>'
    ).join('')+'</div>'+
  '</div>';
}

function jcOverviewChoicesHtml(choices){
  const list=(choices||[]).filter(Boolean);
  if(!list.length) return jcPredictionPlaceholder();
  return '<span class="jc-choice-stack">'+list.map((x,i)=>
    '<span class="'+(i===0?'jc-choice-primary':'jc-choice-secondary')+'">'+qcEscape(x)+'</span>'
  ).join('')+'</span>';
}

function jcOverviewInlineChoicesHtml(choices){
  const list=(choices||[]).filter(Boolean);
  if(!list.length) return jcPredictionPlaceholder();
  return '<span class="jc-choice-inline'+(list.length===2&&list.every(x=>/^让[胜平负]$/.test(String(x)))?' jc-handicap-inline':'')+'">'+list.map((x,i)=>
    (i?'<span class="jc-choice-sep">/</span>':'')+
    '<span class="'+(i===0?'jc-choice-primary':'jc-choice-secondary')+'">'+qcEscape(x)+'</span>'
  ).join('')+'</span>';
}

function jcOverviewGoalsHtml(range){
  const s=String(range||'').trim();
  const m=s.match(/(\d+)\s*[—–-]\s*(\d+)\s*球?/);
  let values=[];
  if(m){
    const a=Number(m[1]),b=Number(m[2]);
    if(Number.isFinite(a)&&Number.isFinite(b)&&b>=a&&b-a<=6){
      for(let n=a;n<=b;n++) values.push(n+'球');
    }
  }
  if(!values.length){
    values=s.split(/[、,，｜|/\s]+/).map(x=>x.trim()).filter(Boolean).map(x=>/球$/.test(x)?x:x+'球');
  }
  if(!values.length) return jcPredictionPlaceholder();
  return '<span class="jc-goal-choices">'+values.map(x=>'<span>'+qcEscape(x)+'</span>').join('')+'</span>';
}

function jcOverviewGoalValues(range){
  const s=String(range||'').trim();
  const m=s.match(/(\d+)\s*[—–-]\s*(\d+)\s*球?/);
  let values=[];
  if(m){
    const a=Number(m[1]),b=Number(m[2]);
    if(Number.isFinite(a)&&Number.isFinite(b)&&b>=a&&b-a<=6){
      for(let n=a;n<=b;n++) values.push(n+'球');
    }
  }
  if(!values.length){
    values=s.split(/[、,，｜|/\s]+/).map(x=>x.trim()).filter(Boolean).map(x=>/球$/.test(x)?x:x+'球');
  }
  return [...new Set(values)];
}

function jcPublicTotalGoalsText(range){
  const values=jcOverviewGoalValues(range);
  return values.length ? values.join(' ') : '待生成';
}

function jcNormalizePublicAiText(text){
  let s=String(text||'');
  if(!s) return s;
  s=s.replace(/主要进球区间/g,'总进球').replace(/进球区间/g,'总进球');
  s=s.replace(/单选(?!倾向)/g,'单选倾向');
  s=s.replace(/[，,；;]?\s*(?:模型方向|方向)?(?:评级|等级|置信等级)\s*[：:]?\s*[ABC](?:[+-])?/gi,'');
  s=s.replace(/[｜|]\s*[ABC](?:[+-])?(?=\s*(?:[，,。；;]|$))/gi,'');
  s=s.replace(/(\d+)\s*[—–-]\s*(\d+)\s*球/g,(all,a,b)=>{
    const start=Number(a),end=Number(b);
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>6) return all;
    const out=[];
    for(let n=start;n<=end;n++) out.push(n+'球');
    return out.join('、');
  });
  return s;
}

function jcReviewResultHtml(value,hit){
  const cls=hit?'jc-hit-ring':'jc-landed';
  return '<span class="'+cls+'">'+qcEscape(value||'—')+'</span>';
}

function jcReviewInlineChoicesHtml(choices,hitValue){
  const list=(choices||[]).filter(Boolean);
  if(!list.length) return jcPredictionPlaceholder();
  return '<span class="jc-choice-inline jc-review-choices'+(list.length===2&&list.every(x=>/^让[胜平负]$/.test(String(x)))?' jc-handicap-inline':'')+'">'+list.map((x,i)=>
    (i?'<span class="jc-choice-sep">/</span>':'')+
    '<span class="'+(i===0?'jc-choice-primary':'jc-choice-secondary')+(x===hitValue?' jc-hit-ring':'')+'">'+qcEscape(x)+'</span>'
  ).join('')+'</span>';
}

function jcReviewGoalChoicesHtml(choices,hitValue){
  const list=(choices||[]).filter(Boolean);
  if(!list.length) return jcPredictionPlaceholder();
  return '<span class="jc-goal-choices jc-review-choices">'+list.map(x=>
    '<span class="'+(x===hitValue?'jc-hit-ring':'')+'">'+qcEscape(x)+'</span>'
  ).join('')+'</span>';
}

function jcReviewHtftChoicesHtml(choices,hitValue){
  const list=(choices||[]).filter(Boolean);
  if(!list.length) return jcPredictionPlaceholder();
  return '<span class="jc-choice-stack jc-review-choices">'+list.map((x,i)=>
    '<span class="'+(i===0?'jc-choice-primary':'jc-choice-secondary')+(x===hitValue?' jc-hit-ring':'')+'">'+qcEscape(x)+'</span>'
  ).join('')+'</span>';
}

function jcOverviewHtftHtml(model){
  const values=[model?.htft_top1,model?.htft_top2].filter(Boolean);
  return jcOverviewChoicesHtml(values);
}

async function jcAttachModels(rows){
  if(!window.qcSupabase || !Array.isArray(rows) || !rows.length) return rows||[];
  const targets=rows.filter(m=>m?.id && !m._jcModelsLoaded);
  const ids=targets.map(x=>x.id).filter(Boolean);
  if(!ids.length) return rows;

  targets.forEach(m=>{
    m._jcModelsLoading=true;
    m._jcModelLoadFailed=false;
  });

  try{
    const {data,error}=await window.qcSupabase
      .from('jc_model_outputs')
      .select('id,jc_match_id,model_version,stage,direction,single_pick,handicap_direction,htft_top1,htft_top2,goal_range,top_scores,raw_input,is_current,is_locked,locked_at')
      .in('jc_match_id',ids)
      .eq('is_locked',true)
      .eq('is_current',true);

    if(error) throw error;

    const map=new Map();
    (data||[]).forEach(x=>map.set(String(x.jc_match_id),x));
    targets.forEach(m=>{
      const model=map.get(String(m.id))||null;
      m.jc_model_outputs=model?[model]:[];
      m._jcModelsLoading=false;
      m._jcModelLoadFailed=false;
      m._jcModelsLoaded=true;
    });
  }catch(error){
    targets.forEach(m=>{
      m._jcModelsLoading=false;
      m._jcModelLoadFailed=true;
    });
    console.warn('读取模型锁板结果失败',error);
  }

  return rows;
}

function jcPredictionPlaceholder(state='pending'){
  const text=state==='loading'?'加载中':state==='error'?'暂时不可用':'待生成';
  return '<span class="jc-overview-pending">'+text+'</span>';
}

function jcOverviewTeamLabel(name){
  const value=String(name||'—').trim();
  const chars=Array.from(value);
  return qcEscape(chars.length>5 ? chars.slice(0,5).join('') : value);
}

function jcOverviewPredictionParts(m){
  const score=jcScoreInfo(m);
  const placeholderState=m?._jcModelsLoading?'loading':(m?._jcModelLoadFailed?'error':'pending');
  let market=jcPredictionPlaceholder(placeholderState);
  let goals=jcPredictionPlaceholder(placeholderState);
  let hafu=jcPredictionPlaceholder(placeholderState);
  const model=m?._qcPendingHistoryFixture?null:jcPublicModel(m);

  if(m?._qcPendingHistoryFixture){
    // Public fixture is visible, but an unverified historical selection is not.
    const pending='<span class="jc-overview-pending">—</span>';
    return {market:pending,goals:pending,hafu:pending};
  }

  if(model){
    market=jcOverviewInlineChoicesHtml(jcOverviewDirectionChoices(model,m));
    goals=jcOverviewGoalsHtml(model.goal_range);
    hafu=jcOverviewHtftHtml(model);
  }

  if(score.finished && score.ft && model){
    const ftParts=String(score.ft).split('-').map(Number);
    const total=ftParts.length===2 && ftParts.every(Number.isFinite)?(ftParts[0]+ftParts[1])+'球':'—';
    const htft=score.ht ? jcShortResultByScore(score.ht)+'/'+jcShortResultByScore(score.ft) : '—';
    const directionChoices=jcOverviewDirectionChoices(model,m);
    const goalChoices=jcOverviewGoalValues(model.goal_range);
    const htftChoices=[model.htft_top1,model.htft_top2].filter(Boolean);

    market=jcReviewInlineChoicesHtml(directionChoices,jcOverviewActualDirection(model,m,score));
    goals=jcReviewGoalChoicesHtml(goalChoices,total);
    hafu=jcReviewHtftChoicesHtml(htftChoices,htft);
  }

  return {market,goals,hafu};
}

function jcPatchOverviewPredictionCells(root,rows){
  if(!root || !Array.isArray(rows) || !rows.length) return;
  const map=new Map(rows.map(m=>[String(m.id),m]));
  $$('.jc-overview-row[data-match-id]',root).forEach(row=>{
    const m=map.get(String(row.dataset.matchId||''));
    if(!m) return;
    const parts=jcOverviewPredictionParts(m);
    const market=$('.jc-overview-market',row);
    const goals=$('.jc-overview-goals',row);
    const hafu=$('.jc-overview-htft',row);
    if(market) market.innerHTML='<div class="jc-result-stack">'+parts.market+'</div>';
    if(goals) goals.innerHTML=parts.goals;
    if(hafu) hafu.innerHTML=parts.hafu;
  });
}

function jcRenderOverviewTable(rows,today,mode='today'){
  const ordered=[...rows].sort((a,b)=>String(a.match_num||'').localeCompare(String(b.match_num||''),'zh-CN',{numeric:true}));
  if(!ordered.length){
    return '<div class="jc-review-empty">'+(mode==='yesterday'?'昨日暂无已回收赛事':'今日暂无竞彩赛事')+'</div>';
  }

  return '<div class="jc-review-table-wrap"><table class="jc-review-table jc-overview-table">'+
    '<thead><tr><th>编号</th><th>时间</th><th>赛事</th><th>主队 比分 客队</th><th>胜平负/让球</th><th>总进球</th><th>半全场</th></tr></thead>'+
    '<tbody>'+ordered.map(m=>{
      const score=jcScoreInfo(m);
      const href='jc-match.html?id='+encodeURIComponent(m.id);
      const league=qcEscape(m.league_short_name||m.league_name||'—');
      const num=qcEscape(String(m.match_num||'—').replace(/^周[一二三四五六日天]/,''));
      const time=qcEscape(String(m.match_time||'').slice(0,5)||'—');
      const home=jcOverviewTeamLabel(m.home_team_name);
      const away=jcOverviewTeamLabel(m.away_team_name);
      const prediction=jcOverviewPredictionParts(m);

      const displayScore=score.finished?score.ft:'';
      let scoreMeta='';
      const scoreMetaClass='jc-score-half';
      if(score.finished){
        scoreMeta=score.ht?'半 '+score.ht:'完赛';
      }else{
        scoreMeta=m?._qcPendingHistoryFixture?'待完赛':jcMatchStatusLabel(m,today);
      }
      const scoreStack=displayScore
        ? '<strong class="jc-score-full">'+qcEscape(displayScore)+'</strong><span class="'+scoreMetaClass+'">'+qcEscape(scoreMeta)+'</span>'
        : '<strong class="jc-score-full vs">VS</strong><span class="jc-score-half">'+qcEscape(scoreMeta)+'</span>';

      return '<tr class="jc-overview-row" data-match-id="'+qcEscape(m.id)+'" data-href="'+href+'"'+
        ' data-qc-match-date="'+qcEscape(m.match_date||'')+'"'+
        ' data-qc-kickoff-at="'+qcEscape(m.kickoff_at||'')+'">'+
        '<td class="jc-num"><b>'+num+'</b></td>'+
        '<td class="jc-time"><time>'+time+'</time></td>'+
        '<td><span class="jc-overview-league">'+league+'</span></td>'+
        '<td><a class="jc-review-match" href="'+href+'"><span>'+home+'</span><span class="jc-score-stack">'+scoreStack+'</span><span>'+away+'</span></a></td>'+
        '<td class="jc-overview-market"><div class="jc-result-stack">'+prediction.market+'</div></td>'+
        '<td class="jc-overview-goals">'+prediction.goals+'</td>'+
        '<td class="jc-overview-htft">'+prediction.hafu+'</td>'+
      '</tr>';
    }).join('')+'</tbody></table></div>';
}
// Preserve unchanged fixtures when a static score or locked prediction is published.
function qcReconcileOverviewTable(root,markup){
  if(!root || typeof markup!=='string') return;
  const original=root.querySelector('.jc-overview-table tbody');
  const template=document.createElement('template');
  template.innerHTML=markup;
  const next=template.content.querySelector('.jc-overview-table tbody');
  if(original && next){
    const before=[...original.querySelectorAll('tr[data-match-id]')];
    const after=[...next.querySelectorAll('tr[data-match-id]')];
    const present=new Map(before.map(row=>[row.dataset.matchId,row]));
    const incomingIds=new Set(after.map(row=>row.dataset.matchId));
    if(before.length && after.length>=before.length &&
       present.size===before.length && incomingIds.size===after.length &&
       before.every(row=>row.dataset.matchId && incomingIds.has(row.dataset.matchId))){
      // 21 FT -> 22 FT -> 23 FT: insert only the newly settled row,
      // without rebuilding any unchanged final match.
      after.forEach((row,index)=>{
        const id=row.dataset.matchId;
        const old=present.get(id);
        if(old){
          if(old.outerHTML!==row.outerHTML){
            old.replaceWith(row);
            present.set(id,row);
          }
        }else{
          const nextExisting=after.slice(index+1)
            .map(candidate=>present.get(candidate.dataset.matchId))
            .find(Boolean);
          if(nextExisting) original.insertBefore(row,nextExisting);
          else original.appendChild(row);
          present.set(id,row);
        }
      });
      return;
    }
  }
  // Different day, entitlement or presentation: replace atomically.
  if(root.innerHTML!==markup) root.innerHTML=markup;
}
function jcBindOverviewRows(root=document){
  $$('.jc-overview-row',root).forEach(row=>{
    row.onclick=e=>{
      if(e.target.closest('a')) return;
      const href=row.dataset.href;
      if(href) location.href=href;
    };
  });
}

// Guest history is published ONLY after the backend has confirmed FT+HT.
// The full schedule stays available to authenticated viewers as before.
function jcGuestFinishedReviewRows(rows){
  return (Array.isArray(rows)?rows:[])
    .filter(m=>m && qcIsConfirmedFinal(m) && qcJcIsVisibleMatch(m));
}
function jcRenderYesterdayReview(rows,today){
  return jcRenderOverviewTable(rows,today,'yesterday');
}

// A settled scoreboard and its public hit evidence are separate readiness states.
function qcFootballSettledBundleReady(m){
  if(!qcIsConfirmedFinal(m)) return false;
  if(m._qcFootballSettledBundleReady || m._jcHistorySnapshot || m._jcFrozenOverview) return true;
  const model=jcPublicModel(m);
  if(!model || model.stage!=='FINAL' || model.is_current!==true || model.is_locked!==true) return false;
  const pools=jcPrekickLatestPools(m);
  return Boolean(pools.hhad && pools.ttg && pools.crs && pools.hafu &&
    (jcUsesHandicapDirection(model,m) || pools.had));
}

// Only join public, confirmed FT+HT archive rows to their exact fixture/date.
function qcMergeFootballSettledArchive(rows,historyRows,ds){
  const byId=new Map((historyRows||[]).filter(m=>m?.id && m.business_date===ds &&
    qcIsConfirmedFinal(m) && Array.isArray(m.jc_model_outputs) &&
    Array.isArray(m.jc_market_snapshots)).map(m=>[String(m.id),m]));
  return rows.map(old=>{
    if(qcFootballSettledBundleReady(old)) return old;
    const fresh=byId.get(String(old.id));
    if(!fresh || old.business_date!==ds) return old;
    const model=fresh.jc_model_outputs.find(x=>x?.stage==='FINAL' && x.is_current===true && x.is_locked===true);
    if(fresh.jc_model_outputs.length && !model) return old;
    if(model && !fresh.jc_market_snapshots.length) return old;
    const settled=qcApplyOnceFinal(old,fresh);
    const norm=v=>String(v||'').replace(':','-');
    if(!qcIsConfirmedFinal(settled) ||
       norm(settled.raw.sectionsNo999)!==norm(fresh.raw.sectionsNo999) ||
       norm(settled.raw.sectionsNo1)!==norm(fresh.raw.sectionsNo1)) return old;
    return {...settled,jc_model_outputs:model?[model]:[],
      jc_market_snapshots:fresh.jc_market_snapshots.slice(),
      _jcModelsLoaded:true,_jcModelsLoading:false,_jcModelLoadFailed:false,
      _jcLatestSnapshotsLoaded:true,_qcFootballSettledBundleReady:true};
  });
}

function jcFootballHitBlock(m,access){
  const score=jcScoreInfo(m);
  const guestLock=!access?.loggedIn
    ? '<div class="jc-card-prematch-lock" role="link" tabindex="0" data-qc-login-cta="1"><span>🔒 登录查看 AI 推荐玩法</span></div>'
    : '';

  // All odds and settlements continue using the original locked-market source.
  // Added mobile-only markup is entirely hidden on desktop.
  if(score.finished){
    const model=jcPublicModel(m);
    const ready=qcFootballSettledBundleReady(m);
    const hit=ready?jcFootballHitOddsHtml(m,model,score):'';
    const emptyMobile=hit?'':(ready
      ? '<div class="qc-mobile-report-empty"><span>暂无命中</span>'
      : '<div class="qc-mobile-report-pending">')+
      '<span class="qc-mobile-report-link">玩法分析报告 <span aria-hidden="true">›</span></span></div>';
    return '<div class="jc-card-after-odds">'+guestLock+hit+emptyMobile+'</div>';
  }

  return '<div class="jc-card-after-odds">'+guestLock+
    '<div class="qc-mobile-report-pending"><span class="qc-mobile-report-link">玩法分析报告 <span aria-hidden="true">›</span></span></div>'+
    '</div>';
}

// Team crests are captured ONCE when fixtures are first collected.
// The catalog contains only public, immutable same-origin image paths.
const qcTeamLogoCache=new Map();

function jcStaticTeamLogoUrl(teamName){
  const key=String(teamName||'');
  return window.QC_TEAM_LOGO_CATALOG?.by_team?.[key]||'';
}

async function jcAttachTeamLogos(rows){
  if(!Array.isArray(rows) || !rows.length) return rows||[];
  // Published public/static schedules carry the final same-origin URLs.
  // No client-side team resolver RPC or late badge DOM patch is needed.
  // Never consult a remote resolver for a sealed fixture or a FINAL archive.
  if(rows.every(m=>m._qcStaticLiveSchedule || m._jcFrozenOverview ||
    m._jcScheduleSnapshot || m._jcHistorySnapshot)){
    for(const m of rows){
      const home=jcStaticTeamLogoUrl(m.home_team_name);
      const away=jcStaticTeamLogoUrl(m.away_team_name);
      if(home) m._homeLogoUrl=home;
      if(away) m._awayLogoUrl=away;
    }
    return rows;
  }
  const names=[...new Set(rows.flatMap(m=>[m?.home_team_name,m?.away_team_name]).filter(Boolean))];
  const missing=[];
  for(const name of names){
    const key=String(name);
    if(qcTeamLogoCache.has(key)) continue;
    const local=jcStaticTeamLogoUrl(key);
    if(local){
      qcTeamLogoCache.set(key,local);
      continue;
    }
    // Frozen match rows already contain a historical logo reference; never
    // look it up again simply because another page was opened.
    const owner=rows.find(m=>String(m?.home_team_name||'')===key && m?._homeLogoUrl ||
                              String(m?.away_team_name||'')===key && m?._awayLogoUrl);
    const saved=String(owner?.home_team_name===key?owner?._homeLogoUrl:owner?._awayLogoUrl||'');
    if(saved){
      qcTeamLogoCache.set(key,jcLogoDisplayUrl(saved));
      continue;
    }
    missing.push(key);
  }
  // Safety fallback only for a NEW team not yet archived by the fixture job.
  // Once catalog.js receives its immutable local crest, future page loads
  // will never require this RPC again.
  if(missing.length && window.qcSupabase){
    const {data,error}=await window.qcSupabase.rpc('resolve_team_logos',{p_names:missing});
    if(error){
      console.warn('新赛程队徽尚未进入静态库',error);
    }else{
      const found=new Map((data||[]).map(x=>[String(x.input_name),String(x.logo_url||'')]));
      missing.forEach(name=>qcTeamLogoCache.set(name,
        jcLogoDisplayUrl(found.get(name)||'')));
    }
  }
  rows.forEach(m=>{
    const h=String(m.home_team_name||''),a=String(m.away_team_name||'');
    m._homeLogoUrl=jcStaticTeamLogoUrl(h)||qcTeamLogoCache.get(h)||m._homeLogoUrl||'';
    m._awayLogoUrl=jcStaticTeamLogoUrl(a)||qcTeamLogoCache.get(a)||m._awayLogoUrl||'';
  });
  return rows;
}

function jcLogoDisplayUrl(rawUrl){
  const raw=String(rawUrl||'').trim();
  if(!raw) return '';
  if(/^assets\/team-logos\/[a-z0-9-]+\.(png|jpg|webp)$/i.test(raw)) return raw;
  const staticAsset=window.QC_TEAM_LOGO_CATALOG?.by_source?.[raw];
  if(staticAsset) return staticAsset;
  // Temporary fallback for a newly discovered team while the static-image
  // publishing workflow is running. Archived/mapped teams use local assets.
  const match=raw.match(/^https:\/\/images\.fotmob\.com\/image_resources\/logo\/teamlogo\/(\d+)\.png(?:\?.*)?$/i);
  if(!match) return raw;
  return 'https://oqtloldkfjxildoribkf.supabase.co/functions/v1/team-logo-proxy?id='+encodeURIComponent(match[1]);
}

function jcLogoImgHtml(rawUrl,className,loading='lazy'){
  const mode=loading==='eager-normal'?'lazy':loading;
  const raw=String(rawUrl||'').trim();
  if(!raw) return '';
  const display=jcLogoDisplayUrl(raw);
  // Offline/local logo files are immutable. Retry a temporarily failed
  // request once with a cache-busted URL before hiding the icon. This handles
  // stale/error-cached logo loads on mobile without touching frozen match data.
  const isLocal=/^assets\/team-logos\/[a-z0-9-]+\.(png|jpg|webp)$/i.test(display);
  const fallbackAttr=isLocal
    ? ' onerror="if(!this.dataset.qcLogoRetry){this.dataset.qcLogoRetry=\'1\';this.src=this.src.split(\'?\')[0]+\'?v=20261019histlogo1\';}else{this.style.display=\'none\'}"'
    : display!==raw
      ? ' data-qc-logo-raw="'+qcEscape(raw)+'" onerror="if(!this.dataset.qcLogoFallback){this.dataset.qcLogoFallback=\'1\';this.src=this.dataset.qcLogoRaw;}else{this.style.display=\'none\'}"'
      : ' onerror="this.style.display=\'none\'"';
  return '<img class="'+qcEscape(className)+'" src="'+qcEscape(display)+'" alt="" loading="'+qcEscape(mode)+'"'+
    (loading==='eager'?' fetchpriority="high"':'')+
    ' decoding="async" referrerpolicy="no-referrer"'+fallbackAttr+'>';
}

function jcTeamInnerHtml(m,side,logoLoading='lazy'){
  const isHome=side==='home';
  const name=isHome?m?.home_team_name:m?.away_team_name;
  const logo=jcStaticTeamLogoUrl(name)||(isHome?m?._homeLogoUrl:m?._awayLogoUrl);
  return jcLogoImgHtml(logo,'jc-team-logo',logoLoading)+
    '<span class="jc-team-name">'+qcEscape(name||'—')+'</span>';
}

function jcDetailTeamBadgeHtml(m,side){
  const isHome=side==='home';
  const name=isHome?m?.home_team_name:m?.away_team_name;
  const logo=jcStaticTeamLogoUrl(name)||(isHome?m?._homeLogoUrl:m?._awayLogoUrl);
  return (logo
    ? jcLogoImgHtml(logo,'jc-detail-team-logo','eager')
    : '<span class="badge-circle">'+(isHome?'主':'客')+'</span>')+
    '<span class="jc-detail-team-name">'+qcEscape(name||'—')+'</span>';
}

function jcRenderFootballCards(rows,today,access={loggedIn:false,isPro:false}){
  if(!rows.length) return '<div class="profile-card">这一天暂时没有符合筛选条件的竞彩足球比赛。</div>';
  const ordered=[...rows].sort((a,b)=>String(a.match_num||'').localeCompare(String(b.match_num||''),'zh-CN',{numeric:true}));
  return '<div class="jc-football-grid">'+ordered.map((m,index)=>{
    const score=jcScoreInfo(m);
    const href='jc-match.html?id='+encodeURIComponent(m.id);
    const oddsMini=jcRenderOddsMini(jcPrekickLatestPools(m));
    const cardCta='<div class="jc-card-detail-btn">查看详情 <span class="jc-card-detail-sep">｜</span>全部玩法数据 <span>›</span></div>';
    const centerMeta=score.finished && score.ht
      ? '半 '+score.ht
      : jcMatchStatusLabel(m,today);
    const centerScore=score.current?qcEscape(score.current):'VS';
    const centerStateClass=score.finished?' is-finished':(score.started?' is-live':'');

    return '<article class="jc-football-card jc-football-card-lite jc-football-card-final '+(access?.loggedIn?'jc-card-auth':'jc-card-guest')+'" data-match-id="'+qcEscape(m.id)+'">'+
      '<a class="jc-card-link" href="'+href+'">'+
        '<div class="jc-card-top">'+
          '<span class="jc-card-top-left">'+
            '<span class="jc-card-top-meta"><em>'+qcEscape(m.league_short_name||m.league_name||'—')+'</em><b>'+qcEscape(m.match_num||'竞彩')+'</b></span>'+
          '</span>'+
          '<time>'+qcEscape(String(m.match_date||'').slice(5)+' '+String(m.match_time||'').slice(0,5))+'</time>'+
        '</div>'+
        '<div class="jc-card-score-axis">'+
          '<strong class="jc-team jc-team-home">'+jcTeamInnerHtml(m,'home',index<3?'eager':'eager-normal')+'</strong>'+
          '<span class="jc-score-center">'+
            '<b class="jc-score-main'+centerStateClass+'">'+centerScore+'</b>'+
            '<small class="jc-score-meta'+centerStateClass+'">'+qcEscape(centerMeta)+'</small>'+
          '</span>'+
          '<strong class="jc-team away-team jc-team-away">'+jcTeamInnerHtml(m,'away',index<3?'eager':'eager-normal')+'</strong>'+
        '</div>'+
        oddsMini+
        cardCta+
        jcFootballHitBlock(m,access)+
      '</a>'+
    '</article>';
  }).join('')+'</div>';
}

// Static card reconciliation: FT/HT/odds changes update only their own match.
function qcReconcileFootballCards(root,html){
  if(!root || typeof html!=='string') return;
  const original=root.querySelector('.jc-football-grid');
  const template=document.createElement('template');
  template.innerHTML=html;
  const next=template.content.querySelector('.jc-football-grid');
  if(original && next){
    const previous=[...original.querySelectorAll(':scope > .jc-football-card[data-match-id]')];
    const incoming=[...next.querySelectorAll(':scope > .jc-football-card[data-match-id]')];
    if(previous.length===incoming.length &&
       previous.every((el,i)=>el.dataset.matchId && el.dataset.matchId===incoming[i].dataset.matchId)){
      incoming.forEach((el,i)=>{
        if(previous[i].outerHTML!==el.outerHTML) previous[i].replaceWith(el);
      });
      return;
    }
  }
  if(root.innerHTML!==html) root.innerHTML=html;
}

// Historical archives are immutable, but the snapshot payload does not
// include logo URLs. Add logos to existing team nodes without rebuilding
// odds, predictions, hit markers or the entire finished card.
function jcPatchFootballLogos(root,rows){
  if(!root || !Array.isArray(rows) || !rows.length) return;
  const byId=new Map(rows.map(m=>[String(m.id),m]));
  root.querySelectorAll('.jc-football-card[data-match-id]').forEach(card=>{
    const m=byId.get(String(card.dataset.matchId||''));
    if(!m) return;
    for(const [side,logo] of [
      ['home',m._homeLogoUrl],['away',m._awayLogoUrl]
    ]){
      const team=$('.jc-team-'+side,card);
      if(team && logo && !$('.jc-team-logo',team)){
        team.insertAdjacentHTML('afterbegin',jcLogoImgHtml(logo,'jc-team-logo','lazy'));
      }
    }
  });
}

function jcPatchFootballExtras(root,rows,access){
  if(!root || !Array.isArray(rows) || !rows.length) return;
  const byId=new Map(rows.map(m=>[String(m.id),m]));
  $$('.jc-football-card[data-match-id]',root).forEach(card=>{
    const m=byId.get(String(card.dataset.matchId||''));
    if(!m) return;
    const home=$('.jc-team-home',card);
    const away=$('.jc-team-away',card);
    const rank=[...card.parentElement.children].indexOf(card);
    const logoPriority=rank<3?'eager':'eager-normal';
    const homeHtml=jcTeamInnerHtml(m,'home',logoPriority);
    const awayHtml=jcTeamInnerHtml(m,'away',logoPriority);
    if(home && home.innerHTML!==homeHtml) home.innerHTML=homeHtml;
    if(away && away.innerHTML!==awayHtml) away.innerHTML=awayHtml;
    const odds=$('.jc-mini-odds',card);
    const oddsHtml=jcRenderOddsMini(jcPrekickLatestPools(m));
    if(odds && odds.outerHTML!==oddsHtml) odds.outerHTML=oddsHtml;
    const hit=$('.jc-card-after-odds',card);
    const hitHtml=jcFootballHitBlock(m,access);
    if(hit && hit.outerHTML!==hitHtml) hit.outerHTML=hitHtml;
  });
}

function jcPatchFootballOddsOnly(root,rows){
  if(!root || !Array.isArray(rows) || !rows.length) return;
  const byId=new Map(rows.map(m=>[String(m.id),m]));
  $$('.jc-football-card[data-match-id]',root).forEach(card=>{
    const m=byId.get(String(card.dataset.matchId||''));
    const odds=m?$('.jc-mini-odds',card):null;
    const html=m?jcRenderOddsMini(jcPrekickLatestPools(m)):'';
    if(odds && odds.outerHTML!==html) odds.outerHTML=html;
  });
}
function jcPatchFootballHitsOnly(root,rows,access){
  if(!root || !Array.isArray(rows) || !rows.length) return;
  const byId=new Map(rows.map(m=>[String(m.id),m]));
  $$('.jc-football-card[data-match-id]',root).forEach(card=>{
    const m=byId.get(String(card.dataset.matchId||''));
    const hit=m?$('.jc-card-after-odds',card):null;
    const html=m?jcFootballHitBlock(m,access):'';
    if(hit && hit.outerHTML!==html) hit.outerHTML=html;
  });
}

const JC_MATCH_BASE_SELECT='id,match_num,business_date,league_name,league_short_name,home_team_name,away_team_name,match_date,match_time,kickoff_at,match_status,raw';
const JC_MATCH_WITH_SNAPSHOTS_SELECT=JC_MATCH_BASE_SELECT+',jc_market_snapshots(pool_code,goal_line,outcomes,captured_at,official_update_time)';
const JC_MATCH_OVERVIEW_SELECT=JC_MATCH_BASE_SELECT;
const qcJcDateRowsCache=new Map();
const qcFrozenOverviewRowsCache=new Map();
const qcProOverviewRowsCache=new Map();
const qcHistoryOverviewRowsCache=new Map();
let qcFrozenOverviewManifestPromise=null;
let qcFrozenOverviewManifestCache=null;
let qcProOverviewPrimePromise=null;
let qcProOverviewSnapshotsPrimed=false;

function qcLoadFrozenOverviewManifest(){
  if(qcFrozenOverviewManifestPromise) return qcFrozenOverviewManifestPromise;
  qcFrozenOverviewManifestPromise=fetch('data/overview/manifest.json',{cache:'no-cache'})
    .then(async res=>{
      if(!res.ok) return {version:1,dates:{}};
      const data=await res.json();
      qcFrozenOverviewManifestCache=data && typeof data==='object' ? data : {version:1,dates:{}};
      return qcFrozenOverviewManifestCache;
    })
    .catch(error=>{
      console.warn('读取历史冻结索引失败，继续使用数据库',error);
      qcFrozenOverviewManifestCache={version:1,dates:{}};
      return qcFrozenOverviewManifestCache;
    });
  return qcFrozenOverviewManifestPromise;
}

function qcPrepareFrozenOverviewRows(rows){
  return (Array.isArray(rows)?rows:[]).map(row=>{
    const m={...row};
    // Archived fixtures must be self-contained at render time: resolve both
    // crests exclusively from the published local static catalog, never RPC,
    // team lookup, or a runtime rewrite of an immutable archive file.
    const archiveCatalog=window.QC_TEAM_LOGO_CATALOG||{};
    for(const side of ['home','away']){
      const teamName=String(m[side+'_team_name']||'');
      const original=String(m['_'+side+'LogoUrl']||'');
      const local=archiveCatalog.by_team?.[teamName] ||
        archiveCatalog.by_source?.[original] ||
        (original.startsWith('assets/team-logos/') && /\.(png|jpg|webp)$/i.test(original)?original:'');
      if(local) m['_'+side+'LogoUrl']=local;
    }
    m.jc_model_outputs=Array.isArray(m.jc_model_outputs)?m.jc_model_outputs:[];
    m.jc_market_snapshots=Array.isArray(m.jc_market_snapshots)?m.jc_market_snapshots:[];
    m._jcModelsLoaded=true;
    m._jcModelsLoading=false;
    m._jcModelLoadFailed=false;
    m._jcLatestSnapshotsLoaded=true;
    m._jcFrozenOverview=true;
    return m;
  });
}

// Candidate only: public, versioned, completed history; no private cache.
const QC_FROZEN_PUBLIC_PREFIX='qc-public-frozen-history-v1:';
function qcCanCacheFrozenPublic(ds,file,payload){
  const version=String(file||'').match(/^data\/overview\/(\d{4}-\d{2}-\d{2})\.history\.v(\d+)\.json$/);
  const count=Number(payload?.match_count);
  return Boolean(version && version[1]===ds && Number(version[2])===Number(payload?.version) &&
    payload?.business_date===ds && payload?.is_final===true && payload?.frozen===true &&
    payload?.archived_for_browsing===true && Number.isInteger(count) && count>0 &&
    Number(payload?.finished_count)===count && Array.isArray(payload?.rows) &&
    payload.rows.length===count && new Set(payload.rows.map(m=>m?.id)).size===count &&
    payload.rows.every(m=>m?.id && m.business_date===ds && jcScoreInfo(m).finished));
}
function qcReadFrozenPublicCache(ds,file){
  try{
    const value=JSON.parse(sessionStorage.getItem(QC_FROZEN_PUBLIC_PREFIX+ds)||'null');
    return value?.file===file && qcCanCacheFrozenPublic(ds,file,value.payload) ? value.payload : null;
  }catch(_){return null;}
}
function qcWriteFrozenPublicCache(ds,file,payload){
  try{
    if(!qcCanCacheFrozenPublic(ds,file,payload)) return;
    const value=JSON.stringify({file,payload});
    if(value.length>131072) return;
    const key=QC_FROZEN_PUBLIC_PREFIX+ds;
    const keys=[];
    for(let i=0;i<sessionStorage.length;i++){
      const k=sessionStorage.key(i);
      if(k && k.startsWith(QC_FROZEN_PUBLIC_PREFIX) && k!==key) keys.push(k);
    }
    keys.sort();
    while(keys.length>=6) sessionStorage.removeItem(keys.shift());
    sessionStorage.setItem(key,value);
  }catch(_){}
}
async function qcFetchFrozenOverviewDate(dateStr){
  const key=String(dateStr||'');
  let cached=qcFrozenOverviewRowsCache.get(key);
  const resultFromCache=entry=>({data:entry.data,error:null,fromFrozen:true,
    historyFinal:Boolean(entry.historyFinal),matchCount:entry.matchCount,
    finishedCount:entry.finishedCount});
  if(cached?.data) return resultFromCache(cached);
  if(cached?.promise) return cached.promise;
  const manifest=await qcLoadFrozenOverviewManifest();
  const file=manifest?.dates?.[key];
  if(!file) return null;
  // Recheck after the shared manifest resolves; avoid duplicate cold reads.
  cached=qcFrozenOverviewRowsCache.get(key);
  if(cached?.data) return resultFromCache(cached);
  if(cached?.promise) return cached.promise;
  const promise=Promise.resolve().then(async()=>{
    // Always consult the existing fresh manifest before accepting a stored version.
    const saved=qcReadFrozenPublicCache(key,file);
    if(saved) return saved;
    const res=await fetch(file,{cache:'force-cache'});
    if(!res.ok) throw new Error('HTTP '+res.status);
    const payload=await res.json();
    qcWriteFrozenPublicCache(key,file,payload);
    return payload;
  }).then(payload=>{
    const rows=qcPrepareFrozenOverviewRows(payload?.rows||[]);
    // Retain legacy rendering/fallback behavior for non-cacheable archives.
    const finalFlag=payload?.is_final!==false &&
      (!Number.isFinite(Number(payload?.match_count)) ||
       Number(payload?.match_count)===rows.length) &&
      rows.every(m=>jcScoreInfo(m).finished);
    const matchCount=Number(payload?.match_count||rows.length);
    const finishedCount=Number(payload?.finished_count||rows.length);
    const entry={data:rows,savedAt:Date.now(),file,historyFinal:finalFlag,matchCount,finishedCount};
    qcFrozenOverviewRowsCache.set(key,entry);
    return resultFromCache(entry);
  }).catch(error=>{
    qcFrozenOverviewRowsCache.delete(key);
    console.warn('读取历史冻结快照失败 '+key,error);
    return null;
  });
  qcFrozenOverviewRowsCache.set(key,{promise,savedAt:Date.now(),file});
  return promise;
}

async function qcPrimeFrozenOverviewDates(dateList){
  const manifest=await qcLoadFrozenOverviewManifest();
  const dates=[...new Set((dateList||[]).filter(ds=>manifest?.dates?.[ds]))];
  if(!dates.length) return;
  await Promise.allSettled(dates.map(ds=>qcFetchFrozenOverviewDate(ds)));
}

function qcPrepareProOverviewRows(rows){
  return (Array.isArray(rows)?rows:[]).map(row=>{
    const m={...row};
    m.jc_model_outputs=Array.isArray(m.jc_model_outputs)?m.jc_model_outputs:[];
    m.jc_market_snapshots=Array.isArray(m.jc_market_snapshots)?m.jc_market_snapshots:[];
    m._jcModelsLoaded=true;
    m._jcModelsLoading=false;
    m._jcModelLoadFailed=false;
    // A lock snapshot may intentionally omit market rows. In that case the
    // overview still needs to hydrate the pre-kick HAD/HHAD snapshot so the
    // completed-result hit ring is evaluated from the correct play type.
    m._jcLatestSnapshotsLoaded=m.jc_market_snapshots.length>0;
    m._jcProtectedPredictionSnapshot=true;
    return m;
  });
}

function qcMergePartialLockedOverviewSnapshot(record,scheduleRecord){
  const count=Number(record?.match_count||0);
  const lockedCount=Number(record?.model_count||0);
  const locked=record?.payload?.rows;
  const schedule=scheduleRecord?.payload?.rows;
  if(!(count>0 && lockedCount>0 && lockedCount<count &&
       Array.isArray(locked) && locked.length===lockedCount &&
       Number(scheduleRecord?.match_count)===count &&
       Array.isArray(schedule) && schedule.length===count)) return null;
  const lockedById=new Map(locked.map(row=>[String(row?.id||''),row]));
  const scheduleIds=new Set(schedule.map(row=>String(row?.id||'')));
  if(lockedById.size!==lockedCount || scheduleIds.size!==count ||
     [...lockedById.keys()].some(id=>!scheduleIds.has(id)) ||
     locked.some(row=>!Array.isArray(row?.jc_model_outputs) ||
       !row.jc_model_outputs.some(model=>model?.is_current===true && model?.is_locked===true))){
    return null;
  }
  // Preserve the complete static schedule while showing just the approved
  // FINAL rows. Unlocked matches remain pending; no live per-match model reads.
  const rows=schedule.map(row=>{
    const prediction=lockedById.get(String(row.id));
    return prediction
      ? {...row,...prediction}
      : {...row,jc_model_outputs:[],jc_market_snapshots:[]};
  });
  return {...record,payload:{...record.payload,rows}};
}

function qcCacheProOverviewSnapshot(record){
  const ds=String(record?.business_date||'');
  if(!ds) return null;
  // Never cache a partial payload as a complete day; merge it with the
  // matching public schedule before it reaches the Pro overview cache.
  const count=Number(record?.match_count||0);
  const locked=Number(record?.model_count||0);
  if(locked>0 && locked<count && (record?.payload?.rows||[]).length!==count) return null;
  const rows=qcPrepareProOverviewRows(record?.payload?.rows||[]);
  qcProOverviewRowsCache.set(ds,{
    data:rows,
    savedAt:Date.now(),
    generatedAt:record?.generated_at||record?.payload?.generated_at||null
  });
  return {data:rows,error:null,fromPredictionSnapshot:true};
}

async function qcPrimeProOverviewSnapshots(){
  if(qcProOverviewPrimePromise) return qcProOverviewPrimePromise;
  if(!window.qcSupabase) return null;

  qcProOverviewPrimePromise=window.qcSupabase
    .from('jc_overview_prediction_snapshots')
    .select('business_date,payload,generated_at')
    .order('business_date',{ascending:false})
    .limit(90)
    .then(result=>{
      if(result.error) throw result.error;
      (result.data||[]).forEach(qcCacheProOverviewSnapshot);
      qcProOverviewSnapshotsPrimed=true;
      return result.data||[];
    })
    .catch(error=>{
      console.warn('读取Pro锁板日快照失败，继续使用常规读取',error);
      qcProOverviewPrimePromise=null;
      return null;
    });
  return qcProOverviewPrimePromise;
}

async function qcFetchProOverviewDate(dateStr){
  const key=String(dateStr||'');
  const cached=qcProOverviewRowsCache.get(key);
  if(cached?.data) return {data:cached.data,error:null,fromPredictionSnapshot:true};
  if(qcProOverviewSnapshotsPrimed) return null;
  if(!window.qcSupabase) return null;

  // The homepage starts this one-day RLS query immediately AFTER successful
  // server Pro verification. Consume the same result; never make a duplicate
  // protected request behind the slower public/history bootstrap.
  const homeEarly=key===window.qcHomeEarlyProDate &&
    window.qcHomeEarlyProSnapshotPromise;
  let record=null;
  if(homeEarly){
    record=await window.qcHomeEarlyProSnapshotPromise;
  }else{
    const {data,error}=await window.qcSupabase
      .from('jc_overview_prediction_snapshots')
      .select('business_date,payload,match_count,model_count,generated_at')
      .eq('business_date',key)
      .limit(1);
    if(error){
      console.warn('读取Pro锁板日快照失败 '+key,error);
      return null;
    }
    record=(data||[])[0]||null;
  }
  if(record && Number(record.model_count)>0 &&
     Number(record.model_count)<Number(record.match_count)){
    const scheduleResult=await window.qcSupabase
      .from('jc_overview_schedule_snapshots')
      .select('business_date,payload,match_count')
      .eq('business_date',key).maybeSingle();
    record=!scheduleResult.error
      ? qcMergePartialLockedOverviewSnapshot(record,scheduleResult.data)
      : null;
  }
  return record?qcCacheProOverviewSnapshot(record):null;
}

function qcPrepareHistoryOverviewRows(record){
  const rows=qcPrepareFrozenOverviewRows(record?.payload?.rows||[]);
  rows.forEach(m=>{
    m._jcHistorySnapshot=true;
    m._jcHistorySnapshotFinal=record?.is_final===true;
  });
  return rows;
}

// Public, finalized match history can be reused across separate page visits.
// Do not persist incomplete dates or protected current-day predictions.
function qcFinalHistoryKey(ds){
  // A verified regulation-time correction must invalidate only the affected
  // final-history cache, while retaining other immutable dates.
  return 'qc-public-final-history-v2:'+ds+(ds==='2026-12-02'?':regulation-r1':'');
}
function qcReadFinalHistoryFromStorage(ds){
  try{
    const record=JSON.parse(localStorage.getItem(qcFinalHistoryKey(ds))||'null');
    const count=Number(record?.match_count||0);
    if(!record || record.is_final!==true || String(record.business_date)!==ds ||
       !Number.isInteger(count) || count<=0 || Number(record.finished_count)!==count ||
       !Array.isArray(record.payload?.rows) || record.payload.rows.length!==count ||
       !record.payload.rows.every(m=>m?.id && String(m.business_date)===ds)) return null;
    const rows=qcPrepareHistoryOverviewRows(record);
    if(!rows.every(m=>jcScoreInfo(m).finished)) return null;
    return {data:rows,error:null,fromHistorySnapshot:true,historyFinal:true,
      finishedCount:count,matchCount:count,historySource:record.source||'final_static_history',
      fromLocalFinalHistory:true};
  }catch(_){return null;}
}
function qcSaveFinalHistoryToStorage(ds,record,rows){
  const count=Number(record?.match_count||0);
  if(!record || record.is_final!==true || String(record.business_date)!==ds ||
     !Number.isInteger(count) || count<=0 || Number(record.finished_count)!==count ||
     !Array.isArray(rows) || rows.length!==count ||
     !rows.every(m=>jcScoreInfo(m).finished)) return;
  try{localStorage.setItem(qcFinalHistoryKey(ds),JSON.stringify(record));}catch(_){}
}

async function qcFetchHistoryOverviewDate(dateStr,force=false){
  const key=String(dateStr||'');
  if(!key) return {data:[],error:null,fromHistorySnapshot:true,historyFinal:false};

  const now=Date.now();
  const cached=qcHistoryOverviewRowsCache.get(key);
  if(!force && cached?.data && (cached.isFinal || now-cached.savedAt<45000)){
    return {
      data:cached.data,error:null,fromHistorySnapshot:true,
      historyFinal:Boolean(cached.isFinal),
      finishedCount:cached.finishedCount||cached.data.length,
      matchCount:cached.matchCount||cached.data.length
    };
  }
  if(!force && cached?.promise) return cached.promise;
  if(!force){
    const local=qcReadFinalHistoryFromStorage(key);
    if(local){
      qcHistoryOverviewRowsCache.set(key,{data:local.data,savedAt:now,isFinal:true,
        finishedCount:local.finishedCount,matchCount:local.matchCount});
      return local;
    }
  }

  const frozen=await qcFetchFrozenOverviewDate(key);
  // A published PARTIAL archive is already a complete static picture of
  // confirmed FT+HT rows as of its publication. Paint it immediately instead
  // of blocking yesterday's review on a second Supabase round trip.
  // force=true (the existing 2-minute catch-up) still checks newly settled FT.
  if(frozen?.data?.length && (!force || frozen.historyFinal))
    return {...frozen,fromHistorySnapshot:true};
  // Missing static dates and explicit background refreshes keep the proven
  // public DB fallback, so recent FT cannot be lost between publications.
  if(!window.qcSupabase) return frozen
    ? {...frozen,fromHistorySnapshot:true}
    : {data:[],error:null,fromHistorySnapshot:true,historyFinal:false};

  const promise=window.qcSupabase
    .from('jc_history_overview_snapshots')
    .select('business_date,payload,match_count,finished_count,is_final,source,generated_at')
    .eq('business_date',key)
    .limit(1)
    .then(result=>{
      if(result.error) throw result.error;
      const record=(result.data||[])[0]||null;
      const rows=record?qcPrepareHistoryOverviewRows(record):[];
      const meta={
        data:rows,error:null,fromHistorySnapshot:true,
        historyFinal:Boolean(record?.is_final),
        finishedCount:Number(record?.finished_count||0),
        matchCount:Number(record?.match_count||0),
        historySource:record?.source||null
      };
      qcHistoryOverviewRowsCache.set(key,{
        data:rows,savedAt:Date.now(),isFinal:meta.historyFinal,
        finishedCount:meta.finishedCount,matchCount:meta.matchCount
      });
      qcSaveFinalHistoryToStorage(key,record,rows);
      return meta;
    })
    .catch(error=>{
      qcHistoryOverviewRowsCache.delete(key);
      console.warn('读取昨日静态回看快照失败 '+key,error);
      return frozen
        ? {...frozen,fromHistorySnapshot:true,error:null}
        : {data:[],error,fromHistorySnapshot:true,historyFinal:false};
    });

  qcHistoryOverviewRowsCache.set(key,{promise,savedAt:now,isFinal:false});
  return promise;
}

async function jcFetchDateRows(dateStr,withSnapshots=false,force=false){
  if(!dateStr || !window.qcSupabase) return {data:[],error:null};
  if(withSnapshots){
    return window.qcSupabase.from('jc_matches')
      .select(JC_MATCH_WITH_SNAPSHOTS_SELECT)
      .eq('business_date',dateStr)
      .order('match_date',{ascending:true}).order('match_time',{ascending:true}).limit(100);
  }

  const now=Date.now();
  const cached=qcJcDateRowsCache.get(dateStr);
  if(!force && cached?.data && now-cached.savedAt<45000){
    return {data:cached.data,error:null,fromCache:true};
  }
  if(!force && cached?.promise) return cached.promise;

  const promise=window.qcSupabase.from('jc_matches')
    .select(JC_MATCH_BASE_SELECT)
    .eq('business_date',dateStr)
    .order('match_date',{ascending:true}).order('match_time',{ascending:true}).limit(100)
    .then(result=>{
      if(!result.error){
        qcJcDateRowsCache.set(dateStr,{data:result.data||[],savedAt:Date.now()});
      }else{
        qcJcDateRowsCache.delete(dateStr);
      }
      return result;
    })
    .catch(error=>{
      qcJcDateRowsCache.delete(dateStr);
      return {data:[],error};
    });

  qcJcDateRowsCache.set(dateStr,{promise,savedAt:now});
  return promise;
}

async function jcFetchOverviewDateRows(dateStr,force=false){
  // Current / near-current dates must not wait for the static manifest before starting live reads.
  // Older history checks the frozen layer first; once the manifest is cached, any explicitly
  // frozen date (including yesterday) also bypasses Supabase.
  const manifestFile=qcFrozenOverviewManifestCache?.dates?.[dateStr];
  const oldEnough=String(dateStr||'')<=qcAddDays(qcBeijingToday(),-2);
  if(manifestFile || oldEnough){
    const frozen=await qcFetchFrozenOverviewDate(dateStr);
    if(frozen) return frozen;
  }
  return jcFetchDateRows(dateStr,false,force);
}

async function jcAttachLatestSnapshots(rows){
  if(!window.qcSupabase || !Array.isArray(rows) || !rows.length) return rows||[];
  const targets=rows.filter(m=>m?.id && !m._jcLatestSnapshotsLoaded);
  if(!targets.length) return rows;
  const ids=targets.map(m=>m.id);
  const {data,error}=await window.qcSupabase
    .from('jc_prekick_latest_market_snapshots')
    .select('jc_match_id,pool_code,goal_line,outcomes,captured_at,official_update_time')
    .in('jc_match_id',ids);
  if(error){
    console.warn('读取最新赔率摘要失败',error);
    return rows;
  }
  const grouped=new Map();
  (data||[]).forEach(x=>{
    const key=String(x.jc_match_id);
    if(!grouped.has(key)) grouped.set(key,[]);
    grouped.get(key).push(x);
  });
  targets.forEach(m=>{
    m.jc_market_snapshots=grouped.get(String(m.id))||[];
    m._jcLatestSnapshotsLoaded=true;
  });
  return rows;
}

async function jcFetchAvailableDates(){
  if(!window.qcSupabase) return [];
  const cacheKey='qc-jc-available-dates-v2';
  try{
    const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');
    if(Array.isArray(cached?.dates) && cached.savedAt && Date.now()-cached.savedAt<600000) return cached.dates;
  }catch(e){ /* ignore stale browser cache */ }
  const {data,error}=await window.qcSupabase
    .from('jc_available_business_dates')
    .select('business_date')
    .order('business_date',{ascending:true});
  if(error){ console.warn('读取竞彩日期索引失败',error); return []; }
  const dates=(data||[]).map(x=>x.business_date).filter(Boolean);
  try{ localStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),dates})); }catch(e){ /* storage unavailable */ }
  return dates;
}

function qcBindFootballGuestLoginCta(){
  if(document.documentElement.dataset.qcFootballLoginCtaBound==='1') return;
  document.documentElement.dataset.qcFootballLoginCtaBound='1';

  document.addEventListener('click',e=>{
    const cta=e.target.closest?.('[data-qc-login-cta="1"]');
    if(!cta) return;
    e.preventDefault();
    e.stopPropagation();
    const from=location.pathname.slice(1)||'index.html';
    const returnTo=from+location.search;
    location.assign('login.html?v=20261029authhandoff5&next='+encodeURIComponent(returnTo));
  });

  document.addEventListener('keydown',e=>{
    if(e.key!=='Enter' && e.key!==' ') return;
    const cta=e.target.closest?.('[data-qc-login-cta="1"]');
    if(!cta) return;
    e.preventDefault();
    e.stopPropagation();
    const from=location.pathname.slice(1)||'index.html';
    const returnTo=from+location.search;
    location.assign('login.html?v=20261029authhandoff5&next='+encodeURIComponent(returnTo));
  });
}

// Prefer the small public schedule snapshot for the first football-page paint.
// Live FT/HT/status is refreshed from jc_matches without holding the first frame.
// Bound data-only reads; never turn a timeout into an empty day or a Pro grant.
async function qcDateRead(work,ms=5500){
  try{
    const result=await qcAuthDeadline(work,ms);
    return result.timeout
      ? {data:[],error:new Error('date_read_timeout')}
      : (result.value||{data:[],error:new Error('date_read_unavailable')});
  }catch(error){ return {data:[],error}; }
}

async function jcFetchFootballScheduleRows(dateStr){
  // Active/future fixture dates use same-origin static JSON first. This keeps
  // the initial public cards independent of a slow Supabase request.
  const activeBusinessDate=qcBeijingBusinessToday();
  if(String(dateStr||'')>=activeBusinessDate &&
     typeof window.qcFetchLiveScheduleDate==='function'){
    try{
      const staticSchedule=await window.qcFetchLiveScheduleDate(dateStr);
      if(staticSchedule?.data?.length){
        // Join public settled evidence before the first full paint when possible.
        // Bound this optional read; the live reconciler retries after a timeout.
        if(window.qcSupabase && staticSchedule.data.some(m=>{
          const t=new Date(m.kickoff_at||'').getTime();
          return Number.isFinite(t) && t<=Date.now();
        })){
          const history=await qcDateRead(qcFetchHistoryOverviewDate(dateStr,true),1800);
          if(!history.error && history.data?.length){
            const rows=qcMergeFootballSettledArchive(staticSchedule.data,history.data,dateStr);
            return {...staticSchedule,data:rows};
          }
        }
        return staticSchedule;
      }
    }catch(error){
      console.warn('静态赛程读取失败，回退兼容读取',error);
    }
  }
  if(!window.qcSupabase) return jcFetchDateRows(dateStr,false);

  // Finished dates must open from the saved post-game archive. That archive
  // already contains FT/HT, the original locked model, and pre-kickoff markets.
  // Do NOT first paint live fixtures and then replace empty odds/cards.
  if(String(dateStr||'')<qcBeijingBusinessToday()){
    try{
      const history=await qcFetchHistoryOverviewDate(dateStr);
      // GitHub archives are already complete public static display records,
      // including empty dates and officially interrupted fixtures. Do not
      // requery the live Supabase tables or rebuild a published static card.
      if(history?.fromFrozen && history.historyFinal && Array.isArray(history.data)){
        return {data:history.data,error:null,fromHistorySnapshot:true,
          fromFrozen:true,historyFinal:true};
      }
      if(Array.isArray(history?.data) && history.data.length){
        let rows=history.data;
        if(!history.historyFinal){
          // Interrupted/postponed games do not block other already-frozen rows.
          // Fill ONLY missing fixtures from the day's fixed schedule; never
          // replace any finished historical record with a newer live row.
          let schedule=[];
          const {data,error}=await window.qcSupabase
            .from('jc_overview_schedule_snapshots')
            .select('payload,match_count')
            .eq('business_date',dateStr)
            .maybeSingle();
          const candidate=data?.payload?.rows;
          if(!error && Array.isArray(candidate) && candidate.length===Number(data?.match_count||0))
            schedule=candidate;
          if(!schedule.length){
            const live=await jcFetchDateRows(dateStr,false);
            if(!live?.error) schedule=live.data||[];
          }
          if(schedule.length){
            const archived=new Map(rows.map(m=>[String(m.id),m]));
            const seen=new Set();
            const merged=schedule.map(m=>{
              seen.add(String(m.id));
              return archived.get(String(m.id))||m;
            });
            rows=[...merged,...rows.filter(m=>!seen.has(String(m.id)))];
          }
        }
        return {data:rows,error:null,fromHistorySnapshot:true,
          historyFinal:Boolean(history.historyFinal)};
      }
    }catch(error){
      console.warn('历史完赛快照读取失败，继续原始兼容读取',error);
    }
    return jcFetchDateRows(dateStr,false);
  }

  try{
    const {data,error}=await window.qcSupabase
      .from('jc_overview_schedule_snapshots')
      .select('payload,match_count')
      .eq('business_date',dateStr)
      .maybeSingle();
    const rows=data?.payload?.rows;
    const count=Number(data?.match_count||0);
    if(!error && Number.isInteger(count) && count>0 &&
       Array.isArray(rows) && rows.length===count &&
       rows.every(m=>m?.id && m?.business_date===dateStr)){
      return {data:rows,error:null,fromScheduleSnapshot:true};
    }
  }catch(error){
    console.warn('足球赛程静态读取失败，回退原数据链',error);
  }
  return jcFetchDateRows(dateStr,false);
}

async function loadJcFootball(){
  qcBindFootballGuestLoginCta();
  const cards=$('#jcFootballCards');
  if(!cards || !window.qcSupabase) return;

  const calendarToday=qcBeijingToday();
  const today=qcBeijingBusinessToday();
  const paramDate=new URLSearchParams(location.search).get('date');
  const candidateDate=paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)?paramDate:today;

  // Public fixtures start immediately; Safari session checks cannot gate them.
  // The preview contains only public match data, never Pro predictions.
  const candidatePromise=qcDateRead(jcFetchFootballScheduleRows(candidateDate),6500);
  const accessPromise=qcGetAccessState();
  const quickLabel=$('#jcFootballDateLabel');
  if(quickLabel){
    const d=new Date(candidateDate+'T12:00:00+08:00');
    quickLabel.textContent=candidateDate.slice(5)+' '+d.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'});
  }
  if(candidateDate<=today){
    candidatePromise.then(result=>{
      if(result?.error || !Array.isArray(result.data) || !cards.querySelector('.profile-card')) return;
      const visible=result.data.filter(m=>m.match_date && qcJcIsVisibleMatch(m));
      if(!visible.length) return;
      cards.dataset.qcPublicPreview='1';
      qcReconcileFootballCards(cards,jcRenderFootballCards(visible,calendarToday,{loggedIn:false,isPro:false}));
      const counter=$('#jcFootballFixtureCount');
      if(counter) counter.textContent='共'+visible.length+'场';
    }).catch(()=>{});
  }
  // The public page remains usable even if the existing auth promise rejects.
  const access=await accessPromise.catch(()=>({loggedIn:false,isPro:false,verificationPending:true}));
  // Published future fixtures remain visible before the 10:00 business-day
  // rollover; this checks public roster only and never bypasses Pro access.
  const candidatePublic=Boolean((await candidatePromise)?.fromLiveStaticSchedule);
  const initialDate=(access.loggedIn ||
    (candidateDate>='2026-09-22' && candidateDate<=today) ||
    (candidateDate>today && candidatePublic))
    ? candidateDate : today;
  const initial=initialDate===candidateDate
    ? await candidatePromise
    : await qcDateRead(jcFetchFootballScheduleRows(initialDate),6500);
  const {data,error}=initial;

  if(error){
    cards.innerHTML='<div class="profile-card" role="status">竞彩足球数据暂时读取失败。日期按钮仍可使用，或 <button type="button" class="btn btn-outline" data-qc-date-retry>重试</button></div>';
    cards.querySelector('[data-qc-date-retry]')?.addEventListener('click',()=>location.reload());
    return;
  }

  let allRows=(data||[]).filter(m=>m.match_date);
  // Visitors may browse every published historical date without logging in.
  // Access to unfinished predictions is still enforced by Pro/RLS checks.
  const dateLocked=false;
  let minArchivedDate='2026-09-22';
  const publishedPublicDates=new Set(candidatePublic && candidateDate>today?[candidateDate]:[]);
  const isAllowedDate=ds=>/^\d{4}-\d{2}-\d{2}$/.test(String(ds||'')) &&
    ds>=minArchivedDate &&
    (access.loggedIn || ds<=today || publishedPublicDates.has(ds));
  let selectedDate=initialDate;
  // An arrow click must advance from the last requested date, not from
  // the last *finished* network response. Otherwise rapid desktop/iOS clicks
  // repeatedly request the same day and appear to do nothing.
  let requestedDate=initialDate;
  let activeLeague='全部';
  let activeStatus='all'; // Mobile-only public fixture status filter.
  const isCompactMobile=()=>window.matchMedia('(max-width:760px)').matches;
  let availableDates=[selectedDate];
  let loadToken=0;
  let footballHydrateTimer=0;
  const warmHistoryRequested=new Set();
  function warmHistoryNeighbors(ds){
    // On any archived day, warm the two adjacent days in idle time. Previously
    // only opening TODAY primed archives; historical arrows cold-fetched JSON.
    if(ds>=today || warmHistoryRequested.has(ds)) return;
    warmHistoryRequested.add(ds);
    const closeDates=[-1,1,-2,2].map(offset=>qcAddDays(ds,offset))
      .filter(candidate=>candidate>=minArchivedDate && candidate<today);
    const warm=()=>qcPrimeFrozenOverviewDates(closeDates).catch(()=>{});
    if(typeof window.requestIdleCallback==='function')
      window.requestIdleCallback(warm,{timeout:1600});
    else setTimeout(warm,250);
  }

  const leagueKey=m=>m.league_short_name||m.league_name||'其他';
  const label=$('#jcFootballDateLabel');
  const prev=$('#jcFootballPrevDate');
  const next=$('#jcFootballNextDate');
  const todayBtn=$('#jcFootballTodayBtn');
  const datePop=$('#jcDatePopover');
  const leagueToggle=$('#jcFootballLeagueToggle');
  const leaguePop=$('#jcFootballLeaguePopover');
  const leagueMenu=$('#jcFootballLeagueMenu');
  const inlineLeagueTabs=$('#jcFootballInlineLeagues');
  const fixtureCount=$('#jcFootballFixtureCount');

  function renderFootballCalendar(ds,dates,callback,note){
    qcRenderDateCalendar(ds,dates,callback,note);
    if(!datePop) return;
    const mobileToday=document.createElement('button');
    mobileToday.type='button';
    mobileToday.className='qc-football-calendar-today';
    mobileToday.textContent='回到今天';
    // Mobile calendar button means natural Beijing "today" when that roster
    // has already been publicly published, including before 10:00 BJT.
    const returnDate=isCompactMobile() && isAllowedDate(calendarToday)?calendarToday:today;
    mobileToday.disabled=selectedDate===returnDate;
    mobileToday.addEventListener('click',e=>{
      e.preventDefault();e.stopPropagation();
      datePop.hidden=true;
      closeLeague();
      loadFootballDate(returnDate);
    });
    datePop.appendChild(mobileToday);
  }

  // Same-origin one-click handoff avoids re-fetching a match and its daily
  // navigation immediately after the user opens it from this page. Only
  // publicly visible fixture/score fields are transferred (never model/AI).
  cards.addEventListener('click',event=>{
    const link=event.target?.closest?.('a.jc-card-link');
    if(!link || !cards.contains(link)) return;
    const matchId=link.closest('[data-match-id]')?.dataset.matchId;
    const match=allRows.find(row=>String(row.id)===String(matchId));
    if(!match) return;
    const publicFields=m=>({
      id:m.id,match_num:m.match_num,business_date:m.business_date,
      league_name:m.league_name,league_short_name:m.league_short_name,
      home_team_name:m.home_team_name,away_team_name:m.away_team_name,
      match_date:m.match_date,match_time:m.match_time,kickoff_at:m.kickoff_at,
      match_status:m.match_status,
      raw:{
        sectionsNo999:m.raw?.sectionsNo999||'',
        sectionsNo1:m.raw?.sectionsNo1||'',
        matchStatusName:m.raw?.matchStatusName||''
      },
      _homeLogoUrl:m._homeLogoUrl||'',_awayLogoUrl:m._awayLogoUrl||''
    });
    try{
      sessionStorage.setItem('qc-football-detail-nav-v1',JSON.stringify({
        savedAt:Date.now(),businessDate:selectedDate,
        match:publicFields(match),
        day:allRows.filter(row=>jcBusinessDate(row)===selectedDate && qcJcIsVisibleMatch(row)).map(row=>{
          const item=publicFields(row);
          delete item.raw;
          return item;
        })
      }));
    }catch(_){}
  },true);

  // Static fixture intake already published tomorrow; it must be selectable
  // overnight, even for a guest (only public roster/odds, never Pro models).
  if(typeof window.qcGetPublishedScheduleDates==='function'){
    window.qcGetPublishedScheduleDates().then(dates=>{
      if(!Array.isArray(dates) || !dates.length) return;
      dates.forEach(ds=>publishedPublicDates.add(ds));
      availableDates=[...new Set([...availableDates,...dates])].sort();
      if(next){
        next.disabled=!isAllowedDate(qcAddDays(requestedDate,1));
        next.setAttribute('aria-disabled',String(next.disabled));
      }
      if(prev){
        prev.disabled=!isAllowedDate(qcAddDays(requestedDate,-1));
        prev.setAttribute('aria-disabled',String(prev.disabled));
      }
      renderFootballCalendar(selectedDate,availableDates,ds=>{
        if(!isAllowedDate(ds)) return;
        closeLeague();
        loadFootballDate(ds);
      },access.loggedIn?'选择有比赛数据的日期':'已发布赛程及历史静态记录');
    }).catch(error=>console.warn('公开赛程日期索引加载失败',error));
  }

  // Public static manifest is the history index for both guests and Pro.
  // An empty business day is still selectable and renders a static empty card.
  qcLoadFrozenOverviewManifest().then(manifest=>{
    const archiveDates=Object.keys(manifest?.dates||{}).filter(ds=>/^\d{4}-\d{2}-\d{2}$/.test(ds)).sort();
    if(archiveDates.length) minArchivedDate=archiveDates[0];
    const eligible=archiveDates.filter(ds=>ds<=today);
    availableDates=[...new Set([...availableDates,...eligible,today])].sort();
    if(!access.loggedIn){
      renderFootballCalendar(selectedDate,availableDates,ds=>{
        if(!isAllowedDate(ds)) return;
        closeLeague();loadFootballDate(ds);
      },'已结算历史为固定静态快照');
    }
  }).catch(err=>console.warn('读取历史静态日期索引失败',err));

  if(access.loggedIn){
    jcFetchAvailableDates().then(dates=>{
      if(Array.isArray(dates) && dates.length){
        availableDates=[...new Set([...availableDates,...dates])].sort();
        renderFootballCalendar(selectedDate,availableDates,ds=>{
          closeLeague();loadFootballDate(ds);
        });
      }
    }).catch(err=>console.warn('日期索引延后读取失败',err));
  }

  function setUrlDate(ds){
    const u=new URL(location.href);
    if(ds===today) u.searchParams.delete('date');
    else u.searchParams.set('date',ds);
    history.replaceState({},'',u);
  }

  function closeLeague(){
    if(leaguePop) leaguePop.hidden=true;
    if(leagueToggle) leagueToggle.setAttribute('aria-expanded','false');
  }

  function renderLeagueMenu(rows){
    if(!leagueMenu) return;
    const counts={};
    rows.forEach(m=>{
      const k=leagueKey(m);
      counts[k]=(counts[k]||0)+1;
    });
    const items=[
      {key:'全部',label:'全部赛事',count:rows.length},
      ...Object.keys(counts).sort((x,y)=>x.localeCompare(y,'zh-CN')).map(k=>({key:k,label:k,count:counts[k]}))
    ];
    leagueMenu.innerHTML=items.map(item=>
      '<button type="button" class="'+(activeLeague===item.key?'active':'')+'" data-league="'+qcEscape(item.key)+'">'+
        '<span class="jc-football-league-check">'+(activeLeague===item.key?'✓':'')+'</span>'+
        '<span class="jc-football-league-name">'+qcEscape(item.label)+'</span>'+
        '<b>'+item.count+'</b>'+
      '</button>'
    ).join('');
    Array.from(leagueMenu.querySelectorAll('button[data-league]')).forEach(btn=>{
      btn.onclick=e=>{
        e.preventDefault();
        e.stopPropagation();
        activeLeague=btn.dataset.league||'全部';
        closeLeague();
        render();
      };
    });

  }


  function renderInlineLeagueTabs(rows){
    if(!inlineLeagueTabs) return;
    const seen=[];
    rows.forEach(m=>{
      const k=leagueKey(m);
      if(!seen.includes(k)) seen.push(k);
    });

    const preferred=['国际赛','欧国联','美职','荷乙','韩职'];
    const ordered=[
      ...preferred.filter(k=>seen.includes(k)),
      ...seen.filter(k=>!preferred.includes(k)).sort((a,b)=>a.localeCompare(b,'zh-CN'))
    ];

    const items=[{key:'全部',label:'全部'},...ordered.map(k=>({key:k,label:k}))];
    inlineLeagueTabs.innerHTML=items.map(item=>
      '<button type="button" class="'+(activeLeague===item.key?'active':'')+'" data-league="'+qcEscape(item.key)+'">'+qcEscape(item.label)+'</button>'
    ).join('');

    if(!inlineLeagueTabs.dataset.bound){
      inlineLeagueTabs.dataset.bound='1';
      inlineLeagueTabs.addEventListener('click',e=>{
        const btn=e.target.closest('button[data-league]');
        if(!btn || !inlineLeagueTabs.contains(btn)) return;
        e.preventDefault();
        e.stopPropagation();
        activeLeague=btn.dataset.league||'全部';
        closeLeague();
        render();
      });
    }
  }

  async function hydrateFootballRows(rows,ds,token,patchDom=true){
    const modelRows=access.isPro?rows:rows.filter(m=>jcScoreInfo(m).finished);
    const valid=()=>patchDom && token===loadToken && selectedDate===ds;
    // Odds and static crests are independent. Patch hit badges ONLY after
    // both official market and permitted FINAL have settled: avoid two full
    // card traversals and prevent briefly grading with stale markets.
    const oddsReady=jcAttachLatestSnapshots(rows).then(()=>{
      if(valid()) jcPatchFootballOddsOnly(cards,allRows);
    });
    const modelsReady=modelRows.length?jcAttachModels(modelRows):Promise.resolve();
    const hitsReady=Promise.allSettled([oddsReady,modelsReady]).then(()=>{
      if(valid()) jcPatchFootballHitsOnly(cards,allRows,access);
    });
    const embeddedLogosReady=rows.every(m=>
      (m._qcStaticLiveSchedule || m._jcFrozenOverview ||
       m._jcScheduleSnapshot || m._jcHistorySnapshot) &&
      jcLogoDisplayUrl(m._homeLogoUrl).startsWith('assets/team-logos/') &&
      jcLogoDisplayUrl(m._awayLogoUrl).startsWith('assets/team-logos/'));
    const logosReady=embeddedLogosReady
      ? Promise.resolve()
      : jcAttachTeamLogos(rows).then(()=>{
          if(valid()) jcPatchFootballLogos(cards,rows);
        });
    await Promise.allSettled([hitsReady,logosReady]);
  }

  function scheduleFootballHydration(rows,ds,token){
    // Date navigation has priority over optional market/model/logo patching.
    // Rapid taps cancel work that has not begun for an abandoned date.
    clearTimeout(footballHydrateTimer);
    footballHydrateTimer=setTimeout(()=>{
      if(token!==loadToken || selectedDate!==ds) return;
      hydrateFootballRows(rows,ds,token,true)
        .catch(error=>console.warn('竞彩足球补充数据失败，保留原始赛程',error));
    },150);
  }

  function hydrateHistoricalFootballExtras(rows,ds,token){
    // October archived public cards already embed official static crest URLs.
    // Do not query team logos or model/market tables for frozen records.
    const needsLogo=rows.filter(m=>!m._homeLogoUrl || !m._awayLogoUrl);
    if(needsLogo.length && rows.length && !rows.every(m=>m._jcFrozenOverview)){
      jcAttachTeamLogos(needsLogo).then(()=>{
        if(token!==loadToken || selectedDate!==ds) return;
        jcPatchFootballLogos(cards,needsLogo);
      }).catch(error=>console.warn('历史球队队徽读取失败',error));
    }

    // A cancelled/postponed fixture is the only historical item that may
    // still need dynamic model and pre-kickoff-market enrichment.
    const exceptions=rows.filter(m=>!m._jcHistorySnapshot && !m._jcFrozenOverview);
    if(!exceptions.length) return;
    const modelRows=access.isPro?exceptions:exceptions.filter(m=>jcScoreInfo(m).finished);
    Promise.all([
      jcAttachLatestSnapshots(exceptions),
      modelRows.length?jcAttachModels(modelRows):Promise.resolve()
    ]).then(()=>{
      if(token!==loadToken || selectedDate!==ds) return;
      jcPatchFootballExtras(cards,exceptions,access);
    }).catch(error=>console.warn('历史未完赛场次补充资料失败',error));
  }

  // Late fixtures can finish after the 10:00 Beijing business-day rollover.
  // Continue to watch only the current and immediately preceding sale day;
  // older historical archives remain immutable and fetch only on navigation.
  function qcFootballDateNeedsFinalRefresh(ds){
    const active=qcBeijingBusinessToday();
    return ds===active || ds===qcAddDays(active,-1);
  }

  function footballDateText(ds){
    const d=new Date(ds+'T12:00:00+08:00');
    return ds.slice(5)+' '+d.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'});
  }

  function reflectFootballDateIntent(ds,busy){
    // Keep previously rendered match cards intact until the selected day's
    // complete static/archive snapshot is ready. Only lightweight controls
    // change immediately; no locked FINAL or probability data is recalculated.
    if(label){
      label.textContent=footballDateText(ds);
      label.setAttribute('aria-busy',String(Boolean(busy)));
      label.classList.toggle('qc-date-pending',Boolean(busy));
    }
    if(prev){
      prev.disabled=!isAllowedDate(qcAddDays(ds,-1));
      prev.setAttribute('aria-disabled',String(prev.disabled));
    }
    if(next){
      next.disabled=!isAllowedDate(qcAddDays(ds,1));
      next.setAttribute('aria-disabled',String(next.disabled));
    }
  }

  async function loadFootballDate(ds){
    if(!isAllowedDate(ds)) return;
    if(ds===selectedDate && requestedDate===selectedDate && !cards.hasAttribute('aria-busy')) return;
    const token=++loadToken;
    clearTimeout(footballHydrateTimer);
    requestedDate=ds;
    cards.setAttribute('aria-busy','true');
    cards.classList.add('qc-football-switching');
    reflectFootballDateIntent(ds,true);

    // A stalled CDN/database request must never leave the arrows frozen.
    // The latest-click token prevents any older completion repainting cards.
    let timeoutId;
    let result;
    try{
      result=await Promise.race([
        jcFetchFootballScheduleRows(ds),
        new Promise(resolve=>{
          timeoutId=setTimeout(()=>resolve({
            data:[],error:new Error('date_load_timeout')
          }),12000);
        })
      ]);
    }catch(error){
      result={data:[],error};
    }finally{
      clearTimeout(timeoutId);
    }
    if(token!==loadToken) return;
    cards.removeAttribute('aria-busy');
    cards.classList.remove('qc-football-switching');
    if(result?.error || !Array.isArray(result?.data)){
      requestedDate=selectedDate;
      reflectFootballDateIntent(selectedDate,false);
      const counter=$('#jcFootballFixtureCount');
      if(counter) counter.textContent='切换失败，请重试';
      // Preserve the last fully consistent date. Never wipe working cards
      // with an error while a user is browsing an earlier complete archive.
      if(!cards.querySelector('.jc-football-card'))
        cards.innerHTML='<div class="profile-card">该日期数据暂时读取失败，请点击日期重试。</div>';
      return;
    }
    allRows=result.data.filter(m=>m.match_date);
    selectedDate=ds;
    requestedDate=ds;
    reflectFootballDateIntent(ds,false);
    activeLeague='全部';
    activeStatus='all';
    if(result.fromHistorySnapshot){
      // Archived records already include locked model and market snapshots.
      // Render immediately: logos and exceptional unfinished fixtures must not
      // block the first historical frame or trigger a second card render.
      render();
      // The previous sale day can still contain a late unfinished fixture
      // (e.g. 08:30 kickoff). Reconcile confirmed HT+FT immediately, then
      // continue the ordinary 2-minute visible-tab checks until all FT.
      if(qcFootballDateNeedsFinalRefresh(ds) &&
         allRows.some(m=>!qcFootballSettledBundleReady(m)))
        refreshFootballLive().catch(error=>console.warn('跨日赛果即时补充失败',error));
      hydrateHistoricalFootballExtras(allRows,ds,token);
      return;
    }
    // Hydrate already settled public cards before the first canonical paint.
    const settledRows=allRows.filter(m=>qcIsConfirmedFinal(m)&&!qcFootballSettledBundleReady(m));
    if(settledRows.length) await Promise.allSettled([jcAttachModels(settledRows),jcAttachLatestSnapshots(settledRows)]);
    if(token!==loadToken) return;
    render();
    // Only HT/FT/completion refresh dynamically, independently of all other data.
    if(qcFootballDateNeedsFinalRefresh(ds))
      refreshFootballLive().catch(error=>console.warn('竞彩比分即时补充失败',error));
    scheduleFootballHydration(allRows,ds,token);
  }

  function render(){
    const dateRows=allRows.filter(m=>jcBusinessDate(m)===selectedDate && qcJcIsVisibleMatch(m));
    if(activeLeague!=='全部' && !dateRows.some(m=>leagueKey(m)===activeLeague)) activeLeague='全部';
    const leagueRows=activeLeague==='全部'?dateRows:dateRows.filter(m=>leagueKey(m)===activeLeague);
    const filtered=isCompactMobile() && activeStatus!=='all'
      ? leagueRows.filter(m=>activeStatus==='finished'
        ? qcIsConfirmedFinal(m)
        : jcMatchStatusLabel(m,calendarToday)==='未开赛')
      : leagueRows;

    if(label){
      const d=new Date(selectedDate+'T12:00:00+08:00');
      label.textContent=selectedDate.slice(5)+' '+d.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'short'});
    }
    if(leagueToggle){
      leagueToggle.textContent=isCompactMobile()?'赛事':(activeLeague==='全部'?'赛事':activeLeague);
      leagueToggle.classList.toggle('qc-mobile-filter-active',activeStatus!=='all'||activeLeague!=='全部');
      leagueToggle.title=activeLeague==='全部'?'选择赛事':'当前：'+activeLeague;
    }

    renderLeagueMenu(dateRows);
    renderInlineLeagueTabs(dateRows);
    if(fixtureCount) fixtureCount.textContent=isCompactMobile()
      ? dateRows.length+'场比赛 · '+dateRows.filter(qcIsConfirmedFinal).length+'场完赛'+
        ((activeStatus!=='all'||activeLeague!=='全部')?' · 当前'+filtered.length+'场':'')
      : '共'+filtered.length+'场';
    if(prev){
      prev.disabled=!isAllowedDate(qcAddDays(requestedDate,-1));
      prev.setAttribute('aria-disabled',String(prev.disabled));
    }
    if(next){
      next.disabled=!isAllowedDate(qcAddDays(requestedDate,1));
      next.setAttribute('aria-disabled',String(next.disabled));
    }
    if(todayBtn) todayBtn.disabled=selectedDate===today;
    delete cards.dataset.qcPublicPreview;
    qcReconcileFootballCards(cards,jcRenderFootballCards(filtered,calendarToday,access));
    setUrlDate(selectedDate);
    warmHistoryNeighbors(selectedDate);
    if(!dateLocked){
      renderFootballCalendar(selectedDate,availableDates,ds=>{
        if(!isAllowedDate(ds)) return;
        closeLeague();
        loadFootballDate(ds);
      },access.loggedIn?'选择有比赛数据的日期':'历史已结算日期可直接查看');
    }
  }

  if(!dateLocked){
    if(prev) prev.onclick=()=>{
      activeLeague='全部';
      closeLeague();
      loadFootballDate(qcAddDays(requestedDate,-1));
    };
    if(next) next.onclick=()=>{
      activeLeague='全部';
      closeLeague();
      loadFootballDate(qcAddDays(requestedDate,1));
    };
    if(todayBtn) todayBtn.onclick=()=>{
      activeLeague='全部';
      closeLeague();
      loadFootballDate(today);
    };
    if(label) label.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      renderFootballCalendar(selectedDate,availableDates,ds=>loadFootballDate(ds));
      if(datePop) datePop.hidden=!datePop.hidden;
      closeLeague();
    };
  }
  if(leagueToggle) leagueToggle.onclick=e=>{
    e.preventDefault();
    e.stopPropagation();
    if(datePop) datePop.hidden=true;
    if(leaguePop){
      leaguePop.hidden=!leaguePop.hidden;
      leagueToggle.setAttribute('aria-expanded',String(!leaguePop.hidden));
    }
  };

  document.addEventListener('click',e=>{
    if(datePop && !datePop.hidden && e.target!==label && !datePop.contains(e.target)) datePop.hidden=true;
    if(leaguePop && !leaguePop.hidden && e.target!==leagueToggle && !leaguePop.contains(e.target)) closeLeague();
  });

  // Replay taps made after date controls became visible but before
  // the async fixture/session bootstrap attached the real handlers.
  window.qcDateHandlersReady=window.qcDateHandlersReady||{};
  window.qcDateHandlersReady.football=true;
  const queuedFootballTaps=Number(window.qcEarlyDateTaps?.football||0);
  if(window.qcEarlyDateTaps) window.qcEarlyDateTaps.football=0;
  if(queuedFootballTaps && !dateLocked){
    const ds=qcAddDays(requestedDate,queuedFootballTaps);
    if(isAllowedDate(ds)) queueMicrotask(()=>loadFootballDate(ds));
  }

  const initialToken=++loadToken;
  if(initial.fromHistorySnapshot){
    // Historical snapshot is already self-contained; do not wait for logos,
    // market lookups or model lookups before the first complete paint.
    render();
    if(qcFootballDateNeedsFinalRefresh(selectedDate) &&
       allRows.some(m=>!qcFootballSettledBundleReady(m)))
      refreshFootballLive().catch(error=>console.warn('竞彩跨日首屏补查失败',error));
    hydrateHistoricalFootballExtras(allRows,selectedDate,initialToken);
  }else{
    // Hydrate already settled public cards before the first canonical paint.
    const settledRows=allRows.filter(m=>qcIsConfirmedFinal(m)&&!qcFootballSettledBundleReady(m));
    if(settledRows.length) await Promise.allSettled([jcAttachModels(settledRows),jcAttachLatestSnapshots(settledRows)]);
    if(initialToken!==loadToken) return;
    render();
    // Start the scoreboard check as soon as fixed cards are painted.
    if(qcFootballDateNeedsFinalRefresh(selectedDate))
      refreshFootballLive().catch(error=>console.warn('竞彩首次比分补充失败',error));
    scheduleFootballHydration(allRows,selectedDate,initialToken);
  }

  // One quiet public-FINAL prefetch after first paint. Date navigation can
  // then reuse the immutable history even after leaving and returning.
  // Only after the live day has painted, warm the closest public static dates.
  // Once loaded the previous dates flip with no live database roundtrip.
  if(initialDate===today){
    const recent=[1,2,3,4].map(n=>qcAddDays(today,-n));
    const warm=()=>qcPrimeFrozenOverviewDates(recent).catch(()=>{});
    if(typeof window.requestIdleCallback==='function'){
      window.requestIdleCallback(warm,{timeout:3200});
    }else{
      setTimeout(warm,1100);
    }
  }

  async function refreshFootballLive(){
    // No in-play updates: apply one official settlement only after FT.
    // All fixed fixtures, teams, crests, odds, FINAL and AI stay unchanged.
    // Invisible tabs should not compete with the user's active page for RPCs.
    if(document.hidden || !qcFootballDateNeedsFinalRefresh(selectedDate)) return;
    // If every published kickoff is in the future, no completed match can
    // exist. Avoid a redundant database request on cold opens and every tick.
    // With any missing kickoff, retain the original database fallback.
    const candidates=allRows.filter(m=>jcBusinessDate(m)===selectedDate);
    if(candidates.length && candidates.every(qcFootballSettledBundleReady)) return;
    if(candidates.length && candidates.every(m=>{
      const kickoff=new Date(m.kickoff_at||'').getTime();
      return Number.isFinite(kickoff) && kickoff>Date.now();
    })) return;
    const refreshDate=selectedDate;
    const refreshToken=loadToken;
    // A database-confirmed PUBLIC score snapshot may be fresher than GitHub Pages.
    // Never request live/in-play scores or protected model data. Only FT+HT
    // from the same exact published fixture set can be applied once.
    let result=null;
    // Recover the public settled score + FINAL + markets as one bundle.
    const archive=await qcDateRead(qcFetchHistoryOverviewDate(refreshDate,true),4500);
    if(refreshToken!==loadToken || refreshDate!==selectedDate) return;
    if(!archive.error && archive.data?.length){
      const merged=qcMergeFootballSettledArchive(allRows,archive.data,refreshDate);
      const changed=merged.some((m,i)=>m!==allRows[i]);
      allRows=merged;
      if(changed) render();
      if(allRows.length && allRows.every(qcFootballSettledBundleReady)) return;
    }
    if(window.qcSupabase){
      try{
        const {data:official,error}=await window.qcSupabase
          .from('jc_overview_schedule_snapshots')
          .select('payload,match_count')
          .eq('business_date',refreshDate).maybeSingle();
        const fresh=official?.payload?.rows;
        const ids=new Set(candidates.filter(m=>m?.id).map(m=>String(m.id)));
        if(!error && ids.size>0 && Array.isArray(fresh) &&
           fresh.length===Number(official?.match_count) &&
           fresh.length===ids.size &&
           fresh.every(m=>m?.id && m?.business_date===refreshDate && ids.has(String(m.id))) &&
           new Set(fresh.map(m=>String(m.id))).size===ids.size){
          result={data:fresh,error:null,fromOfficialPublicSnapshot:true};
        }
      }catch(error){ console.warn('公开赛果快照暂不可用，继续读取固定赛程',error); }
    }
    if(!result){
      const published=typeof window.qcFetchLiveScheduleDate==='function'
        ? await window.qcFetchLiveScheduleDate(refreshDate,true).catch(()=>null) : null;
      result=published?.data?.length?published:await jcFetchDateRows(refreshDate,false,true);
    }
    if(refreshToken!==loadToken || refreshDate!==selectedDate) return;
    if(result?.error || !Array.isArray(result?.data)) return;

    const liveById=new Map(result.data.filter(m=>m?.id).map(m=>[String(m.id),m]));
    let needsPaint=false;
    allRows=allRows.map(old=>{
      const fresh=liveById.get(String(old.id));
      const settled=qcApplyOnceFinal(old,fresh);
      if(settled!==old) needsPaint=true;
      return settled;
    });

    // Newly settled fixtures arrive independently of today's static schedule.
    // Recover BOTH the public finished FINAL and frozen pre-kickoff markets
    // before repainting hit cards. An earlier empty/rejected fetch must not
    // permanently mark a fixture hydrated.
    const confirmed=allRows.filter(qcIsConfirmedFinal);
    const incomplete=confirmed.filter(m=>!qcFootballSettledBundleReady(m));
    const needModels=incomplete.filter(m=>!jcPublicModel(m));
    const needMarkets=incomplete;
    needModels.forEach(m=>{
      m._jcModelsLoaded=false;
      m._jcModelsLoading=false;
      m._jcModelLoadFailed=false;
    });
    needMarkets.forEach(m=>{ m._jcLatestSnapshotsLoaded=false; });
    if(needModels.length || needMarkets.length){
      await Promise.allSettled([
        needModels.length?jcAttachModels(needModels):Promise.resolve(),
        needMarkets.length?jcAttachLatestSnapshots(needMarkets):Promise.resolve()
      ]);
    }
    if(refreshToken!==loadToken || refreshDate!==selectedDate) return;
    if(needsPaint || needModels.length || needMarkets.length) render();
  }
  if(window.__jcFootballLiveTimer) clearInterval(window.__jcFootballLiveTimer);
  window.__jcFootballLiveTimer=setInterval(refreshFootballLive,120000);
  if(window.__qcFootballVisibilityHandler)
    document.removeEventListener('visibilitychange',window.__qcFootballVisibilityHandler);
  window.__qcFootballVisibilityHandler=()=>{
    if(!document.hidden) refreshFootballLive().catch(error=>console.warn('竞彩足球返回前台补查失败',error));
  };
  document.addEventListener('visibilitychange',window.__qcFootballVisibilityHandler);
}

async function loadJcFrontend(){
  const cards=$('#jcLiveCards');
  const reviewCards=$('#jcYesterdayCards');
  if(!cards || !window.qcSupabase) return;
  // A very early retry click can arrive before the full static schedule
  // has initialized the in-place recovery handler.
  cards.__qcRetryMemberAccess=()=>{ cards.dataset.qcRetryRequested='1'; };

  // 今日速览按北京时间自然日；竞彩足球页继续使用独立的竞彩日规则。
  const calendarToday=qcBeijingToday();
  const initialToday=calendarToday;
  // Must exist before the first awaited fetchOverviewDateReady() invocation:
  // fetchOverviewDatePreferred() reads 'today' synchronously.
  const today=initialToday;
  const initialYesterday=qcAddDays(initialToday,-1);
  const overviewMinDate=qcAddDays(initialToday,-3);
  const overviewMaxDate=qcAddDays(initialToday,1);
  const isValidOverviewDate=ds=>/^\d{4}-\d{2}-\d{2}$/.test(ds||'');
  const isOverviewDateAllowed=ds=>isValidOverviewDate(ds) && ds>=overviewMinDate && ds<=overviewMaxDate;
  const initialDateRaw=new URLSearchParams(location.search).get('date');
  const candidateDate=isValidOverviewDate(initialDateRaw)?initialDateRaw:initialToday;

  // Start the SAME public static day reader before auth and yesterday's
  // archive fetch. Reuse this promise at first paint: no new endpoint, no
  // direct-file experiment, no private data, no serial network waterfall.
  const candidatePublicSchedulePromise=candidateDate>=today &&
    typeof window.qcFetchLiveScheduleDate==='function'
      ? window.qcFetchLiveScheduleDate(candidateDate) : null;
  // Load the history manifest lazily only when the user requests an
  // unbaked date. The complete embedded review needs no manifest fetch.
  // The protected day bundle is started only when the actual Pro table is
  // requested. Identity and membership are verified separately so a slow
  // large day bootstrap cannot block the small authorization verdict.
  let candidateCurrentPromise=null;
  const requestCandidateCurrentBundle=()=>{
    if(!candidateCurrentPromise && typeof window.qcFetchOverviewBootstrap==='function')
      candidateCurrentPromise=window.qcFetchOverviewBootstrap(candidateDate);
    return candidateCurrentPromise;
  };
  // Server-authoritative standalone membership check does not await fixtures.
  const accessPromise=qcGetAccessState();
  // Membership may settle before the public fixture request. Update ONLY the
  // neutral placeholder immediately, without waiting for today's schedule.
  // Protected models are still rendered by the existing checked-access path.
  accessPromise.then(earlyAccess=>{
    if(cards.dataset.qcAuthPaintReady==='1') return;
    const pending=cards.textContent?.includes('正在确认登录状态');
    if(!pending) return;
    const meta=$('#jcPredictionMeta');
    if(earlyAccess?.verificationPending){
      if(meta) meta.textContent='会员状态暂时无法验证';
      cards.innerHTML='<div class="profile-card" role="status">'+
        '会员状态暂时无法验证，请检查网络后重试。 '+
        '<button type="button" id="qcRetryMemberStatus" class="btn btn-outline">重新验证</button></div>';
      const retry=cards.querySelector('#qcRetryMemberStatus');
      if(retry) retry.onclick=()=>cards.__qcRetryMemberAccess?.();
    }else if(earlyAccess?.isPro){
      if(meta) meta.textContent='会员已验证';
      cards.innerHTML='<div class="profile-card" role="status">'+
        '会员已验证，正在载入今日赛事…</div>';
    }else{
      if(meta) meta.textContent='';
      cards.innerHTML=qcPremiumGateHtml(earlyAccess||{},'prediction','today');
    }
  }).catch(error=>console.warn('会员首屏提示更新失败',error));
  // Current day: read only complete public or Pro-protected static snapshots.
  const candidatePreviousDate=qcAddDays(candidateDate,-1);
  // Complete independently-verified server HTML is authoritative on first
  // paint. Checking its date/count avoids a duplicate full-day download.
  const embeddedYesterdayCount=Number(reviewCards?.dataset?.qcFinalCount||0);
  const bakedYesterdayReady=Boolean(
    candidateDate===today &&
    reviewCards?.dataset?.qcFinalDate===candidatePreviousDate &&
    Number.isInteger(embeddedYesterdayCount) && embeddedYesterdayCount>0 &&
    reviewCards.querySelectorAll('tbody tr.jc-overview-row[data-match-id]').length===embeddedYesterdayCount
  );
  const embeddedYesterday={data:[],error:null,historyFinal:true,
    embeddedInHtml:true,matchCount:embeddedYesterdayCount,finishedCount:embeddedYesterdayCount};
  const candidatePreviousPromise=bakedYesterdayReady
    ? Promise.resolve(embeddedYesterday)
    : qcFetchHistoryOverviewDate(candidatePreviousDate);

  // A detail link already has its PUBLIC fixture identity on this page.
  // Transfer only basic fixture/score/crest fields, never model or AI data.
  // This lets both 今日速览 and 昨日回看 skip re-querying jc_matches on click.
  const detailPublicRowsByDate=new Map();
  function rememberDetailPublicRows(ds,rows){
    if(!Array.isArray(rows) || !rows.length) return;
    detailPublicRowsByDate.set(ds,rows.filter(m=>m?.id && qcJcIsVisibleMatch(m)));
  }
  function publicDetailFields(m){
    return {
      id:m.id,match_num:m.match_num,business_date:jcBusinessDate(m),
      league_name:m.league_name,league_short_name:m.league_short_name,
      home_team_name:m.home_team_name,away_team_name:m.away_team_name,
      match_date:m.match_date,match_time:m.match_time,kickoff_at:m.kickoff_at,
      match_status:m.match_status,
      raw:{sectionsNo999:m.raw?.sectionsNo999||'',
        sectionsNo1:m.raw?.sectionsNo1||'',
        matchStatusName:m.raw?.matchStatusName||''},
      _homeLogoUrl:m._homeLogoUrl||'',_awayLogoUrl:m._awayLogoUrl||''
    };
  }
  function handoffOverviewDetail(id){
    if(!id) return false;
    // Reuse the already published PUBLIC fixture/FT snapshot, never a
    // protected model or AI report. Works for both the text link and the
    // clickable row (which previously skipped this fast path).
    const entry=[...detailPublicRowsByDate].find(([,rows])=>
      rows.some(m=>String(m.id)===String(id)));
    if(!entry) return false;
    const match=entry[1].find(m=>String(m.id)===String(id));
    if(!match) return false;
    try{
      sessionStorage.setItem('qc-football-detail-nav-v1',JSON.stringify({
        savedAt:Date.now(),businessDate:entry[0],
        match:publicDetailFields(match),
        day:entry[1].map(row=>{
          const item=publicDetailFields(row);
          delete item.raw;
          return item;
        })
      }));
      return true;
    }catch(_){return false;}
  }
  for(const container of [cards,reviewCards].filter(Boolean)){
    container.addEventListener('click',event=>{
      const link=event.target?.closest?.('a[href*="jc-match.html?id="]');
      const row=event.target?.closest?.('.jc-overview-row[data-match-id]');
      if(link && !container.contains(link)) return;
      if(!link && (!row || !container.contains(row) ||
        event.target?.closest?.('a,button,input,select,textarea'))) return;
      let id=null;
      if(link){
        try{id=new URL(link.href,location.href).searchParams.get('id');}catch(_){}
      }else id=row?.dataset.matchId;
      handoffOverviewDetail(id);
    },true);
  }

  // Browser cache gives repeat opens an immediate first frame.
  try{
    const cached=bakedYesterdayReady?null:
      JSON.parse(localStorage.getItem('qc-finished-review-'+candidatePreviousDate)||'null');
    if(cached?.isFinal===true && Number(cached?.matchCount)>0 && Array.isArray(cached?.rows) && cached.rows.length===Number(cached.matchCount) && cached.rows.every(m=>jcScoreInfo(m).finished)){
      rememberDetailPublicRows(candidatePreviousDate,cached.rows);
      reviewCards.innerHTML=jcRenderYesterdayReview(cached.rows,calendarToday);
      jcBindOverviewRows(reviewCards);
      const meta=$('#jcYesterdayMeta');
      if(meta) meta.textContent=candidatePreviousDate.slice(5)+' · '+cached.rows.length+'场';
    }
  }catch(_){}

  // Network refresh also does not wait for auth. Only finished rows are exposed here.
  candidatePreviousPromise.then(async result=>{
    if(result?.embeddedInHtml) return;
    // Render yesterday's early preview only if the complete FINAL history is present.
    // Partial finished-match caches used to show 4-6 rows before the full table arrived.
    if(result?.error || !result?.historyFinal) return;
    const publicRows=(result.data||[]).filter(m=>jcScoreInfo(m).finished);
    if(!publicRows.length || publicRows.length!==Number(result.matchCount||0)) return;
    // Completed public history already contains all official model/market data.
    rememberDetailPublicRows(candidatePreviousDate,publicRows);
    reviewCards.innerHTML=jcRenderYesterdayReview(publicRows,calendarToday);
    jcBindOverviewRows(reviewCards);
    const meta=$('#jcYesterdayMeta');
    if(meta) meta.textContent=candidatePreviousDate.slice(5)+' · '+publicRows.length+'场';
    try{
      const finished=publicRows.map(m=>({
        id:m.id,match_num:m.match_num,business_date:m.business_date,
        league_name:m.league_name,league_short_name:m.league_short_name,
        home_team_name:m.home_team_name,away_team_name:m.away_team_name,
        match_date:m.match_date,match_time:m.match_time,kickoff_at:m.kickoff_at,
        match_status:m.match_status,
        raw:{sectionsNo999:m.raw?.sectionsNo999,sectionsNo1:m.raw?.sectionsNo1,matchStatusName:m.raw?.matchStatusName},
        jc_model_outputs:m.jc_model_outputs,
        jc_market_snapshots:m.jc_market_snapshots,
        _jcModelsLoaded:m._jcModelsLoaded,
        _jcLatestSnapshotsLoaded:m._jcLatestSnapshotsLoaded
      }));
      localStorage.setItem('qc-finished-review-'+candidatePreviousDate,JSON.stringify({rows:finished,savedAt:Date.now(),isFinal:true,matchCount:Number(result.matchCount)}));
    }catch(_){}
  }).catch(()=>{});

  // Pending verification is not an anonymous verdict. Never show a
  // "login to view" prompt to an already-signed-in Pro member on refresh.
  // Authorized models are rendered only after a fresh server entitlement check.
  // Access may already be checked while the public schedule was loading.
  // Never reset an authenticated user to a misleading "verifying" spinner.
  let access=qcLastAccessState||{loggedIn:false,isPro:false,userId:null};
  let accessDisplayPhase=qcLastAccessState
    ? (qcLastAccessState.verificationPending?'unavailable':'ready')
    : 'verifying'; // verifying | ready | unavailable
  // Do not bulk-download up to 90 historical Pro snapshots before the first frame.
  // The authorized current-day bundle is loaded by fetchOverviewDateReady;
  // background priming happens only after the visible table is painted.
  const initialDate=access.loggedIn
    ? candidateDate
    : (isOverviewDateAllowed(candidateDate)?candidateDate:initialToday);
  // Date is public metadata: paint it before waiting for ANY network fetch.
  const initialDateLabel=$('#jcDateLabel');
  if(initialDateLabel) initialDateLabel.textContent=qcDateLabel(initialDate);

  // Today's entire protected/static day is the first-paint dependency.
  // Yesterday's review may require an additional Pro snapshot merge; it must
  // not hold up today's 14-row table on slow mobile connections.
  const initialPrevDate=qcAddDays(initialDate,-1);
  const previousReadyPromise=(bakedYesterdayReady && initialDate===today
    ? candidatePreviousPromise
    : fetchHistoryReviewDateReady(
        initialPrevDate,
        initialDate===candidateDate ? candidatePreviousPromise : null
      )).catch(error=>{
    console.warn('昨日回看异步读取失败',error);
    return {data:[],error,historyFinal:false};
  });
  // A delayed public fixture file or REST fallback must not leave the
  // homepage in its initial loading state forever. This timeout never grants
  // model/report access; only the existing Pro server verdict can do that.
  let initialCurrent;
  try{
    // First frame uses the small PUBLIC static schedule (no membership RPC).
    // Pro predictions upgrade this same table in qcApplyMemberAccess only after
    // the server approves access. A missing public file retains the full
    // existing date/Pro fallback; this is never a shortcut to private rows.
    const fastPublic=initialDate===candidateDate && candidatePublicSchedulePromise
      ? await qcAuthDeadline(candidatePublicSchedulePromise,1600) : null;
    if(fastPublic && !fastPublic.timeout && !fastPublic.value?.error &&
       Array.isArray(fastPublic.value?.data) && fastPublic.value.data.length){
      initialCurrent=fastPublic;
    }else{
      initialCurrent=await qcAuthDeadline(fetchOverviewDateReady(initialDate),5500);
    }
  }catch(error){
    initialCurrent={timeout:false,value:{data:[],error}};
  }
  let currentResult=initialCurrent.timeout
    ? {data:[],error:new Error('当日赛程读取超时')} : initialCurrent.value;
  if((currentResult?.error || !currentResult) &&
     initialDate>=today && candidatePublicSchedulePromise){
    try{
      const publicFallback=await qcAuthDeadline(candidatePublicSchedulePromise,1500);
      if(!publicFallback.timeout && publicFallback.value?.data?.length)
        currentResult=publicFallback.value;
    }catch(error){
      console.warn('公开赛程备用快照暂不可用',error);
    }
  }
  // The lightweight verified member primer may have already painted its
  // complete RLS-protected FINAL while this large bundle was downloading.
  // Reuse those exact rows at takeover; never downgrade the visible table to
  // an anonymous static schedule or "待生成" on app startup.
  const earlyReady=window.qcHomeEarlyProValidatedRecord;
  if(earlyReady && earlyReady.business_date===initialDate &&
     Number(earlyReady.match_count)===Number(earlyReady.model_count) &&
     earlyReady.payload?.rows?.length===Number(earlyReady.match_count)){
    const verified=qcCacheProOverviewSnapshot(earlyReady);
    if(verified?.data?.length) currentResult=verified;
  }
  if(!currentResult)
    currentResult={data:[],error:new Error('当日赛程暂不可用')};
  const previousResult={data:[],error:null,historyFinal:false};
  let previousLoading=!(bakedYesterdayReady && initialDate===today);

  const overviewSelectableDates=[
    qcAddDays(initialToday,-3),
    qcAddDays(initialToday,-2),
    qcAddDays(initialToday,-1),
    initialToday,
    qcAddDays(initialToday,1)
  ];
  let availableDates=overviewSelectableDates;
  if(access.loggedIn){
    jcFetchAvailableDates().then(dates=>{
      if(Array.isArray(dates) && dates.length)
        // A zero-fixture day is still a navigable calendar date. The public
        // business-date index contains fixtures only, so keep the recent
        // dates alongside it (including yesterday with 0 matches).
        availableDates=[...new Set([...overviewSelectableDates,...dates])].sort();
    }).catch(err=>console.warn('日期索引延后读取失败',err));
  }

  // Historical frozen dates are fetched on demand, not 45 files at once.
  // The previous day has its own independent initial request above.

  const dateLabel=$('#jcDateLabel');
  if(dateLabel) dateLabel.textContent=qcDateLabel(initialDate);

  let todayPredictionCount=initialDate===initialToday
    ? (currentResult.data||[]).filter(qcJcIsVisibleMatch).length
    : null;

  if(initialDate!==initialToday){
    fetchOverviewDateReady(initialToday).then(result=>{
      if(!result?.error) todayPredictionCount=(result.data||[]).filter(qcJcIsVisibleMatch).length;
    }).catch(()=>{});
  }

  const error=currentResult.error||previousResult.error;
  if(error){
    console.error('读取竞彩前台数据失败',error);
    cards.innerHTML='<div class="profile-card" role="status">竞彩数据暂时读取失败。日期按钮仍可使用，或 <button type="button" class="btn btn-outline" data-qc-date-retry>重试</button></div>';
    cards.querySelector('[data-qc-date-retry]')?.addEventListener('click',()=>location.reload());
    if(reviewCards) reviewCards.innerHTML='<div class="jc-review-empty">昨日回看暂时读取失败</div>';
    document.body.classList.remove('qc-overview-booting');
    return;
  }

  let allRows=[...(currentResult.data||[]),...(previousResult.data||[])].filter(m=>m.match_date);
  rememberDetailPublicRows(initialDate,(currentResult.data||[]));
  rememberDetailPublicRows(candidatePreviousDate,(previousResult.data||[]));
  let previousHistoryFinal=Boolean(previousResult?.historyFinal) || bakedYesterdayReady;
  let selectedDate=initialDate;
  let requestedDate=initialDate;
  // Independently verified PUBLIC zero-fixture result; not a membership
  // or prediction entitlement. Never infer it from an empty/failed RPC.
  let selectedDayVerifiedEmpty=Boolean(
    !currentResult.error && currentResult.fromVerifiedNoFixtureDay===true &&
    Array.isArray(currentResult.data) && currentResult.data.length===0);
  let modelsLoaded=false;
  let loadToken=0;

  const label=$('#jcDateLabel');
  const prev=$('#jcPrevDate');
  const next=$('#jcNextDate');
  const todayBtn=$('#jcTodayBtn');
  const pop=$('#jcDatePopover');

  function setUrlDate(ds){
    const u=new URL(location.href);
    if(ds===today) u.searchParams.delete('date');
    else u.searchParams.set('date',ds);
    history.replaceState({},'',u);
  }

  // Today's predictions are always supplied by an entire published day snapshot:
  // a public static schedule before lock, a Pro-only static prediction after lock.
  function qcCompleteStaticRows(record,ds){
    const rows=record?.payload?.rows;
    const count=Number(record?.match_count||0);
    return Number.isInteger(count) && count>0 && Array.isArray(rows) &&
      rows.length===count && rows.every(m=>m?.id && jcBusinessDate(m)===ds)
        ? rows : null;
  }

  // FINAL is deliberately frozen before kickoff, so its score fields stay
  // empty forever. Reattach public HT/FT/status from the SAME day's schedule
  // whenever a Pro snapshot is reopened (including date arrows/back-to-today).
  // No model, market or AI field is read from or copied into the public layer.
  function qcAttachPublishedScoresToPro(proResult,scheduleRecord,ds){
    const scheduleRows=qcCompleteStaticRows(scheduleRecord,ds);
    if(!proResult?.data?.length || !scheduleRows) return proResult;
    const publicById=new Map(scheduleRows.map(m=>[String(m.id),m]));
    return {
      ...proResult,
      data:proResult.data.map(row=>{
        const official=publicById.get(String(row.id));
        if(!official) return row;
        const officialScore=jcScoreInfo(official);
        // Do not regress a locally known FT to an older public schedule.
        if(jcScoreInfo(row).finished && !officialScore.finished) return row;
        const raw={...(row.raw||{})};
        for(const field of ['sectionsNo999','sectionsNo1','matchStatusName']){
          const value=official.raw?.[field];
          if(value!==null && value!==undefined && String(value).trim()!=='') raw[field]=value;
        }
        return {...row,raw,
          match_status:official.match_status||row.match_status};
      })
    };
  }

  async function qcIsVerifiedEmptyOverviewDay(ds){
    // Public fixture identities are readable for guests and members. A clean
    // empty response proves zero games; errors must never be interpreted as 0.
    try{
      const result=await window.qcSupabase.from('jc_matches')
        .select('id').eq('business_date',ds).limit(1);
      return !result.error && Array.isArray(result.data) && result.data.length===0;
    }catch(error){
      console.warn('空赛程日公开核验失败',error);
      return false;
    }
  }

  async function fetchOverviewDatePreferred(ds){
    // At midnight the calendar day advances but the preceding sale day is
    // still active until 10:00 Beijing. It is NOT a settled archive yet.
    // Read its validated public roster first; Pro remains server-gated.
    if(ds<today && ds===qcBeijingBusinessToday() &&
       typeof window.qcFetchLiveScheduleDate==='function'){
      const local=await qcDateRead(window.qcFetchLiveScheduleDate(ds),3500);
      if(!local.error && Array.isArray(local.data) && local.data.length){
        if(!access.isPro) return local;
        const protectedDay=await qcDateRead(qcFetchProOverviewDate(ds),3500);
        const ids=new Set(local.data.map(m=>String(m.id)));
        if(!protectedDay.error && protectedDay.data?.length===ids.size &&
           new Set(protectedDay.data.map(m=>String(m.id))).size===ids.size &&
           protectedDay.data.every(m=>ids.has(String(m.id)) && jcBusinessDate(m)===ds)){
          return qcAttachPublishedScoresToPro(protectedDay,{
            business_date:ds,match_count:local.data.length,payload:{rows:local.data}
          },ds);
        }
        // Never present a timed-out protected read as an unlocked forecast.
        // This is only the public roster; normal verified refresh can upgrade.
        return {...local,data:local.data.map(m=>({...m,jc_model_outputs:[],
          _jcModelLoadFailed:true,_jcModelsLoading:false})),fromPublicNavigationFallback:true};
      }
    }
    // The recent public calendar includes days with no published fixture.
    // On those days there is deliberately no frozen match archive/schedule.
    // Check the verified zero-game fact BEFORE slow historical bootstrap
    // paths, otherwise mobile date navigation times out and rolls back.
    if(ds<today && ds>=overviewMinDate){
      const manifest=qcFrozenOverviewManifestCache || await qcLoadFrozenOverviewManifest();
      if(!manifest?.dates?.[ds] && await qcIsVerifiedEmptyOverviewDay(ds))
        return {data:[],error:null,fromVerifiedNoFixtureDay:true};
    }
    // When the previous-day review is already fully and authoritatively
    // settled in memory, guest/basic date arrows must not fetch the same
    // archived match list a second time (especially slow on iOS WebKit).
    // Pro retains its existing FINAL prediction source and never substitutes
    // a public review for its protected historical model payload.
    if(ds<today && !access.isPro){
      const saved=qcHistoryOverviewRowsCache.get(ds);
      const count=Number(saved?.matchCount||0);
      if(saved?.isFinal===true && Array.isArray(saved.data) && count>0 &&
         saved.data.length===count && Number(saved.finishedCount)>=count &&
         saved.data.every(m=>m?.id && jcBusinessDate(m)===ds &&
           jcScoreInfo(m).finished)){
        return {data:saved.data,error:null,fromHistorySnapshot:true,
          historyFinal:true,matchCount:count,finishedCount:count,fromMemory:true};
      }
    }
    // Historical dates must resolve through the immutable public archive even
    // if its manifest is still loading. Never fall through to live DB assembly
    // just because the browser opened the date before the manifest completed.
    if(ds<today){
      const frozen=await qcFetchFrozenOverviewDate(ds);
      if(frozen?.historyFinal) return frozen;
      // Past-day partial archives must display all scheduled matches, not
      // silently truncate the selected historical date at the latest FT.
      const incomplete=await fetchHistoryReviewDateReady(ds);
      if(incomplete?.data?.length) return incomplete;
    }

    // Future public fixtures must not wait for an absent protected prediction.
    // A verified Pro snapshot is still loaded independently and can upgrade the roster.
    if(ds>today && typeof window.qcFetchLiveScheduleDate==='function'){
      const local=await window.qcFetchLiveScheduleDate(ds).catch(()=>null);
      if(local?.data?.length) return {...local,fromFuturePublicFirst:true};
    }

    // Active/future public schedules are generated into same-origin static JSON.
    // Anonymous first paint must not wait for a database RPC or auth service.
    if(!access.isPro && ds>=today && typeof window.qcFetchLiveScheduleDate==='function'){
      const localSchedule=await (ds===candidateDate && candidatePublicSchedulePromise
        ? candidatePublicSchedulePromise : window.qcFetchLiveScheduleDate(ds));
      if(localSchedule?.data?.length) return localSchedule;
    }

    // Fast Pro path: use the one signed-in, RLS-protected snapshot already
    // requested after membership verification. Do not first wait for the
    // combined schedule + yesterday-history bootstrap. A complete FINAL
    // is safe to render immediately; current scores are refreshed separately.
    if(access.isPro && ds===candidateDate &&
       window.qcHomeEarlyProSnapshotPromise &&
       window.qcHomeEarlyProDate===ds){
      const immediatePro=await qcFetchProOverviewDate(ds);
      if(immediatePro?.data?.length &&
         immediatePro.data.some(m=>
           Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length)){
        return immediatePro;
      }
    }

    // Server validates Pro entitlement. It never returns protected prediction
    // rows to anonymous or non-Pro clients.
    const bundle=typeof window.qcFetchOverviewBootstrap==='function'
      ? await (ds===candidateDate
        ? requestCandidateCurrentBundle()
        : window.qcFetchOverviewBootstrap(ds)) : null;

    if(access.isPro && bundle?.is_pro===true){
      const rows=qcCompleteStaticRows(bundle.prediction,ds);
      if(rows && Number(bundle.prediction.model_count)===rows.length &&
         rows.every(m=>Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length)){
        const prediction=qcCacheProOverviewSnapshot(bundle.prediction);
        if(prediction?.data?.length)
          return qcAttachPublishedScoresToPro(prediction,bundle.schedule,ds);
      }
      // A partial FINAL contains only its locked rows. Join it to the
      // complete public schedule already returned by the same authorized
      // bootstrap request: 6/30 is visible, 24/30 remain "待生成".
      const merged=qcMergePartialLockedOverviewSnapshot(bundle.prediction,bundle.schedule);
      if(merged){
        const prediction=qcCacheProOverviewSnapshot(merged);
        if(prediction?.data?.length)
          return qcAttachPublishedScoresToPro(prediction,bundle.schedule,ds);
      }
    }

    // Only a protected whole-day snapshot is allowed as an auth-race fallback.
    if(access.isPro && (!bundle || bundle.is_pro!==true)){
      const protectedSnapshot=await qcFetchProOverviewDate(ds);
      if(protectedSnapshot?.data?.length)
        return qcAttachPublishedScoresToPro(protectedSnapshot,bundle?.schedule,ds);
    }

    let rows=qcCompleteStaticRows(bundle?.schedule,ds);
    if(!rows){
      // Do not fall back to fetching jc_matches + individual model outputs.
      const {data,error}=await window.qcSupabase
        .from('jc_overview_schedule_snapshots')
        .select('business_date,payload,match_count')
        .eq('business_date',ds)
        .maybeSingle();
      if(error) return {data:[],error};
      rows=qcCompleteStaticRows(data,ds);
    }
    if(!rows && ds<=today && await qcIsVerifiedEmptyOverviewDay(ds)){
      // Current AND historic genuine no-fixture days are valid dates.
      return {data:[],error:null,fromVerifiedNoFixtureDay:true};
    }
    if(!rows && ds>today) return {data:[],error:null,fromUnpublishedFuture:true};
    if(!rows) return {data:[],error:new Error('完整静态赛程暂不可用')};
    return {
      data:rows.map(m=>({
        ...m,jc_model_outputs:[],_jcModelsLoaded:true,
        _jcModelsLoading:false,_jcModelLoadFailed:false,
        _jcScheduleSnapshot:true
      })),
      error:null,fromScheduleSnapshot:true,fromOverviewBootstrap:Boolean(bundle)
    };
  }

  function preserveOverviewStaticData(fresh,old){
    if(!old) return fresh;
    const merged={...old,...fresh};

    // Dynamic score/status refreshes must never discard prediction state that
    // has already been loaded (or is still loading) on the current row.
    if(Array.isArray(old?.jc_model_outputs)) merged.jc_model_outputs=old.jc_model_outputs;
    if(old?._jcModelsLoaded) merged._jcModelsLoaded=true;
    if(old?._jcModelsLoading) merged._jcModelsLoading=true;
    if(old?._jcModelLoadFailed) merged._jcModelLoadFailed=true;

    if(Array.isArray(old?.jc_market_snapshots)) merged.jc_market_snapshots=old.jc_market_snapshots;
    if(old?._jcLatestSnapshotsLoaded) merged._jcLatestSnapshotsLoaded=true;
    if(old?._jcProtectedPredictionSnapshot) merged._jcProtectedPredictionSnapshot=true;
    if(old?._jcFrozenOverview) merged._jcFrozenOverview=true;
    if(old?._apiFootballLive) merged._apiFootballLive=old._apiFootballLive;
    return merged;
  }
  async function fetchHistoryReviewDateReady(ds,historyHint=null){
    // For a not-yet-frozen previous day, its public settlement history and
    // the server-RLS-protected Pro pregame snapshot are independent requests.
    // Start both concurrently; still publish their merged table just once.
    // Fully frozen public history needs NO additional protected query.
    // A manifest entry may point to a completed-only PARTIAL archive.
    // Only the verified isFinal cache is allowed to skip the fixture merge.
    const archived=Boolean(qcHistoryOverviewRowsCache.get(ds)?.isFinal);
    // Guests see only confirmed FT+HT results. They never need the complete
    // future/pending fixture roster, so avoid fetching and merging it for
    // every initial review/date switch. Pro retains the existing full roster.
    const pendingPublicSchedule=access.loggedIn && !archived && ds>=qcAddDays(today,-3) &&
      typeof window.qcFetchLiveScheduleDate==='function'
      ? window.qcFetchLiveScheduleDate(ds).catch(()=>null) : null;
    const pendingPrediction=access.isPro && !archived
      ? qcFetchProOverviewDate(ds).catch(error=>{
          console.warn('昨日受保护快照后台读取失败',error);return null;
        })
      : null;
    const history=resultOrEmpty(historyHint ? await historyHint : await qcFetchHistoryOverviewDate(ds));
    const ensureCompletePublicReview=async()=>{
      if(history.historyFinal || !pendingPublicSchedule) return history;
      const publicResult=await pendingPublicSchedule;
      let schedule=(publicResult?.data||[]).filter(m=>m?.id && jcBusinessDate(m)===ds);
      const expected=Number(history.matchCount||0);
      if(!schedule.length || (expected>0 && schedule.length<expected)){
        // Same public 25-row fixed-day DB snapshot is a safe fallback if the
        // user's local static cache or GitHub network is temporarily stale.
        try{
          const snap=await window.qcSupabase?.from('jc_overview_schedule_snapshots')
            .select('payload,match_count').eq('business_date',ds).maybeSingle();
          const candidate=snap?.data?.payload?.rows;
          if(!snap?.error && Array.isArray(candidate) &&
             candidate.length===Number(snap?.data?.match_count||0)){
            schedule=candidate.filter(m=>m?.id && jcBusinessDate(m)===ds);
          }
        }catch(_){}
      }
      if(!schedule.length || (expected>0 && schedule.length<expected)) return history;
      const finishedById=new Map((history.data||[]).filter(m=>jcScoreInfo(m).finished)
        .map(m=>[String(m.id),m]));
      const rows=schedule.map(m=>{
        const finished=finishedById.get(String(m.id));
        if(finished) return finished;
        // Only public fixture/FT/HT fields on unfinished/unsettled rows.
        return {
          id:m.id,match_num:m.match_num,business_date:ds,
          match_date:m.match_date,match_time:m.match_time,kickoff_at:m.kickoff_at,
          league_name:m.league_name,league_short_name:m.league_short_name,
          home_team_name:m.home_team_name,away_team_name:m.away_team_name,
          match_status:m.match_status,
          raw:{matchStatusName:m.raw?.matchStatusName||'',
            sectionsNo999:m.raw?.sectionsNo999||'',sectionsNo1:m.raw?.sectionsNo1||''},
          jc_model_outputs:[],jc_market_snapshots:[],
          _jcModelsLoaded:true,_jcLatestSnapshotsLoaded:true,
          _qcPendingHistoryFixture:true
        };
      });
      return {...history,data:rows,error:null,fromHistorySnapshot:true,
        fromCompletePublicSchedule:true};
    };
    if(!access.isPro) return access.loggedIn ? ensureCompletePublicReview() : history;

    // Once yesterday's COMPLETE final history includes every locked prediction,
    // that single public static file suffices even for Pro users.
    // Never request a second Pro day snapshot for an already-complete review.
    if(history.historyFinal && Array.isArray(history.data) && history.data.length>0 &&
       history.data.every(m=>Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length)){
      return history;
    }

    // Pro 的“昨日回看”仍保留整日赛前锁板内容，但只从静态层组合：
    // 未完赛行来自受保护的锁板日快照；已完赛行用公开历史快照覆盖 FT/HT。
    // 这里不回查 jc_matches，也不重新读取/重算模型输出。
    const protectedSnapshot=await (pendingPrediction || qcFetchProOverviewDate(ds));
    if(!protectedSnapshot?.data?.length) return ensureCompletePublicReview();

    const finishedById=new Map((history.data||[]).map(row=>[String(row.id),row]));
    const merged=(protectedSnapshot.data||[]).map(row=>{
      const finished=finishedById.get(String(row.id));
      return finished?preserveOverviewStaticData(finished,row):row;
    });
    return {...history,data:merged,fromHistorySnapshot:true};
  }

  function resultOrEmpty(result){
    return result || {data:[],error:null,fromHistorySnapshot:true,historyFinal:false};
  }

  async function fetchOverviewDateReady(ds){
    // One complete static day snapshot is authoritative for 今日预测.
    // Scores may refresh separately but cannot alter frozen predictions.
    return fetchOverviewDatePreferred(ds);
  }

  async function refreshOverviewDynamicState(ds,token){
    // “昨日回看”只读后台生成的静态历史快照，不再由浏览器回查 jc_matches 动态拼比分。
    // 当前选中日期只在官方确认完赛后一次性写入FT/HT及命中圈。
    // Historical and future dates are static browsing only. The current
    // Beijing calendar day alone needs post-match score/status refreshes.
    if(ds!==today && ds!==qcBeijingBusinessToday()) return;
    // Public schedule is complete. Before its FIRST kickoff, only use the
    // fixed fixture card: there cannot yet be any post-game FT to collect.
    // Unknown kickoff timestamps deliberately retain the old network path.
    const publicDayRows=allRows.filter(m=>jcBusinessDate(m)===ds);
    if(publicDayRows.length && publicDayRows.every(m=>{
      const kickoff=new Date(m.kickoff_at||'').getTime();
      return Number.isFinite(kickoff) && kickoff>Date.now();
    })) return;
    try{
      // Silent background status checks. On-field score, HT and clock remain
      // unchanged until the backend persists the confirmed final result.
      // Confirmed FT/HT in the production schedule snapshot is authoritative
      // for today's status only. GitHub static publication can lag behind
      // score ingestion; never let an older static row mask a verified finish.
      // Read-only: do not fetch or replace FINAL, odds, fixture IDs, or reports.
      let result=null;
      if(window.qcSupabase){
        const {data,error}=await window.qcSupabase
          .from('jc_overview_schedule_snapshots')
          .select('payload,match_count')
          .eq('business_date',ds).maybeSingle();
        const rows=data?.payload?.rows;
        if(!error && Array.isArray(rows) &&
           rows.length===Number(data?.match_count||0) &&
           rows.length===publicDayRows.length &&
           rows.every(m=>m?.id && m.business_date===ds)){
          const known=new Set(publicDayRows.map(m=>String(m.id)));
          if(rows.every(m=>known.has(String(m.id))) &&
             new Set(rows.map(m=>String(m.id))).size===known.size)
            result={data:rows,error:null};
        }
      }
      // Static score fallback is allowed only if the validated database
      // snapshot is unavailable; never prefer stale static to newer FT.
      if(!result && typeof window.qcFetchLiveScheduleDate==='function')
        result=await window.qcFetchLiveScheduleDate(ds,true).catch(()=>null);
      if(!result?.data?.length) result=await jcFetchDateRows(ds,false,true);
      if(token!==loadToken || selectedDate!==ds || result?.error ||
         !Array.isArray(result?.data)) return;
      const finalById=new Map(result.data.filter(m=>m?.id && qcIsConfirmedFinal(m))
        .map(m=>[String(m.id),m]));
      let changed=false;
      allRows=allRows.map(old=>{
        if(jcBusinessDate(old)!==ds) return old;
        const settled=qcApplyOnceFinal(old,finalById.get(String(old.id)));
        if(settled!==old) changed=true;
        return settled;
      });
      if(changed && token===loadToken && selectedDate===ds) render();
    }catch(err){
      console.warn('后台完赛检测失败，继续保持赛前静态数据',err);
    }
  }

  async function refreshNewLockedDaySnapshot(ds,token){
    // A day may be locked after the Pro user opened it. Read ONLY the newly
    // published complete static bundle, never individual model outputs.
    if((ds!==today && ds!==qcBeijingBusinessToday()) || !access.isPro || token!==loadToken || selectedDate!==ds ||
       typeof window.qcFetchOverviewBootstrap!=='function') return;
    const oldDay=allRows.filter(m=>jcBusinessDate(m)===ds);
    if(!oldDay.length || oldDay.every(m=>Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length)) return;

    const bundle=await window.qcFetchOverviewBootstrap(ds,true);
    if(token!==loadToken || selectedDate!==ds || bundle?.is_pro!==true) return;
    const fullRows=qcCompleteStaticRows(bundle.prediction,ds);
    const merged=fullRows && fullRows.length===oldDay.length &&
      Number(bundle.prediction?.model_count)===fullRows.length
      ? bundle.prediction
      : qcMergePartialLockedOverviewSnapshot(bundle.prediction,bundle.schedule);
    if(!merged) return;
    const alreadyLocked=new Set(oldDay
      .filter(m=>Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length)
      .map(m=>String(m.id)));
    const newlyLocked=(merged.payload?.rows||[]).some(m=>
      Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length &&
      !alreadyLocked.has(String(m.id)));
    if(!newlyLocked) return;
    const frozen=qcCacheProOverviewSnapshot(merged);
    const prepared=qcAttachPublishedScoresToPro(frozen,bundle.schedule,ds)?.data;
    if(!prepared?.length) return;
    const beforeById=new Map(oldDay.map(m=>[String(m.id),m]));
    // Keep more recent live score/FT while replacing only the authorized
    // daily prediction payload with an atomic all-rows static snapshot.
    const replacement=prepared.map(m=>{
      const old=beforeById.get(String(m.id));
      return old ? {...m,match_status:old.match_status,raw:{...m.raw,...old.raw},
        _apiFootballLive:old._apiFootballLive} : m;
    });
    allRows=[
      ...allRows.filter(m=>jcBusinessDate(m)!==ds),
      ...replacement
    ];
    // A newly published, complete server-authorized Pro snapshot must exit
    // the neutral loading state without asking the member to reopen the page.
    accessDisplayPhase='ready';
    render();
  }

  async function refreshYesterdayHistorySnapshot(ds,token){
    // Keep older history strictly static; only the actual previous day may
    // receive its last post-match settlement snapshot.
    if(ds!==today || previousHistoryFinal) return;
    const prevDs=qcAddDays(ds,-1);
    const result=await fetchHistoryReviewDateReady(prevDs,
      qcFetchHistoryOverviewDate(prevDs,true));
    if(token!==loadToken || selectedDate!==ds || result?.error) return;

    previousHistoryFinal=Boolean(result?.historyFinal);
    const freshRows=(result?.data||[]).filter(m=>m.match_date);
    const priorRows=allRows.filter(m=>jcBusinessDate(m)===prevDs);
    const priorById=new Map(priorRows.map(m=>[String(m.id),m]));
    const changed=freshRows.length!==priorRows.length ||
      freshRows.some(m=>{
        const prior=priorById.get(String(m.id));
        if(!prior) return true;
        const before=jcScoreInfo(prior),after=jcScoreInfo(m);
        return before.ft!==after.ft || before.ht!==after.ht ||
          before.finished!==after.finished;
      });
    if(!changed) return;
    allRows=[
      ...allRows.filter(m=>jcBusinessDate(m)!==prevDs),
      ...freshRows
    ];
    render();
  }

  function reflectOverviewDateIntent(ds,busy){
    if(label){
      label.textContent=qcDateLabel(ds);
      label.setAttribute('aria-busy',String(Boolean(busy)));
      label.classList.toggle('qc-date-pending',Boolean(busy));
    }
    if(prev){
      prev.disabled=!access.loggedIn && ds<=overviewMinDate;
      prev.setAttribute('aria-disabled',String(prev.disabled));
    }
    if(next){
      next.disabled=!access.loggedIn && ds>=overviewMaxDate;
      next.setAttribute('aria-disabled',String(next.disabled));
    }
  }

  async function loadFrontendDateBundle(ds){
    if(!isValidOverviewDate(ds)) return;
    if(!access.loggedIn && !isOverviewDateAllowed(ds)) return;
    if(ds===selectedDate && requestedDate===selectedDate && !cards.hasAttribute('aria-busy')) return;
    const token=++loadToken;
    requestedDate=ds;
    reflectOverviewDateIntent(ds,true);
    cards.setAttribute('aria-busy','true');

    const dsPrev=qcAddDays(ds,-1);
    // Resolve the target day independently of its previous-day review.
    // On iPhone WebKit an archived review can lag by seconds; this must not
    // freeze the date controls or delay the selected day's public/Pro gate.
    let previousResolved=false;
    let previousValue=null;
    const previousTask=Promise.resolve()
      .then(()=>fetchHistoryReviewDateReady(dsPrev))
      .catch(error=>({data:[],error}))
      .then(result=>{
        previousResolved=true;
        previousValue=result;
        return result;
      });
    let timer, nextCurrent;
    try{
      nextCurrent=await Promise.race([
        fetchOverviewDateReady(ds),
        new Promise(resolve=>{
          timer=setTimeout(()=>resolve({
            data:[],error:new Error('overview_date_timeout')
          }),12000);
        })
      ]);
    }catch(error){
      nextCurrent={data:[],error};
    }finally{
      clearTimeout(timer);
    }
    if(token!==loadToken) return;
    cards.removeAttribute('aria-busy');
    if(nextCurrent?.error || !Array.isArray(nextCurrent?.data)){
      requestedDate=selectedDate;
      reflectOverviewDateIntent(selectedDate,false);
      const meta=$('#jcPredictionMeta');
      if(meta) meta.textContent='日期切换失败，请再次点击重试';
      console.warn('日期切换读取失败，保留已显示内容',nextCurrent?.error);
      return;
    }

    const previousFallback=allRows.filter(m=>jcBusinessDate(m)===dsPrev);
    const readyReview=previousResolved && previousValue &&
      !previousValue.error && Array.isArray(previousValue.data);
    const previousForDisplay=readyReview
      ? previousValue : {data:previousFallback,historyFinal:false};
    allRows=[...(nextCurrent.data||[]),...(previousForDisplay.data||[])].filter(m=>m.match_date);
    previousHistoryFinal=Boolean(previousForDisplay?.historyFinal);
    // If the review isn't ready and cannot be reused from the current set,
    // show an honest loading label. Never claim 0 finished matches.
    previousLoading=!readyReview && previousFallback.length===0;
    if(previousLoading && reviewCards){
      reviewCards.innerHTML='<div class="jc-review-empty" role="status">正在更新赛后回看…</div>';
      if($('#jcYesterdayMeta')) $('#jcYesterdayMeta').textContent=dsPrev.slice(5)+' · 加载中';
    }
    selectedDate=ds;
    requestedDate=ds;
    selectedDayVerifiedEmpty=Boolean(
      !nextCurrent.error && nextCurrent.fromVerifiedNoFixtureDay===true &&
      Array.isArray(nextCurrent.data) && nextCurrent.data.length===0);
    reflectOverviewDateIntent(ds,false);
    modelsLoaded=false;
    if(ds===today) todayPredictionCount=(nextCurrent.data||[]).filter(qcJcIsVisibleMatch).length;
    if(token!==loadToken || selectedDate!==ds) return;
    render();

    if(!readyReview){
      // Incremental review completion only repaints the public history area.
      // A later date tap invalidates this callback through loadToken.
      previousTask.then(result=>{
        if(token!==loadToken || selectedDate!==ds) return;
        if(result?.error || !Array.isArray(result?.data)){
          previousLoading=false;
          if(reviewCards && !previousFallback.length)
            reviewCards.innerHTML='<div class="jc-review-empty">赛后回看暂时读取失败</div>';
          return;
        }
        const current=allRows.filter(m=>jcBusinessDate(m)===ds);
        allRows=[...current,...result.data].filter(m=>m.match_date);
        previousHistoryFinal=Boolean(result.historyFinal);
        previousLoading=false;
        // Protect the already rendered predictions and access gate: only
        // update the separate review section and its metadata.
        const safeRows=access.loggedIn ? result.data :
          jcGuestFinishedReviewRows(result.data.filter(m=>qcJcIsVisibleMatch(m)));
        rememberDetailPublicRows(dsPrev,safeRows);
        if($('#jcYesterdayMeta'))
          $('#jcYesterdayMeta').textContent=dsPrev.slice(5)+' · '+safeRows.length+'场';
        if(reviewCards){
          qcReconcileOverviewTable(reviewCards,jcRenderYesterdayReview(safeRows,calendarToday));
          jcBindOverviewRows(reviewCards);
        }
      }).catch(error=>console.warn('赛后回看异步更新失败',error));
    }
    if(nextCurrent.fromFuturePublicFirst && access.isPro){
      fetchOverviewDatePreferredFuturePrediction(ds,token).catch(error=>console.warn('未来赛程预测后台更新失败',error));
    }
    // The selected date is now responsive even when history is still loading.
    if(ds===today || ds===qcBeijingBusinessToday()){
      refreshOverviewDynamicState(ds,token).catch(err=>console.warn('切换日期后比分补查失败',err));
      if(nextCurrent.fromPublicNavigationFallback)
        refreshNewLockedDaySnapshot(ds,token).catch(err=>console.warn('切换日期后预测补查失败',err));
    }
  }

  async function fetchOverviewDatePreferredFuturePrediction(ds,token){
    const result=await qcFetchProOverviewDate(ds);
    if(token!==loadToken || selectedDate!==ds || !access.isPro || !result?.data?.length) return;
    const current=allRows.filter(m=>jcBusinessDate(m)===ds);
    const ids=new Set(current.map(m=>String(m.id)));
    if(result.data.length!==ids.size || new Set(result.data.map(m=>String(m.id))).size!==ids.size ||
       !result.data.every(m=>ids.has(String(m.id)) && jcBusinessDate(m)===ds)) return;
    const merged=qcAttachPublishedScoresToPro(result,{business_date:ds,match_count:current.length,payload:{rows:current}},ds);
    allRows=[...merged.data,...allRows.filter(m=>jcBusinessDate(m)!==ds)];
    render();
  }

  function render(){
    // From here onward the regular authorized renderer owns this container.
    cards.dataset.qcAuthPaintReady='1';
    const dateRows=allRows.filter(m=>jcBusinessDate(m)===selectedDate && qcJcIsVisibleMatch(m));
    rememberDetailPublicRows(selectedDate,dateRows);
    const previousDate=qcAddDays(selectedDate,-1);
    const previousRows=allRows.filter(m=>jcBusinessDate(m)===previousDate && qcJcIsVisibleMatch(m));
    // Guests see only officially settled FT+HT rows; unfinished fixtures
    // remain hidden until the next immutable public settlement is published.
    const reviewVisibleRows=access.loggedIn
      ? previousRows : jcGuestFinishedReviewRows(previousRows);
    const preserveEmbeddedReview=bakedYesterdayReady && selectedDate===today &&
      previousDate===candidatePreviousDate && previousRows.length===0;
    rememberDetailPublicRows(previousDate,reviewVisibleRows);
    const predictionRestricted=!access.isPro;
    const predictionShell=$('.jc-prediction-shell');
    // Only show the confirmed public no-games message AFTER membership
    // verification has succeeded. Pending/failed auth retains its own status;
    // guests retain the login gate and no protected predictions are exposed.
    const signedInEmptyDay=selectedDate<=today && selectedDayVerifiedEmpty &&
      dateRows.length===0 && access.loggedIn===true &&
      access.verificationPending!==true && accessDisplayPhase==='ready';

    if(label) label.textContent=qcDateLabel(requestedDate);
    if($('#jcPredictionMeta')){
      $('#jcPredictionMeta').textContent=signedInEmptyDay
        ? ''
        : accessDisplayPhase==='unavailable'
        ? '会员状态暂时无法验证'
        : accessDisplayPhase==='verifying'
        ? (window.qcOverviewKnownGuestFirstPaint ? '' : '正在确认登录状态…')
        : selectedDate===today && !dateRows.length
        ? '当日暂无赛程'
        : selectedDate>today && !dateRows.length
        ? '赛程尚未发布'
        : predictionRestricted
          ? '今日竞彩日'+(Number.isFinite(todayPredictionCount)?' · '+todayPredictionCount+'场':'')
          : (selectedDate===today?'今日竞彩日':'竞彩日')+' · '+dateRows.length+'场';
    }
    if($('#jcPredictionCount')) $('#jcPredictionCount').textContent=dateRows.length+'场';
    if($('#jcYesterdayMeta') && !previousLoading && !preserveEmbeddedReview){
      const reviewCount=reviewVisibleRows.length;
      $('#jcYesterdayMeta').textContent=previousDate.slice(5)+' · '+reviewCount+'场';
    }
    if($('#jcPredictionTitle')){
      $('#jcPredictionTitle').textContent=predictionRestricted
        ? '今日预测'
        : selectedDate>today && !dateRows.length
          ? '当日赛程'
          : (selectedDate===today?'今日预测':'当日赛程');
    }

    if(prev){
      prev.disabled=!access.loggedIn && requestedDate<=overviewMinDate;
      prev.setAttribute('aria-disabled',String(prev.disabled));
    }
    if(next){
      next.disabled=!access.loggedIn && requestedDate>=overviewMaxDate;
      next.setAttribute('aria-disabled',String(next.disabled));
    }
    if(todayBtn){
      todayBtn.disabled=selectedDate===today;
      todayBtn.setAttribute('aria-disabled',String(todayBtn.disabled));
    }

    try{
      if(reviewCards && !previousLoading && !preserveEmbeddedReview){
        // Only the display layer is role-filtered. The existing protected
        // snapshot and full Pro fixture navigation are not modified.
        qcReconcileOverviewTable(reviewCards,jcRenderYesterdayReview(reviewVisibleRows,calendarToday));
        jcBindOverviewRows(reviewCards);
      }
    }catch(err){
      console.error('昨日回看渲染失败',err);
      if(reviewCards) reviewCards.innerHTML='<div class="jc-review-empty">昨日回看暂时无法显示</div>';
    }

    try{
      if(predictionShell) predictionShell.hidden=false;
      if(signedInEmptyDay){
        qcReconcileOverviewTable(cards,
          '<div class="jc-review-empty" role="status">'+
          (selectedDate===today?'今日暂无竞彩赛事':'当日暂无竞彩赛事')+'</div>');
      }else if(accessDisplayPhase==='unavailable'){
        // Never confuse a failed authorization request with a genuine guest.
        // A network issue never grants access to protected model content.
        qcReconcileOverviewTable(cards,
          '<div class="profile-card" role="status" aria-live="polite">'+
          '会员状态暂时无法验证，请检查网络后重试。 '+
          '<button type="button" id="qcRetryMemberStatus" class="btn btn-outline">重新验证</button>'+
          '</div>');
        const retry=cards.querySelector('#qcRetryMemberStatus');
        if(retry) retry.onclick=()=>cards.__qcRetryMemberAccess?.();
      }else if(accessDisplayPhase==='verifying'){
        // The small primer only paints AFTER the same server Pro verdict and
        // RLS snapshot are both confirmed. Do not erase that verified table
        // merely because the large app is still completing initial setup.
        const alreadyVisible=cards.dataset.qcEarlyProPainted==='1' &&
          cards.dataset.qcEarlyProDate===selectedDate;
        if(!alreadyVisible) qcReconcileOverviewTable(cards,
          window.qcOverviewKnownGuestFirstPaint
            ? qcPremiumGateHtml({loggedIn:false,isPro:false},'prediction','today')
            : '<div class="profile-card" role="status" aria-live="polite">正在确认登录状态…</div>');
      }else if(predictionRestricted){
        // The login/subscription gate depends only on verified access.
        // No-fixture days and public schedule failures must not hide it.
        qcReconcileOverviewTable(cards,qcPremiumGateHtml(access,'prediction','today'));
      }else if(selectedDate>=today && !dateRows.length){
        qcReconcileOverviewTable(cards,
          '<div class="profile-card">'+(selectedDate>today
            ? '该日期赛程尚未发布'
            : '当日暂无赛程，请切换其他日期')+'</div>');
      }else{
        qcReconcileOverviewTable(cards,jcRenderOverviewTable(dateRows,calendarToday,'today'));
        jcBindOverviewRows(cards);
      }
    }catch(err){
      console.error('今日预测渲染失败',err);
      if(predictionShell) predictionShell.hidden=false;
      cards.innerHTML='<div class="profile-card">正在加载中…</div>';
    }

    try{ setUrlDate(selectedDate); }catch(err){ console.warn('日期URL更新失败',err); }
    document.body.classList.remove('qc-overview-booting');

    try{
      qcRenderDateCalendar(
        selectedDate,
        access.loggedIn ? availableDates : overviewSelectableDates,
        ds=>loadFrontendDateBundle(ds),
        access.loggedIn ? '选择有比赛数据的日期' : '未登录仅可查看前3天、今天和明天'
      );
    }catch(err){ console.error('日期日历渲染失败',err); }
  }

  if(prev) prev.onclick=()=>{
    const ds=qcAddDays(requestedDate,-1);
    if(access.loggedIn || isOverviewDateAllowed(ds)) loadFrontendDateBundle(ds);
  };
  if(next) next.onclick=()=>{
    const ds=qcAddDays(requestedDate,1);
    if(access.loggedIn || isOverviewDateAllowed(ds)) loadFrontendDateBundle(ds);
  };
  if(todayBtn) todayBtn.onclick=()=>loadFrontendDateBundle(today);
  if(label) label.onclick=()=>{
    qcRenderDateCalendar(
      selectedDate,
      access.loggedIn ? availableDates : overviewSelectableDates,
      ds=>loadFrontendDateBundle(ds),
      access.loggedIn ? '选择有比赛数据的日期' : '未登录仅可查看前3天、今天和明天'
    );
    if(pop) pop.hidden=!pop.hidden;
  };

  document.addEventListener('click',e=>{
    if(pop && !pop.hidden && e.target!==label && !pop.contains(e.target)) pop.hidden=true;
  });

  window.qcDateHandlersReady=window.qcDateHandlersReady||{};
  window.qcDateHandlersReady.home=true;
  const queuedHomeTaps=Number(window.qcEarlyDateTaps?.home||0);
  if(window.qcEarlyDateTaps) window.qcEarlyDateTaps.home=0;
  if(queuedHomeTaps){
    const ds=qcAddDays(requestedDate,queuedHomeTaps);
    if(access.loggedIn || isOverviewDateAllowed(ds))
      queueMicrotask(()=>loadFrontendDateBundle(ds));
  }

  const initialToken=++loadToken;
  // Both the before-lock schedule and after-lock Pro prediction are static.
  // Display complete authorized snapshots immediately, never hydrate by match.
  render();
  if(initialToken!==loadToken) return;
  // Keep the existing previous-day skeleton (or a complete cached history)
  // until the separate review request has finished. Do not flash 4–6 rows.
  previousReadyPromise.then(result=>{
    if(initialToken!==loadToken || selectedDate!==initialDate ||
       result?.embeddedInHtml) return;
    previousLoading=false;
    if(!result?.error){
      previousHistoryFinal=Boolean(result.historyFinal);
      const rows=(result.data||[]).filter(m=>m.match_date);
      allRows=[...allRows.filter(m=>jcBusinessDate(m)!==initialPrevDate),...rows];
    }
    render();
  });
  refreshOverviewDynamicState(selectedDate,initialToken)
    .catch(err=>console.warn('速览动态比分补充失败',err));
  // Warm only the one public archive already embedded in today's review.
  // This runs after the first render and lets the first date-arrow tap reuse
  // the immutable snapshot instead of waiting for a cold manifest/archive read.
  // It does not fetch adjacent dates, live scores, or protected prediction data.
  if(initialDate===today && bakedYesterdayReady && !navigator.connection?.saveData){
    const warmPreviousArchive=()=>qcPrimeFrozenOverviewDates([candidatePreviousDate]).catch(()=>{});
    if(typeof window.requestIdleCallback==='function'){
      window.requestIdleCallback(warmPreviousArchive,{timeout:1200});
    }else{
      setTimeout(warmPreviousArchive,350);
    }
  }

  async function refreshOverviewLive(){
    if(document.hidden) return;
    const token=loadToken;
    await Promise.all([
      refreshOverviewDynamicState(selectedDate,token),
      refreshYesterdayHistorySnapshot(selectedDate,token),
      refreshNewLockedDaySnapshot(selectedDate,token)
    ]);
  }

  // Upgrade public first paint after server auth/Pro verification.
  // Keep the protected card neutral until the authorized FINAL is available.
  let qcMemberRetryInProgress=false;
  let qcMemberAuthEpoch=0;
  async function qcApplyMemberAccess(resolved,epoch=0){
    // Ignore an old failed read if a more recent in-place retry has started.
    if(epoch!==qcMemberAuthEpoch) return;
    access=resolved||{loggedIn:false,isPro:false,userId:null,verificationPending:true};
    window.qcOverviewKnownGuestFirstPaint=false;
    if(access.verificationPending){
      accessDisplayPhase='unavailable';
      render();
      return;
    }
    if(access.isPro){
      // Reuse the *same* in-flight verified snapshot before any Pro render.
      // The old path painted empty fixture placeholders first and could
      // suppress the faster primer via qcAuthPaintReady.
      if(selectedDate===window.qcHomeEarlyProDate &&
         window.qcHomeEarlyProSnapshotPromise){
        try{
          const earlyRecord=await window.qcHomeEarlyProSnapshotPromise;
          if(epoch!==qcMemberAuthEpoch) return;
          if(earlyRecord?.business_date===selectedDate &&
             Number(earlyRecord.match_count)>0 &&
             Number(earlyRecord.match_count)===Number(earlyRecord.model_count) &&
             Array.isArray(earlyRecord.payload?.rows) &&
             earlyRecord.payload.rows.length===Number(earlyRecord.match_count)){
            window.qcHomeEarlyProValidatedRecord=earlyRecord;
          }
        }catch(error){
          console.warn('提前读取会员预测失败，使用现有受保护回退',error);
        }
      }
      // If the small verified primer already painted FINAL, take over its
      // exact protected rows before the first main-app render. No guest
      // placeholders and no extra network round-trip are necessary.
      const fastRecord=window.qcHomeEarlyProValidatedRecord;
      if(fastRecord?.business_date===selectedDate &&
         Number(fastRecord.match_count)===Number(fastRecord.model_count) &&
         fastRecord.payload?.rows?.length===Number(fastRecord.match_count)){
        const ready=qcCacheProOverviewSnapshot(fastRecord);
        if(ready?.data?.length){
          const already=new Map(allRows.filter(m=>jcBusinessDate(m)===selectedDate)
            .map(m=>[String(m.id),m]));
          allRows=[...allRows.filter(m=>jcBusinessDate(m)!==selectedDate),
            ...ready.data.map(m=>{
              const old=already.get(String(m.id));
              return old?{...m,match_status:old.match_status,
                raw:{...(m.raw||{}),...(old.raw||{})}}:m;
            })];
        }
      }
      accessDisplayPhase='ready';
      render();
      const ds=selectedDate;
      const token=loadToken;
      try{
        const current=await fetchOverviewDatePreferred(ds);
        if(token!==loadToken || selectedDate!==ds) return;
        const authorized=(!current?.error && Array.isArray(current?.data) &&
          current.data.length>0 && current.data.some(m=>
            Array.isArray(m.jc_model_outputs) && m.jc_model_outputs.length>0));
        if(authorized){
          const oldById=new Map(allRows.filter(m=>jcBusinessDate(m)===ds).map(m=>[String(m.id),m]));
          const replacement=current.data.map(row=>{
            const old=oldById.get(String(row.id));
            return old?{...row,match_status:old.match_status,raw:{...(row.raw||{}),...(old.raw||{})},
              _apiFootballLive:old._apiFootballLive}:row;
          });
          allRows=[...allRows.filter(m=>jcBusinessDate(m)!==ds),...replacement];
        }
        // A complete published prediction replaces placeholders for Pro.
        // With no locked snapshot, continue showing the static fixture table.
        // Only unavailable public fixtures have no table to display.
        const nextPhase=selectedDayVerifiedEmpty && ds<=today
          ? 'ready'
          : allRows.some(m=>jcBusinessDate(m)===ds && qcJcIsVisibleMatch(m))
          ? 'ready' : 'unavailable';
        const changedTable=authorized || nextPhase!==accessDisplayPhase;
        accessDisplayPhase=nextPhase;
        // The static schedule and "待生成" cells are already on screen.
        // Do not tear down/rebuild all rows merely because an empty Pro
        // snapshot request has returned; update only on actual data change.
        if(changedTable) render();
        const prevDate=qcAddDays(ds,-1);
        if(!(bakedYesterdayReady && ds===today && prevDate===candidatePreviousDate)){
          const history=await fetchHistoryReviewDateReady(
            prevDate,ds===candidateDate?candidatePreviousPromise:null
          );
          if(token!==loadToken || selectedDate!==ds) return;
          if(!history?.error){
            previousHistoryFinal=Boolean(history.historyFinal);
            allRows=[...allRows.filter(m=>jcBusinessDate(m)!==prevDate),
              ...(history.data||[]).filter(m=>m.match_date)];
            render();
          }
        }
      }catch(error){
        console.warn('Pro静态快照后台补齐失败，保留完整公开赛程与待生成占位',error);
        if(token===loadToken && selectedDate===ds){
          accessDisplayPhase=selectedDayVerifiedEmpty && ds<=today
            ? 'ready'
            : allRows.some(m=>jcBusinessDate(m)===ds && qcJcIsVisibleMatch(m))
            ? 'ready' : 'unavailable';
          render();
        }
      }
    }else{
      accessDisplayPhase='ready';
      render();
    }
    if(access.loggedIn){
      jcFetchAvailableDates().then(dates=>{
        if(Array.isArray(dates)&&dates.length){
          availableDates=[...new Set([...availableDates,...dates])].sort();
          render();
        }
      }).catch(err=>console.warn('登录后日期索引读取失败',err));
    }
  }

  async function qcRetryMemberInPlace(){
    if(qcMemberRetryInProgress) return;
    qcMemberRetryInProgress=true;
    const epoch=++qcMemberAuthEpoch;
    accessDisplayPhase='verifying';
    render();
    try{
      // Re-evaluate the session and server entitlement. Do not reuse a failed
      // qcAccessStatePromise and never reload or bypass the protected table.
      await qcApplyMemberAccess(await qcGetAccessState(true),epoch);
    }catch(error){
      console.warn('会员重新验证失败',error);
      accessDisplayPhase='unavailable';
      render();
    }finally{
      qcMemberRetryInProgress=false;
    }
  }
  cards.__qcRetryMemberAccess=qcRetryMemberInPlace;
  if(cards.dataset.qcRetryRequested==='1'){
    delete cards.dataset.qcRetryRequested;
    Promise.resolve().then(()=>qcRetryMemberInPlace());
  }
  accessPromise.then(resolved=>qcApplyMemberAccess(resolved,0)).catch(error=>{
    console.warn('后台权限状态读取失败',error);
    accessDisplayPhase='unavailable';
    render();
  });

  if(window.__jcOverviewLiveTimer) clearInterval(window.__jcOverviewLiveTimer);
  window.__jcOverviewLiveTimer=setInterval(refreshOverviewLive,120000);
  if(window.__qcOverviewVisibilityHandler)
    document.removeEventListener('visibilitychange',window.__qcOverviewVisibilityHandler);
  window.__qcOverviewVisibilityHandler=()=>{
    if(!document.hidden) refreshOverviewLive().catch(error=>console.warn('速览返回前台补查失败',error));
  };
  document.addEventListener('visibilitychange',window.__qcOverviewVisibilityHandler);
}

const JC_FIXED_ODDS_TEMPLATE = Object.freeze({
  had: Object.freeze([
    Object.freeze({key:'h',label:'主胜'}),
    Object.freeze({key:'d',label:'平局'}),
    Object.freeze({key:'a',label:'客胜'})
  ]),
  ttg: Object.freeze([
    Object.freeze({key:'s0',label:'0'}),
    Object.freeze({key:'s1',label:'1'}),
    Object.freeze({key:'s2',label:'2'}),
    Object.freeze({key:'s3',label:'3'}),
    Object.freeze({key:'s4',label:'4'}),
    Object.freeze({key:'s5',label:'5'}),
    Object.freeze({key:'s6',label:'6'}),
    Object.freeze({key:'s7',label:'7+'})
  ]),
  hafu: Object.freeze([
    Object.freeze({key:'hh',label:'胜胜'}),
    Object.freeze({key:'hd',label:'胜平'}),
    Object.freeze({key:'ha',label:'胜负'}),
    Object.freeze({key:'dh',label:'平胜'}),
    Object.freeze({key:'dd',label:'平平'}),
    Object.freeze({key:'da',label:'平负'}),
    Object.freeze({key:'ah',label:'负胜'}),
    Object.freeze({key:'ad',label:'负平'}),
    Object.freeze({key:'aa',label:'负负'})
  ]),
  crs: Object.freeze({
    home: Object.freeze([[1,0],[2,0],[2,1],[3,0],[3,1],[3,2],[4,0],[4,1],[4,2],[5,0],[5,1],[5,2]]),
    draw: Object.freeze([[0,0],[1,1],[2,2],[3,3]]),
    away: Object.freeze([[0,1],[0,2],[1,2],[0,3],[1,3],[2,3],[0,4],[1,4],[2,4],[0,5],[1,5],[2,5]])
  })
});

function jcPoolHistory(snapshots,code){
  return (snapshots||[])
    .filter(s=>s.pool_code===code)
    .sort((a,b)=>new Date(a.captured_at||0)-new Date(b.captured_at||0));
}

function jcTrendFromHistory(history,key){
  if(!history || history.length<2) return '';
  const a=Number(history[history.length-2]?.outcomes?.[key]);
  const b=Number(history[history.length-1]?.outcomes?.[key]);
  if(!Number.isFinite(a)||!Number.isFinite(b)||a===b) return '';
  return b>a?'up':'down';
}

function jcTrendFromRaw(pool,key){
  const v=Number(pool?.raw?.[key+'f']);
  if(!Number.isFinite(v) || v===0) return '';
  return v>0?'up':'down';
}

function jcTrendMark(pool,key,history){
  const t=jcTrendFromHistory(history,key) || jcTrendFromRaw(pool,key);
  return t==='up'
    ? '<span class="jc-trend up">▲</span>'
    : t==='down'
      ? '<span class="jc-trend down">▼</span>'
      : '';
}

function jcFmtOdd(v){
  const n=Number(v);
  if(!Number.isFinite(n)) return '—';
  return n.toFixed(2);
}

function jcOddCell(pool,key,history){
  if(!pool || pool.outcomes?.[key]==null) return '<span class="jc-odd-empty">—</span>';
  return '<strong>'+jcFmtOdd(pool.outcomes[key])+'</strong>'+jcTrendMark(pool,key,history);
}

function jcRenderHadDetail(pools,snapshots){
  const had=pools.had;
  const hhad=pools.hhad;
  const hadHist=jcPoolHistory(snapshots,'had');
  const hhadHist=jcPoolHistory(snapshots,'hhad');
  return '<section class="jc-odds-section">'+
    '<div class="jc-section-title-row"><h2>赔率</h2><span>当前</span></div>'+
    '<div class="jc-odds-table">'+
      '<div class="jc-odds-head"><span>玩法</span><span>主胜</span><span>平局</span><span>客胜</span></div>'+
      '<div class="jc-odds-row"><b class="jc-play-tag blue">胜平负</b><span>'+jcOddCell(had,'h',hadHist)+'</span><span>'+jcOddCell(had,'d',hadHist)+'</span><span>'+jcOddCell(had,'a',hadHist)+'</span></div>'+
      '<div class="jc-odds-row"><b class="jc-play-tag orange">让球胜平负 '+(hhad?.goal_line?qcEscape(hhad.goal_line):'')+'</b><span>'+jcOddCell(hhad,'h',hhadHist)+'</span><span>'+jcOddCell(hhad,'d',hhadHist)+'</span><span>'+jcOddCell(hhad,'a',hhadHist)+'</span></div>'+
    '</div>'+
  '</section>';
}

function jcCrsKey(home,away){
  return 's'+String(home).padStart(2,'0')+'s'+String(away).padStart(2,'0');
}

function jcScoreItem(pool,key,label,history){
  return '<div class="jc-score-odd"><b>'+qcEscape(label)+'</b><span>'+jcFmtOdd(pool?.outcomes?.[key])+jcTrendMark(pool,key,history)+'</span></div>';
}

function jcRenderHhadDetail(pools,snapshots){
  const pool=pools?.hhad;
  const hist=jcPoolHistory(snapshots,'hhad');
  return '<section class="jc-odds-section">'+
    '<div class="jc-section-title-row"><h2>让球胜平负</h2><span>'+(pool?.goal_line?('让球 '+qcEscape(pool.goal_line)):'当前')+'</span></div>'+
    '<div class="jc-odds-table">'+
      '<div class="jc-odds-head"><span>玩法</span><span>主胜</span><span>平局</span><span>客胜</span></div>'+
      '<div class="jc-odds-row"><b class="jc-play-tag orange">让球胜平负 '+(pool?.goal_line?qcEscape(pool.goal_line):'')+'</b><span>'+jcOddCell(pool,'h',hist)+'</span><span>'+jcOddCell(pool,'d',hist)+'</span><span>'+jcOddCell(pool,'a',hist)+'</span></div>'+
    '</div>'+
  '</section>';
}


function jcRenderCrsDetail(pool,snapshots){
  const hist=jcPoolHistory(snapshots,'crs');
  const tpl=JC_FIXED_ODDS_TEMPLATE.crs;
  const group=(items,specialKey,specialLegacyKey,specialLabel)=>{
    const resolvedKey=pool?.outcomes?.[specialKey]!=null ? specialKey : specialLegacyKey;
    return items.map(([h,a])=>jcScoreItem(pool,jcCrsKey(h,a),h+'-'+a,hist)).join('')+
      jcScoreItem(pool,resolvedKey,specialLabel,hist);
  };

  return '<section class="jc-odds-section"><h2>比分</h2>'+
    '<div class="jc-score-band"><div class="jc-score-band-label">主胜比分</div><div class="jc-score-group home-win">'+group(tpl.home,'s-1sh','s1sh','胜其它')+'</div></div>'+
    '<div class="jc-score-band"><div class="jc-score-band-label">平局比分</div><div class="jc-score-group draw">'+group(tpl.draw,'s-1sd','s1sd','平其它')+'</div></div>'+
    '<div class="jc-score-band"><div class="jc-score-band-label">客胜比分</div><div class="jc-score-group away-win">'+group(tpl.away,'s-1sa','s1sa','负其它')+'</div></div>'+
  '</section>';
}

function jcRenderTtgDetail(pool,snapshots){
  const hist=jcPoolHistory(snapshots,'ttg');
  return '<section class="jc-odds-section"><h2>总进球数</h2>'+
    '<div class="jc-ttg-grid">'+JC_FIXED_ODDS_TEMPLATE.ttg.map(item=>
      '<div class="jc-ttg-item"><b>'+item.label+'</b><span>'+jcFmtOdd(pool?.outcomes?.[item.key])+jcTrendMark(pool,item.key,hist)+'</span></div>'
    ).join('')+'</div>'+
  '</section>';
}

function jcRenderHafuDetail(pool,snapshots){
  const hist=jcPoolHistory(snapshots,'hafu');
  return '<section class="jc-odds-section"><h2>半全场胜平负</h2>'+
    '<div class="jc-hafu-grid">'+JC_FIXED_ODDS_TEMPLATE.hafu.map(item=>
      '<div class="jc-hafu-item"><b>'+item.label+'</b><span>'+jcFmtOdd(pool?.outcomes?.[item.key])+jcTrendMark(pool,item.key,hist)+'</span></div>'
    ).join('')+'</div>'+
  '</section>';
}

function jcSnapshotDateTime(s){
  const rd=s?.raw?.updateDate || '';
  const rt=s?.raw?.updateTime || s?.official_update_time || '';
  if(rd || rt) return (rd+' '+rt).trim();
  if(!s?.captured_at) return '—';
  return new Date(s.captured_at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
}

function jcRenderOddsHistory(snapshots,preferredCode='had'){
  let code=preferredCode==='hhad'?'hhad':'had';
  let hist=jcPoolHistory(snapshots,code);
  if(!hist.length){ code=code==='had'?'hhad':'had'; hist=jcPoolHistory(snapshots,code); }
  if(!hist.length) return '<section class="jc-odds-section"><h2>赔率变化</h2><div class="jc-empty-market">暂无历史快照</div></section>';

  return '<section class="jc-odds-section"><h2>赔率变化</h2>'+
    '<div class="jc-history-table">'+
      '<div class="jc-history-head"><span>时间</span><span>主胜</span><span>平局</span><span>客胜</span></div>'+
      hist.slice(-12).reverse().map(s=>
        '<div class="jc-history-row"><span>'+qcEscape(jcSnapshotDateTime(s))+'</span><strong>'+jcFmtOdd(s.outcomes?.h)+'</strong><strong>'+jcFmtOdd(s.outcomes?.d)+'</strong><strong>'+jcFmtOdd(s.outcomes?.a)+'</strong></div>'
      ).join('')+
    '</div>'+
    '<div class="jc-history-note">'+(code==='had'?'胜平负':'让球胜平负')+' · 每次官方赔率变化后自动增加一条记录</div>'+
  '</section>';
}



function jcRenderOddsPlayShell(pools,snapshots,active='had'){
  return '<div class="jc-odds-play-shell">'+
    '<div class="jc-odds-play-tabs">'+
      '<button type="button" class="'+(active==='had'?'active':'')+'" data-odds-play="had">胜平负</button>'+

      '<button type="button" class="'+(active==='crs'?'active':'')+'" data-odds-play="crs">比分</button>'+
      '<button type="button" class="'+(active==='ttg'?'active':'')+'" data-odds-play="ttg">总进球数</button>'+
      '<button type="button" class="'+(active==='hafu'?'active':'')+'" data-odds-play="hafu">半全场</button>'+
    '</div>'+
    '<div id="jcOddsPlayPanel">'+jcRenderOddsPlayPanel(active,pools,snapshots)+'</div>'+
    '<div class="jc-source-line">数据来源：中国体育彩票竞彩足球移动端官方链路</div>'+
  '</div>';
}

function jcRenderOddsPlayPanel(tab,pools,snapshots){
  if(tab==='hhad') return jcRenderHhadDetail(pools,snapshots)+jcRenderOddsHistory(snapshots,'hhad');
  if(tab==='crs') return jcRenderCrsDetail(pools.crs,snapshots);
  if(tab==='ttg') return jcRenderTtgDetail(pools.ttg,snapshots);
  if(tab==='hafu') return jcRenderHafuDetail(pools.hafu,snapshots);
  return jcRenderHadDetail(pools,snapshots)+jcRenderOddsHistory(snapshots,'had');
}

function jcBindOddsPlayTabs(root,pools,snapshots){
  if(!root) return;
  const panel=$('#jcOddsPlayPanel',root) || $('#jcOddsPlayPanel');
  const buttons=$$('.jc-odds-play-tabs button',root);
  buttons.forEach(btn=>{
    btn.onclick=e=>{
      e.preventDefault();
      const tab=btn.dataset.oddsPlay || 'had';
      buttons.forEach(b=>b.classList.toggle('active',b===btn));
      if(panel) panel.innerHTML=jcRenderOddsPlayPanel(tab,pools,snapshots);
    };
  });
}


function jcApiStatusText(s){
  const code=s?.short || '';
  const map={NS:'未开赛','1H':'上半场',HT:'半场','2H':'下半场',ET:'加时',BT:'加时休息',P:'点球',FT:'已结束',AET:'加时结束',PEN:'点球结束',PST:'延期',CANC:'取消',ABD:'中止',INT:'中断'};
  const base=map[code] || s?.long || '状态待更新';
  return s?.elapsed ? base+' · '+s.elapsed+"'" : base;
}

function jcStatZh(type){
  const map={
    'Ball Possession':'控球率',
    'Total Shots':'总射门',
    'Shots on Goal':'射正',
    'Shots off Goal':'射偏',
    'Shots insidebox':'禁区内射门',
    'Shots outsidebox':'禁区外射门',
    'Corner Kicks':'角球',
    'Fouls':'犯规',
    'Yellow Cards':'黄牌',
    'Red Cards':'红牌',
    'Goalkeeper Saves':'扑救',
    'Total passes':'传球',
    'Passes accurate':'成功传球',
    'Passes %':'传球成功率',
    'expected_goals':'预期进球(xG)'
  };
  return map[type] || type;
}

function jcRenderFactsData(data){
  const home=data?.teams?.home?.name || '主队';
  const away=data?.teams?.away?.name || '客队';
  const hs=data?.goals?.home;
  const as=data?.goals?.away;
  const venue=[data?.venue?.name,data?.venue?.city].filter(Boolean).join(' · ') || '—';
  const round=data?.league?.round || '—';
  const referee=data?.referee || '—';
  const events=Array.isArray(data?.events)?data.events:[];

  return '<div class="jc-facts-panel">'+
    '<div class="jc-facts-score"><div><b>'+qcEscape(home)+'</b></div><div class="jc-facts-score-center"><strong>'+((hs==null||as==null)?'VS':qcEscape(hs)+' - '+qcEscape(as))+'</strong><span>'+qcEscape(jcApiStatusText(data?.status))+'</span></div><div class="right"><b>'+qcEscape(away)+'</b></div></div>'+
    '<div class="jc-facts-kpis">'+
      '<div><span>赛事</span><b>'+qcEscape(data?.league?.name || '—')+'</b></div>'+
      '<div><span>轮次</span><b>'+qcEscape(round)+'</b></div>'+
      '<div><span>场地</span><b>'+qcEscape(venue)+'</b></div>'+
      '<div><span>裁判</span><b>'+qcEscape(referee)+'</b></div>'+
    '</div>'+
    '<h3>比赛事件</h3>'+
    (events.length
      ? '<div class="jc-event-list">'+events.map(ev=>{
          const tm=(ev?.time?.elapsed ?? '')+(ev?.time?.extra?('+'+ev.time.extra):'');
          const who=ev?.player?.name || ev?.team?.name || '';
          const detail=[ev?.type,ev?.detail].filter(Boolean).join(' · ');
          return '<div class="jc-event-item"><time>'+qcEscape(tm)+"'</time><b>"+qcEscape(who)+'</b><span>'+qcEscape(detail)+'</span></div>';
        }).join('')+'</div>'
      : '<div class="jc-empty-market">未开赛；比赛开始后这里会自动出现进球、红黄牌、换人等事件。</div>')+
  '</div>';
}

function jcRenderFactsLineups(data){
  const lineups=Array.isArray(data?.lineups)?data.lineups:[];
  if(!lineups.length) return '<div class="jc-empty-market">阵容尚未发布；官方数据返回后会自动显示首发、替补和阵型。</div>';
  return '<div class="jc-lineups-grid">'+lineups.map(team=>{
    const starters=Array.isArray(team?.startXI)?team.startXI:[];
    const subs=Array.isArray(team?.substitutes)?team.substitutes:[];
    return '<section class="jc-lineup-card"><h3>'+qcEscape(team?.team?.name || '球队')+' <small>'+qcEscape(team?.formation || '')+'</small></h3>'+
      '<b>首发</b><div class="jc-player-list">'+starters.map(x=>'<span>'+qcEscape(x?.player?.number || '')+' '+qcEscape(x?.player?.name || '—')+'</span>').join('')+'</div>'+
      '<b>替补</b><div class="jc-player-list">'+subs.slice(0,12).map(x=>'<span>'+qcEscape(x?.player?.number || '')+' '+qcEscape(x?.player?.name || '—')+'</span>').join('')+'</div>'+
    '</section>';
  }).join('')+'</div>';
}

function jcRenderFactsStats(data){
  const stats=Array.isArray(data?.statistics)?data.statistics:[];
  if(!stats.length) return '<div class="jc-empty-market">技术统计尚未返回；比赛进行后会自动更新控球率、射门、角球等数据。</div>';

  const teams=stats.slice(0,2);
  const byType={};
  teams.forEach((team,idx)=>{
    (team?.statistics||[]).forEach(s=>{
      if(!byType[s.type]) byType[s.type]=['—','—'];
      byType[s.type][idx]=s.value ?? '—';
    });
  });

  const preferred=['Ball Possession','expected_goals','Total Shots','Shots on Goal','Shots insidebox','Corner Kicks','Fouls','Yellow Cards'];
  const keys=[...preferred.filter(k=>byType[k]),...Object.keys(byType).filter(k=>!preferred.includes(k)).slice(0,6)];
  return '<div class="jc-stats-table">'+
    '<div class="jc-stats-head"><b>'+qcEscape(teams[0]?.team?.name || '主队')+'</b><span>技术统计</span><b>'+qcEscape(teams[1]?.team?.name || '客队')+'</b></div>'+
    keys.map(k=>'<div class="jc-stats-row"><strong>'+qcEscape(byType[k]?.[0] ?? '—')+'</strong><span>'+qcEscape(jcStatZh(k))+'</span><strong>'+qcEscape(byType[k]?.[1] ?? '—')+'</strong></div>').join('')+
  '</div>';
}

function jcSportteryDetailsMap(rows){
  const map={};
  (rows||[]).forEach(x=>{ if(x?.detail_type) map[x.detail_type]=x.payload||{}; });
  return map;
}

function jcSportteryValue(details,type){
  const p=details?.[type];
  return p?.value ?? p ?? null;
}

// Post-match layout demo: never show unverified screenshot figures on a normal
// detail URL. The design preview is restricted to the one referenced fixture.
const JC_POSTMATCH_PREVIEW_ID='ab895cc3-1159-4c5b-93f1-42527261c684';
function jcPostmatchPreviewEnabled(m){
  return String(m?.id||'')===JC_POSTMATCH_PREVIEW_ID &&
    new URLSearchParams(location.search).get('stats_preview')==='1' &&
    jcScoreInfo(m).finished;
}

function jcRenderPostmatchPreview(m){
  if(!jcPostmatchPreviewEnabled(m)) return '';
  const values=[
    {label:'控球率',home:29,away:71,hText:'29%',aText:'71%'},
    {label:'预期进球 xG',home:0.43,away:2.83,hText:'0.43',aText:'2.83'},
    {label:'射门次数',home:5,away:22,hText:'5',aText:'22'},
    {label:'对方禁区触球',home:9,away:35,hText:'9',aText:'35'}
  ];
  const rows=values.map(x=>{
    const total=x.home+x.away;
    const homePct=total>0 ? Math.min(100,Math.max(0,100*x.home/total)) : 50;
    return '<div class="jc-pms-metric">'+
      '<div class="jc-pms-values"><strong>'+qcEscape(x.hText)+'</strong><span>'+qcEscape(x.label)+'</span><strong>'+qcEscape(x.aText)+'</strong></div>'+
      '<div class="jc-pms-track" role="img" aria-label="'+qcEscape(x.label+'：加拉塔萨雷'+x.hText+'，巴塞罗那'+x.aText)+'">'+
        '<i class="jc-pms-home" style="width:'+homePct.toFixed(2)+'%"></i><i class="jc-pms-away"></i>'+
      '</div>'+
    '</div>';
  }).join('');
  return '<section class="jc-postmatch-preview" aria-label="赛后技术统计版式测试">'+
    '<div class="jc-pms-title"><h2>赛后技术统计</h2><span>版式测试</span></div>'+
    '<p class="jc-pms-warning">以下技术数据取自用户提供的截图，仅供版式演示，尚未接入或独立核验正式统计来源。</p>'+
    '<div class="jc-pms-legend"><span><i class="jc-pms-swatch-home"></i>加拉塔萨雷</span><span><i class="jc-pms-swatch-away"></i>巴塞罗那</span></div>'+
    '<div class="jc-pms-list">'+rows+'</div>'+
    '<div class="jc-pms-analysis"><strong>赛后数据观察</strong><p>样例数据显示，巴塞罗那在控球率、预期进球与射门次数方面占优。巴塞罗那实际打入4球，高于2.83的xG；加拉塔萨雷打入1球，高于0.43的xG。此内容仅为展示示例，不能视为已归档的赛后统计。</p></div>'+
  '</section>';
}

function jcRenderFeatureBlock(m,details,apiData){
  const feature=jcSportteryValue(details,'feature') || {};
  const live=jcSportteryValue(details,'live') || {};
  const score=jcScoreInfo(m);
  const last=feature.last || {};
  const goal=feature.goalAvg || {};
  const loss=feature.lossGoalAvg || {};
  const recent=feature.eachSameHomeAway || feature.eachHomeAway || {};

  const stat=(label,home,away)=>'<div class="jc-stat-pair"><span>'+qcEscape(label)+'</span><strong>'+qcEscape(home ?? '—')+'</strong><strong>'+qcEscape(away ?? '—')+'</strong></div>';

  return '<div class="jc-facts-panel">'+
    '<div class="jc-facts-score"><div><b>'+qcEscape(m.home_team_name||'主队')+'</b></div>'+
      '<div class="jc-facts-score-center"><strong>'+(score.ft?qcEscape(score.ft):'VS')+'</strong><span>'+qcEscape(jcMatchStatusLabel(m,qcBeijingToday()))+'</span></div>'+
      '<div class="right"><b>'+qcEscape(m.away_team_name||'客队')+'</b></div></div>'+
    '<div class="jc-facts-kpis">'+
      '<div><span>竞彩编号</span><b>'+qcEscape(m.match_num||'—')+'</b></div>'+
      '<div><span>比赛时间</span><b>'+qcEscape(jcDateTime(m)||'—')+'</b></div>'+
      '<div><span>半场比分</span><b>'+qcEscape(score.ht||live.sectionsNo1||'—')+'</b></div>'+
      '<div><span>全场比分</span><b>'+qcEscape(score.ft||live.sectionsNo999||'—')+'</b></div>'+
    '</div>'+
    jcRenderPostmatchPreview(m)+
    '<div class="jc-section-title-row"><h2>赛事前瞻</h2><span>竞彩网</span></div>'+
    '<div class="jc-stat-pairs">'+
      stat('近况得分率',last.homeScoreRatio?last.homeScoreRatio+'%':'—',last.awayScoreRatio?last.awayScoreRatio+'%':'—')+
      stat('场均进球',goal.homeGoalAvgCnt,goal.awayGoalAvgCnt)+
      stat('场均失球',loss.homeLossGoalAvgCnt,loss.awayLossGoalAvgCnt)+
      stat('近期胜场',recent.homeWinGoalMatchCnt,recent.awayWinGoalMatchCnt)+
      stat('近期平场',recent.homeDrawMatchCnt,recent.awayDrawMatchCnt)+
      stat('近期负场',recent.homeLossGoalMatchCnt,recent.awayLossGoalMatchCnt)+
    '</div>'+
    (apiData?jcRenderFactsData(apiData):'')+
  '</div>';
}

function jcRenderSportteryLineups(m,details){
  const players=jcSportteryValue(details,'players') || {};
  const injuries=jcSportteryValue(details,'injuries') || {};

  function playerRow(p){
    const name=p?.personName||p?.playerName||'—';
    const pos=p?.playerPositionDesc||p?.playerPositionCode||'—';
    const apps=p?.appearanceCnt ?? '—';
    const starts=p?.startedMatchCnt ?? '—';
    const goals=p?.goalCnt ?? '—';
    const assists=p?.assistCnt ?? '—';
    return '<div class="jc-player-detail-row">'+
      '<div class="jc-player-main"><strong>'+qcEscape(name)+'</strong><span>'+qcEscape(pos)+'</span></div>'+
      '<div class="jc-player-meta"><span>出场 '+qcEscape(apps)+'</span><span>首发 '+qcEscape(starts)+'</span><span>'+qcEscape(goals)+'球</span><span>'+qcEscape(assists)+'助</span></div>'+
    '</div>';
  }

  function teamBlock(side,label,name){
    const plist=Array.isArray(players?.[side]?.playerList)?players[side].playerList:[];
    const ilist=Array.isArray(injuries?.[side]?.injuriesAndSuspensionsList)?injuries[side].injuriesAndSuspensionsList:[];
    return '<section class="jc-lineup-card jc-player-team-card">'+
      '<h3>'+qcEscape(name||label)+'</h3>'+
      '<div class="jc-player-section-label">重点球员</div>'+
      (plist.length
        ? '<div class="jc-player-detail-list">'+plist.slice(0,12).map(playerRow).join('')+'</div>'
        : '<div class="jc-empty-inline">暂无可用球员数据</div>')+
      '<div class="jc-player-section-label jc-injury-label">伤停 / 停赛</div>'+
      (ilist.length
        ? '<div class="jc-injury-list">'+ilist.map(p=>'<div><strong>'+qcEscape(p.personName||'—')+'</strong><span>'+qcEscape(p.playerPositionDesc||p.playerPositionCode||'')+'</span><em>'+(p.suspensionFlag?'停赛':'伤缺')+'</em></div>').join('')+'</div>'
        : '<div class="jc-empty-inline">暂无伤停记录</div>')+
    '</section>';
  }

  return '<div class="jc-section-title-row"><h2>球员伤停</h2><span>竞彩网</span></div>'+
    '<div class="jc-lineups-grid">'+teamBlock('home','主队',m.home_team_name)+teamBlock('away','客队',m.away_team_name)+'</div>';
}

function jcRenderStandings(m,details){
  const s=jcSportteryValue(details,'standings') || {};
  const home=s?.homeTables?.total || s?.homeTables?.home || null;
  const away=s?.awayTables?.total || s?.awayTables?.away || null;
  if(!home && !away){
    return '<div class="jc-empty-market">该赛事暂无积分排名数据。</div>';
  }
  const row=(label,a,b)=>'<div class="jc-stats-row"><strong>'+qcEscape(a ?? '—')+'</strong><span>'+qcEscape(label)+'</span><strong>'+qcEscape(b ?? '—')+'</strong></div>';
  const phase=home?.phaseName||away?.phaseName||s?.leagueShortName||'';
  return '<div class="jc-section-title-row"><h2>排名</h2><span>'+qcEscape(phase||'竞彩网')+'</span></div>'+
    '<div class="jc-stats-table">'+
      '<div class="jc-stats-head"><b>'+qcEscape(m.home_team_name||'主队')+'</b><span>联赛排名</span><b>'+qcEscape(m.away_team_name||'客队')+'</b></div>'+
      row('排名',home?.ranking,away?.ranking)+
      row('积分',home?.points,away?.points)+
      row('场次',home?.totalLegCnt,away?.totalLegCnt)+
      row('胜',home?.winGoalMatchCnt,away?.winGoalMatchCnt)+
      row('平',home?.drawMatchCnt,away?.drawMatchCnt)+
      row('负',home?.lossGoalMatchCnt,away?.lossGoalMatchCnt)+
      row('进球',home?.goalCnt,away?.goalCnt)+
      row('失球',home?.lossGoalCnt,away?.lossGoalCnt)+
      row('净胜球',home?.netGoal,away?.netGoal)+
    '</div>';
}

function jcRenderH2H(m,details){
  const h=jcSportteryValue(details,'h2h') || {};
  const list=Array.isArray(h.matchList)?h.matchList:[];
  if(!list.length) return '<div class="jc-empty-market">暂无历史交锋数据。</div>';
  const summary=h.statistics||{};
  const summaryHtml=summary?.totalLegCnt
    ? '<div class="jc-h2h-summary">'+
        '<strong>'+qcEscape(summary.teamShortName||m.home_team_name||'主队')+'近'+qcEscape(summary.totalLegCnt)+'次交锋</strong>'+
        '<span>胜 '+qcEscape(summary.winGoalMatchCnt ?? '—')+'</span>'+
        '<span>平 '+qcEscape(summary.drawMatchCnt ?? '—')+'</span>'+
        '<span>负 '+qcEscape(summary.lossGoalMatchCnt ?? '—')+'</span>'+
      '</div>'
    : '';
  return '<div class="jc-section-title-row"><h2>历史交锋</h2><span>竞彩网</span></div>'+
    summaryHtml+
    '<div class="jc-h2h-list">'+list.slice(0,10).map(x=>
      '<div class="jc-h2h-row">'+
        '<time>'+qcEscape(x.matchDate||'—')+'</time>'+
        '<span>'+qcEscape(x.homeTeamShortName||'主队')+'</span>'+
        '<strong>'+qcEscape(String(x.fullCourtGoal||'—').replace(':','-'))+'</strong>'+
        '<span>'+qcEscape(x.awayTeamShortName||'客队')+'</span>'+
        '<small>半 '+qcEscape(String(x.halfTimeGoal||'—').replace(':','-'))+'</small>'+
      '</div>'
    ).join('')+'</div>';
}

function jcRenderTechnicalStats(m){
  const demo=jcRenderPostmatchPreview(m);
  if(demo) return demo;
  return '<div class="jc-empty-market">技术统计数据暂未接入。后续找到稳定数据源后，会在这里补充控球率、射门、射正、传球等比赛统计。</div>';
}

function jcRenderFactsShell(){
  return '<div class="jc-facts-subtabs">'+
    '<button type="button" class="active" data-facts-tab="data">数据</button>'+
    '<button type="button" data-facts-tab="lineups">球员伤停</button>'+
    '<button type="button" data-facts-tab="standings">排名</button>'+
    '<button type="button" data-facts-tab="stats">技术统计</button>'+
    '<button type="button" data-facts-tab="h2h">历史交锋</button>'+
  '</div>'+
  '<div id="jcFactsContent"><div class="profile-card">正在加载中…</div></div>';
}

function jcRenderAiLockedPanel(m,pools,access){
  const poolCount=pools && typeof pools==='object'
    ? ['had','hhad','crs','ttg','hafu'].filter(k=>pools?.[k]).length
    : null;
  const poolCountText=poolCount===null?'—':poolCount+'/5';
  const loggedIn=Boolean(access?.loggedIn);
  const actionHref=loggedIn
    ? 'profile.html'
    : 'login.html?v=20261029authhandoff5&next='+encodeURIComponent(location.pathname+location.search);
  const actionText=loggedIn?'🔒 订阅查看完整报告':'🔒 登录查看完整报告';
  const lockTitle=loggedIn?'订阅后查看完整赛前分析报告':'登录后查看完整赛前分析报告';
  const lockDesc=loggedIn
    ? '本场报告涵盖双方实力、方向依据、比赛进程及比分分析，开通或续费 Pro 后可查看完整内容。'
    : '本场报告涵盖双方实力、方向依据、比赛进程及比分分析，登录后可查看完整内容。';

  return '<div class="jc-ai-placeholder jc-ai-page jc-ai-locked">'+
    '<h2>'+qcEscape(m.home_team_name || '主队')+' vs '+qcEscape(m.away_team_name || '客队')+'｜赛前分析报告</h2>'+
    '<div class="jc-ai-lock-note">'+
      '<b>🔒 '+qcEscape(lockTitle)+'</b>'+
      '<span>'+qcEscape(lockDesc)+'</span>'+
    '</div>'+
    '<div class="jc-ai-context jc-ai-context-public">'+
      '<div><span>竞彩玩法</span><strong>'+poolCountText+'</strong></div>'+
      '<div><span>比赛状态</span><strong>'+qcEscape(jcMatchStatusLabel(m,qcBeijingToday()))+'</strong></div>'+
      '<div><span>比赛时间</span><strong>'+qcEscape(jcDateTime(m) || '—')+'</strong></div>'+
    '</div>'+
    '<div class="jc-ai-locked-preview" aria-hidden="true">'+
      '<div></div><div></div><div></div>'+
    '</div>'+
    '<div class="jc-ai-login-cta"><a class="qc-premium-primary" href="'+actionHref+'">'+actionText+'</a></div>'+
  '</div>';
}

function jcRenderAiPanel(m,pools,model,analysis){
  const poolCount=pools && typeof pools==='object'
    ? ['had','hhad','crs','ttg','hafu'].filter(k=>pools?.[k]).length
    : null;
  const poolCountText=poolCount===null?'—':poolCount+'/5';
  // Public-facing reports expose only content readiness. Internal generation,
  // lock and retry statuses must never appear in the Pro report card.
  const reportPublished=analysis?.status==='ready';

  // Four-part AI report: verified strength and form, direction, handicap/HTFT, goals/scores.
  // The stored model output remains the source of truth; legacy analysis fields are
  // folded into the new reading structure without changing the locked conclusions.
  const directionText=model?jcDisplayModelDirection(model,m):'待生成';
  const singlePickText=model?jcDisplaySinglePick(model,m):'待生成';
  const singleText=model
    ? singlePickText+jcDisplaySingleSuffix(model,m)
    : '待生成';
  const handicapText=model?jcDisplayOfficialHandicap(model):'待生成';
  const htftText=model?([model.htft_top1,model.htft_top2].filter(Boolean).join('｜')||'待生成'):'待生成';
  const goalsText=model?jcPublicTotalGoalsText(model.goal_range):'待生成';
  const topText=model?jcModelTopText(model):'待生成';

  // Fixed data overview: this block is intentionally preserved exactly above the article report.
  const modelBlock=
    '<div class="jc-ai-model-summary">'+
      '<div><span>核心方向</span><b>'+qcEscape(directionText)+'</b></div>'+
      '<div><span>单选倾向</span><b>'+qcEscape(singleText)+'</b></div>'+
      '<div><span>官方让球</span><b>'+qcEscape(handicapText)+'</b></div>'+
      '<div><span>半全场</span><b>'+qcEscape(htftText)+'</b></div>'+
      '<div><span>总进球</span><b>'+qcEscape(goalsText)+'</b></div>'+
      '<div><span>比分参考</span><b>'+qcEscape(topText)+'</b></div>'+
    '</div>';

  const contextBlock=
    '<div class="jc-ai-context">'+
      '<div><span>竞彩玩法</span><strong>'+poolCountText+'</strong></div>'+
      '<div><span>比赛状态</span><strong>'+qcEscape(jcMatchStatusLabel(m,qcBeijingToday()))+'</strong></div>'+
      '<div><span>比赛时间</span><strong>'+qcEscape(jcDateTime(m) || '—')+'</strong></div>'+
    '</div>';

  const aiParagraphs=(values)=>{
    const list=(values||[])
      .map(v=>jcNormalizePublicAiText(v))
      .map(v=>String(v||'').trim())
      .filter(Boolean);
    return list.map(v=>'<p>'+qcEscape(v)+'</p>').join('');
  };

  let analysisHtml='';
  if(reportPublished){
    const fallbackLogic=model
      ? '核心方向、单选倾向、让球保护、半全场、总进球与比分参考需要放在同一条比赛路径中理解；当前尚无更详细的逻辑说明。'
      : '本场模型结果尚未写入，六项数据逻辑将在锁板后展示。';

    // All published reports use four editorial sections; archived five-section records
    // retain their original evidence but no longer display the redundant risk section.
    const isPriorityReport=/^AI-REPORT-(FOUR|FIVE)-/.test(String(analysis.analysis_version||''));
    // This confirmed thirteen-match editorial edition follows the approved
    // four-part reading template; other archived report layouts remain intact.
    const isApprovedFourReport=String(analysis.analysis_version||'')==='AI-REPORT-FOUR-20261015';
    const sections=isApprovedFourReport ? [
      {
        title:'一、近期基本面',
        body:aiParagraphs([analysis.strength_baseline])
      },
      {
        title:'二、这场主要看点',
        body:aiParagraphs([analysis.summary])
      },
      {
        title:'三、方向判断',
        body:aiParagraphs([analysis.comprehensive_observation])
      },
      {
        title:'四、比赛可能怎么走',
        body:aiParagraphs([analysis.match_path])
      }
    ] : isPriorityReport ? [
      {
        title:'一、比赛背景与双方实力分析',
        body:aiParagraphs([analysis.strength_baseline])
      },
      {
        title:'二、核心方向与单选倾向',
        body:aiParagraphs([
          analysis.summary,
          analysis.comprehensive_observation||analysis.summary
        ])
      },
      {
        title:'三、让球保护与半全场分析',
        body:aiParagraphs([
          analysis.market_movement,
          analysis.logic_relation||fallbackLogic
        ])
      },
      {
        title:'四、总进球与比分参考分析',
        body:aiParagraphs([
          analysis.match_path,
          analysis.recent_form
        ])
      }
    ] : [
      {
        title:'一、比赛背景与双方实力分析',
        body:aiParagraphs([
          analysis.strength_baseline,
          analysis.attack_defense,
          analysis.home_away,
          analysis.squad_integrity,
          analysis.h2h_analysis
        ])
      },
      {
        title:'二、核心方向与单选倾向',
        body:aiParagraphs([
          analysis.summary,
          analysis.comprehensive_observation
        ])
      },
      {
        title:'三、让球保护与半全场分析',
        body:aiParagraphs([
          analysis.market_movement,
          analysis.logic_relation||fallbackLogic
        ])
      },
      {
        title:'四、总进球与比分参考分析',
        body:aiParagraphs([analysis.match_path,analysis.recent_form])
      }
    ];

    analysisHtml='<article class="jc-ai-report jc-ai-report-article">'+sections.map(section=>
      '<section class="jc-ai-report-section">'+
        '<h3>'+qcEscape(section.title)+'</h3>'+
        (section.body||'<p>暂无更多可核验信息。</p>')+
      '</section>'
    ).join('')+'</article>';
  }else{
    analysisHtml='<div class="jc-ai-wait" role="status">待更新</div>';
  }

  return '<div class="jc-ai-page-stack">'+
    '<section class="jc-ai-placeholder jc-ai-page jc-ai-play-panel">'+
      modelBlock+
      contextBlock+
    '</section>'+
    '<section class="jc-ai-placeholder jc-ai-page jc-ai-article-page'+(reportPublished?'':' jc-ai-article-pending')+'">'+
      '<div class="jc-ai-article-head">'+
        '<h2>'+qcEscape(m.home_team_name || '主队')+' vs '+qcEscape(m.away_team_name || '客队')+'｜'+(reportPublished && String(analysis.analysis_version||'').endsWith('-POSTKICK-NOTE')?'赛前判断补充说明（开赛后整理）':'赛前分析报告')+'</h2>'+
      '</div>'+
      analysisHtml+
    '</section>'+
  '</div>';
}
function jcRenderFactsFallback(m,message){
  const score=jcScoreInfo(m);
  return '<div class="jc-facts-panel">'+
    '<div class="jc-facts-score"><div><b>'+qcEscape(m.home_team_name || '主队')+'</b></div>'+
      '<div class="jc-facts-score-center"><strong>'+(score.ft?qcEscape(score.ft):'VS')+'</strong><span>'+qcEscape(jcMatchStatusLabel(m,qcBeijingToday()))+'</span></div>'+
      '<div class="right"><b>'+qcEscape(m.away_team_name || '客队')+'</b></div></div>'+
    '<div class="jc-facts-kpis">'+
      '<div><span>竞彩编号</span><b>'+qcEscape(m.match_num || '—')+'</b></div>'+
      '<div><span>联赛</span><b>'+qcEscape(m.league_name || m.league_short_name || '—')+'</b></div>'+
      '<div><span>比赛时间</span><b>'+qcEscape(jcDateTime(m) || '—')+'</b></div>'+
      '<div><span>半场比分</span><b>'+qcEscape(score.ht || '—')+'</b></div>'+
    '</div>'+
    '<div class="jc-empty-market">'+qcEscape(message || '赛况数据源正在匹配，基础赛事信息已正常显示。')+'</div>'+
  '</div>';
}

function jcSyncDetailNavToCurrent(root){
  if(!root) return;
  const sync=()=>{
    const list=$('.jc-detail-match-list',root);
    const active=$('.jc-detail-match-item.active',root);
    if(!list || !active) return;

    // Mobile/tablet detail navigation should always open with the current match
    // aligned at the left edge, so the next match remains immediately tappable.
    if(window.matchMedia && window.matchMedia('(max-width: 900px)').matches){
      const target=Math.max(0,active.offsetLeft-list.offsetLeft-2);
      list.scrollLeft=target;
    }
  };
  requestAnimationFrame(()=>requestAnimationFrame(sync));
}

const jcDetailMatchCache=new Map();
const jcDetailFastDataCache=new Map();
const jcDetailPredictionSnapshotCache=new Map();
const jcDetailFactsCache=new Map();
const jcDetailOddsHistoryCache=new Map();
let jcDetailDayCache=null;
let jcDetailLoadSeq=0;
let jcDetailPopstateBound=false;

function jcDetailCacheFresh(entry,maxAge=60000){
  return Boolean(entry && entry.savedAt && Date.now()-entry.savedAt<maxAge);
}

// Data reads only. Auth entitlement checks are unchanged; a timed-out
// protected read is an error, not an empty/unlocked forecast.
async function qcDetailRead(query,ms=5500){
  const controller=new AbortController();
  try{
    const work=typeof query?.abortSignal==='function'
      ? query.abortSignal(controller.signal) : query;
    const result=await qcAuthDeadline(work,ms);
    if(result.timeout){
      controller.abort();
      return {data:null,error:new Error('detail_read_timeout')};
    }
    return result.value||{data:null,error:new Error('detail_read_unavailable')};
  }catch(error){return {data:null,error};}
}

function jcDetailSnapshotBundle(record){
  if(!record?.payload) return null;
  const payload=record.payload||{};
  return {
    model:payload.model||null,
    analysis:payload.analysis||null,
    details:Array.isArray(payload.details)?payload.details:[],
    marketPoolCodes:Array.isArray(payload.market_pool_codes)?payload.market_pool_codes:[],
    generatedAt:record.generated_at||null
  };
}

async function jcFetchDetailPredictionSnapshot(id,access){
  if(!window.qcSupabase || !access?.loggedIn || !access?.isPro) return null;
  const key=String(id);
  if(jcDetailPredictionSnapshotCache.has(key)){
    return jcDetailPredictionSnapshotCache.get(key);
  }

  const prime=window.qcDetailPrime;
  const read=()=>qcDetailRead(window.qcSupabase
    .from('jc_detail_prediction_snapshots')
    .select('jc_match_id,payload,generated_at')
    .eq('jc_match_id',id)
    .maybeSingle());
  let result=prime?.id===key && prime.promise ? await prime.promise : null;
  if(prime?.id===key) window.qcDetailPrime=null;
  if(!result?.data || result.error) result=await read();
  const {data,error}=result;

  if(error){
    console.warn('读取详情锁板快照失败，可重试',error);
    return {readFailed:true};
  }

  const bundle=jcDetailSnapshotBundle(data);
  // Partial model-only snapshots may acquire a report later. Do not freeze
  // those in the browser; only a complete approved report is cached.
  if(bundle?.model && bundle.analysis?.status==='ready')
    jcDetailPredictionSnapshotCache.set(key,bundle);
  return bundle;
}

function jcPoolsFromCodes(codes){
  const pools={};
  (Array.isArray(codes)?codes:[]).forEach(code=>{
    if(code) pools[String(code).toLowerCase()]={snapshot:true};
  });
  return pools;
}

async function jcFetchDetailLatestSnapshots(id){
  if(!window.qcSupabase) return [];
  const {data,error}=await qcDetailRead(window.qcSupabase
    .from('jc_prekick_latest_market_snapshots')
    .select('jc_match_id,pool_code,goal_line,outcomes,captured_at,official_update_time')
    .eq('jc_match_id',id));
  if(error){
    console.warn('读取详情最新赔率摘要失败',error);
    return [];
  }
  return data||[];
}

// The detail page's 赔率变化 table needs the complete sequence, not the
// per-pool latest-only view used by compact cards and public hit grading.
// Limit to genuine PRE-KICKOFF captures; never admit in-play prices into
// historical comparison or final-hit settlement.
async function jcFetchDetailOddsHistory(id,kickoffAt){
  if(!window.qcSupabase) return [];
  const kickoffMs=new Date(kickoffAt||'').getTime();
  if(!Number.isFinite(kickoffMs)) return jcFetchDetailLatestSnapshots(id);
  const {data,error}=await qcDetailRead(window.qcSupabase
    .from('jc_market_snapshots')
    .select('jc_match_id,pool_code,goal_line,outcomes,captured_at,official_update_time')
    .eq('jc_match_id',id)
    .lte('captured_at',new Date(kickoffMs).toISOString())
    .order('captured_at',{ascending:false})
    .limit(500));
  if(error){
    console.warn('读取赛前赔率变化历史失败，保留最新赔率摘要',error);
    return jcFetchDetailLatestSnapshots(id);
  }
  return data||[];
}

function jcPrefetchDetailPredictionSnapshots(rows,currentId,access){
  if(!window.qcSupabase || !access?.isPro || !Array.isArray(rows) || rows.length<2) return;
  const idx=rows.findIndex(x=>String(x.id)===String(currentId));
  if(idx<0) return;
  const ids=[rows[idx-1]?.id,rows[idx+1]?.id]
    .filter(Boolean)
    .filter(id=>!jcDetailPredictionSnapshotCache.has(String(id)));
  if(!ids.length) return;

  window.qcSupabase
    .from('jc_detail_prediction_snapshots')
    .select('jc_match_id,payload,generated_at')
    .in('jc_match_id',ids)
    .then(({data,error})=>{
      if(error) return;
      (data||[]).forEach(record=>{
        const bundle=jcDetailSnapshotBundle(record);
        if(bundle) jcDetailPredictionSnapshotCache.set(String(record.jc_match_id),bundle);
      });
    })
    .catch(()=>{});
}

async function jcFetchDetailFastData(id,access,force=false){
  const key=String(id);
  const cached=jcDetailFastDataCache.get(key);
  if(!force && jcDetailCacheFresh(cached)) return cached.data;
  if(!force && cached?.promise) return cached.promise;

  const canViewPremium=Boolean(access?.loggedIn && access?.isPro);
  const latestPromise=window.qcSupabase
    .from('jc_prekick_latest_market_snapshots')
    .select('jc_match_id,pool_code,goal_line,outcomes,captured_at,official_update_time')
    .eq('jc_match_id',id);

  const modelPromise=canViewPremium
    ? window.qcSupabase.from('jc_model_outputs')
      .select('id,jc_match_id,model_version,stage,direction,single_pick,handicap_direction,htft_top1,htft_top2,goal_range,top_scores,raw_input,is_current,is_locked,locked_at')
      .eq('jc_match_id',id)
      .eq('is_locked',true)
      .eq('is_current',true)
      .order('locked_at',{ascending:false})
      .limit(1)
    : Promise.resolve({data:[],error:null});

  const aiPromise=canViewPremium
    ? window.qcSupabase.from('jc_match_ai_analysis')
      .select('jc_match_id,status,analysis_version,summary,strength_baseline,recent_form,attack_defense,home_away,squad_integrity,h2h_analysis,market_movement,logic_relation,match_path,comprehensive_observation,risk_factors,generator,generated_at')
      .eq('jc_match_id',id)
      .order('generated_at',{ascending:false})
      .limit(1)
    : Promise.resolve({data:[],error:null});

  const promise=Promise.all([qcDetailRead(latestPromise),qcDetailRead(modelPromise),qcDetailRead(aiPromise)]).then(([latestResult,modelResult,aiResult])=>{
    if(latestResult.error) console.warn('读取详情最新赔率摘要失败',latestResult.error);
    if(modelResult.error) console.warn('读取详情模型失败',modelResult.error);
    if(aiResult.error) console.warn('读取详情AI分析失败',aiResult.error);
    const data={
      latestSnapshots:latestResult.data||[],
      model:(modelResult.data||[])[0]||null,
      analysis:(aiResult.data||[])[0]||null,
      readFailed:Boolean(modelResult.error || aiResult.error || latestResult.error)
    };
    if(data.readFailed) jcDetailFastDataCache.delete(key);
    else jcDetailFastDataCache.set(key,{data,savedAt:Date.now()});
    return data;
  }).catch(error=>{
    jcDetailFastDataCache.delete(key);
    console.warn('读取详情快速数据失败',error);
    return {latestSnapshots:[],model:null,analysis:null,readFailed:true};
  });

  jcDetailFastDataCache.set(key,{promise,savedAt:Date.now()});
  return promise;
}

function jcPrefetchDetailFastNeighbors(rows,currentId,access){
  if(!window.qcSupabase || !access?.isPro || !Array.isArray(rows) || rows.length<2) return;
  const idx=rows.findIndex(x=>String(x.id)===String(currentId));
  if(idx<0) return;
  const targets=[rows[idx-1],rows[idx+1]].filter(Boolean)
    .filter(x=>!jcDetailCacheFresh(jcDetailFastDataCache.get(String(x.id))));
  if(!targets.length) return;
  const ids=targets.map(x=>x.id);

  const latestPromise=window.qcSupabase
    .from('jc_prekick_latest_market_snapshots')
    .select('jc_match_id,pool_code,goal_line,outcomes,captured_at,official_update_time')
    .in('jc_match_id',ids);
  const modelPromise=window.qcSupabase.from('jc_model_outputs')
    .select('id,jc_match_id,model_version,stage,direction,single_pick,handicap_direction,htft_top1,htft_top2,goal_range,top_scores,raw_input,is_current,is_locked,locked_at')
    .in('jc_match_id',ids)
    .eq('is_locked',true)
    .eq('is_current',true);
  const aiPromise=window.qcSupabase.from('jc_match_ai_analysis')
    .select('jc_match_id,status,analysis_version,summary,strength_baseline,recent_form,attack_defense,home_away,squad_integrity,h2h_analysis,market_movement,logic_relation,match_path,comprehensive_observation,risk_factors,generator,generated_at')
    .in('jc_match_id',ids)
    .order('generated_at',{ascending:false});

  Promise.all([latestPromise,modelPromise,aiPromise]).then(([latestResult,modelResult,aiResult])=>{
    if(latestResult.error || modelResult.error || aiResult.error) return;
    for(const target of targets){
      const key=String(target.id);
      const snaps=(latestResult.data||[]).filter(x=>String(x.jc_match_id)===key);
      const models=(modelResult.data||[]).filter(x=>String(x.jc_match_id)===key)
        .sort((a,b)=>new Date(b.locked_at||0)-new Date(a.locked_at||0));
      const analyses=(aiResult.data||[]).filter(x=>String(x.jc_match_id)===key)
        .sort((a,b)=>new Date(b.generated_at||0)-new Date(a.generated_at||0));
      jcDetailFastDataCache.set(key,{
        data:{latestSnapshots:snaps,model:models[0]||null,analysis:analyses[0]||null},
        savedAt:Date.now()
      });
    }
  }).catch(()=>{});
}

function jcShowDetailSwitchLoader(root){
  const main=$('.jc-detail-main',root);
  if(!main) return;
  main.classList.add('jc-detail-switching');
  if($('.jc-detail-switch-loader',main)) return;
  const loader=document.createElement('div');
  loader.className='jc-detail-switch-loader';
  loader.setAttribute('role','status');
  loader.setAttribute('aria-live','polite');
  loader.innerHTML='<span class="jc-match-spinner" aria-hidden="true"></span><span>正在加载中…</span>';
  main.appendChild(loader);
}

function jcBindDetailMatchSwitches(root){
  if(!root) return;
  $$('.jc-detail-match-item',root).forEach(link=>{
    link.onclick=e=>{
      if(e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const url=new URL(link.href,location.href);
      const targetId=url.searchParams.get('id');
      if(!targetId) return;
      e.preventDefault();
      const currentId=new URLSearchParams(location.search).get('id');
      if(String(targetId)===String(currentId)) return;

      history.pushState({jcMatch:true},'',url.pathname+url.search);
      $$('.jc-detail-match-item',root).forEach(x=>x.classList.toggle('active',x===link));
      jcShowDetailSwitchLoader(root);
      setupJcMatchDetail({id:targetId,switching:true});
    };
  });
}

// Neighbor metadata is optional. Wait until the selected detail panel has
// finished loading; speculative requests must never compete with the user's
// requested match, especially over slow mobile Safari connections.
const jcDetailNeighborPrefetchPending=new Set();
function jcPrefetchDetailNeighbors(rows,currentId){
  if(!window.qcSupabase || !Array.isArray(rows) || rows.length<2) return;
  const idx=rows.findIndex(x=>String(x.id)===String(currentId));
  if(idx<0) return;
  const ids=[rows[idx-1]?.id,rows[idx+1]?.id]
    .filter(Boolean)
    .filter(id=>!jcDetailMatchCache.has(String(id)));
  if(!ids.length) return;
  const key=String(currentId)+'|'+ids.map(String).join(',');
  if(jcDetailNeighborPrefetchPending.has(key)) return;
  jcDetailNeighborPrefetchPending.add(key);
  let attempts=0;
  function fetchWhenPanelReady(){
    // Abandon outdated navigation and background tabs.
    const selected=new URLSearchParams(location.search).get('id');
    if(String(selected)!==String(currentId) ||
       !document.getElementById('jcMatchDetailRoot') || document.hidden){
      jcDetailNeighborPrefetchPending.delete(key);
      return;
    }
    if(document.querySelector('#jcMainPanel .jc-match-spinner')){
      if(++attempts<8){ setTimeout(fetchWhenPanelReady,800); return; }
      jcDetailNeighborPrefetchPending.delete(key);
      return;
    }
    jcDetailNeighborPrefetchPending.delete(key);
    const missing=ids.filter(id=>!jcDetailMatchCache.has(String(id)));
    if(!missing.length) return;
    window.qcSupabase
      .from('jc_matches')
      .select('id,match_num,business_date,league_name,league_short_name,home_team_name,away_team_name,match_date,match_time,kickoff_at,match_status,raw')
      .in('id',missing)
      .then(({data,error})=>{
        if(error) return;
        (data||[]).forEach(row=>jcDetailMatchCache.set(String(row.id),row));
      }).catch(error=>console.warn('相邻赛事空闲预读取失败',error));
  }
  setTimeout(fetchWhenPanelReady,900);
}

function jcBindDetailPopstate(){
  if(jcDetailPopstateBound) return;
  jcDetailPopstateBound=true;
  window.addEventListener('popstate',()=>{
    const root=$('#jcMatchDetailRoot');
    if(!root) return;
    const id=new URLSearchParams(location.search).get('id');
    if(!id) return;
    jcShowDetailSwitchLoader(root);
    setupJcMatchDetail({id,switching:true});
  });
}

async function setupJcMatchDetail(options={}){
  const root=$('#jcMatchDetailRoot');
  if(!root || !window.qcSupabase) return;

  const loadSeq=++jcDetailLoadSeq;
  const id=options.id || new URLSearchParams(location.search).get('id');
  if(!id){
    root.innerHTML='<div class="profile-card">缺少比赛参数。</div>';
    return;
  }

  jcBindDetailPopstate();
  let usedRecentFootballHandoff=false;

  // Reuse public fixture information passed by the football list on a recent
  // same-origin click. It never carries protected prediction or AI content.
  if(!options.switching){
    try{
      const handoff=JSON.parse(sessionStorage.getItem('qc-football-detail-nav-v1')||'null');
      if(handoff && Date.now()-Number(handoff.savedAt)<45000 &&
         String(handoff.match?.id)===String(id) &&
         handoff.businessDate===handoff.match?.business_date &&
         // Complete handoff from an initialized overview can bypass
         // jc_matches entirely. A pre-init server-HTML row carries the
         // visible public FT only: paint that instantly, but retrieve the
         // authoritative kickoff/match date before using full detail logic.
         /^\d{4}-\d{2}-\d{2}$/.test(String(handoff.match?.match_date||'')) &&
         Boolean(handoff.match?.kickoff_at) &&
         Array.isArray(handoff.day) && handoff.day.length){
        jcDetailMatchCache.set(String(id),handoff.match);
        usedRecentFootballHandoff=true;
        jcDetailDayCache={
          date:handoff.businessDate,
          rows:[...handoff.day].sort((a,b)=>String(a.match_num||'').localeCompare(String(b.match_num||''),'zh-CN',{numeric:true}))
        };
      }
    }catch(_){}
  }

  // Start access resolution immediately; do not put it in front of the match request.
  const accessPromise=qcGetAccessState();
  // Start the RLS-protected snapshot in parallel with membership and fixture.
  const earlyDetailSnapshot=qcGetSharedSession().then(({data,error})=>{
    if(error||!data?.session?.user?.id)return null;
    return jcFetchDetailPredictionSnapshot(id,{loggedIn:true,isPro:true});
  }).catch(()=>null);

  let m=jcDetailMatchCache.get(String(id))||null;
  let error=null;
  if(!m){
    const matchResult=await qcDetailRead(window.qcSupabase
      .from('jc_matches')
      .select('id,match_num,business_date,league_name,league_short_name,home_team_name,away_team_name,match_date,match_time,kickoff_at,match_status,raw')
      .eq('id',id)
      .single());
    if(loadSeq!==jcDetailLoadSeq) return;
    m=matchResult.data||null;
    error=matchResult.error||null;
    if(m) jcDetailMatchCache.set(String(m.id),m);
  }

  if(error || !m){
    root.innerHTML='<div class="profile-card" role="status">这场比赛暂时无法读取。 <button type="button" class="btn btn-outline" data-qc-detail-retry>重试</button></div>';
    root.querySelector('[data-qc-detail-retry]')?.addEventListener('click',()=>setupJcMatchDetail({id,switching:true}));
    return;
  }

  // Same-day navigation and access now run in parallel.
  const dayPromise=jcDetailDayCache?.date===m.business_date
    ? Promise.resolve(jcDetailDayCache.rows)
    : window.qcSupabase
      .from('jc_matches')
      .select('id,match_num,league_short_name,home_team_name,away_team_name,match_date,match_time,match_status')
      .eq('business_date',m.business_date)
      .order('match_date',{ascending:true}).order('match_time',{ascending:true})
      .then(({data,error})=>{
        if(error) throw error;
        const rows=(data||[]).sort((a,b)=>String(a.match_num||'').localeCompare(String(b.match_num||''),'zh-CN',{numeric:true}));
        jcDetailDayCache={date:m.business_date,rows};
        return rows;
      })
      .catch(error=>{
        console.warn('读取同日比赛失败',error);
        return [m];
      });

  // Start the protected snapshot as soon as access is known, but do not make
  // the *public match header* wait for the auth network request.
  const accessAndSnapshotPromise=accessPromise.then(access=>{
    const canViewPremium=qcCanViewPrematchContent(m,access);
    return {
      access,canViewPremium,
      detailSnapshotPromise:canViewPremium
        ? (async()=>{
          const cached=window.qcPrivateSnapshot?.read(access,'detail',String(id));
          if(cached?.model&&cached.analysis?.status==='ready')return cached;
          const early=await earlyDetailSnapshot;
          const bundle=early&&!early.readFailed?early:await jcFetchDetailPredictionSnapshot(id,access);
          if(bundle?.model&&bundle.analysis?.status==='ready')
            window.qcPrivateSnapshot?.write(access,'detail',String(id),bundle);
          return bundle;
        })()
        : Promise.resolve(null)
    };
  });
  // A slow same-day query must never hold the selected match title hostage.
  // The list can be updated independently after the match header paints.
  let sameDay=jcDetailDayCache?.date===m.business_date
    ? jcDetailDayCache.rows : [m];
  const detailNavFor=rows=>'<aside class="jc-detail-sidebar">'+
    '<div class="jc-detail-sidebar-head"><a href="football.html?date='+encodeURIComponent(m.business_date||m.match_date||qcBeijingBusinessToday())+'">‹ 返回赛事</a><b>'+rows.length+' 场</b></div>'+
    '<div class="jc-detail-match-list">'+rows.map(x=>{
      const compactNum=String(x.match_num||'竞彩').replace(/^周[一二三四五六日天]/,'');
      const compactTime=String(x.match_time||'').slice(0,5);
      return '<a class="jc-detail-match-item'+(String(x.id)===String(m.id)?' active':'')+'" href="jc-match.html?id='+encodeURIComponent(x.id)+'">'+
        '<span>'+
          '<b class="jc-detail-num-desktop">'+qcEscape(x.match_num||'竞彩')+'</b>'+
          '<b class="jc-detail-num-mobile">'+qcEscape(compactNum)+'</b>'+
          '<em>'+qcEscape(x.league_short_name||'—')+'</em>'+
          '<time class="jc-detail-match-time-mobile">'+qcEscape(compactTime)+'</time>'+
        '</span>'+
        '<strong>'+qcEscape(x.home_team_name||'—')+' <i>vs</i> '+qcEscape(x.away_team_name||'—')+'</strong>'+
        '<time class="jc-detail-match-time-desktop">'+qcEscape(String(x.match_date||'').slice(5)+' '+compactTime)+'</time>'+
      '</a>';
    }).join('')+'</div></aside>';
  const detailShell=content=>'<div class="jc-detail-layout">'+detailNavFor(sameDay)+'<section class="jc-detail-main">'+content+'</section></div>';

  // Paint the selected match immediately. Only the small main panel waits for fast data.
  const scoreNow=jcScoreInfo(m);
  root.innerHTML=detailShell(
    '<div class="detail-head jc-odds-headcard">'+
      '<div class="match-top"><span>'+qcEscape(m.match_num||'')+' · '+qcEscape(m.league_name||m.league_short_name||'—')+'</span><span>'+qcEscape(jcDateTime(m)||'')+'</span></div>'+
      '<div class="detail-title jc-odds-matchup" style="margin-top:18px">'+
        '<div class="team-badge jc-detail-team jc-detail-team-home">'+jcDetailTeamBadgeHtml(m,'home')+'</div>'+
        '<div class="center-score"><strong class="'+(scoreNow.finished?'jc-detail-score-finished':'')+'">'+qcEscape(scoreNow.current||'VS')+'</strong><small>'+qcEscape(jcMatchStatusLabel(m,qcBeijingToday()))+'</small></div>'+
        '<div class="team-badge right jc-detail-team jc-detail-team-away">'+jcDetailTeamBadgeHtml(m,'away')+'</div>'+
      '</div>'+
      '<div class="jc-main-tabs">'+
        '<button type="button" data-main-tab="facts">赛况数据</button>'+
        '<button type="button" data-main-tab="odds">赔率详情</button>'+
        '<button type="button" class="active" data-main-tab="ai">玩法解析</button>'+
      '</div>'+
    '</div>'+
    '<div id="jcMainPanel"><div class="jc-match-loading-shell compact" role="status" aria-live="polite"><span class="jc-match-spinner" aria-hidden="true"></span><span>正在加载中…</span></div></div>'
  );
  // Tabs are usable as soon as the public match shell paints, independent
  // of the member entitlement/AI snapshot network waterfall. Never render
  // protected content before a fresh successful Pro check.
  let access={loggedIn:false,isPro:false};
  let canViewPremium=false;
  let detailAccessReady=false;
  let detailReadFailed=false;
  let snapshotRowsFast=null;
  let pools=null;
  let model=null;
  let aiAnalysis=null;
  let snapshotDetails=[];
  const panel=$('#jcMainPanel',root);
  let activeDetailTab='ai';
  let detailTabToken=0;
  let oddsHistoryPromise=null;
  async function ensureOddsHistoryRows(){
    const cached=jcDetailOddsHistoryCache.get(String(id));
    if(cached?.data)
      return cached.data.length?cached.data:(Array.isArray(snapshotRowsFast)?snapshotRowsFast:[]);
    if(cached?.promise){
      const rows=await cached.promise;
      return rows.length?rows:(Array.isArray(snapshotRowsFast)?snapshotRowsFast:[]);
    }
    const query=jcFetchDetailOddsHistory(id,m.kickoff_at)
      .then(data=>{
        const rows=Array.isArray(data)?data:[];
        jcDetailOddsHistoryCache.set(String(id),{data:rows});
        // Bound in-memory cache; never persist private or live score data.
        if(jcDetailOddsHistoryCache.size>8)
          jcDetailOddsHistoryCache.delete(jcDetailOddsHistoryCache.keys().next().value);
        return rows;
      }).catch(error=>{
        jcDetailOddsHistoryCache.delete(String(id));
        console.warn('赔率详情读取失败，可点击重新尝试',error);
        return [];
      });
    jcDetailOddsHistoryCache.set(String(id),{promise:query});
    oddsHistoryPromise=query;
    // The AI fallback may already contain the latest five pools, but not
    // their earlier captures. Always load full public pre-kick history when
    // the user explicitly opens 赔率. Keep locked AI / FINAL untouched.
    const history=await oddsHistoryPromise;
    return history.length?history:(Array.isArray(snapshotRowsFast)?snapshotRowsFast:[]);
  }

  // Facts panels always read the current Sporttery detail cache.
  // Locked snapshots remain authoritative only for model/AI conclusions.
  let detailRows=null;
  let sportteryDetails=null;

  async function ensureDetailRows(){
    const key=String(id);
    const cached=jcDetailFactsCache.get(key);
    if(jcDetailCacheFresh(cached,120000)) return cached.data;
    if(cached?.promise) return cached.promise;

    const promise=qcDetailRead(window.qcSupabase.from('jc_match_details')
      .select('detail_type,payload,source_endpoint,fetched_at')
      .eq('jc_match_id',id))
      .then(({data,error})=>{
        if(error) throw error;
        const rows=data||[];
        jcDetailFactsCache.set(key,{data:rows,savedAt:Date.now()});
        return rows;
      })
      .catch(error=>{
        jcDetailFactsCache.delete(key);
        console.warn('读取竞彩详情数据失败',error);
        return null;
      });
    jcDetailFactsCache.set(key,{promise,savedAt:Date.now()});
    return promise;
  }

  async function loadFacts(){
    if(!panel) return;
    const currentTabToken=detailTabToken;
    panel.innerHTML=jcRenderFactsShell();
    let activeFactsTab='data';

    function renderFactsTab(tab){
      activeFactsTab=tab;
      $$('.jc-facts-subtabs button',panel).forEach(b=>
        b.classList.toggle('active',b.dataset.factsTab===tab));
      const content=$('#jcFactsContent',panel);
      if(!content) return;
      // Do not wait for the whole Sporttery detail payload to acknowledge
      // subtab taps. Never present an empty/stale result while it is pending.
      if(!sportteryDetails){
        content.innerHTML='<div class="profile-card" role="status">赛况资料读取中…</div>';
        return;
      }
      if(tab==='lineups') content.innerHTML=jcRenderSportteryLineups(m,sportteryDetails);
      else if(tab==='standings') content.innerHTML=jcRenderStandings(m,sportteryDetails);
      else if(tab==='stats') content.innerHTML=jcRenderTechnicalStats(m);
      else if(tab==='h2h') content.innerHTML=jcRenderH2H(m,sportteryDetails);
      else content.innerHTML=jcRenderFeatureBlock(m,sportteryDetails,null);
    }

    $$('.jc-facts-subtabs button',panel).forEach(btn=>{
      btn.onclick=e=>{
        e.preventDefault();
        renderFactsTab(btn.dataset.factsTab||'data');
      };
    });
    renderFactsTab('data');

    detailRows=detailRows || await ensureDetailRows();
    if(loadSeq!==jcDetailLoadSeq || currentTabToken!==detailTabToken ||
       activeDetailTab!=='facts') return;
    if(!detailRows){
      const content=$('#jcFactsContent',panel);
      if(content){
        content.innerHTML='<div class="profile-card" role="status">赛况资料暂时无法读取。 <button type="button" class="btn btn-outline" data-qc-facts-retry>重试</button></div>';
        content.querySelector('[data-qc-facts-retry]')?.addEventListener('click',()=>renderMainTab('facts'));
      }
      return;
    }
    sportteryDetails=sportteryDetails || jcSportteryDetailsMap(detailRows);
    // Respect the subtab selected while the request was in flight.
    renderFactsTab(activeFactsTab);
  }

  async function renderOdds(){
    if(!panel) return;
    const currentTabToken=detailTabToken;
    panel.innerHTML='<div class="jc-match-loading-shell compact" role="status" aria-live="polite">赔率记录读取中…</div>';
    // Lazy-load the full PRE-KICK history, deduped across repeated switches.
    const latestRows=await ensureOddsHistoryRows();
    if(loadSeq!==jcDetailLoadSeq || currentTabToken!==detailTabToken ||
       activeDetailTab!=='odds') return;
    const latestPools=jcLatestPools(latestRows);
    panel.innerHTML='<div class="jc-odds-detail-page">'+jcRenderOddsPlayShell(latestPools,latestRows,'had')+'</div>';
    jcBindOddsPlayTabs(panel,latestPools,latestRows);
  }

  async function renderMainTab(tab){
    activeDetailTab=tab;
    ++detailTabToken;
    Array.from(root.querySelectorAll('.jc-main-tabs button')).forEach(b=>b.classList.toggle('active',b.dataset.mainTab===tab));
    if(tab==='odds'){
      await renderOdds();
      return;
    }
    if(tab==='ai'){
      if(!detailAccessReady){
        panel.innerHTML='<div class="jc-match-loading-shell compact" role="status" aria-live="polite">正在验证访问权限并读取固定报告…</div>';
        return;
      }
      if(canViewPremium && detailReadFailed){
        panel.innerHTML='<div class="profile-card" role="status">预测快照暂时无法读取。 <button type="button" class="btn btn-outline" data-qc-detail-retry>重试</button></div>';
        panel.querySelector('[data-qc-detail-retry]')?.addEventListener('click',()=>setupJcMatchDetail({id,switching:true}));
        return;
      }
      panel.innerHTML=canViewPremium
        ? jcRenderAiPanel(m,pools,model,aiAnalysis)
        : jcRenderAiLockedPanel(m,null,access);
      return;
    }
    await loadFacts();
  }

  Array.from(root.querySelectorAll('.jc-main-tabs button')).forEach(btn=>{
    btn.onclick=async e=>{
      e.preventDefault();
      e.stopPropagation();
      await renderMainTab(btn.dataset.mainTab||'ai');
    };
  });

  // The dedicated design-review URL opens inside the EXISTING 赛况数据→数据
  // view. Ordinary match links and all other fixtures retain their normal tab.
  if(jcPostmatchPreviewEnabled(m)){
    renderMainTab('facts').catch(error=>console.warn('赛后统计预览打开失败',error));
  }

  jcSyncDetailNavToCurrent(root);
  jcBindDetailMatchSwitches(root);
  // Finish the sidebar in the background; never recreate the main AI panel.
  dayPromise.then(rows=>{
    if(loadSeq!==jcDetailLoadSeq || !root.isConnected || !Array.isArray(rows)) return;
    sameDay=rows;
    const sidebar=$('.jc-detail-sidebar',root);
    if(sidebar) sidebar.outerHTML=detailNavFor(rows);
    jcSyncDetailNavToCurrent(root);
    jcBindDetailMatchSwitches(root);
  }).catch(error=>console.warn('同日列表后台读取失败',error));
  // A clicked fixture is fetched on demand; no duplicate neighbor prefetch.

  // The navigation cache is only a first frame. Refresh the authoritative
  // public score/status after paint so a just-finished FT can never remain stale.
  // An archived final score is immutable and must never be re-queried from
  // the live matches table on detail navigation.
  if(usedRecentFootballHandoff && !jcScoreInfo(m).finished && qcMatchHasStarted(m)){
    window.qcSupabase.from('jc_matches')
      .select('id,match_status,raw')
      .eq('id',id)
      .maybeSingle()
      .then(({data,error})=>{
        if(loadSeq!==jcDetailLoadSeq || error || !data) return;
        m.match_status=data.match_status;
        m.raw=data.raw;
        jcDetailMatchCache.set(String(id),m);
        const freshScore=jcScoreInfo(m);
        const scoreEl=$('.jc-odds-matchup .center-score strong',root);
        const statusEl=$('.jc-odds-matchup .center-score small',root);
        if(scoreEl){
          scoreEl.textContent=freshScore.current||'VS';
          scoreEl.classList.toggle('jc-detail-score-finished',Boolean(freshScore.finished));
        }
        if(statusEl) statusEl.textContent=jcMatchStatusLabel(m,qcBeijingToday());
      }).catch(error=>console.warn('详情完赛状态补充读取失败',error));
  }
  // Team logos do not block match title, scoreboard or protected AI snapshot.
  jcAttachTeamLogos([m]).then(()=>{
    if(loadSeq!==jcDetailLoadSeq) return;
    const home=$('.jc-detail-team-home',root);
    const away=$('.jc-detail-team-away',root);
    const homeHtml=jcDetailTeamBadgeHtml(m,'home');
    const awayHtml=jcDetailTeamBadgeHtml(m,'away');
    if(home && home.innerHTML!==homeHtml) home.innerHTML=homeHtml;
    if(away && away.innerHTML!==awayHtml) away.innerHTML=awayHtml;
  }).catch(error=>console.warn('队徽延后加载失败',error));

  const verifiedDetail=await accessAndSnapshotPromise;
  if(loadSeq!==jcDetailLoadSeq) return;
  access=verifiedDetail.access||{loggedIn:false,isPro:false};
  canViewPremium=verifiedDetail.canViewPremium;
  const lockedSnapshot=await verifiedDetail.detailSnapshotPromise;
  if(loadSeq!==jcDetailLoadSeq) return;

  if(canViewPremium && lockedSnapshot?.readFailed){
    detailReadFailed=true;
  }else if(canViewPremium && lockedSnapshot){
    model=lockedSnapshot.model;
    aiAnalysis=lockedSnapshot.analysis;
    snapshotDetails=lockedSnapshot.details||[];
    pools=jcPoolsFromCodes(lockedSnapshot.marketPoolCodes);
  }else if(canViewPremium){
    // Existing authorized fallback; same FINAL and AI source, no new model.
    const fastData=await jcFetchDetailFastData(id,access);
    if(loadSeq!==jcDetailLoadSeq) return;
    detailReadFailed=Boolean(fastData.readFailed);
    snapshotRowsFast=fastData.latestSnapshots||[];
    pools=jcLatestPools(snapshotRowsFast);
    model=fastData.model||null;
    aiAnalysis=fastData.analysis||null;
  }

  detailAccessReady=true;
  // Never steal the view from a user who opened 赛况 or 赔率 while the
  // protected AI snapshot was pending.
  if(activeDetailTab==='ai'){
    renderMainTab('ai').catch(error=>console.warn('报告显示失败',error));
  }

  // Read a protected neighbor only on actual navigation. Avoid a burst
  // of speculative requests immediately after the selected report paints.

  // Live score refresh is never allowed to hold up AI rendering.
  if(jcShouldFetchLive(m)){
    jcAttachLiveScores([m]).then(()=>{
      const live=jcScoreInfo(m);
      const scoreEl=$('.jc-odds-matchup .center-score strong',root);
      const statusEl=$('.jc-odds-matchup .center-score small',root);
      if(scoreEl) scoreEl.textContent=live.current||'VS';
      if(statusEl) statusEl.textContent=live.finished&&live.ht?'半 '+live.ht:jcMatchStatusLabel(m,qcBeijingToday());
    });
  }
}

function renderMatch(){
 const root=$('#matchRoot');if(!root)return;const id=new URLSearchParams(location.search).get('id');const m=QC_DATA.matches.find(x=>x.id===id)||QC_DATA.matches[0];
 root.innerHTML=`<div class="detail-head"><div class="match-top"><span>${m.n} · ${m.league}</span><span>${m.time}</span></div><div class="detail-title" style="margin-top:18px"><div class="team-badge"><span class="badge-circle">主</span>${m.home}</div><div class="center-score"><strong>VS</strong><small>赛前</small></div><div class="team-badge right">${m.away}<span class="badge-circle">客</span></div></div><div class="tabs" id="topTabs"><button class="active" data-tab="model">模型分析</button><button data-tab="data">赛况数据</button><button data-tab="market">市场数据</button><button data-tab="report">深度报告</button></div></div><div id="tabBody"></div>`;
 function show(tab){$$('#topTabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab)); const body=$('#tabBody');
 if(tab==='model') body.innerHTML=`<div class="panel"><h2>模型结论</h2><div class="prob-row"><div class="prob-box"><b>46%</b><span>主胜</span></div><div class="prob-box"><b>31%</b><span>平局</span></div><div class="prob-box"><b>23%</b><span>客胜</span></div></div><div class="result-grid" style="margin-top:16px"><div class="result-card"><b>模型方向</b><strong>${m.direction}</strong></div><div class="result-card"><b>M7</b><strong>${m.m7}</strong></div><div class="result-card"><b>M8</b><strong>${m.m8}</strong></div><div class="result-card"><b>半全场</b><strong>${m.htft}</strong></div><div class="result-card"><b>主要进球区间</b><strong>${m.range}</strong></div><div class="result-card"><b>置信度</b><strong>${m.confidence}</strong></div></div><h3 style="margin-top:22px">TOP3</h3><div class="score-list">${m.top.map(s=>`<span class="score-chip">${s}</span>`).join('')}</div><div class="data-quality" style="margin-top:22px"><b>数据完整度 ${m.quality}%</b><div class="quality-bar"><span style="width:${m.quality}%"></span></div></div></div>`;
 if(tab==='data') body.innerHTML=`<div class="panel"><div class="subtabs"><button class="active">数据</button><button>阵容</button><button>排名</button><button>技术统计</button><button>交锋</button></div><h2 style="margin-top:22px">赛况数据</h2><div class="result-grid"><div class="result-card"><b>比赛状态</b><strong>赛前</strong></div><div class="result-card"><b>联赛</b><strong>${m.league}</strong></div><div class="result-card"><b>主队</b><strong>${m.home}</strong></div><div class="result-card"><b>客队</b><strong>${m.away}</strong></div></div><p style="color:var(--muted);line-height:1.7;margin-top:18px">V0.1 先接入我们已有的赛程、球队、近期状态和模型结果。阵容、排名、技术统计、H2H 会作为后续自动数据层逐项接入。</p></div>`;
 if(tab==='market') body.innerHTML=`<div class="panel"><h2>市场数据</h2><div class="result-grid"><div class="result-card"><b>1X2 快照</b><strong>已预留字段</strong></div><div class="result-card"><b>让球快照</b><strong>已预留字段</strong></div><div class="result-card"><b>大小球快照</b><strong>已预留字段</strong></div><div class="result-card"><b>时间序列</b><strong>待接自动采集</strong></div></div><h3 style="margin-top:24px">赔率变化表</h3><table class="brief-table"><thead><tr><th>时间</th><th>主</th><th>平</th><th>客</th></tr></thead><tbody><tr><td>11:00</td><td>2.07</td><td>3.10</td><td>3.10</td></tr><tr><td>12:00</td><td>1.95</td><td>3.18</td><td>3.45</td></tr><tr><td>13:00</td><td>1.88</td><td>3.22</td><td>3.60</td></tr></tbody></table></div>`;
 if(tab==='report') body.innerHTML=`<div class="panel report"><h2>${m.home} vs ${m.away}｜赛前模型分析报告</h2><p><b>报告状态：</b>V0.1 模板生成。</p><h3>一、核心矛盾</h3><p>主队的比赛控制能力与客队的转换效率构成本场主要矛盾。模型不把单一近期比分直接等同于当前实力，而是结合阵容完整度、对手层级与路径一致性处理。</p><h3>二、近期状态与阵容</h3><p>近期表现用于刻画状态，不直接覆盖长期基线。阵容信息在未确认首发前只做有限修正，避免重复加权。</p><h3>三、市场与路径</h3><p>市场层作为有界参考，不直接接管模型方向。M7 与 M8 分别保留独立 Gate，最终以模型一致性和路径可实现性决定输出。</p><h3>四、最终结论</h3><p><b>方向：</b>${m.direction}；<b>区间：</b>${m.range}；<b>半全场：</b>${m.htft}；<b>TOP3：</b>${m.top.join(' / ')}。</p><h3>数据边界</h3><p>当前演示版未接实时阵容、xG、赔率公司池和赛中技术统计，因此这些字段不参与 V0.1 的实时校正。</p></div>`;
 }
 $$('#topTabs button').forEach(b=>b.onclick=()=>show(b.dataset.tab));show('model')
}
function qcAuthLooksNetwork(error){
  if(!error) return false;
  const raw=String(error.message||'');
  const name=String(error.name||'');
  const code=String(error.code||'');
  const status=Number(error.status||0);
  return (!code && !status) || /failed to fetch|network|fetch failed|load failed|retryable|networkerror/i.test(raw+' '+name);
}

function qcIsInAppBrowser(){
  return /MicroMessenger|MQQBrowser|QQ\/|TBS\/|Weibo|FBAN|FBAV|Instagram|Line\/|Quark|UCBrowser/i.test(navigator.userAgent||'');
}

function qcAuthNetworkMessage(){
  return qcIsInAppBrowser()
    ? '当前内置浏览器无法稳定连接账号服务，请点右上角菜单，选择“在浏览器打开”，再用 Safari / Chrome 重试。'
    : '账号服务连接失败，请检查网络后重试。';
}

async function qcDirectAuthRequest(path,body){
  if(!window.QC_SUPABASE_URL || !window.QC_SUPABASE_PUBLISHABLE_KEY){
    return {data:null,error:{message:'账号服务配置缺失'}};
  }
  try{
    const res=await fetch(window.QC_SUPABASE_URL+path,{
      method:'POST',
      mode:'cors',
      cache:'no-store',
      headers:{
        'Content-Type':'application/json',
        'apikey':window.QC_SUPABASE_PUBLISHABLE_KEY
      },
      body:JSON.stringify(body||{})
    });
    let payload={};
    try{ payload=await res.json(); }catch(_){}
    if(!res.ok){
      return {
        data:null,
        error:{
          name:'AuthApiError',
          message:String(payload?.msg||payload?.message||payload?.error_description||payload?.error||('HTTP '+res.status)),
          code:String(payload?.code||payload?.error_code||''),
          status:res.status
        }
      };
    }

    const session=(payload?.access_token && payload?.refresh_token)
      ? {
          access_token:payload.access_token,
          refresh_token:payload.refresh_token,
          token_type:payload.token_type,
          expires_in:payload.expires_in,
          expires_at:payload.expires_at,
          user:payload.user||null
        }
      : null;

    if(session && window.qcSupabase){
      const setResult=await window.qcSupabase.auth.setSession({
        access_token:session.access_token,
        refresh_token:session.refresh_token
      });
      if(setResult?.error) return {data:null,error:setResult.error};
      return {data:{user:setResult?.data?.user||payload.user||null,session:setResult?.data?.session||session},error:null};
    }

    return {data:{user:payload?.user||null,session},error:null};
  }catch(error){
    return {data:null,error};
  }
}

async function qcAuthSignInResilient(email,password){
  let primary;
  try{
    primary=await window.qcSupabase.auth.signInWithPassword({email,password});
  }catch(error){
    primary={data:null,error};
  }
  if(!qcAuthLooksNetwork(primary?.error)) return primary;
  await new Promise(resolve=>setTimeout(resolve,350));
  return qcDirectAuthRequest('/auth/v1/token?grant_type=password',{email,password});
}

async function qcAuthSignUpResilient(email,password){
  let primary;
  try{
    primary=await window.qcSupabase.auth.signUp({email,password});
  }catch(error){
    primary={data:null,error};
  }
  if(!qcAuthLooksNetwork(primary?.error)) return primary;

  // Some embedded/mobile browsers can lose the signup response even though the
  // server has already created the account. Verify that case by logging in once.
  await new Promise(resolve=>setTimeout(resolve,420));
  const recoveredLogin=await qcDirectAuthRequest('/auth/v1/token?grant_type=password',{email,password});
  if(!recoveredLogin?.error && recoveredLogin?.data?.session){
    return recoveredLogin;
  }

  // If the account does not exist yet, retry signup through the direct Auth endpoint.
  const directSignup=await qcDirectAuthRequest('/auth/v1/signup',{email,password});
  if(!directSignup?.error) return directSignup;

  // One last login verification covers both a lost response and the race where
  // signup completed but the retry only sees "already registered".
  const directRaw=String(directSignup?.error?.message||'')+' '+String(directSignup?.error?.code||'');
  if(qcAuthLooksNetwork(directSignup.error) || /already registered|user_already_exists/i.test(directRaw)){
    await new Promise(resolve=>setTimeout(resolve,500));
    const finalLogin=await qcDirectAuthRequest('/auth/v1/token?grant_type=password',{email,password});
    if(!finalLogin?.error && finalLogin?.data?.session) return finalLogin;
  }

  return directSignup;
}

function qcSafeLoginReturnTarget(raw){
  // A decoded next=/football.html?... from an internal Pro gate must be
  // allowed. Reject external origins and non-page paths (open redirects).
  if(!raw || String(raw).length>1024) return 'index.html';
  try{
    const url=new URL(String(raw),location.origin);
    if(url.origin!==location.origin) return 'index.html';
    if(url.pathname==='/' || url.pathname==='/index.html')
      return 'index.html'+url.search;
    if(!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.html$/.test(url.pathname))
      return 'index.html';
    return url.pathname.slice(1)+url.search;
  }catch(_){
    return 'index.html';
  }
}

async function setupDemoAuth(){
  const login = $('#loginForm');

  if(login){
    const loginHint=$('#loginHint');
    const loginAgreement=$('#loginAgreement');
    const loginAutoLogin=$('#loginAutoLogin');

    if(loginAutoLogin){
      loginAutoLogin.checked=Boolean(window.qcGetAutoLoginPreference?.());
      loginAutoLogin.addEventListener('change',()=>{
        window.qcSetAutoLoginPreference?.(loginAutoLogin.checked);
      });
    }

    // 首次仍由用户主动确认；确认过一次后记住选择，后续登录自动勾选。
    // 如果未来协议有重大更新，只需升级这个 key（例如 v2）即可重新要求确认。
    if(loginAgreement){
      const agreementKey='qc-login-agreement-v1';
      try{
        loginAgreement.checked=localStorage.getItem(agreementKey)==='1';
      }catch(_){}
      loginAgreement.addEventListener('change',()=>{
        try{
          if(loginAgreement.checked) localStorage.setItem(agreementKey,'1');
          else localStorage.removeItem(agreementKey);
        }catch(_){}
      });
    }

    if(loginHint && new URLSearchParams(location.search).get('reset')==='success'){
      loginHint.textContent='密码修改成功，请使用新密码重新登录。';
      loginHint.className='code-hint success';
      history.replaceState({},'',location.pathname);
    }

    // Keep the form responsive even when Safari session recovery stalls.
    login.addEventListener('invalid',event=>{
      if(event.target?.id==='loginAgreement' && loginHint){
        loginHint.textContent='请先勾选用户服务协议和隐私政策';
        loginHint.className='code-hint error';
      }
    },true);

    login.onsubmit = async e => {
      e.preventDefault();
      if(login.dataset.authSubmitting==='1') return;

      if(!window.qcSupabase){
        if(loginHint){
          loginHint.textContent=qcAuthNetworkMessage();
          loginHint.className='code-hint error';
        }
        return;
      }

      const email = login.querySelector('input[type="email"]').value.trim();
      const password = login.querySelector('input[type="password"]').value;
      const button = login.querySelector('button');

      login.dataset.authSubmitting='1';
      button.disabled=true;
      button.textContent='验证账号中…';
      if(loginHint){
        loginHint.textContent='正在验证账号，请勿重复点击。';
        loginHint.className='code-hint';
      }
      window.qcSetAutoLoginPreference?.(Boolean(loginAutoLogin?.checked));
      let response,timeoutId;
      try{
        response=await Promise.race([
          qcAuthSignInResilient(email,password),
          new Promise(resolve=>{
            timeoutId=setTimeout(()=>resolve({
              data:null,error:{code:'AUTH_NETWORK_TIMEOUT',message:'账号验证等待超时',status:0}
            }),15000);
          })
        ]);
      }catch(error){
        response={data:null,error};
      }finally{
        clearTimeout(timeoutId);
        button.disabled=false;
        button.textContent='登录';
        delete login.dataset.authSubmitting;
      }
      const {data,error}=response||{data:null,error:{code:'AUTH_NO_RESPONSE',message:'账号服务未返回结果'}};

      if(error){
        const raw = String(error.message || '');
        const name = String(error.name || '');
        const code = String(error.code || '');
        const status = Number(error.status || 0);
        let message = '登录失败，请稍后重试';
        const looksNetwork = qcAuthLooksNetwork(error);

        if(looksNetwork){
          message = qcAuthNetworkMessage();
        }else if(/invalid login credentials|invalid_credentials/i.test(raw+' '+code)){
          message = '邮箱或密码错误';
        }else if(/email not confirmed|email_not_confirmed/i.test(raw+' '+code)){
          message = '邮箱尚未完成验证';
        }else if(code==='AUTH_NETWORK_TIMEOUT'){
          message='账号服务响应较慢，请稍后重试；如果已登录，可直接返回首页查看。';
        }else if(/rate|too many|over_request_rate_limit/i.test(raw+' '+code)){
          message = '登录请求过于频繁，请稍后再试';
        }

        console.warn('登录未完成',{errorCode:code||'unspecified',status,network:looksNetwork});
        if(loginHint){
          loginHint.textContent = message;
          loginHint.className = 'code-hint error';
        }
        return;
      }

      if(data?.user || data?.session?.user){
        if(loginHint){
          loginHint.textContent='登录成功，正在进入网站…';
          loginHint.className='code-hint success';
        }
        const next = new URLSearchParams(location.search).get('next');
        const safeNext=qcSafeLoginReturnTarget(next);

        // 确认 Supabase 会话已经写入浏览器存储，再进入数据页，避免登录后首屏仍按旧状态渲染。
        qcAccessStatePromise=null;
        qcLastAccessState=null;
        try{ sessionStorage.setItem('qc-auth-handoff',String(Date.now())); }catch(_){}
        // Successful signInWithPassword has persisted the session. Another
        // getSession may wait on refresh/storage locks on desktop browsers.
        // Establish a short-lived navigation hint at login; data authorization stays server-side.
        try{await Promise.race([window.qcMemberNavCheck?.(data.session,true),new Promise(resolve=>setTimeout(resolve,1200))]);}catch(_){}
        // Ancillary audit must not block navigation indefinitely.
        try{
          await Promise.race([
            window.qcSupabase.rpc('record_user_login'),
            new Promise(resolve=>setTimeout(resolve,350))
          ]);
        }catch(_){}
        location.replace(safeNext);
      }
    };

    // Optional auto-login MUST run after onsubmit is installed; skip redirect
    // if the user is already typing or submitting manually.
    if(window.qcGetAutoLoginPreference?.() && window.qcSupabase){
      (async()=>{
        try{
          const {data:sessionData}=await Promise.race([
            qcGetSharedSession(),
            new Promise(resolve=>setTimeout(()=>resolve({data:null}),2200))
          ]);
          if(!sessionData?.session || login.dataset.authSubmitting==='1' ||
             login.querySelector('input[type="password"]')?.value ||
             login.contains(document.activeElement)) return;
          const next=new URLSearchParams(location.search).get('next');
          const safeNext=qcSafeLoginReturnTarget(next);
          location.replace(safeNext);
        }catch(_){
          console.warn('自动登录会话恢复稍后再试');
        }
      })();
    }
  }

  const reg = $('#registerForm');

  if(reg){
    reg.onsubmit = async e => {
      e.preventDefault();

      if(!window.qcSupabase){
        const hint=$('#registerHint');
        if(hint){
          hint.textContent=qcAuthNetworkMessage();
          hint.className='code-hint error';
        }
        return;
      }

      const email = $('#regEmail').value.trim();
      const password = $('#regPassword').value;
      const password2 = $('#regPassword2').value;
      const button = reg.querySelector('button[type="submit"]');
      const hint = $('#registerHint');

      if(password.length < 8){
        alert('密码至少需要8个字符');
        $('#regPassword').focus();
        return;
      }

      if(password !== password2){
        alert('两次输入的密码不一致');
        $('#regPassword2').focus();
        return;
      }

      button.disabled = true;
      button.textContent = '注册中...';
      if(hint){
        hint.textContent = '正在创建账号…';
        hint.className = 'code-hint';
      }

      let { data, error } = await qcAuthSignUpResilient(email,password);

      button.disabled = false;
      button.textContent = '注册';

      if(error){
        const raw = String(error.message || '');
        const name = String(error.name || '');
        const code = String(error.code || '');
        const status = Number(error.status || 0);
        let message = '注册暂时失败，请稍后重试';
        const looksNetwork = qcAuthLooksNetwork(error);

        if(looksNetwork){
          message = qcAuthNetworkMessage();
        }else if(/already registered|user already registered|user_already_exists/i.test(raw+' '+code)){
          message = '这个邮箱已经注册，可以直接登录';
        }else if(/rate|too many|over_email_send_rate_limit|over_request_rate_limit/i.test(raw+' '+code)){
          message = '注册请求过于频繁，请稍等1—2分钟后再试';
        }else if(/invalid email|email_address_invalid|email.*invalid/i.test(raw+' '+code)){
          message = '邮箱地址无效，请检查邮箱后重试';
        }else if(/weak password|weak_password|password.*weak|password.*leak|leaked/i.test(raw+' '+code)){
          message = '密码安全性不足，请换一个至少8位且不常见的密码';
        }else if(/signup.*disabled|signups not allowed|signup_disabled/i.test(raw+' '+code)){
          message = '当前注册暂时关闭，请联系管理员';
        }else if(/database error saving new user|unexpected_failure/i.test(raw+' '+code)){
          message = '账号资料初始化失败，请稍后重试';
        }else if(/password/i.test(raw)){
          message = '密码不符合要求，请使用至少8个字符';
        }

        console.error('注册失败', {name,errorCode:code,status,message:raw,navigatorOnline:navigator.onLine});
        if(hint){
          hint.textContent = message;
          hint.className = 'code-hint error';
        }
        if(!looksNetwork) alert(message);
        return;
      }

      if(data.session){
        if(hint){
          hint.textContent = '注册成功，已赠送 1 天 Pro 体验，正在进入今日赛事…';
          hint.className = 'code-hint success';
        }
        location.href = 'index.html';
        return;
      }

      if(hint){
        hint.textContent = '账号已创建，但 Supabase 的邮箱确认开关仍处于开启状态。关闭后即可注册并直接登录。';
        hint.className = 'code-hint error';
      }
      alert('账号已创建，但邮箱确认功能仍然开启。请先在 Supabase 关闭 Confirm email。');
    };
  }

  const forgotForm = $('#forgotPasswordForm');
  if(forgotForm){
    forgotForm.onsubmit = async e => {
      e.preventDefault();
      if(!window.qcSupabase){
        alert('数据库连接失败，请刷新页面后重试');
        return;
      }

      const email = $('#forgotEmail').value.trim();
      const button = forgotForm.querySelector('button[type="submit"]');
      const hint = $('#forgotHint');

      button.disabled = true;
      button.textContent = '发送中...';
      if(hint){
        hint.textContent = '正在发送密码重置邮件…';
        hint.className = 'code-hint';
      }

      const resetUrl = new URL('reset-password.html', location.href);
      resetUrl.search = '';
      resetUrl.hash = '';

      const { error } = await window.qcSupabase.auth.resetPasswordForEmail(email, {
        redirectTo: resetUrl.href
      });

      button.disabled = false;
      button.textContent = '发送重置邮件';

      if(error){
        const raw = error.message || '';
        const message = /rate|limit|too many/i.test(raw)
          ? '请求过于频繁，请稍后再试。'
          : '暂时无法发送重置邮件，请稍后重试。';
        if(hint){
          hint.textContent = message;
          hint.className = 'code-hint error';
        }
        return;
      }

      if(hint){
        hint.textContent = '如果该邮箱已注册，我们已发送密码重置邮件，请检查邮箱。';
        hint.className = 'code-hint success';
      }
    };
  }

  const resetForm = $('#resetPasswordForm');
  if(resetForm){
    const hint = $('#resetPasswordHint');
    const button = resetForm.querySelector('button[type="submit"]');

    const refreshRecoveryState = async () => {
      const params = new URLSearchParams(location.search);
      const tokenHash = params.get('token_hash') || '';
      const recoveryType = params.get('type') || '';

      if(tokenHash && recoveryType === 'recovery'){
        const { error: verifyError } = await window.qcSupabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'recovery'
        });

        if(verifyError){
          button.disabled = true;
          if(hint){
            hint.textContent = '修改密码链接无效或已过期，请重新申请。';
            hint.className = 'code-hint error';
          }
          return false;
        }

        history.replaceState({},'',location.pathname);
      }

      const { data, error } = await qcGetSharedSession();
      const session = data && data.session;
      const ready = !error && Boolean(session);
      button.disabled = !ready;
      if(hint){
        hint.textContent = ready
          ? '请直接设置新的登录密码。'
          : '修改密码链接无效或已过期，请重新申请。';
        hint.className = ready ? 'code-hint success' : 'code-hint error';
      }
      return ready;
    };

    await refreshRecoveryState();

    window.qcSupabase.auth.onAuthStateChange((event, session) => {
      if(event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN'){
        button.disabled = !session;
        if(hint && session){
          hint.textContent = '请直接设置新的登录密码。';
          hint.className = 'code-hint success';
        }
      }
    });

    resetForm.onsubmit = async e => {
      e.preventDefault();

      const ready = await refreshRecoveryState();
      if(!ready) return;

      const password = $('#resetPassword').value;
      const password2 = $('#resetPassword2').value;

      if(password.length < 8){
        alert('新密码至少需要8个字符');
        return;
      }
      if(password !== password2){
        alert('两次输入的新密码不一致');
        return;
      }

      button.disabled = true;
      button.textContent = '修改中...';

      const { error } = await window.qcSupabase.auth.updateUser({ password });

      if(error){
        button.disabled = false;
        button.textContent = '确认修改';
        if(hint){
          hint.textContent = '密码修改失败，请重新打开邮件中的重置链接后再试。';
          hint.className = 'code-hint error';
        }
        return;
      }

      await window.qcSupabase.auth.signOut();
      location.replace('login.html?v=20261029authhandoff5&reset=success');
    };
  }

}


let qcLastActiveBound=false;

async function qcTouchLastActive(force=false){
  if(!window.qcSupabase) return;

  let session=null;
  try{
    const {data,error}=await qcGetSharedSession();
    if(error) return;
    session=data?.session||null;
  }catch(_){
    return;
  }
  if(!session?.user?.id) return;

  const key='qc-last-active-touch:'+session.user.id;
  const now=Date.now();
  if(!force){
    try{
      const last=Number(localStorage.getItem(key)||0);
      if(last && now-last<10*60*1000) return;
    }catch(_){}
  }

  try{
    const {error}=await window.qcSupabase.rpc('touch_last_active');
    if(error) return;
    try{localStorage.setItem(key,String(now));}catch(_){}
  }catch(_){}
}

function setupLastActiveTracking(){
  if(qcLastActiveBound || !window.qcSupabase) return;
  // Auth forms must not start unrelated session reads while sign-in is
  // acquiring the SDK's session lock (particularly in mobile WebViews).
  if(document.querySelector('#loginForm,#registerForm,#forgotPasswordForm,#resetPasswordForm')) return;
  qcLastActiveBound=true;

  // Keep profile/last-active bookkeeping off the critical first-paint path.
  setTimeout(()=>{ qcTouchLastActive(false).catch(()=>{}); },3200);

  window.qcSupabase.auth.onAuthStateChange((event,session)=>{
    if(!session) return;
    if(['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED'].includes(event)){
      // NEVER call auth.getSession() synchronously from an auth callback:
      // signInWithPassword/setSession can deadlock behind that same lock.
      // Keep the member prediction / score first paint ahead of optional
      // activity bookkeeping on Safari, Android and embedded WebViews.
      // A fast SIGNED_IN may otherwise start a competing Supabase RPC at 0ms.
      const activityDelay=event==='SIGNED_IN'?4500:5200;
      setTimeout(()=>{ qcTouchLastActive(event==='SIGNED_IN').catch(()=>{}); },activityDelay);
    }
  });

  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible') qcTouchLastActive(false);
  });
  window.addEventListener('focus',()=>qcTouchLastActive(false));
}

let qcAuthRecoveryBound=false;

function setupAuthStateRecovery(){
  if(qcAuthRecoveryBound || !window.qcSupabase) return;
  // 登录跳转后的会话写入在移动 Safari / Chrome / 内置浏览器都可能晚于首屏读取。
  // 只在首屏曾判定为未登录、随后收到真实会话时触发一次恢复。
  qcAuthRecoveryBound=true;

  window.qcSupabase.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'){
      qcAccessStatePromise=null;
      qcLastAccessState=null;
      return;
    }
    // Re-authenticate only if the actual user changed or a late session
    // replaces a previously confirmed guest. INITIAL_SESSION and
    // TOKEN_REFRESHED for the SAME user must not discard the verified Pro
    // result and repeat the membership RPC.
    const previousAccess=qcLastAccessState;
    const changedIdentity=Boolean(session && previousAccess &&
      previousAccess.userId && previousAccess.userId!==session.user?.id);
    const recoveredGuest=Boolean(session && previousAccess &&
      previousAccess.loggedIn===false);
    // Also recover a logged-in user whose Pro RPC timed out. The old guest-
    // only recovery ignored this exact mobile failure and left a dead button.
    const recoveredPending=Boolean(session && previousAccess?.verificationPending);
    if(changedIdentity || recoveredGuest || recoveredPending)
      qcAccessStatePromise=null;

    const lateSession=Boolean(
      (recoveredGuest || recoveredPending) &&
      ['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED'].includes(event)
    );
    if(!lateSession) return;
    // The initial anonymous static bundle cannot be reused after a late
    // authenticated session becomes available.
    if(typeof window.qcInvalidateOverviewBootstrap==='function'){
      window.qcInvalidateOverviewBootstrap();
    }

    const hasProtectedDataPage=Boolean(
      $('#jcLiveCards') || $('#jcFootballCards') || $('#jcMatchDetailRoot')
    );
    if(!hasProtectedDataPage) return;

    const key='qc-auth-recovery:'+location.pathname+location.search;
    const last=Number(sessionStorage.getItem(key)||0);
    if(Date.now()-last<10000) return;
    sessionStorage.setItem(key,String(Date.now()));

    // Recover late sessions in place. Quark/QQ should not visibly reload the
    // whole page after the user has already seen the homepage.
    setTimeout(()=>{
      const overview=$('#jcLiveCards');
      if(overview && typeof overview.__qcRetryMemberAccess==='function')
        overview.__qcRetryMemberAccess();
      else if(overview) loadJcFrontend();
      else if($('#jcFootballCards')) loadJcFootball();
      else if($('#jcMatchDetailRoot')) setupJcMatchDetail();
    },120);
  });
}

async function setupAuthNav(){
  if(!window.qcSupabase) return;
  const loginLink=$('#navLogin');
  const registerLink=$('#navRegister');
  const profileLink=$('#navProfile');
  const logoutLink=$('#navLogout');
  const memberLinks=[...document.querySelectorAll('[data-qc-member-nav="league"],[data-qc-member-nav="curated"]')];
  if(!loginLink && !registerLink && !profileLink && !logoutLink && !memberLinks.length) return;

  const apply=session=>{
    const loggedIn=Boolean(session?.user);
    // This feature is discoverable after sign-in, never before session
    // confirmation. Access to league data itself remains Pro/RLS-gated.
    for(const link of memberLinks){
      link.hidden=!loggedIn;
      link.style.display=loggedIn?'':'none';
    }
    if(loginLink){loginLink.hidden=loggedIn;loginLink.style.display=loggedIn?'none':'block';}
    if(registerLink){registerLink.hidden=loggedIn;registerLink.style.display=loggedIn?'none':'block';}
    if(profileLink){profileLink.hidden=!loggedIn;profileLink.style.display=loggedIn?'block':'none';}
    if(logoutLink){logoutLink.hidden=!loggedIn;logoutLink.style.display=loggedIn?'block':'none';}
  };
  // Unknown is not signed out. Keep account links neutral until session resolves.
  for(const link of [loginLink,registerLink,profileLink,logoutLink,...memberLinks]){
    if(link){link.hidden=true;link.style.display='none';}
  }
  if(window.qcMemberNavHint?.()) apply({user:{}});
  if(logoutLink){
    logoutLink.textContent='退出登录';
    logoutLink.onclick=async e=>{
      e.preventDefault();
      await window.qcSupabase.auth.signOut();
      apply(null);
      location.href='index.html';
    };
  }
  const {data,error}=await qcGetSharedSession();
  if(!error) apply(data?.session||null);
  // An expired or restored session must update the menu without a page reload.
  window.qcSupabase.auth.onAuthStateChange((_event,session)=>apply(session));
}

function qcEnsureDesktopRedeemModal(){
  let modal=$('#qcDesktopRedeemModal');
  if(modal) return modal;

  modal=document.createElement('div');
  modal.id='qcDesktopRedeemModal';
  modal.className='qc-redeem-modal';
  modal.hidden=true;
  modal.innerHTML=
    '<div class="qc-redeem-dialog" role="dialog" aria-modal="true" aria-labelledby="qcRedeemTitle">'+
      '<button class="qc-redeem-close" type="button" id="qcRedeemClose" aria-label="关闭">×</button>'+
      '<div class="qc-redeem-title" id="qcRedeemTitle"><span>🎟</span><div><strong>激活兑换码</strong><small>输入兑换码，立即开通或延长会员权益</small></div></div>'+
      '<form id="qcDesktopRedeemForm">'+
        '<label for="qcDesktopRedeemCode">兑换码</label>'+
        '<input id="qcDesktopRedeemCode" autocomplete="off" placeholder="请输入兑换码">'+
        '<button class="qc-redeem-submit" type="submit">立即激活</button>'+
        '<div id="qcDesktopRedeemHint" class="code-hint"></div>'+
      '</form>'+
    '</div>';
  document.body.appendChild(modal);

  const close=()=>{
    modal.hidden=true;
    document.body.classList.remove('qc-modal-open');
  };
  const open=()=>{
    modal.hidden=false;
    document.body.classList.add('qc-modal-open');
    setTimeout(()=>$('#qcDesktopRedeemCode')?.focus(),30);
  };
  modal._qcOpen=open;
  modal._qcClose=close;

  $('#qcRedeemClose',modal).onclick=close;
  modal.onclick=e=>{if(e.target===modal) close();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !modal.hidden) close();
  });

  const form=$('#qcDesktopRedeemForm',modal);
  form.onsubmit=async e=>{
    e.preventDefault();
    const input=$('#qcDesktopRedeemCode',modal);
    const hint=$('#qcDesktopRedeemHint',modal);
    const button=form.querySelector('button[type="submit"]');
    const code=(input?.value||'').trim();
    if(!code){
      hint.textContent='请输入兑换码。';
      hint.className='code-hint error';
      input?.focus();
      return;
    }

    button.disabled=true;
    button.textContent='激活中…';
    hint.textContent='正在验证兑换码…';
    hint.className='code-hint';

    const {data,error}=await window.qcSupabase.rpc('redeem_membership',{p_code:code});

    button.disabled=false;
    button.textContent='立即激活';

    if(error){
      const raw=String(error.message||'');
      let message='兑换失败，请检查兑换码';
      if(raw.includes('INVALID_CODE')) message='兑换码不存在';
      if(raw.includes('CODE_ALREADY_USED')) message='这个兑换码已经使用过';
      if(raw.includes('NOT_AUTHENTICATED')) message='登录状态已失效，请重新登录';
      hint.textContent=message;
      hint.className='code-hint error';
      return;
    }

    input.value='';
    const expiry=data?.expires_at
      ? new Date(data.expires_at).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
      : '';
    hint.textContent=expiry?'激活成功，有效期至 '+expiry+'。':'激活成功，会员权益已更新。';
    hint.className='code-hint success';

    if(typeof qcAccessStatePromise!=='undefined') qcAccessStatePromise=null;
    // Reload the bootstrap with the newly redeemed Pro entitlement.
    if(typeof window.qcInvalidateOverviewBootstrap==='function'){
      window.qcInvalidateOverviewBootstrap();
    }
    setTimeout(()=>{
      close();
      if($('#jcLiveCards')) loadJcFrontend();
      else if($('#jcFootballCards')) loadJcFootball();
      else if($('#jcMatchDetailRoot')) setupJcMatchDetail();
    },900);
  };

  return modal;
}


async function setupFootballLoginBar(){
  const bars=[...document.querySelectorAll('.qc-public-login-bar')];
  if(!bars.length || !window.qcSupabase) return;

  const apply=session=>{
    bars.forEach(bar=>{ bar.style.display=session?'none':'flex'; });
  };
  // Subscribe BEFORE reading session. A slow refresh must not prevent
  // SIGNED_IN/SIGNED_OUT from updating the fixed blue login CTA.
  let authEventSeen=false;
  window.qcSupabase.auth.onAuthStateChange((_event,nextSession)=>{
    authEventSeen=true;
    apply(nextSession);
  });

  // Unknown session is not proof of being logged out: preserve initial
  // display:none instead of flashing a guest CTA over a member's cards.
  try{
    const {data,error}=await Promise.race([
      qcGetSharedSession(),
      new Promise(resolve=>setTimeout(()=>resolve({
        data:null,error:{message:'session_check_timeout'}
      }),2400))
    ]);
    if(!authEventSeen && !error && data) apply(data.session);
  }catch(_){
    // Auth subscription remains active and will reconcile on recovery.
  }
}


async function setupAuthTickerVisibility(){
  const ticker=$('.ticker');
  if(!ticker || !window.qcSupabase) return;

  const apply=session=>{
    document.body.classList.toggle('qc-ticker-authenticated',Boolean(session));
  };

  document.body.classList.remove('qc-ticker-authenticated');

  const {data,error}=await qcGetSharedSession();
  apply(!error && data ? data.session : null);

  window.qcSupabase.auth.onAuthStateChange((_event,session)=>{
    apply(session);
  });
}

async function setupDesktopAccountNav(){
  if(!window.qcSupabase) return;
  const login=$('#desktopLogin'),redeem=$('#desktopRedeem');
  const account=$('#desktopAccount'),logout=$('#desktopLogout');
  const divider=$('#desktopAccountDivider');
  if(!login && !redeem && !account && !logout) return;

  // The desktop navigation exists in the DOM on mobile as well. Its
  // nickname query used to run on every mobile visit despite being hidden.
  let generation=0,lastUserId=null;
  const setVisible=(el,show,style='inline-flex')=>{
    if(!el) return;
    el.hidden=!show;
    el.style.display=show?style:'none';
  };
  const apply=session=>{
    const user=session?.user||null;
    const userId=user?.id||null;
    setVisible(login,!userId);
    setVisible(redeem,Boolean(userId));
    setVisible(account,Boolean(userId));
    setVisible(logout,Boolean(userId));
    setVisible(divider,true,'block');
    if(lastUserId===userId) return;
    lastUserId=userId;
    const requestGeneration=++generation;
    if(!userId) {
      if(account){account.textContent='个人中心';account.title='进入个人中心';}
      return;
    }
    // The trusted session already contains the email. Show the account link
    // immediately, without waiting on a second profile request.
    const email=user.email||'';
    if(account){
      account.textContent=email?email.split('@')[0]:'个人中心';
      account.title='进入个人中心';
    }
    // On mobile the desktop menu is hidden: avoid the duplicate profile RPC.
    if(!account || (typeof matchMedia==='function' &&
       !matchMedia('(min-width:1024px)').matches)) return;
    const fetchOptionalNickname=async()=>{
      if(requestGeneration!==generation) return;
      try{
        const {data:profile}=await window.qcSupabase.from('profiles')
          .select('nickname').eq('id',userId).maybeSingle();
        if(requestGeneration!==generation || lastUserId!==userId) return;
        const nickname=String(profile?.nickname||'').trim();
        if(nickname) account.textContent=nickname;
      }catch(err){
        console.warn('顶部昵称读取失败',err);
      }
    };
    // Personalization is cosmetic, never a dependency of navigation or data.
    if(typeof requestIdleCallback==='function')
      requestIdleCallback(fetchOptionalNickname,{timeout:1500});
    else setTimeout(fetchOptionalNickname,500);
  };

  if(redeem){
    redeem.onclick=()=>{
      const modal=qcEnsureDesktopRedeemModal();
      modal._qcOpen?.();
    };
  }
  if(logout){
    logout.onclick=async()=>{
      logout.disabled=true;
      logout.textContent='退出中…';
      try{await window.qcSupabase.auth.signOut();}
      finally{apply(null);}
      location.href='index.html';
    };
  }

  // Start with a safe guest navigation, then reuse the single shared session.
  apply(null);
  let authEventObserved=false;
  window.qcSupabase.auth.onAuthStateChange((event,session)=>{
    if(!['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','USER_UPDATED'].includes(event))return;
    // INITIAL_SESSION is a provisional SDK snapshot; let the shared session
    // result settle it if no subsequent authoritative auth event arrived.
    if(event!=='INITIAL_SESSION') authEventObserved=true;
    apply(session||null);
  });
  try{
    const {data,error}=await qcGetSharedSession();
    if(!authEventObserved) apply(!error?data?.session:null);
  }catch(err){
    console.warn('顶部账号状态读取失败',err);
  }
}

function qcSetupProfileContactModal(){
  const modal=$('#qcProfileContactModal');
  if(!modal) return;

  const title=$('#qcProfileContactTitle');
  const sub=$('#qcProfileContactSub');
  const openBtn=$('#membershipOpenContactBtn');
  const renewBtn=$('#membershipRenewContactBtn');
  const closeBtn=$('#qcProfileContactClose');
  const cancelBtn=$('#qcProfileContactCancel');
  const okBtn=$('#qcProfileContactOk');

  const close=()=>{
    modal.hidden=true;
    document.body.classList.remove('qc-profile-contact-open');
  };

  const open=mode=>{
    const renew=mode==='renew';
    if(title) title.textContent=renew?'联系客服续费':'联系客服开通 Pro';
    if(sub) sub.textContent=renew
      ? '扫描客服二维码，了解 Pro 续费方式。'
      : '扫描客服二维码，了解 Pro 开通与兑换码获取方式。';
    modal.hidden=false;
    document.body.classList.add('qc-profile-contact-open');
  };

  if(openBtn) openBtn.onclick=()=>open('open');
  if(renewBtn) renewBtn.onclick=()=>open('renew');
  if(closeBtn) closeBtn.onclick=close;
  if(cancelBtn) cancelBtn.onclick=close;
  if(okBtn) okBtn.onclick=close;
  modal.onclick=e=>{if(e.target===modal) close();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !modal.hidden) close();
  });
}

async function setupProfile(){
  const root = $('#profileRoot');
  if(!root) return;

  if(!window.qcSupabase){
    alert('数据库连接失败，请刷新页面后重试');
    return;
  }

  // The profile page already verifies access through RLS-protected queries.
  // Avoid an extra auth.getUser() network round-trip and load profile/member
  // records in parallel so mobile/WeChat does not feel serially blocked.
  const {data:sessionData,error:sessionError}=await qcGetSharedSession();
  const user=sessionData?.session?.user||null;

  if(sessionError){
    root.innerHTML='<div class="profile-card" role="status">登录会话暂时无法恢复，请检查网络。 <button type="button" class="btn btn-outline" id="qcProfileRetry">重试</button></div>';
    document.getElementById('qcProfileRetry')?.addEventListener('click',()=>location.reload());
    return;
  }
  if(!user){
    location.href = 'login.html?v=20261029authhandoff5';
    return;
  }

  const emailEl = $('#profileEmail');
  const nicknameEl = $('#profileNickname');
  const roleEl = $('#profileRole');
  const statusEl = $('#profileStatus');
  const nicknameInput = $('#nicknameInput');

  qcSetupProfileContactModal();

  if(emailEl) emailEl.textContent = user.email || '—';

  // Start both protected queries immediately, but paint identity as soon as
  // the profile request resolves instead of holding it behind subscription.
  const profileRequest=window.qcProfileEarlyRequests?.userId===user.id ? window.qcProfileEarlyRequests.profile : Promise.resolve(window.qcSupabase
    .from('profiles')
    .select('email,nickname,role,status')
    .eq('id',user.id)
    .single());
  const subscriptionRequest=window.qcProfileEarlyRequests?.userId===user.id ? window.qcProfileEarlyRequests.subscription : Promise.resolve(window.qcSupabase
    .from('subscriptions')
    .select('plan,expires_at,status')
    .eq('user_id',user.id)
    .eq('status','active')
    .gt('expires_at',new Date().toISOString())
    .order('expires_at',{ascending:false})
    .limit(1));

  // The authenticated email is already available locally: do not display
  // four simultaneous "loading" fields while waiting for membership data.
  if(nicknameEl) nicknameEl.textContent=(user.email||'').split('@')[0]||'用户';

  const profileResult=await profileRequest;
  const profile=profileResult.data||null;
  if(profileResult.error) console.error('读取用户资料失败',profileResult.error);

  const nickname=(profile?.nickname ? profile.nickname.trim() : '') || (user.email ? user.email.split('@')[0] : '用户');
  const role=profile?.role||'basic';
  const status=profile?.status||'active';

  if(nicknameEl) nicknameEl.textContent=nickname;
  if(nicknameInput) nicknameInput.value=nickname;
  if(roleEl) roleEl.textContent=role==='admin'?'管理员':'正在核验会员状态…';
  if(statusEl){
    statusEl.textContent=status==='active'?'正常':'已停用';
    statusEl.style.color=status==='active'?'var(--green)':'var(--red)';
  }

  const subscriptionResult=await subscriptionRequest;
  const subscriptions=subscriptionResult.data||[];
  if(subscriptionResult.error) console.error('读取会员信息失败',subscriptionResult.error);
  const activeSubscription=subscriptions.length?subscriptions[0]:null;
  if(roleEl) roleEl.textContent=role==='admin'?'管理员':activeSubscription?'Pro会员':'基础用户';
  renderMembership(activeSubscription,role);

  // Cosmetic links only: the trusted profile row already tells us which
  // navigation to show. Every admin destination verifies its own entitlement
  // and RLS; do not run an admin statistics RPC during ordinary profile load.
  if(role === 'admin' && status === 'active'){
    const drawer=$('#drawerBackdrop .drawer');
    const logoutLink=$('#logoutBtn');
    if(drawer && logoutLink){
      const shortcuts=[
        ['profileAdminNavLink','admin.html','后台管理'],
        ['profileModelRecordNavLink','model-record-test.html','模型档案']
      ];
      for(const [id,href,label] of shortcuts){
        if($('#'+id)) continue;
        const link=document.createElement('a');
        link.id=id;
        link.href=href;
        link.textContent=label;
        drawer.insertBefore(link,logoutLink);
      }
    }
  }

  const redeemForm = $('#redeemForm');
  if(redeemForm){
    redeemForm.onsubmit = async e => {
      e.preventDefault();
      const codeInput = $('#redeemCode');
      const hint = $('#redeemHint');
      const button = redeemForm.querySelector('button');
      const code = codeInput.value.trim();

      if(!code){
        alert('请输入兑换码');
        codeInput.focus();
        return;
      }

      button.disabled = true;
      button.textContent = '兑换中...';
      if(hint){
        hint.textContent = '正在验证兑换码…';
        hint.className = 'code-hint';
      }

      const { data, error } = await window.qcSupabase.rpc('redeem_membership', {
        p_code: code
      });

      button.disabled = false;
      button.textContent = '兑换';

      if(error){
        let message = '兑换失败，请检查兑换码';
        if((error.message || '').includes('INVALID_CODE')) message = '兑换码不存在';
        if((error.message || '').includes('CODE_ALREADY_USED')) message = '这个兑换码已经使用过';
        if((error.message || '').includes('NOT_AUTHENTICATED')) message = '登录状态已失效，请重新登录';
        if(hint){
          hint.textContent = message;
          hint.className = 'code-hint error';
        }
        alert(message);
        return;
      }

      codeInput.value = '';
      if(hint){
        hint.textContent = '兑换成功，会员有效期已更新。';
        hint.className = 'code-hint success';
      }

      const expiry = data && data.expires_at ? data.expires_at : null;
      renderMembership(expiry ? {plan: data.plan || 'pro', expires_at: expiry, status: 'active'} : null, 'pro');

      if(roleEl) roleEl.textContent = 'Pro会员';
      alert('兑换成功');
    };
  }

  const nicknameForm = $('#nicknameForm');
  if(nicknameForm){
    nicknameForm.onsubmit = async e => {
      e.preventDefault();
      const input = $('#nicknameInput');
      const hint = $('#nicknameHint');
      const button = nicknameForm.querySelector('button');
      const value = input.value.trim();

      if(!value){
        alert('昵称不能为空');
        input.focus();
        return;
      }

      button.disabled = true;
      button.textContent = '保存中...';

      const { data: nicknameResult, error } = await window.qcSupabase.rpc('update_my_nickname', {
        p_nickname: value
      });

      button.disabled = false;
      button.textContent = '保存昵称';

      if(error){
        let message = '昵称保存失败，请稍后重试。';
        const raw = error.message || '';
        if(raw.includes('INVALID_NICKNAME')) message = '昵称长度需要在1到30个字符之间';
        if(raw.includes('NOT_AUTHENTICATED')) message = '登录状态已失效，请重新登录';
        if(hint){
          hint.textContent = message;
          hint.className = 'code-hint error';
        }
        alert(message);
        return;
      }

      if(nicknameEl) nicknameEl.textContent = value;
      if(hint){
        hint.textContent = '昵称已保存。';
        hint.className = 'code-hint success';
      }
    };
  }

  const passwordForm = $('#passwordForm');
  if(passwordForm){
    passwordForm.onsubmit = async e => {
      e.preventDefault();

      const current = $('#currentPassword').value;
      const next = $('#newPassword').value;
      const confirmNext = $('#confirmNewPassword').value;
      const button = passwordForm.querySelector('button');
      const hint = $('#passwordHint');

      if(next.length < 8){
        alert('新密码至少需要8个字符');
        return;
      }

      if(next !== confirmNext){
        alert('两次输入的新密码不一致');
        return;
      }

      button.disabled = true;
      button.textContent = '修改中...';

      const { error: reauthError } = await window.qcSupabase.auth.signInWithPassword({
        email: user.email,
        password: current
      });

      if(reauthError){
        button.disabled = false;
        button.textContent = '修改密码';
        if(hint){
          hint.textContent = '当前密码不正确。';
          hint.className = 'code-hint error';
        }
        return;
      }

      const { error } = await window.qcSupabase.auth.updateUser({ password: next });

      button.disabled = false;
      button.textContent = '修改密码';

      if(error){
        if(hint){
          hint.textContent = '密码修改失败，请稍后重试。';
          hint.className = 'code-hint error';
        }
        alert('密码修改失败：' + error.message);
        return;
      }

      passwordForm.reset();
      if(hint){
        hint.textContent = '密码修改成功。';
        hint.className = 'code-hint success';
      }
      alert('密码修改成功');
    };
  }

  const logoutBtn = $('#logoutBtn');
  if(logoutBtn){
    logoutBtn.onclick = async e => {
      e.preventDefault();
      await window.qcSupabase.auth.signOut();
      location.href = 'login.html?v=20261029authhandoff5';
    };
  }
}

function renderMembership(subscription, role){
  const planEl = $('#membershipPlan');
  const daysEl = $('#membershipDays');
  const expiryEl = $('#membershipExpiry');
  const openContact = $('#membershipOpenContact');
  const renewContact = $('#membershipRenewContact');

  if(!planEl || !daysEl || !expiryEl) return;

  const setContactState=(state)=>{
    if(openContact) openContact.hidden = state!=='open';
    if(renewContact) renewContact.hidden = state!=='renew';
  };

  if(!subscription){
    planEl.textContent = role === 'admin' ? '管理员' : '基础用户';
    daysEl.textContent = role === 'admin' ? '拥有完整查看权限' : '未开通 Pro';
    expiryEl.textContent = role === 'admin' ? '有效期：管理员权限' : '有效期至：未开通';
    setContactState(role === 'admin' ? 'none' : 'open');
    return;
  }

  const expiry = new Date(subscription.expires_at);
  const now = new Date();
  const remainingMs = Math.max(0, expiry.getTime() - now.getTime());
  const remainingDays = Math.ceil(remainingMs / 86400000);

  planEl.textContent = (subscription.plan || 'pro').toLowerCase() === 'pro' ? 'Pro会员' : subscription.plan;
  daysEl.textContent = '剩余 ' + remainingDays + ' 天';
  expiryEl.textContent = '有效期至：' + expiry.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });

  setContactState(remainingDays <= 7 ? 'renew' : 'none');
}


document.addEventListener('DOMContentLoaded',()=>{
  setTimeout(()=>document.body.classList.remove('qc-overview-booting'),2500);
  const safe=(name,fn)=>{try{const r=fn();if(r&&typeof r.catch==='function')r.catch(e=>console.error(name,e));}catch(e){console.error(name,e);}};
  safe('drawer',()=>setupDrawer());
  if($('#recapRows') && $('#matchCards'))
    safe('legacy-index',()=>renderIndex());
  safe('jc-frontend',()=>loadJcFrontend());
  safe('jc-football',()=>loadJcFootball());
  safe('jc-detail',()=>setupJcMatchDetail());
  safe('legacy-match',()=>renderMatch());
  safe('auth',()=>setupDemoAuth());
  // Activity bookkeeping is lower priority than the first usable frame.
  // It must not compete with guest/login/fixture auth on slow iOS networks.
  const initActivity=()=>safe('last-active',()=>setupLastActiveTracking());
  if(typeof requestIdleCallback==='function')
    requestIdleCallback(initActivity,{timeout:1600});
  else setTimeout(initActivity,550);
  safe('auth-recovery',()=>setupAuthStateRecovery());
  safe('auth-nav',()=>setupAuthNav());
  safe('auth-ticker',()=>setupAuthTickerVisibility());
  safe('desktop-account-nav',()=>setupDesktopAccountNav());
  safe('football-login-bar',()=>setupFootballLoginBar());
  safe('profile',()=>setupProfile());
})
