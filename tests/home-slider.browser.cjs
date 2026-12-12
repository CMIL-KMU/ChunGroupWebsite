// Run from repo root with Puppeteer; optional PUPPETEER_PATH and CHROME_PATH.
const puppeteer = require(process.env.PUPPETEER_PATH || 'puppeteer');
const fs = require('fs');
const assert = require('node:assert/strict');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH || undefined, headless:true, args:['--no-sandbox']});
  try {
    for (const id of ['research-slider', 'lab-life-slider']) for (const reduced of [false, true]) {
      const page = await browser.newPage();
      await page.setViewport({width:390, height:844, isMobile:true, hasTouch:true});
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:reduced?'reduce':'no-preference'}]);
      await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>.slider-wrapper{width:333.33px;margin:20px}.slider-container{display:flex;width:calc(100% + 24px);padding-inline:12px;box-sizing:border-box;scroll-padding-inline:12px;overflow:auto;scroll-snap-type:x mandatory;gap:8px}.slide{flex:0 0 100%;scroll-snap-align:start}.citation,.post-excerpt{height:150px;background:#ddd}</style><div class="slider-wrapper"><div id="${id}" class="slider-container">${[0,1,2,3,4].map(i=>`<div class="slide"><div class="${id==='lab-life-slider'?'post-excerpt':'citation'}">${i}</div></div>`).join('')}</div></div>`);
      await page.addScriptTag({content:fs.readFileSync(process.env.SLIDER_SCRIPT || '_scripts/home-slider.js','utf8')});
      await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
      const waitIndex = index => page.waitForFunction(({id,index})=>{
        const s=document.getElementById(id), originals=[...s.children].filter(e=>!e.hasAttribute('data-slider-clone'));
        const step=originals[0].getBoundingClientRect().width+8;
        return Math.abs(s.scrollLeft-(originals.length+index)*step)<1 && originals.findIndex(e=>e.getAttribute('aria-hidden')==='false')===index;
      },{timeout:5000},{id,index});
      await waitIndex(0);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      // Reproduce a held swipe at the previous cycle: no idle timer may teleport
      // the track under the finger. Only release/cancel may normalize it.
      const held = await page.evaluate(id=>{
        const s=document.getElementById(id);s.dispatchEvent(new Event('touchstart'));
        s.style.scrollSnapType='none';s.style.scrollBehavior='auto';
        const target=(s.children[0].getBoundingClientRect().width+8)*4;
        s.scrollTo({left:target,behavior:'instant'});s.dispatchEvent(new Event('scroll'));
        return s.scrollLeft;
      },id);
      await delay(400);
      assert.ok(Math.abs(await page.$eval('#'+id,e=>e.scrollLeft)-held)<1,'must not rebase while touching');
      await page.evaluate(id=>{const s=document.getElementById(id);s.style.scrollSnapType='';s.dispatchEvent(new Event('touchcancel'));},id);
      await waitIndex(4);
      let expected=4;
      for(const delta of [-1,1,1,1,-1,-1]) {
        await page.evaluate(({id,delta})=>scrollSlider(id,delta),{id,delta});
        expected=(expected+delta+5)%5;
        await waitIndex(expected);
      }
      // Real browser touch input: several consecutive swipes in both directions.
      const client=await page.createCDPSession();
      for(const direction of [-1,-1,1,1]) {
        const box=await (await page.$('#'+id)).boundingBox();
        const start=box.x+(direction<0?box.width*0.25:box.width*0.75), end=box.x+(direction<0?box.width*0.75:box.width*0.25), y=box.y+60;
        await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:start,y}]});
        for(let i=1;i<=8;i++){await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start+(end-start)*i/8,y}]});await delay(20);}
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await delay(500);
      }
      // Dot/arrow control must remain responsive after native momentum.
      await page.evaluate(id=>document.getElementById(id).moveSlide({index:0}),id);
      await waitIndex(0);
      console.log(`PASS ${id} reduced=${reduced}: held swipe, cancellation, repeated wraps, native touch, controls`);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
