(()=>{
  const $=(s,r=document)=>r.querySelector(s);
  const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const regionOf=c=>{
    if(['UEFA_UCL','UEFA_UEL','UEFA_UNL','AFC_ACLE'].includes(String(c.code||''))) return '洲际赛事';
    const country=String(c.country_cn||'');
    if(['英格兰','西班牙','意大利','德国','法国','荷兰','葡萄牙'].includes(country)) return '欧洲';
    if(['芬兰','瑞典','挪威'].includes(country)) return '北欧';
    if(['日本','韩国','沙特阿拉伯','澳大利亚'].includes(country) || ['SAU_PL','AUS_AL'].includes(String(c.code||''))) return '亚洲';
    if(['美国','巴西'].includes(country)) return '美洲';
    return '其他';
  };

  function cycleText(c){
    return c.season_cycle==='calendar_year'?'自然年赛季':'跨年赛季';
  }

  function fmtPct(v){
    return v==null?'—':Number(v).toFixed(1)+'%';
  }

  function fmtNum(v,d=2){
    return v==null?'—':Number(v).toFixed(d);
  }

  function pctPartition(counts){
    const nums=(counts||[]).map(v=>Math.max(0,Number(v||0)));
    const total=nums.reduce((a,b)=>a+b,0);
    if(!total) return nums.map(()=> '—');

    // Allocate tenths with the largest-remainder method so a complete
    // probability partition always displays as exactly 100.0%.
    const exact=nums.map(n=>n/total*1000);
    const units=exact.map(Math.floor);
    let left=1000-units.reduce((a,b)=>a+b,0);
    const order=exact.map((v,i)=>({i,rem:v-units[i]}))
      .sort((a,b)=>b.rem-a.rem || a.i-b.i);
    for(let k=0;k<left;k++) units[order[k%order.length].i]++;

    return units.map(u=>(u/10).toFixed(1)+'%');
  }

  function outcomePctTriplet(stat){
    return pctPartition([
      stat?.home_wins,
      stat?.draws,
      stat?.away_wins
    ]);
  }

  function latestStatsByCompetition(stats){
    const map=new Map();
    (stats||[]).forEach(s=>{
      const key=String(s.competition_id);
      const old=map.get(key);
      if(!old || String(s.season)>String(old.season)) map.set(key,s);
    });
    return map;
  }

  function cardHtml(c,stat){
    const ready=Boolean(stat&&Number(stat.matches_played)>0);
    const outcomePct=ready?outcomePctTriplet(stat):['—','—','—'];
    const kind=c.competition_label||(c.tier===1?'一级联赛':'二级联赛');
    return '<article class="qc-league-card" data-region="'+esc(regionOf(c))+'" data-comp-id="'+esc(c.id)+'">'+
      '<div class="qc-league-card-head">'+
        '<div class="qc-league-title"><strong>'+esc(c.name_cn)+'</strong><small>'+esc(c.country_cn)+' · '+esc(kind)+' · '+esc(cycleText(c))+'</small></div>'+
        '<span class="qc-league-status '+(ready?'ready':'wait')+'">'+(ready?'已有数据':'待采集')+'</span>'+
      '</div>'+
      '<div class="qc-league-core">'+
        '<div><small>已赛</small><b>'+(ready?esc(stat.matches_played):'—')+'</b></div>'+
        '<div><small>主胜</small><b>'+esc(outcomePct[0])+'</b></div>'+
        '<div><small>平局</small><b>'+esc(outcomePct[1])+'</b></div>'+
        '<div><small>客胜</small><b>'+esc(outcomePct[2])+'</b></div>'+
        '<div><small>场均进球</small><b>'+(ready?esc(fmtNum(stat.avg_total_goals)):'—')+'</b></div>'+
      '</div>'+
      '<div class="qc-league-foot"><span>'+(ready?'赛季 '+esc(stat.season):'等待补齐本赛季全部比赛')+'</span><button type="button" data-league-id="'+esc(c.id)+'">'+(ready?'查看球队':'查看档案')+'</button></div>'+
      '<section class="qc-league-detail" data-inline-detail="'+esc(c.id)+'" hidden></section>'+
    '</article>';
  }

  function goalDistributionHtml(stat){
    if(!stat) return '';
    const items=[
      ['0球',stat.goals_0],['1球',stat.goals_1],['2球',stat.goals_2],['3球',stat.goals_3],
      ['4球',stat.goals_4],['5球',stat.goals_5],['6球',stat.goals_6],['7+球',stat.goals_7_plus]
    ];
    const pcts=pctPartition(items.map(([,count])=>count));
    return '<div class="qc-league-goals">'+
      '<div class="qc-league-goals-title"><strong>总进球分布</strong><span>场次 / 占比</span></div>'+
      '<div class="qc-league-goals-grid">'+items.map(([label,count],i)=>{
        const n=Number(count||0);
        return '<div class="qc-league-goal-cell"><small>'+esc(label)+'</small><b>'+n+'场</b><em>'+pcts[i]+'</em></div>';
      }).join('')+'</div>'+
    '</div>';
  }

  function pctCount(n,d){
    return d?((Number(n||0)/Number(d))*100).toFixed(0)+'%':'—';
  }
  function countRate(n,d,showDenominator=false){
    if(n==null||d==null||Number(d)<=0) return '—';
    const count=Number(n),total=Number(d);
    return (showDenominator?count+'/'+total:count)+'场 '+pctCount(count,total);
  }

  function splitBox(title,played,wins,draws,losses,gf,ga,extra=''){
    const p=Number(played||0);
    const avgFor=p?(Number(gf||0)/p).toFixed(2):'—';
    const avgAgainst=p?(Number(ga||0)/p).toFixed(2):'—';
    return '<div class="qc-team-split">'+
      '<strong>'+esc(title)+'</strong>'+
      '<div class="qc-team-split-line"><span>场次</span><b>'+p+'</b></div>'+
      '<div class="qc-team-split-line"><span>胜/平/负</span><b>'+Number(wins||0)+'/'+Number(draws||0)+'/'+Number(losses||0)+'</b></div>'+
      '<div class="qc-team-split-line"><span>场均进球</span><b>'+avgFor+'</b></div>'+
      '<div class="qc-team-split-line"><span>场均失球</span><b>'+avgAgainst+'</b></div>'+
      (extra||'')+
    '</div>';
  }

  function teamGoalDistributionHtml(dist){
    if(!dist) return '';
    const items=[
      ['0球',dist.goals_0_count],['1球',dist.goals_1_count],['2球',dist.goals_2_count],['3球',dist.goals_3_count],
      ['4球',dist.goals_4_count],['5球',dist.goals_5_count],['6球',dist.goals_6_count],['7+球',dist.goals_7_plus_count]
    ];
    const pcts=pctPartition(items.map(([,count])=>count));
    return '<div class="qc-team-feature">'+
      '<div class="qc-team-feature-title"><strong>球队总进球分布</strong><span>球队参与比赛的全场总进球｜N='+Number(dist.sample_size||0)+'</span></div>'+
      '<div class="qc-team-goal-grid">'+items.map(([label,count],i)=>
        '<div class="qc-team-goal-item"><small>'+label+'</small><b>'+Number(count||0)+'场</b><em>'+pcts[i]+'</em></div>'
      ).join('')+'</div>'+
    '</div>';
  }

  function highFreqScoreHtml(played,rows){
    // The season archive now supplies every observed score, still ranked by
    // occurrence count; the original TOP6 table remains unchanged for models.
    const ranked=(rows||[]).slice().sort((a,b)=>Number(a.rank)-Number(b.rank));
    if(!ranked.length) return '';
    const total=Number(played||0);
    return '<div class="qc-team-score-frequency">'+
      '<div class="qc-team-score-title"><strong>赛季比分分布</strong><span>本队-对手｜全部出现比分｜N='+total+'</span></div>'+
      '<div class="qc-team-score-grid">'+ranked.map(row=>
        '<div class="qc-team-score-item"><small>TOP'+Number(row.rank)+'</small><b>'+esc(row.score_text)+'</b><em>'+Number(row.occurrences||0)+'次｜'+(row.share_pct==null?'—':Number(row.share_pct).toFixed(1)+'%')+'</em></div>'
      ).join('')+'</div>'+
    '</div>';
  }


  // Keep the original occurrence-descending ranks in all three HT/FT scopes,
  // but display all nine categories including those with zero occurrences.
  function highFreqHtftHtml(team,frequency){
    const byScope=frequency&&typeof frequency==='object'?frequency:{};
    const scopes=[['season','全赛季'],['home','主场'],['away','客场']];
    const tabs=scopes.map(([scope,label],i)=>
      '<button type="button" data-qc-htft-tab="'+scope+'" aria-pressed="'+(i===0?'true':'false')+'" class="'+(i===0?'active':'')+'">'+label+'</button>'
    ).join('');
    const panels=scopes.map(([scope,label],i)=>{
      const all=Array.isArray(byScope[scope])?byScope[scope]:[];
      const top=all.slice().sort((a,b)=>Number(a.rank||99)-Number(b.rank||99));
      const count=Number(all[0]?.sample_size||0);
      const meta=label+'有效样本 N='+count+(count>0&&count<10?' · 小样本，仅供参考':'');
      return '<div class="qc-team-htft-panel" data-qc-htft-panel="'+scope+'"'+(i?' hidden':'')+'>'+
        '<div class="qc-team-htft-meta">'+esc(meta)+'</div>'+
        (top.length?
          '<div class="qc-team-score-grid">'+top.map(row=>
            '<div class="qc-team-score-item"><small>TOP'+Number(row.rank)+'</small><b>'+esc(row.path)+'</b><em>'+Number(row.occurrences||0)+'次｜'+fmtPct(row.share_pct)+'</em></div>'
          ).join('')+'</div>'
          :'<div class="qc-team-htft-empty">暂无已核验的半全场样本</div>')+
      '</div>';
    }).join('');
    return '<div class="qc-team-score-frequency qc-team-htft-frequency" data-qc-htft-root>'+
      '<div class="qc-team-score-title"><strong>半全场九形态分布</strong><span>本队视角｜出现次数降序排列</span></div>'+
      '<div class="qc-team-htft-tabs" role="group" aria-label="'+esc(team?.team_name||'球队')+'半全场统计范围">'+tabs+'</div>'+
      panels+
    '</div>';
  }

  function wireTeamHtftScopes(detail){
    detail.querySelectorAll('[data-qc-htft-tab]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const host=btn.closest('[data-qc-htft-root]');
        if(!host) return;
        const selected=btn.dataset.qcHtftTab;
        host.querySelectorAll('[data-qc-htft-tab]').forEach(tab=>{
          const active=tab.dataset.qcHtftTab===selected;
          tab.classList.toggle('active',active);
          tab.setAttribute('aria-pressed',String(active));
        });
        host.querySelectorAll('[data-qc-htft-panel]').forEach(panel=>{
          panel.hidden=panel.dataset.qcHtftPanel!==selected;
        });
      });
    });
  }

  function teamRecentMatchesHtml(teamName,matches,leagueName){
    const rows=(matches||[])
      .filter(m=>m.home_team_name===teamName || m.away_team_name===teamName)
      .sort((a,b)=>String(b.match_date||'').localeCompare(String(a.match_date||'')))
      .slice(0,5);
    if(!rows.length) return '';
    return '<div class="qc-team-feature">'+
      '<div class="qc-team-feature-title"><strong>最近比赛</strong><span>最近5场｜保留真实主客比分顺序</span></div>'+
      '<div class="qc-team-recent-list">'+rows.map(m=>{
        const isHome=m.home_team_name===teamName;
        const opponent=isHome?m.away_team_name:m.home_team_name;
        const venue=isHome?'主':'客';
        const score=esc(m.home_team_name)+' '+Number(m.ft_home)+'-'+Number(m.ft_away)+' '+esc(m.away_team_name);
        return '<div class="qc-team-recent-row"><span>'+esc(String(m.match_date||'').slice(5).replace('-','/'))+'</span><span class="qc-team-recent-league">'+esc(leagueName||'—')+'</span><b>'+esc(opponent)+'</b><span>'+venue+'</span><span>'+score+'</span></div>';
      }).join('')+'</div>'+
    '</div>';
  }

  function teamDetailHtml(t,recentMap,goalDist,scoreRows,htftRows,matchRows,leagueName){
    const r5=recentMap.get('5')||null;
    const r10=recentMap.get('10')||null;
    const overallExtra=
      '<div class="qc-team-split-line"><span>本队进球</span><b>'+esc(countRate(t.scoring_matches,t.played))+'</b></div>'+
      '<div class="qc-team-split-line"><span>零封</span><b>'+esc(countRate(t.clean_sheets,t.played))+'</b></div>'+
      '<div class="qc-team-split-line"><span>双方进球</span><b>'+esc(countRate(t.btts_matches,t.played))+'</b></div>';
    const homeExtra=
      '<div class="qc-team-split-line"><span>主场进球</span><b>'+esc(countRate(t.home_scoring_matches,t.home_played,true))+'</b></div>'+
      '<div class="qc-team-split-line"><span>主场零封</span><b>'+esc(countRate(t.home_clean_sheets,t.home_played,true))+'</b></div>'+
      '<div class="qc-team-split-line"><span>双方进球</span><b>'+esc(countRate(t.home_btts_matches,t.home_played,true))+'</b></div>';
    const awayExtra=
      '<div class="qc-team-split-line"><span>客场进球</span><b>'+esc(countRate(t.away_scoring_matches,t.away_played,true))+'</b></div>'+
      '<div class="qc-team-split-line"><span>客场零封</span><b>'+esc(countRate(t.away_clean_sheets,t.away_played,true))+'</b></div>'+
      '<div class="qc-team-split-line"><span>双方进球</span><b>'+esc(countRate(t.away_btts_matches,t.away_played,true))+'</b></div>';
    const recentBox=(label,r)=>{
      if(!r) return splitBox(label,0,0,0,0,0,0);
      const extra=
        '<div class="qc-team-split-line"><span>零封</span><b>'+esc(countRate(r.clean_sheets,r.played))+'</b></div>'+
        '<div class="qc-team-split-line"><span>双方进球</span><b>'+esc(countRate(r.btts_matches,r.played))+'</b></div>'+
        '<div class="qc-team-split-line"><span>3+球</span><b>'+pctCount(r.over_25_matches,r.played)+'</b></div>';
      return splitBox(label+(Number(r.played)<Number(r.window_size)?'（'+r.played+'场）':''),r.played,r.wins,r.draws,r.losses,r.goals_for,r.goals_against,extra);
    };
    const recentCards=
      recentBox('近5场',r5)+
      (Number(t.played)>10?recentBox('近10场',r10):'');
    return '<div class="qc-team-detail-title"><strong>'+esc(t.team_name)+'｜详细档案</strong><span>点击球队再次收起</span></div>'+
      '<div class="qc-team-detail-grid">'+
        splitBox('赛季总体',t.played,t.wins,t.draws,t.losses,t.goals_for,t.goals_against,overallExtra)+
        splitBox('主场',t.home_played,t.home_wins,t.home_draws,t.home_losses,t.home_goals_for,t.home_goals_against,homeExtra)+
        splitBox('客场',t.away_played,t.away_wins,t.away_draws,t.away_losses,t.away_goals_for,t.away_goals_against,awayExtra)+
        recentCards+
      '</div>'+
      teamGoalDistributionHtml(goalDist)+
      highFreqScoreHtml(t.played,scoreRows)+
       highFreqHtftHtml(t,htftRows)+
      teamRecentMatchesHtml(t.team_name,matchRows,leagueName)+
      '<div class="qc-team-detail-foot"><span>赛季基线</span><span>主客场拆分</span><span>近5'+(Number(t.played)>10?'/10':'')+'</span><span>0–7+</span><span>全部比分</span><span>半全场9形态</span><span>最近比赛</span></div>';
  }

  function p2ScopeLabel(scope){
    return ({season:'赛季',home:'主场',away:'客场',last5:'近5',last10:'近10'})[scope]||scope;
  }

  function p2Num(v,d=2){
    return v==null?'—':Number(v).toFixed(d);
  }

  function p2Signed(v,d=2){
    if(v==null) return '—';
    const n=Number(v);
    return (n>0?'+':'')+n.toFixed(d);
  }

  function p2Wdl(w,d,l){
    return Number(w||0)+'/'+Number(d||0)+'/'+Number(l||0);
  }

  function p2ScopeHtml(scope,row){
    if(!row) return '';
    return '<div class="qc-p2-card">'+
      '<div class="qc-p2-card-title"><strong>'+esc(p2ScopeLabel(scope))+'</strong><span>N='+Number(row.sample_size||0)+'</span></div>'+
      '<div class="qc-p2-row"><span>xG / xGA</span><b>'+p2Num(row.xg_for_avg)+' / '+p2Num(row.xg_against_avg)+'</b></div>'+
      '<div class="qc-p2-row"><span>G-xG 总 / 场均</span><b>'+p2Signed(row.g_minus_xg_total)+' / '+p2Signed(row.g_minus_xg_per_match)+'</b></div>'+
      '<div class="qc-p2-row"><span>GA-xGA 总 / 场均</span><b>'+p2Signed(row.ga_minus_xga_total)+' / '+p2Signed(row.ga_minus_xga_per_match)+'</b></div>'+
      '<div class="qc-p2-row"><span>射门 / 射正</span><b>'+p2Num(row.shots_avg,1)+' / '+p2Num(row.shots_on_target_avg,1)+'</b></div>'+
      '<div class="qc-p2-row"><span>射正率 / 转化率</span><b>'+p2Num(row.shot_on_target_rate_pct,1)+'% / '+p2Num(row.goal_conversion_rate_pct,1)+'%</b></div>'+
      '<div class="qc-p2-row"><span>上半场 进/失</span><b>'+Number(row.first_half_goals_for||0)+' / '+Number(row.first_half_goals_against||0)+'</b></div>'+
      '<div class="qc-p2-row"><span>下半场 进/失</span><b>'+Number(row.second_half_goals_for||0)+' / '+Number(row.second_half_goals_against||0)+'</b></div>'+
      '<div class="qc-p2-row"><span>HT 领先/平/落后</span><b>'+Number(row.ht_lead_count||0)+'/'+Number(row.ht_draw_count||0)+'/'+Number(row.ht_trail_count||0)+'</b></div>'+
      '<div class="qc-p2-row"><span>先得分 / 先失球</span><b>'+Number(row.first_goal_count||0)+' / '+Number(row.first_concede_count||0)+'</b></div>'+
      '<div class="qc-p2-row"><span>先得分后 胜/平/负</span><b>'+p2Wdl(row.first_goal_final_win,row.first_goal_final_draw,row.first_goal_final_loss)+'</b></div>'+
      '<div class="qc-p2-row"><span>领先过后 胜/平/负</span><b>'+p2Wdl(row.led_any_final_win,row.led_any_final_draw,row.led_any_final_loss)+'</b></div>'+
      '<div class="qc-p2-row"><span>落后过后 胜/平/负</span><b>'+p2Wdl(row.trailed_any_final_win,row.trailed_any_final_draw,row.trailed_any_final_loss)+'</b></div>'+
      '<div class="qc-p2-coverage">覆盖率 xG '+p2Num(row.xg_coverage_pct,0)+'% · 射门 '+p2Num(row.shots_coverage_pct,0)+'% · 路径 '+p2Num(row.events_coverage_pct,0)+'%</div>'+
    '</div>';
  }

  function p2HtmlFromSnapshot(team,comp){
    const scopes=team?.p2||{};
    const meta=team?.p2_meta||{};
    const order=['season','home','away','last5','last10'];
    const available=order.filter(k=>scopes[k]);
    if(!available.length || meta.status!=='P2_VALID'){
      return '<div class="qc-p2-empty">P2快照暂未生成。</div>';
    }
    return '<section class="qc-p2-wrap">'+
      '<div class="qc-p2-head"><div><strong>P2｜比赛质量＋状态路径</strong><span>'+esc(comp?.name_cn||'联赛档案')+'</span><span>P2_VALID</span></div><em>与P1同批快照</em></div>'+
      '<div class="qc-p2-grid">'+available.map(k=>p2ScopeHtml(k,scopes[k])).join('')+'</div>'+
    '</section>';
  }

  function teamHtml(t){
    const points=3*Number(t.wins)+Number(t.draws);
    return '<div class="qc-league-team-item" data-team-item="'+esc(t.team_name)+'">'+
      '<button type="button" class="qc-league-team-row" data-team-name="'+esc(t.team_name)+'">'+
        '<div>'+esc(t.team_name)+'</div>'+
        '<div><small>场次</small>'+esc(t.played)+'</div>'+
        '<div><small>胜</small>'+esc(t.wins)+'</div>'+
        '<div><small>平</small>'+esc(t.draws)+'</div>'+
        '<div><small>负</small>'+esc(t.losses)+'</div>'+
        '<div><small>进球</small>'+esc(t.goals_for==null?'—':t.goals_for)+'</div>'+
        '<div><small>失球</small>'+esc(t.goals_against==null?'—':t.goals_against)+'</div>'+
        '<div class="qc-league-points"><small>积分</small>'+esc(points)+'</div>'+
      '</button>'+
      '<div class="qc-team-detail" data-team-detail="'+esc(t.team_name)+'" hidden></div>'+
    '</div>';
  }

  function stagingLayerHtml(kind,title,subtitle,bodyHtml){
    return '<button type="button" class="qc-layer-toggle" data-qc-layer-toggle="'+esc(kind)+'" aria-expanded="false">'+
      '<span class="qc-layer-toggle-inner">'+
        '<span class="qc-layer-toggle-copy"><strong>'+esc(title)+'</strong><span>'+esc(subtitle)+'</span></span>'+
        '<span class="qc-layer-toggle-action"><span class="qc-layer-status" data-qc-layer-action-text>点击查看</span><span class="qc-layer-chevron">›</span></span>'+
      '</span>'+
    '</button>'+
    '<div class="qc-layer-body" data-qc-layer-body="'+esc(kind)+'" hidden>'+bodyHtml+'</div>';
  }

  function wireStagingLayers(detail){
    Array.from(detail.querySelectorAll('[data-qc-layer-toggle]')).forEach(btn=>{
      btn.addEventListener('click',()=>{
        const key=String(btn.dataset.qcLayerToggle||'');
        const body=detail.querySelector('[data-qc-layer-body="'+key+'"]');
        if(!body) return;
        const open=btn.getAttribute('aria-expanded')==='true';
        btn.setAttribute('aria-expanded',open?'false':'true');
        body.hidden=open;
        const actionText=btn.querySelector('[data-qc-layer-action-text]');
        if(actionText) actionText.textContent=open?'点击查看':'收起';
        if(!open && key==='p3'){
          const host=body.querySelector('[data-p3-host]');
          if(host && window.QCP3) window.QCP3.load(host);
        }
        if(!open && key==='p4'){
          const host=body.querySelector('[data-p4-host]');
          if(host && window.QCP4) window.QCP4.load(host);
        }
      });
    });
  }

  const leagueSnapshotCache=new Map();

  async function fetchLeagueSnapshot(comp,stat){
    const key=String(comp.id)+'|'+String(stat?.season||'');
    if(leagueSnapshotCache.has(key)) return leagueSnapshotCache.get(key);

    const promise=window.qcSupabase
      .from('league_archive_snapshots')
      .select('payload,generated_at')
      .eq('competition_id',comp.id)
      .eq('season',stat.season)
      .eq('is_current',true)
      .limit(1)
      .then(result=>{
        if(result.error) throw result.error;
        const row=(result.data||[])[0];
        if(!row?.payload) throw new Error('联赛快照不存在');
        return {payload:row.payload,generated_at:row.generated_at};
      })
      .catch(error=>{
        leagueSnapshotCache.delete(key);
        throw error;
      });

    leagueSnapshotCache.set(key,promise);
    return promise;
  }

  async function showDetail(comp,stat){
    const card=$$('.qc-league-card').find(x=>String(x.dataset.compId||'')===String(comp.id));
    const box=card?.querySelector('[data-inline-detail]');
    if(!card||!box) return;

    const alreadyOpen=!box.hidden;
    $$('.qc-league-card.is-open').forEach(other=>{
      if(other!==card){
        other.classList.remove('is-open');
        const otherBox=other.querySelector('[data-inline-detail]');
        if(otherBox) otherBox.hidden=true;
      }
    });

    if(alreadyOpen){
      card.classList.remove('is-open');
      box.hidden=true;
      return;
    }

    card.classList.add('is-open');
    box.hidden=false;
    box.innerHTML='<div class="qc-league-detail-head"><strong>'+esc(comp.name_cn)+'｜球队赛季数据</strong><button class="qc-league-detail-close" type="button">收起</button></div><div class="qc-league-empty">正在读取联赛快照…</div>';
    $('.qc-league-detail-close',box).onclick=()=>{
      card.classList.remove('is-open');
      box.hidden=true;
    };

    if(!stat){
      box.innerHTML='<div class="qc-league-detail-head"><strong>'+esc(comp.name_cn)+'｜球队赛季数据</strong><button class="qc-league-detail-close" type="button">收起</button></div><div class="qc-league-empty">这个联赛还没有生成赛季快照。</div>';
      $('.qc-league-detail-close',box).onclick=()=>{
        card.classList.remove('is-open');
        box.hidden=true;
      };
      return;
    }

    let snapshot,timeoutId;
    try{
      snapshot=await Promise.race([
        fetchLeagueSnapshot(comp,stat),
        new Promise((_,reject)=>{
          timeoutId=setTimeout(()=>reject(new Error('联赛快照响应超时，请重新展开重试')),11000);
        })
      ]);
    }catch(error){
      // A stuck promise must not poison the cache for the next attempt.
      leagueSnapshotCache.delete(String(comp.id)+'|'+String(stat?.season||''));

      console.error('联赛快照读取失败',comp.code,error);
      if(box.hidden || !card.classList.contains('is-open')) return;
      box.innerHTML='<div class="qc-league-detail-head"><strong>'+esc(comp.name_cn)+'｜球队赛季数据</strong><button class="qc-league-detail-close" type="button">收起</button></div><div class="qc-league-empty">联赛快照读取失败，请稍后刷新。</div>';
      $('.qc-league-detail-close',box).onclick=()=>{
        card.classList.remove('is-open');
        box.hidden=true;
      };
      return;
    }

    finally{
      clearTimeout(timeoutId);
    }
    if(box.hidden || !card.classList.contains('is-open')) return;

    const payload=snapshot.payload||{};
    const leagueStat=payload.stat||stat;
    const data=Array.isArray(payload.teams)?payload.teams:[];

    box.innerHTML='<div class="qc-league-detail-head"><strong>'+esc(comp.name_cn)+'｜'+esc(stat.season)+'球队数据</strong><button class="qc-league-detail-close" type="button">收起</button></div>'+
      goalDistributionHtml(leagueStat)+
      (data.length?'<div class="qc-league-team-list">'+data.map(teamHtml).join('')+'</div>':'<div class="qc-league-empty">暂时还没有球队统计。</div>');
    $('.qc-league-detail-close',box).onclick=()=>{
      card.classList.remove('is-open');
      box.hidden=true;
    };

    $$('.qc-league-team-row',box).forEach(btn=>{
      btn.onclick=()=>{
        const teamName=String(btn.dataset.teamName||'');
        const item=btn.closest('.qc-league-team-item');
        const detail=item?.querySelector('.qc-team-detail');
        if(!item||!detail) return;
        const wasOpen=!detail.hidden;

        $$('.qc-league-team-item.is-open',box).forEach(other=>{
          if(other!==item){
            other.classList.remove('is-open');
            const otherDetail=other.querySelector('.qc-team-detail');
            if(otherDetail) otherDetail.hidden=true;
          }
        });

        if(wasOpen){
          item.classList.remove('is-open');
          detail.hidden=true;
          return;
        }

        const team=data.find(x=>String(x.team_name)===teamName);
        if(!team) return;

        const recentMap=new Map();
        if(team.recent?.['5']) recentMap.set('5',team.recent['5']);
        if(team.recent?.['10']) recentMap.set('10',team.recent['10']);

        item.classList.add('is-open');
        detail.hidden=false;

        const p1Html=teamDetailHtml(
          team,
          recentMap,
          team.goal_distribution||null,
          Array.isArray(team.score_distribution_all)?team.score_distribution_all:(Array.isArray(team.score_frequency)?team.score_frequency:[]),
           team.htft_frequency||{},
          Array.isArray(team.recent_matches)?team.recent_matches:[],
          comp.name_cn
        );

        const p2Markup=p2HtmlFromSnapshot(team,comp);
        const p3Available=Boolean(window.QCP3 && window.QCP3.status(comp.code,stat.season)==='P3_VALID');
        detail.innerHTML=p1Html+
          stagingLayerHtml(
            'p2',
            'P2｜比赛质量＋状态路径',
            '比赛质量与状态路径｜点击展开',
            p2Markup||'<div class="qc-p2-empty">当前没有可展示的P2数据。</div>'
          )+
          (p3Available?stagingLayerHtml(
            'p3',
            'P3｜阵容结构＋球员影响',
            window.QCP3.subtitle(comp.code,stat.season),
            window.QCP3.hostHtml(comp,teamName,stat.season)
          ):'')+
          (window.QCP4?stagingLayerHtml(
            'p4',
            'P4｜球队综合评级（影子参考）',
            '27联赛评级｜仅Pro可读｜不参与正式预测',
            window.QCP4.hostHtml(comp,teamName,stat.season)
          ):'');
        wireStagingLayers(detail);
         wireTeamHtftScopes(detail);
      };
    });
  }

  async function setup(expectedEpoch,initialRows){
    const root=$('#leagueRecordRoot');
    const valid=()=>!window.qcLeagueGateManaged ||
      (window.qcLeagueVerifiedAccess?.()===true &&
       window.qcLeagueGateEpoch?.()===expectedEpoch);
    if(!root || !valid()) return;
    try{
      if(!window.qcSupabase) throw new Error('数据连接未就绪');
      // The lightweight league-entry.js has already read the session and
      // confirmed Pro access. Never re-run auth.getSession and the Pro RPC
      // after loading this bundle; it recreates the very wait we removed.
      // Any direct/legacy standalone usage still verifies both normally.
      const managed=window.qcLeagueGateManaged===true;
      if(!valid()) return;
      if(!managed){
        const authPromise=window.qcSupabase.auth.getSession();
        const {data:authData,error:authError}=await authPromise;
        if(authError) throw authError;
        if(!authData?.session){
          root.innerHTML='<div class="qc-league-gate"><h2>请先登录</h2><p>登录后可查看联赛档案。</p><a href="login.html?next='+encodeURIComponent(location.pathname)+'">立即登录</a></div>';
          return;
        }
      }
      // RLS still independently enforces the Pro entitlement on this table.
      // Managed entry already received the server-authorized directory.
      // Standalone legacy entry retains its existing protected read.
      const snapRes=managed&&Array.isArray(initialRows)?{data:initialRows,error:null}:await window.qcSupabase
        .from('league_archive_snapshots')
        .select('competition_id,season,code,name_cn,name_en,country_cn,tier,season_cycle,priority,matches_played,total_goals,avg_total_goals,home_wins,draws,away_wins,generated_at')
        .eq('is_current',true)
        .order('priority',{ascending:true})
        .order('name_cn',{ascending:true});
      if(!valid()) return;
      if(!managed){
        const proRes=await window.qcSupabase.rpc('has_active_pro_access');
        if(proRes.error) throw proRes.error;
        if(proRes.data!==true){
          root.innerHTML='<div class="qc-league-gate"><h2>联赛档案暂未开放</h2><p>当前账号没有联赛档案访问权限。</p></div>';
          return;
        }
      }
      if(snapRes.error) throw snapRes.error;

      leagueSnapshotCache.clear();
      const rows=(snapRes.data||[]).slice().sort((a,b)=>{
        const au=['UEFA_UCL','UEFA_UEL','UEFA_UNL'].includes(a.code)?0:1;
        const bu=['UEFA_UCL','UEFA_UEL','UEFA_UNL'].includes(b.code)?0:1;
        return au-bu || Number(a.priority||999)-Number(b.priority||999) || String(a.name_cn||'').localeCompare(String(b.name_cn||''));
      });
      const comps=rows.map(r=>({
        id:r.competition_id,
        code:r.code,
        name_cn:r.name_cn,
        name_en:r.name_en,
        country_cn:r.country_cn,
        tier:r.tier,
        season_cycle:r.season_cycle,
        priority:r.priority,
        competition_label:r.code==='UEFA_UNL'?'国家队赛事':(['UEFA_UCL','UEFA_UEL'].includes(r.code)?'俱乐部赛事':null)
      }));
      const latest=new Map(rows.map(r=>[String(r.competition_id),{
        competition_id:r.competition_id,
        season:r.season,
        matches_played:r.matches_played,
        total_goals:r.total_goals,
        avg_total_goals:r.avg_total_goals,
        home_wins:r.home_wins,
        draws:r.draws,
        away_wins:r.away_wins,
        generated_at:r.generated_at
      }]));
      const readyCount=rows.filter(r=>Number(r.matches_played||0)>0).length;


      const regions=['全部','洲际赛事','欧洲','北欧','亚洲','美洲'];
      if(!valid()) return;
      root.innerHTML=
        '<div class="qc-league-toolbar">'+
          '<div class="qc-league-region-tabs">'+regions.map((x,i)=>'<button type="button" data-region="'+x+'" class="'+(i===0?'active':'')+'">'+x+'</button>').join('')+'</div>'+
        '</div>'+
        '<div class="qc-league-grid">'+comps.map(c=>cardHtml(c,latest.get(String(c.id)))).join('')+'</div>';

      $$('.qc-league-region-tabs button',root).forEach(btn=>{
        btn.onclick=()=>{
          $$('.qc-league-region-tabs button',root).forEach(x=>x.classList.toggle('active',x===btn));
          const region=btn.dataset.region;
          $$('.qc-league-card',root).forEach(card=>{
            card.hidden=region!=='全部'&&card.dataset.region!==region;
          });
        };
      });

      $$('[data-league-id]',root).forEach(btn=>{
        btn.onclick=()=>{
          const comp=comps.find(c=>String(c.id)===String(btn.dataset.leagueId));
          if(comp) showDetail(comp,latest.get(String(comp.id))||null);
        };
      });
    }catch(err){
      if(!valid()) return;
      console.error('联赛档案读取失败',err);
      root.innerHTML='<div class="qc-league-gate"><h2>联赛档案读取失败</h2><p>'+esc(err?.message||'请稍后刷新')+'</p></div>';
    }
  }

  // The fast league entry invokes this for every newly verified Pro epoch.
  // Do not auto-run in managed mode: that caused duplicate or stale fetches
  // during logout/login while this bundle was already loaded in memory.
  window.qcLeagueArchiveStart=setup;
  if(!window.qcLeagueGateManaged){
    if(document.readyState==='loading')
      document.addEventListener('DOMContentLoaded',()=>setup(),{once:true});
    else setup();
  }
})();