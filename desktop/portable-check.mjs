import {chromium,expect} from '@playwright/test'
import {spawn} from 'node:child_process'
import {mkdtemp,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const dir=await mkdtemp(resolve('artifacts/portable-'))
const child=spawn(resolve(process.argv[2]),['--user-data-dir='+dir,'--remote-debugging-port=0'],{windowsHide:true})
let port
for(let i=0;i<100&&!port;i++){
 await new Promise(r=>setTimeout(r,400))
 try {port=parseInt(await readFile(resolve(dir,'DevToolsActivePort'),'utf8'))} catch{}
}
if(!port)throw Error('Portable startup failed, exit '+child.exitCode)
const browser=await chromium.connectOverCDP('http://127.0.0.1:'+port)
const ctx=browser.contexts()[0]
const p=ctx.pages()[0]??await ctx.waitForEvent('page')
try{
 await expect(p.locator('.stats')).toContainText('3.34 mW')
 await p.screenshot({path:'artifacts/portable.png'})
 await p.getByRole('button',{name:'Analysis',exact:true}).click()
 await p.getByRole('button',{name:/Run sweep/}).click()
 await expect(p.locator('.sweep-log tbody tr')).toHaveCount(57)
 console.log('Portable ran the prism and all 57 trials')
} finally {await p.close();await browser.close()}
