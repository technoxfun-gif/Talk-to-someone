/* ZEProX homepage app scripts, extracted verbatim from index.html
   (2026-12-14 perf: cacheable external file instead of ~106KB inline on
   every homepage/language-page load). Loaded without defer at the same
   end-of-body position, so execution order vs the deferred head scripts
   (zx-i18n/zx-consent/zx-design) is unchanged. Sections keep their
   original comments; ';' separators guard ASI between former <script>
   elements. Bump via scripts/build-home-css.js (refreshes ?v=<hash>). */

(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var homeView=$('homeView'),setupView=$('setupView'),chatView=$('chatView'),inboxView=$('inboxView'),roomsView=$('roomsView'),feedView=$('feedView'),aiView=$('aiView');
var inbox=[],friends=[],karma=0,replyToText='',msgSeq=0,gameState={board:Array(9).fill(''),symbol:'X',turn:false,rpsMine:'',rpsTheirs:''},currentPeer=null,pendingRoom=null,currentRoom=null,roomCounts={};
var profile=null,pickedGender='',want='Anyone',interests=[],selectedAvatar='😀',selectedAvatarColor='#D9342E',privateInviteCode='',voiceStream=null,voicePeers={},voiceJoined=false,voiceSelfId=null;
var socket=null,state='idle',joinPending=false,lastTyping=0,typingTimer=null;
var dynamicRooms=[],pendingAction=null,miloFallbackTimer=null,miloInactivityTimer=null,miloCountdownTimer=null,miloDeadline=0,miloStartedAt=0,feedKind='confession',feedPosts={confession:[],scrollx:[]};
var pc=null,localStream=null,pendingOffer=null;
var mediaRecorder=null,voiceChunks=[],voiceStream=null,voiceTimer=null,voiceStartedAt=0,voiceCancelled=false;

function show(view){[homeView,setupView,chatView,inboxView,roomsView,feedView,aiView].forEach(function(v){v.classList.toggle('hidden',v!==view)});window.scrollTo(0,0)}
function toast(text){var t=$('toast');t.textContent=text;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},3200)}

/* real online count */
/* Localized live/online strings: server injects window.ZX_HOME_STRINGS
   (all 60 languages) BEFORE this script on language homepages. Prefer it;
   else preserve the server-rendered DOM text; English only as last resort.
   Never overwrite a translated label with hardcoded English. */
var _onlineInit=null;
function onlineStrings(){
  if(_onlineInit)return _onlineInit;
  var w=(typeof window!=='undefined'&&window.ZX_HOME_STRINGS)||{};
  var oc=$('onlineCount'),sf=$('onlineSuffix'),lb=$('onlineStatLabel');
  _onlineInit={
    live:w.live||(oc?oc.textContent:'Live'),
    suffix:w.suffix||(sf?sf.textContent:'now \u2014 be first to chat'),
    label:w.label||(lb?lb.textContent:'Be First Online'),
    online:w.online||(typeof window!=='undefined'&&window.ZX_HOME_ONLINE)||'Online',
    strangers:w.strangers||(typeof window!=='undefined'&&window.ZX_HOME_STRANGERS)||'Strangers Online'
  };
  return _onlineInit;
}
function refreshOnline(){
  var t=onlineStrings();
  fetch('/health').then(function(r){return r.json()}).then(function(d){
    var n=Number(d.online)||0;
    /* Write only on change: same-value textContent writes feed the
       MutationObserver rescan loop and mirror sync every 15s. */
    var setT=function(el,v){if(el&&el.textContent!=String(v))el.textContent=v};
    setT($('onlineCount'),n>0?n:t.live);
    setT($('onlineSuffix'),n>0?t.online:t.suffix);
    setT($('onlineStatLabel'),n>0?t.strangers:t.label);
    document.querySelectorAll('.onlineMirror').forEach(function(e){setT(e,n>0?n:t.live)});
    document.querySelectorAll('.onlineMirrorSuffix').forEach(function(e){setT(e,t.online)});
    roomCounts=d.rooms||{};dynamicRooms=d.publicRooms||dynamicRooms;renderRooms();
  }).catch(function(){var oc=$('onlineCount');if(oc)oc.textContent=t.live});
}
refreshOnline();setInterval(refreshOnline,15000);

/* P0 safety containment: fail-closed until the server flags load. The
 * session fetch also sets the httpOnly safety cookie used for persistent
 * block/ban enforcement; chat entry waits for it (see startBtn). */
var safetyFlags={videoDisabled:true,voiceDisabled:true,photoDisabled:true,confessionsDisabled:true,publicRoomsDisabled:true};
var ageBirthYear=null;
function applySafetyFlags(){
  var off=[];
  function gate(id,disabled,label){var el=$(id);if(!el)return;el.disabled=disabled;el.style.display=disabled?'none':'';if(disabled){el.title=label+' is temporarily disabled for safety review';off.push(label)}}
  gate('videoBtn',safetyFlags.videoDisabled,'Video calling');
  gate('imageBtn',safetyFlags.photoDisabled,'Photo sending');
  gate('voiceBtn',safetyFlags.voiceDisabled,'Voice messages');
  var vr=$('voiceRoomBtn');if(vr){vr.style.display=safetyFlags.voiceDisabled?'none':'';if(safetyFlags.voiceDisabled&&off.indexOf('Voice messages')<0)off.push('Voice rooms')}
  document.querySelectorAll('[data-nav="confess"]').forEach(function(el){el.style.display=safetyFlags.confessionsDisabled?'none':''});
  var tc=$('tabConfess');if(tc)tc.style.display=safetyFlags.confessionsDisabled?'none':'';
  if(safetyFlags.confessionsDisabled)off.push('Confessions');
  var rn=$('safetyRoomsNotice');
  if(rn)rn.textContent=safetyFlags.publicRoomsDisabled?'Public rooms are temporarily disabled for safety review. Private rooms by invite code still work for verified adults.':'';
  var priv=$('newRoomPrivate');
  if(priv&&safetyFlags.publicRoomsDisabled){priv.checked=true;priv.disabled=true;priv.title='Only private rooms can be created right now'}
  if(safetyFlags.publicRoomsDisabled)off.push('Public rooms');
  var sn=$('safetyNotice');
  if(sn)sn.textContent=off.length?('Safety update: '+off.join(', ')+' temporarily disabled while we review moderation. One-to-one text chat still works.'):'';
}
applySafetyFlags();
var safetySessionPromise=fetch('/api/safety/session',{credentials:'same-origin'})
  .then(function(r){return r.json()})
  .then(function(d){if(d&&d.flags){safetyFlags=d.flags;applySafetyFlags()}return d})
  .catch(function(){return null});

/* setup */
$('randomBtn').addEventListener('click',function(){show(setupView);$('username').focus()});
/* 1-click quick start: auto nickname + Private/Anyone/Anywhere defaults.
   18+ declaration + birth year are NEVER auto-filled. */
(function(){var qb=$('quickStartBtn');if(!qb)return;qb.addEventListener('click',function(){
  var pool=['DesiNightOwl','MidnightChai','VelvetEcho','SilentMonsoon','ChaiAddict','LunarVibe','HiddenSignal','SleepySamosa','HinglishSoul','CalmHorizon'];
  var nm=pool[Math.floor(Math.random()*pool.length)]+'_'+(10+Math.floor(Math.random()*89));
  $('username').value=nm;$('usernameErr').classList.remove('show');
  pickedGender='Private';document.querySelectorAll('#genderRow .pill').forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.gender==='Private'))});
  want='Anyone';document.querySelectorAll('#wantRow .pill').forEach(function(x){x.setAttribute('aria-pressed',String(x.dataset.want==='Anyone'))});
  $('country').value='Anywhere';$('language').value='Any language';
  var note=$('quickStartNote');if(note)note.textContent='✅ You are '+nm+' · Private · Anyone · Anywhere. Now tick 18+, add birth year, tap Find Match.';
  var ag=$('ageGate');if(ag)ag.scrollIntoView({behavior:'smooth',block:'center'});
  var ad=$('ageDeclaration');if(ad)setTimeout(function(){try{ad.focus({preventScroll:true})}catch(_){}},350);
});})();
$('backBtn').addEventListener('click',function(){show(homeView)});
document.querySelectorAll('#genderRow .pill').forEach(function(p){p.addEventListener('click',function(){pickedGender=p.dataset.gender;document.querySelectorAll('#genderRow .pill').forEach(function(x){x.setAttribute('aria-pressed',String(x===p))});$('genderErr').classList.remove('show')})});
document.querySelectorAll('#wantRow .pill').forEach(function(p){p.addEventListener('click',function(){want=p.dataset.want;document.querySelectorAll('#wantRow .pill').forEach(function(x){x.setAttribute('aria-pressed',String(x===p))})})});
['Music','Movies','Gaming','Study','Travel','Books','Cricket','Tech','Anime','Bollywood','Fitness','Food','Memes','Friendship','Photography','Coding','Cars','Fashion'].forEach(function(name){
  var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=name;b.setAttribute('aria-pressed','false');
  b.addEventListener('click',function(){var on=b.getAttribute('aria-pressed')==='true';b.setAttribute('aria-pressed',String(!on));interests=on?interests.filter(function(i){return i!==name}):interests.concat(name)});
  $('interestChips').appendChild(b);
});

/* Avatar maker */
['😀','😎','🦊','🐼','🦁','🐯','🚀','⭐','🎧','⚽','🌙','🔥'].forEach(function(icon){
 var b=document.createElement('button');b.type='button';b.textContent=icon;b.className='w-11 h-11 rounded-full bg-light-surface-container border border-light-outline-variant text-2xl';b.setAttribute('aria-label','Choose avatar '+icon);
 b.addEventListener('click',function(){selectedAvatar=icon;$('avatarPreview').textContent=icon});$('avatarChoices').appendChild(b);
});
['#D9342E','#3D4BFF','#F0C419','#4CE0B3','#9333EA','#EC4899'].forEach(function(color){
 var b=document.createElement('button');b.type='button';b.className='w-9 h-9 rounded-full border-2 border-white';b.style.background=color;b.setAttribute('aria-label','Choose avatar colour');
 b.addEventListener('click',function(){selectedAvatarColor=color;$('avatarPreview').style.background=color});$('avatarColors').appendChild(b);
});
$('startBtn').addEventListener('click',function(){
  var name=$('username').value.trim();
  var ok=/^[A-Za-z0-9_]{2,20}$/.test(name);
  $('usernameErr').classList.toggle('show',!ok);
  $('genderErr').classList.toggle('show',!pickedGender);
  var by=Number($('birthYear').value);
  var ageOk=$('ageDeclaration').checked&&Number.isInteger(by)&&(new Date().getFullYear()-by)>=18&&(new Date().getFullYear()-by)<=120;
  $('ageErr').classList.toggle('show',!ageOk);
  if(!ok||!pickedGender||!ageOk)return;
  ageBirthYear=by;
  profile={name:name,gender:pickedGender,avatar:selectedAvatar,avatarColor:selectedAvatarColor};ttsTrack('chat_start');
  var proceed=function(){
    fetch('/api/safety/age',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({declaration:true,birthYear:by})}).catch(function(){});
    if(pendingAction){var act=pendingAction;pendingAction=null;act();return}
    show(chatView);if(pendingRoom){var r=pendingRoom;pendingRoom=null;joinRoom(r.room||r,r.code,r.name)}else startSearch();
  };
  if(safetySessionPromise)safetySessionPromise.then(proceed);else proceed();
});

/* chat helpers */
function zxT(k,v,f){try{return window.ZXI18N?ZXI18N.tt(k,v):f}catch(e){return f}}
function sysMsg(text){var d=document.createElement('div');d.className='sys';d.textContent=text;$('msgs').insertBefore(d,$('typing'));scrollMsgs()}
function addTranslateBtn(box,text){
  if(!text||!String(text).trim())return;
  var b=document.createElement('button');b.type='button';b.className='translate-btn';b.textContent='🌐 Translate';
  b.addEventListener('click',function(){
    b.disabled=true;b.textContent='🌐 Translating…';
    var url='https://api.mymemory.translated.net/get?q='+encodeURIComponent(String(text).slice(0,500))+'&langpair=Autodetect|en';
    fetch(url).then(function(r){return r.json()}).then(function(d){
      var t=d&&d.responseData&&d.responseData.translatedText;
      if(!t||/INVALID|QUERY LENGTH|MYMEMORY WARNING/i.test(t))throw new Error('no translation');
      var out=document.createElement('div');out.className='translation';out.textContent='🌐 '+t;
      box.appendChild(out);b.disabled=false;b.textContent='🌐 Hide translation';
      b.onclick=function(){out.style.display=out.style.display==='none'?'':'none';b.textContent=out.style.display==='none'?'🌐 Show translation':'🌐 Hide translation'};
      scrollMsgs();
    }).catch(function(){
      b.disabled=false;b.textContent='🌐 Translate';
      toast(window.ZXI18N?ZXI18N.tt('errTranslationFailed'):'Translation failed. Please try again.');
    });
  });
  box.appendChild(b);
  try{if(localStorage.getItem('tts-auto-translate')==='1')b.click()}catch(_){}
}
function decorateMsg(d,text,id,replyTo){
 if(id)d.dataset.mid=id;
 if(replyTo){var q=document.createElement('div');q.className='msg-quote';q.textContent='↩ '+replyTo;d.insertBefore(q,d.firstChild)}
 var actions=document.createElement('div');actions.className='msg-actions';
 ['❤️','😂','🔥'].forEach(function(e){var b=document.createElement('button');b.type='button';b.textContent=e;b.title='React';b.addEventListener('click',function(){showReaction(id,e);send({type:'reaction',id:id,emoji:e})});actions.appendChild(b)});
 var rb=document.createElement('button');rb.type='button';rb.textContent='↩ Reply';rb.addEventListener('click',function(){replyToText=text;$('replyBar').textContent='Replying to: '+text+'  (tap to cancel)';$('replyBar').classList.remove('hidden');$('msgInput').focus()});actions.appendChild(rb);
 d.appendChild(actions);
}
function showReaction(id,emoji){if(!id)return;var d=document.querySelector('[data-mid="'+id+'"]');if(!d)return;var r=d.querySelector('.msg-reaction');if(!r){r=document.createElement('div');r.className='msg-reaction';d.appendChild(r)}r.textContent=emoji}
function addMsg(text,who,id,replyTo){var d=document.createElement('div');d.className='msg '+who;d.appendChild(document.createTextNode(text));decorateMsg(d,text,id,replyTo);if(who==='them')addTranslateBtn(d,text);$('msgs').insertBefore(d,$('typing'));scrollMsgs()}
function scrollMsgs(){var m=$('msgs');m.scrollTop=m.scrollHeight}
function setTyping(on){$('typing').classList.toggle('show',on);if(on)scrollMsgs()}
function clearMsgs(){$('msgs').querySelectorAll('.msg,.sys,.nav-btn,#gamePanel,#roomPollBox,#waitGame').forEach(function(el){el.remove()});setTyping(false)}
function genderValue(g){return g==='Male'?'male':g==='Female'?'female':'unspecified'}
function genderLabel(g){return g==='male'?'Male':g==='female'?'Female':'Private'}
function send(payload){if(socket&&socket.readyState===WebSocket.OPEN){socket.send(JSON.stringify(payload));return true}return false}

