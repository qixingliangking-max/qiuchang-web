'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
const patch=fs.readFileSync(path.join(root,'internal-test/history-cache-phase1-candidate.txt'),'utf8');
const begin=source.indexOf('async function qcFetchFrozenOverviewDate(dateStr){');
const end=source.indexOf('async function qcPrimeFrozenOverviewDates(dateList){',begin);
assert.ok(begin>=0 && end>begin);
const candidate=source.slice(0,begin)+patch+source.slice(end);
new vm.Script(candidate,{filename:'app.candidate.js'});
const a=candidate.indexOf('const qcJcDateRowsCache=new Map();');
const b=candidate.indexOf('function qcPrepareProOverviewRows(',a);
assert.ok(a>=0&&b>a);
const historyStart=candidate.indexOf('function qcPrepareHistoryOverviewRows(record){');
const historyEnd=candidate.indexOf('async function jcFetchDateRows(',historyStart);
assert.ok(historyStart>=0&&historyEnd>historyStart);
const fragment=candidate.slice(a,b)+candidate.slice(historyStart,historyEnd);
const day='2026-12-03',file=v=>'data/overview/'+day+'.history.v'+v+'.json';
function data(v=2){
  return {business_date:day,version:v,frozen:true,is_final:true,archived_for_browsing:true,match_count:2,finished_count:2,
    rows:[1,2].map(id=>({id:String(id),business_date:day,finished:true,jc_model_outputs:[],jc_market_snapshots:[]}))};
}
function storage(){
 const m=new Map();return {get length(){return m.size},key(i){return [...m.keys()][i]||null},
 getItem(k){return m.get(k)??null},setItem(k,v){m.set(k,String(v))},removeItem(k){m.delete(k)}};
}
function boot({store=storage(),payload=data(),version=2,missing=false,fail=false}={}){
 const calls=[];
 const db={from(name){calls.push('db:'+name);throw Error('unexpected DB query')}};
 const ctx={window:{qcSupabase:db},sessionStorage:store,localStorage:storage(),console:{warn(){}},
  jcScoreInfo:m=>({finished:m.finished}),fetch:async url=>{
    calls.push(url);
    if(url==='data/overview/manifest.json')return {ok:true,json:async()=>({dates:missing?{}:{[day]:file(version)}})};
    if(fail)return {ok:false,status:503};
    return {ok:true,json:async()=>JSON.parse(JSON.stringify(payload))};
  }};
 vm.createContext(ctx);vm.runInContext(fragment,ctx);
 return {store,calls,read:()=>vm.runInContext('qcFetchFrozenOverviewDate('+JSON.stringify(day)+')',ctx),
 history:()=>vm.runInContext('qcFetchHistoryOverviewDate('+JSON.stringify(day)+')',ctx)};
}
test('cold read and cross-page cache hit: new page checks manifest, not file or DB',async()=>{
 const x=boot();assert.equal((await x.history()).historyFinal,true);
 assert.equal(x.calls.filter(v=>v===file(2)).length,1);
 const y=boot({store:x.store});assert.equal((await y.history()).data.length,2);
 assert.deepEqual(y.calls,['data/overview/manifest.json']);
});
test('version change invalidates previous payload; manifest remains authoritative',async()=>{
 const x=boot();await x.read();
 const y=boot({store:x.store,version:3,payload:data(3)});await y.read();
 assert.deepEqual(y.calls,['data/overview/manifest.json',file(3)]);
});
test('concurrent cold callers share one fetch',async()=>{
 const x=boot();await Promise.all([x.read(),x.read(),x.read()]);
 assert.equal(x.calls.filter(v=>v===file(2)).length,1);
});
test('partial, wrong date, duplicate IDs, wrong version, unfinished or unarchived rows never persist',async()=>{
 const variants=[
  p=>{p.is_final=false},p=>{p.rows[0].business_date='2026-12-02'},
  p=>{p.rows[1].id=p.rows[0].id},p=>{p.version=1},
  p=>{p.rows[0].finished=false},p=>{p.archived_for_browsing=false},
  p=>{p.finished_count=1},p=>{p.match_count=3}
 ];
 for(const edit of variants){const p=data();edit(p);const x=boot({payload:p});await x.read();assert.equal(x.store.length,0);}
});
test('removed manifest date does not reuse old stored entry',async()=>{
 const x=boot();await x.read();
 const y=boot({store:x.store,missing:true});assert.equal(await y.read(),null);
 assert.deepEqual(y.calls,['data/overview/manifest.json']);
});
test('corrupted session cache and storage denial keep network fallback',async()=>{
 const x=boot();await x.read();x.store.setItem('qc-public-frozen-history-v1:'+day,'bad json');
 const y=boot({store:x.store});assert.equal((await y.read()).data.length,2);
 const denied={getItem(){throw Error('denied')},get length(){throw Error('denied')}};
 const z=boot({store:denied});assert.equal((await z.read()).data.length,2);
});
test('static HTTP failure returns original fallback signal',async()=>{
 const x=boot({fail:true});assert.equal(await x.read(),null);assert.equal(x.store.length,0);
});
test('actual recent archive schema and frozen version match',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'data/overview/manifest.json'),'utf8'));
 for(const d of ['2026-12-03','2026-12-02','2026-12-01','2026-11-30','2026-11-29','2026-11-28']){
  const f=manifest.dates[d],p=JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
  assert.equal(p.business_date,d);assert.equal(p.is_final,true);
  assert.equal(p.match_count,p.finished_count);assert.equal(p.rows.length,p.match_count);
  assert.equal(new Set(p.rows.map(m=>m.id)).size,p.match_count);
  assert.equal(Number(f.match(/\.history\.v(\d+)\.json$/)[1]),p.version);
 }
});
