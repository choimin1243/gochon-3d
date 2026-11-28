import {chromium} from 'playwright';
import {existsSync,readdirSync} from 'node:fs';
import {homedir} from 'node:os';
export async function launchBrowser(){
  let executablePath=process.env.CHROME_PATH;
  if(!executablePath&&!existsSync(chromium.executablePath())&&process.platform==='darwin'){
    const root=`${homedir()}/Library/Caches/ms-playwright`;
    for(const d of readdirSync(root).filter(x=>/^chromium-\d+$/.test(x)).sort().reverse()){
      const p=`${root}/${d}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
      if(existsSync(p)){executablePath=p;break;}
    }
  }
  return chromium.launch({headless:true,...executablePath?{executablePath}:{},args:process.platform==='darwin'?['--use-angle=metal','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
}