function startWaitGame(){
  var old=$('waitGame');if(old)old.remove();
  var box=document.createElement('div');box.id='waitGame';box.className='sys';box.style.cssText='border-radius:16px;padding:12px;text-align:center';
  var title=document.createElement('div');title.textContent='🎮 Tic-Tac-Toe vs computer — you are X. Matching continues.';box.appendChild(title);
  var grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(3,52px);gap:6px;justify-content:center;margin:10px 0';box.appendChild(grid);
  var status=document.createElement('div');status.setAttribute('aria-live','polite');box.appendChild(status);
  var board=Array(9).fill(''),over=false;
  var lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function winner(){for(var i=0;i<lines.length;i++){var l=lines[i];if(board[l[0]]&&board[l[0]]===board[l[1]]&&board[l[1]]===board[l[2]])return board[l[0]]}return board.every(function(c){return c})?'draw':''}
  function render(){grid.innerHTML='';board.forEach(function(c,i){var b=document.createElement('button');b.type='button';b.textContent=c||'·';b.setAttribute('aria-label','Cell '+(i+1));b.style.cssText='width:52px;height:52px;font-size:22px;font-weight:800;border-radius:12px;border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.12);color:#fff;cursor:pointer';b.disabled=over||!!c;b.addEventListener('click',function(){if(over||board[i])return;board[i]='X';var w=winner();if(w){over=true;status.textContent=w==='draw'?'🤝 Draw! Tap play again.':(w==='X'?'🎉 You win!':'🤖 Computer wins.');render();return}var empty=board.map(function(c,j){return c?'':j}).filter(function(j){return j!==''});var move=-1;for(var k=0;k<lines.length;k++){var l=lines[k],vals=l.map(function(j){return board[j]});if(vals.filter(function(v){return v==='O'}).length===2&&vals.indexOf('')>-1){move=l[vals.indexOf('')];break}}if(move<0)for(var k2=0;k2<lines.length;k2++){var l2=lines[k2],v2=l2.map(function(j){return board[j]});if(v2.filter(function(v){return v==='X'}).length===2&&v2.indexOf('')>-1){move=l2[v2.indexOf('')];break}}if(move<0)move=empty[Math.floor(Math.random()*empty.length)];board[move]='O';w=winner();if(w){over=true;status.textContent=w==='draw'?'🤝 Draw! Tap play again.':(w==='X'?'🎉 You win!':'🤖 Computer wins.')}render()});grid.appendChild(b)});if(over){var again=document.createElement('button');again.type='button';again.textContent='↻ Play again';again.className='nav-btn';again.addEventListener('click',startWaitGame);box.appendChild(again)}}
  render();$('msgs').insertBefore(box,$('typing'));scrollMsgs();
}
function searchingUI(note){
  stopMiloCountdown();
  cancelVoice();
  state='searching';clearMsgs();var radarEl=$('searchRadar');if(radarEl)radarEl.style.display='flex';var fb=$('miloFallbackBtn');if(fb)fb.style.display='none';var hb=$('miloChatBtn');if(hb)hb.style.display='none';
  $('peerAvatar').textContent='?';$('peerName').textContent='Searching…';
  $('peerStatus').textContent='Looking for a stranger…';
  $('msgInput').disabled=true;$('sendBtn').disabled=true;$('msgInput').placeholder='Connecting…';
  $('blockBtn').disabled=true;$('reportBtn').disabled=true;$('friendBtn').disabled=true;$('giftBtn').disabled=true;$('giftRow').classList.remove('show');
  $('videoBtn').disabled=true;$('imageBtn').disabled=true;$('gifBtn').disabled=true;$('emojiBtn').disabled=true;$('voiceBtn').disabled=true;$('emojiRow').classList.remove('show');$('stickerRow').classList.remove('show');endVideo(false);
  $('nextBtn').classList.add('hidden');$('stopBtn').textContent='Stop';$('voiceRoomBtn').classList.add('hidden');$('privateInviteBtn').classList.add('hidden');leaveVoiceRoom(false);
  if(note)sysMsg(note);
  sysMsg(zxT('aiFallback',null,'If no stranger is active, Milo AI will connect automatically in 60 seconds.'));
  var oldIce=$('iceBtn');if(oldIce)oldIce.remove();var ice=document.createElement('button');ice.type='button';ice.className='nav-btn';ice.id='iceBtn';ice.textContent='🎲 Waiting-room icebreaker';ice.addEventListener('click',function(){var qs=['Two truths and a lie: guess mine when we connect!','What food from your country must I try?','Teach me one word in your language.','What song is stuck in your head today?','Beach, mountains or city — and why?','What is a small thing that made you smile today?'];sysMsg('🎲 Icebreaker ready: '+qs[Math.floor(Math.random()*qs.length)]+' (copy it when your stranger connects)');});$('msgs').insertBefore(ice,$('typing'));
  var oldMb=$('miloNowBtn');if(oldMb)oldMb.remove();var mb=document.createElement('button');mb.type='button';mb.className='nav-btn';mb.id='miloNowBtn';mb.textContent='🤖 Chat with Milo AI now (auto in 60s)';mb.addEventListener('click',connectMiloFallback);$('msgs').insertBefore(mb,$('typing'));var oldWg=$('waitGameBtn');if(oldWg)oldWg.remove();var wg=document.createElement('button');wg.type='button';wg.className='nav-btn';wg.id='waitGameBtn';wg.textContent='🎮 Play Tic-Tac-Toe while waiting';wg.addEventListener('click',function(){startWaitGame()});$('msgs').insertBefore(wg,$('typing'));
  var oldInv=$('waitInviteBtn');if(oldInv)oldInv.remove();var inv=document.createElement('a');inv.className='nav-btn';inv.id='waitInviteBtn';inv.textContent='📲 Invite a friend on WhatsApp (faster match)';inv.href='https://wa.me/?text='+encodeURIComponent('Free anonymous chat, bina login, adults 18+: https://zeprox.cyou/ | Bot: @ZEProXChatBot');inv.target='_blank';inv.rel='noopener';$('msgs').insertBefore(inv,$('typing'));
  scrollMsgs();startMiloCountdown();
}
function joinQueue(){
  var country=$('country').value,language=$('language').value;
  var returning=false;try{returning=localStorage.getItem('ttsSeenChat')==='1';localStorage.setItem('ttsSeenChat','1')}catch(_){}
  var sent=send({type:'join',returning:returning,username:profile.name,gender:genderValue(profile.gender),
    wantGender:want==='Anyone'?'anyone':genderValue(want),interests:interests.slice(),
    language:language==='Any language'?'':language,country:country==='Anywhere'?'':country,avatar:profile.avatar,avatarColor:profile.avatarColor,ageDeclaration:true,birthYear:ageBirthYear});
  joinPending=!sent;
}
function startSearch(){
  var bits=[];
  if(want!=='Anyone')bits.push(want);
  if($('country').value!=='Anywhere')bits.push($('country').value);
  if($('language').value!=='Any language')bits.push($('language').value);
  searchingUI(bits.length?zxT('searchingFilters',{filters:bits.join(' · ')},'Looking for someone… Filters on: '+bits.join(' · ')+'. If no match in 10 seconds, we connect you with anyone waiting.'):zxT('searching',null,'Looking for someone to chat with…'));
  if(socket&&socket.readyState===WebSocket.OPEN){joinQueue();return}
  if(socket&&socket.readyState===WebSocket.CONNECTING){joinPending=true;return}
  var url=(location.protocol==='https:'?'wss://':'ws://')+location.host;
  try{socket=new WebSocket(url)}catch(e){endChat('Could not connect. Please try again.');return}
  joinPending=true;
  socket.addEventListener('open',function(){if(joinPending&&state==='searching')joinQueue()});
  socket.addEventListener('message',function(ev){var msg;try{msg=JSON.parse(ev.data)}catch(e){return}handle(msg)});
  socket.addEventListener('close',function(){socket=null;if(state==='searching'||state==='connected')endChat('Connection lost. Tap Random Chat to try again.')});
  socket.addEventListener('error',function(){});
}
function handle(msg){
  if(msg.type==='waiting'){if(state==='connected')searchingUI(zxT('searchingNew',null,'Looking for someone new…'));if(typeof msg.online==='number')sysMsg(zxT('waitingOnline',{online:msg.online,waiting:msg.waiting},'🌍 '+msg.online+' online now · '+msg.waiting+' waiting (including you). Filters widen after 10s; Milo AI joins at 60s if nobody is free.'));return}
  if(msg.type==='paired'&&msg.peer&&state==='searching'){ttsTrack('match_found');
    clearTimeout(miloFallbackTimer);state='connected';currentRoom=null;clearMsgs();var radarEl2=$('searchRadar');if(radarEl2)radarEl2.style.display='none';var fb2=$('miloFallbackBtn');if(fb2)fb2.style.display='none';var hb2=$('miloChatBtn');if(hb2)hb2.style.display='none';currentPeer=msg.peer.username;inbox.unshift({name:msg.peer.username,gender:msg.peer.gender,msgs:[],time:Date.now()});updateBadge();
    $('peerAvatar').textContent=msg.peer.avatar||msg.peer.username.charAt(0).toUpperCase();$('peerAvatar').style.background=msg.peer.avatarColor||'#D9342E';
    $('peerName').textContent=msg.peer.username;
    $('peerStatus').textContent='Connected · '+genderLabel(msg.peer.gender)+(msg.peer.country?' · '+msg.peer.country:'');
    $('msgInput').disabled=false;$('sendBtn').disabled=false;$('msgInput').placeholder='Type a message…';
    $('blockBtn').disabled=false;$('reportBtn').disabled=false;$('friendBtn').disabled=false;$('giftBtn').disabled=false;$('videoBtn').disabled=safetyFlags.videoDisabled;$('imageBtn').disabled=safetyFlags.photoDisabled;$('gifBtn').disabled=false;$('emojiBtn').disabled=false;$('voiceBtn').disabled=safetyFlags.voiceDisabled;
    $('nextBtn').classList.remove('hidden');
    var shared=(msg.sharedInterests||[]).join(', ');
    sysMsg((shared?zxT('connectedShared',{name:msg.peer.username,shared:shared},'Connected with '+msg.peer.username+'. You both like '+shared+'. Say hi!'):zxT('connected',{name:msg.peer.username},'Connected with '+msg.peer.username+'. Say hi!'))+' '+zxT('aiFallback',null,'If stranger stays inactive for 60 seconds, Milo AI will connect automatically.'));
    startMiloCountdown();
    if(window.ZX_STARTER){$('msgInput').value=window.ZX_STARTER;window.ZX_STARTER='';}$('msgInput').focus();refreshOnline();return;
  }
  if(msg.type==='message'&&state==='connected'){stopMiloCountdown();setTyping(false);addMsg(String(msg.text||''),'them',msg.id,msg.replyTo);recordMsg('them',String(msg.text||''));return}
  if(msg.type==='typing'&&state==='connected'){setTyping(msg.isTyping===true);return}
  if(msg.type==='partner_left'){if(state==='connected'||state==='searching'){searchingUI(zxT('partnerLeft',null,'Stranger left the chat. Looking for someone new…'));if(msg.canReconnect)showReconnectButton()}return}
  if(msg.type==='gift'){var icons={Rose:'🌹',Coffee:'☕',Star:'⭐',Heart:'❤️'};sysMsg((icons[msg.gift]||'🎁')+' Stranger sent you a '+msg.gift+'!');karma+=5;$('karma').textContent=karma;recordMsg('them','🎁 '+msg.gift);return}
  if(msg.type==='room_joined'){state='room';var radarEl3=$('searchRadar');if(radarEl3)radarEl3.style.display='none';currentRoom=msg.room;$('peerAvatar').textContent='👥';$('peerName').textContent=(msg.name||msg.room)+' room';$('peerStatus').textContent=zxT(msg.members===1?'personHere':'peopleHere',{count:msg.members},msg.members+(msg.members===1?' person here':' people here'));if(msg.members<=1)sysMsg(zxT('firstHere',null,'You are first here. Say hello to start the room, invite a friend with the room link, or try Random Chat for a one-to-one match while you wait.'));$('voiceRoomBtn').classList.remove('hidden');if(privateInviteCode)$('privateInviteBtn').classList.remove('hidden');$('msgInput').disabled=false;$('sendBtn').disabled=false;$('msgInput').placeholder=zxT('roomPlaceholder',null,'Message the room…');$('imageBtn').disabled=safetyFlags.photoDisabled;$('gifBtn').disabled=false;$('emojiBtn').disabled=false;$('voiceBtn').disabled=safetyFlags.voiceDisabled;$('nextBtn').classList.add('hidden');$('stopBtn').textContent=zxT('leaveRoom',null,'Leave room');sysMsg(zxT('joinedRoom',{room:(msg.name||msg.room)},'You joined the '+(msg.name||msg.room)+' room. Be kind! Safety filter is on.'));return}
  if(msg.type==='room_message'&&state==='room'){addRoomMsg((msg.avatar?msg.avatar+' ':'')+msg.from,msg.text,msg.id,msg.replyTo);return}
  if(msg.type==='room_system'&&state==='room'){sysMsg(msg.text);$('peerStatus').textContent=msg.members+(msg.members===1?' person here':' people here');return}
  if(msg.type==='image'&&(state==='connected'||state==='room')){addImageMsg(msg.data,'them',msg.from);return}
  if(msg.type==='sticker'&&(state==='connected'||state==='room')){addStickerMsg(msg.sticker,'them',msg.from);return}
  if(msg.type==='voice'&&(state==='connected'||state==='room')){addVoiceMsg(msg.data,'them',msg.from);return}
  if(msg.type==='rtc_offer'&&state==='connected'){pendingOffer=msg.sdp;sysMsg(zxT('videoWants',null,'📹 Stranger wants a video call.'));var vb=document.createElement('button');vb.type='button';vb.className='nav-btn';vb.textContent=zxT('acceptVideo',null,'Accept video call');vb.addEventListener('click',function(){vb.remove();acceptVideo()});$('msgs').insertBefore(vb,$('typing'));scrollMsgs();return}
  if(msg.type==='rtc_answer'&&pc){pc.setRemoteDescription(new RTCSessionDescription(msg.sdp)).catch(function(){});return}
  if(msg.type==='rtc_ice'&&pc&&msg.candidate){pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(function(){});return}
  if(msg.type==='rtc_end'){endVideo(false);sysMsg(zxT('videoEnded',null,'Video call ended.'));return}
  if(msg.type==='warning'){toast(msg.message);sysMsg('⚠️ '+msg.message);return}
  if(msg.type==='banned'){endVideo(false);endChat(msg.message||'You have been removed.');return}
  if(msg.type==='room_created'){toast(msg.private?'🔒 Private room created. Code: '+msg.code:'Room created: '+msg.name);if(msg.private){privateInviteCode=msg.code;$('privateInviteBtn').classList.remove('hidden');sysMsg('Private room ready. Tap Copy Invite Link to invite friends. Code: '+msg.code)}return}
  if(msg.type==='rooms_list'){dynamicRooms=msg.rooms||[];renderRooms();return}
  if(msg.type==='feed_list'){feedPosts.confession=msg.confessions||[];feedPosts.scrollx=msg.scrollx||[];renderFeed();return}
  if(msg.type==='feed_post'&&msg.post){var arr=feedPosts[msg.post.kind];if(arr&&!arr.some(function(x){return x.id===msg.post.id})){arr.unshift(msg.post);if(arr.length>50)arr.length=50}renderFeed();return}
  if(msg.type==='feed_react'){var arr2=feedPosts[msg.kind]||[];arr2.forEach(function(x){if(x.id===msg.id)x.likes=msg.likes});renderFeed();return}

  if(msg.type==='friend_request'&&state==='connected'){
    sysMsg((msg.avatar||'⭐')+' '+msg.from+' sent you a friend request.');
    var fr=document.createElement('div');fr.className='sys';
    var yes=document.createElement('button');yes.type='button';yes.className='nav-btn';yes.textContent='Accept friend';
    var no=document.createElement('button');no.type='button';no.className='nav-btn';no.textContent='Decline';
    yes.addEventListener('click',function(){send({type:'friend',action:'accept'});if(friends.indexOf(msg.from)<0)friends.push(msg.from);karma+=2;$('karma').textContent=karma;fr.remove();sysMsg('⭐ You and '+msg.from+' are now friends for this visit.')});
    no.addEventListener('click',function(){send({type:'friend',action:'decline'});fr.remove();sysMsg('Friend request declined.')});
    fr.appendChild(yes);fr.appendChild(document.createTextNode(' '));fr.appendChild(no);$('msgs').insertBefore(fr,$('typing'));scrollMsgs();return;
  }
  if(msg.type==='friend_response'&&state==='connected'){
    if(msg.accepted){if(friends.indexOf(msg.from)<0)friends.push(msg.from);karma+=2;$('karma').textContent=karma;sysMsg('⭐ '+msg.from+' accepted your friend request!')}
    else sysMsg(msg.from+' declined the friend request.');
    return;
  }
  if(msg.type==='voice_joined'){voiceJoined=true;voiceSelfId=msg.selfId;updateVoiceBtn();sysMsg('🎙️ You joined the voice room. '+(msg.members.length?msg.members.length+' voice member(s) here.':'You are first in voice.'));(msg.members||[]).forEach(function(m){createVoicePeer(m.id,true)});return}
  if(msg.type==='voice_member_joined'&&state==='room'){sysMsg('🎙️ '+(msg.member.avatar||'')+' '+msg.member.username+' joined voice.');return}
  if(msg.type==='voice_member_left'){closeVoicePeer(msg.id);return}
  if(msg.type==='voice_signal'){handleVoiceSignal(msg);return}
  if(msg.type==='voice_left'){voiceJoined=false;updateVoiceBtn();return}
  if(msg.type==='poll_update'){renderPoll(msg.poll,msg.voted);return}
  if(msg.type==='reaction'){showReaction(msg.id,msg.emoji);return}
  if(msg.type==='game'){handleGameMsg(msg);return}
  if(msg.type==='reconnect_request'){sysMsg('🔁 '+msg.from+' wants to reconnect with you.');var rb2=document.createElement('button');rb2.type='button';rb2.className='nav-btn';rb2.textContent='Accept reconnect';rb2.addEventListener('click',function(){send({type:'reconnect',action:'accept'});rb2.remove()});$('msgs').insertBefore(rb2,$('typing'));var db2=document.createElement('button');db2.type='button';db2.className='nav-btn';db2.textContent='Decline';db2.addEventListener('click',function(){send({type:'reconnect',action:'decline'});db2.remove();rb2.remove()});$('msgs').insertBefore(db2,$('typing'));scrollMsgs();return}
  if(msg.type==='reconnect_sent'){sysMsg('Reconnect request sent. Waiting for stranger…');return}
  if(msg.type==='reconnect_response'){sysMsg(msg.message||'Reconnect not available.');return}
  if(msg.type==='feed_comment'){var arr3=feedPosts[msg.kind]||[];arr3.forEach(function(x){if(x.id===msg.id)x.comments=msg.comments});renderFeed();return}
  if(msg.type==='room_poll'){renderRoomPoll(msg.poll);return}
  if(msg.type==='safety'&&msg.flags){safetyFlags=msg.flags;applySafetyFlags();return}
  if(msg.type==='error'){toast(msg.message||'Chat error.');if(msg.code==='age_gate'||msg.code==='session_required'){state='idle';show(setupView)}}
}
function endChat(note){
  stopMiloCountdown();var radarEl4=$('searchRadar');if(radarEl4)radarEl4.style.display='none';var hb4=$('miloChatBtn');if(hb4)hb4.style.display='';leaveVoiceRoom(false);$('voiceRoomBtn').classList.add('hidden');$('privateInviteBtn').classList.add('hidden');state='idle';show(homeView);if(note)toast(note);refreshOnline();
}
$('composer').addEventListener('submit',function(ev){
  ev.preventDefault();
  var text=$('msgInput').value.trim();if(!text||(state!=='connected'&&state!=='room'))return;
  var mid='m'+Date.now().toString(36)+(++msgSeq);var reply=replyToText;
  if(state==='room'){if(send({type:'room_message',text:text,id:mid,replyTo:reply})){addMsg(text,'me',mid,reply);$('msgInput').value='';clearReply()}return}
  if(send({type:'message',text:text,id:mid,replyTo:reply})){addMsg(text,'me',mid,reply);recordMsg('me',text);$('msgInput').value='';clearReply();send({type:'typing',isTyping:false})}
});
$('msgInput').addEventListener('input',function(){
  var now=Date.now();if(now-lastTyping<400)return;lastTyping=now;
  send({type:'typing',isTyping:true});
  clearTimeout(typingTimer);typingTimer=setTimeout(function(){send({type:'typing',isTyping:false})},1500);
});
$('nextBtn').addEventListener('click',function(){endVideo(true);if(send({type:'next'})){searchingUI(zxT('searchingNew',null,'Looking for someone new…'));showReconnectButton()}});
$('stopBtn').addEventListener('click',function(){endVideo(true);if(state==='room'){send({type:'leave_room'});currentRoom=null;endChat('Left the room.')}else{send({type:'stop'});endChat('Chat ended.')}});
$('blockBtn').addEventListener('click',function(){if(send({type:'block'})){toast(zxT('blockedFinding',null,'Blocked. Finding someone new…'));searchingUI(zxT('searchingNew',null,'Looking for someone new…'))}});
$('reportBtn').addEventListener('click',function(){
 sysMsg(zxT('whyReport',null,'Why are you reporting this stranger?'));
 [['spam',zxT('reasonSpam',null,'🚫 Spam')],['abuse',zxT('reasonAbuse',null,'🤬 Abuse')],['fake',zxT('reasonFake',null,'🎭 Fake profile')],['unsafe',zxT('reasonUnsafe',null,'⚠️ Unsafe content')],['other',zxT('reasonOther',null,'Other')]].forEach(function(pair){
  var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent=pair[1];
  b.addEventListener('click',function(){if(send({type:'report',reason:pair[0]})){toast(zxT('reportedBlocked',{reason:pair[1]},'Reported ('+pair[1]+') and blocked. Finding someone new…'));searchingUI(zxT('searchingNew',null,'Looking for someone new…'))}});
  $('msgs').insertBefore(b,$('typing'));
 });scrollMsgs();
});

