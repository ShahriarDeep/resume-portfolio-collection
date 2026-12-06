const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
fs.mkdirSync('qa-output',{recursive:true});
const browser=await chromium.launch();
const failures=[];
const dirs=['v1-animated-resume','v2-premium-portfolio','v3-portfolio-studio','v4-portfolio-signature'];
try{
for(const dir of dirs){
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
page.on('pageerror',e=>failures.push(dir+': '+e.message));
try{
await page.goto('http://localhost:8000/'+dir+'/index.html');
await page.locator('#pdf').waitFor({state:'visible',timeout:10000});
await page.screenshot({path:'qa-output/'+dir+'-desktop.png',fullPage:true});
await page.locator('#pdf').click();
await page.locator('#resume-pdf-options').waitFor({state:'visible'});
assert.equal(await page.locator('#resume-pdf-options input[type=radio]').count(),3);
await page.locator('#resume-pdf-options button[value=cancel]').click();
for(const layout of ['premium','ats','compact']){
await page.evaluate(v=>document.documentElement.dataset.pdfLayout=v,layout);
await page.pdf({path:'qa-output/'+dir+'-'+layout+'.pdf',format:'A4',printBackground:true,preferCSSPageSize:true});
}
await page.setViewportSize({width:390,height:844});
await page.screenshot({path:'qa-output/'+dir+'-mobile.png',fullPage:true});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile horizontal overflow');
}catch(e){failures.push(dir+': '+e.message)}finally{await page.close()}
}
}finally{await browser.close()}
fs.writeFileSync('qa-output/results.json',JSON.stringify({failures},null,2));
assert.equal(failures.length,0,failures.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1});
