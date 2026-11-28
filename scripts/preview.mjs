import {launchBrowser} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await launchBrowser();
const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE ERROR',m.text())}});
await page.goto(process.env.BASE_URL||'http://127.0.0.1:8080/?quality=high');await page.waitForFunction(()=>window.gochon?.state.ready,null,{timeout:90000}).catch(async e=>{console.log(await page.locator('#load-status').textContent());throw e});await page.waitForTimeout(2500);await mkdir('shots/iterations',{recursive:true});
await page.screenshot({path:'shots/iterations/first-sunset.png'});
console.log(JSON.stringify(await page.evaluate(()=>({stats:gochon.stats,state:gochon.state,render:gochon.getRenderer(),places:gochon.places})),null,2));console.log('errors',errors);
await writeFile('shots/iterations/first-errors.json',JSON.stringify(errors));await browser.close();