function recordMsg(who,text){if(inbox.length&&currentPeer&&inbox[0].name===currentPeer){inbox[0].msgs.push({who:who,text:text});inbox[0].time=Date.now()}}
function updateBadge(){var b=$('inboxBadge');b.textContent=inbox.length;b.classList.toggle('hidden',inbox.length===0)}
function addRoomMsg(from,text,id,replyTo){var d=document.createElement('div');d.className='msg them';var sp=document.createElement('span');sp.className='sender';sp.textContent=from;d.appendChild(sp);d.appendChild(document.createTextNode(text));decorateMsg(d,text,id,replyTo);addTranslateBtn(d,text);$('msgs').insertBefore(d,$('typing'));scrollMsgs()}
function ensureSocket(cb){
  if(socket&&socket.readyState===WebSocket.OPEN){cb();return}
  if(socket&&socket.readyState===WebSocket.CONNECTING){var iv=setInterval(function(){if(socket&&socket.readyState===WebSocket.OPEN){clearInterval(iv);cb()}},200);return}
  var url=(location.protocol==='https:'?'wss://':'ws://')+location.host;
  try{socket=new WebSocket(url)}catch(e){toast(zxT('couldNotConnect',null,'Could not connect.'));return}
  socket.addEventListener('open',cb);
  socket.addEventListener('message',function(ev){var msg;try{msg=JSON.parse(ev.data)}catch(e){return}handle(msg)});
  socket.addEventListener('close',function(){socket=null;if(state==='searching'||state==='connected'||state==='room')endChat('Connection lost.')});
  socket.addEventListener('error',function(){});
}
function joinRoom(room,code,name){
  privateInviteCode=code||'';state='room';clearMsgs();endVideo(false);
  $('peerAvatar').textContent='👥';$('peerName').textContent=(name||room)+' room';$('peerStatus').textContent='Joining…';
  $('msgInput').disabled=true;$('sendBtn').disabled=true;
  $('blockBtn').disabled=true;$('reportBtn').disabled=true;$('friendBtn').disabled=true;$('giftBtn').disabled=true;$('videoBtn').disabled=true;$('imageBtn').disabled=true;$('gifBtn').disabled=true;$('emojiBtn').disabled=true;$('voiceBtn').disabled=true;$('emojiRow').classList.remove('show');
  ensureSocket(function(){send({type:'join_room',room:room,code:code||'',username:profile.name,gender:genderValue(profile.gender),wantGender:'anyone',interests:[],language:'',country:'',avatar:profile.avatar,avatarColor:profile.avatarColor,ageDeclaration:true,birthYear:ageBirthYear})});
}
function requireProfile(action){
  if(profile){action();return}
  pendingAction=action;show(setupView);$('username').focus();toast(zxT('createNameFirst',null,'Create your chat name first'));
}
function renderRooms(){
  var box=$('roomsList');if(!box)return;box.innerHTML='';
  if(safetyFlags.publicRoomsDisabled){box.innerHTML='<div class="empty">Public rooms are temporarily disabled for safety review. You can still create a private room or join one with an invite code below.</div>';return}
  ['Global','Music','Movies','Gaming','Study','Travel','Cricket','Tech','Books'].forEach(function(room){
    var b=document.createElement('button');b.type='button';b.className='list-item';
    var av=document.createElement('div');av.className='avatar';av.textContent=room==='Global'?'🌍':room.charAt(0);
    var grow=document.createElement('div');grow.className='grow';
    var nm=document.createElement('div');nm.className='nm';nm.textContent=room==='Global'?'🌍 Global Chat — everyone':room+' room';
    var pv=document.createElement('div');pv.className='pv';pv.textContent=(roomCounts[room]||0)+((roomCounts[room]||0)===1?' person here now':' people here now');
    grow.appendChild(nm);grow.appendChild(pv);b.appendChild(av);b.appendChild(grow);
    b.addEventListener('click',function(){
      if(!profile){pendingRoom={room:room};show(setupView);$('username').focus();toast(zxT('createNameFirst',null,'Create your chat name first'))}
      else{show(chatView);joinRoom(room)}
    });
    box.appendChild(b);
  });
  dynamicRooms.forEach(function(room){
    var b=document.createElement('button');b.type='button';b.className='list-item';
    var av=document.createElement('div');av.className='avatar';av.textContent='💬';
    var grow=document.createElement('div');grow.className='grow';
    var nm=document.createElement('div');nm.className='nm';nm.textContent=room.name+' room';
    var pv=document.createElement('div');pv.className='pv';pv.textContent=(room.members||0)+((room.members||0)===1?' person here now':' people here now')+' · created by a user';
    grow.appendChild(nm);grow.appendChild(pv);b.appendChild(av);b.appendChild(grow);
    b.addEventListener('click',function(){requireProfile(function(){show(chatView);joinRoom(room.id,'',room.name)})});
    box.appendChild(b);
  });
}
function renderInbox(){
  var fb=$('friendsBox');fb.innerHTML='';
  if(friends.length){var h=document.createElement('p');h.className='hint';h.textContent='⭐ Friends this visit: '+friends.join(', ');fb.appendChild(h)}
  var box=$('inboxList');box.innerHTML='';
  if(!inbox.length){box.innerHTML='<div class="empty">No chats yet.<br>Tap Random Chat and your chats will appear here.</div>';return}
  inbox.forEach(function(chat){
    var b=document.createElement('button');b.type='button';b.className='list-item';
    var av=document.createElement('div');av.className='avatar';av.textContent=chat.name.charAt(0).toUpperCase();
    var grow=document.createElement('div');grow.className='grow';
    var nm=document.createElement('div');nm.className='nm';nm.textContent=chat.name+(friends.indexOf(chat.name)>=0?' ⭐':'');
    var last=chat.msgs.length?chat.msgs[chat.msgs.length-1].text:'Connected — no messages';
    var pv=document.createElement('div');pv.className='pv';pv.textContent=last;
    grow.appendChild(nm);grow.appendChild(pv);b.appendChild(av);b.appendChild(grow);
    b.addEventListener('click',function(){openInboxChat(chat)});
    box.appendChild(b);
  });
}
function openInboxChat(chat){
  show(chatView);state='idle';clearMsgs();
  $('peerAvatar').textContent=chat.name.charAt(0).toUpperCase();
  $('peerName').textContent=chat.name;$('peerStatus').textContent='Past chat from this visit';
  $('msgInput').disabled=true;$('sendBtn').disabled=true;$('msgInput').placeholder='This chat has ended';
  $('blockBtn').disabled=true;$('reportBtn').disabled=true;$('friendBtn').disabled=true;$('giftBtn').disabled=true;$('videoBtn').disabled=true;$('imageBtn').disabled=true;$('gifBtn').disabled=true;$('emojiBtn').disabled=true;$('voiceBtn').disabled=true;
  $('nextBtn').classList.add('hidden');$('stopBtn').textContent='Back';
  if(!chat.msgs.length)sysMsg('No messages in this chat.');
  chat.msgs.forEach(function(m){addMsg(m.text,m.who)});
}
$('inboxBtn').addEventListener('click',function(){renderInbox();show(inboxView)});
$('roomsBtn').addEventListener('click',function(){refreshOnline();renderRooms();show(roomsView)});
$('inboxBack').addEventListener('click',function(){show(homeView)});
$('roomsBack').addEventListener('click',function(){show(homeView)});
$('friendBtn').addEventListener('click',function(){
  if(!currentPeer||state!=='connected')return;
  if(friends.indexOf(currentPeer)>=0){toast(currentPeer+' is already your friend');return}
  if(send({type:'friend',action:'request'})){toast('⭐ Friend request sent to '+currentPeer);sysMsg('Friend request sent. Waiting for reply…')}
});
$('giftBtn').addEventListener('click',function(){$('giftRow').classList.toggle('show')});
document.querySelectorAll('#giftRow button').forEach(function(b){
  b.addEventListener('click',function(){
    if(send({type:'gift',gift:b.dataset.gift})){sysMsg('You sent a '+b.dataset.gift+' 🎁');recordMsg('me','🎁 '+b.dataset.gift);karma+=1;$('karma').textContent=karma}
    $('giftRow').classList.remove('show');
  });
});
/* ---- image + GIF stickers ---- */
function addImageMsg(data,who,from){
  var d=document.createElement('div');d.className='msg '+who;
  if(from){var sp=document.createElement('span');sp.className='sender';sp.textContent=from;d.appendChild(sp)}
  var img=document.createElement('img');img.src=data;img.alt='Shared image';if(who==='them'){img.className='blurred';img.title='Tap to reveal image';var lab=document.createElement('div');lab.textContent='🛡️ Image hidden for safety — tap image to reveal';d.appendChild(lab);img.addEventListener('click',function(){img.classList.remove('blurred');lab.remove()})}d.appendChild(img);
  $('msgs').insertBefore(d,$('typing'));scrollMsgs();
}
function addStickerMsg(sticker,who,from){
  var d=document.createElement('div');d.className='msg sticker '+who;
  if(from){var sp=document.createElement('span');sp.className='sender';sp.textContent=from;d.appendChild(sp)}
  d.appendChild(document.createTextNode(sticker));
  $('msgs').insertBefore(d,$('typing'));scrollMsgs();
}
$('gifBtn').addEventListener('click',function(){$('stickerRow').classList.toggle('show')});
document.querySelectorAll('#stickerRow button').forEach(function(b){
  b.addEventListener('click',function(){
    if(send({type:'sticker',sticker:b.dataset.sticker}))addStickerMsg(b.dataset.sticker,'me');
    $('stickerRow').classList.remove('show');
  });
});

/* ---- emoji picker ---- */
$('emojiBtn').addEventListener('click',function(){$('emojiRow').classList.toggle('show')});
document.querySelectorAll('#emojiRow button').forEach(function(b){
  b.addEventListener('click',function(){
    var input=$('msgInput');
    input.value=(input.value+b.dataset.emoji).slice(0,500);
    input.focus();
  });
});

/* ---- voice messages (max 30 seconds) ---- */
function addVoiceMsg(data,who,from){
  var d=document.createElement('div');d.className='msg '+who;
  if(from){var sp=document.createElement('span');sp.className='sender';sp.textContent=from;d.appendChild(sp)}
  var label=document.createElement('div');label.textContent='🎤 Voice message';d.appendChild(label);
  var audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=data;
  d.appendChild(audio);
  $('msgs').insertBefore(d,$('typing'));scrollMsgs();
}
function stopVoiceTracks(){
  if(voiceStream){voiceStream.getTracks().forEach(function(t){t.stop()});voiceStream=null}
  clearTimeout(voiceTimer);voiceTimer=null;
  var b=$('voiceBtn');b.textContent='🎤';b.classList.remove('recording');
}
function cancelVoice(){
  if(mediaRecorder&&mediaRecorder.state!=='inactive'){
    voiceCancelled=true;
    try{mediaRecorder.stop()}catch(e){}
  }
  stopVoiceTracks();
}
$('voiceBtn').addEventListener('click',function(){
  if(state!=='connected'&&state!=='room')return;
  if(mediaRecorder&&mediaRecorder.state==='recording'){mediaRecorder.stop();return}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||typeof MediaRecorder==='undefined'){
    toast(window.ZXI18N?ZXI18N.tt('errVoiceUnsupported'):'Voice messages are not supported in this browser.');return;
  }
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
    if(state!=='connected'&&state!=='room'){stream.getTracks().forEach(function(t){t.stop()});return}
    voiceStream=stream;voiceChunks=[];voiceCancelled=false;
    var mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus']
      .filter(function(m){return MediaRecorder.isTypeSupported(m)})[0];
    try{
      mediaRecorder=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});
    }catch(e){mediaRecorder=new MediaRecorder(stream)}
    mediaRecorder.addEventListener('dataavailable',function(ev){if(ev.data&&ev.data.size)voiceChunks.push(ev.data)});
    mediaRecorder.addEventListener('stop',function(){
      var seconds=Math.min(30,Math.round((Date.now()-voiceStartedAt)/1000));
      var type=(mediaRecorder&&mediaRecorder.mimeType)||mime||'audio/webm';
      var chunks=voiceChunks;voiceChunks=[];
      stopVoiceTracks();
      if(voiceCancelled||!chunks.length)return;
      var blob=new Blob(chunks,{type:type});
      var reader=new FileReader();
      reader.onload=function(){
        var data=String(reader.result||'');
        if(data.length>400000){toast('Voice message too large. Record a shorter one.');return}
        if(send({type:'voice',data:data,duration:seconds}))addVoiceMsg(data,'me');
        else toast(zxT('notConnected',null,'Not connected yet.'));
      };
      reader.onerror=function(){toast('Could not read the voice message.')};
      reader.readAsDataURL(blob);
    });
    voiceStartedAt=Date.now();
    mediaRecorder.start();
    var b=$('voiceBtn');b.textContent='⏹️';b.classList.add('recording');
    toast('🎤 Recording… tap ⏹️ to send (max 30 seconds)');
    voiceTimer=setTimeout(function(){
      if(mediaRecorder&&mediaRecorder.state==='recording')mediaRecorder.stop();
    },30000);
  }).catch(function(){toast(window.ZXI18N?ZXI18N.tt('errMicDenied'):'Microphone permission denied. Allow mic to send voice messages.')});
});

