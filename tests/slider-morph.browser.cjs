// Run from repository root with Puppeteer; optional PUPPETEER_PATH and CHROME_PATH.
const p = require(process.env.PUPPETEER_PATH || 'puppeteer');
const fs = require('fs');
const assert = require('node:assert/strict');
(async () => {
  const browser = await p.launch({executablePath:process.env.CHROME_PATH || undefined,headless:true,args:['--no-sandbox']});
  try {
    const source = fs.readFileSync('_styles/home.scss','utf8');
    const morphStyles = source.match(/#research-slider \.citation-image,[\s\S]*?\n}\n\n@media \(prefers-reduced-motion: reduce\)[\s\S]*?\n}/)[0];
    const css = `.slider-wrapper{width:min(90vw,850px)}.slider-container{display:flex;overflow:auto;gap:8px;scroll-snap-type:x mandatory}.slide{flex:0 0 100%;scroll-snap-align:start}.citation,.post-excerpt{height:240px}.citation-image,.lab-life-photo{display:block;height:160px;background:#ddd}` + morphStyles;
    for (const width of [390, 1440]) for (const id of ['research-slider','lab-life-slider']) for (const reduced of [false,true]) {
      const page = await browser.newPage();
      await page.setViewport({width,height:900,isMobile:width===390,hasTouch:width===390});
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
      const card = id === 'research-slider'
        ? '<div class="citation"><a class="citation-image">Image</a><div class="citation-text">Unchanged text</div></div>'
        : '<div class="post-excerpt lab-life-card"><a class="lab-life-photo">Image</a><div class="lab-life-date">December 2026</div></div>';
      await page.setContent(`<style>${css}</style><div class="slider-wrapper"><div id="${id}" class="slider-container">${[0,1,2].map(()=>`<div class="slide">${card}</div>`).join('')}</div></div>`);
      await page.addScriptTag({content:fs.readFileSync('_scripts/home-slider.js','utf8')});
      await page.evaluate(()=>document.dispatchEvent(new Event('DOMContentLoaded')));
      await page.waitForFunction(id => { const s=document.getElementById(id);const stride=s.children[0].getBoundingClientRect().width+8;return Math.abs(s.scrollLeft-stride*3)<1; },{},id);
      // Let initial snap restoration finish before disabling snap for the midpoint probe.
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      // Both native swipe and programmatic scrolling feed the same scroll-linked effect.
      await page.evaluate(id=>{const s=document.getElementById(id);s.style.scrollSnapType='none';s.style.scrollBehavior='auto';s.scrollTo({left:(s.children[0].getBoundingClientRect().width+8)*3.5,behavior:'instant'});s.dispatchEvent(new Event('scroll'));},id);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      const state=await page.evaluate(id=>{const s=document.getElementById(id);return {amount:Number(s.style.getPropertyValue('--image-scale')),image:getComputedStyle(s.querySelector('.citation-image,.lab-life-photo')).transform,text:getComputedStyle(s.querySelector('.citation-text,.lab-life-date')).transform};},id);
      assert.equal(state.text,'none');
      if(reduced){assert.equal(state.amount,1);assert.equal(state.image,'none');}
      else {assert.ok(state.amount<0.98 && state.amount>=0.975,JSON.stringify(state));assert.notEqual(state.image,'none');}
      await page.evaluate(id=>{const s=document.getElementById(id);s.scrollTo({left:(s.children[0].getBoundingClientRect().width+8)*3,behavior:'instant'});s.style.scrollSnapType='';s.dispatchEvent(new Event('scrollend'));},id);
      for(const index of [2,1,2,0]){
        await page.evaluate(({id,index})=>document.getElementById(id).moveSlide({index}),{id,index});
        await page.waitForFunction(({id,index})=>{const s=document.getElementById(id);const step=s.children[0].getBoundingClientRect().width+8;return Math.abs(s.scrollLeft-step*(index+3))<1 && s.style.getPropertyValue('--image-scale')==='1';},{timeout:5000},{id,index});
      }
      console.log(`PASS ${width}px ${id} reduced=${reduced}: image morph, unchanged text, resting reset`);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
