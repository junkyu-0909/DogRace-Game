/* 第二页：选择 Seven / Milk Tea。 */
function initCharacters(){
/* 两个高保真状态与真实字体内嵌；仅使用确认过的角色、玩具和界面素材。 */
(() => {
 'use strict';
 const ART=ASSETS.characters,FONT=ASSETS.font;
 const DOGS={seven:{id:'seven',name:'Seven',toy:'frisbee'},milk:{id:'milk',name:'Milk Tea',toy:'tennis-ball'}};
 const canvas=document.getElementById('character-canvas'),ctx=canvas.getContext('2d'),scene=document.getElementById('character-scene'),go=document.getElementById('go'),status=document.getElementById('selection-status'),message=document.getElementById('ready-message'),options=[...document.querySelectorAll('[data-character]')];
 const W=1672,H=941,reduce=matchMedia('(prefers-reduced-motion: reduce)'),art={},images={};
 let selected='seven',ready=false,raf=0,entryStart=0,elapsed=0,previous=null,switchCount=0,messageTimer;
 function stored(){try{return JSON.parse(localStorage.getItem('dogRace.selectedCharacter')||'null')}catch{return null}}
 function persist(){const d=DOGS[selected],value={...d,selectedAt:Date.now()};try{localStorage.setItem('dogRace.selectedCharacter',JSON.stringify(value));sessionStorage.setItem('dogRace.selectedCharacter',JSON.stringify(value));}catch{}return value;}
 const cv=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 function expand(a,w,h){const b=a.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[y*w+x])for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++)b[yy*w+xx]=1;return b;}
 function largest(a,w,h){const seen=new Uint8Array(a.length);let best=[];for(let n=0;n<a.length;n++){if(!a[n]||seen[n])continue;const q=[n];seen[n]=1;for(let k=0;k<q.length;k++){const p=q[k],x=p%w,y=Math.floor(p/w);for(const v of[x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1])if(v>=0&&a[v]&&!seen[v]){seen[v]=1;q.push(v)}}if(q.length>best.length)best=q;}const b=new Uint8Array(a.length);best.forEach(n=>b[n]=1);return b;}
 function fill(a,w,h){const seen=new Uint8Array(a.length),q=[];for(let x=0;x<w;x++)q.push(x,(h-1)*w+x);for(let y=0;y<h;y++)q.push(y*w,y*w+w-1);for(let k=0;k<q.length;k++){const p=q[k];if(a[p]||seen[p])continue;seen[p]=1;const x=p%w,y=Math.floor(p/w);if(x)q.push(p-1);if(x<w-1)q.push(p+1);if(y)q.push(p-w);if(y<h-1)q.push(p+w);}const b=a.slice();for(let p=0;p<b.length;p++)if(!seen[p])b[p]=1;return b;}
 function prepare(id){const image=images[id],source=cv(W,H),sc=source.getContext('2d',{willReadFrequently:true});sc.drawImage(image,0,0,W,H);const original=sc.getImageData(0,0,W,H),pixels=original.data,background=new ImageData(new Uint8ClampedArray(pixels),W,H);
  function sprite(box,test){const[x,y,w,h]=box;let mask=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=((y+j)*W+x+i)*4;if(test(pixels[k],pixels[k+1],pixels[k+2]))mask[j*w+i]=1;}mask=fill(expand(largest(mask,w,h),w,h),w,h);const image=cv(w,h),c=image.getContext('2d'),data=c.createImageData(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const n=j*w+i;if(mask[n]){const k=((y+j)*W+x+i)*4;data.data.set(pixels.subarray(k,k+4),n*4);}}c.putImageData(data,0,0);
   const erase=expand(expand(mask,w,h),w,h),a=background.data;
   const mean=(cx,cy)=>{const sum=[0,0,0];for(let yy=cy-6;yy<cy+6;yy++)for(let xx=cx-6;xx<cx+6;xx++){const k=(yy*W+xx)*4;for(let ch=0;ch<3;ch++)sum[ch]+=pixels[k+ch]/144;}return sum;};
   const corners=[mean(380,210),mean(1120,210),mean(380,810),mean(1120,810)],paper=mean(780,180);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){if(!erase[j*w+i])continue;const gx=x+i,gy=y+j,u=Math.max(0,Math.min(1,(gx-380)/740)),v=Math.max(0,Math.min(1,(gy-210)/600)),n=(gy*W+gx)*4,texture=((160+(gy%38))*W+742+(gx%76))*4;for(let ch=0;ch<3;ch++){const top=corners[0][ch]*(1-u)+corners[1][ch]*u,bottom=corners[2][ch]*(1-u)+corners[3][ch]*u;a[n+ch]=top*(1-v)+bottom*v+(pixels[texture+ch]-paper[ch])*.6;}}

   return{image,x,y,w,h};
  }
  const hero=sprite(id==='seven'?[414,252,605,485]:[411,237,645,515],(r,g,b)=>Math.max(r,g,b)<190||(g>r-35&&b<g-9));
  const toy=sprite(id==='seven'?[979,260,151,108]:[1022,615,88,88],id==='seven'?(r,g,b)=>(Math.max(r,g,b)<200&&r>g+20)||(r>180&&g<185&&r>g+42):(r,g,b)=>r>85&&g>75&&b<145&&r>b+25&&g>b+20);
  // 仅更换原按钮内部的 SELECT 字样，保留原有粉色按钮、纹理、边框和箭头。
  for(let y=761;y<843;y++)for(let x=1218;x<1509;x++){const from=(y*W+1200+(x-1218)%20)*4,to=(y*W+x)*4;background.data.set(pixels.subarray(from,from+4),to);}
  const base=cv(W,H),bc=base.getContext('2d');bc.putImageData(background,0,0);bc.fillStyle='#fff5df';bc.font='100px Daruma';bc.textAlign='center';bc.textBaseline='middle';bc.fillText('GO',1361,805);
  return{source,base,hero,toy};
 }
 const easeOut=p=>1-(1-p)**3;
 function motion(progress){const p=Math.min(1,Math.max(0,progress)),e=easeOut(p),travel=-650*(1-e),hop=p<1?-Math.abs(Math.sin(p*Math.PI*3))*13*(1-p):0;return{x:travel,y:hop,angle:(1-p)*-.055,alpha:Math.min(1,p*8)};}
 function draw(p){if(!ready)return;const a=art[selected],m=reduce.matches?motion(1):motion(p);ctx.clearRect(0,0,W,H);ctx.drawImage(a.base,0,0);
  ctx.save();ctx.beginPath();ctx.rect(358,180,780,633);ctx.clip();
  const toyP=Math.min(1,p*1.15),toyM=motion(toyP),toy=a.toy;ctx.save();ctx.globalAlpha=toyM.alpha;ctx.translate(toy.x+toy.w/2+toyM.x*.78,toy.y+toy.h/2+(selected==='milk'?-Math.abs(Math.sin(toyP*Math.PI*3))*38*(1-toyP):-Math.sin(toyP*Math.PI)*90));ctx.rotate(selected==='seven'?(1-toyP)*Math.PI*2:0);ctx.drawImage(toy.image,-toy.w/2,-toy.h/2);ctx.restore();
  const hero=a.hero;ctx.save();ctx.globalAlpha=m.alpha;ctx.translate(hero.x+hero.w/2+m.x,hero.y+hero.h*.8+m.y);ctx.rotate(m.angle);ctx.drawImage(hero.image,-hero.w/2,-hero.h*.8);ctx.restore();ctx.restore();
 }
 function frame(now){elapsed=now-entryStart;draw(elapsed/950);if(elapsed<950)raf=requestAnimationFrame(frame);}
 function replay(){cancelAnimationFrame(raf);if(document.getElementById("character-screen").hidden){elapsed=950;draw(1);return;}entryStart=performance.now();elapsed=0;if(reduce.matches){draw(1);return;}draw(0);raf=requestAnimationFrame(frame);}
 function choose(id,{focus=false}={}){if(!ready||!DOGS[id])return;previous=selected;selected=id;switchCount++;persist();for(const b of options){const yes=b.dataset.character===id;b.setAttribute('aria-checked',String(yes));b.tabIndex=yes?0:-1;if(yes&&focus)b.focus();}go.setAttribute('aria-label','GO with '+DOGS[id].name);status.textContent=DOGS[id].name+' selected';message.hidden=true;replay();}
 options.forEach(b=>{b.addEventListener('click',()=>choose(b.dataset.character));b.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();choose(e.key==='Home'?'seven':e.key==='End'?'milk':selected==='seven'?'milk':'seven',{focus:true});}});});
 go.addEventListener('click',()=>{if(!ready)return;const character=persist(),event=new CustomEvent('dograce:go',{bubbles:true,cancelable:true,detail:character});if(!go.dispatchEvent(event))return;const next=go.dataset.nextPage||window.DOG_RACE_GAME_PAGE;if(next){const separator=next.includes('?')?'&':'?';location.assign(next+separator+'character='+encodeURIComponent(selected));}else{message.textContent=DOGS[selected].name+' is ready!';message.hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>message.hidden=true,2400);}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.dataset.page==='characters')window.DogRaceApp.show('home');});document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(raf);else if(ready)draw(1);});reduce.addEventListener('change',()=>draw(1));
 window.DogRaceSelect={get ready(){return ready},get selected(){return selected},enter(){if(ready)choose(selected)},leave(){cancelAnimationFrame(raf);clearTimeout(messageTimer);message.hidden=true;},choose,goTo(url){go.dataset.nextPage=url},get state(){return{selected,previous,switchCount,elapsed,motion:motion(elapsed/950)}},renderAt(milliseconds){cancelAnimationFrame(raf);elapsed=milliseconds;draw(milliseconds/950);}};
 (async()=>{try{const face=new FontFace('Daruma',`url(${FONT})`);await face.load();document.fonts.add(face);await Promise.all(Object.entries(ART).map(([id,src])=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{images[id]=im;resolve()};im.onerror=reject;im.src=src;})));const remembered=stored();selected=DOGS[remembered?.id]?remembered.id:'seven';ctx.drawImage(images[selected],0,0,W,H);await new Promise(r=>requestAnimationFrame(r));for(const id of Object.keys(DOGS))art[id]=prepare(id);ready=true;scene.setAttribute('aria-busy','false');options.forEach(b=>b.disabled=false);go.disabled=false;choose(selected);}catch(error){console.error('Character page failed:',error);status.classList.remove('sr-only');status.textContent='Unable to load characters. Please reload.';}})();
})();

/* Darumadrop One font license
Copyright 2020 The Darumadrop One Project Authors (https://github.com/ManiackersDesign/darumadrop)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
*/
}