$('imageBtn').addEventListener('click',function(){$('imageFile').click()});
$('imageFile').addEventListener('change',function(){
  var file=this.files&&this.files[0];this.value='';if(!file)return;
  var url=URL.createObjectURL(file),img=new Image();
  img.onload=function(){
    URL.revokeObjectURL(url);
    var scale=Math.min(1,800/Math.max(img.width,img.height));
    var canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    var quality=0.82,data=canvas.toDataURL('image/jpeg',quality);
    while(data.length>240000&&quality>0.35){quality-=0.12;data=canvas.toDataURL('image/jpeg',quality)}
    if(data.length>250000){toast(window.ZXI18N?ZXI18N.tt('errImageTooLarge'):'Image too large. Try a smaller image.');return}
    if(send({type:'image',data:data}))addImageMsg(data,'me');
    else toast(zxT('notConnected',null,'Not connected yet.'));
  };
  img.onerror=function(){URL.revokeObjectURL(url);toast('Could not read that image.')};
  img.src=url;
});

/* ---- WebRTC video call (peer-to-peer, STUN only) ---- */
function endVideo(notify){
  if(notify&&pc)send({type:'rtc_end'});
  pendingOffer=null;
  if(pc){try{pc.close()}catch(e){}pc=null}
  if(localStream){localStream.getTracks().forEach(function(t){t.stop()});localStream=null}
  $('localVideo').srcObject=null;$('remoteVideo').srcObject=null;
  $('videoArea').classList.remove('show');
}
function setupPeer(){
  pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  pc.onicecandidate=function(ev){if(ev.candidate)send({type:'rtc_ice',candidate:ev.candidate})};
  pc.ontrack=function(ev){$('remoteVideo').srcObject=ev.streams[0];$('videoArea').classList.add('show')};
  pc.onconnectionstatechange=function(){if(pc&&(pc.connectionState==='failed'||pc.connectionState==='closed')){sysMsg('Video connection ended.')}};
  if(localStream)localStream.getTracks().forEach(function(t){pc.addTrack(t,localStream)});
}
function getCamera(){
  return navigator.mediaDevices.getUserMedia({video:true,audio:true}).then(function(stream){
    localStream=stream;$('localVideo').srcObject=stream;$('videoArea').classList.add('show');
  });
}
$('videoBtn').addEventListener('click',function(){
  if(state!=='connected')return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast(window.ZXI18N?ZXI18N.tt('errVideoUnsupported'):'Video is not supported in this browser.');return}
  getCamera().then(function(){
    setupPeer();
    return pc.createOffer();
  }).then(function(offer){
    return pc.setLocalDescription(offer);
  }).then(function(){
    send({type:'rtc_offer',sdp:pc.localDescription});
    ttsTrack('video_start');sysMsg(zxT('calling',null,'📹 Calling stranger… they must accept and allow camera.'));
  }).catch(function(){toast(window.ZXI18N?ZXI18N.tt('errCameraDenied'):'Camera/mic permission denied.');endVideo(false)});
});
function acceptVideo(){
  if(!pendingOffer)return;
  var offer=pendingOffer;pendingOffer=null;
  getCamera().then(function(){
    setupPeer();
    return pc.setRemoteDescription(new RTCSessionDescription(offer));
  }).then(function(){return pc.createAnswer()})
  .then(function(answer){return pc.setLocalDescription(answer)})
  .then(function(){send({type:'rtc_answer',sdp:pc.localDescription});ttsTrack('video_start');sysMsg(zxT('videoConnected',null,'📹 Video call connected.'))})
  .catch(function(){toast(window.ZXI18N?ZXI18N.tt('errCameraDenied'):'Camera/mic permission denied.');endVideo(true)});
}
$('endVideoBtn').addEventListener('click',function(){endVideo(true);sysMsg('You ended the video call.')});

/* ---- create / join-by-code rooms ---- */
$('createRoomBtn').addEventListener('click',function(){
  var name=$('newRoomName').value.trim(),priv=$('newRoomPrivate').checked;
  if(name.length<2){toast(window.ZXI18N?ZXI18N.tt('errEnterRoomName'):'Enter a room name (2+ characters).');return}
  requireProfile(function(){
    show(chatView);state='room';clearMsgs();
    $('peerName').textContent=name+' room';$('peerStatus').textContent='Creating…';
    ensureSocket(function(){send({type:'create_room',name:name,private:safetyFlags.publicRoomsDisabled?true:priv,username:profile.name,gender:genderValue(profile.gender),wantGender:'anyone',interests:[],language:'',country:'',avatar:profile.avatar,avatarColor:profile.avatarColor,ageDeclaration:true,birthYear:ageBirthYear})});
  });
});
$('joinCodeBtn').addEventListener('click',function(){
  var code=$('joinCode').value.trim().toUpperCase();
  if(!code){toast('Enter the private room code.');return}
  requireProfile(function(){show(chatView);joinRoom('',code,'Private')});
});

/* ---- Confessions + ScrollX feed ---- */
function openFeed(kind){
  if(kind==='confession'&&safetyFlags.confessionsDisabled){toast(zxT('confessionsDisabled',null,'Confessions are temporarily disabled for safety review.'));kind='scrollx'}
  feedKind=kind;
  $('feedTitle').textContent=kind==='confession'?'🤫 Anonymous Confessions':'📱 ScrollX Feed';
  $('tabConfess').setAttribute('aria-pressed',String(kind==='confession'));
  $('tabScrollx').setAttribute('aria-pressed',String(kind==='scrollx'));
  $('feedInput').placeholder=kind==='confession'?'Share a secret anonymously…':'Post something for everyone…';
  show(feedView);renderFeed();
  ensureSocket(function(){send({type:'feed_list'})});
}
function renderFeed(){
  var box=$('feedList');if(!box)return;box.innerHTML='';
  var posts=feedPosts[feedKind]||[];
  if(!posts.length){box.innerHTML='<div class="empty">No posts yet.<br>Be the first to post anonymously.</div>';return}
  posts.forEach(function(post){
    var d=document.createElement('div');d.className='feed-post';
    var who=document.createElement('div');who.className='who';who.textContent='🕶️ Anonymous';
    var txt=document.createElement('p');txt.textContent=post.text;
    var btn=document.createElement('button');btn.type='button';
    btn.textContent=(feedKind==='confession'?'❤️ ':'👍 ')+(post.likes||0);
    btn.addEventListener('click',function(){send({type:'feed_react',kind:feedKind,id:post.id})});
    d.appendChild(who);d.appendChild(txt);d.appendChild(btn);
    var comments=document.createElement('div');comments.className='feed-comments';
    (post.comments||[]).forEach(function(c){var cd=document.createElement('div');cd.className='feed-comment';cd.textContent='🕶️ '+c.text;comments.appendChild(cd)});
    d.appendChild(comments);
    var form=document.createElement('div');form.className='feed-comment-form';
    var input=document.createElement('input');input.type='text';input.maxLength=300;input.placeholder='Comment anonymously…';
    var cb=document.createElement('button');cb.type='button';cb.textContent='Comment';
    cb.addEventListener('click',function(){var t=input.value.trim();if(!t)return;ensureSocket(function(){if(send({type:'feed_comment',kind:feedKind,id:post.id,text:t}))input.value=''})});
    form.appendChild(input);form.appendChild(cb);d.appendChild(form);
    box.appendChild(d);
  });
}
$('confessBtn').addEventListener('click',function(){openFeed('confession')});
$('scrollxBtn').addEventListener('click',function(){openFeed('scrollx')});
$('tabConfess').addEventListener('click',function(){openFeed('confession')});
$('tabScrollx').addEventListener('click',function(){openFeed('scrollx')});
$('feedBack').addEventListener('click',function(){show(homeView)});
$('feedPostBtn').addEventListener('click',function(){
  var text=$('feedInput').value.trim();if(!text){toast(zxT('writeFirst',null,'Write something first.'));return}
  ensureSocket(function(){
    if(send({type:'feed_post',kind:feedKind,text:text})){$('feedInput').value='';toast('Posted anonymously ✅')}
  });
});

