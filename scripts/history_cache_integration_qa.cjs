'use strict';
const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const baseline=fs.readFileSync(path.join(root,'app.js'),'utf8');
const patch=fs.readFileSync(path.join(root,'internal-test/history-cache-phase1-candidate.txt'),'utf8');
const a=baseline.indexOf('async function qcFetchFrozenOverviewDate(dateStr){');
const b=baseline.indexOf('async function qcPrimeFrozenOverviewDates(dateList){',a);
assert.ok(a>=0&&b>a);
const candidate=baseline.slice(0,a)+patch+baseline.slice(b);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'data/overview/manifest.json'),'utf8'));
const day='2026-12-03',prev='2026-12-02';
const ids=d=>JSON.parse(fs.readFileSync(path.join(root,manifest.dates[d]),'utf8')).rows.map(m=>String(m.id)).sort();
const base='https://qcda.cn';
const configs=[
 ['desktop-chromium',chromium,{viewport:{width:1360,height:900}}],
 ['iphone-webkit',webkit,devices['iPhone 13']],
 ['android-chromium',chromium,devices['Pixel 7']]
];
async function cards(page,date){
 const expected=ids(date);
 await page.waitForFunction(expected=>{
  const actual=[...document.querySelectorAll('#jcFootballCards .jc-football-card[data-match-id]')].map(el=>el.dataset.matchId).sort();
  return JSON.stringify(actual)===JSON.stringify(expected);
 },expected,{timeout:30000});
 return expected.length;
}
async function run(){
 for(const [name,engine,opts] of configs){
  const browser=await engine.launch({headless:true});
  try{
   for(const [variant,script] of [['baseline',baseline],['candidate',candidate]]){
    const ctx=await browser.newContext({...opts,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
    try{
     // Only this test browser receives the substituted script. No server writes.
     let injected=0;
     await ctx.route(/https:\/\/qcda\.cn\/app\.js(?:\?.*)?$/,route=>{
      injected++;return route.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:script});
     });
     const page=await ctx.newPage(),errors=[],requests=[];
     page.on('pageerror',e=>errors.push(String(e)));
     page.on('request',r=>{const u=new URL(r.url());if(u.origin===base && u.pathname.startsWith('/data/overview/'))requests.push(u.pathname);});
     const check=async(url)=>{const r=await page.goto(base+url,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(r?.status(),200);};
     let t=Date.now();
     await check('/football.html?date='+day);
     const cold=await cards(page,day),coldMs=Date.now()-t;
     await page.locator('#jcFootballPrevDate').click();
     const previous=await cards(page,prev);
     await page.waitForFunction(d=>new URL(location.href).searchParams.get('date')===d,prev,{timeout:15000});
     await page.locator('#jcFootballNextDate').click();
     await cards(page,day);
     const saved=await page.evaluate(d=>{try{return Boolean(sessionStorage.getItem('qc-public-frozen-history-v1:'+d));}catch{return false;}},day);
     if(variant==='candidate')assert.equal(saved,true,'candidate cache populated');
     const start=requests.length;t=Date.now();
     await check('/football.html?date='+day);
     await cards(page,day);const warmMs=Date.now()-t;
     const repeatArchiveRequests=requests.slice(start).filter(p=>p==='/'+manifest.dates[day]).length;
     if(variant==='candidate')assert.equal(repeatArchiveRequests,0);
     // Real navigation to homepage and its existing guest access gate.
     await page.locator('header a[href="index.html"]').first().click();
     await page.waitForURL(/index\.html/,{timeout:20000});
     await page.locator('#jcLiveCards .qc-premium-gate').first().waitFor({state:'visible',timeout:30000});
     assert.ok(injected>=3,'script replaced on each full document load');
     const fatal=errors.filter(e=>!/Fetch API cannot load.*due to access control checks/i.test(e));
     assert.deepEqual(fatal,[]);
     console.log('QCDA_HISTORY_INTEGRATION='+JSON.stringify({engine:name,variant,cold,previous,coldMs,warmMs,repeatArchiveRequests,saved,guestGate:true,errors:fatal,injected}));
    }finally{await ctx.close();}
   }
  }finally{await browser.close();}
 }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
