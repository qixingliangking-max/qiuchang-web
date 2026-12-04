'use strict';
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'app.js'),'utf8');
const patch=fs.readFileSync(path.join(root,'internal-test/history-cache-phase1-candidate.txt'),'utf8');
const begin=source.indexOf('async function qcFetchFrozenOverviewDate(dateStr){');
const end=source.indexOf('async function qcPrimeFrozenOverviewDates(dateList){',begin);
assert.ok(begin>=0 && end>begin);
const changed=source.slice(0,begin)+patch+source.slice(end);
const fragment=s=>{
 const a=s.indexOf('const qcJcDateRowsCache=new Map();'),b=s.indexOf('function qcPrepareProOverviewRows(',a);
 assert.ok(a>=0&&b>a);return s.slice(a,b);
};
const day='2026-12-03';
const manifest=JSON.parse(fs.readFileSync(path.join(root,'data/overview/manifest.json'),'utf8'));
const archive=manifest.dates[day];
const expected=JSON.parse(fs.readFileSync(path.join(root,archive),'utf8'));
const calls=[];
let delayMs=120;
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const p=url.pathname;
 res.setHeader('Cache-Control','no-store');
 if(p==='/baseline.html'||p==='/candidate.html'){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><html><body><main id="result"></main><script src="/'+(p==='/candidate.html'?'candidate':'baseline')+'.js"></script></body></html>');return;
 }
 if(p==='/baseline.js'||p==='/candidate.js'){
  res.setHeader('Content-Type','application/javascript; charset=utf-8');
  // Use the production archive reader; no auth, private data, or live DB.
  // This test isolates the archived reader and uses official archived status.
  res.end('function jcScoreInfo(m){return {finished:/(?:已结束|完赛|已完成|finished|final)/i.test(String(m?.raw?.matchStatusName||m?.match_status||""))};}\n'+fragment(p==='/candidate.js'?changed:source));return;
 }
 if(p==='/data/overview/manifest.json'||p==='/'+archive){
  calls.push(p);
  const body=fs.readFileSync(path.join(root,p.slice(1)));
  res.setHeader('Content-Type','application/json');
  // Network delay is controlled; deliberately disable HTTP cache to isolate
  // extra requests saved by the candidate. Not a production latency claim.
  setTimeout(()=>res.end(body),delayMs);return;
 }
 res.statusCode=404;res.end();
});
const run=async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const configs=[
  ['desktop-chromium',chromium,{viewport:{width:1360,height:900}}],
  ['iphone-webkit',webkit,devices['iPhone 13']],
  ['android-chromium',chromium,devices['Pixel 7']]
 ];
 try{
  for(const [name,engine,opts] of configs){
   const browser=await engine.launch({headless:true});
   try{
    const out={};
    for(const variant of ['baseline','candidate']){
     const context=await browser.newContext(opts);
     const page=await context.newPage();
     const errors=[];
     page.on('pageerror',e=>errors.push(String(e)));
     await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
     const samples=[];
     for(let i=0;i<4;i++){
      await page.goto(base+'/'+variant+'.html',{waitUntil:'load'});
      const from=calls.length;
      const result=await page.evaluate(async day=>{
       const t=performance.now();
       const r=await qcFetchFrozenOverviewDate(day);
       document.querySelector('#result').textContent=String(r?.data?.length||0);
       return {ms:Math.round(performance.now()-t),rows:r?.data?.length,final:r?.historyFinal,
        ids:r?.data?.map(m=>m.id)};
      },day);
      assert.equal(result.rows,expected.match_count);assert.equal(result.final,true);
      assert.deepEqual(result.ids,expected.rows.map(m=>m.id));
      assert.equal(calls.slice(from).filter(p=>p==='/'+archive).length,variant==='candidate'&&i>0?0:1);
      assert.equal(calls.slice(from).filter(p=>p==='/data/overview/manifest.json').length,1);
      samples.push({ms:result.ms,archiveRequests:calls.slice(from).filter(p=>p==='/'+archive).length});
     }
     assert.deepEqual(errors,[]);
     out[variant]=samples;
     await context.close();
    }
    const median=a=>a.map(x=>x.ms).sort((a,b)=>a-b)[1];
    console.log('QCDA_HISTORY_CACHE_BROWSER='+JSON.stringify({engine:name,delayMs,baseline:out.baseline,candidate:out.candidate,baselineWarmMedianMs:median(out.baseline.slice(1)),candidateWarmMedianMs:median(out.candidate.slice(1))}));
   }finally{await browser.close();}
  }
 }finally{server.close();}
};
run().catch(e=>{console.error(e);server.close();process.exitCode=1;});