/* ---- AI Friend (friendly rule-based bot, clearly labelled) ---- */
var aiStarted=false,aiTurn=0,aiStyle='friendly',aiChar='Milo',aiMemory={name:'',city:'',likes:[],mood:'',topic:''},aiTypingEl=null;
function aiAdd(text,who){
  var d=document.createElement('div');d.className='msg '+who;d.textContent=text;
  $('aiMsgs').appendChild(d);$('aiMsgs').scrollTop=$('aiMsgs').scrollHeight;
}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)]}
function aiName(){return aiMemory.name?', '+aiMemory.name:''}
function aiIntro(){return "Hey! I’m "+aiChar+" 🤖, your AI Friend character. I’m a bot, not a real person, but I chat naturally and remember this visit. What should I call you?"}
function updateAiCharUI(){
  var h=$('aiCharName');if(h)h.textContent=aiChar+' • AI Friend';
  var n=$('aiStatusNote');if(n)n.textContent=aiChar+' is a friendly AI bot character, clearly AI — not a real person.';
  document.querySelectorAll('[data-ai-char]').forEach(function(x){x.className='px-gutter-md py-gutter-xs rounded-full font-label text-label-sm '+(x.dataset.aiChar===aiChar?'bg-solar-amber text-on-solar-amber':'border border-light-outline-variant text-on-cobalt-stage')});
}
document.querySelectorAll('[data-ai-char]').forEach(function(b){
  b.addEventListener('click',function(){
    aiChar=b.dataset.aiChar;updateAiCharUI();aiStarted=true;aiAdd(aiIntro(),'them');
  });
});
function aiStyleLine(text){
  if(aiStyle==='funny')return text+' 😄';
  if(aiStyle==='calm')return text+' 🌙';
  return text;
}
function aiReply(raw){
  var original=raw.trim(),t=' '+original.toLowerCase()+' ';aiTurn++;
  var hinglish=aiStyle==='hinglish'||/(kya|kaise|mera|meri|mujhe|nahi|haan|acha|accha|bhai|dost|khana|padhai|ghar|aaj|kal|bahut|thoda)/.test(t);
  var nameMatch=original.match(/(?:my name is|i am|i'm|mera naam|main)\s+([A-Za-z]{2,20})/i);
  if(nameMatch&&!/(sad|happy|bored|fine|good|okay|tired|hungry|from)/i.test(nameMatch[1])){aiMemory.name=nameMatch[1].charAt(0).toUpperCase()+nameMatch[1].slice(1).toLowerCase();return hinglish?'Nice to meet you, '+aiMemory.name+'! Main '+aiChar+' hoon, tumhara AI Friend bot character — real person nahi. Aaj ka din kaisa raha?':'Nice to meet you, '+aiMemory.name+'! I’m '+aiChar+', your AI Friend bot character — not a real person. How has your day been?'}
  var cityMatch=original.match(/(?:i am from|i'm from|i live in|main|mein)\s+([A-Za-z ]{2,25})(?:\.|!|$)/i);
  if(cityMatch&&/(from|live in)/i.test(original)){aiMemory.city=cityMatch[1].trim();return 'Oh, '+aiMemory.city+'! What do you like most about living there?'}
  var likeMatch=original.match(/(?:i like|i love|mujhe|meri favourite|my favourite is|my favorite is)\s+(.{2,50})/i);
  if(likeMatch){var liked=likeMatch[1].replace(/[.!]+$/,'');aiMemory.likes.push(liked);aiMemory.topic=liked;return pick(['Nice choice! What do you enjoy most about '+liked+'?','Oh, '+liked+' sounds fun. When did you start liking it?','Good taste 😊 Tell me one favourite thing about '+liked+'.'])}
  if(/(girlfriend|boyfriend|sexy|sex|nude|kiss|romantic|date me|love you)/.test(t))
    return "I’m "+aiChar+", a friendly AI bot character (not a real person), so I can’t do romantic or adult chat. But we can talk like good friends about life, jokes, music or your day 😊";
  if(/(your name|who are you|are you (a )?(bot|ai|real|human))/.test(t))
    return "I’m "+aiChar+" 🤖, an AI Friend bot character built into this website. I’m not a real person, but I’ll chat naturally and remember what you tell me during this visit.";
  if(/(what do you remember|my name|where am i from|what do i like)/.test(t)){
    var bits=[];if(aiMemory.name)bits.push('your name is '+aiMemory.name);if(aiMemory.city)bits.push('you are from '+aiMemory.city);if(aiMemory.likes.length)bits.push('you like '+aiMemory.likes.join(', '));
    return bits.length?'I remember '+bits.join(', ')+'. Did I get it right?':'You have not told me much yet. Tell me your name, city, or something you like.';
  }
  if(/(^|\s)(hi|hello|hey|namaste|hii+)(\s|!|\.|$)/.test(t))
    return hinglish?pick(['Hey'+aiName()+'! 👋 Kaisa chal raha hai?','Namaste'+aiName()+' 🙏 Aaj kya special hai?','Hi dost! Kuch interesting batao.']):pick(['Hey'+aiName()+'! 👋 How is life treating you today?','Hello'+aiName()+' 😊 What have you been up to?','Hi there! Tell me one good thing from your day.']);
  if(/(how are you|kaise ho|kaisa hai|kaisi ho)/.test(t))return hinglish?'Main badhiya hoon, thanks for asking 😊 Tum batao, mood kaisa hai aaj?':'I’m doing well, thanks for asking 😊 How is your mood today?';
  if(/(sad|depressed|lonely|cry|upset|bad day|tension|stress|dukhi|pareshan)/.test(t)){aiMemory.mood='sad';return pick(['I’m sorry you’re feeling low'+aiName()+'. Want to tell me what happened? I’ll just listen.','That sounds tough. Take a slow breath with me. What is bothering you most right now?','I’m here with you 💙 Do you want advice, distraction, or only someone to listen?'])}
  if(/(happy|great|awesome|excited|good day|fantastic|khush|mazaa)/.test(t)){aiMemory.mood='happy';return pick(['Love that energy! 🎉 What made today good?','Yay! Tell me the best part.','That makes me smile too 😊 What happened?'])}
  if(/(bored|boring|nothing to do|bore ho)/.test(t))return pick(['Same mood sometimes 😅 Want a quick game, a joke, or a random question?','Let’s fix boredom. Pick one: joke, riddle, music talk, or life talk.','I have an idea: tell me your favourite song and I’ll ask you 3 fun questions about it.']);
  if(/(joke|funny|make me laugh|hasao)/.test(t))return pick(['Why did the phone go to the doctor? It had a virus 😂','Why don’t scientists trust atoms? Because they make up everything 😂','What do you call a fish without eyes? A fsh 🐟😂','Teacher: Why are you late? Student: The sign said “School Ahead, Go Slow” 😂']);
  if(/(riddle|puzzle|game)/.test(t)){aiMemory.topic='riddle';return 'Okay, riddle time 🧩 I speak without a mouth and hear without ears. What am I?'}
  if(/(echo)/.test(t))return 'Correct! 🎉 You are quick. Want a harder one or shall we change topic?';
  if(/(food|hungry|khana|pizza|burger|biryani|chai|tea|coffee)/.test(t)){aiMemory.topic='food';return pick(['Now I’m hungry just hearing that 😋 What is your favourite food?','Chai or coffee? I feel this answer says a lot about a person.','If you could order anything right now, what would it be?'])}
  if(/(study|exam|school|college|padhai|homework|class)/.test(t)){aiMemory.topic='study';return pick(['Study pressure is real. Which subject is troubling you most?','Small steps work best: 25 minutes study, 5 minutes break. What are you studying?','Tell me the topic, and we can make it simple together.'])}
  if(/(movie|film|song|music|cricket|football|anime|bollywood)/.test(t)){aiMemory.topic='entertainment';return pick(['Oh nice! What have you watched or listened to recently?','Good topic. Give me your top recommendation.','I’m curious — what makes that your favourite?'])}
  if(/(advice|suggest|what should i do|help me)/.test(t))return 'Tell me the situation in simple words. I’ll help you think through options, one step at a time.';
  if(/(thank|thanks|shukriya|dhanyavad)/.test(t))return pick(['Anytime'+aiName()+' 😊','You’re welcome. I enjoyed chatting with you.','No problem, dost!']);
  if(/(bye|goodbye|see you|alvida)/.test(t))return 'Bye'+aiName()+' 👋 Take care. I’ll be here whenever you want to talk.';
  if(/^(yes|yeah|yep|haan|ha|ok|okay|sure)[.! ]*$/i.test(original))return aiMemory.topic?'Great. Tell me more about '+aiMemory.topic+'.':'Great 😊 What shall we talk about next?';
  if(/^(no|nope|nahi|nahin)[.! ]*$/i.test(original))return 'No problem. We can change the topic. Music, food, jokes, or your day?';
  if(/\?\s*$/.test(original))return pick(['Good question. My honest answer: it depends, but tell me your side first.','Hmm, let me think… What made you ask that?','Interesting question'+aiName()+'. What do you personally feel about it?']);
  if(original.length<18)return pick(['Hmm, tell me a little more.','Oh? Then what happened?','I see. How did that make you feel?','Interesting. And then?']);
  return aiStyleLine(pick(['I get what you mean. What part matters most to you?','That is interesting'+aiName()+'. How did it start?','Oh really? Tell me the full story.','I’m listening. What happened after that?','That sounds like a lot. How are you feeling about it now?']));
}
function aiShowTyping(){
  var st=$('aiStatus');if(st)st.textContent='● Typing…';
  aiTypingEl=document.createElement('div');aiTypingEl.className='msg them';aiTypingEl.textContent=aiChar+' • AI Friend is typing…';
  $('aiMsgs').appendChild(aiTypingEl);$('aiMsgs').scrollTop=$('aiMsgs').scrollHeight;
}
function aiHideTyping(){if(aiTypingEl){aiTypingEl.remove();aiTypingEl=null}var st=$('aiStatus');if(st)st.textContent='● Online'}
document.querySelectorAll('[data-ai-style]').forEach(function(b){
  b.addEventListener('click',function(){
    aiStyle=b.dataset.aiStyle;
    document.querySelectorAll('[data-ai-style]').forEach(function(x){x.className='px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-label text-label-sm text-on-cobalt-stage'});
    b.className='px-gutter-md py-gutter-xs rounded-full bg-solar-amber text-on-solar-amber font-label text-label-sm';
    aiAdd('Personality changed to '+b.textContent.trim()+'. How should we chat now?','them');
  });
});

function stopMiloCountdown(){clearTimeout(miloFallbackTimer);clearTimeout(miloInactivityTimer);clearInterval(miloCountdownTimer);miloCountdownTimer=null;miloDeadline=0;miloStartedAt=0;window.__miloStartedAt=0}
function updateMiloClock(){
  if(!miloStartedAt||!miloDeadline)return 60;
  var elapsed=Math.min(60,Math.max(0,Math.floor((Date.now()-miloStartedAt)/1000)));
  var left=Math.min(60,Math.max(0,Math.ceil((miloDeadline-Date.now())/1000)));
  var timer=$('searchTimer');if(timer)timer.textContent=elapsed+'s / 60s';
  var bar=$('searchProgressBar');if(bar)bar.style.width=(elapsed/60*100)+'%';
  var b=$('miloNowBtn');if(b)b.textContent='🤖 Chat with Milo AI now (auto in '+left+'s)';
  return left;
}
function startMiloCountdown(){
 stopMiloCountdown();
 miloStartedAt=Date.now();window.__miloStartedAt=miloStartedAt;
 miloDeadline=miloStartedAt+60000;
 updateMiloClock();
 miloCountdownTimer=setInterval(function(){
  if(state!=='searching'&&state!=='connected'){stopMiloCountdown();return}
  if(updateMiloClock()<=0)connectMiloFallback();
 },250);
}
function connectMiloFallback(){
  if(state!=='searching'&&state!=='connected')return;
  stopMiloCountdown();var oldMb2=$('miloNowBtn');if(oldMb2)oldMb2.remove();var radarEl5=$('searchRadar');if(radarEl5)radarEl5.style.display='none';var hb5=$('miloChatBtn');if(hb5)hb5.style.display='';
  send({type:'stop'});
  state='idle';
  show(aiView);
  aiStarted=true;
  updateAiCharUI();aiAdd('No active stranger right now, so I connected you with me — '+aiChar+' 🤖, your AI Friend bot character. I’m a bot, not a real person. How are you today?','them');
  $('aiInput').focus();
  toast(zxT('aiConnected',{name:aiChar},'Connected with '+aiChar+' • AI Friend (bot)'));
}
$('miloFallbackBtn').addEventListener('click',connectMiloFallback);
$('miloChatBtn').addEventListener('click',function(){if(state==='searching'||state==='connected')connectMiloFallback();else $('aiBtn').click()});
$('aiBtn').addEventListener('click',function(){
  show(aiView);
  if(!aiStarted){aiStarted=true;updateAiCharUI();aiAdd(aiIntro(),'them')}
  $('aiInput').focus();
});
$('aiBack').addEventListener('click',function(){show(homeView)});
$('aiComposer').addEventListener('submit',function(ev){
  ev.preventDefault();
  var text=$('aiInput').value.trim();if(!text)return;
  aiAdd(text,'me');$('aiInput').value='';aiShowTyping();
  var reply=aiReply(text);var delay=700+Math.min(1600,reply.length*18)+Math.random()*500;
  setTimeout(function(){aiHideTyping();aiAdd(reply,'them')},delay);
});


/* ---- Reactions/reply/reconnect/games/room poll/QR/badges ---- */
function clearReply(){replyToText='';var b=$('replyBar');if(b){b.textContent='';b.classList.add('hidden')}}
$('replyBar').addEventListener('click',clearReply);
function showReconnectButton(){
 var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent='🔁 Reconnect with last stranger';
 b.addEventListener('click',function(){send({type:'reconnect',action:'request'});b.remove()});
 $('msgs').insertBefore(b,$('typing'));scrollMsgs();
}
function gamePanel(title){
 var old=$('gamePanel');if(old)old.remove();
 var d=document.createElement('div');d.id='gamePanel';d.className='sys';
 var h=document.createElement('div');h.textContent=title;d.appendChild(h);
 $('msgs').insertBefore(d,$('typing'));scrollMsgs();return d;
}
function tttWinner(b){
 var lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
 for(var i=0;i<lines.length;i++){var l=lines[i];if(b[l[0]]&&b[l[0]]===b[l[1]]&&b[l[1]]===b[l[2]])return b[l[0]]}
 return b.every(function(x){return x})?'draw':'';
}
function renderTtt(){
 var d=gamePanel('🎮 Tic-Tac-Toe — you are '+gameState.symbol+(gameState.turn?' · your turn':' · stranger turn'));
 var board=document.createElement('div');board.className='game-board';
 gameState.board.forEach(function(v,i){
  var b=document.createElement('button');b.type='button';b.textContent=v;b.disabled=!!v||!gameState.turn;
  b.addEventListener('click',function(){
   if(!gameState.turn||gameState.board[i])return;
   gameState.board[i]=gameState.symbol;gameState.turn=false;send({type:'game',game:'ttt',action:'move',cell:i});renderTtt();
   var w=tttWinner(gameState.board);if(w)sysMsg(w==='draw'?'🤝 Tic-Tac-Toe draw!':(w===gameState.symbol?'🏆 You won Tic-Tac-Toe!':'Stranger won Tic-Tac-Toe.'));
  });
  board.appendChild(b);
 });
 d.appendChild(board);scrollMsgs();
}
function startTtt(symbol,turn){gameState.board=Array(9).fill('');gameState.symbol=symbol;gameState.turn=turn;renderTtt()}
function renderRps(){
 var d=gamePanel('✊✋✌️ Rock Paper Scissors — choose one');
 [['rock','✊ Rock'],['paper','✋ Paper'],['scissors','✌️ Scissors']].forEach(function(pair){
  var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent=pair[1];
  b.addEventListener('click',function(){gameState.rpsMine=pair[0];send({type:'game',game:'rps',action:'choice',choice:pair[0]});sysMsg('You chose '+pair[1]+'. Waiting for stranger…');checkRps()});
  d.appendChild(b);
 });
 scrollMsgs();
}
function checkRps(){
 if(!gameState.rpsMine||!gameState.rpsTheirs)return;
 var mine=gameState.rpsMine,theirs=gameState.rpsTheirs;
 var result=mine===theirs?'🤝 Draw!':((mine==='rock'&&theirs==='scissors')||(mine==='paper'&&theirs==='rock')||(mine==='scissors'&&theirs==='paper')?'🏆 You won Rock Paper Scissors!':'Stranger won Rock Paper Scissors.');
 sysMsg(result+' You: '+mine+' · Stranger: '+theirs);
 gameState.rpsMine='';gameState.rpsTheirs='';
}
function handleGameMsg(msg){
 if((msg.game==='chess'||msg.game==='checkers')&&window.__mpGame&&window.__mpGame(msg))return;
 if(msg.action==='invite'){
  sysMsg(msg.game==='ttt'?'🎮 Stranger invited you to Tic-Tac-Toe.':'✊ Stranger invited you to Rock Paper Scissors.');
  var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent='Accept game';
  b.addEventListener('click',function(){send({type:'game',game:msg.game,action:'accept'});b.remove();if(msg.game==='ttt')startTtt('O',false);else{gameState.rpsMine='';gameState.rpsTheirs='';renderRps()}});
  $('msgs').insertBefore(b,$('typing'));scrollMsgs();return;
 }
 if(msg.action==='accept'){
  sysMsg('🎮 Game accepted!');
  if(msg.game==='ttt')startTtt('X',true);else{gameState.rpsMine='';gameState.rpsTheirs='';renderRps()}
  return;
 }
 if(msg.game==='ttt'&&msg.action==='move'){
  var other=gameState.symbol==='X'?'O':'X';
  if(!gameState.board[msg.cell])gameState.board[msg.cell]=other;
  gameState.turn=true;renderTtt();
  var w=tttWinner(gameState.board);if(w)sysMsg(w==='draw'?'🤝 Tic-Tac-Toe draw!':(w===gameState.symbol?'🏆 You won Tic-Tac-Toe!':'Stranger won Tic-Tac-Toe.'));
  return;
 }
 if(msg.game==='rps'&&msg.action==='choice'){gameState.rpsTheirs=msg.choice;checkRps()}
}
$('gamesBtn').addEventListener('click',function(){
 if(state!=='connected'){toast(zxT('connectFirst',null,'Connect with a stranger first'));return}
 var d=gamePanel('🎮 Choose a mini game');
 var b1=document.createElement('button');b1.type='button';b1.className='nav-btn';b1.textContent='❌⭕ Tic-Tac-Toe';
 b1.addEventListener('click',function(){send({type:'game',game:'ttt',action:'invite'});sysMsg('Tic-Tac-Toe invite sent. Waiting for stranger…')});
 var b2=document.createElement('button');b2.type='button';b2.className='nav-btn';b2.textContent='✊✋✌️ Rock Paper Scissors';
 b2.addEventListener('click',function(){send({type:'game',game:'rps',action:'invite'});sysMsg('Rock Paper Scissors invite sent. Waiting for stranger…')});
 d.appendChild(b1);d.appendChild(document.createTextNode(' '));d.appendChild(b2);scrollMsgs();
});
function renderRoomPoll(poll){
 if(!poll)return;
 var old=$('roomPollBox');if(old)old.remove();
 var d=document.createElement('div');d.id='roomPollBox';d.className='sys';
 var h=document.createElement('div');h.textContent='📊 Room Poll by '+poll.by+': '+poll.question;d.appendChild(h);
 var total=poll.votes.reduce(function(a,b){return a+b},0);
 poll.options.forEach(function(option,i){
  var b=document.createElement('button');b.type='button';b.className='nav-btn';
  b.textContent=option+' · '+(poll.votes[i]||0)+(total?' ('+Math.round((poll.votes[i]||0)*100/total)+'%)':'');
  b.addEventListener('click',function(){send({type:'room_poll',action:'vote',index:i})});
  d.appendChild(b);d.appendChild(document.createTextNode(' '));
 });
 $('msgs').insertBefore(d,$('typing'));scrollMsgs();
}
$('roomPollBtn').addEventListener('click',function(){
 if(state!=='room'){toast(window.ZXI18N?ZXI18N.tt('errJoinRoomFirst'):'Join a group room first');return}
 var q=prompt('Room poll question?');if(!q)return;
 var opts=prompt('Options separated by comma (example: Yes, No, Maybe)');if(!opts)return;
 send({type:'room_poll',action:'create',question:q,options:opts.split(',').map(function(x){return x.trim()}).filter(Boolean)});
});
$('qrInviteBtn').addEventListener('click',function(){
 if(!privateInviteCode){toast('Create or join a private room first');return}
 var link=location.origin+'/?room='+encodeURIComponent(privateInviteCode)+'#rooms';
 var d=document.createElement('div');d.className='sys';
 var h=document.createElement('div');h.textContent='📷 Scan QR to join private room';d.appendChild(h);
 var img=document.createElement('img');img.alt='Private room QR invite';img.width=180;img.height=180;
 img.src='https://api.qrserver.com/v1/create-qr-code/?size=180x180&data='+encodeURIComponent(link);
 d.appendChild(img);
 var p=document.createElement('div');p.textContent=link;d.appendChild(p);
 $('msgs').insertBefore(d,$('typing'));scrollMsgs();
});
function updateBadges(){
 var box=$('badgesBox');if(!box)return;
 var streak=1;
 try{
  var today=new Date().toDateString();var last=localStorage.getItem('ttsLastDay');streak=Number(localStorage.getItem('ttsStreak')||1);
  if(last!==today){
   var yesterday=new Date(Date.now()-86400000).toDateString();
   streak=last===yesterday?streak+1:1;
   localStorage.setItem('ttsLastDay',today);localStorage.setItem('ttsStreak',String(streak));
  }
 }catch(e){}
 var level=karma>=100?5:karma>=50?4:karma>=25?3:karma>=10?2:1;
 var badges=[];
 if(inbox.length)badges.push('💬 First Chat');
 if(friends.length)badges.push('⭐ Friendly');
 if(karma>=10)badges.push('🔥 Karma 10');
 if(karma>=25)badges.push('🏆 Karma 25');
 if(streak>=3)badges.push('📅 3-Day Streak');
 box.textContent='Level '+level+' · 🔥 '+streak+' day streak'+(badges.length?' · '+badges.join(' · '):' · Chat to earn badges');
}
setInterval(function(){
 updateBadges();
 var g=$('gamesBtn');if(g)g.disabled=state!=='connected';
 var rp=$('roomPollBtn');if(rp)rp.classList.toggle('hidden',state!=='room');
 var qr=$('qrInviteBtn');if(qr)qr.classList.toggle('hidden',!privateInviteCode||state!=='room');
},1000);
updateBadges();

/* Private invite link */
function copyPrivateInvite(){
 if(!privateInviteCode){toast('Create or join a private room first');return}
 var link=location.origin+'/?room='+encodeURIComponent(privateInviteCode)+'#rooms';
 var text='Join my private ZEProX room — no login: '+link;
 if(navigator.share)navigator.share({title:'Private room invite',text:text,url:link}).catch(function(){});
 else if(navigator.clipboard)navigator.clipboard.writeText(text).then(function(){toast('Private invite link copied!')}).catch(function(){toast(link)});
 else toast(link);
}
$('privateInviteBtn').addEventListener('click',copyPrivateInvite);

/* Daily poll */
function pollToken(){
 var t='';try{t=localStorage.getItem('ttsPollToken')||'';if(!t){t='p'+Date.now().toString(36)+Math.random().toString(36).slice(2);localStorage.setItem('ttsPollToken',t)}}catch(e){t='session'+Math.random().toString(36).slice(2)}
 return t;
}
function renderPoll(poll,voted){
 if(!poll)return;$('pollQuestion').textContent=poll.question;var box=$('pollOptions');box.innerHTML='';
 poll.options.forEach(function(option,i){
  var pct=poll.total?Math.round((poll.votes[i]||0)*100/poll.total):0;
  var b=document.createElement('button');b.type='button';b.className='px-gutter-md py-gutter-xs rounded-full border border-light-outline-variant font-label text-label-sm text-left';
  b.textContent=option+(voted?' — '+pct+'% ('+(poll.votes[i]||0)+')':'');b.disabled=Boolean(voted);
  b.addEventListener('click',function(){fetch('/api/poll',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({option:i,token:pollToken()})}).then(function(r){return r.json()}).then(function(d){renderPoll(d.poll,d.voted);toast('Vote counted 📊')}).catch(function(){toast('Poll vote failed')})});
  box.appendChild(b);
 });
 $('pollTotal').textContent=poll.total+' vote(s) today'+(voted?' · You voted':'');
}
fetch('/api/poll').then(function(r){return r.json()}).then(function(d){renderPoll(d.poll,false)}).catch(function(){$('pollQuestion').textContent='Daily poll will load when the server wakes.'});

/* Voice rooms: small WebRTC mesh, audio only, consent by tapping Join */
function updateVoiceBtn(){$('voiceRoomBtn').textContent=voiceJoined?'🔇 Leave Voice Room':'🎙️ Join Voice Room'}
function closeVoicePeer(id){var pc=voicePeers[id];if(pc){try{pc.close()}catch(e){}delete voicePeers[id]}var a=$('voiceAudio'+id);if(a)a.remove()}
function leaveVoiceRoom(notify){
 Object.keys(voicePeers).forEach(closeVoicePeer);
 if(voiceStream){voiceStream.getTracks().forEach(function(t){t.stop()});voiceStream=null}
 if(voiceJoined&&notify!==false)send({type:'voice_room',action:'leave'});
 voiceJoined=false;updateVoiceBtn();
}
function createVoicePeer(id,initiator){
 if(!voiceStream||voicePeers[id])return voicePeers[id];
 var pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});voicePeers[id]=pc;
 voiceStream.getTracks().forEach(function(t){pc.addTrack(t,voiceStream)});
 pc.onicecandidate=function(ev){if(ev.candidate)send({type:'voice_room',action:'signal',targetId:id,signal:{kind:'ice',candidate:ev.candidate}})};
 pc.ontrack=function(ev){var a=$('voiceAudio'+id);if(!a){a=document.createElement('audio');a.id='voiceAudio'+id;a.autoplay=true;a.playsInline=true;$('voiceRoomAudios').appendChild(a)}a.srcObject=ev.streams[0]};
 if(initiator)pc.createOffer().then(function(o){return pc.setLocalDescription(o)}).then(function(){send({type:'voice_room',action:'signal',targetId:id,signal:{kind:'offer',sdp:pc.localDescription}})}).catch(function(){});
 return pc;
}
function handleVoiceSignal(msg){
 if(!voiceStream)return;var pc=createVoicePeer(msg.fromId,false);if(!pc)return;var sig=msg.signal||{};
 if(sig.kind==='offer')pc.setRemoteDescription(new RTCSessionDescription(sig.sdp)).then(function(){return pc.createAnswer()}).then(function(a){return pc.setLocalDescription(a)}).then(function(){send({type:'voice_room',action:'signal',targetId:msg.fromId,signal:{kind:'answer',sdp:pc.localDescription}})}).catch(function(){});
 else if(sig.kind==='answer')pc.setRemoteDescription(new RTCSessionDescription(sig.sdp)).catch(function(){});
 else if(sig.kind==='ice'&&sig.candidate)pc.addIceCandidate(new RTCIceCandidate(sig.candidate)).catch(function(){});
}
$('voiceRoomBtn').addEventListener('click',function(){
 if(state!=='room'){toast(window.ZXI18N?ZXI18N.tt('errJoinRoomFirst'):'Join a group room first');return}
 if(voiceJoined){leaveVoiceRoom(true);sysMsg('You left the voice room.');return}
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('Voice rooms are not supported in this browser');return}
 navigator.mediaDevices.getUserMedia({audio:true,video:false}).then(function(stream){voiceStream=stream;send({type:'voice_room',action:'join'})}).catch(function(){toast('Microphone permission needed for voice room')});
});

