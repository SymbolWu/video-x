export function createPlayer({ icon, escape, onClose }) {
 const dialog=document.createElement('dialog');
 dialog.className='player-dialog';
 dialog.setAttribute('aria-labelledby','player-title');
 document.body.append(dialog);

 let movie, versions, index, seconds, duration, playing, timer, hideTimer, switching, trigger;
 let storedVolume=80, muted=false;
 const find=selector=>dialog.querySelector(selector);
 const format=value=>{
  const total=Math.floor(value);
  const hours=Math.floor(total/3600);
  const minutes=Math.floor(total/60)%60;
  const remainder=String(total%60).padStart(2,'0');
  return hours?`${hours}:${String(minutes).padStart(2,'0')}:${remainder}`:`${minutes}:${remainder}`;
 };
 const button=(action,label,symbol)=>`<button type="button" class="player-button" data-player="${action}" aria-label="${label}" title="${label}">${icon(symbol)}</button>`;
 const currentVersion=()=>versions[index]?.name||'版本资料未记录';
 function updateTime(){
  const seek=find('#player-seek');
  seek.value=seconds;
  seek.style.setProperty('--position',`${duration?seconds/duration*100:0}%`);
  seek.setAttribute('aria-valuetext',format(seconds));
  find('#player-position').textContent=format(seconds);
 }
 function reveal(){
  clearTimeout(hideTimer);
  dialog.classList.remove('controls-hidden');
  if(playing&&!find('.player-menu:not([hidden])')){
   hideTimer=setTimeout(()=>{
    if(!dialog.matches(':has(button:focus-visible, input:focus-visible)'))dialog.classList.add('controls-hidden');
   },3000);
  }
 }
 function setPlaying(value){
  playing=value;
  const control=find('[data-player="play"]');
  const label=playing?'暂停':'播放';
  control.innerHTML=icon(playing?'pause':'play');
  control.setAttribute('aria-label',label);
  control.title=label;
  reveal();
 }
 function seek(value){
  seconds=Math.max(0,Math.min(duration,value));
  updateTime();
 }
 function updateVolume(){
  const label=muted||!storedVolume?'取消静音':'静音';
  const control=find('[data-player="mute"]');
  control.innerHTML=icon(muted||!storedVolume?'muted':'volume');
  control.setAttribute('aria-label',label);
  control.title=label;
  find('#player-volume').value=muted?0:storedVolume;
 }
 function closeMenu(){
  const panel=find('.player-menu:not([hidden])');
  if(!panel)return false;
  panel.hidden=true;
  const control=find(`[aria-controls="${panel.id}"]`);
  control.setAttribute('aria-expanded','false');
  control.focus({preventScroll:true});
  reveal();
  return true;
 }
 function toggleMenu(control){
  const panel=find('#'+control.getAttribute('aria-controls'));
  if(!panel.hidden){closeMenu();return}
  closeMenu();
  panel.hidden=false;
  control.setAttribute('aria-expanded','true');
  panel.querySelector('input:checked, button')?.focus({preventScroll:true});
  reveal();
 }
 function updateFullscreen(){
  const control=find('[data-player="fullscreen"]');
  if(!control)return;
  const label=document.fullscreenElement||dialog.classList.contains('viewport-fullscreen')?'退出全屏':'全屏';
  control.setAttribute('aria-label',label);
  control.title=label;
 }
 function escapeTop(){
  if(closeMenu())return;
  if(document.fullscreenElement){void document.exitFullscreen();return}
  if(dialog.classList.contains('viewport-fullscreen')){
   dialog.classList.remove('viewport-fullscreen');updateFullscreen();return;
  }
  dialog.close();
 }
 function sourceOptions(name,items,selected){
  return items.map((label,i)=>`<label><input type="radio" name="${name}" value="${i}" ${i===selected?'checked':''}><span>${escape(label)}</span></label>`).join('');
 }
 function chooseVersion(value){
  if(!versions[value]||value===index)return;
  index=value;
  find('#player-version-label').textContent=currentVersion();
  find('#player-version-trigger').title=currentVersion();
  const status=find('#player-status');
  status.textContent=`正在切换到 ${currentVersion()}`;
  clearTimeout(switching);
  switching=setTimeout(()=>{status.textContent=''},650);
 }
 function open(film,items,active,opener){
  if(dialog.open)return;
  movie=film;
  versions=items;
  index=active;
  trigger=opener;
  duration=Math.round((movie.minutes??0)*60);
  seconds=Math.min(duration,Math.round((movie.progressMinutes??0)*60));
  const art=movie.backdrop||movie.poster;
  const subtitles=movie.chineseSubtitles===true?['关闭','简体中文','English']:['关闭'];
  dialog.innerHTML=`<div class="player-stage" tabindex="-1">
   <div class="player-picture">${art?`<img src="${escape(art)}" alt="">`:icon('film')}</div>
   <header class="player-top">${button('close','关闭播放器','close')}<div><h2 id="player-title">${escape(movie.title)}</h2><p id="player-version-label">${escape(currentVersion())}</p></div><span class="player-demo">播放演示</span></header>
   <p id="player-status" class="player-status" role="status"></p>
   <div class="player-controls">
    <input id="player-seek" type="range" aria-label="播放进度" min="0" max="${duration}" step="1" ${duration?'':'disabled'}>
    <div class="player-toolbar">
     ${button('play','暂停','pause')}${button('mute','静音','volume')}
     <input id="player-volume" type="range" aria-label="音量" min="0" max="100">
     <span class="player-time"><span id="player-position"></span> / ${duration?format(duration):'--:--'}</span>
     <div class="player-options">
      <button type="button" class="player-button player-text" data-player="menu" aria-controls="player-subtitles" aria-expanded="false">字幕</button>
      <button type="button" id="player-version-trigger" class="player-button player-text" data-player="menu" aria-controls="player-versions" aria-expanded="false" title="${escape(currentVersion())}">版本</button>
      ${button('fullscreen','全屏','fullscreen')}
     </div>
    </div>
    <div class="player-menu" id="player-subtitles" role="group" aria-label="字幕" hidden><b>字幕</b>${sourceOptions('player-subtitle',subtitles,0)}</div>
    <div class="player-menu" id="player-versions" role="group" aria-label="播放版本" hidden><b>播放版本</b>${versions.length?sourceOptions('player-version',versions.map(v=>v.name),index):'<p>版本资料未记录</p>'}</div>
   </div>
  </div>`;
  dialog.showModal();
  updateTime();
  updateVolume();
  setPlaying(true);
  find('.player-stage').focus({preventScroll:true});
  timer=setInterval(()=>{
   if(!playing||!duration)return;
   seek(seconds+1);
   if(seconds===duration)setPlaying(false);
  },1000);
 }
 dialog.addEventListener('click',async event=>{
  const control=event.target.closest('[data-player]');
  if(!control){
   if(event.target.closest('.player-picture'))reveal();
   return;
  }
  const action=control.dataset.player;
  if(action==='close')escapeTop();
  if(action==='play'){
   if(!playing&&seconds===duration&&duration)seek(0);
   setPlaying(!playing);
  }
  if(action==='mute'){
   if(storedVolume)muted=!muted;
   else{storedVolume=80;muted=false}
   updateVolume();
  }
  if(action==='menu')toggleMenu(control);
  if(action==='fullscreen'){
   if(dialog.classList.contains('viewport-fullscreen')||document.fullscreenElement){
    escapeTop();
   }else{
    try{await find('.player-stage').requestFullscreen()}
    catch{dialog.classList.add('viewport-fullscreen');updateFullscreen()}
   }
  }
 });
 dialog.addEventListener('input',event=>{
  if(event.target.id==='player-seek')seek(Number(event.target.value));
  if(event.target.id==='player-volume'){storedVolume=Number(event.target.value);muted=false;updateVolume()}
 });
 dialog.addEventListener('change',event=>{
  if(event.target.name==='player-version'){chooseVersion(Number(event.target.value));closeMenu()}
  if(event.target.name==='player-subtitle'){
   find('[aria-controls="player-subtitles"]').textContent=event.target.value==='0'?'字幕':event.target.nextElementSibling.textContent;
   closeMenu();
  }
 });
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();escapeTop();return}
  if(find('.player-menu:not([hidden])')||event.target.matches('input'))return;
  if(['ArrowLeft','ArrowRight'].includes(event.key)){
   event.preventDefault();seek(seconds+(event.key==='ArrowLeft'?-10:10));reveal();
  }
  if(event.code==='Space'&&!event.target.closest('button')){
   event.preventDefault();setPlaying(!playing);
  }
 });
 dialog.addEventListener('pointermove',reveal);
 dialog.addEventListener('pointerdown',reveal);
 dialog.addEventListener('focusin',reveal);
 dialog.addEventListener('cancel',event=>{event.preventDefault();escapeTop()});
 dialog.addEventListener('close',()=>{
  clearInterval(timer);clearTimeout(hideTimer);clearTimeout(switching);
  dialog.classList.remove('controls-hidden','viewport-fullscreen');
  onClose(movie,seconds,index,trigger);
 });
 document.addEventListener('fullscreenchange',updateFullscreen);
 return {open,get isOpen(){return dialog.open}};
}
