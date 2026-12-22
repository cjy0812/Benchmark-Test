const puppeteer = require("C:/Users/ling4/AppData/Local/Temp/bunx-234776937-@wonderwhy-er/desktop-commander@latest/node_modules/puppeteer");
const fs=require("fs"),path=require("path"),exe="C:/Users/ling4/scoop/apps/Googlechrome/current/chrome.exe",root="X:/tmp/chrome-ab-20261222";
fs.mkdirSync(root,{recursive:true});
const configs=[{name:"A-baseline",args:[]},{name:"B-gpu-raster",args:["--enable-gpu-rasterization","--ignore-gpu-blocklist"]},{name:"C-zero-copy",args:["--enable-zero-copy"]},{name:"D-vulkan",args:["--enable-features=Vulkan"]}];
const html='<!doctype html><meta charset=utf-8><style>body{margin:0;background:#151515;color:white;font:14px sans-serif}#root{height:5000px}.tile{width:180px;height:80px;margin:5px;display:inline-block;background:linear-gradient(135deg,#f00,#00f);border-radius:12px;box-shadow:0 5px 20px #888;transform:translateZ(0)}canvas{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none}</style><div id=root></div><canvas id=c></canvas><script>const root=document.querySelector("#root");for(let i=0;i<500;i++){let d=document.createElement("div");d.className="tile";d.textContent="tile "+i;root.append(d)}const c=document.querySelector("#c"),ctx=c.getContext("2d");let frames=[],start=0,last=0,angle=0;function resize(){c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio}resize();addEventListener("resize",resize);function tick(t){if(!start)start=t;if(last)frames.push(t-last);last=t;angle+=.025;ctx.clearRect(0,0,c.width,c.height);for(let i=0;i<100;i++){let x=(Math.sin(angle+i)*.5+.5)*c.width,y=(Math.cos(angle*.7+i*2)*.5+.5)*c.height;ctx.fillStyle="hsl("+(i*3.6+angle*20)%360+" 90% 60%)";ctx.fillRect(x,y,22*devicePixelRatio,22*devicePixelRatio)}window.scrollTo(0,(t-start)*.35%4200);if(t-start<12000)requestAnimationFrame(tick);else window.__result={frames:frames.length,duration:t-start,avgFrame:frames.reduce((a,b)=>a+b,0)/frames.length,p50:frames.slice().sort((a,b)=>a-b)[Math.floor(frames.length*.5)],p95:frames.slice().sort((a,b)=>a-b)[Math.floor(frames.length*.95)],p99:frames.slice().sort((a,b)=>a-b)[Math.floor(frames.length*.99)],fps:frames.length/((t-start)/1000)}}requestAnimationFrame(tick)</script>';
const results=[];
for(const cfg of configs){for(let rep=1;rep<=5;rep++){
 const prof=path.join(root,cfg.name+"-"+rep);let browser;
 try{
  browser=await puppeteer.launch({executablePath:exe,headless:"new",userDataDir:prof,args:["--no-first-run","--no-default-browser-check","--disable-extensions","--disable-background-networking","--enable-gpu",...cfg.args],defaultViewport:{width:1280,height:800}});
  const page=await browser.newPage(),cdp=await page.createCDPSession();await cdp.send("Performance.enable");
  await page.goto("data:text/html;charset=utf-8,"+encodeURIComponent(html),{waitUntil:"load"});
  await page.waitForFunction("window.__result !== undefined",{timeout:25000});
  const perf=await page.evaluate(()=>window.__result),metrics=await cdp.send("Performance.getMetrics"),gpu=await cdp.send("SystemInfo.getInfo").catch(e=>({error:String(e)}));
  results.push({config:cfg.name,rep,perf,jsHeapUsed:metrics.metrics.find(x=>x.name==="JSHeapUsedSize")?.value,gpuStatus:gpu.gpu?.featureStatus,gl:gpu.gpu?.auxAttributes?.glRenderer});
 }catch(e){results.push({config:cfg.name,rep,error:String(e)});}
 finally{if(browser)await browser.close().catch(()=>{});fs.rmSync(prof,{recursive:true,force:true});fs.writeFileSync(path.join(root,"results.json"),JSON.stringify(results,null,2));}
}}
console.log(JSON.stringify(results,null,2));