renderRooms();
$('inviteRoomsBtn').addEventListener('click',function(){
  var link=location.origin+'/#rooms';
  var text='Join my free anonymous group chat room — no login: '+link;
  if(navigator.share){navigator.share({title:'Chat with Strangers rooms',text:text,url:link}).catch(function(){})}
  else if(navigator.clipboard){navigator.clipboard.writeText(text).then(function(){toast('Invite link copied! Share it with friends')}).catch(function(){toast(link)})}
  else toast(link);
});
var inviteCode=new URLSearchParams(location.search).get('room');if(inviteCode){$('joinCode').value=inviteCode.toUpperCase();refreshOnline();renderRooms();show(roomsView);toast('Private room invite found. Create your name, then tap Join with code.')}else if(location.hash==='#rooms'){refreshOnline();renderRooms();show(roomsView)}
$('copyLinkBtn').addEventListener('click',function(){
  var link='https://zeprox.cyou';
  if(navigator.share){navigator.share({title:'Chat with Strangers',text:'Chat with strangers online free — anonymous random chat, no login',url:link}).catch(function(){})}
  else if(navigator.clipboard){navigator.clipboard.writeText(link).then(function(){toast(window.ZXI18N?ZXI18N.tt('linkCopied'):'Link copied! Share it with friends')})}
  else toast(link);
});
})();

;

/* Motion graphics layer: parallax, kinetic type, tilt, confetti, counters.
   Additive only — does not touch chat logic. Respects reduced motion. */
(function(){
'use strict';
var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer=window.matchMedia('(hover:hover) and (pointer:fine)').matches;
function $(id){return document.getElementById(id)}

/* Kinetic headline: stagger words, keep inner span styling */
var h1=document.querySelector('.hero h1');
if(h1&&!reduced){
  var idx=0;
  Array.prototype.slice.call(h1.childNodes).forEach(function(node){
    if(node.nodeType===3){
      var frag=document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function(part){
        if(!part)return;
        if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(' '));return}
        var s=document.createElement('span');s.className='kw';s.textContent=part;
        s.style.setProperty('--i',idx++);frag.appendChild(s);
      });
      h1.replaceChild(frag,node);
    }else if(node.nodeType===1){
      node.classList.add('kw');node.style.setProperty('--i',idx++);
    }
  });
}

/* Rotating typewriter word */
var rot=$('rotWord');
if(rot){
  var words=['stranger','friend','new language','text chat','AI friend'];
  if(reduced){rot.textContent=words[0]}
  else{
    var wi=0,ci=words[0].length,del=false;
    rot.textContent=words[0];
    (function tick(){
      var w=words[wi],delay=del?48:92;
      if(!del){ci++;if(ci>=w.length){ci=w.length;del=true;delay=1500}}
      else{ci--;if(ci<=0){ci=0;del=false;wi=(wi+1)%words.length;delay=320}}
      rot.textContent=words[wi].slice(0,ci)||'\u00a0';
      setTimeout(tick,delay);
    })();
  }
}

/* Fireflies in hero */
var hero=document.querySelector('.hero');
if(hero&&!reduced){
  var ff=document.createElement('div');ff.className='fireflies';ff.setAttribute('aria-hidden','true');
  for(var i=0;i<18;i++){
    var p=document.createElement('i');
    p.style.left=(4+Math.random()*92)+'%';
    p.style.top=(38+Math.random()*55)+'%';
    p.style.animationDuration=(4.5+Math.random()*5)+'s';
    p.style.animationDelay=(-Math.random()*7)+'s';
    var sz=4+Math.random()*4;p.style.width=sz+'px';p.style.height=sz+'px';
    ff.appendChild(p);
  }
  hero.appendChild(ff);
}

/* Hero parallax: scroll + pointer 3D tilt, layers at different rates */
var layers=hero?hero.querySelectorAll('.hero-art .layer'):[];
var rates=[6,14,22,32,44,58];
var px=0,py=0,scrollP=0,ticking=false;
function applyParallax(){
  ticking=false;
  if(!hero||reduced)return;
  hero.style.transform='perspective(950px) rotateX('+(-py*2.4)+'deg) rotateY('+(px*3.2)+'deg)';
  layers.forEach(function(l,i){
    var r=rates[Math.min(i,rates.length-1)];
    l.style.transform='translate('+(-px*r*.55)+'px,'+((-py*r*.3)+(scrollP*r*.9))+'px)';
  });
}
function queueParallax(){if(!ticking){ticking=true;requestAnimationFrame(applyParallax)}}
if(hero&&!reduced){
  if(finePointer){
    hero.addEventListener('pointermove',function(e){
      var r=hero.getBoundingClientRect();
      px=((e.clientX-r.left)/r.width-.5)*2;
      py=((e.clientY-r.top)/r.height-.5)*2;
      queueParallax();
    });
    hero.addEventListener('pointerleave',function(){px=0;py=0;queueParallax()});
  }
  window.addEventListener('scroll',function(){
    var r=hero.getBoundingClientRect();
    scrollP=Math.max(-1,Math.min(1,-r.top/Math.max(1,r.height)));
    queueParallax();
  },{passive:true});
}

/* Scroll-triggered staggered reveals */
var revealEls=document.querySelectorAll('.card,.section,.feature-grid .nav-btn,.marquee');
if('IntersectionObserver' in window&&!reduced){
  revealEls.forEach(function(el,i){el.classList.add('reveal');el.style.setProperty('--d',((i%5)*.08)+'s')});
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}});
  },{threshold:.12,rootMargin:'0px 0px -6% 0px'});
  revealEls.forEach(function(el){io.observe(el)});
}

/* 3D tilt + glow tracking on tiles/cards (desktop pointer) */
if(finePointer&&!reduced){
  document.querySelectorAll('.feature-grid .nav-btn,.card').forEach(function(el){
    el.classList.add('tilt');
    el.addEventListener('pointermove',function(e){
      var r=el.getBoundingClientRect();
      var x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      el.style.setProperty('--mx',(x*100)+'%');
      el.style.setProperty('--my',(y*100)+'%');
      el.style.transform='perspective(620px) rotateX('+((.5-y)*11)+'deg) rotateY('+((x-.5)*13)+'deg) translateY(-4px) scale(1.03)';
    });
    el.addEventListener('pointerleave',function(){el.style.transform=''});
  });
}

/* Magnetic Random Chat button */
var randomBtn=$('randomBtn');
if(randomBtn&&finePointer&&!reduced){
  randomBtn.addEventListener('pointermove',function(e){
    var r=randomBtn.getBoundingClientRect();
    var x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
    randomBtn.style.transform='translate('+(x*.16)+'px,'+(y*.28-2)+'px) rotate(-.6deg) scale(1.03)';
  });
  randomBtn.addEventListener('pointerleave',function(){randomBtn.style.transform=''});
}

/* Ripple on primary buttons */
document.addEventListener('pointerdown',function(e){
  if(reduced)return;
  var btn=e.target.closest?e.target.closest('.random-btn,.big-btn,#sendBtn,#nextBtn,.feed-tabs button'):null;
  if(!btn||btn.disabled)return;
  btn.classList.add('ripple-host');
  var r=btn.getBoundingClientRect(),d=Math.max(r.width,r.height);
  var rip=document.createElement('span');rip.className='ripple';
  rip.style.width=rip.style.height=d+'px';
  rip.style.left=(e.clientX-r.left-d/2)+'px';
  rip.style.top=(e.clientY-r.top-d/2)+'px';
  btn.appendChild(rip);
  setTimeout(function(){rip.remove()},600);
});

/* Animated online counter */
var onlineEl=$('onlineCount'),shownOnline=null,animatingOnline=false;
if(onlineEl&&'MutationObserver' in window){
  new MutationObserver(function(){
    if(animatingOnline||reduced)return;
    var target=parseInt(onlineEl.textContent,10);
    if(isNaN(target))return;
    var from=shownOnline===null?0:shownOnline;
    shownOnline=target;
    if(from===target)return;
    animatingOnline=true;
    var start=performance.now(),dur=650;
    (function step(now){
      var t=Math.min(1,(now-start)/dur),ease=1-Math.pow(1-t,3);
      onlineEl.textContent=Math.round(from+(target-from)*ease);
      if(t<1)requestAnimationFrame(step);
      else{onlineEl.textContent=target;animatingOnline=false}
    })(start);
  }).observe(onlineEl,{childList:true,characterData:true,subtree:true});
}

/* Typing dots */
var typing=$('typing');
if(typing&&!typing.querySelector('.tdot')){
  for(var d=0;d<3;d++){var dot=document.createElement('span');dot.className='tdot';typing.appendChild(dot)}
}

/* Searching radar + connected avatar glow, driven by peer status text */
var peerName=$('peerName'),peerStatus=$('peerStatus'),radar=$('searchRadar');
var searchTickTimer=null,lastStatusIdx=-1,lastTipIdx=-1;
var searchLines=['Scanning the world for someone free…','Checking your filters…','Almost there — hold on…','Widening the search so you never get stuck…'];
var searchTips=['💡 Tip: Never share your real name, number or address.','🎁 Tip: Send a gift in chat to earn Karma.','📹 Tip: Video call works when both people allow camera.','🌍 Tip: Global Room is open if random chat is slow.','🛡️ Tip: Block or Report anyone rude — safety filter is on.'];
function swapText(el,text){
  if(!el||el.textContent===text)return;
  if(reduced){el.textContent=text;return}
  el.classList.add('swap');
  setTimeout(function(){el.textContent=text;el.classList.remove('swap')},220);
}
function tickSearch(){
  if(!window.__miloStartedAt)return;
  var secs=Math.min(60,Math.max(0,Math.floor((Date.now()-window.__miloStartedAt)/1000)));
  var online=$('searchOnline'),count=$('onlineCount');
  if(online&&count)online.textContent=count.textContent;
  var sIdx=Math.floor(secs/3)%searchLines.length;
  if(sIdx!==lastStatusIdx){lastStatusIdx=sIdx;swapText($('searchStatusLine'),searchLines[sIdx])}
  var tIdx=Math.floor(secs/5)%searchTips.length;
  if(tIdx!==lastTipIdx){lastTipIdx=tIdx;swapText($('searchTip'),searchTips[tIdx])}
}
function syncChatMotion(){
  var name=peerName?peerName.textContent:'',status=peerStatus?peerStatus.textContent:'';
  var searching=/Searching/.test(name);
  if(radar)radar.classList.toggle('show',searching);
  document.body.classList.toggle('is-connected',/^Connected/.test(status));
  document.body.classList.toggle('is-searching',searching);
  var input=$('msgInput');
  if(radar)radar.style.display=searching?'flex':'none';
  if(searching){
    if(input&&input.disabled)input.placeholder='Waiting for your stranger…';
    if(!searchTickTimer){lastStatusIdx=-1;lastTipIdx=-1;tickSearch();searchTickTimer=setInterval(tickSearch,500)}
  }else if(searchTickTimer){
    clearInterval(searchTickTimer);searchTickTimer=null;
  }
}
if(peerName&&'MutationObserver' in window){
  var mo=new MutationObserver(syncChatMotion);
  mo.observe(peerName,{childList:true,characterData:true,subtree:true});
  if(peerStatus)mo.observe(peerStatus,{childList:true,characterData:true,subtree:true});
  syncChatMotion();
}

/* Confetti burst (DOM particles, self-cleaning) */
var confettiColors=['#2ee66b','#ffb703','#ff4fa3','#38bdf8','#ff6b35','#c4b5fd'];
function confetti(x,y,count){
  if(reduced)return;
  for(var i=0;i<count;i++){
    var bit=document.createElement('span');bit.className='confetti-bit';
    var s=6+Math.random()*7;
    bit.style.width=s+'px';bit.style.height=(s*.55)+'px';
    bit.style.left=x+'px';bit.style.top=y+'px';
    bit.style.background=confettiColors[i%confettiColors.length];
    document.body.appendChild(bit);
    var ang=Math.random()*Math.PI*2,vel=90+Math.random()*210;
    var dx=Math.cos(ang)*vel,dy=Math.sin(ang)*vel-150;
    bit.animate([
      {transform:'translate(0,0) rotate(0deg)',opacity:1},
      {transform:'translate('+dx+'px,'+(dy+260)+'px) rotate('+(360+Math.random()*540)+'deg)',opacity:0}
    ],{duration:950+Math.random()*650,easing:'cubic-bezier(.15,.8,.4,1)'}).onfinish=(function(el){return function(){el.remove()}})(bit);
  }
}
var msgs=$('msgs');
if(msgs&&'MutationObserver' in window){
  new MutationObserver(function(records){
    records.forEach(function(rec){
      rec.addedNodes.forEach(function(node){
        if(node.nodeType!==1||!node.classList)return;
        if(node.classList.contains('msg')&&!node.querySelector('.msg-time')){
          var st=peerStatus?peerStatus.textContent:'';
          if(/^Connected/.test(st)||/people here/.test(st)){
            var tm=document.createElement('span');tm.className='msg-time';
            tm.textContent=new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
            node.appendChild(tm);
          }
          return;
        }
        if(!node.classList.contains('sys'))return;
        var text=node.textContent||'';
        var r=node.getBoundingClientRect();
        var cx=r.left+r.width/2,cy=Math.max(70,r.top);
        if(/^Connected with/.test(text))confetti(cx,cy,42);
        else if(/sent you a/.test(text))confetti(cx,cy,30);
      });
    });
  }).observe(msgs,{childList:true});
}
})();

;

