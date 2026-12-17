const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const PROJ=process.env.PROJ||'project';const built=JSON.parse(fs.readFileSync(PROJ+'/built.json'));
const only=process.argv.slice(2);const out=process.env.OUTDIR||('shots_'+PROJ);fs.mkdirSync(out,{recursive:true});
for(const [f,[id,name,area,mob]] of Object.entries(built)){ if(only.length&&!only.includes(id))continue;
 const p=await b.newPage({viewport:mob?{width:390,height:844}:{width:1440,height:900}});
 await p.goto('file://'+require('path').resolve(PROJ,f));await p.waitForTimeout(250);
 const o=await p.evaluate(()=>{const r=[];document.querySelectorAll('div').forEach(e=>{if(e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&getComputedStyle(e).overflow==='visible')r.push(e.textContent.slice(0,30))});return r.slice(0,3)});
 if(o.length)console.log('OVERFLOW',f,JSON.stringify(o));
 await p.screenshot({path:`${out}/${f.replace('.dc.html','.png')}`});await p.close();}
await b.close()})();
