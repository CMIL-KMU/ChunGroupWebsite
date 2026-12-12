// PUPPETEER_PATH/CHROME_PATH may point to an existing browser installation.
const puppeteer=require(process.env.PUPPETEER_PATH || 'puppeteer');
const fs=require('fs');
const assert=require('node:assert/strict');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--no-sandbox']});
 try {
  for(const id of ['research-slider','lab-life-slider']) for(const reduced of [false,true]) {
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
   await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
   await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{height:1800px;margin:0}.slider-wrapper{width:350px;margin:80px 20px}.slider-container{display:flex;width:calc(100% + 24px);padding-inline:12px;box-sizing:border-box;overflow:hidden;touch-action:pan-y pinch-zoom;gap:8px}.slide{flex:0 0 100%}.citation,.post-excerpt{height:180px;background:#ddd}</style><div class="slider-wrapper"><div id="${id}" class="slider-container">${[0,1,2,3,4].map(i=>`<div class="slide"><div class="${id==='lab-life-slider'?'post-excerpt':'citation'}"><a href="#should-not-open">${i}</a></div></div>`).join('')}</div></div>`);
   await page.addScriptTag({content:fs.readFileSync('_scripts/home-slider.js','utf8')});
   await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
   const waitIndex=index=>page.waitForFunction(({id,index})=>{const s=document.getElementById(id),a=[...s.children].filter(e=>!e.hasAttribute('data-slider-clone')),step=a[0].getBoundingClientRect().width+8;return Math.abs(s.scrollLeft-(a.length+index)*step)<1&&a.findIndex(e=>e.getAttribute('aria-hidden')==='false')===index;},{timeout:5000},{id,index});
   await waitIndex(0);
   const client=await page.createCDPSession();
   const swipe=async(direction,{hold=0,cancel=false,vertical=false}={})=>{
    const box=await (await page.$('#'+id)).boundingBox();const x=box.x+(direction>0?0.85:0.15)*box.width,y=box.y+110;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=5;i++){
     await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:vertical?x:x-direction*box.width*0.7*i/5,y:vertical?y-90*i/5:y}]});
     await delay(8);
    }
    if(hold) await delay(hold);
    await client.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
   };
   await page.evaluate(id=>document.getElementById(id).moveSlide({index:4}),id);await waitIndex(4);
   let expected=4;
   // Assert EACH swipe, especially last -> first -> second; not just eventual
   // recovery after a later button press. Fast flicks must never skip an item.
   for(const direction of [1,1,-1,-1,1,1,1,1,1,1,-1,-1]){
    await swipe(direction);expected=(expected+direction+5)%5;await waitIndex(expected);
   }
   await swipe(1,{hold:400});expected=(expected+1)%5;await waitIndex(expected);
   await swipe(1,{cancel:true});await waitIndex(expected);
   // Vertical gestures scroll the page and must not advance the carousel.
   await swipe(1,{vertical:true});await delay(400);await waitIndex(expected);
   assert.ok(await page.evaluate(()=>scrollY)>0,'vertical page scroll remains native');
   await page.evaluate(id=>document.getElementById(id).moveSlide({index:0}),id);await waitIndex(0);
   await page.evaluate(id=>{for(let i=0;i<3;i++)document.getElementById(id).moveSlide({delta:1});},id);await waitIndex(3);
   assert.deepEqual(errors,[]);
   console.log(`PASS ${id} reduced=${reduced}: exact single-step fast swipes, both wrap directions, hold, cancel, vertical scroll`);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