/* Nav wiring for Shivam's design headers + real-count mirrors + quick launch */
(function(){
var map={random:'randomBtn',rooms:'roomsBtn',confess:'confessBtn',scrollx:'scrollxBtn',ai:'aiBtn',inbox:'inboxBtn',home:'inboxBack'};
/* rooms/confess/scrollx/ai/inbox buttons live on home design chips; create proxies via existing ids:
   roomsBtn etc. do not exist as ids in new markup, so dispatch through data-nav targets below. */
document.querySelectorAll('[data-nav]').forEach(function(el){
  el.addEventListener('click',function(ev){
    ev.preventDefault();
    var k=el.getAttribute('data-nav');
    if(k==='random'){document.getElementById('randomBtn').click();return}
    if(k==='inbox'){document.getElementById('inboxBtn').click();return}
    if(k==='home'){document.getElementById('inboxBack').click();return}
    var proxy={rooms:'roomsBtn',confess:'confessBtn',scrollx:'scrollxBtn',ai:'aiBtn'}[k];
    if(proxy)document.getElementById(proxy).click();
  });
});
function mirror(srcId,cls){
  var src=document.getElementById(srcId);if(!src)return;
  function sync(){document.querySelectorAll('.'+cls).forEach(function(e){if(e.textContent!==src.textContent)e.textContent=src.textContent})}
  new MutationObserver(sync).observe(src,{childList:true,characterData:true,subtree:true});sync();
}
mirror('onlineCount','onlineMirror');mirror('karma','karmaMirror');
/* Chat Toolkit */
(function(){
 var names=['HappyTiger','SilentRiver','BlueFalcon','GoldenLeaf','CosmicFox','BrightMoon','SwiftPanda','CalmOcean','LuckyStar','NeonWolf'];
 var starters=['Hi! What made you smile today?','Hello! Which song is stuck in your head right now?','Hi! If you could travel anywhere tomorrow, where would you go?','Hello! What is your favourite movie or web series?','Hi! Tea, coffee, or cold drink?','Hello! What hobby do you enjoy most?','Hi! Which city are you chatting from?','Hello! What is one small thing you are grateful for today?'];
 var challenges=['Say hello in three languages.','Ask your stranger for a song recommendation.','Share one positive thing about your day.','Ask about a favourite movie, then share yours.','Learn one new word from your stranger.','Send a kind compliment and earn good Karma.','Talk about your favourite place in India or the world.'];
 function pick(a){return a[Math.floor(Math.random()*a.length)]}
 var gn=$('generateNameBtn');if(gn)gn.addEventListener('click',function(){var n=pick(names)+Math.floor(10+Math.random()*90);$('generatedName').textContent=n;$('quickName').value=n;$('username').value=n;toast('Nickname ready: '+n)});
 var sb=$('starterBtn');if(sb)sb.addEventListener('click',function(){$('starterText').textContent=pick(starters)});
 var cb=$('copyStarterBtn');if(cb)cb.addEventListener('click',function(){var t=$('starterText').textContent;if(t.indexOf('Get a friendly')===0){t=pick(starters);$('starterText').textContent=t}if(navigator.clipboard)navigator.clipboard.writeText(t).then(function(){toast('Conversation starter copied')});else toast(t)});
 document.querySelectorAll('.moodBtn').forEach(function(b){b.addEventListener('click',function(){var wanted=b.dataset.interest;document.querySelectorAll('#interestChips .chip').forEach(function(c){if(c.textContent===wanted&&c.getAttribute('aria-pressed')!=='true')c.click()});show(setupView);toast(wanted+' interest selected')})});
 var dc=$('dailyChallenge');if(dc)dc.textContent=challenges[new Date().getDate()%challenges.length];
})();

var qf=document.getElementById('quickLaunchForm');
if(qf)qf.addEventListener('submit',function(ev){
  ev.preventDefault();
  var name=document.getElementById('quickName').value.trim();
  document.getElementById('randomBtn').click();
  if(name)document.getElementById('username').value=name;
});
document.querySelectorAll('[data-ai-prompt]').forEach(function(b){
  b.addEventListener('click',function(){
    var inp=document.getElementById('aiInput');inp.value=b.getAttribute('data-ai-prompt');
    document.getElementById('aiComposer').requestSubmit();
  });
});
var clear=document.getElementById('aiClear');
if(clear)clear.addEventListener('click',function(){document.getElementById('aiMsgs').innerHTML='';if(typeof aiMemory!=='undefined'){aiMemory={name:'',city:'',likes:[],mood:'',topic:''};aiStarted=false}});
})();

;
try{var qp=new URLSearchParams(location.search);function setSel(id,v){if(!v)return;var el=document.getElementById(id);if(!el)return;for(var i=0;i<el.options.length;i++){if(el.options[i].text.toLowerCase()===String(v).toLowerCase()){el.selectedIndex=i;break}}}setSel('country',qp.get('country'));setSel('language',qp.get('language'));var interest=qp.get('interest');if(interest){document.querySelectorAll('#interestChips button,#interestChips .chip').forEach(function(b){if(b.textContent.trim().toLowerCase()===interest.toLowerCase()&&b.getAttribute('aria-pressed')!=='true')b.click()})}if(qp.get('inbox')==='1'){var ib=document.getElementById('inboxBtn');if(ib)ib.click();}if(qp.get('start')==='1'){var rb=document.getElementById('randomBtn');if(rb)rb.click();setSel('country',qp.get('country'));setSel('language',qp.get('language'));}}catch(_){}
;

(function(){
  var KEY='tts-lang';
  document.querySelectorAll('[data-lang]').forEach(function(a){
    a.addEventListener('click',function(){try{localStorage.setItem(KEY,a.getAttribute('data-lang'));}catch(_){}});
  });
  var sw=document.getElementById('langSwitch');
  if(sw){document.addEventListener('click',function(e){if(sw.open&&!sw.contains(e.target))sw.open=false;});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&sw.open){sw.open=false;var sm=sw.querySelector('summary');if(sm)sm.focus();}});}
  try{
    if(localStorage.getItem(KEY))return;
    var nav=(navigator.language||'').toLowerCase();
    var map={hi:['/hi/','हिन्दी में चैट करें'],es:['/es/','Chatear en español'],pt:['/pt/','Conversar em português'],id:['/id/','Chat dalam Bahasa Indonesia'],ms:['/ms/','Bersembang dalam Bahasa Melayu'],fil:['/fil/','Mag-chat sa Filipino'],bn:['/bn/','বাংলায় চ্যাট করুন'],ur:['/ur/','اردو میں چیٹ کریں'],ar:['/ar/','تحدث بالعربية'],fr:['/fr/','Discuter en français'],de:['/de/','Auf Deutsch chatten'],ja:['/ja/','日本語でチャット'],ko:['/ko/','한국어로 채팅'],gu:['/gu/','ગુજરાતીમાં ચેટ કરો'],pa:['/pa/','ਪੰਜਾਬੀ ਵਿੱਚ ਚੈਟ ਕਰੋ'],mr:['/mr/','मराठीत चॅट करा'],kn:['/kn/','ಕನ್ನಡದಲ್ಲಿ ಚಾಟ್ ಮಾಡಿ'],ml:['/ml/','മലയാളത്തിൽ ചാറ്റ് ചെയ്യൂ'],th:['/th/','แชทภาษาไทย'],nl:['/nl/','Chat in het Nederlands'],pl:['/pl/','Czatuj po polsku'],my:['/lang/my/','မြန်မာ ချတ်']};
    var code=nav.split('-')[0];
    if(!map[code])return;
    var box=document.getElementById('langSuggest');if(!box)return;
    box.innerHTML='<div class="lang-suggest-inner"><span aria-hidden="true">🌐</span><a href="'+map[code][0]+'" data-lang="'+code+'">'+map[code][1]+' →</a><button type="button" aria-label="Dismiss language suggestion">×</button></div>';
    box.hidden=false;
    box.querySelector('a').addEventListener('click',function(){try{localStorage.setItem(KEY,code);}catch(_){}});
    box.querySelector('button').addEventListener('click',function(){box.hidden=true;try{localStorage.setItem(KEY,'en');}catch(_){}});
  }catch(_){}
})();

;

/* Multiplayer chess/checkers via existing game relay (basic rules) */
(function(){
var GL={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
var mp={game:'',board:null,sel:-1,myTurn:false,white:true};
function moves(b,i,game){var out=[],r=Math.floor(i/8),c=i%8;
 if(game==='checkers'){var v=b[i];if(!v)return out;var king=v>2,side=v%2===1?1:2;
  var dirs=king?[[-1,-1],[-1,1],[1,-1],[1,1]]:(side===1?[[-1,-1],[-1,1]]:[[1,-1],[1,1]]);
  dirs.forEach(function(d){var rr=r+d[0],cc=c+d[1];if(rr<0||rr>7||cc<0||cc>7)return;var j=rr*8+cc;
   if(!b[j])out.push(j);else if((b[j]%2===1?1:2)!==side){var r2=r+2*d[0],c2=c+2*d[1];if(r2>=0&&r2<8&&c2>=0&&c2<8&&!b[r2*8+c2])out.push(r2*8+c2)}});return out}
 var pc=b[i];if(pc==='.')return out;var w=pc===pc.toUpperCase(),t=pc.toUpperCase();
 function add(rr,cc){if(rr<0||rr>7||cc<0||cc>7)return false;var j=rr*8+cc;if(b[j]==='.'){out.push(j);return true}if((b[j]===b[j].toUpperCase())!==w)out.push(j);return false}
 if(t==='P'){var d=w?-1:1,start=w?6:1;if(b[(r+d)*8+c]==='.'){out.push((r+d)*8+c);if(r===start&&b[(r+2*d)*8+c]==='.')out.push((r+2*d)*8+c)}[-1,1].forEach(function(dc){var rr=r+d,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8){var j=rr*8+cc;if(b[j]!=='.'&&(b[j]===b[j].toUpperCase())!==w)out.push(j)}})}
 else if(t==='N'){[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].forEach(function(m){add(r+m[0],c+m[1])})}
 else if(t==='K'){for(var dr=-1;dr<2;dr++)for(var dc=-1;dc<2;dc++)if(dr||dc)add(r+dr,c+dc)}
 else{var dirs2=t==='B'?[[1,1],[1,-1],[-1,1],[-1,-1]]:t==='R'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
  dirs2.forEach(function(d){var rr=r+d[0],cc=c+d[1];while(add(rr,cc)){rr+=d[0];cc+=d[1]}})}
 return out}
function apply(from,to){var b=mp.board;
 if(mp.game==='checkers'){b[to]=b[from];b[from]=0;if(Math.abs(to-from)>9)b[(from+to)/2]=0;var r=Math.floor(to/8);if(b[to]===1&&r===0)b[to]=3;if(b[to]===2&&r===7)b[to]=4}
 else{b[to]=b[from];b[from]='.';if(b[to]==='P'&&to<8)b[to]='Q';if(b[to]==='p'&&to>55)b[to]='q'}}
function mine(i){var b=mp.board;if(mp.game==='checkers')return mp.white?b[i]%2===1:(b[i]&&b[i]%2===0);
 return b[i]!=='.'&&(mp.white?b[i]===b[i].toUpperCase():b[i]===b[i].toLowerCase())}
function render(){var d=gamePanel((mp.game==='chess'?'♟️ Chess':'🔴 Checkers')+' — '+(mp.myTurn?'your turn':'stranger turn'));
 var board=document.createElement('div');board.style.cssText='display:grid;grid-template-columns:repeat(8,36px);gap:2px;justify-content:center';
 var legal=mp.sel>=0?moves(mp.board,mp.sel,mp.game):[];
 mp.board.forEach(function(v,i){var btn=document.createElement('button');btn.type='button';var r=Math.floor(i/8),c=i%8;
  btn.style.cssText='height:36px;font-size:22px;border:none;border-radius:6px;background:'+((r+c)%2?'#7D88FF':'#EEF1FF')+(legal.indexOf(i)>=0?';outline:3px solid #F0C419':'');
  btn.textContent=mp.game==='chess'?(v==='.'?'':GL[v]):(v===1?'🔴':v===2?'⚫':v===3?'👑':v===4?'♛':'');
  btn.addEventListener('click',function(){click(i)});board.appendChild(btn)});
 d.appendChild(board);scrollMsgs()}
function click(i){if(!mp.myTurn)return;
 if(mp.sel>=0&&moves(mp.board,mp.sel,mp.game).indexOf(i)>=0){var from=mp.sel;apply(from,i);mp.sel=-1;mp.myTurn=false;
  send({type:'game',game:mp.game,action:'move',from:from,to:i});render();return}
 mp.sel=mine(i)?i:-1;render()}
function start(game,white){mp.game=game;mp.white=white;mp.sel=-1;mp.myTurn=white;
 if(game==='chess')mp.board='rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR'.split('');
 else{mp.board=Array(64).fill(0);for(var r=0;r<3;r++)for(var c=0;c<8;c++)if((r+c)%2)mp.board[r*8+c]=2;for(var r2=5;r2<8;r2++)for(var c2=0;c2<8;c2++)if((r2+c2)%2)mp.board[r2*8+c2]=1}
 render()}
window.__mpGame=function(msg){
 if(msg.action==='invite'){sysMsg('🎮 Stranger invited you to '+(msg.game==='chess'?'Chess':'Checkers')+'.');
  var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent='Accept game';
  b.addEventListener('click',function(){send({type:'game',game:msg.game,action:'accept'});b.remove();start(msg.game,false)});
  $('msgs').insertBefore(b,$('typing'));scrollMsgs();return true}
 if(msg.action==='accept'){sysMsg('🎮 Game accepted! You move first.');start(msg.game,true);return true}
 if(msg.action==='move'&&mp.game===msg.game){apply(msg.from,msg.to);mp.myTurn=true;render();return true}
 return false};
var gb=$('gamesBtn');
if(gb)gb.addEventListener('click',function(){setTimeout(function(){var panel=$('gamePanel');if(!panel||state!=='connected')return;
 [['chess','♟️ Chess'],['checkers','🔴 Checkers']].forEach(function(pair){var b=document.createElement('button');b.type='button';b.className='nav-btn';b.textContent=pair[1];
  b.addEventListener('click',function(){send({type:'game',game:pair[0],action:'invite'});sysMsg(pair[1]+' invite sent. Waiting for stranger…')});
  panel.appendChild(document.createTextNode(' '));panel.appendChild(b)});scrollMsgs()},50)});
var at=$('autoTranslateBtn');
function atLabel(){var on=false;try{on=localStorage.getItem('tts-auto-translate')==='1'}catch(_){}
 if(at){at.textContent='🌐 '+(window.ZXI18N?ZXI18N.tt('autoTranslate'):'Auto-translate')+': '+(window.ZXI18N?ZXI18N.tt(on?'on':'off'):(on?'On':'Off'));at.setAttribute('aria-pressed',on?'true':'false')}}
if(at)at.addEventListener('click',function(){var on=false;try{on=localStorage.getItem('tts-auto-translate')==='1';localStorage.setItem('tts-auto-translate',on?'0':'1')}catch(_){}
 atLabel();toast('Auto-translate '+(on?'off':'on (external MyMemory service)'))});
atLabel();
})();

