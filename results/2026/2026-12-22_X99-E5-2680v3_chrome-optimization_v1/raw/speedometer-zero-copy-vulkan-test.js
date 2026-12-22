const p=require("C:/Users/ling4/AppData/Local/Temp/bunx-234776937-@wonderwhy-er/desktop-commander@latest/node_modules/puppeteer"),fs=require("fs"),path=require("path"),root="X:/tmp/chrome-ab-20261222";
const configs={A:[],C:["--enable-zero-copy"],D:["--enable-features=Vulkan"]};
const orders=[["A","C"],["C","A"],["A","C"],["A","D"],["D","A"],["A","D"]],all=[];
(async()=>{for(let i=0;i<orders.length;i++){const name=orders[i][1],cfg=configs[name],profile=path.join(root,"speed-extra-"+i+"-"+name);let b;
try{b=await p.launch({executablePath:"C:/Users/ling4/scoop/apps/Googlechrome/current/chrome.exe",headless:"new",userDataDir:profile,args:["--no-first-run","--no-default-browser-check","--disable-extensions","--disable-background-networking",...cfg],defaultViewport:{width:1280,height:800}});
const page=await b.newPage();await page.goto("https://browserbench.org/Speedometer3.1/",{waitUntil:"networkidle2",timeout:90000});await page.click("button.start-tests-button");await page.waitForFunction(()=>/Score\s+\d/.test(document.body.innerText),{timeout:180000});
const body=await page.evaluate(()=>document.body.innerText),m=body.match(/Score\s+([0-9]+(?:\.[0-9]+)?)/);const d={benchmark:"Speedometer3.1",order:i,name,score:m?Number(m[1]):null,summary:body.slice(-200)};all.push(d);fs.writeFileSync(path.join(root,"speedometer-extra-results.json"),JSON.stringify(all,null,2));console.log(JSON.stringify(d));
}catch(e){const d={benchmark:"Speedometer3.1",order:i,name,error:String(e)};all.push(d);fs.writeFileSync(path.join(root,"speedometer-extra-results.json"),JSON.stringify(all,null,2));console.log(JSON.stringify(d));}
finally{if(b)await b.close().catch(()=>{});fs.rmSync(profile,{recursive:true,force:true});}
}})();