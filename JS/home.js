/* 首页：原素材动画、开始按钮、全程 BGM（音量50%）。 */
function initHome(){
/* 首页定稿原图及已确认 BGM 内嵌；无需网络、框架或额外素材目录。 */
(() => {
 'use strict';
 const ART=ASSETS.home,BGM=ASSETS.bgm;
 const canvas=document.getElementById('cover'),ctx=canvas.getContext('2d'),scene=document.getElementById('scene'),start=document.getElementById('start-game'),musicButton=document.getElementById('music');
 const W=1672,H=941,image=new Image(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const source=document.createElement('canvas'),background=document.createElement('canvas');source.width=background.width=W;source.height=background.height=H;
 const sc=source.getContext('2d',{willReadFrequently:true}),bc=background.getContext('2d');
 let original,pixels,backgroundData,layers=[],sunBody=null,sunRays=null,t=0,last=0,raf=0,active=true,ready=false,eyes=[];
 const audio=new Audio(BGM);audio.loop=true;audio.volume=.50;audio.preload='none';let wantsMusic=false,musicExplicit=false;
 const sky=(r,g,b)=>r>180&&r-g>27&&b-g>9;
 const maskIndex=(x,y,w)=>y*w+x;
 function expand(mask,w,h,n=1){let a=mask;for(let k=0;k<n;k++){const b=a.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[y*w+x]){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)b[(y+dy)*w+x+dx]=1;}a=b;}return a;}
 function fillInside(mask,w,h){const outside=new Uint8Array(w*h),q=[];for(let x=0;x<w;x++)q.push(x,(h-1)*w+x);for(let y=0;y<h;y++)q.push(y*w,y*w+w-1);for(let at=0;at<q.length;at++){const n=q[at];if(n<0||n>=w*h||mask[n]||outside[n])continue;outside[n]=1;const x=n%w,y=Math.floor(n/w);if(x)q.push(n-1);if(x<w-1)q.push(n+1);if(y)q.push(n-w);if(y<h-1)q.push(n+w);}const a=mask.slice();for(let n=0;n<a.length;n++)if(!outside[n])a[n]=1;return a;}
 function components(mask,w,h){const seen=new Uint8Array(w*h),out=[];for(let n=0;n<mask.length;n++){if(!mask[n]||seen[n])continue;const q=[n],part=[];seen[n]=1;for(let k=0;k<q.length;k++){const a=q[k],x=a%w,y=Math.floor(a/w);part.push(a);for(const b of[x? a-1:-1,x<w-1?a+1:-1,y?a-w:-1,y<h-1?a+w:-1])if(b>=0&&mask[b]&&!seen[b]){seen[b]=1;q.push(b);}}out.push(part);}return out.sort((a,b)=>b.length-a.length);}
 function makeSprite(box,mask){const [x,y,w,h]=box,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d'),data=c.createImageData(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=j*w+i;if(!mask[a])continue;const k=((y+j)*W+x+i)*4;data.data.set(pixels.subarray(k,k+4),a*4);}c.putImageData(data,0,0);return{image:cv,x,y,w,h,mask};}
 function clearSprite(layer,pinkOnly=true){const {x,y,w,h,mask}=layer,erase=expand(mask,w,h,2),a=backgroundData.data;
  for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){if(!erase[yy*w+xx])continue;const gx=x+xx,gy=y+yy;let total=0,sum=[0,0,0];for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]])for(let d=1;d<500;d++){const sx=gx+dx*d,sy=gy+dy*d;if(sx<0||sx>=W||sy<0||sy>=H)break;const lx=sx-x,ly=sy-y;if(lx>=0&&lx<w&&ly>=0&&ly<h&&erase[ly*w+lx])continue;const k=(sy*W+sx)*4;if(pinkOnly&&!(pixels[k]>200&&pixels[k]-pixels[k+1]>55&&pixels[k+2]-pixels[k+1]>12))continue;const weight=1/(d*d);for(let ch=0;ch<3;ch++)sum[ch]+=pixels[k+ch]*weight;total+=weight;break;}if(total){const k=(gy*W+gx)*4;for(let ch=0;ch<3;ch++)a[k+ch]=sum[ch]/total;}}
 }
 function extract(box,test,{fill=false,pink=true,pad=0}={}){const[x,y,w,h]=box;let mask=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=((y+j)*W+x+i)*4;if(test(pixels[k],pixels[k+1],pixels[k+2],i,j))mask[j*w+i]=1;}if(fill)mask=fillInside(expand(mask,w,h),w,h);if(pad)mask=expand(mask,w,h,pad);const layer=makeSprite(box,mask);clearSprite(layer,pink);return layer;}
 function build(){sc.drawImage(image,0,0,W,H);original=sc.getImageData(0,0,W,H);pixels=original.data;backgroundData=new ImageData(new Uint8ClampedArray(pixels),W,H);
  const sw=340,sh=330,mask=new Uint8Array(sw*sh);for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const k=(y*W+x)*4;if(pixels[k]>190&&pixels[k+1]>110&&pixels[k+2]<165)mask[y*sw+x]=1;}
  const parts=components(mask,sw,sh),bodyMask=new Uint8Array(sw*sh),raysMask=new Uint8Array(sw*sh);let attachedRay=0;parts[0].forEach(n=>{const x=n%sw,y=Math.floor(n/sw);if(x>=198&&y>=259){raysMask[n]=1;attachedRay++;}else bodyMask[n]=1;});let rayCount=attachedRay>80?1:0;for(const part of parts.slice(1))if(part.length>80){rayCount++;part.forEach(n=>raysMask[n]=1);}
  sunRays=makeSprite([0,0,sw,sh],expand(raysMask,sw,sh));clearSprite(sunRays);sunBody=makeSprite([0,0,sw,sh],fillInside(expand(bodyMask,sw,sh),sw,sh));
  const clouds=[[356,26,197,102],[1342,25,330,151],[0,345,193,87],[1400,286,214,101],[1560,394,112,94]];
  clouds.forEach((box,i)=>{const a=extract(box,(r,g,b)=>g>r-55&&g>b-20&&r>200,{pad:5});layers.push({...a,type:'cloud',phase:i*.9,amplitude:[28,22,22,27,20][i],edgeRight:i===1||i===4});});
  [[336,412,210,105],[1090,411,249,108]].forEach((box,i)=>layers.push({...extract(box,(r,g,b)=>!sky(r,g,b),{fill:true}),type:'name',phase:i*1.7}));
  [[105,547,127,103],[1457,538,95,116]].forEach((box,i)=>layers.push({...extract(box,(r,g,b)=>!sky(r,g,b),{fill:true}),type:'item',phase:i*2}));
  [[163,749,87,110],[1410,751,95,108]].forEach((box,i)=>layers.push({...extract(box,(r,g,b)=>r<130&&g<120&&b<150,{fill:true,pink:false}),type:'flower',phase:i*1.5}));
  bc.putImageData(backgroundData,0,0);
  eyes=[[425,607,12,16,'seven'],[490,604,12,16,'seven'],[1176,613,12,16,'milk'],[1243,611,12,16,'milk']];
  window.DogRaceHome.debug={rayCount,layers:layers.map(l=>({type:l.type,box:[l.x,l.y,l.w,l.h]}))};
 }
 function blink(time,period,offset){const p=(time+offset)%period;return p<.24?Math.sin(p/.24*Math.PI):0;}
 function eye(x,y,rx,ry,amount){if(amount<.005)return;ctx.save();ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.clip();const lid=ry*amount;ctx.drawImage(source,x-rx,y-ry-5,rx*2,5,x-rx,y-ry,rx*2,lid);ctx.drawImage(source,x-rx,y+ry,rx*2,5,x-rx,y+ry-lid,rx*2,lid);if(amount>.72){ctx.globalAlpha=(amount-.72)/.28;ctx.strokeStyle='#38272a';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-rx*.7,y);ctx.quadraticCurveTo(x,y-3,x+rx*.7,y);ctx.stroke();}ctx.restore();}
 function draw(time){if(!ready)return;ctx.clearRect(0,0,W,H);ctx.drawImage(background,0,0);ctx.save();ctx.translate(159,163);ctx.rotate(time*.12);ctx.drawImage(sunRays.image,-159,-163);ctx.restore();ctx.drawImage(sunBody.image,0,0);
  for(const l of layers){ctx.save();if(l.type==='cloud'){ctx.translate((l.edgeRight?(1+Math.sin(time*.28+l.phase))*.5:Math.sin(time*.28+l.phase))*l.amplitude,Math.sin(time*.48+l.phase)*3.5);ctx.drawImage(l.image,l.x,l.y);}else if(l.type==='name'){ctx.translate(l.x+l.w/2,l.y+l.h/2);ctx.rotate(Math.sin(time*1.12+l.phase)*.018);ctx.drawImage(l.image,-l.w/2,-l.h/2);}else if(l.type==='item'){ctx.translate(0,Math.sin(time*1.2+l.phase)*4);ctx.drawImage(l.image,l.x,l.y);}else{ctx.translate(l.x+l.w*.5,l.y+l.h-2);ctx.rotate(Math.sin(time*1.5+l.phase)*.018);ctx.drawImage(l.image,-l.w*.5,-l.h+2);}ctx.restore();}
  for(const[x,y,rx,ry,dog]of eyes)eye(x,y,rx,ry,reduce.matches?0:blink(time,dog==='seven'?4.9:5.7,dog==='seven'?3.7:1.9));
 }
 function frame(now){if(last)t+=Math.min((now-last)/1000,.05);last=now;draw(t);raf=requestAnimationFrame(frame);}
 function animate(){cancelAnimationFrame(raf);last=0;if(ready&&active&&!document.hidden&&!reduce.matches)raf=requestAnimationFrame(frame);else if(ready)draw(t);}
 function musicState(){const on=!audio.paused;musicButton.textContent=on?'♪ MUSIC ON':'♪ MUSIC OFF';musicButton.setAttribute('aria-pressed',String(on));musicButton.setAttribute('aria-label',on?'Turn music off':'Turn music on');}
 async function playMusic(){if(document.hidden)return;try{await audio.play();}catch{}musicState();}
 musicButton.addEventListener('click',()=>{musicExplicit=true;wantsMusic=!wantsMusic;if(wantsMusic)playMusic();else{audio.pause();musicState();}});
 function leave(){active=false;animate();}
 start.addEventListener('click',()=>{start.classList.add('is-pressed');setTimeout(()=>start.classList.remove('is-pressed'),200);const event=new CustomEvent('dograce:start',{bubbles:true,cancelable:true,detail:{character:null}});if(!start.dispatchEvent(event))return;const next=start.dataset.nextPage||window.DOG_RACE_NEXT_PAGE;if(next){leave();location.assign(next);}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.pause();musicState();}else if(wantsMusic)playMusic();animate();});window.addEventListener('pagehide',()=>{leave();audio.pause();});window.addEventListener('pageshow',()=>{active=!document.getElementById('home-screen').hidden;animate();});reduce.addEventListener('change',animate);
 window.DogRaceHome={debug:{},get ready(){return ready;},renderAt(time){cancelAnimationFrame(raf);t=time;draw(time);},resume:animate,enter(){active=true;animate();if(wantsMusic)playMusic();},stop:leave,goTo(url){start.dataset.nextPage=url;},enableMusic(){if(!musicExplicit)wantsMusic=true;if(wantsMusic)playMusic();},get music(){return{playing:!audio.paused,wanted:wantsMusic,loop:audio.loop,volume:audio.volume,currentTime:audio.currentTime};}};
 image.onload=()=>{try{build();ready=true;scene.setAttribute('aria-busy','false');start.disabled=false;draw(0);animate();}catch(e){ctx.drawImage(image,0,0,W,H);scene.setAttribute('aria-busy','false');start.disabled=false;console.error(e);}};image.src=ART;
})();

}