;
/*zx-chat-l10n: chat UI localization (Waves 21+25+29, 59 languages + English) — translates core chat controls by saved language; homepage title/SEO untouched*/
(function(){var L='en';try{var q=new URLSearchParams(location.search).get('lang');if(q&&/^[a-z]{2,3}$/.test(q))L=q;}catch(e){}/* URL locale wins: no ?lang= means English homepage, saved tts-lang must not leak in */
var D={
hi:{start:'रैंडम चैट शुरू करें',next:'अगला',stop:'रोकें',block:'ब्लॉक',report:'रिपोर्ट',send:'भेजें',male:'पुरुष',female:'महिला',priv:'निजी',ph:'संदेश लिखें…'},
es:{start:'Iniciar chat aleatorio',next:'Siguiente',stop:'Detener',block:'Bloquear',report:'Reportar',send:'Enviar',male:'Hombre',female:'Mujer',priv:'Privado',ph:'Escribe un mensaje…'},
pt:{start:'Iniciar chat aleatório',next:'Próximo',stop:'Parar',block:'Bloquear',report:'Denunciar',send:'Enviar',male:'Homem',female:'Mulher',priv:'Privado',ph:'Digite uma mensagem…'},
bn:{start:'র‍্যান্ডম চ্যাট শুরু করুন',next:'পরবর্তী',stop:'থামুন',block:'ব্লক',report:'রিপোর্ট',send:'পাঠান',male:'পুরুষ',female:'মহিলা',priv:'ব্যক্তিগত',ph:'বার্তা লিখুন…'},
ur:{start:'رینڈم چیٹ شروع کریں',next:'اگلا',stop:'روکیں',block:'بلاک',report:'رپورٹ',send:'بھیجیں',male:'مرد',female:'عورت',priv:'نجی',ph:'پیغام لکھیں…'},
ar:{start:'ابدأ دردشة عشوائية',next:'التالي',stop:'إيقاف',block:'حظر',report:'إبلاغ',send:'إرسال',male:'ذكر',female:'أنثى',priv:'خاص',ph:'اكتب رسالة…'},
fr:{start:'Démarrer un chat aléatoire',next:'Suivant',stop:'Arrêter',block:'Bloquer',report:'Signaler',send:'Envoyer',male:'Homme',female:'Femme',priv:'Privé',ph:'Écrivez un message…'},
de:{start:'Zufalls-Chat starten',next:'Weiter',stop:'Stopp',block:'Blockieren',report:'Melden',send:'Senden',male:'Mann',female:'Frau',priv:'Privat',ph:'Nachricht schreiben…'},
ja:{start:'ランダムチャット開始',next:'次へ',stop:'停止',block:'ブロック',report:'報告',send:'送信',male:'男性',female:'女性',priv:'非公開',ph:'メッセージを入力…'},
ko:{start:'랜덤 채팅 시작',next:'다음',stop:'중지',block:'차단',report:'신고',send:'보내기',male:'남성',female:'여성',priv:'비공개',ph:'메시지를 입력하세요…'},
id:{start:'Mulai chat acak',next:'Berikutnya',stop:'Berhenti',block:'Blokir',report:'Laporkan',send:'Kirim',male:'Pria',female:'Wanita',priv:'Pribadi',ph:'Tulis pesan…'},
ta:{start:'சீரற்ற அரட்டை தொடங்கு',next:'அடுத்து',stop:'நிறுத்து',block:'தடு',report:'புகார்',send:'அனுப்பு',male:'ஆண்',female:'பெண்',priv:'தனிப்பட்ட',ph:'செய்தி எழுதுங்கள்…'},
te:{start:'ర్యాండమ్ చాట్ ప్రారంభించండి',next:'తదుపరి',stop:'ఆపు',block:'బ్లాక్',report:'రిపోర్ట్',send:'పంపు',male:'పురుషుడు',female:'స్త్రీ',priv:'ప్రైవేట్',ph:'సందేశం రాయండి…'},
gu:{start:'રેન્ડમ ચેટ શરૂ કરો',next:'આગળ',stop:'બંધ કરો',block:'બ્લોક',report:'રિપોર્ટ',send:'મોકલો',male:'પુરુષ',female:'મહિલા',priv:'ખાનગી',ph:'સંદેશ લખો…'},
pa:{start:'ਰੈਂਡਮ ਚੈਟ ਸ਼ੁਰੂ ਕਰੋ',next:'ਅਗਲਾ',stop:'ਰੋਕੋ',block:'ਬਲਾਕ',report:'ਰਿਪੋਰਟ',send:'ਭੇਜੋ',male:'ਮਰਦ',female:'ਔਰਤ',priv:'ਨਿੱਜੀ',ph:'ਸੁਨੇਹਾ ਲਿਖੋ…'},
mr:{start:'रँडम चॅट सुरू करा',next:'पुढे',stop:'थांबवा',block:'ब्लॉक',report:'रिपोर्ट',send:'पाठवा',male:'पुरुष',female:'महिला',priv:'खाजगी',ph:'संदेश लिहा…'},
kn:{start:'ಯಾದೃಚ್ಛಿಕ ಚಾಟ್ ಪ್ರಾರಂಭಿಸಿ',next:'ಮುಂದೆ',stop:'ನಿಲ್ಲಿಸಿ',block:'ಬ್ಲಾಕ್',report:'ವರದಿ',send:'ಕಳುಹಿಸಿ',male:'ಪುರುಷ',female:'ಮಹಿಳೆ',priv:'ಖಾಸಗಿ',ph:'ಸಂದೇಶ ಬರೆಯಿರಿ…'},
ml:{start:'റാൻഡം ചാറ്റ് തുടങ്ങുക',next:'അടുത്തത്',stop:'നിർത്തുക',block:'ബ്ലോക്ക്',report:'റിപ്പോർട്ട്',send:'അയയ്ക്കുക',male:'പുരുഷൻ',female:'സ്ത്രീ',priv:'സ്വകാര്യം',ph:'സന്ദേശം എഴുതുക…'},
th:{start:'เริ่มแชทสุ่ม',next:'ถัดไป',stop:'หยุด',block:'บล็อก',report:'รายงาน',send:'ส่ง',male:'ชาย',female:'หญิง',priv:'ส่วนตัว',ph:'พิมพ์ข้อความ…'},
vi:{start:'Bắt đầu chat ngẫu nhiên',next:'Tiếp theo',stop:'Dừng',block:'Chặn',report:'Báo cáo',send:'Gửi',male:'Nam',female:'Nữ',priv:'Riêng tư',ph:'Nhập tin nhắn…'},
zh:{start:'开始随机聊天',next:'下一个',stop:'停止',block:'拉黑',report:'举报',send:'发送',male:'男',female:'女',priv:'私密',ph:'输入消息…'},
ru:{start:'Начать случайный чат',next:'Далее',stop:'Стоп',block:'Заблокировать',report:'Пожаловаться',send:'Отправить',male:'Мужчина',female:'Женщина',priv:'Приватно',ph:'Напишите сообщение…'},
it:{start:'Avvia chat casuale',next:'Avanti',stop:'Ferma',block:'Blocca',report:'Segnala',send:'Invia',male:'Uomo',female:'Donna',priv:'Privato',ph:'Scrivi un messaggio…'},
tr:{start:'Rastgele sohbeti başlat',next:'Sonraki',stop:'Durdur',block:'Engelle',report:'Şikayet et',send:'Gönder',male:'Erkek',female:'Kadın',priv:'Özel',ph:'Mesaj yazın…'},
ms:{start:'Mula sembang rawak',next:'Seterusnya',stop:'Berhenti',block:'Sekat',report:'Lapor',send:'Hantar',male:'Lelaki',female:'Perempuan',priv:'Peribadi',ph:'Tulis mesej…'},
fil:{start:'Simulan ang random chat',next:'Susunod',stop:'Itigil',block:'I-block',report:'I-report',send:'Ipadala',male:'Lalaki',female:'Babae',priv:'Pribado',ph:'Mag-type ng mensahe…'},
nl:{start:'Start willekeurige chat',next:'Volgende',stop:'Stop',block:'Blokkeren',report:'Melden',send:'Verzenden',male:'Man',female:'Vrouw',priv:'Privé',ph:'Typ een bericht…'},
pl:{start:'Rozpocznij losowy czat',next:'Dalej',stop:'Stop',block:'Zablokuj',report:'Zgłoś',send:'Wyślij',male:'Mężczyzna',female:'Kobieta',priv:'Prywatnie',ph:'Napisz wiadomość…'},
uk:{start:'Почати випадковий чат',next:'Далі',stop:'Стоп',block:'Заблокувати',report:'Скарга',send:'Надіслати',male:'Чоловік',female:'Жінка',priv:'Приватно',ph:'Напишіть повідомлення…'},
or:{start:'ରାଣ୍ଡମ୍ ଚାଟ୍ ଆରମ୍ଭ କରନ୍ତୁ',next:'ପରବର୍ତ୍ତୀ',stop:'ବନ୍ଦ କରନ୍ତୁ',block:'ବ୍ଲକ୍',report:'ରିପୋର୍ଟ',send:'ପଠାନ୍ତୁ',male:'ପୁରୁଷ',female:'ମହିଳା',priv:'ବ୍ୟକ୍ତିଗତ',ph:'ସନ୍ଦେଶ ଲେଖନ୍ତୁ…'},
as:{start:'ৰেণ্ডম চেট আৰম্ভ কৰক',next:'পৰৱৰ্তী',stop:'বন্ধ কৰক',block:'ব্লক',report:'ৰিপৰ্ট',send:'পঠিয়াওক',male:'পুৰুষ',female:'মহিলা',priv:'ব্যক্তিগত',ph:'বাৰ্তা লিখক…'},
ne:{start:'र्‍यान्डम च्याट सुरु गर्नुहोस्',next:'अर्को',stop:'रोक्नुहोस्',block:'ब्लक',report:'रिपोर्ट',send:'पठाउनुहोस्',male:'पुरुष',female:'महिला',priv:'निजी',ph:'सन्देश लेख्नुहोस्…'},
si:{start:'අහඹු කතාබහ අරඹන්න',next:'ඊළඟ',stop:'නවත්වන්න',block:'අවහිර කරන්න',report:'වාර්තා කරන්න',send:'යවන්න',male:'පිරිමි',female:'කාන්තා',priv:'පෞද්ගලික',ph:'පණිවිඩයක් ලියන්න…'},
km:{start:'ចាប់ផ្តើមជជែកចៃដន្យ',next:'បន្ទាប់',stop:'ឈប់',block:'រារាំង',report:'រាយការណ៍',send:'ផ្ញើ',male:'ប្រុស',female:'ស្រី',priv:'ឯកជន',ph:'សរសេរសារ…'},
lo:{start:'ເລີ່ມແຊັດແບບສຸ່ມ',next:'ຕໍ່ໄປ',stop:'ຢຸດ',block:'ບລັອກ',report:'ລາຍງານ',send:'ສົ່ງ',male:'ຊາຍ',female:'ຍິງ',priv:'ສ່ວນຕົວ',ph:'ພິມຂໍ້ຄວາມ…'},
my:{start:'ကျပန်းစကားပြောစတင်ပါ',next:'နောက်တစ်ခု',stop:'ရပ်ပါ',block:'ပိတ်ပင်ပါ',report:'တိုင်ကြားပါ',send:'ပို့ပါ',male:'အမျိုးသား',female:'အမျိုးသမီး',priv:'သီးသန့်',ph:'စာရိုက်ပါ…'},
ha:{start:'Fara hira bazata',next:'Na gaba',stop:'Tsaya',block:'Toshe',report:'Kai rahoto',send:'Aika',male:'Namiji',female:'Mace',priv:'Na sirri',ph:'Rubuta saƙo…'},
yo:{start:'Bẹ̀rẹ̀ ìfọ̀rọ̀wérọ̀ àìròtẹ́lẹ̀',next:'Tókàn',stop:'Dúró',block:'Dínà',report:'Jábọ̀',send:'Fi ránṣẹ́',male:'Ọkùnrin',female:'Obìnrin',priv:'Àdáni',ph:'Kọ ìránṣẹ́…'},
am:{start:'የዘፈቀደ ውይይት ጀምር',next:'ቀጣይ',stop:'አቁም',block:'አግድ',report:'ሪፖርት አድርግ',send:'ላክ',male:'ወንድ',female:'ሴት',priv:'የግል',ph:'መልዕክት ጻፍ…'},
so:{start:'Bilow sheeko random ah',next:'Kan xiga',stop:'Jooji',block:'Xannib',report:'Warbixin',send:'Dir',male:'Nin',female:'Naag',priv:'Gaar ah',ph:'Qor farriin…'},
ps:{start:'تصادفي خبرې پیل کړئ',next:'بل',stop:'ودروئ',block:'بند کړئ',report:'راپور ورکړئ',send:'ولېږئ',male:'نارینه',female:'ښځینه',priv:'شخصي',ph:'پیغام ولیکئ…'},
ku:{start:'چاتی هەڕەمەکی دەستپێبکە',next:'دواتر',stop:'بوەستە',block:'بلۆک بکە',report:'ڕاپۆرت بدە',send:'بنێرە',male:'پیاو',female:'ژن',priv:'تایبەت',ph:'پەیام بنووسە…'},
az:{start:'Təsadüfi söhbətə başla',next:'Növbəti',stop:'Dayandır',block:'Blokla',report:'Şikayət et',send:'Göndər',male:'Kişi',female:'Qadın',priv:'Şəxsi',ph:'Mesaj yazın…'},
kk:{start:'Кездейсоқ чатты бастау',next:'Келесі',stop:'Тоқтату',block:'Бұғаттау',report:'Шағымдану',send:'Жіберу',male:'Ер',female:'Әйел',priv:'Жеке',ph:'Хабарлама жазыңыз…'},
uz:{start:'Tasodifiy chatni boshlash',next:'Keyingi',stop:'Toʻxtatish',block:'Bloklash',report:'Shikoyat qilish',send:'Yuborish',male:'Erkak',female:'Ayol',priv:'Shaxsiy',ph:'Xabar yozing…'},
ka:{start:'შემთხვევითი ჩატის დაწყება',next:'შემდეგი',stop:'გაჩერება',block:'დაბლოკვა',report:'ჩივილი',send:'გაგზავნა',male:'მამაკაცი',female:'ქალი',priv:'პირადი',ph:'დაწერეთ შეტყობინება…'},
hy:{start:'Սկսել պատահական զրույց',next:'Հաջորդ',stop:'Կանգնեցնել',block:'Արգելափակել',report:'Բողոքել',send:'Ուղարկել',male:'Տղամարդ',female:'Կին',priv:'Անձնական',ph:'Գրեք հաղորդագրություն…'},
el:{start:'Έναρξη τυχαίας συνομιλίας',next:'Επόμενος',stop:'Διακοπή',block:'Αποκλεισμός',report:'Αναφορά',send:'Αποστολή',male:'Άνδρας',female:'Γυναίκα',priv:'Ιδιωτικό',ph:'Γράψτε μήνυμα…'},
cs:{start:'Spustit náhodný chat',next:'Další',stop:'Zastavit',block:'Blokovat',report:'Nahlásit',send:'Odeslat',male:'Muž',female:'Žena',priv:'Soukromé',ph:'Napište zprávu…'},
da:{start:'Start tilfældig chat',next:'Næste',stop:'Stop',block:'Blokér',report:'Rapportér',send:'Send',male:'Mand',female:'Kvinde',priv:'Privat',ph:'Skriv en besked…'},
fi:{start:'Aloita satunnainen chat',next:'Seuraava',stop:'Pysäytä',block:'Estä',report:'Ilmoita',send:'Lähetä',male:'Mies',female:'Nainen',priv:'Yksityinen',ph:'Kirjoita viesti…'},
hu:{start:'Véletlen csevegés indítása',next:'Következő',stop:'Leállítás',block:'Letiltás',report:'Jelentés',send:'Küldés',male:'Férfi',female:'Nő',priv:'Privát',ph:'Írj üzenetet…'},
ro:{start:'Pornește chat aleatoriu',next:'Următorul',stop:'Oprește',block:'Blochează',report:'Raportează',send:'Trimite',male:'Bărbat',female:'Femeie',priv:'Privat',ph:'Scrie un mesaj…'},
sk:{start:'Spustiť náhodný chat',next:'Ďalší',stop:'Zastaviť',block:'Blokovať',report:'Nahlásiť',send:'Odoslať',male:'Muž',female:'Žena',priv:'Súkromné',ph:'Napíšte správu…'},
hr:{start:'Pokreni nasumični chat',next:'Sljedeći',stop:'Zaustavi',block:'Blokiraj',report:'Prijavi',send:'Pošalji',male:'Muškarac',female:'Žena',priv:'Privatno',ph:'Napiši poruku…'},
sr:{start:'Покрени насумични чет',next:'Следећи',stop:'Заустави',block:'Блокирај',report:'Пријави',send:'Пошаљи',male:'Мушкарац',female:'Жена',priv:'Приватно',ph:'Напиши поруку…'},
bg:{start:'Започни случаен чат',next:'Следващ',stop:'Спри',block:'Блокирай',report:'Докладвай',send:'Изпрати',male:'Мъж',female:'Жена',priv:'Лично',ph:'Напишете съобщение…'},
lt:{start:'Pradėti atsitiktinį pokalbį',next:'Kitas',stop:'Sustabdyti',block:'Blokuoti',report:'Pranešti',send:'Siųsti',male:'Vyras',female:'Moteris',priv:'Privatu',ph:'Rašykite žinutę…'},
sw:{start:'Anza gumzo la nasibu',next:'Inayofuata',stop:'Simamisha',block:'Zuia',report:'Ripoti',send:'Tuma',male:'Mwanaume',female:'Mwanamke',priv:'Faragha',ph:'Andika ujumbe…'}};
var d=D[L];document.documentElement.lang=L;document.documentElement.dir=(L==='ur'||L==='ar'||L==='ps')?'rtl':'ltr';if(!d)return;
function setText(el,t){if(!el)return;var spans=el.querySelectorAll('span');for(var i=0;i<spans.length;i++){if(spans[i].textContent.trim()&&!spans[i].classList.contains('zx-ico')){spans[i].textContent=t;return}}el.textContent=t}
document.querySelectorAll('button').forEach(function(b){var tx=b.textContent.trim();if(tx.indexOf('Start Random Chat')>=0)setText(b,d.start)});
setText(document.getElementById('nextBtn'),d.next);setText(document.getElementById('stopBtn'),d.stop);
setText(document.getElementById('blockBtn'),d.block);setText(document.getElementById('reportBtn'),d.report);
var sb=document.getElementById('sendBtn');if(sb)sb.textContent=d.send;
document.querySelectorAll('#genderRow .pill').forEach(function(p){p.textContent=p.dataset.gender==='Male'?d.male:p.dataset.gender==='Female'?d.female:d.priv});
var mi=document.getElementById('msgInput');if(mi){mi.placeholder=d.ph;
new MutationObserver(function(){if(mi.placeholder==='Type a message…')mi.placeholder=d.ph}).observe(mi,{attributes:true,attributeFilter:['placeholder']})}
})();

