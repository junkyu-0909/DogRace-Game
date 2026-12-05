/* 比赛逻辑、体感控制与用户已加入的展示模式/张嘴补丁。 */
function initRace(){
 'use strict';
 const $=id=>document.getElementById(id),canvas=$('race-canvas'),ctx=canvas.getContext('2d');
 const CONFIG=Object.freeze({baseSpeed:220,length:13200,gravity:1050,jumpVelocity:570,boostSeconds:2.7,boostMultiplier:1.4,slowSeconds:1.3,slowMultiplier:.55,boneCount:5});
 const COURSE=Object.freeze([[6,'bone'],[12,'hay'],[18,'bolt'],[25,'bone'],[31,'rock'],[37,'bone'],[37.65,'bone'],[43,'hay'],[48,'bolt'],[52,'bone'],[56,'rock']].map(([seconds,type])=>Object.freeze({x:seconds*CONFIG.baseSpeed,type})));
 const NAMES={seven:'Seven',milk:'Milk Tea'},images={},reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let game=null,active=false,raf=0,last=0,W=1280,H=720,uiTime=0,ready=false,mode=null,noticeUntil=0,focusedBefore=null,skyPattern=null,soilPattern=null;
 const track={stream:null,session:0,loading:false,worker:null,workerReady:false,busy:false,pending:null,lastCapture:0,lastVideo:-1,pose:null,face:null,bodyAt:-1e6,faceAt:-1e6,hands:false,raised:false,clap:false,clapArmed:false,lastJump:-1e6,mouth:false,mouthBase:[],lastGood:0,readySince:0,ms:0,armature:null,failed:false};
 const readyPromise=Promise.all(Object.entries(RACE_ASSETS).map(([key,src])=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{images[key]=im;resolve()};im.onerror=()=>reject(new Error('Unable to load '+key));im.src=src;}))).then(()=>{ready=true;updateSetup();return true;}).catch(e=>{announce('Artwork could not load. Please reload.',60);$('race-setup-status').textContent=e.message;throw e;});
 function freshGame(id){return{id:NAMES[id]?id:'seven',state:'setup',distance:0,time:0,cycle:0,y:0,vy:0,airTime:0,land:0,boost:0,boostGlow:0,slow:0,bones:0,boosts:0,hits:0,cleared:0,eatUntil:0,mouthHeld:false,events:COURSE.map(e=>({...e,done:false,result:null})),particles:[],confetti:[],countdown:3.1,finishTime:null};}
 function reset(id){game=freshGame(id);$('racer-name').textContent=NAMES[game.id];$('race-dialog-title').textContent='Ready, '+NAMES[game.id]+'?';$('race-dialog-eyebrow').textContent='A LITTLE PARK ADVENTURE';$('race-dialog-copy').textContent='A one-minute course. Five bones to eat, two boosts to catch, and four obstacles to jump!';$('race-announcement').hidden=true;$('race-start').disabled=true;setOverlay('setup');updateHUD();return game;}
 function enter(id){stopCamera();mode=null;active=true;uiTime=0;reset(id);$('race-mode-label').textContent='YOUR DOG, YOUR ADVENTURE';$('race-enable-camera').textContent='USE CAMERA';$('race-setup-status').textContent='Choose how you want to play.';track.failed=false;last=performance.now();resize();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);setTimeout(()=>$('race-dialog').focus({preventScroll:true}),0);}
 function leave(){active=false;cancelAnimationFrame(raf);stopCamera();clearNotice();if(game)game.state='left';}
 function resize(){const r=canvas.getBoundingClientRect();if(!r.width)return;W=r.width<700?640:1280;H=Math.round(W*r.height/r.width);const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
 function setOverlay(panel){$('race-overlay').hidden=!panel;for(const p of ['setup','paused','results'])$('race-'+p).hidden=p!==panel;if(panel){focusedBefore=document.activeElement;requestAnimationFrame(()=>$('race-dialog').focus({preventScroll:true}));}else{canvas.tabIndex=0;canvas.focus({preventScroll:true});}$('race-pause').disabled=!!panel;document.querySelector('.race-stage').dataset.state=game?.state||'setup';}
 function announce(message,seconds=1.8){$('race-announcement').textContent=message;$('race-announcement').hidden=false;noticeUntil=uiTime+seconds;}
 function clearNotice(){noticeUntil=0;$('race-announcement').hidden=true;}
 function cameraFresh(){const n=performance.now();return track.stream&&track.workerReady&&n-track.bodyAt<900&&n-track.faceAt<900&&track.hands;}
 function updateSetup(){if(!game||game.state!=='setup')return;$('race-start').disabled=!ready||!mode||(mode==='camera'&&(!cameraFresh()||performance.now()-track.readySince<500));}
 function manual(){track.session++;stopCamera();mode='manual';$('race-mode-label').textContent='KEYBOARD / TOUCH';$('race-camera-status').textContent='Keyboard / touch controls';$('race-enable-camera').textContent='USE CAMERA';$('race-setup-status').textContent='SPACE or ↑ to jump · F to eat. The on-screen buttons work too.';document.querySelector('.race-how').innerHTML='<p><b>JUMP</b> Press SPACE or ↑, or tap JUMP.</p><p><b>EAT</b> Tap F or EAT when a bone reaches the mouth. Release and press again for the next bone.</p><p><b>BOOST</b> Jump up to catch the golden lightning!</p>';updateSetup();}
 function start(){if(!game||game.state!=='setup'||!ready||!mode)return;if(mode==='camera'&&!cameraFresh()){announce('Step into the camera view first.');return;}game.state='countdown';game.countdown=3.1;game.mouthHeld=false;track.raised=false;track.clap=false;track.mouth=false;track.lastGood=performance.now();setOverlay(null);announce('3',5);last=performance.now();}
 function pause(message='Take a little breather.'){if(!game||!['running','countdown'].includes(game.state))return;game.beforePause=game.state;game.state='paused';game.mouthHeld=false;game.eatUntil=0;$('race-dialog-title').textContent='A little paws.';$('race-dialog-eyebrow').textContent='PAUSED';$('race-dialog-copy').textContent=NAMES[game.id]+' is waiting for you.';$('race-pause-copy').textContent=message;$('race-recalibrate').hidden=mode!=='camera';clearNotice();setOverlay('paused');}
 function resume(){if(!game||game.state!=='paused')return;if(mode==='camera'&&!cameraFresh()){$('race-pause-copy').textContent='Show your face and both hands in the live preview, or use CHECK CAMERA.';return;}game.state=game.beforePause==='countdown'?'countdown':'running';track.lastGood=performance.now();track.mouth=false;track.clap=false;track.raised=false;game.mouthHeld=false;game.eatUntil=0;last=performance.now();setOverlay(null);}
 function recalibrate(){if(!game)return;game.state='setup';$('race-dialog-title').textContent='Check your camera';$('race-dialog-copy').textContent='Your progress is saved. Try your gestures before continuing.';$('race-start').textContent='KEEP RUNNING';game.recalibrating=true;setOverlay('setup');enableCamera();}
 function jump(){if(!game||!['running','setup'].includes(game.state)||game.y>1||game.vy!==0)return false;game.vy=CONFIG.jumpVelocity;game.airTime=0;game.land=0;$('race-jump').classList.add('is-active');setTimeout(()=>$('race-jump').classList.remove('is-active'),130);return true;}
 function mouth(open){if(!game)return;if(open&&!game.mouthHeld){game.eatUntil=game.time+.85;$('race-eat').classList.add('is-active');setTimeout(()=>$('race-eat').classList.remove('is-active'),150);}game.mouthHeld=open;}
 function eatTap(){mouth(false);mouth(true);mouth(false);}
 function addParticles(x,y,color,count=12){if(!game)return;for(let i=0;i<count;i++)game.particles.push({x,y,vx:-80-Math.random()*130,vy:(Math.random()-.5)*140,life:.6+Math.random()*.4,max:1,color});if(game.particles.length>140)game.particles.splice(0,game.particles.length-140);}
 function finish(){game.state='finished';game.finishTime=game.time;game.y=0;game.vy=0;clearNotice();$('race-dialog-title').textContent=game.bones===5?'What a lovely run!':'You made it!';$('race-dialog-eyebrow').textContent='HOORAY, '+NAMES[game.id].toUpperCase()+'!';$('race-dialog-copy').textContent='A little adventure, a very good dog.';$('result-bones').textContent=game.bones+' / 5';$('result-time').textContent=formatTime(game.time,true);$('result-jumps').textContent=game.cleared+' / 4';for(let i=0;i<100;i++)game.confetti.push({x:Math.random()*W,y:-Math.random()*H*.65,vx:(Math.random()-.5)*100,vy:45+Math.random()*100,r:Math.random()*6,a:Math.random()*6,color:['#ef9bb2','#f3c76c','#9ebc86','#b7a1cc','#fff4d4'][i%5]});game.celebration=0;celebrateSound();setOverlay('results');}
 function step(dt){if(!game)return;const g=game;if(g.state==='countdown'){g.countdown-=dt;const number=Math.ceil(g.countdown);if(g.countdown<=0){g.state='running';clearNotice();track.lastGood=performance.now();document.querySelector('.race-stage').dataset.state='running';}else $('race-announcement').textContent=number>0?String(Math.min(3,number)):'GO!';return;}
  if(g.state==='setup'){physics(dt);return;}if(g.state!=='running')return;
  const speed=CONFIG.baseSpeed*(g.boost>0?CONFIG.boostMultiplier:1)*(g.slow>0?CONFIG.slowMultiplier:1),travel=Math.min(speed*dt,CONFIG.length-g.distance),used=travel/speed;g.time+=used;g.distance+=travel;g.cycle+=used*(g.boost>0?1.25:1)*(g.slow>0?.8:1);g.boost=Math.max(0,g.boost-used);g.slow=Math.max(0,g.slow-used);g.boostGlow+=(Number(g.boost>0)-g.boostGlow)*Math.min(1,dt*5);physics(used);
  for(const e of g.events){if(e.done)continue;const dx=e.x-g.distance;
   if(e.type==='bone'&&Math.abs(dx-49)<45&&g.y<26&&g.eatUntil>g.time){e.done=true;e.result='collected';g.bones++;g.eatUntil=0;announce('+1 BONE');const p=layout();addParticles(p.dogX+50*p.scale,p.ground-77*p.scale,'#ffe8a5');}
   else if(e.type==='bolt'&&Math.abs(dx-30)<48&&g.y>76&&g.y<178){e.done=true;e.result='collected';g.boost=CONFIG.boostSeconds;g.boosts++;announce('SPEED BOOST!');const p=layout();addParticles(p.dogX,p.ground-g.y*p.scale-50*p.scale,'#ffe69b',20);}
   else if((e.type==='hay'||e.type==='rock')&&dx<34){e.done=true;if(g.y>73){g.cleared++;e.result='cleared';}else{g.hits++;g.slow=CONFIG.slowSeconds;e.result='hit';announce('Oops! Keep going.');}}
   else if(dx<-110){e.done=true;e.result='missed';}
  }
  if(g.distance>=CONFIG.length)finish();
 }
 function physics(dt){const g=game;g.land=Math.max(0,g.land-dt);if(g.y>0||g.vy>0){g.airTime+=dt;g.y+=g.vy*dt-.5*CONFIG.gravity*dt*dt;g.vy-=CONFIG.gravity*dt;if(g.y<=0){g.y=0;g.vy=0;g.land=.14;}}}
 function layout(){const scale=Math.max(.68,Math.min(1,W/1280));return{scale,dogX:W<800?W*.23:W*.2,ground:H*(W<800?.79:.835)};}
 function formatTime(t,precise=false){const m=Math.floor(t/60),s=Math.floor(t%60);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+(precise?'.'+Math.floor(t%1*10):'');}
 function updateHUD(){if(!game)return;$('bone-score').textContent=game.bones+' / 5';$('race-time').textContent=formatTime(game.time);const percent=game.distance/CONFIG.length*100;$('race-progress-fill').style.width='calc('+Math.min(100,percent)+'% - '+(percent>0?'8':'0')+'px)';document.querySelector('.race-progress').setAttribute('aria-valuenow',Math.round(percent));}
 function drawTiled(im,scale,top,scroll,source=null){const tileW=(source?.w||im.width)*scale,tileH=(source?.h||im.height)*scale,offset=((scroll%(tileW*2))+tileW*2)%(tileW*2);for(let k=-1;k<Math.ceil(W/tileW)+3;k++){const x=k*tileW-offset;let dx=x,dy=top;ctx.save();if(k%2){ctx.translate(x+tileW,top);ctx.scale(-1,1);dx=dy=0;}if(source)ctx.drawImage(im,source.x,source.y,source.w,source.h,dx,dy,tileW+1,tileH);else ctx.drawImage(im,dx,dy,tileW+1,tileH);ctx.restore();}}
 function sprite(im,x,y,width){const h=width*im.height/im.width;ctx.drawImage(im,x-width/2,y-h,width,h);}
 function drawScenery(p){const g=game,park=images.park;if(!park)return;if(!skyPattern){const tile=document.createElement('canvas');tile.width=400;tile.height=180;tile.getContext('2d').drawImage(park,400,0,400,180,0,0,400,180);skyPattern=ctx.createPattern(tile,'repeat');const soil=document.createElement('canvas');soil.width=400;soil.height=64;soil.getContext('2d').drawImage(park,0,650,400,64,0,0,400,64);soilPattern=ctx.createPattern(soil,'repeat');}ctx.fillStyle=skyPattern;ctx.fillRect(0,0,W,H);const scale=Math.min(H/724,W/1050),top=p.ground-583*scale;drawTiled(park,scale,top,g.distance*.28*p.scale);drawTiled(park,scale,p.ground,g.distance*p.scale,{x:0,y:583,w:park.width,h:park.height-583});if(p.ground+141*scale<H){ctx.fillStyle=soilPattern;ctx.fillRect(0,p.ground+140*scale,W,H-p.ground-140*scale);}
  if(images.sun){const sunW=92*p.scale;ctx.drawImage(images.sun,40*p.scale,Math.min(top+105,H*.23)+Math.sin(uiTime*.75)*4,sunW,sunW*images.sun.height/images.sun.width);}
  const cloudW=145*p.scale,spacing=430*p.scale,offset=(g.distance*.12*p.scale+uiTime*7)%spacing;for(let i=-1;i<W/spacing+2;i++){const x=i*spacing-offset,y=Math.max(H*.18,top+140)+(i%2===0?0:60*p.scale)+Math.sin(uiTime*.4+i)*5;ctx.globalAlpha=.85;ctx.drawImage(images.cloud,x,y,cloudW,cloudW*images.cloud.height/images.cloud.width);ctx.globalAlpha=1;}
 }
 function drawGlowItem(e,x,p){const key=e.type,w=(key==='bone'?60:50)*p.scale,y=p.ground-(key==='bone'?77:173)*p.scale;ctx.save();ctx.shadowBlur=(14+Math.sin(uiTime*4)*3)*p.scale;ctx.shadowColor='#ffe7a1';sprite(images[key],x,y+w*.5,w);ctx.shadowBlur=0;if(!reduced.matches){for(let n=0;n<3;n++){const phase=uiTime*1.8+n*2.1,tx=x+Math.cos(phase)*w*.72,ty=y+Math.sin(phase)*w*.65,size=(2+Math.sin(phase*2))*p.scale;ctx.strokeStyle='#fff5cc';ctx.lineWidth=2*p.scale;ctx.beginPath();ctx.moveTo(tx-size,ty);ctx.lineTo(tx+size,ty);ctx.moveTo(tx,ty-size);ctx.lineTo(tx,ty+size);ctx.stroke();}}ctx.restore();}
 function drawFlag(x,p){const im=images.finish,w=94*p.scale,h=w*im.height/im.width;ctx.save();ctx.translate(x-w/2,p.ground-h);const slices=18,sw=im.width/slices;for(let j=0;j<slices;j++){const wave=reduced.matches?0:Math.sin(uiTime*4-j*.4)*2.5*p.scale*(j/slices);ctx.drawImage(im,j*sw,0,sw,im.height,j*w/slices,wave,w/slices+.7,h);}ctx.restore();}
 function drawDog(p){const g=game,size=205*p.scale;let key=g.id+'Run',f=Math.floor(g.cycle/.12)%8;if(g.state!=='running'){key=g.id+'Jump';f=0;}if(g.y>0){key=g.id+'Jump';f=g.vy>350?2:g.vy>100?3:g.vy>-100?4:g.vy>-340?5:6;}else if(g.land>0){key=g.id+'Jump';f=6;}const im=images[key];if(!im)return;const y=p.ground-g.y*p.scale;ctx.save();ctx.fillStyle='#83665729';ctx.beginPath();ctx.ellipse(p.dogX,p.ground+4,64*p.scale*(1-g.y/600),8*p.scale,0,0,Math.PI*2);ctx.fill();
  if(g.boostGlow>.02){ctx.save();ctx.globalAlpha=g.boostGlow;const grad=ctx.createLinearGradient(p.dogX-260*p.scale,0,p.dogX+15*p.scale,0);grad.addColorStop(0,'#ffe7a100');grad.addColorStop(.65,'#ffe7a16b');grad.addColorStop(1,'#fff0bacc');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(p.dogX+5*p.scale,y-105*p.scale);ctx.quadraticCurveTo(p.dogX-130*p.scale,y-88*p.scale,p.dogX-280*p.scale,y-56*p.scale);ctx.quadraticCurveTo(p.dogX-140*p.scale,y-45*p.scale,p.dogX,y-12*p.scale);ctx.closePath();ctx.fill();if(!reduced.matches){ctx.strokeStyle='#fff4bd';ctx.lineWidth=3*p.scale;ctx.lineCap='round';for(let i=0;i<5;i++){const end=p.dogX-80*p.scale-((uiTime*320+i*39)%160)*p.scale,sy=y-(20+i*18)*p.scale;ctx.beginPath();ctx.moveTo(end,sy);ctx.lineTo(end-40*p.scale,sy);ctx.stroke();}}ctx.restore();}
  drawDogWithMouth(im,f,key,p.dogX-size*.5,y-size*.905,size);ctx.restore();
 }
 function drawCelebration(dt){const g=game;if(g.state!=='finished')return;g.celebration+=dt;if(reduced.matches)return;for(const q of g.confetti){q.x+=q.vx*dt;q.y+=q.vy*dt;q.r+=dt*2;if(q.y>H+20){if(g.celebration<6){q.y=-20;q.x=Math.random()*W;}else continue;}ctx.save();ctx.translate(q.x,q.y);ctx.rotate(q.r);ctx.fillStyle=q.color;ctx.globalAlpha=Math.max(0,1-(g.celebration-7)/2);ctx.fillRect(-3,-5,6,10);ctx.restore();}if(g.celebration<7){for(let i=0;i<3;i++){const phase=(g.celebration+i*.7)%2.2,alpha=Math.max(0,1-phase/1.7);if(phase>1.7)continue;const cx=W*(.16+i*.34),cy=H*(.23+(i%2)*.1);ctx.globalAlpha=alpha;ctx.strokeStyle=['#ef9bb2','#f3c76c','#b7a1cc'][i];ctx.lineWidth=2;for(let j=0;j<16;j++){const a=j*Math.PI/8,r=phase*65+8;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r*.7,cy+Math.sin(a)*r*.7);ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);ctx.stroke();}ctx.globalAlpha=1;}}}
 function draw(dt=0){if(!ready||!game)return;ctx.clearRect(0,0,W,H);const p=layout();drawScenery(p);for(const e of game.events){if(e.done&&e.result==='collected')continue;const x=p.dogX+(e.x-game.distance)*p.scale;if(x<-160||x>W+150)continue;if(e.type==='bone'||e.type==='bolt')drawGlowItem(e,x,p);else sprite(images[e.type],x,p.ground+2*p.scale,(e.type==='hay'?112:115)*p.scale);}const flagX=p.dogX+(CONFIG.length-game.distance)*p.scale;if(flagX<W+100)drawFlag(flagX,p);drawDog(p);for(const q of game.particles){q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;ctx.globalAlpha=Math.max(0,q.life);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,2.5*p.scale,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;game.particles=game.particles.filter(q=>q.life>0);if(game.boost>0&&!reduced.matches&&Math.random()<.45)addParticles(p.dogX-55*p.scale,p.ground-game.y*p.scale-8*p.scale,'#fff1b5',1);drawCelebration(dt);}
 function frame(now){if(!active)return;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;uiTime+=dt;step(dt);processCamera(now);if(noticeUntil&&uiTime>noticeUntil)clearNotice();updateHUD();draw(dt);raf=requestAnimationFrame(frame);}
 function celebrateSound(){if(window.DogRaceHome?.music?.wanted===false)return;try{const A=window.AudioContext||window.webkitAudioContext,a=new A();const gain=a.createGain();gain.gain.value=.075;gain.connect(a.destination);for(const [i,n]of [523.25,659.25,783.99,1046.5].entries()){const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.115;o.type='sine';o.frequency.value=n;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.45,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.45);o.connect(g);g.connect(gain);o.start(t);o.stop(t+.5);}setTimeout(()=>a.close(),1500);}catch{}}
 /* ==================== Offline, single-person camera inference ==================== */
 function workerSource(){return `let pose,face,canvas,ctx,last=0;function bytes(s){const a=atob(s),b=new Uint8Array(a.length);for(let i=0;i<a.length;i++)b[i]=a.charCodeAt(i);return b;}function url(a,t){return URL.createObjectURL(new Blob([a],{type:t}));}self.onmessage=async e=>{const d=e.data;try{if(d.type==='init'){const v=d.vision,lib=await import(url(bytes(v.library),'text/javascript')),files={wasmLoaderPath:url(bytes(v.loader),'text/javascript'),wasmBinaryPath:url(bytes(v.wasm),'application/wasm')};pose=await lib.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:bytes(v.pose),delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.35,minPosePresenceConfidence:.35,minTrackingConfidence:.4});face=await lib.FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:bytes(v.face),delegate:'CPU'},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,minFaceDetectionConfidence:.35,minFacePresenceConfidence:.35,minTrackingConfidence:.4});canvas=new OffscreenCanvas(960,540);ctx=canvas.getContext('2d');self.postMessage({type:'ready'});return;}if(d.type==='frame'){const t=performance.now();ctx.drawImage(d.bitmap,0,0,960,540);d.bitmap.close();last=Math.max(d.time,last+.1);const p=pose.detectForVideo(canvas,last),f=face.detectForVideo(canvas,last);self.postMessage({type:'result',id:d.id,poses:p.landmarks,faces:f.faceLandmarks,blend:f.faceBlendshapes,ms:performance.now()-t});}}catch(e){self.postMessage({type:'error',message:String(e.stack||e)});}};`;}
 function loadVision(){if(track.workerReady)return Promise.resolve();if(track.pending)return track.pending;track.pending=new Promise((resolve,reject)=>{try{const u=URL.createObjectURL(new Blob([workerSource()],{type:'text/javascript'})),w=new Worker(u);URL.revokeObjectURL(u);track.worker=w;const fail=message=>{track.busy=false;track.failed=true;if(!track.workerReady){track.pending=null;w.terminate();track.worker=null;reject(new Error(message));}else{$('race-camera-status').textContent='Tracking stopped. Pause and check camera.';pause('Tracking stopped. Use CHECK CAMERA to reconnect.');track.workerReady=false;track.pending=null;w.terminate();track.worker=null;}};w.onerror=e=>fail(e.message||'Camera recognition could not start.');w.onmessage=e=>{const d=e.data;if(d.type==='ready'){track.workerReady=true;resolve();}else if(d.type==='error')fail(d.message);else if(d.type==='result'){track.busy=false;track.ms=d.ms;handleTracking(d,performance.now());}};w.postMessage({type:'init',vision:VISION});}catch(e){track.pending=null;reject(e);}});return track.pending;}
 async function enableCamera(){if(track.loading)return;const session=++track.session;track.loading=true;track.failed=false;mode='camera';$('race-enable-camera').disabled=true;$('race-start').disabled=true;$('race-mode-label').textContent='CAMERA CONTROL';$('race-setup-status').textContent='Opening camera and loading local recognition…';document.querySelector('.race-how').innerHTML='<p><b>JUMP</b> Raise BOTH hands above your shoulders, or bring your palms together. Lower or separate them before jumping again.</p><p><b>EAT</b> Open your mouth near a bone. Close and reopen for the next one.</p><p><b>CHECK</b> Keep your face, shoulders and hands visible in the LIVE preview.</p>';try{if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires localhost or HTTPS. Keyboard / touch is available.');track.stream?.getTracks().forEach(t=>t.stop());const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30},facingMode:'user'},audio:false});if(session!==track.session){stream.getTracks().forEach(t=>t.stop());return;}track.stream=stream;$('race-video').srcObject=stream;await $('race-video').play();if(session!==track.session)return;$('race-camera-empty').hidden=true;$('race-camera-live').hidden=false;$('race-camera-status').textContent='Loading local recognition…';await loadVision();if(session!==track.session)return;track.bodyAt=track.faceAt=-1e6;track.mouthBase=[];track.mouth=track.raised=track.clap=false;track.readySince=0;track.lastGood=performance.now();track.lastVideo=-1;$('race-enable-camera').textContent='RECALIBRATE';$('race-setup-status').textContent='Show your face, shoulders and hands. Keep your mouth relaxed, then try the gestures.';stream.getVideoTracks()[0].addEventListener('ended',()=>{if(mode==='camera'&&active){track.bodyAt=track.faceAt=-1e6;pause('Camera disconnected. Use CHECK CAMERA to reconnect.');}});}catch(e){if(session!==track.session)return;track.failed=true;$('race-setup-status').textContent=e.name==='NotAllowedError'?'Camera permission was not granted. Allow it and retry, or choose KEYBOARD / TOUCH.':e.message;$('race-camera-status').textContent='Camera unavailable · retry or choose keyboard';}finally{if(session===track.session){track.loading=false;$('race-enable-camera').disabled=false;updateSetup();}}}
 function stopCamera(){track.session++;track.loading=false;track.stream?.getTracks().forEach(t=>t.stop());track.stream=null;$('race-video').srcObject=null;$('race-camera-empty').hidden=false;$('race-camera-live').hidden=true;track.bodyAt=track.faceAt=-1e6;track.hands=false;track.pose=track.face=null;track.readySince=0;track.mouth=false;track.raised=false;track.clap=false;track.clapArmed=false;ctxSkeleton.clearRect(0,0,640,360);$('race-enable-camera').disabled=false;for(const id of ['body-signal','mouth-signal','jump-signal'])$(id).className='';$('body-signal').textContent='BODY —';$('mouth-signal').textContent='MOUTH —';$('jump-signal').textContent='JUMP —';}
 function handleTracking(d,now){const lm=d.poses?.[0],face=d.faces?.[0];track.ms=d.ms||0;if(lm?.[11]&&lm?.[12]){track.pose=lm;track.bodyAt=now;const a=lm[15],b=lm[16],l=lm[11],r=lm[12];track.hands=!!a&&!!b&&Math.min(a.visibility??1,b.visibility??1)>.25&&a.x>.005&&a.x<.995&&b.x>.005&&b.x<.995&&a.y>.005&&b.y>.005;if(track.hands){const span=Math.max(.08,Math.hypot(l.x-r.x,l.y-r.y)),shoulder=(l.y+r.y)/2,raised=a.y<shoulder-span*.12&&b.y<shoulder-span*.12,hip=((lm[23]?.y||.9)+(lm[24]?.y||.9))/2,apart=Math.hypot(a.x-b.x,a.y-b.y)>span*.95,clap=Math.hypot(a.x-b.x,a.y-b.y)<span*.72&&Math.max(a.y,b.y)<hip&&Math.min(a.y,b.y)>shoulder-span*1.8;if(apart)track.clapArmed=true;if(((raised&&!track.raised)||(clap&&!track.clap&&track.clapArmed))&&now-track.lastJump>420){track.lastJump=now;if(clap)track.clapArmed=false;if(mode==='camera')jump();}track.raised=raised;track.clap=clap;}else{track.raised=track.clap=false;}}
  if(face?.[13]&&face?.[14]&&face?.[78]&&face?.[308]){track.face=face;track.faceAt=now;const ratio=Math.hypot(face[13].x-face[14].x,face[13].y-face[14].y)/Math.max(.01,Math.hypot(face[78].x-face[308].x,face[78].y-face[308].y)),jaw=d.blend?.[0]?.categories?.find(x=>x.categoryName==='jawOpen')?.score??0;if(game?.state==='setup'&&ratio<.14&&jaw<.12&&track.mouthBase.length<30)track.mouthBase.push(ratio);const sorted=[...track.mouthBase].sort((a,b)=>a-b),base=sorted.length?sorted[Math.floor(sorted.length*.2)]:.035,threshold=Math.max(track.mouth?.095:.145,base+(track.mouth?.04:.085)),open=ratio>threshold||jaw>(track.mouth?.11:.19);track.mouth=open;if(mode==='camera')mouth(open);}
  if(now-track.faceAt>500){track.mouth=false;mouth(false);}cameraFeedback(now);
 }
 const ctxSkeleton=$('race-skeleton').getContext('2d');
 function cameraFeedback(now){if(mode!=='camera')return;const body=now-track.bodyAt<900,face=now-track.faceAt<900,hands=body&&track.hands,good=body&&face&&hands;if(good){track.lastGood=now;if(!track.readySince)track.readySince=now;}else track.readySince=0;
  $('body-signal').textContent=body?(hands?'BODY ✓':'SHOW HANDS'):'SHOW BODY';$('body-signal').className=body&&hands?'seen':'';$('mouth-signal').textContent=face?(track.mouth?'MOUTH OPEN ✓':'MOUTH READY'):'SHOW FACE';$('mouth-signal').className=face?(track.mouth?'triggered':'seen'):'';$('jump-signal').textContent=now-track.lastJump<650?'JUMP ✓':'JUMP READY';$('jump-signal').className=now-track.lastJump<650?'triggered':hands?'seen':'';
  $('race-camera-status').textContent=track.failed?'Tracking unavailable':!track.workerReady?'Loading recognition…':good?'Tracking you · '+Math.round(track.ms)+' ms':!body?'Step back so your shoulders are visible':!face?'Face the camera':'Keep both hands inside the frame';if(game?.state==='setup'&&track.workerReady&&!track.failed&&!track.loading)$('race-setup-status').textContent=good?'You are in view! Test a jump and open your mouth, then start.':!body?'Move back until your face and shoulders are visible.':!face?'Face the camera so it can see your mouth.':'Show both hands in the live preview.';updateSetup();drawSkeleton(now);if(game?.state==='running'&&now-track.lastGood>1800)pause('We lost sight of you. Check the LIVE preview, then continue.');}
 function drawSkeleton(now){ctxSkeleton.clearRect(0,0,640,360);if(now-track.bodyAt>900||!track.pose)return;const lm=track.pose;ctxSkeleton.strokeStyle='#fff9e5';ctxSkeleton.lineWidth=3;ctxSkeleton.lineCap='round';for(const [a,b] of [[11,12],[11,13],[13,15],[12,14],[14,16]]){if(!lm[a]||!lm[b])continue;ctxSkeleton.beginPath();ctxSkeleton.moveTo((1-lm[a].x)*640,lm[a].y*360);ctxSkeleton.lineTo((1-lm[b].x)*640,lm[b].y*360);ctxSkeleton.stroke();}for(const i of [15,16]){if(!lm[i])continue;ctxSkeleton.fillStyle='#f4ce82';ctxSkeleton.beginPath();ctxSkeleton.arc((1-lm[i].x)*640,lm[i].y*360,5,0,Math.PI*2);ctxSkeleton.fill();}}
 function processCamera(now){if(!track.stream||!track.workerReady||mode!=='camera'||track.failed)return;cameraFeedback(now);const v=$('race-video');if(track.busy||v.readyState<2||now-track.lastCapture<66||v.currentTime===track.lastVideo)return;track.busy=true;track.lastCapture=now;track.lastVideo=v.currentTime;const session=track.session;createImageBitmap(v).then(bitmap=>{if(session!==track.session){bitmap.close();track.busy=false;return;}track.worker.postMessage({type:'frame',time:now,bitmap},[bitmap]);}).catch(()=>{track.busy=false;});}
 /* ==================== UI wiring and lifecycle ==================== */
 $('race-enable-camera').onclick=enableCamera;$('race-manual-mode').onclick=manual;$('race-start').onclick=()=>{if(game?.recalibrating){if($('race-start').disabled)return;game.recalibrating=false;game.state='running';game.y=0;game.vy=0;game.eatUntil=0;game.mouthHeld=false;last=performance.now();setOverlay(null);}else start();};
 $('race-pause').onclick=()=>pause();$('race-resume').onclick=resume;$('race-recalibrate').onclick=recalibrate;$('race-jump').onclick=jump;$('race-eat').onclick=eatTap;
 $('race-again').onclick=()=>{const id=game.id;reset(id);$('race-start').textContent='LET’S RUN!';if(mode==='manual')manual();else if(mode==='camera'){$('race-setup-status').textContent='Your camera is still on. Ready for another run?';updateSetup();}};
 $('race-change-dog').onclick=()=>window.DogRaceApp.show('characters');
 document.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){if(game.state==='paused')resume();else if(['running','countdown'].includes(game.state))pause();return;}if(mode!=='manual'||!['running','setup'].includes(game.state)||e.target.closest?.('button,a,input,select'))return;if([' ','ArrowUp','w','W'].includes(e.key)){e.preventDefault();if(!e.repeat)jump();}else if(['f','F'].includes(e.key)){e.preventDefault();if(!e.repeat)mouth(true);}});
 document.addEventListener('keyup',e=>{if(active&&mode==='manual'&&['f','F'].includes(e.key))mouth(false);});
 $('race-dialog').addEventListener('keydown',e=>{if(e.key!=='Tab')return;const buttons=[...$('race-dialog').querySelectorAll('button:not(:disabled)')].filter(b=>!b.hidden&&b.getClientRects().length);if(!buttons.length)return;if(e.shiftKey&&(document.activeElement===buttons[0]||document.activeElement===$('race-dialog'))){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)pause('The game paused while you were away.');last=performance.now();});
 window.addEventListener('blur',()=>{if(active)pause('Ready when you are.');});window.addEventListener('resize',resize);window.addEventListener('pagehide',()=>{leave();track.worker?.terminate();});
 let drawDogWithMouth;

