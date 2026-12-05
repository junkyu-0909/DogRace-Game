/* 同一个 HTML 内切换：首页 → 选角色 → 比赛。 */
function initPageNavigation(){
 const pages={home:document.getElementById('home-screen'),characters:document.getElementById('character-screen'),race:document.getElementById('race-screen')};let current=null;
 function show(page,{historyMode='push',focus=true,character=null}={}){
  page=pages[page]?page:'home';if(current===page&&page!=='race')return;const previous=current;
  if(previous==='race')window.DogRaceGame.leave();current=page;
  for(const [key,element]of Object.entries(pages))element.hidden=key!==page;
  document.body.dataset.page=page;document.getElementById('global-music').hidden=page==='home';
  document.title=page==='home'?'DOG RACE':page==='characters'?'Choose Your Dog · DOG RACE':'Run Through the Park · DOG RACE';
  if(page==='home'){window.DogRaceSelect.leave();window.DogRaceHome.enter();if(focus)document.getElementById('start-game').focus({preventScroll:true});}
  else{window.DogRaceHome.stop();if(page==='characters'){window.DogRaceSelect.enter();if(focus)document.querySelector('[role=radio][aria-checked=true]')?.focus({preventScroll:true});}else{window.DogRaceSelect.leave();window.DogRaceGame.enter(character||window.DogRaceSelect.selected);}}
  if(historyMode==='push')history.pushState({page},'','#'+page);else if(historyMode==='replace')history.replaceState({page},'','#'+page);
  window.dispatchEvent(new CustomEvent('dograce:pagechange',{detail:{page}}));
 }
 document.addEventListener('dograce:start',e=>{e.preventDefault();window.DogRaceHome.enableMusic();show('characters');});
 document.addEventListener('dograce:go',e=>{e.preventDefault();window.DogRaceHome.enableMusic();show('race',{character:e.detail.id});});
 document.querySelector('#character-screen .back').addEventListener('click',e=>{e.preventDefault();show('home');});
 const readHash=()=>{const p=location.hash.slice(1);show(p==='characters'?'characters':p==='race'?'race':'home',{historyMode:'none',focus:false});};
 window.addEventListener('popstate',readHash);window.addEventListener('hashchange',()=>{if(location.hash.slice(1)!==current)readHash();});
 window.DogRaceApp={show,get page(){return current},get selectedCharacter(){return window.DogRaceSelect.selected;}};
 const gm=document.getElementById('global-music');gm.addEventListener('click',()=>document.getElementById('music').click());
 const sync=()=>{const m=window.DogRaceHome.music;gm.textContent=m.wanted?'♪ MUSIC ON':'♪ MUSIC OFF';gm.setAttribute('aria-pressed',String(m.wanted));gm.setAttribute('aria-label',m.wanted?'Turn music off':'Turn music on');};new MutationObserver(sync).observe(document.getElementById('music'),{attributes:true,attributeFilter:['aria-pressed']});sync();
 show(location.hash==='#characters'?'characters':'home',{historyMode:'replace',focus:false});
}
