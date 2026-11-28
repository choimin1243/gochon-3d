import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {launchBrowser} from './browser.mjs';
const url=process.env.BASE_URL||'https://choimin1243.github.io/gochon-3d/';
const browser=await launchBrowser();const result={url,date:new Date().toISOString(),errors:[],httpFailures:[],checks:[]};
try{
  const context=await browser.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1}),page=await context.newPage();
  page.on('pageerror',e=>result.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())});page.on('response',r=>{if(r.status()>=400)result.httpFailures.push(`${r.status()} ${r.url()}`)});
  const response=await page.goto(url,{waitUntil:'networkidle'});result.httpStatus=response.status();assert.equal(result.httpStatus,200);await page.waitForFunction(()=>window.gochon?.state.ready,null,{timeout:60000});
  result.stats=await page.evaluate(()=>gochon.stats);assert.equal(result.stats.buildings,1524);result.checks.push('공개 주소 HTTP 200 및 실제 3D 장면 로드');
  for(const time of ['day','night','sunset']){await page.click(`[data-time="${time}"]`);await page.waitForTimeout(450);assert.equal(await page.evaluate(()=>gochon.state.time),time)}result.checks.push('배포본 낮·밤·노을 전환');
  await page.waitForTimeout(2000);await page.screenshot({path:'shots/deployed.png'});result.screenshot='shots/deployed.png';
  await page.keyboard.press('2');assert.equal(await page.evaluate(()=>gochon.state.mode),'drive');await page.keyboard.press('3');assert.equal(await page.evaluate(()=>gochon.state.mode),'fly');result.checks.push('배포본 드라이브·상공 전환');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);result.cache=await page.evaluate(()=>caches.keys());
  await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.gochon?.state.ready,null,{timeout:60000});result.checks.push('배포본 캐시 완료 후 네트워크 차단·새로고침 성공');
  assert.equal(result.errors.length,0);assert.equal(result.httpFailures.length,0);result.passed=true;console.log(JSON.stringify(result,null,2));
}catch(e){result.passed=false;result.failure=e.message;throw e;}finally{await writeFile('shots/deployment-verification.json',JSON.stringify(result,null,2));await browser.close();}