(() => {
  // 展示期间不暂停：漏识别、窗口失焦都不会弹出暂停窗口。
  pause = function () {};
  $('race-pause').hidden = true;

  cameraFresh = () => !!track.stream && track.workerReady;

  updateSetup = function () {
    if (!game || game.state !== 'setup') return;

    $('race-start').disabled =
      !ready ||
      !mode ||
      (mode === 'camera' && !cameraFresh());
  };

  const originalFeedback = cameraFeedback;

  cameraFeedback = function (now) {
    originalFeedback(now);
    if (mode !== 'camera') return;

    if (track.failed) {
      $('race-camera-status').textContent =
        'Camera unavailable · game keeps running · SPACE / F still work';
    } else if (track.workerReady && now - track.faceAt > 1200) {
      $('race-camera-status').textContent =
        'Finding your face… game keeps running';
    } else if (track.workerReady) {
      $('race-camera-status').textContent =
        'Camera on · open your mouth to eat · SPACE / F also work';
    }

    if (game?.state === 'setup' && cameraFresh()) {
      $('race-setup-status').textContent =
        'Camera ready. You can start; detection will continue during the race.';
    }
  };

  // 放大脸部区域，减少站远以后脸太小、张嘴漏识别的问题。
  const originalWorkerSource = workerSource;

  workerSource = () =>
    originalWorkerSource()
      .replaceAll(
        'minFaceDetectionConfidence:.35',
        'minFaceDetectionConfidence:.20'
      )
      .replaceAll(
        'minFacePresenceConfidence:.35',
        'minFacePresenceConfidence:.20'
      )
      .replaceAll(
        'minTrackingConfidence:.4',
        'minTrackingConfidence:.28'
      )
      .replace(
        'const p=pose.detectForVideo(canvas,last),f=face.detectForVideo(canvas,last);',
        `
        const p = pose.detectForVideo(canvas, last);
        let f;
        const lm = p.landmarks?.[0];

        if (lm?.[0] && lm?.[11] && lm?.[12]) {
          const side = Math.min(520, Math.max(
            160,
            Math.hypot(
              (lm[11].x - lm[12].x) * 960,
              (lm[11].y - lm[12].y) * 540
            ) * .95
          ));

          const x = Math.max(
            0,
            Math.min(960 - side, lm[0].x * 960 - side / 2)
          );

          const y = Math.max(
            0,
            Math.min(540 - side, lm[0].y * 540 - side * .63)
          );

          self.faceCrop ||= new OffscreenCanvas(320, 320);

          self.faceCrop.getContext('2d').drawImage(
            canvas, x, y, side, side, 0, 0, 320, 320
          );

          f = face.detectForVideo(self.faceCrop, last);

          for (const points of f.faceLandmarks) {
            for (const pt of points) {
              pt.x = (x + pt.x * side) / 960;
              pt.y = (y + pt.y * side) / 540;
            }
          }

          if (!f.faceLandmarks.length) {
            f = face.detectForVideo(canvas, last + .01);
          }
        } else {
          f = face.detectForVideo(canvas, last);
        }
        `
      );

  // 保留原来的举手、合掌检测，单独调整张嘴检测。
  const originalTracking = handleTracking;
  const originalMouth = mouth;

  let suppressOldMouth = false;
  let filteredRatio = null;

  mouth = function (open) {
    if (suppressOldMouth || !game) return;

    const opening = open && !game.mouthHeld;
    originalMouth(open);

    // 延长吃骨头的有效时间；吃到后仍需闭嘴再张嘴。
    if (open && (opening || game.eatUntil > 0)) {
      game.eatUntil = game.time + 1.25;
    }

    if (open) game.mouthVisualUntil = uiTime + .18;
    if (opening) game.mouthVisualUntil = uiTime + .5;
  };

  handleTracking = function (data, now) {
    const wasOpen = track.mouth;

    suppressOldMouth = true;
    try {
      originalTracking(data, now);
    } finally {
      suppressOldMouth = false;
    }

    track.mouth = wasOpen;
    const face = data.faces?.[0];

    if (face?.[13] && face?.[14] && face?.[78] && face?.[308]) {
      const a = face[13];
      const b = face[14];
      const l = face[78];
      const r = face[308];

      const ratio =
        Math.hypot(a.x - b.x, a.y - b.y) /
        Math.max(.01, Math.hypot(l.x - r.x, l.y - r.y));

      filteredRatio = filteredRatio === null
        ? ratio
        : ratio * .8 + filteredRatio * .2;

      const jaw =
        data.blend?.[0]?.categories?.find(
          item => item.categoryName === 'jawOpen'
        )?.score || 0;

      const samples = track.mouthBase
        .slice()
        .sort((a, b) => a - b);

      const baseline = Math.min(
        .06,
        samples.length
          ? samples[Math.floor(samples.length * .2)]
          : .03
      );

      // 降低张嘴触发门槛，小幅张嘴也更容易触发。
      const threshold = wasOpen
        ? Math.max(.065, baseline + .02)
        : Math.max(.10, baseline + .045);

      const open =
        filteredRatio > threshold ||
        jaw > (wasOpen ? .065 : .12);

      track.mouth = open;
      mouth(open);

      $('mouth-signal').textContent =
        open ? 'MOUTH OPEN ✓' : 'MOUTH READY';

      $('mouth-signal').className =
        open ? 'triggered' : 'seen';
    } else if (now - track.faceAt > 1200) {
      track.mouth = false;
      filteredRatio = null;
      mouth(false);
    }
  };

  // 摄像头模式也能用空格/↑跳跃、F吃骨头，展示时可以补操作。
  document.addEventListener('keydown', event => {
    if (
      !active ||
      mode !== 'camera' ||
      !game ||
      !['running', 'setup'].includes(game.state) ||
      event.target.closest?.('button,a,input,select') ||
      event.repeat
    ) return;

    if (event.code === 'Space' || event.key === 'ArrowUp') {
      event.preventDefault();
      jump();
    } else if (event.key.toLowerCase() === 'f') {
      event.preventDefault();
      mouth(false);
      mouth(true);
      mouth(false);
    }
  });

  // 缓存原素材的嘴部像素，只对嘴部做局部开合。
  const mouths = new Map();

  function mouthFrame(image, frame, key) {
    const cacheKey = key + ':' + frame;
    if (mouths.has(cacheKey)) return mouths.get(cacheKey);

    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;

    const c = cv.getContext('2d', { willReadFrequently: true });

    c.drawImage(
      image,
      frame % 4 * 512,
      Math.floor(frame / 4) * 512,
      512, 512,
      0, 0, 512, 512
    );

    const data = c.getImageData(0, 0, 512, 512).data;
    const marked = new Uint8Array(512 * 512);
    let best = [];

    // 找到舌头所在的粉色区域。
    for (let y = 90; y < 380; y++) {
      for (let x = 270; x < 505; x++) {
        const p = y * 512 + x;
        const n = p * 4;

        if (
          data[n + 3] > 180 &&
          data[n] > 110 &&
          data[n] - data[n + 1] > 28 &&
          data[n + 2] > 65 &&
          data[n] > data[n + 2] * 1.03
        ) {
          marked[p] = 1;
        }
      }
    }

    for (let p = 0; p < marked.length; p++) {
      if (!marked[p]) continue;

      const stack = [p];
      const group = [];
      marked[p] = 0;

      while (stack.length) {
        const q = stack.pop();
        group.push(q);

        for (const n of [q - 1, q + 1, q - 512, q + 512]) {
          if (n >= 0 && n < marked.length && marked[n]) {
            marked[n] = 0;
            stack.push(n);
          }
        }
      }

      if (group.length > best.length) best = group;
    }

    if (best.length < 8) {
      mouths.set(cacheKey, null);
      return null;
    }

    const xs = best.map(n => n % 512);
    const ys = best.map(n => Math.floor(n / 512));
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const box = {
      x: Math.max(0, minX - 11),
      y: Math.max(0, minY - 14),
      w: Math.min(90, maxX - minX + 28),
      h: Math.min(90, maxY - minY + 28)
    };

    const open = document.createElement('canvas');
    open.width = open.height = 512;

    const oc = open.getContext('2d');
    oc.drawImage(cv, 0, 0);

    const pixels = oc.getImageData(0, 0, 512, 512);
    const dst = pixels.data;

    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const rx = box.w / 2;
    const ry = box.h / 2;

    // 嘴部内部拉开，边缘位移逐渐归零，保留原来的毛色和画风。
    for (
      let y = Math.max(0, box.y - ry * .5 | 0);
      y < Math.min(512, box.y + box.h + ry * .5);
      y++
    ) {
      for (let x = box.x; x < Math.min(512, box.x + box.w); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / (ry * 1.5);
        const weight = Math.max(0, 1 - nx * nx - ny * ny);
        if (!weight) continue;

        const sy = Math.max(0, Math.min(
          511,
          Math.round(cy + (y - cy) / (1 + .75 * weight * weight))
        ));

        const to = (y * 512 + x) * 4;
        const from = (sy * 512 + x) * 4;

        for (let k = 0; k < 4; k++) {
          dst[to + k] = data[from + k];
        }
      }
    }

    oc.putImageData(pixels, 0, 0);

    const result = { normal: cv, open, box };
    mouths.set(cacheKey, result);
    return result;
  }

  drawDogWithMouth = function (image, frame, key, x, y, size) {
    const info = mouthFrame(image, frame, key);

    if (!info) {
      ctx.drawImage(
        image,
        frame % 4 * 512,
        Math.floor(frame / 4) * 512,
        512, 512, x, y, size, size
      );
      return;
    }

    const g = game;

    const justEaten = g.events.find(event =>
      event.type === 'bone' &&
      event.result === 'collected' &&
      Math.abs(event.x - g.distance - 49) < 100 &&
      g.time - (g.lastChompTime ?? -999) > .7
    );

    if (justEaten) {
      g.lastChompTime = g.time;
      g.chewUntil = g.time + .65;
    }

    const chewing = g.chewUntil > g.time;
    const opening =
      g.mouthHeld || (g.mouthVisualUntil || 0) > uiTime;

    const useOpen = chewing
      ? Math.floor((g.chewUntil - g.time) * 12) % 2 === 0
      : opening;

    ctx.drawImage(
      useOpen ? info.open : info.normal,
      x, y, size, size
    );

    // 吃到后：骨头向嘴部靠近、缩小消失，同时播放咀嚼动作。
    if (chewing) {
      const mx = x + (info.box.x + info.box.w * .5) / 512 * size;
      const my = y + (info.box.y + info.box.h * .55) / 512 * size;
      const t = Math.min(1, (g.time - (g.chewUntil - .65)) / .3);
      const s = (1 - t) * 24;

      if (s > 1) {
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.drawImage(
          images.bone,
          mx + 24 * (1 - t) - s / 2,
          my - s / 3,
          s, s * .65
        );
        ctx.restore();
      }
    }
  };
})();
 /* 在用户按下 USE CAMERA 后加载识别数据，首页不用提前下载模型。 */
 const loadEmbeddedVision = loadVision;
 loadVision = async function() {
  try { await DogRaceAssetLoader.loadVision(); }
  catch(error) {
   $('race-camera-status').textContent='Recognition files could not load · SPACE / F still work';
   throw error;
  }
  return loadEmbeddedVision();
 };
 window.DogRaceGame={enter,leave,ready:readyPromise,start,pause,resume,jump,mouth,eat:eatTap,chooseManual:manual,enableCamera,config:CONFIG,course:COURSE,get state(){return game?{id:game.id,name:NAMES[game.id],state:game.state,mode,distance:game.distance,time:game.time,y:game.y,vy:game.vy,bones:game.bones,boosts:game.boosts,boost:game.boost,hits:game.hits,cleared:game.cleared,events:game.events.map(e=>({...e})),finishTime:game.finishTime}:null;},get camera(){return{active:!!track.stream,ready:track.workerReady,visible:!$('race-camera-card').hidden,ms:track.ms,bodyFresh:performance.now()-track.bodyAt<900,faceFresh:performance.now()-track.faceAt<900};},advance(seconds){for(let left=seconds;left>0;left-=1/120)step(Math.min(left,1/120));updateHUD();draw();},acceptTracking:handleTracking,render(){draw();}};
}
