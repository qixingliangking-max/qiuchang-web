#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fetchLeagueFixtures} from './p3-fotmob-page.mjs';

const configPath=process.argv[2];
if (!configPath) throw new Error('Usage: node scripts/p3-refresh-latest-round.mjs <league-config.json>');
const cfg=JSON.parse(fs.readFileSync(configPath));
const slug=cfg.season.replaceAll('/','-');
const oldPath=`internal-test/p3-inputs/${cfg.league_code}-${slug}.json`;
const previous=JSON.parse(fs.readFileSync(oldPath)).matches;
const identity=(date,home,away)=>`${String(date).slice(0,10)}|${home}|${away}`;
const already=new Set(previous.map(m=>identity(m.kickoff_at,m.home_team,m.away_team)));
const abandoned=new Set((cfg.confirmed_abandoned_source_match_ids||[]).map(String));
const excluded=new Set((cfg.excluded_source_match_ids||[]).map(String));
const all=(await Promise.all(cfg.fotmob_league_ids.map(id=>fetchLeagueFixtures(id,cfg.season)))).flat();
const unique=new Map();
for (const m of all) {
  if (!m.status?.finished || Date.parse(m.status.utcTime)>Date.now()) continue;
  if (abandoned.has(String(m.id)) || excluded.has(String(m.id))) continue;
  const home=cfg.team_map?.[m.home?.name],away=cfg.team_map?.[m.away?.name];
  if (!home||!away||!m.pageUrl) throw new Error(`Unmapped finished fixture ${m.id}`);
  const key=identity(m.status.utcTime,home,away);
  if (already.has(key)) continue;
  if (unique.has(key)) throw new Error(`Duplicate new fixture ${m.id}`);
  unique.set(key,{source_match_id:String(m.id),page_url:`/match/${m.id}`,match_id:`fotmob:${m.id}`,
    home_team:home,away_team:away,match_date:m.status.utcTime.slice(0,10),kickoff_at:m.status.utcTime,round:String(m.round)});
}
const matches=[...unique.values()].sort((a,b)=>a.kickoff_at.localeCompare(b.kickoff_at));
const base=`internal-test/p3-postmatch-delta/${cfg.league_code}-${slug}`;
fs.mkdirSync(path.dirname(base),{recursive:true});
const inputPath=`${base}-input.json`;
fs.writeFileSync(inputPath,JSON.stringify({league_code:cfg.league_code,season:cfg.season,competition_id:cfg.competition_id,matches},null,2));
if (!matches.length) { console.log(cfg.league_code,'NO_NEW_FINISHED');process.exit(0); }
const run=spawnSync(process.execPath,['scripts/p3-offline-collect-and-build.mjs',inputPath],{
  env:{...process.env,P3_EXTRACT_ONLY:'1',P3_EXTRACT_OUTPUT:path.resolve(`${base}-extracted.json`)},encoding:'utf8'
});
process.stdout.write(run.stdout||'');process.stderr.write(run.stderr||'');
if (run.status!==0) process.exit(run.status||1);
