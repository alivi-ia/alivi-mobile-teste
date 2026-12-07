'use strict';
const VERSION='3.11.23',KEY='alivi-mobile-notes-v1';
const $=id=>document.getElementById(id);
let uid="", notes=[];
let communicationRows=[], communicationRequest=null, communicationLast=0;
try{notes=JSON.parse(localStorage.getItem(KEY+':'+uid)||'[]');if(!Array.isArray(notes))notes=[]}catch{notes=[]}
function render(){const target=$('notes');target.replaceChildren();if(!notes.length){const e=document.createElement('div');e.className='empty';e.textContent='Nenhuma nota ainda.';target.append(e)}notes.forEach((n,i)=>{const d=document.createElement('div');d.className='item';const b=document.createElement('b');b.textContent=n.title;const t=document.createElement('p');t.textContent=n.content;const s=document.createElement('small');s.textContent=n.date;const del=document.createElement('button');del.className='secondary';del.textContent='Excluir';del.onclick=()=>{if(confirm('Excluir esta nota?')){notes.splice(i,1);persist()}};d.append(b,t,s,del);target.append(d)})}
function persist(){localStorage.setItem(KEY+':'+uid,JSON.stringify(notes));render()}
function go(page){if(page!=='home'&&voiceModeOn)setVoiceMode(false);document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.go===page));$('menu').hidden=true;$('dots').setAttribute('aria-expanded','false');if(page==='home')scrollLatest();if(page==='projects')renderProjects();if(page==='agenda')renderAgenda();if(page==='finance'||page==='business')renderLedger();if(page==='alerts'){renderAlerts();void loadCommunications(true);}if(page==='feedback')loadFeedbackMine();if(page==='daily'){aliviRenderDaily();void aliviRefreshDaily();}if(page==='reports')aliviOpenReports();}
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
$('alert-badge').onclick=()=>go('alerts');
$('dots').onclick=()=>{const m=$('menu');m.hidden=!m.hidden;$('dots').setAttribute('aria-expanded',String(!m.hidden))};document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap')){$('menu').hidden=true;$('dots').setAttribute('aria-expanded','false')}});
$('save').onclick=()=>{const title=$('title').value.trim(),content=$('content').value.trim();if(!title||!content){alert('Informe título e texto.');return}notes.unshift({title,content,date:new Date().toLocaleString('pt-BR')});try{persist()}catch(e){notes.shift();alert('Não foi possível salvar: '+e.message);return}$('title').value='';$('content').value=''};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({format:'alivi-mobile-notes-v1',notes},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='alivi_mobile_backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('import').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const obj=JSON.parse(await f.text());if(obj.format!=='alivi-mobile-notes-v1'||!Array.isArray(obj.notes)||obj.notes.length>10000||obj.notes.some(n=>typeof n.title!=='string'||typeof n.content!=='string'||typeof n.date!=='string'))throw Error('Formato inválido');if(confirm('Substituir as notas locais pelo backup?')){notes=obj.notes;persist()}}catch(err){alert('Não foi possível importar: '+err.message)}e.target.value=''};
const CHATKEY='alivi-mobile-chat-v1',APIKEY='alivi-mobile-api-url-v1',TOKENKEY='alivi-mobile-token-session';
const DEFAULT_API='https://alivi-backend.onrender.com';
let messages=[];try{messages=JSON.parse(localStorage.getItem(CHATKEY+':'+uid)||'[]');if(!Array.isArray(messages))messages=[]}catch{messages=[]}
// Local conversation organization; existing cloud rows and schema remain unchanged.
const PROJECTKEY='alivi-mobile-projects-v1';
let projects=[], associations=Object.create(null), activeProject='', pendingSuggestion='';
function projectStorage(){return PROJECTKEY+':'+uid}
function loadProjects(){projects=[];associations=Object.create(null);activeProject='';try{const v=JSON.parse(localStorage.getItem(projectStorage())||'{}');if(Array.isArray(v.projects))projects=v.projects.filter(p=>typeof p.id==='string'&&typeof p.name==='string');if(v.associations&&typeof v.associations==='object')Object.assign(associations,v.associations);if(projects.some(p=>p.id===v.active))activeProject=v.active}catch{}$('suggest-memory').checked=localStorage.getItem('alivi-suggest:'+uid)==='yes';renderProjects()}
function saveProjects(){if(!uid)return;try{localStorage.setItem(projectStorage(),JSON.stringify({projects,associations,active:activeProject}))}catch(e){$('chat-notice').textContent='Não foi possível salvar organização local: '+e.message}renderDesktopSidebar()}
function visibleMessages(){return messages.filter(m=>(associations[m.id]||'')===activeProject)}
function associate(m,project){if(project&&m.id){associations[m.id]=project;saveProjects()}}
function renderProjects(){const list=$('project-list');list.replaceChildren();const options=[{id:'',name:'Conversa geral'},...projects];for(const p of options){const b=document.createElement('button');b.className=p.id===activeProject?'primary':'secondary';b.textContent=p.name;b.disabled=busy;b.onclick=()=>{if(busy)return;activeProject=p.id;saveProjects();lastReply=[...visibleMessages()].reverse().find(m=>m.role==='assistant')?.text||'';clearSuggestion();chatRender(true);go('home')};const item=document.createElement('div');item.className='item';item.append(b);if(p.id){const rename=document.createElement('button');rename.className='secondary';rename.textContent='Renomear';rename.onclick=()=>{if(busy||!uid)return;const name=prompt('Novo nome da conversa',p.name)?.trim();if(!name||name.length>80)return;if(projects.some(x=>x.id!==p.id&&x.name.toLowerCase()===name.toLowerCase())){alert('Já existe uma conversa com este nome.');return}p.name=name;saveProjects();renderProjects()};item.append(rename)}list.append(item)}$('active-project').textContent='Sua assistente inteligente';renderDesktopSidebar()}
$('create-project').onclick=()=>{if(!uid||busy)return;const name=$('project-name').value.trim();if(!name)return;if(projects.some(p=>p.name.toLowerCase()===name.toLowerCase())){alert('Já existe uma conversa com este nome.');return}projects.push({id:crypto.randomUUID(),name});activeProject=projects.at(-1).id;saveProjects();$('project-name').value='';lastReply='';clearSuggestion();renderProjects();chatRender(true);go('home')};

// 3.8.0: navegação desktop em três colunas, sem alterar dados da nuvem.
const DESKTOP_LAYOUT_KEY='alivi-desktop-sidebar-collapsed-v1';
function desktopVisible(){return !!$('desktop-sidebar') && window.innerWidth>=1000}
function desktopConversationName(p){return p.name||'Conversa sem título'}
function openDesktopConversation(id){
 if(busy||!uid)return;
 activeProject=id;
 stopAudio();
 saveProjects();
 lastReply=[...visibleMessages()].reverse().find(m=>m.role==='assistant')?.text||'';
 clearSuggestion();chatRender(true);go('home');closeMobileDrawer();
 $('message').focus();
}
function renderDesktopSidebar(){
 if(!$('desktop-sidebar'))return;
 const filter=($('desktop-search').value||'').trim().toLocaleLowerCase('pt-BR');
 const lastTime=id=>{
  for(let i=messages.length-1;i>=0;i--)if((associations[messages[i].id]||'')===id)return Date.parse(messages[i].created_at||'')||0;
  return 0;
 };
 const projectsOnly=projects.filter(p=>p.kind!=='chat');
 const chatsOnly=projects.filter(p=>p.kind==='chat');
 const general={id:'',name:'Conversa geral',kind:'chat'};
 const recent=[general,...chatsOnly].sort((a,b)=>lastTime(b.id)-lastTime(a.id)||(b.created_at||'').localeCompare(a.created_at||''));
 const pinned=projects.filter(p=>p.pinned).sort((a,b)=>lastTime(b.id)-lastTime(a.id));
 function draw(targetId,items,isPinned=false){
  const el=$(targetId);el.replaceChildren();let shown=0;
  for(const p of items){
   if(filter&&!desktopConversationName(p).toLocaleLowerCase('pt-BR').includes(filter))continue;
   shown++;
   const wrap=document.createElement('div');wrap.className='desktop-sidebar-item'+(activeProject===p.id?' selected':'');
   const open=document.createElement('button');open.type='button';open.className='desktop-item-open';open.textContent=desktopConversationName(p);open.title=desktopConversationName(p);
   if(activeProject===p.id)open.setAttribute('aria-current','page');
   open.onclick=()=>openDesktopConversation(p.id);
   wrap.append(open);
   if(p.id){
    const star=document.createElement('button');star.type='button';star.className='desktop-item-pin';star.textContent=p.pinned?'★':'☆';
    star.title=p.pinned?'Desafixar conversa':'Fixar conversa';star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(!!p.pinned));
    star.onclick=()=>{p.pinned=!p.pinned;saveProjects();renderDesktopSidebar()};
    wrap.append(star);
    if(p.kind==='chat'){
      const rename=document.createElement('button');rename.type='button';rename.className='desktop-item-rename';rename.textContent='✎';rename.title='Renomear conversa';rename.setAttribute('aria-label','Renomear '+p.name);
      rename.onclick=()=>renameChat(p.id);
      const del=document.createElement('button');del.type='button';del.className='desktop-item-delete';del.textContent='✕';del.title='Excluir conversa';del.setAttribute('aria-label','Excluir '+p.name);
      del.onclick=()=>deleteNamedChat(p.id);
      wrap.append(rename,del);
    }
   }
   el.append(wrap);
  }
  if(!shown){const empty=document.createElement('div');empty.className='desktop-side-placeholder';empty.textContent=filter?'Nenhuma correspondência.':(isPinned?'Fixe conversas usando a estrela.':'Nenhum item ainda.');el.append(empty)}
 }
 draw('desktop-pinned',pinned,true);draw('desktop-projects',projectsOnly);draw('desktop-recents',recent);
}
function startDesktopChat(){
 if(!uid||busy)return;
 let n=1;while(projects.some(p=>p.name===`Nova conversa ${n}`))n++;
 const now=new Date().toISOString();
 const chat={id:crypto.randomUUID(),name:`Nova conversa ${n}`,kind:'chat',autoTitle:true,created_at:now,pinned:false};
 projects.push(chat);activeProject=chat.id;lastReply='';clearSuggestion();
 saveProjects();renderProjects();chatRender(true);go('home');closeMobileDrawer();$('message').value='';$('message').focus();
}
function maybeTitleNewChat(project,q){
 const p=projects.find(p=>p.id===project&&p.kind==='chat'&&p.autoTitle);
 if(!p)return;
 let title=q.trim().replace(/\s+/g,' ');
 if(title.length>48)title=title.slice(0,48).replace(/\s+\S*$/,'')+'…';
 if(title){p.name=title;p.autoTitle=false;saveProjects();renderProjects()}
}
// Conversas criadas neste aparelho: nomes e agrupamentos continuam locais.
function renameChat(id){
 const p=projects.find(x=>x.id===id&&x.kind==='chat');if(!p||!uid||busy||syncing)return;
 const name=prompt('Novo nome da conversa',p.name)?.trim();if(!name)return;
 if(name.length>80){alert('Use no máximo 80 caracteres.');return}
 if(projects.some(x=>x.id!==id&&x.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR'))){alert('Já existe outra conversa com este nome.');return}
 p.name=name;p.autoTitle=false;saveProjects();renderProjects();
}
async function deleteNamedChat(id){
 const p=projects.find(x=>x.id===id&&x.kind==='chat');if(!p||!uid||busy||syncing)return;
 // Use the saved association map rather than the last 100 loaded rows.
 const ids=Object.keys(associations).filter(messageId=>associations[messageId]===id&&/^[0-9a-f-]{36}$/i.test(messageId));
 const title=p.name;const warning=ids.length?
  `Excluir "${title}" e as ${ids.length} mensagens vinculadas neste aparelho, inclusive do histórico sincronizado?\n\nEssa ação não pode ser desfeita. Memórias permanentes, agenda e notas não serão apagadas.`:
  `Excluir a conversa vazia "${title}" deste aparelho?`;
 if(!confirm(warning))return;
 const userId=uid;const g=generation;busy=true;stopAudio();
 try{
  // DELETE restricts both user_id and exact message UUIDs: never wipe other chats.
  for(let i=0;i<ids.length;i+=40){
   const batch=ids.slice(i,i+40);const query='user_id=eq.'+encodeURIComponent(userId)+'&id=in.('+batch.join(',')+')';
   await db('chat_messages','DELETE',query);
   const remain=await db('chat_messages','GET',query+'&select=id');
   if(remain.length)throw Error('Algumas mensagens não foram excluídas do banco.');
   if(g!==generation||uid!==userId)throw Error('A sessão mudou durante a exclusão.');
  }
  const removed=new Set(ids);
  messages=messages.filter(m=>!removed.has(m.id));
  for(const messageId of ids)delete associations[messageId];
  projects=projects.filter(x=>x.id!==id);
  if(activeProject===id){activeProject='';lastReply=[...visibleMessages()].reverse().find(m=>m.role==='assistant')?.text||'';}
  saveProjects();renderProjects();chatSave(true);closeMobileDrawer();
  $('chat-notice').textContent='Conversa excluída. As memórias salvas foram preservadas.';
 }catch(e){alert('Exclusão não concluída: '+e.message+'\nNenhuma outra conversa foi selecionada para exclusão.');}
 finally{busy=false;if(g===generation)syncChat()}
}
function exportActiveChat(){
 if(!uid)return;
 const current=projects.find(x=>x.id===activeProject)?.name||'Conversa geral';
 const rows=visibleMessages();if(!rows.length){alert('Esta conversa ainda não tem mensagens para exportar.');return}
 const content=['ALIVI — '+current,'Exportação de mensagens carregadas em '+new Date().toLocaleString('pt-BR'),'---',...rows.map(m=>'['+(m.created_at?new Date(m.created_at).toLocaleString('pt-BR'):'sem data')+'] '+(m.role==='assistant'?'ALIVI':'VOCÊ')+'\n'+m.text+'\n')].join('\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
 const link=document.createElement('a');link.href=url;link.download='alivi_conversa_'+new Date().toISOString().slice(0,10)+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
$('export-active-chat').addEventListener('click',exportActiveChat);
if($('desktop-sidebar')){
 $('desktop-new-chat').addEventListener('click',startDesktopChat);
 $('desktop-search').addEventListener('input',renderDesktopSidebar);
 $('desktop-project-add').addEventListener('click',()=>{go('projects');$('project-name').focus()});
 const toggleDesktopSidebar=()=>{const collapsed=$('main-app').classList.toggle('desktop-sidebar-collapsed');
  try{localStorage.setItem(DESKTOP_LAYOUT_KEY,collapsed?'yes':'no')}catch{}
  $('desktop-sidebar-toggle').setAttribute('aria-expanded',String(!collapsed));};
 $('desktop-sidebar-toggle').addEventListener('click',toggleDesktopSidebar);
 $('desktop-close-sidebar').addEventListener('click',toggleDesktopSidebar);
 $('desktop-sidebar-toggle').setAttribute('aria-expanded',String(localStorage.getItem(DESKTOP_LAYOUT_KEY)!=='yes'));
 if(localStorage.getItem(DESKTOP_LAYOUT_KEY)==='yes')$('main-app').classList.add('desktop-sidebar-collapsed');
 $('desktop-rail-more').addEventListener('click',()=>{$('dots').click()});
}


// 3.9.1: Personalização local de tema, sem modificar contas, histórico ou notificações.
const ALIVI_THEME_KEY='alivi-appearance-theme-v1';
let themeChoice='dark';
try{const saved=localStorage.getItem(ALIVI_THEME_KEY);if(['dark','light','auto'].includes(saved))themeChoice=saved}catch{}
const scheme=window.matchMedia?.('(prefers-color-scheme: dark)');
function applyAliviTheme(){
 const effective=themeChoice==='auto'?(scheme?.matches?'dark':'light'):themeChoice;
 document.documentElement.dataset.aliviTheme=effective;
 const color=effective==='light'?'#c3dbea':'#1b3955';
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',color);
 document.querySelectorAll('[data-alivi-theme-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.aliviThemeChoice===themeChoice)));
 const status=$('theme-status');if(status)status.textContent='Tema '+(themeChoice==='dark'?'Azul Orbital':themeChoice==='light'?'Azul Cristal':'Automático')+' selecionado neste dispositivo.';
}
document.querySelectorAll('[data-alivi-theme-choice]').forEach(btn=>btn.addEventListener('click',()=>{
 themeChoice=btn.dataset.aliviThemeChoice;
 try{localStorage.setItem(ALIVI_THEME_KEY,themeChoice)}catch{}
 applyAliviTheme();
}));
if(scheme){if(scheme.addEventListener)scheme.addEventListener('change',()=>{if(themeChoice==='auto')applyAliviTheme()});else if(scheme.addListener)scheme.addListener(()=>{if(themeChoice==='auto')applyAliviTheme()})}
applyAliviTheme();

// 3.9.1: Mobile reutiliza a MESMA lista de conversas e o mesmo criador do desktop.
function mobileDrawerOpen(){return $('main-app').classList.contains('mobile-drawer-open')}
function closeMobileDrawer(){
 const host=$('main-app');if(!host||!host.classList.contains('mobile-drawer-open'))return;
 host.classList.remove('mobile-drawer-open');
 $('mobile-chat-menu').setAttribute('aria-expanded','false');
 if(window.innerWidth<1000)$('desktop-sidebar').setAttribute('aria-hidden','true');
}
function toggleMobileDrawer(){
 if(window.innerWidth>=1000)return;
 const opened=!mobileDrawerOpen();
 $('main-app').classList.toggle('mobile-drawer-open',opened);
 $('mobile-chat-menu').setAttribute('aria-expanded',String(opened));
 $('desktop-sidebar').setAttribute('aria-hidden',String(!opened));
 if(opened){renderDesktopSidebar();$('desktop-search').focus()}
}
if($('mobile-chat-menu')){
 $('mobile-chat-menu').addEventListener('click',toggleMobileDrawer);
 $('mobile-drawer-overlay').addEventListener('click',closeMobileDrawer);
 $('mobile-drawer-close').addEventListener('click',closeMobileDrawer);
 $('mobile-new-chat').addEventListener('click',()=>{startDesktopChat();closeMobileDrawer()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMobileDrawer()});
 document.querySelectorAll('#main-app>.nav [data-go]').forEach(b=>b.addEventListener('click',closeMobileDrawer));
 window.addEventListener('resize',()=>{if(window.innerWidth>=1000){closeMobileDrawer();$('desktop-sidebar').removeAttribute('aria-hidden')}else if(!mobileDrawerOpen())$('desktop-sidebar').setAttribute('aria-hidden','true')});
 if(window.innerWidth<1000)$('desktop-sidebar').setAttribute('aria-hidden','true');
}

function scrollLatest(){const t=$('chat-log');t.scrollTop=t.scrollHeight;requestAnimationFrame(()=>{if($('page-home').classList.contains('active'))t.scrollTop=t.scrollHeight})}
$('chat-bottom').onclick=scrollLatest;
$('suggest-memory').onchange=()=>{if(uid)localStorage.setItem('alivi-suggest:'+uid,$('suggest-memory').checked?'yes':'no');if(!$('suggest-memory').checked)clearSuggestion()};
function clearSuggestion(){pendingSuggestion='';$('memory-suggestion').hidden=true}
function preferenceCandidate(q){const s=q.trim();if(s.length>250||s.includes('?')||/\b(?:senha|c[oó]digo|token|segredo|cpf|cart[aã]o|endere[cç]o|doen[cç]a|diagn[oó]stico|medicamento)\b/iu.test(s))return '';return /^(?:eu\s+)?(?:prefiro|gosto de|costumo|tenho o h[aá]bito de)\s+.{3,}$/iu.test(s)?s:''}
function suggestPreference(q,rows){if(!$('suggest-memory').checked)return;const candidate=preferenceCandidate(q);if(!candidate||rows.some(r=>canonical(r.memory_value)===canonical(candidate)))return;pendingSuggestion=candidate;$('suggestion-text').textContent='Deseja guardar esta preferência na memória? '+candidate;$('memory-suggestion').hidden=false}
$('dismiss-memory').onclick=clearSuggestion;
$('accept-memory').onclick=async()=>{if(!uid||!pendingSuggestion||busy)return;const g=generation,v=pendingSuggestion;busy=true;$('accept-memory').disabled=true;try{const status=await storeMemory(v,g);if(g===generation){$('memory-status').textContent=status;clearSuggestion()}}catch(e){if(g===generation)$('memory-status').textContent='Memória não salva: '+e.message}finally{busy=false;$('accept-memory').disabled=false}};
// ALIVI 3.10.2 — pausas inteligentes: encerramento automático do reconhecedor NÃO envia a mensagem.
// Se o navegador encerrar a captura após silêncio, preservamos os trechos e tentamos reabrir a escuta.
// O envio exige 6,5 segundos sem novas palavras, comando de voz explícito ou botão Enviar fala.
const VOICE_PAUSE_MS=6500;
// Desliga automaticamente o Modo Voz depois de 15 segundos aguardando nova fala.
const VOICE_IDLE_MS=15000;
let voiceModeOn=false,voiceRecognitionFailed=false,voiceFinalTranscript=false;
let voiceSession=0,voiceListening=false,voiceStarting=false,voiceRequested=false;
let voiceResumeTimer=null,voiceResumeTries=0,voiceSilenceRetries=0,voiceRecognitionText='';
let voiceDraftTimer=null,voiceSavedTranscript='',voiceCurrentTranscript='',voiceLastInputTime=0;
let voiceIdleTimer=null;
let voiceLastError='';
const voiceStopPhrases=new Set([
 'encerrar','encerra','encerrar conversa','encerra conversa','encerrar a conversa',
 'finalizar conversa','finaliza conversa','terminar conversa','termina conversa',
 'desligar modo voz','desliga modo voz','desligar o modo voz',
 'encerrar modo voz','encerra modo voz','parar de ouvir','pare de ouvir',
 'pode encerrar','pode encerrar a conversa','tchau','ate mais','fim da conversa',
 'parar conversa','parar a conversa','parar modo voz'
]);
function voiceNormalize(text){return String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.,!?;:]/g,' ').replace(/\s+/g,' ').trim()}
function isVoiceStop(text){const s=voiceNormalize(text).replace(/^(?:ei |oi |ola )?alivi(?: |$)/,'').replace(/ por favor$/,'').replace(/ agora$/,'').trim();return voiceStopPhrases.has(s)}
function voiceStatus(text){$('voice-status').textContent=text;const info=$('voice-mode-explain');if(info)info.textContent=text||'Pronta para ouvir.'}
function voiceShowResume(visible){$('voice-talk').hidden=!visible}
function voiceShowStop(visible){$('voice-stop').hidden=!visible}
function voiceShowSend(visible){$('voice-send').hidden=!visible}
function clearVoiceTimer(){if(voiceResumeTimer!==null){clearTimeout(voiceResumeTimer);voiceResumeTimer=null}}
function clearVoiceDraftTimer(){if(voiceDraftTimer!==null){clearTimeout(voiceDraftTimer);voiceDraftTimer=null}}
function clearVoiceIdleTimer(){if(voiceIdleTimer!==null){clearTimeout(voiceIdleTimer);voiceIdleTimer=null}}
function voiceStartIdleCountdown(){
 clearVoiceIdleTimer();
 if(!voiceModeOn||!uid||document.hidden||voiceDraftText()||busy||voiceLoading||(audio&&!audio.paused))return;
 const sessionId=voiceSession;
 voiceIdleTimer=setTimeout(()=>{
  voiceIdleTimer=null;
  if(!voiceModeOn||sessionId!==voiceSession||voiceDraftText()||busy||voiceLoading||(audio&&!audio.paused))return;
  setVoiceMode(false);
  $('chat-notice').textContent='Modo Voz desligado automaticamente após 15 segundos sem fala. Toque em Voz para conversar novamente.';
 },VOICE_IDLE_MS);
}

function voiceDraftText(){return [voiceSavedTranscript,voiceCurrentTranscript].filter(Boolean).join(' ').replace(/\s+/g,' ').trim()}
function voiceUpdateDraft(){const text=voiceDraftText();$('message').value=text;voiceShowSend(!!text)}
function voiceClearDraft(){clearVoiceDraftTimer();voiceSavedTranscript='';voiceCurrentTranscript='';voiceLastInputTime=0;voiceShowSend(false)}
function voiceAbortRecognition(){voiceRequested=false;voiceRecognitionText='';voiceFinalTranscript=false;if(rec){try{rec.abort()}catch{}}}
function voicePause(message){clearVoiceTimer();voiceShowResume(true);voiceStatus(message||'Toque em Retomar para continuar.');if(!voiceIdleTimer)voiceStartIdleCountdown();}
function voiceSubmitDraft(force=false){
 if(!voiceModeOn||!uid)return;
 const text=voiceDraftText();if(!text)return;
 if(!force&&Date.now()-voiceLastInputTime<VOICE_PAUSE_MS-50){voiceScheduleDraftSend();return}
 clearVoiceDraftTimer();clearVoiceTimer();clearVoiceIdleTimer();
 voiceRequested=false;try{if(rec)rec.abort()}catch{}
 const clean=text.replace(/\s*(?:alivi[\s,]+)?(?:pode responder|responda agora|pode enviar)(?:[.!?])?\s*$/iu,'').trim();
 voiceClearDraft();$('message').value=clean;
 if(isVoiceStop(text)){setVoiceMode(false);$('message').value='';$('chat-notice').textContent='Conversa por voz encerrada.';return}
 if(!clean){voiceStatus('🎙 Pode continuar falando.');scheduleVoiceResume(350);return}
 if(busy){voicePause('Ainda estou processando uma mensagem. Seu texto foi mantido para envio.');return}
 voiceSilenceRetries=0;voiceStatus('Mensagem completa. ALIVI pensando...');void sendChat();
}
function voiceScheduleDraftSend(){
 clearVoiceDraftTimer();if(!voiceModeOn||!voiceDraftText())return;
 const current=voiceSession;
 voiceDraftTimer=setTimeout(()=>{
  voiceDraftTimer=null;if(!voiceModeOn||voiceSession!==current||document.hidden)return;
  voiceSubmitDraft(false);
 },VOICE_PAUSE_MS);
}
function setVoiceMode(enabled){
 const next=!!enabled;voiceSession++;clearVoiceTimer();clearVoiceIdleTimer();voiceClearDraft();voiceResumeTries=0;voiceSilenceRetries=0;
 voiceModeOn=next;voiceShowStop(false);$('speak').checked=next;$('voice-mode-panel').hidden=!next;
 $('main-app').classList.toggle('voice-mode-on',next);
 $('voice-mode-toggle').setAttribute('aria-pressed',String(next));
 $('voice-mode-toggle').textContent=next?'✕ Encerrar voz':'✧ Voz';
 $('voice-mode-toggle').title=next?'Encerrar conversa por voz':'Ativar conversa por voz';
 if(!next){voiceRecognitionFailed=true;voiceAbortRecognition();stopAudio();$('voice-status').textContent='';$('voice-mode-explain').textContent='Pronta para ouvir.';voiceShowResume(false)}
 else{voiceRecognitionFailed=false;voiceShowResume(false);voiceStatus('Ativando microfone...');if(!rec){voicePause('Reconhecimento de voz não disponível neste navegador.');return}startSpeechInput(true);voiceStartIdleCountdown()}
}
$('voice-mode-toggle').addEventListener('click',()=>setVoiceMode(!voiceModeOn));
$('voice-exit').addEventListener('click',()=>setVoiceMode(false));
$('voice-talk').addEventListener('click',()=>{voiceSilenceRetries=0;startSpeechInput(true)});
$('voice-send').addEventListener('click',()=>voiceSubmitDraft(true));
$('voice-replay').addEventListener('click',()=>{if(!lastReply){voiceStatus('Ainda não há resposta para repetir.');return}clearVoiceTimer();voiceAbortRecognition();voiceClearDraft();void say(lastReply,true)});
$('voice-stop').addEventListener('click',()=>{voiceShowStop(false);stopAudio();if(voiceModeOn){voiceStatus('Resposta interrompida. Retomando microfone...');scheduleVoiceResume(500);voiceStartIdleCountdown()}else voiceStatus('Áudio interrompido.')});
// Limitamos tentativas automáticas sem nenhuma fala; pausas com texto são tratadas pelo temporizador.
function scheduleVoiceResume(delay=550){
 if(!voiceModeOn||!uid||!rec||document.hidden)return;
 clearVoiceTimer();const mySession=voiceSession;voiceShowResume(false);
 voiceResumeTimer=setTimeout(()=>{
  voiceResumeTimer=null;
  if(!voiceModeOn||voiceSession!==mySession||document.hidden||!uid)return;
  if(busy||syncing||voiceLoading||(audio&&!audio.paused)||voiceListening||voiceStarting){
   if(++voiceResumeTries<25){scheduleVoiceResume(600)}else voicePause('Toque em Retomar para continuar a conversa.');return;
  }
  voiceResumeTries=0;startSpeechInput(true);
 },delay);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&voiceModeOn)setVoiceMode(false)});
function chatRender(force=true){const target=$('chat-log');const oldTop=target.scrollTop,nearBottom=target.scrollHeight-target.clientHeight-oldTop<70;const visible=visibleMessages();target.replaceChildren();visible.slice(-100).forEach(m=>{const d=document.createElement('div');d.className='bubble '+(m.role==='user'?'user':'alivi');const name=document.createElement('small');name.textContent=m.role==='user'?'VOCÊ':'ALIVI';d.append(name);if(m.role==='assistant'&&AliviReports.render(m.text,d)){d.classList.add('report-bubble');const btn=document.createElement('button');btn.className='secondary';btn.textContent='Baixar PDF';btn.onclick=()=>{try{AliviReports.download(m.text);}catch(e){alert('Não foi possível gerar o PDF: '+e.message);}};d.append(btn);}else d.append(document.createTextNode(m.text));target.append(d)});aliviActionRenderControls(target,visible);document.querySelector('.welcome').hidden=visible.length>0;if(force||nearBottom)scrollLatest();else target.scrollTop=oldTop}
function chatSave(force=true){try{localStorage.setItem(CHATKEY+':'+uid,JSON.stringify(messages.slice(-100)))}catch(e){$('chat-notice').textContent='Não foi possível salvar histórico: '+e.message}chatRender(force);renderDesktopSidebar()}
let audio=null,objectUrl=null,playbackEpoch=0;
function stopAudio(){playbackEpoch++;if(audio){audio.pause();audio.src='';audio=null}if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null}if('speechSynthesis'in window)speechSynthesis.cancel()}
function getBase(){return DEFAULT_API}
const SB='https://xadzckilujbydycebizj.supabase.co', PUB='sb_publishable_Gm2JW3ns-WmQmFvg3JNXjA_n0VjCDpD', SESSION='alivi-auth-teste-v1';
let session=null, refreshing=null, generation=0;

// 3.10.9 — Perfil opcional, ligado ao próprio usuário autenticado.
// user_metadata é apresentação, NUNCA autorização ou nível de acesso.
let aliviProfile={userId:'',email:'',name:'',pronunciation:'',avatar:''};
let aliviProfileDraftAvatar='';
function aliviProfileText(value,max){return typeof value==='string'?value.trim().slice(0,max):''}
function aliviAvatarAllowed(value){return typeof value==='string'&&value.length<31000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)?value:''}
function aliviProfileLabel(){return aliviProfile.name||((aliviProfile.email||'').split('@')[0])||'Minha conta'}
function aliviSetAvatar(imgId,initialId,source){
 const pic=$(imgId),initial=$(initialId);
 const okay=aliviAvatarAllowed(source);
 pic.hidden=!okay;initial.hidden=!!okay;
 if(okay){pic.src=okay;pic.onerror=()=>{pic.hidden=true;initial.hidden=false}}else pic.removeAttribute('src');
 initial.textContent=aliviProfileLabel().slice(0,1).toLocaleUpperCase('pt-BR')||'?';
}
function aliviRenderAccountProfile(){
 $('alivi-profile-display-name').textContent=aliviProfileLabel();
 $('alivi-profile-display-email').textContent=aliviProfile.email||'Conta não identificada';
 $('alivi-profile-button').title='Conta conectada: '+(aliviProfile.email||'');
 aliviSetAvatar('alivi-profile-avatar','alivi-profile-initial',aliviProfile.avatar);
}
function aliviLoadAccountProfile(u){
 const m=u&&u.user_metadata&&typeof u.user_metadata==='object'?u.user_metadata:{};
 aliviProfile={userId:u?.id||'',email:u?.email||'',name:aliviProfileText(m.alivi_display_name,45),pronunciation:aliviProfileText(m.alivi_name_pronunciation,60),avatar:aliviAvatarAllowed(m.alivi_avatar_small)};
 aliviRenderAccountProfile();
}
function aliviPreviewProfile(){
 $('alivi-profile-preview-name').textContent=aliviProfileText($('alivi-profile-name-input').value,45)||aliviProfile.email.split('@')[0]||'Minha conta';
 aliviSetAvatar('alivi-profile-photo-preview','alivi-profile-preview-initial',aliviProfileDraftAvatar);
 $('alivi-profile-preview-initial').textContent=($('alivi-profile-preview-name').textContent||'?').charAt(0).toLocaleUpperCase('pt-BR');
}
function aliviOpenProfile(){
 if(!uid||uid!==aliviProfile.userId)return;
 $('alivi-profile-name-input').value=aliviProfile.name;
 $('alivi-profile-pronunciation-input').value=aliviProfile.pronunciation;
 $('alivi-profile-account-email').textContent=aliviProfile.email;
 $('alivi-profile-file').value='';
 aliviProfileDraftAvatar=aliviProfile.avatar;
 $('alivi-profile-status').textContent='';$('alivi-profile-status').classList.remove('error');
 aliviPreviewProfile();
 closeMobileDrawer();
 $('alivi-profile-dialog').showModal();
}
function aliviProfileFileData(file){
 return new Promise((resolve,reject)=>{
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))return reject(Error('Escolha uma foto JPG, PNG ou WebP.'));
  if(file.size>8*1024*1024)return reject(Error('A foto deve ter até 8 MB.'));
  const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>{
   URL.revokeObjectURL(url);
   try{
    const side=Math.min(img.naturalWidth,img.naturalHeight);
    if(!side)throw Error('Foto inválida.');
    const canvas=document.createElement('canvas');canvas.width=120;canvas.height=120;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Seu navegador não conseguiu preparar a foto.');
    ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,120,120);
    let data=canvas.toDataURL('image/jpeg',.73);
    if(data.length>30000)data=canvas.toDataURL('image/jpeg',.48);
    if(data.length>30000)throw Error('Escolha outra foto: a imagem ficou grande demais.');
    resolve(data);
   }catch(e){reject(e)}
  };
  img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Não foi possível abrir a foto.'))};
  img.src=url;
 });
}
$('alivi-profile-button').addEventListener('click',aliviOpenProfile);
$('alivi-profile-close').addEventListener('click',()=>$('alivi-profile-dialog').close());
$('alivi-profile-name-input').addEventListener('input',aliviPreviewProfile);
$('alivi-profile-remove-photo').addEventListener('click',()=>{aliviProfileDraftAvatar='';$('alivi-profile-file').value='';aliviPreviewProfile()});
$('alivi-profile-file').addEventListener('change',async()=>{
 const input=$('alivi-profile-file'),file=input.files&&input.files[0];if(!file)return;
 const status=$('alivi-profile-status');status.classList.remove('error');status.textContent='Preparando foto...';
 try{aliviProfileDraftAvatar=await aliviProfileFileData(file);aliviPreviewProfile();status.textContent='Foto pronta. Clique em Salvar perfil.'}
 catch(e){input.value='';status.textContent=e.message;status.classList.add('error')}
});
$('alivi-profile-form').addEventListener('submit',async e=>{
 e.preventDefault();const btn=$('alivi-profile-save');if(!uid||uid!==aliviProfile.userId)return;
 const expectedUid=uid,g=generation;
 const name=aliviProfileText($('alivi-profile-name-input').value,45),avatar=aliviAvatarAllowed(aliviProfileDraftAvatar);
 const pronunciation=name?aliviProfileText($('alivi-profile-pronunciation-input').value,60):'';
 const status=$('alivi-profile-status');btn.disabled=true;status.classList.remove('error');status.textContent='Salvando seu perfil...';
 try{
  const token=await getToken();if(!token)throw Error('Entre novamente na sua conta.');
  const response=await fetch(SB+'/auth/v1/user',{method:'PUT',headers:{apikey:PUB,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data:{alivi_display_name:name,alivi_name_pronunciation:pronunciation,alivi_avatar_small:avatar}})});
  const answer=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(answer.msg||answer.message||answer.error_description||'Não foi possível salvar seu perfil.');
  const updatedUser=answer.user&&answer.user.id?answer.user:answer;
  if(expectedUid!==uid||g!==generation||updatedUser.id!==expectedUid)throw Error('A conta mudou durante a atualização. Entre novamente.');
  aliviLoadAccountProfile(updatedUser);
  if(aliviProfile.name!==name||aliviProfile.pronunciation!==pronunciation)throw Error('Nome ou pronúncia não confirmados pelo servidor.');
  stopAudio();
  aliviProfileDraftAvatar=aliviProfile.avatar;
  status.textContent='Perfil salvo e associado à sua conta!';
  aliviPreviewProfile();
 }catch(error){status.textContent='Não foi possível salvar: '+error.message;status.classList.add('error')}
 finally{btn.disabled=false}
});

// 3.10.11 — Diagnóstico de isolamento: leituras REAIS via token da conta,
// sem privilégios administrativos, sem escrever e sem exibir dados de terceiros.
const aliviPrivacyTables=[
  {table:'chat_messages',label:'Conversas'},
  {table:'user_memory',label:'Memórias'},
  {table:'alivi_management',label:'Agenda, finanças e gestão'},
  {table:'alivi_fcm_tokens',label:'Notificações do aparelho'}
];
let aliviPrivacyCheckRunning=false;
function aliviPrivacyReset(){
  $('privacy-check-status').textContent='Ainda não verificado nesta sessão.';
  $('privacy-check-list').replaceChildren();
}
function aliviPrivacyAdd(label,description,warning=false){
  const item=document.createElement('div');item.className='item';
  const title=document.createElement('b');title.textContent=label;
  const info=document.createElement('p');info.textContent=description;
  if(warning)info.style.color='#ffcb87';
  item.append(title,info);$('privacy-check-list').append(item);
}
async function aliviPrivacyCheck(){
  if(aliviPrivacyCheckRunning||!uid)return;
  const user=uid,g=generation,button=$('privacy-check-run');
  aliviPrivacyCheckRunning=true;button.disabled=true;
  $('privacy-check-list').replaceChildren();
  $('privacy-check-status').textContent='Verificando a sessão e as leituras do Supabase...';
  let findings=0,errors=0,checked=0;
  try{
    const token=await getToken();
    if(!token)throw Error('A sessão não está disponível. Entre novamente.');
    const identity=await authRequest('user',null,token);
    if(g!==generation||uid!==user)return;
    if(identity.id!==user)throw Error('A identidade da sessão mudou. Entre novamente.');
    aliviPrivacyAdd('Conta conectada','Identidade confirmada no servidor.');
    for(const test of aliviPrivacyTables){
      if(g!==generation||uid!==user)return;
      try{
        const url=SB+'/rest/v1/'+test.table+'?select=user_id&user_id=neq.'+encodeURIComponent(user)+'&limit=1';
        const response=await fetch(url,{method:'GET',headers:{apikey:PUB,Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store'});
        if(!response.ok)throw Error('Consulta HTTP '+response.status);
        const rows=await response.json();
        if(!Array.isArray(rows))throw Error('Resposta inesperada do servidor.');
        if(g!==generation||uid!==user)return;
        checked++;
        if(rows.length){
          findings++;
          aliviPrivacyAdd(test.label,'ALERTA: o servidor retornou um registro de outra conta. Não libere novos usuários antes de corrigir a regra.',true);
        }else{
          aliviPrivacyAdd(test.label,'Nenhum registro de outra conta foi retornado nesta consulta.');
        }
      }catch(e){
        if(g!==generation||uid!==user)return;
        errors++;
        aliviPrivacyAdd(test.label,'Verificação inconclusiva: '+e.message,true);
      }
    }
    if(g!==generation||uid!==user)return;
    if(findings)$('privacy-check-status').textContent='ATENÇÃO: '+findings+' possível(is) falha(s) de isolamento detectada(s). Suspenda os convites.';
    else if(errors)$('privacy-check-status').textContent='Verificação incompleta: '+errors+' consulta(s) com erro. Não considerar homologado.';
    else $('privacy-check-status').textContent=checked+' verificações de leitura sem retorno de registros de outras contas. Falta conferir as permissões de escrita e exclusão.';
  }catch(e){
    if(g===generation&&uid===user){
      aliviPrivacyAdd('Não foi possível concluir',e.message,true);
      $('privacy-check-status').textContent='Diagnóstico inconclusivo. Não considerar homologado.';
    }
  }finally{
    aliviPrivacyCheckRunning=false;
    button.disabled=false;
  }
}
$('privacy-check-run').addEventListener('click',aliviPrivacyCheck);

async function authRequest(path,body,token){const r=await fetch(SB+'/auth/v1/'+path,{method:body?'POST':'GET',headers:{apikey:PUB,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json().catch(()=>({}));if(!r.ok){const e=Error(d.msg||d.message||d.error_description||'Falha de autenticação: '+r.status);e.status=r.status;throw e}return d}
function saveSession(d){if(!d?.access_token||!d?.refresh_token)throw Error('Sessão inválida');session={...d,expires_at:d.expires_at||Math.floor(Date.now()/1000)+Number(d.expires_in||3600)};localStorage.setItem(SESSION,JSON.stringify(session))}
async function getToken(){if(!session)return '';if(Number(session.expires_at||0)<Date.now()/1000+90){if(!refreshing)refreshing=(async()=>{const g=generation;try{const d=await authRequest('token?grant_type=refresh_token',{refresh_token:session.refresh_token});if(g!==generation)return '';saveSession(d);return d.access_token}catch(e){if(g===generation&&[400,401,403].includes(e.status))lock();throw e}finally{refreshing=null}})();return refreshing}return session.access_token}
function readList(key){try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function lock(){if($('alivi-avatar-dialog')?.open)$('alivi-avatar-dialog').close();if($('report-preview'))$('report-preview').replaceChildren();if($('push-onboarding')?.open)$('push-onboarding').close();pushStatus('Serviço remoto ainda não verificado.');$('daily-summary').textContent='';invalidateMemoryCache();$('last-response-time').textContent='Nenhuma medição nesta sessão.';resetCommunications();aliviClearImage();setVoiceMode(false);generation++;noticeFilter='all';$('alerts-list').replaceChildren();$('notice-status').textContent='';$('memory-list').replaceChildren();$('memory-status').textContent='';$('memory-only').checked=false;session=null;uid='';resetManagement();resetAgenda();projects=[];associations=Object.create(null);activeProject='';clearSuggestion();$('suggest-memory').checked=false;localStorage.removeItem(SESSION);notes=[];messages=[];lastReply='';stopAudio();$('message').value='';$('title').value='';$('content').value='';$('feedback-list').replaceChildren();$('feedback-body').value='';aliviPrivacyReset();aliviProfile={userId:'',email:'',name:'',pronunciation:'',avatar:''};aliviProfileDraftAvatar='';if($('alivi-profile-dialog').open)$('alivi-profile-dialog').close();aliviRenderAccountProfile();$('main-app').hidden=true;$('auth-screen').hidden=false;$('auth-status').textContent='Entre na sua conta.';render();chatRender()}
async function enter(){const token=await getToken();if(!token)throw Error('Entre na sua conta');const u=await authRequest('user',null,token);if(!u.id||!u.email_confirmed_at)throw Error('Confirme seu e-mail antes de entrar.');invalidateMemoryCache();uid=u.id;aliviPrivacyReset();aliviLoadAccountProfile(u);loadAgenda();loadManagement();loadProjects();notes=readList(KEY+':'+uid);messages=readList(CHATKEY+':'+uid);lastReply=[...visibleMessages()].reverse().find(m=>m.role==='assistant'&&!m.text.startsWith('Não consegui'))?.text||'';$('api-status').textContent='Conectado: '+u.email;$('email').value='';$('password').value='';$('auth-screen').hidden=true;$('main-app').hidden=false;$('chat-notice').textContent='ALIVI conectada. Pesquisa opcional.';render();chatRender();go('home');void loadCommunications(true);void aliviDailyPushCheck(true);await syncChat(true);syncManagement();renderAlerts();if(new URLSearchParams(location.search).get('page')==='alerts'){go('alerts');history.replaceState(null,'',location.pathname)}}
async function login(signup){const email=$('email').value.trim(),password=$('password').value;if(!$('auth-form').reportValidity())return;aliviAuthBusy(true);try{$('auth-status').textContent='Aguarde...';const d=await authRequest(signup?'signup?redirect_to='+encodeURIComponent(new URL('./',location.href).href):'token?grant_type=password',{email,password});$('password').value='';if(signup&&!d.access_token){$('auth-status').textContent='Cadastro solicitado. Confirme o e-mail e depois entre com sua senha.';return}saveSession(d);await enter()}catch(e){$('auth-status').textContent=e.message}finally{aliviAuthBusy(false)}}
$('auth-form').onsubmit=e=>{e.preventDefault();login(false)};$('signup').onclick=()=>login(true);
// OAuth externo com PKCE. O segredo permanece exclusivamente no Supabase.
const OAUTH_KEY='alivi-teste-google-pkce-v1';
function aliviBase64Url(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function aliviRedirect(){return new URL('./',location.href).href}
function aliviAuthBusy(value){for(const id of ['login','signup','google-login'])$(id).disabled=value;}
$('google-login').onclick=async()=>{
 if(uid||$('google-login').disabled)return;aliviAuthBusy(true);
 try{if(!crypto.subtle)throw Error('Acesse a ALIVI por HTTPS.');
  const verifier=aliviBase64Url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge=aliviBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem(OAUTH_KEY,JSON.stringify({verifier,at:Date.now(),redirect:aliviRedirect()}));
  const url=new URL(SB+'/auth/v1/authorize');url.search=new URLSearchParams({provider:'google',redirect_to:aliviRedirect(),code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'}).toString();
  $('auth-status').textContent='Abrindo a autenticação segura do Google...';location.assign(url.href);
 }catch(e){sessionStorage.removeItem(OAUTH_KEY);$('auth-status').textContent='Não foi possível abrir o Google: '+e.message;aliviAuthBusy(false);}
};
async function restore(){
 aliviAuthBusy(true);let callback=false;
 try{
  const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
  const code=query.get('code'),error=query.get('error')||hash.get('error')||query.get('error_code')||hash.get('error_code');
  callback=!!(code||error||hash.has('access_token'));
  if(callback){
   const pending=JSON.parse(sessionStorage.getItem(OAUTH_KEY)||'null');sessionStorage.removeItem(OAUTH_KEY);
   history.replaceState(null,'',location.pathname);
   if(error)throw Error('Login Google não concluído. Confira se sua conta está autorizada no Google Cloud e tente novamente.');
   if(!code||!pending?.verifier||pending.redirect!==aliviRedirect()||Date.now()-pending.at>600000)throw Error('Retorno de autenticação inválido ou expirado. Inicie o login novamente nesta mesma aba.');
   const d=await authRequest('token?grant_type=pkce',{auth_code:code,code_verifier:pending.verifier});
   const u=await authRequest('user',null,d.access_token);if(!u.id||!u.email_confirmed_at)throw Error('Conta sem e-mail confirmado.');
   saveSession(d);await enter();return;
  }
  sessionStorage.removeItem(OAUTH_KEY);
  session=JSON.parse(localStorage.getItem(SESSION)||'null');if(session)await enter();else $('auth-status').textContent='Entre na sua conta.';
 }catch(e){if(callback||!uid){session=null;localStorage.removeItem(SESSION);} $('auth-status').textContent='Não foi possível entrar: '+e.message;}
 finally{aliviAuthBusy(false);}
}
// 3.11.3 — Identidade escrita e pronúncia são dados distintos, por conta.
function aliviNameCommand(q){
 const text=String(q||'').trim().replace(/^(?:oi\s+)?alivi[,!:]?\s+/iu,'');
 const m=text.match(/^meu nome (?:se escreve como|se escreve|é escrito)\s+([\p{L}\p{M}][\p{L}\p{M} '\u2019-]{0,44}?)\s*[,;]?\s+(?:mas\s+|e\s+)?(?:se pronuncia|é pronunciado|a pronúncia é)\s+([\p{L}\p{M}][\p{L}\p{M} '\u2019-]{0,59})[.!]?$/iu);
 return m?{name:m[1].trim(),pronunciation:m[2].trim()}:null;
}
function aliviSpeechText(text,profile,account){
 const name=profile.name,pronunciation=profile.pronunciation;
 if(!account||profile.userId!==account||!name||!pronunciation)return String(text);
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const pattern=new RegExp('(^|[^\\p{L}\\p{M}\\p{N}_])('+escaped+')(?=$|[^\\p{L}\\p{M}\\p{N}_])','gu');
 return String(text).replace(pattern,(_,prefix)=>prefix+pronunciation);
}
function aliviIdentityMemory(rows,profile,account){
 const values=rows.map(m=>m.memory_value.slice(0,1000));
 if(!account||profile.userId!==account||!profile.name)return values.slice(0,30);
 const identity='Nome de exibição atual confirmado no perfil: '+JSON.stringify(profile.name)+'. Este é o nome escrito atual do usuário; registros antigos de nome podem estar desatualizados.';
 return [identity,...values.slice(0,29)];
}
async function aliviSaveNameCommand(nameData,g,account,token){
 if(!account||account!==uid||g!==generation||aliviProfile.userId!==account)throw Error('Sessão alterada');
 const response=await fetch(SB+'/auth/v1/user',{method:'PUT',headers:{apikey:PUB,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({data:{alivi_display_name:nameData.name,alivi_name_pronunciation:nameData.pronunciation}})});
 const answer=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(answer.msg||answer.message||'Não foi possível salvar o nome.');
 const updatedUser=answer.user&&answer.user.id?answer.user:answer;
 if(account!==uid||g!==generation||updatedUser.id!==account)throw Error('Sessão alterada');
 aliviLoadAccountProfile(updatedUser);
 if(aliviProfile.name!==nameData.name||aliviProfile.pronunciation!==nameData.pronunciation)throw Error('Nome ou pronúncia não confirmados pelo servidor.');
 stopAudio();
 return 'Perfil salvo. Seu nome escrito é '+nameData.name+'. A pronúncia escolhida será usada somente na voz. Você pode alterar essa preferência em Meu perfil.';
}
let readyText='',voiceLoading=false;
async function say(text,manual=false){
 if(!manual&&(!voiceModeOn||!$('speak').checked))return;
 if(voiceLoading)return;
 const g=generation,turn=voiceSession;
 if(voiceModeOn){clearVoiceTimer();clearVoiceIdleTimer();voiceAbortRecognition();voiceShowResume(false)}
 const spoken=aliviSpeechText(text,aliviProfile,uid).slice(0,3000);
 if(manual&&audio&&readyText===spoken){
  try{audio.currentTime=0;await audio.play();voiceShowStop(true);voiceStatus('🔊 ALIVI falando...')}
  catch{voicePause('Áudio bloqueado. Toque em Repetir para ouvir ou Retomar para continuar.')}return;
 }
 voiceLoading=true;
 try{
  const token=await getToken();if(!token)throw Error('Sessão indisponível');
  if(g!==generation)return;
  stopAudio();const epoch=playbackEpoch;
  voiceStatus('🔊 Preparando resposta...');
  const r=await fetch(getBase()+'/speech',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({text:spoken})});
  if(!r.ok)throw Error('HTTP '+r.status);
  const blob=await r.blob();
  if(g!==generation||epoch!==playbackEpoch||(voiceModeOn&&turn!==voiceSession)||(!manual&&!voiceModeOn))return;
  objectUrl=URL.createObjectURL(blob);audio=new Audio(objectUrl);readyText=spoken;
  audio.onended=()=>{voiceShowStop(false);if(voiceModeOn&&turn===voiceSession){voiceStatus('🎙 Sua vez! Aguardo até 15 segundos para você continuar falando.');scheduleVoiceResume(450);voiceStartIdleCountdown()}else voiceStatus('')};
  audio.onerror=()=>{voiceShowStop(false);if(voiceModeOn)voicePause('Falha no áudio. Toque em Retomar para continuar.')};
  try{await audio.play();voiceShowStop(true);voiceStatus('🔊 ALIVI falando...')}
  catch{voiceShowStop(false);voicePause('Reprodução bloqueada pelo navegador. Toque em Repetir ou Retomar.')}
 }catch(e){if(voiceModeOn&&turn===voiceSession)voicePause('Não foi possível reproduzir a resposta. Toque em Retomar.');else voiceStatus('Voz indisponível: '+e.message)}
 finally{voiceLoading=false}
}
function localReply(q){const t=q.toLowerCase();if(t.includes('nota'))return 'Suas notas estão na aba Notas. Você tem '+notes.length+' nota(s) salva(s) neste aparelho.';return 'Para conversar com a ALIVI, configure seu token em Ajustes → Chat e voz.'}
let lastReply='';
// Memory operations: scope every request to the authenticated account.
function normalizeMemory(v){return String(v||'').normalize('NFKC').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').replace(/[.!?;:,]+$/u,'').trim()}
// 3.10.11 — Comandos naturais de memória, exigindo pedido explícito.
// Evita transformar perguntas normais e avisos de agenda em memórias.
const memoryCommand=/\b(?:memorize|memorizar|memoriza|lembre[- ]?se(?:\s+de)?|lembre\s+(?:de|que)|(?:guarde|guardar|guarda|salve|salvar|salva|anote|anotar|anota|registre|registrar)\s+(?:(?:isso|esta\s+informa[cç][aã]o|esse\s+detalhe)\s+)?(?:na|em)\s+(?:(?:minha|sua)\s+)?mem[oó]ria)\b/iu;
function memoryFact(q){
 const s=String(q||'').trim();
 if(/\b(?:n[aã]o|nunca)\s+me\s+(?:lembre|lembra|avise|notifique)\b/iu.test(s))return '';
 if(/\b(?:n[aã]o|nunca)\s+(?:(?:quero|gostaria)\s+que\s+)?(?:memorize|memorizar|memoriza|guarde|guardar|salve|salvar|anote|registre|lembre)/iu.test(s))return '';
 const m=memoryCommand.exec(s);if(!m)return '';
 const after=s.slice(m.index+m[0].length).replace(/^\s*(?:[:,;–-]\s*)?(?:de\s+que\s+|que\s+)?/iu,'').trim();
 const before=s.slice(0,m.index).replace(/[,;:.\s]+$/u,'').replace(/^(?:oi\s*)?alivi[,!?\s]*/iu,'').trim();
 const fact=(after||before).replace(/\s*[,;]?\s*(?:por favor|por gentileza)\s*[.!?]*$/iu,'').trim();
 return /^(?:isso|esta informa[cç][aã]o|esse detalhe)$/iu.test(fact)?'':fact;
}
function canonical(v){return normalizeMemory(memoryFact(v)||v)}
function memoryScope(){if(!uid)throw Error('Entre na sua conta');return 'user_id=eq.'+encodeURIComponent(uid)}
// 3.10.15 — cache temporário em RAM, somente na sessão e conta atuais.
// Consultas explícitas e operações de escrita continuam consultando o banco.
const MEMORY_CACHE_MS=30000;
let memoryCache=null,memoryReadPending=null,memoryRevision=0;
function invalidateMemoryCache(){memoryRevision++;memoryCache=null;memoryReadPending=null}
async function readMemories(limit=100){
 const account=uid,g=generation,scope=memoryScope(),all=[];
 const current=()=>account===uid&&g===generation;
 for(let offset=0;offset<10000;offset+=100){
  if(!current())throw Error('Sessão alterada');
  const rows=await db('user_memory','GET',scope+'&select=id,memory_key,memory_value&order=updated_at.desc,id.desc&limit='+Math.min(100,limit-all.length)+'&offset='+offset);
  if(!current())throw Error('Sessão alterada');
  if(!Array.isArray(rows))throw Error('Resposta inválida da memória');
  all.push(...rows);if(rows.length<100||all.length>=limit)return all;
 }
 throw Error('Limite de consulta de memórias atingido');
}
async function readChatMemories(){
 if(!uid)throw Error('Entre na sua conta');
 const account=uid,g=generation,rev=memoryRevision;
 const current=()=>uid===account&&generation===g;
 if(memoryCache&&memoryCache.account===account&&memoryCache.g===g&&memoryCache.rev===rev&&Date.now()-memoryCache.at<MEMORY_CACHE_MS)return memoryCache.rows;
 if(memoryReadPending&&memoryReadPending.account===account&&memoryReadPending.g===g&&memoryReadPending.rev===rev)return memoryReadPending.promise;
 const job={account,g,rev,promise:null};
 job.promise=(async()=>{
  const rows=await readMemories(10000);
  if(!current())throw Error('Sessão alterada');
  if(rev!==memoryRevision)return readChatMemories();
  memoryCache={account,g,rev,at:Date.now(),rows};return rows;
 })();memoryReadPending=job;
 try{return await job.promise}finally{if(memoryReadPending===job)memoryReadPending=null}
}

async function storeMemory(fact,g){const value=fact.trim();if(!value||value.length>1000)throw Error('Informe uma memória de até 1000 caracteres.');const key='explicit:'+canonical(value);const rows=await readMemories(10000);if(g!==generation)throw Error('Sessão alterada');if(rows.some(r=>canonical(r.memory_value)===canonical(value)||r.memory_key===key))return 'Esta memória já está salva no banco de dados.';await db('user_memory','POST','on_conflict=user_id,memory_key',{memory_key:key,memory_value:value},true);if(g!==generation)throw Error('Sessão alterada');const saved=await db('user_memory','GET',memoryScope()+'&select=id,memory_value&memory_key=eq.'+encodeURIComponent(key));if(!saved.some(r=>canonical(r.memory_value)===canonical(value)))throw Error('Gravação não confirmada pelo banco');return 'Memória salva no banco de dados.'}
async function editMemory(row,g){if(String(row.memory_key).startsWith(ALIVI_LIST_PREFIX)){alert('Para editar os itens desta lista de compras, use o chat e informe o nome da lista.');return;}const value=prompt('Edite a informação salva. O histórico não será alterado.',row.memory_value);if(value===null||g!==generation)return;const fact=(memoryFact(value)||value).trim();if(!fact||fact.length>1000)throw Error('Informe uma memória de até 1000 caracteres.');const key='explicit:'+canonical(fact);const rows=await readMemories(10000);if(g!==generation)return;if(rows.some(r=>r.id!==row.id&&(canonical(r.memory_value)===canonical(fact)||r.memory_key===key)))throw Error('Já existe outra memória com essa informação.');await db('user_memory','PATCH',memoryScope()+'&id=eq.'+encodeURIComponent(row.id),{memory_key:key,memory_value:fact},true);if(g!==generation)return;const saved=await db('user_memory','GET',memoryScope()+'&id=eq.'+encodeURIComponent(row.id)+'&select=memory_value,memory_key');if(g!==generation)return;if(saved.length!==1||saved[0].memory_value!==fact||saved[0].memory_key!==key)throw Error('Edição não confirmada pelo banco');await showMemories();if(g===generation)$('memory-status').textContent='Memória atualizada no banco de dados.'}
// 3.11.3 — Correção explícita com correspondência única; não apaga registros antigos automaticamente.
function aliviMemoryCorrection(q){
 const m=String(q||'').trim().match(/^(?:alivi[,!:]?\s+)?corrija\s+(?:a|minha)\s+mem[oó]ria\s*:\s*(.+?)\s+(?:para|por)\s*:\s*(.+)$/isu);
 return m?{old:m[1].trim(),value:m[2].trim()}:null;
}
async function aliviCorrectMemory(change,g){
 const account=uid;
 if(!account||g!==generation)throw Error('Sessão alterada');
 const value=change.value.trim();
 if(!value||value.length>1000)throw Error('Informe uma memória de até 1000 caracteres.');
 const rows=await readMemories(10000);
 if(account!==uid||g!==generation)throw Error('Sessão alterada');
 const matches=rows.filter(r=>canonical(r.memory_value)===canonical(change.old));
 if(matches.length!==1)return 'Não encontrei uma única memória com esse texto exato. Confira Minhas memórias e use Editar memória. Nenhum registro foi alterado.';
 const row=matches[0],key='explicit:'+canonical(value);
 if(String(row.memory_key).startsWith(ALIVI_LIST_PREFIX))return 'Para corrigir os itens desta lista de compras, informe o nome da lista e o item que deseja substituir. Nenhum registro foi alterado.';
 if(rows.some(r=>r.id!==row.id&&(canonical(r.memory_value)===canonical(value)||r.memory_key===key)))return 'Já existe uma memória igual à correção solicitada. Confira Minhas memórias. Nenhum registro foi alterado.';
 await db('user_memory','PATCH',memoryScope()+'&id=eq.'+encodeURIComponent(row.id),{memory_key:key,memory_value:value},true);
 if(account!==uid||g!==generation)throw Error('Sessão alterada');
 const saved=await db('user_memory','GET',memoryScope()+'&id=eq.'+encodeURIComponent(row.id)+'&select=memory_value,memory_key');
 if(account!==uid||g!==generation||saved.length!==1||saved[0].memory_value!==value||saved[0].memory_key!==key)throw Error('Correção não confirmada pelo banco');
 return 'Memória corrigida no banco de dados: '+value;
}
// 3.11.23 — Listas de compras persistentes na memória da conta.
// Apenas comandos explícitos; uma referência contextual vale somente para a
// resposta imediatamente anterior da conversa ativa. Nunca delega gravação ao LLM.
const ALIVI_LIST_PREFIX='explicit:lista-compras-v1:';
function aliviListName(value){
 const s=String(value||'').trim().replace(/^["“]|["”]$/gu,'').trim();
 return /^[\p{L}\p{N}][\p{L}\p{N} '\-]{0,79}$/u.test(s)?s:'';
}
function aliviListItem(value){
 const s=String(value||'').trim();
 return /^[\p{L}\p{N}][\p{L}\p{N} '\-]{0,99}$/u.test(s)?s:'';
}
function aliviListText(name,items){return 'Lista de compras “'+name+'”:\n'+(items.length?items.map(x=>'• '+x).join('\n'):'(lista vazia)');}
function aliviListStorage(name,items){return 'Lista de compras “'+name+'”: '+(items.length?items.join(' | '):'(lista vazia)');}
function aliviListDecode(row){
 if(!row||typeof row.memory_value!=='string'||typeof row.memory_key!=='string')throw Error('Registro de lista inválido');
 const head=row.memory_value.match(/^Lista de compras “(.+)”: (.+)$/u),name=aliviListName(head?.[1]);
 const items=head?.[2]==='(lista vazia)'?[]:String(head?.[2]||'').split(' | ').map(aliviListItem);
 if(!name||row.memory_key!==ALIVI_LIST_PREFIX+agendaNorm(name)||items.some(x=>!x)||items.length>30||new Set(items.map(agendaNorm)).size!==items.length||row.memory_value!==aliviListStorage(name,items))throw Error('Formato da lista não confirmado. Nenhuma alteração realizada.');
 return {name,items};
}
function aliviListIntent(q,history=[]){
 const s=reminderRequestText(q).trim().replace(/[.!?]+$/u,'').trim();
 const norm=agendaNorm(s);
 if(/\b(?:se eu|se fosse|hipoteticamente|simule|exemplo)\b/.test(norm))return null;
 let m,op,name='',old='',item='',items=[];
 const prior=history.at(-1), priorUser=history.at(-2);
 const contextual=prior?.role==='assistant'&&priorUser?.role==='user'&&/\blista\b/.test(agendaNorm(priorUser.text||''))?aliviListName(String(prior.text||'').match(/^Lista de compras “(.+)”:\n/u)?.[1]):'';
 if((m=s.match(/^(?:crie|criar|monte|cadastre|fa[cç]a) (?:uma |a )?lista de compras (?:chamada|com o nome de) (.+?)(?:,\s*|\s+)(?:contendo|com) (.+)$/iu))){op='create';name=aliviListName(m[1]);items=m[2].split(/\s*,\s*|\s+e\s+/iu).map(aliviListItem);}
 else if((m=s.match(/^(?:quais (?:s[aã]o os )?produtos est[aã]o na |quais (?:s[aã]o os )?produtos da |mostre |liste |consulte |exiba )(?:a |minha )?lista de compras (.+?)(?: atualizada)?$/iu))){op='read';name=aliviListName(m[1]);}
 else if((m=s.match(/^(?:substitua|troque) (?:o |a )?(.+?) por (?:o |a )?(.+?) na lista de compras (.+)$/iu))){op='replace';old=aliviListItem(m[1]);item=aliviListItem(m[2]);name=aliviListName(m[3]);}
 else if((m=s.match(/^(?:acrescente|adicione|inclua|coloque) (?:o |a )?(.+?) na lista de compras (.+)$/iu))){op='add';item=aliviListItem(m[1]);name=aliviListName(m[2]);}
 else if((m=s.match(/^(?:retire|remova|exclua|apague) (?:o |a )?(.+?) da lista de compras (.+)$/iu))){op='remove';old=aliviListItem(m[1]);name=aliviListName(m[2]);}
 else if((m=s.match(/^(?:retire|remova|substitua|troque) (?:o |a |os |as )?(.+?) (?:dessa lista|desta lista|da lista|da minha lista) e (?:coloque|adicione|acrescente) (?:o |a )?(.+?)(?: no lugar)?$/iu))){op='replace';old=aliviListItem(m[1]);item=aliviListItem(m[2]);name=contextual;}
 else if((m=s.match(/^(?:acrescente|adicione|inclua|coloque) (?:o |a )?(.+?) (?:nessa mesma lista|nesta mesma lista|nessa lista|nesta lista|na lista|na minha lista)$/iu))){op='add';item=aliviListItem(m[1]);name=contextual;}
 else if((m=s.match(/^(?:retire|remova|exclua|apague) (?:o |a )?(.+?) (?:dessa lista|desta lista|da lista|da minha lista)$/iu))){op='remove';old=aliviListItem(m[1]);name=contextual;}
 else if(/^(?:crie|criar|monte|cadastre|faca|retire|remova|substitua|troque|acrescente|adicione|inclua|coloque|exclua|apague|mostre|liste|consulte|exiba|quais)\b/.test(norm)&&/\blista de compras\b/.test(norm))return {error:'Informe o nome da lista e os itens. Não alterei nenhuma lista.'};
 else return null;
 if(!name)return {error:'Qual é o nome da lista de compras? Não alterei nenhuma lista.'};
 if(op==='create'&&(!items.length||items.length>30||items.some(x=>!x)||new Set(items.map(agendaNorm)).size!==items.length))return {error:'Informe até 30 itens distintos, separados por vírgula. Não alterei nenhuma lista.'};
 if((['replace','remove'].includes(op)&&!old)||(['replace','add'].includes(op)&&!item))return {error:'Informe o item de forma clara. Não alterei nenhuma lista.'};
 return {op,name,items,old,item};
}
function aliviListEq(value){return 'eq.'+encodeURIComponent('"'+String(value).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"');}
async function aliviListExecute(cmd,g){
 if(cmd.error)return cmd.error;
 const account=uid, current=()=>{if(!account||uid!==account||g!==generation)throw Error('Sessão alterada');};
 current();
 const key=ALIVI_LIST_PREFIX+agendaNorm(cmd.name), filter=memoryScope()+'&memory_key='+aliviListEq(key);
 const fetchRow=async()=>{current();const rows=await db('user_memory','GET',filter+'&select=id,memory_key,memory_value');current();if(!Array.isArray(rows)||rows.length>1||rows.some(x=>x.memory_key!==key||!x.id))throw Error('Consulta da lista não confirmada');return rows[0]||null;};
 const before=await fetchRow();
 if(cmd.op==='create'){
  if(before){const x=aliviListDecode(before);return aliviListText(x.name,x.items)+'\n\nEssa lista já existe. Não sobrescrevi os itens.';}
  const value=aliviListStorage(cmd.name,cmd.items);if(value.length>1000)return 'A lista ultrapassa o limite de memória. Não alterei nenhuma lista.';
  current();await db('user_memory','POST','on_conflict=user_id,memory_key',{memory_key:key,memory_value:value},true);current();
  const saved=await fetchRow();if(!saved||saved.memory_value!==value)throw Error('Criação não confirmada; consulte a lista antes de tentar novamente.');
  return aliviListText(cmd.name,cmd.items)+'\n\nLista salva e conferida no banco.';
 }
 if(!before)return 'Não encontrei a lista de compras “'+cmd.name+'” salva nesta conta. Nenhuma lista foi alterada.';
 const data=aliviListDecode(before),items=data.items.slice();
 if(cmd.op==='read')return aliviListText(data.name,items);
 const oldIndex=items.findIndex(x=>agendaNorm(x)===agendaNorm(cmd.old)), newIndex=items.findIndex(x=>agendaNorm(x)===agendaNorm(cmd.item));
 if(['replace','remove'].includes(cmd.op)&&oldIndex<0)return aliviListText(data.name,items)+'\n\nNão encontrei o item solicitado. Não alterei a lista.';
 if(cmd.op==='add'&&newIndex>=0)return aliviListText(data.name,items)+'\n\nEsse item já está na lista. Nenhuma duplicação realizada.';
 if(cmd.op==='replace'&&newIndex>=0)return aliviListText(data.name,items)+'\n\nO novo item já está na lista. Não alterei a lista.';
 if(cmd.op==='replace')items[oldIndex]=cmd.item;
 else if(cmd.op==='add')items.push(cmd.item);
 else if(cmd.op==='remove')items.splice(oldIndex,1);
 else throw Error('Comando de lista desconhecido');
 const value=aliviListStorage(data.name,items);if(items.length>30||value.length>1000)return 'A lista ultrapassa o limite de memória. Não alterei nenhuma lista.';
 // Compare-and-set: não sobrescreve mudanças simultâneas de outro dispositivo.
 current();const changed=await db('user_memory','PATCH',filter+'&id=eq.'+encodeURIComponent(before.id)+'&memory_value='+aliviListEq(before.memory_value),{memory_value:value},true);current();
 if(!Array.isArray(changed)||changed.length!==1||changed[0].id!==before.id||changed[0].memory_value!==value)throw Error('Alteração não confirmada. Consulte a lista antes de tentar novamente.');
 const saved=await fetchRow();if(!saved||saved.id!==before.id||saved.memory_value!==value)throw Error('Alteração não confirmada. Consulte a lista antes de tentar novamente.');
 return aliviListText(data.name,items)+'\n\nLista atualizada e conferida no banco.';
}

// 3.10.17 — seleção local de memórias: sem chamadas extras de IA.
const aliviMemoryStop=new Set('que com uma para qual quais meu minha meus minhas voce sobre das dos como este esta essa esse isso mais alivi memorize salvas salvo quero gostaria pode poderia favor tenho tem tinha sou sao estou esta entre pelo pela por nao sim agora hoje ontem muito tambem fazer feito onde quando quem quanto quantos quantas'.split(' '));
function memoryWords(text){
 const tokens=normalizeMemory(text).normalize('NFD').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]{3,}/gu)||[];
 return new Set(tokens.filter(w=>!aliviMemoryStop.has(w)));
}
const aliviMemoryRelatedGroups=[
 ['empresa','empresas','negocio','negocios','empreendimento'],
 ['academia','treino','treinos','musculacao','exercicio','exercicios'],
 ['financeiro','financas','orcamento','despesas','gastos','contas'],
 ['rotina','agenda','compromissos','tarefas','horarios'],
 ['preferencia','preferencias','prefiro','gosto','habito','habitos']
];
function aliviRelatedWords(terms){
 const related=new Set();
 for(const group of aliviMemoryRelatedGroups)if(group.some(w=>terms.has(w)))for(const w of group)if(!terms.has(w))related.add(w);
 return related;
}
function aliviMemoryRanking(rows,q,history){
 const terms=memoryWords(q), recent=memoryWords(history.filter(m=>m.role==='user').slice(-4).map(m=>m.text).join(' '));
 const related=aliviRelatedWords(terms);
 const seen=new Set(), unique=[];
 for(const m of rows){const key=canonical(m.memory_value);if(key&&!seen.has(key)){seen.add(key);unique.push(m);}}
 const indexed=unique.map((m,i)=>({m,i,words:memoryWords(m.memory_value)}));
 const df=new Map();for(const {words} of indexed)for(const w of words)if(terms.has(w))df.set(w,(df.get(w)||0)+1);
 return indexed.map(({m,i,words})=>{
  let direct=0,context=0,relatedCount=0,score=0;
  for(const w of words){if(terms.has(w)){direct++;score+=4+Math.log((1+indexed.length)/(1+(df.get(w)||0)));}else if(related.has(w)){relatedCount++;score+=0.9;}else if(recent.has(w)){context++;score+=0.65;}}
  if(direct>1)score+=2*(direct-1);
  // A pergunta atual prevalece sobre qualquer contexto recente.
  return {m,i,direct,context,relatedCount,score};
 }).sort((a,b)=>Number(b.direct>0)-Number(a.direct>0)||b.score-a.score||a.i-b.i);
}
function contextualMemories(rows,q,history){
 const ranked=aliviMemoryRanking(rows,q,history);
 const broad=/\b(?:lembra|lembre|lembrar|memoria|memorias|recorda|recorde|recordar|sabe sobre mim|me conhece|o que sabe|tudo sobre)\b/.test(agendaNorm(q));
 const direct=ranked.filter(x=>x.direct>0);
 if(broad||$('memory-only').checked||direct.length===0)return ranked.slice(0,30).map(x=>x.m);
 // Envia todos os resultados diretos até o limite anterior, mais até 6 memórias de apoio.
 const count=Math.min(30,Math.max(12,direct.length+6));
 return ranked.slice(0,count).map(x=>x.m);
}

async function showMemories(){const g=generation;const target=$('memory-list');target.textContent='Carregando...';try{const rows=await readMemories(10000);if(g!==generation)return;target.replaceChildren();if(!rows.length)target.textContent='Nenhuma memória salva.';const seen=new Set();for(const row of rows){const item=document.createElement('div');item.className='item';const p=document.createElement('p');p.textContent=row.memory_value;const k=canonical(row.memory_value);if(seen.has(k)){const tag=document.createElement('small');tag.textContent='Possível duplicata de registro anterior';item.append(tag)}seen.add(k);const b=document.createElement('button');b.className='secondary';b.textContent='Excluir memória';b.onclick=async()=>{if(g!==generation||!confirm('Excluir esta memória salva? O histórico de conversa não será apagado.'))return;b.disabled=true;try{await db('user_memory','DELETE',memoryScope()+'&id=eq.'+encodeURIComponent(row.id),undefined,true);if(g!==generation)return;const remaining=await db('user_memory','GET',memoryScope()+'&id=eq.'+encodeURIComponent(row.id)+'&select=id');if(remaining.length)throw Error('Exclusão não confirmada pelo banco');await showMemories()}catch(e){if(g===generation){alert(e.message);b.disabled=false}}};const edit=document.createElement('button');edit.className='secondary';edit.textContent='Editar memória';edit.onclick=async()=>{if(busy||g!==generation)return;busy=true;edit.disabled=b.disabled=true;try{await editMemory(row,g)}catch(e){if(g===generation)alert(e.message)}finally{busy=false;edit.disabled=b.disabled=false}};item.append(p,edit,b);target.append(item)}}catch(e){if(g===generation)target.textContent=e.message}}
$('show-memory').onclick=showMemories;

let busy=false,syncing=false;
// Um teste de ida e volta no banco, limitado à conta atual.
// Não substitui uma auditoria RLS nem demonstra isolamento entre contas.
$('memory-test').onclick=async()=>{
 if(!uid||busy)return;
 if(!confirm('Fazer um teste da memória nesta conta? A ALIVI criará um registro temporário, verificará a leitura e tentará excluí-lo em seguida.'))return;
 const b=$('memory-test'),status=$('memory-test-status');
 const g=generation,account=uid;
 const fact='TESTE TEMPORÁRIO ALIVI '+crypto.randomUUID();
 const key='explicit:'+canonical(fact);
 b.disabled=true;busy=true;status.textContent='Verificando gravação, leitura e exclusão nesta conta...';
 let created=false,deleted=false;
 try{
  const result=await storeMemory(fact,g);
  if(g!==generation||account!==uid)return;
  created=true;
  if(!/Memória salva no banco/.test(result))throw Error('O registro de teste não foi criado: '+result);
  const found=await db('user_memory','GET',memoryScope()+'&memory_key=eq.'+encodeURIComponent(key)+'&select=id,memory_value');
  if(g!==generation||account!==uid)return;
  if(found.length!==1||found[0].memory_value!==fact)throw Error('A leitura de volta não confirmou a memória.');
  await db('user_memory','DELETE',memoryScope()+'&id=eq.'+encodeURIComponent(found[0].id));
  const check=await db('user_memory','GET',memoryScope()+'&memory_key=eq.'+encodeURIComponent(key)+'&select=id');
  if(g!==generation||account!==uid)return;
  if(check.length)throw Error('O registro de teste não foi excluído do banco.');
  deleted=true;
  status.textContent='✓ Gravação, leitura e exclusão confirmadas nesta conta. Para verificar a privacidade, compare com outra conta e conclua a auditoria do banco.';
 }catch(e){
  if(g===generation&&account===uid)status.textContent='Teste incompleto: '+e.message+(created&&!deleted?' Se o registro temporário permanecer, você pode excluí-lo em “Ver memórias salvas”.':'');
 }finally{busy=false;b.disabled=false}
};

async function db(table,method='GET',query='',body,representation=false,merge=false){const account=uid,g=generation;const memoryWrite=table==='user_memory'&&method!=='GET';if(memoryWrite)invalidateMemoryCache();try{const token=await getToken();if(!token||account!==uid||g!==generation)throw Error('Sessão indisponível ou alterada');if(['chat_messages','user_memory','alivi_management','alivi_fcm_tokens'].includes(table)&&method!=='POST'){if(!account)throw Error('Conta indisponível');if(!query.split('&').includes('user_id=eq.'+encodeURIComponent(account)))query='user_id=eq.'+encodeURIComponent(account)+(query?'&'+query:'');}const r=await fetch(SB+'/rest/v1/'+table+'?'+query,{method,headers:{apikey:PUB,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:(method==='POST'?(merge?'resolution=merge-duplicates,':'resolution=ignore-duplicates,'):'')+(representation?'return=representation':'return=minimal')},...(body?{body:JSON.stringify(body)}:{})});if(!r.ok){const detail=await r.json().catch(()=>({}));throw Error('Sincronização HTTP '+r.status+(detail.code?' ('+detail.code+')':'')+(detail.message?' — '+String(detail.message).slice(0,180):''));}const result=method==='GET'||representation?await r.json():null;if(g!==generation||account!==uid)throw Error('Sessão alterada');if(['chat_messages','user_memory','alivi_management','alivi_fcm_tokens'].includes(table)&&Array.isArray(result)&&result.some(row=>row?.user_id!=null&&row.user_id!==account))throw Error('Resposta fora da conta autenticada');return result}finally{if(memoryWrite)invalidateMemoryCache()}}
function stamp(m){return {...m,id:m.id||crypto.randomUUID(),created_at:m.created_at||new Date().toISOString()}}
async function syncChat(initial=false){if(!uid||syncing||busy)return;syncing=true;const g=generation;try{if(initial){const old=messages.filter(m=>!m.id).map(stamp);if(old.length){messages=messages.filter(m=>m.id).concat(old);chatSave();await db('chat_messages','POST','on_conflict=id',old.map(m=>({id:m.id,role:m.role,content:m.text,created_at:m.created_at})))}}const rows=await db('chat_messages','GET','select=id,role,content,created_at&order=created_at.desc,id.desc&limit=100');if(g!==generation)return;const next=rows.reverse().map(r=>({id:r.id,role:r.role,text:r.content,created_at:r.created_at}));const changed=JSON.stringify(next)!==JSON.stringify(messages);messages=next;if(changed)chatSave(initial);else if(initial)scrollLatest();lastReply=[...visibleMessages()].reverse().find(m=>m.role==='assistant')?.text||'';if(!busy){const state=$('management-sync')?.textContent||'';if(Object.keys(pending).length||state.startsWith('Dados locais preservados'))$('chat-notice').textContent='Conversas sincronizadas; gestão ainda não confirmada. Confira Notificações.';else $('chat-notice').textContent='Conversas sincronizadas.';}}catch(e){if(g===generation&&!busy)$('chat-notice').textContent='Histórico local preservado. '+e.message}finally{syncing=false}}
setInterval(()=>{if(!document.hidden)syncChat()},10000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncChat()});

// 3.10.12 — imagem opcional: conversão local remove metadados EXIF/GPS.
// A imagem é enviada apenas na solicitação expressa; não vai para o histórico de texto.
let aliviPendingImage=null;
function aliviClearImage(){
 aliviPendingImage=null;
 const f=$('alivi-image-input');if(f)f.value='';
 const p=$('alivi-image-preview');if(p)p.hidden=true;
 const pic=$('alivi-image-thumb');if(pic)pic.removeAttribute('src');
}
async function aliviPrepareImage(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Escolha uma foto JPG, PNG ou WebP.');
 if(file.size>8*1024*1024)throw Error('A foto original ultrapassa 8 MB. Escolha uma menor.');
 let src,bitmap;
 try{
  if(typeof createImageBitmap==='function')bitmap=await createImageBitmap(file);
  else{src=URL.createObjectURL(file);bitmap=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Não foi possível abrir a foto.'));i.src=src})}
  const w=bitmap.width||bitmap.naturalWidth,h=bitmap.height||bitmap.naturalHeight;
  if(!w||!h)throw Error('Imagem inválida.');
  const scale=Math.min(1,1280/Math.max(w,h));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
  const ctx=c.getContext('2d',{alpha:false});if(!ctx)throw Error('Seu navegador não consegue preparar a foto.');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);
  let data=c.toDataURL('image/jpeg',.77);
  if(data.length>1800000)data=c.toDataURL('image/jpeg',.53);
  if(data.length>1800000)throw Error('A foto ainda ficou grande. Tente outra.');
  return {data,name:file.name.slice(0,90),base64:data.split(',')[1]};
 }finally{if(bitmap&&typeof bitmap.close==='function')bitmap.close();if(src)URL.revokeObjectURL(src)}
}
$('attach').onclick=()=>{if(busy||!uid)return;$('alivi-image-input').click()};
$('alivi-image-input').addEventListener('change',async e=>{
 const selected=e.target.files?.[0];if(!selected||busy)return;
 const who=uid,g=generation;
 $('chat-notice').textContent='Preparando a foto no seu aparelho...';
 try{
  const ready=await aliviPrepareImage(selected);
  if(who!==uid||g!==generation)return;
  aliviPendingImage=ready;
  $('alivi-image-thumb').src=ready.data;
  $('alivi-image-label').textContent=ready.name+' • foto selecionada (ainda não enviada)';
  $('alivi-image-preview').hidden=false;
  $('chat-notice').textContent='Foto pronta. Escreva ou dite o que deseja saber e toque em Enviar.';
 }catch(err){if(who===uid&&g===generation){aliviClearImage();$('chat-notice').textContent='Não foi possível anexar: '+err.message}}
});
$('alivi-image-remove').onclick=()=>{aliviClearImage();$('chat-notice').textContent='Foto retirada. Nenhuma imagem foi enviada.'};
async function aliviAnalyzeImage(img,question,token){
 const r=await fetch(SB+'/functions/v1/alivi-image',{method:'POST',headers:{'Content-Type':'application/json','apikey':PUB,'Authorization':'Bearer '+token},body:JSON.stringify({question:question.slice(0,800),mime_type:'image/jpeg',image_base64:img.base64})});
 if(aliviPendingImage===img)$('alivi-image-label').textContent=img.name+' • servidor respondeu (HTTP '+r.status+')';
 const data=await r.json().catch(()=>({}));
 if(!r.ok||typeof data.reply!=='string'){
  const error=String(data.error||data.message||'Serviço de imagens indisponível').slice(0,180);
  if(r.status===404)throw Error('Análise de imagens ainda não ativada no servidor. Configure a função alivi-image no Supabase.');
  throw Error(error+' (HTTP '+r.status+').');
 }
 return {reply:data.reply,searched:false};
}

// 3.10.14 — Pontuação opcional em perguntas claras. Somente para o pedido à IA;
// histórico, comandos de gestão, memória e anexos conservam o texto original.
function aliviQuestionForAI(text){
 const original=String(text||'').trim();
 if(/[\n\r]/.test(original))return original;
 const lead=original.replace(/^(?:(?:oi|olá|ola|ei)\s*[,!]?\s+)?alivi[,!:\s]+/iu,'').trim();
 const clear=/^(?:qual|quais|quanto|quanta|quantos|quantas|como|onde|quando|por\s+que|quem|o\s+que|de\s+que|a\s+que|em\s+que|ser[aá]\s+que|voc[eê]\s+(?:sabe|consegue|pode|poderia)|(?:pode|poderia)\s+me\s+(?:dizer|explicar|informar|ajudar|contar)|(?:tem|existe)\s+como)\s+\S/iu.test(lead);
 const follow=/^(?:e\s+)?(?:por\s+qu[eê]|como\s+assim|e\s+agora|e\s+depois)[.!?]*$/iu.test(lead);
 if(clear||follow){
  if(/\?{2,}$/.test(original))return original.replace(/\?{2,}$/,'?');
  if(!/[.!?…:;]$/.test(original))return original+'?';
 }
 return original;
}

// 3.10.16 — A gestão só é consultada antes de comandos que podem usar seus dados.
// Prefixos conservadores cobrem todos os interpretadores locais atuais.
function aliviNeedsManagement(q){
 const t=agendaNorm(reminderRequestText(q));
 return /^(?:agende|marque|cadastre|adicione|registre|concluir|conclua|conclui|reagende|remarque|liquide|abasteci|gastei|recebi|produzi|mostre|liste|consulte|exiba|qual e|quais sao)\b/.test(t);
}
// 3.11.0 — medição local da última resposta; sem telemetria ou envio de conteúdo.
function aliviTimingText(start,aiStart,aiEnd,saveStart,end){
 const fmt=ms=>(Math.max(0,ms)/1000).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
 if(aiStart===null||aiEnd===null)return 'Operação local ou imagem: '+fmt(saveStart-start)+'; conclusão: '+fmt(end-saveStart)+'.';
 return 'Preparação: '+fmt(aiStart-start)+'; servidor de chat: '+fmt(aiEnd-aiStart)+'; conclusão e gravação: '+fmt(end-aiEnd)+'.';
}
// 3.11.1 — painel diário local, somente leitura. Sem novas chamadas de IA.
function aliviDailyIntent(q){
 const t=agendaNorm(String(q||'').replace(/^alivi[,!:]?\s*/iu,'')).replace(/[.!?]+$/,'').trim();
 return /^(?:organize meu dia|planeje meu dia|resumo do dia|meu resumo do dia|mostre meu dia|mostre meu resumo do dia|quais sao minhas prioridades(?: de hoje)?|minhas prioridades de hoje|como esta meu dia)$/.test(t)||(/^(?:considerando|com base em)\b/.test(t)&&/\b(?:memoria|agenda|estoque|financeiro)\b/.test(t)&&/\b(?:quais|qual)\b.*\bprioridades\b/.test(t));
}
function aliviDailySnapshot(tasks, books, today, tomorrow, clock){
 const byTime=(a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99');
 const scheduled=tasks.filter(t=>!t.done&&(t.daily?t.date<=today:t.date===today)).sort(byTime);
 const late=tasks.filter(t=>!t.done&&!t.daily&&t.date<today);
 const result={scheduled,late,finance:{},priorities:[]};
 for(const k of ['finance','business']){
  const rows=books[k]||[];
  const paid=rows.filter(r=>r.status!=='pending'&&r.date===today);
  const sum=(a,kind)=>a.filter(r=>r.kind===kind).reduce((n,r)=>n+r.amount,0);
  const due=rows.filter(r=>r.status==='pending'&&r.date<=tomorrow).sort((a,b)=>a.date.localeCompare(b.date));
  result.finance[k]={income:sum(paid,'income'),expense:sum(paid,'expense'),due,overdue:due.filter(r=>r.kind==='expense'&&r.date<today),pay:sum(due,'expense'),receive:sum(due,'income')};
 }
 if(result.finance.finance.overdue.length||result.finance.business.overdue.length)result.priorities.push('Confira as contas a pagar vencidas.');
 if(late.length)result.priorities.push('Revise os compromissos de dias anteriores ainda pendentes.');
 if(scheduled.some(t=>t.time&&t.time<clock&&!t.reminder&&!t.daily))result.priorities.push('Confira os compromissos de hoje cujo horário já passou.');
 if(scheduled.some(t=>t.time>=clock))result.priorities.push('Prepare-se para os próximos compromissos de hoje.');
 if(Object.values(result.finance).some(x=>x.due.some(r=>r.kind==='expense'&&r.date>=today)))result.priorities.push('Planeje os pagamentos com vencimento hoje ou amanhã.');
 if(!result.priorities.length)result.priorities.push('Nenhuma urgência identificada nos registros disponíveis.');
 return result;
}
function aliviDailyText(){
 const today=localDay(),now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const snap=aliviDailySnapshot(agenda,ledger,today,agendaDay(1),clock);
 const lines=['Seu dia — '+agendaDateLabel(today),'', 'AGENDA DE HOJE'];
 for(const t of snap.scheduled)lines.push((t.time||'Sem horário')+' — '+t.title+(t.daily?' (diário)':'')+(t.reminder?' (lembrete)':''));
 if(!snap.scheduled.length)lines.push('Nenhum compromisso pendente registrado para hoje.');
 if(snap.late.length){lines.push('','PENDÊNCIAS ANTERIORES');for(const t of snap.late)lines.push(agendaDateLabel(t.date)+' — '+t.title);}
 for(const k of ['finance','business']){
  const v=snap.finance[k];lines.push('',k==='finance'?'FINANCEIRO PESSOAL':'FINANCEIRO EMPRESARIAL','Receitas liquidadas hoje: '+money(v.income),'Despesas liquidadas hoje: '+money(v.expense),'Resultado dos lançamentos de hoje: '+money(v.income-v.expense),'A pagar até amanhã (inclui atrasos): '+money(v.pay),'A receber até amanhã (inclui atrasos): '+money(v.receive));
  for(const r of v.due)lines.push((r.kind==='expense'?'Pagar: ':'Receber: ')+r.title+' — '+money(r.amount)+' — '+agendaDateLabel(r.date)+(r.date<today?' (vencida)':''));
 }
 lines.push('','ESTOQUE REGISTRADO',summary('stock'),'','PRIORIDADES SUGERIDAS',...snap.priorities.map(x=>'• '+x),'','Base: registros disponíveis nesta conta. Não inclui saldo inicial não lançado. Nenhum registro foi alterado.',$('management-sync').textContent);
 return lines.join('\n');
}
function aliviRenderDaily(){const el=$('daily-summary');if(!el)return;el.textContent=uid?aliviDailyText():'';}
async function aliviRefreshDaily(){const g=generation,who=uid;if(!who)return;const b=$('daily-refresh');b.disabled=true;try{await syncManagement();if(g===generation&&who===uid)aliviRenderDaily();}finally{b.disabled=false;}}


// 3.11.12 — roteamento determinístico dos comandos naturais de gestão.
function aliviConfirmedCompany(rows){const matches=rows.filter(x=>String(x.memory_key).startsWith('explicit:')&&/\b(?:minha|nossa) empresa(?: de teste)? (?:se chama|chama-se|tem o nome de|e)\b/.test(agendaNorm(x.memory_value)));const names=[...new Set(matches.map(x=>x.memory_value.replace(/^.*?\bempresa(?: de teste)?\s+(?:se chama|chama-se|tem o nome de|[ée])\s+/iu,'').replace(/[.!?]+$/,'').trim()).filter(Boolean))];return names.length===1?names[0]:'';}
async function aliviReportCompany(k,g){if(k==='finance')return '';try{const rows=await readChatMemories();return g===generation?aliviConfirmedCompany(rows):'';}catch{return '';}}
// 3.11.12 — consultas estruturadas, somente leitura, independentes da conversa.
// Cada cláusula precisa ser compreendida por inteiro; não executar ações por palavras soltas.
function aliviReadPlan(q){
 const t=agendaNorm(reminderRequestText(q)).replace(/[.!?]+$/,'').trim();
 if(!t||/\b(?:exemplo|hipotetico|simulacao|como calcular|como funciona|se eu|se fosse|previsao|projecao)\b/.test(t))return null;
 const clauses=t.split(/\s*(?:[;?]\s*|(?<!\bqual),?\s+e\s+(?=(?:qual|quais|quanto|quantos|quantas|como se chama|o saldo|o nome|meu saldo|saldo|estoque|minha agenda|meus compromissos)\b))/).filter(Boolean);
 if(clauses.length>6)return null;
 const plan=[];
 // Preserve the existing all-reminders list and short stock-report command.
 if(clauses.length===1&&(/^(?:liste|mostre|consulte) (?:meus )?lembretes$/.test(t)||t==='estoque'))return null;
 for(let c of clauses){
  c=c.replace(/^[,\s]+|[,\s.!?]+$/g,'').replace(/^(?:tambem|agora|por favor)\s+/,'');
  if(/^(?:(?:qual (?:e )?o |o )?nome (?:da|de) (?:minha|nossa) empresa(?: de teste)?|como (?:se chama|chama) (?:a )?(?:minha|nossa) empresa(?: de teste)?)$/.test(c)){plan.push({type:'company'});continue;}
  if(/^(?:(?:qual (?:e )?|mostre |consulte |informe |diga |me diga )?(?:o |meu |nosso )?saldo(?: atual)?(?: (?:do|de|no|em) (?:meu |nosso |o )?caixa| (?:do|da) (?:meu |minha |nosso |nossa )?empresa| (?:do|de) (?:meu |nosso )?financeiro)?(?: (?:da minha empresa|da nossa empresa|da empresa|empresarial|pessoal))?|quanto (?:eu )?(?:tenho|temos|ha|tem) (?:no|em) (?:meu |nosso )?caixa(?: (?:da minha empresa|da nossa empresa|da empresa|empresarial|pessoal))?)$/.test(c)){
   plan.push({type:'balance',scope:/\bpessoal\b/.test(c)?'finance':/\b(?:empresa|empresarial)\b/.test(c)?'business':'',clause:c});continue;
  }
  if(/^(?:(?:qual (?:e )?o |mostre |consulte |informe )?(?:meu |nosso |o )?(?:saldo (?:atual )?(?:do|de) )?estoque(?: atual| da minha empresa| empresarial)?|quanto (?:tenho|temos) (?:no|em) (?:meu )?estoque)$/.test(c)){plan.push({type:'stock'});continue;}
  if(/^(?:(?:quais (?:sao )?(?:os |meus |nossos )?|mostre (?:os |meus )?|tenho (?:algum |alguns )?)(?:compromissos?|reunioes?|lembretes?)(?: (?:de |para )?(?:hoje|amanha))?|(?:mostre |consulte |qual (?:e )?)?(?:a |minha |nossa )?agenda(?: (?:de |para )?(?:hoje|amanha))?|o que (?:tenho|temos) (?:na agenda|agendado)(?: (?:para )?(?:hoje|amanha))?)$/.test(c)){plan.push({type:'agenda',day:/\bamanha\b/.test(c)?'tomorrow':'today',reminders:/\blembretes?\b/.test(c)});continue;}
  return null;
 }
 return plan.length?plan:null;
}
async function aliviReadAnswer(plan,q,history,g){
 const account=uid,current=()=>!!account&&account===uid&&g===generation;
 const needsCompany=plan.some(x=>x.type==='company'||x.type==='balance');
 const needsManagement=plan.some(x=>x.type!=='company');
 // Company and management queries run in parallel; never borrow numbers from chat history.
 const [mem]=await Promise.all([needsCompany?readMemories(10000).then(rows=>({rows}),()=>({error:true})):Promise.resolve({rows:[]}),needsManagement?syncManagement():Promise.resolve()]);
 if(!current())return '';
 const synced=$('management-sync').textContent.startsWith('Sincronizado')&&!Object.keys(pending).length;
 const company=mem.error?'':aliviConfirmedCompany(mem.rows);
 const lines=[];const today=localDay();
 for(const item of plan){
  if(item.type==='company'){lines.push(mem.error?'Não consegui consultar sua memória no servidor.':company?'O nome registrado na sua memória é '+company+'.':'Não encontrei um único nome de empresa confirmado na sua memória.');continue;}
  if(!synced){lines.push('Não consegui confirmar '+(item.type==='balance'?'o saldo financeiro':item.type==='stock'?'o estoque':'a agenda')+' no servidor. Confira a sincronização e tente novamente.');continue;}
  if(item.type==='balance'){
   const k=item.scope||aliviBookScope(item.clause,history);if(!k){lines.push('Você quer o saldo do caixa pessoal ou empresarial?');continue;}
   const entries=ledger[k].filter(r=>r.date<=today&&r.status!=='pending');
   const balance=entries.reduce((n,r)=>n+(r.kind==='expense'?-r.amount:r.amount),0);
   lines.push('Saldo atual do caixa '+(k==='business'?(company?'da '+company:'empresarial'):'pessoal')+': '+money(balance)+'. '+(entries.length?'Conforme os lançamentos sincronizados até '+agendaDateLabel(today)+'.':'Nenhum lançamento liquidado registrado até hoje.'));continue;
  }
  if(item.type==='stock'){
   const totals=new Map();for(const r of ledger.stock.filter(r=>r.date<=today)){const key=AliviReports.stockKey(r.title),old=totals.get(key)||{title:AliviReports.stockTitle(r.title),n:0};old.n+=(r.kind==='in'?1:-1)*r.amount;totals.set(key,old);}
   lines.push('Estoque registrado até '+agendaDateLabel(today)+':\n'+(totals.size?[...totals.values()].sort((a,b)=>a.title.localeCompare(b.title)).map(r=>r.title+': '+kilos(r.n)+(r.n<0?' (saldo negativo: conferir)':'')).join('\n'):'Nenhum movimento de estoque registrado.'));continue;
  }
  if(item.type==='agenda'){
   const day=item.day==='tomorrow'?agendaDay(1):today;
   const rows=agenda.filter(r=>!r.done&&(r.daily?r.date<=day:r.date===day)&&(item.reminders?(r.reminder&&!r.parentId||r.silentReminder):!r.parentId)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
   lines.push((item.reminders?'Lembretes':'Agenda')+' de '+agendaDateLabel(day)+':\n'+(rows.length?rows.map(r=>(r.time||'Sem horário')+' — '+r.title+(r.notify===false?' (sem aviso)':'')).join('\n'):'Nenhum registro pendente para este dia.'));continue;
  }
 }
 return lines.join('\n\n');
}
function aliviBookScope(q,history=[],books=ledger){
 const scope=s=>{const n=agendaNorm(s);return /\b(?:pessoal|minha conta pessoal|meu caixa pessoal)\b/.test(n)?'finance':/\b(?:empresa|empresarial|negocio|negocios)\b/.test(n)?'business':'';};
 const direct=scope(q);if(direct)return direct;
 // Não assumir empresa pelo nome de uma memória; só por comando de gestão recente.
 for(const m of [...history].reverse()){if(m.role!=='user')continue;const t=agendaNorm(reminderRequestText(m.text));if(!/\b(?:estoque|kg|quilos?|gramas?)\b/.test(t)&&/^(?:registre|registrar|lance|adicione|cadastre|gastei|recebi|saldo inicial|relatorio|mostre|apresente|detalhe)\b/.test(t)&&/\b(?:saldo|caixa|despesa|receita|financeiro|entrada|saida|gasto)\b/.test(t)){const k=scope(t);if(k)return k;}}
 const f=books.finance?.length>0,b=books.business?.length>0;return f!==b?(f?'finance':'business'):'';
}
function aliviNaturalLedger(q,history=[]){
 const t=reminderRequestText(q).replace(/[.!?]+$/,'').trim(),n=agendaNorm(t);let m;
 if(/\b(?:nao|nunca)\s+(?:registre|lance|cadastre|adicione|salve)\b/.test(n)||memoryFact(t))return null;
 const lead=/^(?:(?:registre|registrar|lance|lançar|lancar|cadastre|cadastrar|adicione|adicionar|anote|anotar|salve|salvar|inclua|incluir)\s+(?:(?:um|uma|o|a)\s+)?)/iu;
 const raw=t.replace(lead,'');const command=raw!==t||/^(?:gastei|recebi|paguei|produzi|vendi|saldo inicial)\b/.test(n);
 if(!command)return null;
 // Formatos antigos continuam disponíveis pelo interpretador anterior.
 if(/^(?:conta a (?:pagar|receber))\b/.test(agendaNorm(raw)))return null;
 const cleanTitle=s=>s.replace(/\s+/g,' ').replace(/^[\s,;:.–-]+|[\s,;:.–-]+$/g,'').trim();
 if((m=raw.match(/^(entrada|sa[íi]da)(?:\s+de\s+estoque)?\s+de\s+([\d.,]+)\s*(kg|quilos?|quilogramas?|g|gramas?)\s+de\s+(.+)$/iu))||(m=raw.match(/^(produzi)\s+([\d.,]+)\s*(kg|quilos?|quilogramas?|g|gramas?)\s+de\s+(.+)$/iu))){
  const kind=/sa[íi]da/iu.test(m[1])?'out':'in',factor=/^(?:g|gramas?)$/iu.test(m[3])?1:1000;
  const amount=/^\d+(?:[,.]\d{1,3})?$/.test(m[2])?Math.round(Number(m[2].replace(',','.'))*factor):NaN;
  let detail=AliviReports.stockTitle(m[4]);
  if(/\bontem\b/iu.test(detail))detail=detail.replace(/\bontem\b/iu,agendaDay(-1));
  const v=agendaTimeDate(detail),title=AliviReports.stockTitle(cleanTitle(v.title||''));return {k:'stock',kind,amount,title,date:v.date||localDay(),error:v.error||v.time?'Confira a data do estoque.':''};
 }
 if(/^(?:entrada|saida|produzi)\b/.test(agendaNorm(raw))&&/\b(?:kg|quilos?|quilogramas?|gramas?|estoque)\b/.test(agendaNorm(raw)))return {error:'Não consegui identificar a quantidade ou o material do estoque. Nada foi registrado.'};
 if((m=raw.match(/^(saldo inicial|entrada|receita|despesa|sa[íi]da|gastei|recebi|paguei)(?:\s+(pessoal|empresarial))?\s*(?:de\s+)?(?:R\$\s*)?([\d.,]+)(?:\s+reais)?(?=\s|$)\s*(.*)$/iu))){
  const kind=/saldo inicial/iu.test(m[1])?'opening':/despesa|sa[íi]da|gastei|paguei/iu.test(m[1])?'expense':'income';
  const k=aliviBookScope(q,history)||(/^(?:gastei|recebi|paguei)\b/.test(n)&&!ledger.business.length?'finance':'');if(!k)return {error:'Informe se este lançamento é pessoal ou empresarial. Repita o comando incluindo essa informação. Nenhum valor foi registrado.'};
  const amount=parseBRMoney(m[3]);let detail=m[4];const account=/\b(?:em dinheiro|em esp[eé]cie|no caixa)\b/iu.test(detail)?'Caixa':/\b(?:via pix|por pix)\b/iu.test(detail)?'Pix':'Sem conta';
  detail=detail.replace(/\b(?:recebid[ao]|pag[ao])\s*(?=hoje|ontem|em dinheiro|via pix|por pix|$)/giu,'').replace(/\b(?:em dinheiro|em esp[eé]cie|via pix|por pix)\b/giu,'').replace(/\bontem\b/iu,agendaDay(-1));
  if(kind==='opening')detail=detail.replace(/\bno caixa(?:\s+da\s+minha\s+empresa(?:\s+de\s+teste)?)?/iu,'');
  const v=agendaTimeDate(detail);const title=kind==='opening'?'Saldo inicial':cleanTitle((v.title||'').replace(/^(?:referente\s+(?:[àa]s?|ao|aos)|em|de|com|para)\s+/iu,''));
  if(/\b(?:a pagar|a receber|pendente|vencimento|vence)\b/.test(n))return {error:'Para contas pendentes informe o vencimento usando “Registre conta a pagar empresarial de R$ 100 em fornecedor amanhã” (ou pessoal / a receber). Nenhum lançamento foi alterado.'};
  return {k,kind,amount,title,date:v.date||localDay(),account:kind==='opening'&&account==='Sem conta'?'Caixa':account,status:'paid',error:v.error||v.time?'Confira a data do lançamento.':''};
 }
 if(/^(?:saldo inicial|entrada|saida|receita|despesa|gastei|recebi|paguei|produzi)\b/.test(agendaNorm(raw)))return {error:'Não consegui identificar valor, unidade ou descrição. Informe o lançamento novamente; nada foi registrado.'};
 return null;
}
function aliviSaveNaturalLedger(v){
 if(v.error)return v.error;const {k,kind,amount,date,account,status}=v;const title=k==='stock'?AliviReports.stockTitle(v.title):v.title;const row={id:crypto.randomUUID(),kind,amount,title,date,...(k==='stock'?{}:{account,status})};
 if(!validEntry(k,row))return 'Lançamento inválido. Confira descrição, data e valor. Nada foi registrado.';
 if(kind==='opening'&&ledger[k].some(r=>r.kind==='opening'&&(r.account||'Sem conta')===account))return 'Já existe saldo inicial para esta conta. Edite o registro no painel financeiro para evitar duplicidade.';
 if(ledger[k].some(r=>r.kind===kind&&r.amount===amount&&r.date===date&&(k==='stock'?AliviReports.stockKey(r.title)===AliviReports.stockKey(title):agendaNorm(r.title)===agendaNorm(title))&&(r.account||'Sem conta')===(account||'Sem conta')))return 'Já existe lançamento igual nesta data. Confira o painel antes de repetir.';
 return saveLedger(k,[...ledger[k],row])?'Registrado neste aparelho: '+title+' — '+(k==='stock'?kilos(amount):money(amount))+' — '+agendaDateLabel(date)+'. Sincronização pendente até confirmação no painel de alertas.':'Não consegui salvar o lançamento.';
}
function aliviAgendaIntent(q){const t=agendaNorm(reminderRequestText(q));if(memoryFact(q)||/^(?:registre|registrar|lance|cadastre|adicione)\s+(?:(?:um|uma|o|a)\s+)?(?:saldo|receita|despesa|entrada|saida|conta)\b/.test(t))return false;return /^(?:agende|agendar|marque|marcar|programe|programar|cadastre|registre|adicione)\b/.test(agendaNorm(reminderRequestText(q)))&&!/^(?:agende|agendar|marque|marcar|programe|programar|cadastre|registre|adicione)\s+(?:(?:um|uma|o|a)\s+)?(?:lembrete|aviso|notificacao)\b/.test(agendaNorm(reminderRequestText(q)))&&(/\b(?:compromisso|reuniao|consulta|tarefa|agenda|antecedencia)\b/.test(agendaNorm(reminderRequestText(q)))||/^(?:agende|agendar|marque|marcar)\b/.test(agendaNorm(reminderRequestText(q))));}
function aliviAgendaWithNotice(q,silent){
 let t=reminderRequestText(q).replace(/^(?:agende|agendar|marque|marcar|programe|programar|cadastre|registre|adicione)\s+(?:(?:um|uma|o|a)\s+)?(?:(?:compromisso|tarefa)\s*[:\-]?\s*)?/iu,'');
 let lead=0;const m=t.match(/(?:[,;]\s*|\s+e\s+|\s+)(?:me\s+)?(?:avise|lembre|notifique|avisar)\s+(?:com\s+)?(\d+)\s*(minutos?|min|horas?|h)\s+de\s+anteced[eê]ncia[.!?]*$/iu);
 if(m){lead=Number(m[1])*(/^h/iu.test(m[2])?60:1);t=t.slice(0,m.index);}else if(/\b(?:anteced[eê]ncia|me avise|me lembre|me notifique)\b/iu.test(t))return 'Informe a antecedência em minutos ou horas, por exemplo: e me avise com 30 minutos de antecedência. Nada foi agendado.';
 const v=agendaTimeDate(t),title=(v.title||'').replace(/\s+(?:para|em|no dia)\s*$/iu,'').trim();if(v.error||!v.date||!title||(!v.time&&!silent&&lead))return 'Informe título, data e horário do compromisso.';
 const task={id:crypto.randomUUID(),title,date:v.date,time:v.time,done:false,reminder:false,notify:silent?false:!v.time};
 if(!validTask(task)||lead>10080)return 'Confira o compromisso e a antecedência (até 7 dias).';
 if(agenda.some(x=>!x.done&&x.date===task.date&&x.time===task.time&&agendaNorm(x.title)===agendaNorm(task.title)))return 'Esse compromisso já está na agenda.';
 const rows=[task];let notice='';if(!silent&&v.time){const d=new Date(v.date+'T'+v.time);d.setMinutes(d.getMinutes()-lead);if(d.getTime()<=Date.now())return 'O horário do aviso já passou. Escolha outra data ou antecedência.';const child={id:crypto.randomUUID(),title:('Aviso: '+title).slice(0,160),date:reminderDay(d),time:reminderClock(d),done:false,reminder:true,daily:false,parentId:task.id,leadMinutes:lead};if(!validTask(child))return 'Horário de aviso inválido.';rows.push(child);notice=' Aviso programado para '+agendaDateLabel(child.date)+' às '+child.time+(lead?' ('+lead+' min antes).':'.');}
 return saveAgenda([...agenda,...rows])?'Registrado na agenda: '+title+' — '+agendaDateLabel(task.date)+(task.time?' às '+task.time:'')+'.'+notice+(silent?' Sem aviso externo programado.':''):'Não consegui salvar o compromisso.';
}
function aliviSearchPolicy(q){
 const t=agendaNorm(reminderRequestText(q));
 const privateQuery=/\b(?:minha|minhas|meu|meus|nossa|nosso)\b.*\b(?:empresa|memoria|agenda|estoque|caixa|prioridade|gasto|despesa|receita|saldo|compromisso|conversa|contas?|preco|financas)\b|\b(?:lembra|lembre|memoria|memorias|ultima informacao|pedi para|conversamos|guardou|salvei|registrei|nome da minha empresa|meu historico|meus dados|me avise|agende|registre|anote|memorize)\b/.test(t);
 const privateOperation=/\b(?:quanto (?:eu )?(?:gastei|recebi|vendi|paguei|produzi|tenho|dev[oê])|(?:meu|minha|meus|minhas|nosso|nossa) (?:vendas?|pagamentos?|recebimentos?|lancamentos?)|saldo da empresa)\b|^(?:vendi|vendemos|realizei|fiz|efetuei|acabei de vender|recebi|paguei|gastei|produzi|lance|registre|anote|salve|confirme|cancele|simule)\b/.test(t);
 const noSearch=/\b(?:nao (?:pesquise|busque|procure|consulte|use a internet)|sem (?:pesquisar|pesquisa|internet|buscar))\b/.test(t);
 if(privateQuery||privateOperation||noSearch)return {search:false,auto_search:false};
 const explicit=/\b(?:pesquise|pesquisar|busque|buscar|procure|consulte)\b.*\b(?:internet|web|online|noticias|fontes)\b|^(?:pesquise|busque na internet)\b/.test(t);
 const external=/\b(?:noticias|cotacao|cotacoes|dolar|euro|lme|previsao do tempo|temperatura|placar|classificacao|campeonato|brasileirao|futebol|ultimas noticias|atual presidente|eleicoes|resultado do jogo|hoje no mundo)\b/.test(t);
 const current=/\b(?:hoje|hj|agora|atual(?:mente|izado|izada)?|ultim[oa]s?|nesta semana|este mes)\b/.test(t);
 const question=/^(?:qual|quais|quanto|quantos|como|onde|quando|quem|o que|me diga|me fala|me informe|pesquise|busque|procure|consulte)\b|\?$/.test(t);
 const currentPrice=question&&current&&/\b(?:precos?|valor|quanto|custa|vale|cotacao|cotacoes)\b/.test(t);
 const publicMetal=question&&/\b(?:ouro|prata|platina|paladio|cobre|aluminio|zinco|chumbo|niquel|estanho)\b/.test(t)&&/\b(?:precos?|cotacao|cotacoes|quanto (?:custa|vale)|valor)\b/.test(t);
 return {search:explicit||$('search-web').checked||currentPrice||publicMetal,auto_search:explicit||external||currentPrice||publicMetal||(current&&/\b(?:qual|quais|como|onde|quando|quanto|quem|o que)\b/.test(t))};
}

// 3.11.21 — ponte piloto semântica. O plano da IA nunca autoriza mutações.
let coreStatusCache=null;
function aliviCoreHypothetical(q){return /\b(?:simulacao|simule|simula|simular|hipotetico|hipotetica|se eu|se fosse|caso eu|vendesse|comprasse|gastasse|nao registr(?:e|a|ar)|nao grav(?:e|a|ar)|nao lanc(?:e|a|ar)|sem registr(?:ar|o)|sem gravar|sem lancar)\b/.test(agendaNorm(reminderRequestText(q)));}
function aliviCoreScenarioCandidate(q){const t=agendaNorm(reminderRequestText(q));return aliviCoreHypothetical(q)&&/\b(?:estoque|placas?|kg|quilos?|caixa|caxa|saldo|despesa|receita|financeiro|venda|vender|vendesse|comprar|comprasse|gastar|gastasse|mercadoria|material)\b/.test(t);}

function aliviCoreCandidate(q,readPlan,reportSpec){
 const t=agendaNorm(reminderRequestText(q));
 if(!t)return false;
 if(aliviCoreHypothetical(q))return aliviCoreScenarioCandidate(q);
 if(readPlan)return false; // caminho exato existente: sem custo extra
 const query=/\?|\b(?:qual|quais|quanto|quantos|quantas|qto|qtos|qta|qtas|como se chama|me diga|me fala|me informa|me informe|me mostra|me mostre|consulte|verifique|temos|tenho)\b/.test(t);
 const domain=/\b(?:empresa|empreza|empresarial|estoque|placas?|caixa|caxa|saldo|financeiro|agenda|compromissos?|lembretes?|quilos?|kg)\b/.test(t)||(/\b(?:dinheiro|grana|mercadorias?|reuniao|firma)\b/.test(t)&&/\b(?:meu|minha|meus|minhas|nela|nele|tenho|marquei|da firma)\b/.test(t));
 if(!query||!domain)return false;
 // Relatórios explícitos individuais, agenda/lançamentos explícitos: preservar a rota antiga.
 const mixed=/\b(?:e|tambem|alem|mais)\b/.test(t)&&(/\b(?:qual|quanto|quantos|quantas|qto|qtos|nome|saldo)\b/.test(t));
 if(reportSpec&&!mixed&&/^(?:alivi\s+)?(?:relatorio|gere|gerar|faca|emita|monte|exporte|mostre|liste)\b/.test(t))return false;
 if(!mixed&&/^(?:registre|registrar|lance|cadastre|adicione|agende|marque|salve|guarde|anote|gastei|recebi|produzi|cancele|exclua|apague|reagende)\b/.test(t))return false;
 return true;
}
async function aliviCoreFetch(path,token,body){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),22000);
 try{const r=await fetch(getBase()+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal:ctl.signal,...(body?{body:JSON.stringify(body)}:{})});const data=await r.json().catch(()=>null);return {ok:r.ok,status:r.status,data};}finally{clearTimeout(timer);}
}
async function aliviCoreEnabled(token,account,g){
 if(coreStatusCache?.account===account&&coreStatusCache.g===g&&Date.now()-coreStatusCache.at<60000)return coreStatusCache.enabled;
 const r=await aliviCoreFetch('/core/status',token);
 if(account!==uid||g!==generation)throw Error('Sessão alterada');
 if(!r.ok||typeof r.data?.enabled_for_account!=='boolean')throw Error('Não foi possível conferir a disponibilidade do CORE.');
 const enabled=r.data.enabled_for_account;coreStatusCache={account,g,at:Date.now(),enabled,reasoning:Array.isArray(r.data.capabilities)&&r.data.capabilities.includes('simulation.sale.v1')};return enabled;
}
async function aliviCoreSnapshot(account,g,kind){
 const current=()=>account===uid&&g===generation;
 if(!current())throw Error('Sessão alterada');
 // Consultas estritas GET: nunca descarregar filas pendentes de gestão aqui.
 if(kind==='memory'){
  let all=[];for(let offset=0;offset<10000;offset+=100){const rows=await db('user_memory','GET','select=user_id,id,memory_key,memory_value&user_id=eq.'+encodeURIComponent(account)+'&order=updated_at.desc,id.desc&limit=100&offset='+offset);if(!current()||!Array.isArray(rows)||rows.some(r=>r.user_id!==account||typeof r.memory_value!=='string'||typeof r.memory_key!=='string'))throw Error('Memória não confirmada na conta');all.push(...rows);if(rows.length<100)return all;}throw Error('Limite de memória');
 }
 if(Object.keys(pending).length||!mgReady)throw Error('Gestão ainda não sincronizada');
 const out={finance:[],business:[],stock:[],agenda:[]};
 for(let offset=0;offset<20000;offset+=500){const rows=await db('alivi_management','GET','select=user_id,kind,record_id,payload,deleted&user_id=eq.'+encodeURIComponent(account)+'&order=kind.asc,record_id.asc&limit=500&offset='+offset);if(!current()||Object.keys(pending).length||!Array.isArray(rows)||rows.some(r=>r.user_id!==account||!kinds.includes(r.kind)||typeof r.deleted!=='boolean'||(!r.deleted&&(r.payload?.id!==r.record_id||!validManagement(r.kind,r.payload)))))throw Error('Gestão não confirmada na conta');for(const r of rows)if(!r.deleted)out[r.kind].push(r.payload);if(rows.length<500)return out;}throw Error('Limite de consulta de gestão');
}
function aliviCoreStockMatches(target,totals){
 const normalize=s=>agendaNorm(s).split(/\s+/).filter(Boolean).map(w=>w.length>3?w.replace(/s$/,''):w);
 const words=normalize(target).filter(w=>!['de','do','da','o','a','estoque','material','materiai','kg','quilo','todo','atual'].includes(w));
 return words.length?totals.filter(r=>{const keys=normalize(r.title);return words.every(w=>keys.includes(w));}):totals;
}
// Reasoning v1: integer cents/grams, one read-only snapshot, pure backend calculation.
function aliviCoreDecimal(v,scale){const neg=v<0n;const digits=(neg?-v:v).toString().padStart(scale+1,'0');return (neg?'-':'')+digits.slice(0,-scale)+'.'+digits.slice(-scale);}
function aliviCoreUnits(v,scale){if(typeof v!=='string'||v.length>34||!new RegExp('^-?(?:0|[1-9][0-9]*)(?:\\.[0-9]{1,'+scale+'})?$').test(v))throw Error('Decimal inválido');const neg=v.startsWith('-'),[whole,frac='']=(neg?v.slice(1):v).split('.');return BigInt(whole+frac.padEnd(scale,'0'))*(neg?-1n:1n);}
function aliviCoreFormat(v,scale){const [whole,frac]=aliviCoreDecimal(v,scale).split('.');return whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+frac;}
function aliviCoreSaleValid(a){return a&&a.name==='simulation.sale'&&a.scope==='business'&&a.status==='planned'&&typeof a.target==='string'&&a.target.trim()&&a.target.length<=250&&typeof a.quantity_kg==='string'&&/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,3})?$/.test(a.quantity_kg)&&typeof a.price==='string'&&/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,2})?$/.test(a.price)&&aliviCoreUnits(a.quantity_kg,3)>0n&&aliviCoreUnits(a.price,2)>0n&&['per_kg','total'].includes(a.price_basis)&&['immediate','deferred','unspecified'].includes(a.payment);}
async function aliviCoreSale(a,q,account,g,token){
 const current=()=>account===uid&&g===generation&&!Object.keys(pending).length&&mgReady;
 if(!aliviCoreScenarioCandidate(q)||!aliviCoreSaleValid(a)||!token)return 'Não consegui confirmar os parâmetros de uma simulação de venda. Nenhum lançamento foi realizado.';
 const b=await aliviCoreSnapshot(account,g,'management').catch(()=>null);
 if(account!==uid||g!==generation)throw Error('Sessão alterada');
 if(!b||!current())return 'Não consegui confirmar os saldos no servidor. Confira a sincronização antes de simular. Nenhum lançamento foi realizado.';
 const today=localDay(),entries=b.business.filter(r=>r.date<=today&&r.status!=='pending');
 if(!entries.length)return 'Não encontrei lançamentos liquidados do caixa empresarial. Confirme o saldo antes de simular. Nenhum lançamento foi realizado.';
 const cash=entries.reduce((n,r)=>n+(r.kind==='expense'?-1n:1n)*BigInt(r.amount),0n);
 const totals=new Map();for(const r of b.stock.filter(r=>r.date<=today)){const key=AliviReports.stockKey(r.title),old=totals.get(key)||{title:AliviReports.stockTitle(r.title),n:0n};old.n+=(r.kind==='in'?1n:-1n)*BigInt(r.amount);totals.set(key,old);}
 const target=agendaNorm(a.target).replace(/\b(?:meus?|minhas?|nossos?|nossas?|as|os)\b/g,' ').replace(/\s+/g,' ').trim();
 if(!target)return 'Informe qual material deseja simular. Nenhum lançamento foi realizado.';
 const matches=aliviCoreStockMatches(target,[...totals.values()]);
 if(matches.length!==1)return (matches.length?'Encontrei mais de um material correspondente. Qual deseja simular? '+matches.map(x=>x.title).join(', '):'Não encontrei esse material no estoque registrado. Confirme o nome.')+' Nenhum lançamento foi realizado.';
 const stock=matches[0].n,qty=aliviCoreUnits(a.quantity_kg,3),price=aliviCoreUnits(a.price,2);
 if(stock<0n)return 'O saldo registrado do material está negativo. Confira os movimentos antes de simular. Nenhum lançamento foi realizado.';
 if(qty>stock)return 'Estoque insuficiente para a simulação: '+aliviCoreFormat(stock,3)+' kg disponíveis, '+aliviCoreFormat(qty,3)+' kg solicitados. Nenhum lançamento foi realizado.';
 const scenario={name:a.name,scope:a.scope,target:matches[0].title,quantity_kg:a.quantity_kg,price:a.price,price_basis:a.price_basis,payment:a.payment};
 if(!current())throw Error('Sessão ou gestão alterada');
 const r=await aliviCoreFetch('/core/simulate',token,{scenario,cash_balance:aliviCoreDecimal(cash,2),stock_kg:aliviCoreDecimal(stock,3)});
 if(account!==uid||g!==generation)throw Error('Sessão alterada');
 if(!current()||localDay()!==today)return 'Os registros podem ter mudado durante a simulação. Faça uma nova consulta. Nenhum lançamento foi realizado.';
 if(!r.ok)return 'Não consegui calcular o cenário no motor de simulação agora. Nenhum lançamento foi realizado.';
 const d=r.data,revenue=a.price_basis==='per_kg'?(qty*price+500n)/1000n:price,immediate=a.payment!=='deferred',after=cash+(immediate?revenue:0n),receivable=immediate?0n:revenue;
 if(!d||d.mode!=='simulation_only'||d.executed!==false||d.snapshot_source!=='caller_supplied_unverified'||d.material!==scenario.target||d.price_basis!==a.price_basis||d.payment!==(immediate?'immediate':'deferred')||d.payment_assumed!==(a.payment==='unspecified')||aliviCoreUnits(d.quantity_kg,3)!==qty||aliviCoreUnits(d.price,2)!==price||aliviCoreUnits(d.cash_before,2)!==cash||aliviCoreUnits(d.cash_after,2)!==after||aliviCoreUnits(d.stock_before_kg,3)!==stock||aliviCoreUnits(d.stock_after_kg,3)!==stock-qty||aliviCoreUnits(d.gross_revenue,2)!==revenue||aliviCoreUnits(d.receivable,2)!==receivable)throw Error('Resultado de simulação inconsistente');
 const brl=n=>'R$ '+aliviCoreFormat(n,2),kg=n=>aliviCoreFormat(n,3).replace(/,000$/,'').replace(/(,\d*?[1-9])0+$/,'$1')+' kg';
 return ['SIMULAÇÃO DE VENDA — '+scenario.target,'Quantidade: '+kg(qty)+' | Preço: '+brl(price)+(a.price_basis==='per_kg'?' por kg':' no total'),'Receita bruta projetada: '+brl(revenue),'Caixa atual: '+brl(cash)+' → Caixa projetado: '+brl(after),'Estoque atual: '+kg(stock)+' → Estoque projetado: '+kg(stock-qty),...(!immediate?['Valor a receber: '+brl(receivable)+' (não entra no caixa agora).']:[]),a.payment==='unspecified'?'Premissa: recebimento integral à vista, pois a modalidade não foi informada.':immediate?'Recebimento integral à vista.':'Venda a prazo.', 'Base: registros consultados até '+agendaDateLabel(today)+'. Sem impostos, taxas ou despesas adicionais. Nenhum lançamento foi realizado; os saldos reais permanecem separados da projeção.'].join('\n\n');
}
async function aliviCoreExecute(plan,q,account,g,token){
 const known=new Set(['simulation.sale','memory.read','finance.balance','stock.balance','agenda.read','reminder.read','clarify','conversation.reply','finance.report','stock.report','report.pdf','web.search','memory.write','finance.write','stock.write','agenda.write','reminder.write','record.update','record.delete']);
 const actions=plan?.actions;
 if(plan?.mode!=='plan_only'||plan.executed!==false||!Array.isArray(actions)||!actions.length||actions.length>12||actions.some(a=>!a||!known.has(a.name)||(a.name==='simulation.sale'?!aliviCoreSaleValid(a):!['personal','business','unspecified'].includes(a.scope)||typeof a.target!=='string'||a.target.length>250||typeof a.period!=='string'||a.period.length>100||typeof a.question!=='string'||a.question.length>300)))throw Error('Plano semântico inválido');
 const current=()=>account===uid&&g===generation;
 if(!current())throw Error('Sessão alterada');
 const hypothetical=aliviCoreHypothetical(q);
 const sales=actions.filter(a=>a.name==='simulation.sale');
 if(sales.length){if(actions.length!==1)return 'O plano mistura uma simulação com outras solicitações. Faça a simulação de venda separadamente. Nenhum lançamento foi realizado.';return await aliviCoreSale(sales[0],q,account,g,token);}
 const needsM=actions.some(a=>a.name==='memory.read');const needsG=actions.some(a=>['finance.balance','stock.balance','agenda.read','reminder.read'].includes(a.name));
 const [m,b]=await Promise.all([needsM?aliviCoreSnapshot(account,g,'memory').catch(()=>null):null,needsG?aliviCoreSnapshot(account,g,'management').catch(()=>null):null]);
 if(!current())throw Error('Sessão alterada');
 const today=localDay(),lines=[];let unsupported=false;
 for(const a of actions){
  if(a.name==='clarify'){lines.push(a.question?'Preciso esclarecer: '+a.question:'Preciso esclarecer sua solicitação.');continue;}
  if(a.name==='memory.read'){
   if(!m){lines.push('Não consegui confirmar a memória no servidor.');continue;}
   if(/\b(?:nome|empresa|empreza)\b/.test(agendaNorm(a.target))){const c=aliviConfirmedCompany(m);lines.push(c?'Empresa: '+c+'.':'Não encontrei um único nome de empresa confirmado na memória.');}
   else{lines.push('A consulta a esse tipo de memória ainda não está integrada ao CORE piloto.');}continue;
  }
  if(!['finance.balance','stock.balance','agenda.read','reminder.read'].includes(a.name)){unsupported=true;continue;}
  if(!b){lines.push('Não consegui confirmar os registros de gestão no servidor. Confira a sincronização.');continue;}
  if(a.name==='finance.balance'){
   if(a.period&&!/^(?:hoje|atual|today|current)$/i.test(a.period)){lines.push('O CORE piloto ainda não consulta saldo financeiro por período específico.');continue;}
   let k=a.scope==='business'?'business':a.scope==='personal'?'finance':'';
   if(!k){const f=b.finance.length>0,bu=b.business.length>0;if(f!==bu)k=f?'finance':'business';}
   if(!k){lines.push('Você quer consultar o caixa pessoal ou empresarial?');continue;}
   const t=agendaNorm(a.target);if(t&&!/^(?:saldo|caixa|caxa|financeiro|saldo (?:do |de )?caixa|saldo atual|caixa empresarial|caixa pessoal|empresa|saldo da empresa|saldo financeiro)$/.test(t)){lines.push('Ainda não consigo confirmar um saldo por conta específica no CORE piloto.');continue;}
   const entries=b[k].filter(r=>r.date<=today&&r.status!=='pending');const balance=entries.reduce((n,r)=>n+(r.kind==='expense'?-r.amount:r.amount),0);
   lines.push('Saldo atual do caixa '+(k==='business'?'empresarial':'pessoal')+': '+money(balance)+'. '+(entries.length?'Registros liquidados até '+agendaDateLabel(today)+'.':'Nenhum lançamento liquidado registrado.'));continue;
  }
  if(a.name==='stock.balance'){
   if(a.scope==='personal'){lines.push('O estoque atual é um módulo único por conta, sem separação pessoal/empresarial. Não vou atribuir esse saldo a um estoque pessoal.');continue;}
   if(a.period&&!/^(?:hoje|atual|today|current)$/i.test(a.period)){lines.push('O CORE piloto ainda não consulta estoque por período específico.');continue;}
   const totals=new Map();for(const r of b.stock.filter(r=>r.date<=today)){const key=AliviReports.stockKey(r.title),old=totals.get(key)||{title:AliviReports.stockTitle(r.title),n:0};old.n+=(r.kind==='in'?1:-1)*r.amount;totals.set(key,old);}
   const matched=aliviCoreStockMatches(a.target,[...totals.values()]);lines.push('Estoque registrado nesta conta (até '+agendaDateLabel(today)+'):\n'+(matched.length?matched.map(r=>r.title+': '+kilos(r.n)+(r.n<0?' (saldo negativo: conferir)':'')).join('\n'):a.target?'Não encontrei material correspondente a '+a.target+'.':'Nenhum movimento registrado.'));continue;
  }
  const p=agendaNorm(a.period);if(p&&!['hoje','amanha','today','tomorrow'].includes(p)){lines.push('Qual dia deseja consultar na agenda? O piloto aceita hoje ou amanhã.');continue;}
  if(a.target){lines.push('O CORE piloto ainda não filtra agenda por assunto.');continue;}
  const day=['amanha','tomorrow'].includes(p)?agendaDay(1):today;const rem=a.name==='reminder.read';const rows=b.agenda.filter(r=>!r.done&&(r.daily?r.date<=day:r.date===day)&&(rem?(r.reminder&&!r.parentId||r.silentReminder):!r.parentId)).sort((x,y)=>(x.time||'99:99').localeCompare(y.time||'99:99'));
  lines.push((rem?'Lembretes':'Agenda')+' de '+agendaDateLabel(day)+':\n'+(rows.length?rows.map(r=>(r.time||'Sem horário')+' — '+r.title).join('\n'):'Nenhum registro pendente.'));
 }
 if(hypothetical)lines.push('Nenhum lançamento foi realizado. Não consegui montar um cenário de venda suportado; os valores acima, se apresentados, são os saldos atuais, não simulados. Informe material, quantidade em kg, preço por kg ou total e condição de pagamento.');
 else if(unsupported)lines.push('Parte do pedido ainda não é executada pelo CORE piloto. Nenhuma gravação de gestão, pesquisa ou exportação foi realizada por ele.');
 return [...new Set(lines)].join('\n\n')||'Não consegui confirmar uma consulta suportada pelo CORE piloto. Nenhum registro de gestão foi alterado.';
}
async function aliviCoreTry(q,history,token,g,readPlan,reportSpec){
 if(!aliviCoreCandidate(q,readPlan,reportSpec))return null;
 const account=uid;
 try{if(!await aliviCoreEnabled(token,account,g))return aliviCoreScenarioCandidate(q)?'A simulação não está habilitada para esta conta. Nenhum lançamento foi realizado.':null;
  if(q.length>4000)return 'Pedido longo demais para o CORE piloto. Nenhum registro de gestão foi alterado.';
  const ctx=history.filter(m=>['user','assistant'].includes(m.role)&&typeof m.text==='string'&&m.text.trim()).slice(-6).map(m=>({role:m.role,text:m.text.slice(0,1000)}));
  const reasoning=aliviCoreScenarioCandidate(q)&&coreStatusCache?.reasoning===true;
  const r=await aliviCoreFetch('/core/plan',token,{message:q,history:ctx,...(reasoning?{reasoning:true}:{})});
  if(account!==uid||g!==generation)throw Error('Sessão alterada');
  if(!r.ok)return r.status===429?'Limite de testes do CORE atingido. Nenhum registro de gestão foi alterado.':'O CORE não conseguiu interpretar esta consulta agora. Nenhum registro de gestão foi alterado.';
  return await aliviCoreExecute(r.data,q,account,g,token);
 }catch(e){if(account!==uid||g!==generation)throw e;return 'Não consegui confirmar a interpretação pelo CORE. Tente novamente. Nenhum registro de gestão foi alterado.';}
}

// ACTION piloto 3.11.21: prévia validada e confirmação explícita, com dupla barreira remota.
function aliviActionPilot(account){return account==='14295e83-9abe-47ea-9cf4-cfdcd956fd39';}
function aliviActionKey(account){return 'alivi-action-draft-v1:'+account;}
function aliviActionIdValid(id){return typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)&&id!=='00000000-0000-0000-0000-000000000000';}
function aliviActionRef(account){const id=localStorage.getItem(aliviActionKey(account));if(id===null)return null;if(!aliviActionIdValid(id))throw Error('Referência local inválida');return id;}
function aliviActionCommand(q){const t=agendaNorm(q).replace(/^alivi[,!\s]+/,'').replace(/[.!?]+$/,'').trim();if(/^(?:consultar|consulte|recuperar|recupere|mostrar|mostre) (?:a )?(?:operacao|venda|rascunho) pendente$/.test(t))return 'get';if(/^(?:cancelar|cancele) (?:a |o )?(?:operacao|venda|rascunho) pendente$/.test(t))return 'cancel';if(/^(?:confirmar|confirme|executar|execute|autorizar|autorize) (?:a |o )?(?:operacao|venda|rascunho) pendente$/.test(t))return 'confirm';if(/^(?:detalhes da operacao pendente|detalhes tecnicos da operacao)$/.test(t))return 'details';return null;}
function aliviActionFutureIntent(q){
 const t=agendaNorm(reminderRequestText(q));
 return !aliviCoreHypothetical(q)&&/^(?:(?:eu )?(?:vou|pretendo|planejo|desejo|estou pensando em|penso em|estou planejando) )?vender\b/.test(t)&&!/\b(?:nao quero|nao vou|nao pretendo)\b/.test(t);
}
// The local filter only selects a planning route; the server classifies the intent.
// No natural-language candidate grants confirmation or permission to write.
function aliviActionCandidate(q){
 const t=agendaNorm(reminderRequestText(q));
 if(aliviCoreHypothetical(q)||/^(?:me (?:lembre|lembra|avise|avisa)|memorize|memoriza|guarde|lembre-se)\b/.test(t)||/\b(?:nao quero registrar|nao quero gravar|nao quero lancar|na memoria)\b/.test(t))return false;
 const sale=/\b(?:vendi|vendemos|comercializei|comercializamos|venda|vendido|vendida|vendas)\b/.test(t);
 const record=/\b(?:registre|registra|registrar|lance|lanca|lancar|anote|anota|salve|salva|cadastre|dar baixa)\b/.test(t);
 const query=/^(?:quanto|quantos|quantas|qto|qtos|qual|quais|como|quando|me diga|me fala|me informe|mostre|liste|relatorio)\b/.test(t);
 const completed=/\b(?:vendi|vendemos|comercializei|comercializamos)\b|\b(?:realizei|realizamos|fiz|fizemos|efetuei|efetuamos|conclui|concluimos|fechei|fechamos) (?:a |essa |esta |uma )?venda\b|\bvenda (?:foi |ja foi |ja )?(?:realizada|concluida|efetuada|fechada)\b|\bvenda de [^.!?;]{1,80} (?:concluida|realizada|efetuada|fechada)\b|\bacabei de vender\b/.test(t);
 const delivery=/\b(?:despachei|entreguei|sa[oí]ram|sairam|dei saida|negocio fechado)\b/.test(t)&&/\b(?:pix)\b/.test(t)&&/\b(?:kg|quilos?|quilogramas?|mercadoria|material|estoque)\b/.test(t);
 return (sale&&record)||(!query&&(completed||delivery));
}
const aliviActionViewState=new Map();
// Only associate a control panel with the answer that handled its actual operation.
// Never infer the association from conversation text or persist it across sessions.
let aliviActionControlAnchor=null;
function aliviActionAnchorMatches(anchor,account,g,id,visible){
 const last=visible.at(-1);
 return !!anchor&&anchor.account===account&&anchor.g===g&&anchor.id===id&&last?.role==='assistant'&&last.id===anchor.messageId;
}
function aliviActionViewKey(account,id,g){return account+':'+id+':'+g;}
function aliviActionButtons(status){return status==='pending'?[['Consultar operação','Consultar operação pendente'],['Revisar e confirmar','Confirmar venda pendente'],['Cancelar rascunho','Cancelar rascunho pendente'],['Detalhes técnicos','Detalhes técnicos da operação']]:[['Consultar operação','Consultar operação pendente'],['Detalhes técnicos','Detalhes técnicos da operação']];}
function aliviActionCompatible(version){return ['2.10.8','2.10.9','2.10.10'].includes(version);}
function aliviActionChecked(d,id,mode='draft_only'){
 if(!d||d.mode!==mode||(mode==='confirmation'&&(d.status!=='confirmed'||typeof d.replayed!=='boolean'))||d.id!==id||!['pending','cancelled','expired','confirmed'].includes(d.status)||d.can_execute!==false||d.executed!==(d.status==='confirmed'))throw Error('Resposta de rascunho inválida');
 const p=d.proposal,integer=Number.isSafeInteger;
 if(!p||Object.keys(p).sort().join(',')!=='cash_before,cents,day,grams,material,payment,stock_before'||p.payment!=='pix'||typeof p.material!=='string'||!p.material.trim()||p.material.length>130||!/^\d{4}-\d{2}-\d{2}$/.test(p.day)||!validDay(p.day)||!['grams','cents','stock_before','cash_before'].every(k=>integer(p[k]))||p.grams<1||p.cents<1||p.grams>999999999000||p.cents>999999999000||p.stock_before<p.grams||!integer(p.cash_before+p.cents)||d.cash_after_cents!==p.cash_before+p.cents||d.stock_after_grams!==p.stock_before-p.grams)throw Error('Valores da prévia não conferem');
 const a=Date.parse(d.created_at),b=Date.parse(d.expires_at);if(typeof d.created_at!=='string'||typeof d.expires_at!=='string'||!Number.isFinite(a)||!Number.isFinite(b)||b-a!==600000)throw Error('Validade não conferida');
 if(d.status==='confirmed'){const r=d.receipt;if(!r||r.status!=='committed_in_transaction'||r.id!=='action-'+id||r.cash_after!==d.cash_after_cents||r.stock_after!==d.stock_after_grams||!Number.isFinite(Date.parse(d.confirmed_at))||Date.parse(d.confirmed_at)<a)throw Error('Comprovante inválido');}
 else if('receipt'in d||'confirmed_at'in d)throw Error('Comprovante inesperado');
 return d;
}
function aliviActionText(d,details=false){
 const p=d.proposal,brl=n=>'R$ '+aliviCoreFormat(BigInt(n),2),kg=n=>aliviCoreFormat(BigInt(n),3).replace(/,000$/,'').replace(/(,\d*?[1-9])0+$/,'$1')+' kg';
 const material=AliviReports.stockTitle(p.material.replace(/\s+(?:no|do|para o)\s+estoque\s+da\s+Comercial Horizonte\s*[.!?]*$/iu,''))||p.material;
 const head=d.status==='pending'?'Preparei sua venda. Confira antes de confirmar:':d.status==='confirmed'?'Venda registrada com sucesso.':d.status==='cancelled'?'Venda cancelada.':'O prazo para confirmar esta venda terminou.';
 const lines=[head,'Material: '+material,'Quantidade: '+kg(p.grams),'Recebimento via Pix: '+brl(p.cents)];
 if(d.status==='pending'||d.status==='confirmed')lines.push((d.status==='pending'?'Caixa previsto: ':'Caixa após a venda: ')+brl(p.cash_before)+' → '+brl(d.cash_after_cents),(d.status==='pending'?'Estoque previsto: ':'Estoque após a venda: ')+kg(p.stock_before)+' → '+kg(d.stock_after_grams),'Data da operação: '+agendaDateLabel(p.day));
 if(d.status==='pending')lines.push('Nada foi lançado ainda. Use Revisar e confirmar ou Cancelar rascunho. A prévia vale por até 10 minutos.');
 else if(d.status==='confirmed')lines.push('Comprovante da operação registrada. Os saldos acima são os da ocasião da venda.');
 else lines.push('Nenhum lançamento foi realizado por este rascunho.');
 if(details)lines.push('Detalhes técnicos solicitados:','Referência: '+d.id,'Material original: '+p.material,'Criado: '+d.created_at,'Validade: '+d.expires_at,...(d.status==='confirmed'?['Confirmado: '+d.confirmed_at]:[]));
 return lines.join('\n\n');
}
const ALIVI_SALE_CLARIFY='Você já realizou a venda e recebeu o Pix, ou deseja apenas planejar a venda? Se já recebeu, informe que a venda foi realizada. Se ainda não recebeu, posso simular os valores. Nenhum lançamento foi realizado.';
function aliviActionContinuation(q,history){
 const t=agendaNorm(reminderRequestText(q)).replace(/[.!?]+$/,'').trim();
 const prev=history.at(-1), request=history.at(-2);
 const waiting=prev?.role==='assistant'&&prev.text===ALIVI_SALE_CLARIFY&&request?.role==='user'&&aliviActionFutureIntent(request.text);
 const saleDone=/\b(?:realizei|realizamos|fiz|fizemos|conclui|concluimos|efetuei|efetuamos) (?:a |essa |esta |uma )?venda\b|\b(?:venda (?:foi |ja foi |ja )?(?:realizada|concluida|efetuada)|vendi|vendemos)\b/.test(t);
 const pixDone=/\b(?:recebi|recebemos) (?:o |um |via |por |em |pelo )?pix\b|\bpix (?:ja )?(?:foi )?recebido\b/.test(t);
 const affirmative=/^(?:sim[,; ]+)?(?:eu )?(?:ja )?(?:(?:realizei|realizamos|fiz|fizemos|conclui|concluimos|efetuei|efetuamos) (?:a |essa |esta )?venda|(?:a )?venda (?:foi |ja foi |ja )?(?:realizada|concluida|efetuada)|vendi|vendemos)(?:[,; ]+)(?:e )?(?:ja )?(?:(?:recebi|recebemos) (?:o |via |por |em |pelo )?pix|(?:o )?pix (?:ja )?(?:foi )?recebido)$/.test(t);
 const denial=/\b(?:nao|nunca|ainda nao|talvez|se|quando|pretendo|vou|amanha|depois|mas|porem)\b/.test(t);
 if(waiting){
  if((affirmative||/^(?:sim[,; ]+)?(?:eu )?(?:ja )?entreguei[,; ]+(?:e )?(?:o )?pix (?:ja )?caiu(?: integralmente)?$/.test(t))&&!denial){const original=request.text;const n=agendaNorm(reminderRequestText(original));if(!/\b(?:pix)\b/.test(n)||!/\d/.test(n)||!/\b(?:kg|quilos?|quilogramas?)\b/.test(n))return {reply:'Confirme o material, a quantidade, o preço e o recebimento via Pix em uma única mensagem. Nenhuma venda foi registrada.'};return {message:'Registre a venda já realizada e integralmente recebida via Pix. Dados informados pelo usuário no pedido imediatamente anterior: '+original+'\nConfirmação atual do usuário: '+q};}
  if(/^(?:nao|ainda nao|so |apenas |quero (?:simular|planejar)|e (?:so|apenas) )/.test(t)||aliviCoreHypothetical(q))return {reply:'Nenhuma venda foi registrada. Para simular, diga “Simule a venda” com o material, a quantidade e o preço.'};
  if(/^(?:sim|confirmo|isso|certo|ok|ja |recebi|a venda|venda|foi )\b/.test(t)||saleDone||pixDone)return {reply:'Antes de preparar a venda, preciso confirmar que ela já aconteceu e foi recebida integralmente via Pix. Nenhum lançamento foi realizado.'};
 }
 if(saleDone&&pixDone&&(!aliviActionCandidate(q)||affirmative))return {reply:'Para preparar a venda com segurança, informe material, quantidade, preço e recebimento via Pix no mesmo pedido. Nenhum lançamento foi realizado.'};
 return null;
}
// Text from the conversational model is not an execution receipt. Never display
// transactional success claims from this untrusted route (even with an old chat).
function aliviUnverifiedChatReply(reply,q,history){
 const t=agendaNorm(String(reply)).replace(/[*_`#]/g,'');
 const question=agendaNorm(reminderRequestText(q));
 // Do not inherit a financial domain for an unrelated new question. A short
 // acknowledgement may refer to the preceding request, not any old chat text.
 const domain=/\b(?:vendas?|vendi|vendemos|pix|estoque|caixa|financeir[oa]s?|lancamentos?|receitas?|despesas?|pagamentos?|recebimentos?|transac(?:ao|oes)|saldo|contas?)\b/;
 const shortFollow=/^(?:sim|ok|certo|confirmo|isso|feito|ja (?:recebi|realizei)|pode (?:registrar|confirmar|lancar))(?:[.!?, ]|$)/.test(question)&&question.length<120;
 const relevant=domain.test(question)||(shortFollow&&history.slice(-2).some(m=>domain.test(agendaNorm(String(m.text||'')))));
 // Detect affirmative mutation claims, not reporting verbs such as
 // "o ouro registrou alta", "preço atualizado" or "pesquisa realizada".
 const object='(?:vendas?|estoque|caixa|saldo|lancamentos?|receitas?|despesas?|pagamentos?|recebimentos?|transac(?:ao|oes)|contas?|financeiro|gestao)';
 const verb='(?:registrei|registramos|lancei|lancamos|gravei|gravamos|salvei|salvamos|baixei|baixamos|atualizei|atualizamos|debitei|debitamos|creditei|creditamos|liquidei|liquidamos|executei|executamos|efetivei|efetivamos|efetuei|efetuamos|conclui|concluimos|confirmei|confirmamos|processei|processamos|realizei|realizamos|adicionei|adicionamos|deduzi|deduzimos|abati|abatemos|movimentei|movimentamos)';
 const participle='(?:registrad[oa]s?|lancad[oa]s?|gravad[oa]s?|salv[oa]s?|baixad[oa]s?|atualizad[oa]s?|debitad[oa]s?|creditad[oa]s?|liquidad[oa]s?|executad[oa]s?|efetivad[oa]s?|efetuad[oa]s?|concluid[oa]s?|confirmad[oa]s?|processad[oa]s?|realizad[oa]s?|adicionad[oa]s?|deduzid[oa]s?|abatid[oa]s?|movimentad[oa]s?)';
 const personalMutation=new RegExp('\\b'+verb+'\\b[^.!?;]{0,90}\\b'+object+'\\b');
 const passive=new RegExp('\\b(?:a |o |sua |seu )?'+object+'\\b\\s+(?:(?:ja |foi |foram |esta |estao |devidamente |completamente )*)'+participle+'\\b');
 const localEffect=new RegExp('\\b'+participle+'\\b[^.!?;]{0,60}\\b(?:na sua gestao|no seu estoque|no seu caixa|na sua conta|no sistema|no banco de dados|na gestao|no financeiro)\\b');
 const successOnly=/^(?:sim[,! ]*)?(?:feito|pronto|tudo certo|sucesso|registrado|lancado|confirmado)(?:[.! ,;:]|$)/;
 const body=t;
 const firstPerson=new RegExp('\\b'+verb+'\\b');
 const bareResult=new RegExp('^\\s*(?:sim[, ]+)?(?:ja |foi |foram |esta |estao )*'+participle+'\\b');
 const blocked=body.split(/[.!?;]+/).some(c=>{
  if(!c.trim())return false;
  const reporting=/\b(?:realizei|realizamos|conclui|concluimos|executei|executamos)\s+(?:uma |a |esta )?(?:pesquisa|consulta|busca|analise)\b/.test(c);
  const researchOnly=reporting&&!/\b(?:na sua gestao|no seu estoque|no seu caixa|no sistema|no banco de dados|na gestao|no financeiro)\b/.test(c);
  return (!researchOnly&&personalMutation.test(c))||localEffect.test(c)||passive.test(c)||(relevant&&!researchOnly&&(firstPerson.test(c)||bareResult.test(c)));
 })||(relevant&&successOnly.test(body));
 if(blocked)return 'Não tenho um comprovante de execução para esta resposta. Não vou afirmar que houve lançamento ou alteração de saldo. Consulte a Gestão ou informe os dados da operação para preparar uma prévia validada.';
 if(relevant&&(aliviActionCandidate(q)||shortFollow||/\b(?:meu|minha|meus|minhas|nosso|nossa)\b/.test(question)))return 'Resposta conversacional — não comprova lançamentos nem saldos atuais.\n\n'+reply;
 return reply;
}
// Only distinguish an already committed sale by an explicit, unambiguous
// different weight. Same or missing weight retains conservative recovery.
function aliviActionDistinctWeight(q,p){
 const t=agendaNorm(reminderRequestText(q));
 if(!p||!Number.isSafeInteger(p.grams)||!aliviActionCandidate(q)||! /\bpix\b/.test(t)||! /\b(?:recebi|recebemos|recebido)\b/.test(t)||/\b(?:nao|talvez|ou|se|simule|corrija|corrigir|estorne|estorno|repetir|repita)\b/.test(t))return false;
 const matches=[...t.matchAll(/(?:^|\s)(\d+(?:[,.]\d{1,3})?)\s*(kg|quilos?|quilogramas?)\b/g)];
 if(matches.length!==1)return false;
 const grams=Number(matches[0][1].replace(',','.'))*1000;
 return Number.isSafeInteger(grams)&&grams>0&&grams!==p.grams;
}
async function aliviActionTry(q,history,token,g,view={id:null}){const account=uid,command=aliviActionCommand(q);
 const follow=!command?aliviActionContinuation(q,history):null;
 if(follow?.reply)return follow.reply;
 if(!aliviActionPilot(account)){if(command||follow?.message||aliviActionFutureIntent(q)||aliviActionCandidate(q))return 'O registro integrado de vendas ainda não está disponível nesta conta. Nenhum lançamento foi realizado por este pedido.';return null;}
 if(follow?.message)q=follow.message;
 if(!command&&!follow&&aliviActionFutureIntent(q))return ALIVI_SALE_CLARIFY;
 if(!command&&!follow&&!aliviActionCandidate(q))return null;
 const current=()=>uid===account&&generation===g;const verify=()=>{if(!current())throw Error('Sessão alterada');};let id=null,attempted=false;
 const unknown='Não consegui verificar o resultado da confirmação. Ela pode ter sido registrada. Use Consultar operação para conferir a mesma venda antes de tentar novamente.';
 try{verify();
  id=aliviActionRef(account);if(command&&!id)return 'Nenhuma operação disponível neste dispositivo.';if(command&&id)view.id=id;
  const call=async(stage,extra={})=>{verify();const r=await aliviCoreFetch('/core/action/draft/'+stage,token,{draft_id:id,...extra});verify();return r;};
  const finish=(d,{mode='draft_only',details=false,releaseConfirmed=false}={})=>{verify();const checked=aliviActionChecked(d,id,mode);view.id=id;aliviActionViewState.set(aliviActionViewKey(account,id,g),checked.status);if(aliviActionViewState.size>64)aliviActionViewState.delete(aliviActionViewState.keys().next().value);if(checked.status!=='pending'&&(checked.status!=='confirmed'||releaseConfirmed)&&aliviActionRef(account)===id)localStorage.removeItem(aliviActionKey(account));return aliviActionText(checked,details);};
  if(command==='confirm'){
   const status=await aliviCoreFetch('/core/action/status',token);verify();
   if(!status.ok||!aliviActionCompatible(status.data?.backend_version)||status.data?.preview_enabled_for_account!==true||status.data?.execution_enabled!==true||status.data?.mode!=='confirmation_route_enabled')return 'A confirmação ainda não está disponível para esta conta. Nenhuma nova venda foi enviada. Você pode consultar ou cancelar a prévia.';
   if(!mgReady||mgRunning||Object.keys(pending).length)return 'A gestão ainda está sincronizando. Confira a sincronização antes de confirmar. Nenhuma nova venda foi enviada.';
   const before=await call('get');if(!before.ok)return 'Não consegui recuperar a prévia. Consulte a operação novamente antes de confirmar. Nenhuma nova venda foi enviada.';
   const d=aliviActionChecked(before.data,id);if(d.status!=='pending')return finish(d);
   if(Date.parse(d.expires_at)<=Date.now())return 'O prazo da prévia terminou. Consulte a operação antes de preparar outra venda.';
   if(aliviActionRef(account)!==id)return 'A operação mudou neste dispositivo. Consulte novamente antes de confirmar.';
   if(!confirm(aliviActionText(d)+'\n\nATENÇÃO: ao confirmar, o recebimento e a saída de estoque serão registrados. Deseja confirmar esta venda?'))return 'Você não confirmou a venda. A prévia foi mantida; nenhuma nova venda foi enviada.';
   verify();if(aliviActionRef(account)!==id||!mgReady||mgRunning||Object.keys(pending).length||Date.parse(d.expires_at)<=Date.now())return 'A sessão, a prévia ou a sincronização mudou. Consulte novamente. Nenhuma nova venda foi enviada.';
   attempted=true;aliviActionViewState.delete(aliviActionViewKey(account,id,g));const r=await aliviCoreFetch('/core/action/confirm',token,{draft_id:id,confirm:true});verify();
   if(!r.ok)return unknown;
   const after=aliviActionChecked(r.data,id,'confirmation');
   if(Object.keys(d.proposal).some(k=>after.proposal[k]!==d.proposal[k]))throw Error('Prévia divergente');
   const text=finish(after,{mode:'confirmation'});
   // Preserve the committed reference for recovery even if chat persistence fails.
   if(!Object.keys(pending).length){try{await syncManagement();}catch{}verify();}
   const record='action-'+id, synced=ledger.business.some(x=>x.id===record)&&ledger.stock.some(x=>x.id===record);
   return text+(after.replayed?'\n\nEsta venda já estava registrada; nenhum lançamento duplicado foi criado.':'')+(synced?'':'\n\nA venda foi confirmada pelo servidor. A atualização da gestão local ainda precisa ser conferida.');
  }
  if(command){const r=await call(command==='details'?'get':command);if(r.ok)return finish(r.data,{details:command==='details'});return 'Não consegui verificar a operação. Sua referência foi mantida. Consulte novamente; nenhum novo lançamento foi enviado por esta consulta.';}
  const status=await aliviCoreFetch('/core/action/status',token);verify();if(!status.ok||status.data?.preview_enabled_for_account!==true)return 'ACTION indisponível para esta conta. Nenhuma nova venda foi enviada.';if(!mgReady||Object.keys(pending).length)return 'A gestão ainda não está sincronizada. Confira a sincronização antes de preparar a venda. Nenhum novo lançamento enviado.';
  // Recuperar primeiro; nunca criar uma nova venda automaticamente após confirmação incerta.
  if(id){const old=await call('get');if(old.ok){const checked=aliviActionChecked(old.data,id);if(checked.status==='confirmed'&&aliviActionDistinctWeight(q,checked.proposal)){if(aliviActionRef(account)!==id)return 'A referência mudou em outro dispositivo. Consulte a operação antes de continuar.';finish(checked,{releaseConfirmed:true});if(aliviActionRef(account)!==null)return 'A referência mudou. Consulte a operação antes de continuar.';id=null;}else{return 'Operação anterior recuperada — este comprovante ou prévia não corresponde a uma nova venda.\n\n'+finish(checked,{releaseConfirmed:true})+(checked.status==='pending'?'\n\nJá existe uma prévia. Consulte, confirme ou cancele antes de preparar outra venda.':'\n\nNenhuma nova venda foi preparada por esta solicitação. Se deseja registrar outra venda, envie a nova solicitação novamente.');}}else if(old.status!==422)return 'Não consegui recuperar a operação anterior. Consulte a mesma operação antes de tentar novamente.';}
  if(q.length>4000)return 'Pedido longo demais para o ACTION piloto. Nenhuma venda realizada.';
  if(!id){id=crypto.randomUUID();localStorage.setItem(aliviActionKey(account),id);if(aliviActionRef(account)!==id)throw Error('Referência não armazenada');}
  const ctx=history.filter(m=>['user','assistant'].includes(m.role)&&typeof m.text==='string'&&m.text.trim()).slice(-6).map(m=>({role:m.role,text:m.text.slice(0,1000)}));
  view.id=id;const r=await call('prepare',{message:q,history:ctx});
  if(!r.ok)return 'Não consegui preparar a venda. Nenhum novo lançamento enviado. Consulte ou reenvie a solicitação para recuperar a mesma operação.';
  if(r.data?.mode==='preview_only'&&r.data.executed===false&&r.data.can_execute===false&&['clarify','unsupported','simulation'].includes(r.data.proposal?.name)&&typeof r.data.proposal.question==='string'){return 'Não preparei uma venda. '+r.data.proposal.question.slice(0,300)+' Nenhum lançamento realizado.';}
  if(!mgReady||Object.keys(pending).length)return 'A sincronização mudou durante a preparação. Consulte a operação antes de continuar. Nenhuma nova venda foi enviada.';
  return finish(r.data);
 }catch(e){if(!current())throw e;return attempted?unknown:'Não consegui verificar a operação. Consulte novamente. Nenhuma nova confirmação foi enviada por esta solicitação.';}
}
function aliviActionRenderControls(target,visible){const account=uid,g=generation;if(!aliviActionPilot(account))return;let id;try{id=aliviActionRef(account);}catch{return;}if(!id||!aliviActionAnchorMatches(aliviActionControlAnchor,account,g,id,visible))return;
 const state=aliviActionViewState.get(aliviActionViewKey(account,id,g));const panel=document.createElement('div');panel.className='bubble alivi';const title=document.createElement('small');title.textContent='ALIVI ACTION • OPERAÇÃO PILOTO';panel.append(title,document.createTextNode(state==='confirmed'?'Venda confirmada. Consulte o comprovante da operação.':state==='pending'?'Consulte a operação ou revise os dados antes de confirmar. A autorização é conferida no servidor.':'Consulte a operação para verificar o estado atual antes de continuar.'));
 const controls=document.createElement('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:10px';
 for(const [label,cmd] of aliviActionButtons(state)){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=()=>{if(account!==uid||g!==generation||busy)return;try{if(aliviActionRef(account)!==id||!aliviActionAnchorMatches(aliviActionControlAnchor,account,g,id,visibleMessages()))return;}catch{return;}if($('message').value.trim()||aliviPendingImage){$('chat-notice').textContent='Conclua seu texto ou anexo antes de usar esta ação.';return;}$('message').value=cmd;void sendChat();};controls.append(b);}
 panel.append(controls);target.append(panel);
}

async function sendChat(){
 const attachedImage=aliviPendingImage;
 const originalQuestion=$('message').value.trim()||(attachedImage?'Descreva esta imagem em português.':'');
 const exception=attachedImage?{text:originalQuestion,silent:false}:aliviNoticeException(originalQuestion);
 const q=exception.text;const readPlan=!attachedImage?aliviReadPlan(q):null;const reportSpec=!attachedImage&&!readPlan?AliviReports.intent(q,localDay()):null;
 if(!q||!uid)return;
 if(busy){$('chat-notice').textContent='Ainda estou processando uma mensagem. Seu texto foi mantido.';return;}
 if(!attachedImage&&/^(?:alivi[,!\s]+)?(?:quero|gostaria de|preciso|pode|abra|abrir|vou)?\s*(?:enviar|mandar|registrar|fazer|abrir)?\s*(?:um|uma)?\s*(?:feedback|sugest[aã]o|reclama[cç][aã]o|relat[oa]r? problema)(?:\s+(?:para|à|a)\s+(?:equipe|alivi))?[.!?]?$/iu.test(q)){
  if(voiceModeOn)setVoiceMode(false);
  $('message').value='';go('feedback');await loadFeedbackMine();return;
 }
 if(voiceModeOn&&voiceDraftText()){
  clearVoiceDraftTimer();voiceRequested=false;
  try{if(rec)rec.abort()}catch{}
  voiceClearDraft();
 }
 busy=true;if(voiceModeOn)clearVoiceIdleTimer();
 const started=performance.now();
 let aiStarted=null,aiEnded=null,saveStarted=null;
 const g=generation;
 const isDaily=!attachedImage&&!reportSpec&&aliviDailyIntent(q);
 const noReminder=!attachedImage&&/^(?:nao|nunca)\s+(?:me\s+)?(?:avise|avisa|lembre|lembra|notifique|notifica|envie (?:um |uma )?(?:aviso|lembrete|notificacao))\b/.test(agendaNorm(reminderRequestText(q)));
 const isAgenda=!attachedImage&&!reportSpec&&!isDaily&&!noReminder&&aliviAgendaIntent(q);
 const isReminder=!attachedImage&&!reportSpec&&!isDaily&&!noReminder&&!isAgenda&&isReminderIntent(q);
 const nameChange=(!attachedImage&&!reportSpec&&!isDaily&&!isReminder)?aliviNameCommand(q):null;
 const memoryChange=(!attachedImage&&!reportSpec&&!isDaily&&!isReminder&&!nameChange)?aliviMemoryCorrection(q):null;
 $('send').disabled=true;$('chat-notice').textContent=attachedImage?'Analisando a imagem com segurança...':isReminder?'Conferindo lembrete e sincronização...':'Consultando ALIVI...';
 let questionRecorded=false;
 try{
  // A sincronização não pode descartar silenciosamente um pedido de envio.
  if(syncing){
   $('chat-notice').textContent='Mensagem recebida. Finalizando a sincronização do histórico...';
   const deadline=Date.now()+15000;
   while(syncing&&g===generation&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,100));
   if(g!==generation)return;
   if(syncing)throw Error('Sincronização ainda em andamento. Seu texto foi mantido; toque em Enviar novamente');
   $('chat-notice').textContent=attachedImage?'Analisando a imagem com segurança...':'Consultando ALIVI...';
  }
  if(attachedImage)$('alivi-image-label').textContent=attachedImage.name+' • enviando para análise...';
  const token=await getToken();if(!token)throw Error('Sua sessão expirou. Entre novamente.');
  if(g!==generation)return;
  const project=activeProject;
  const imageAnswer=attachedImage?await aliviAnalyzeImage(attachedImage,q,token):null;
  if(g!==generation)return;
  const localHistory=visibleMessages().slice(-40).map(m=>({role:m.role,text:m.text.slice(0,1500)}));const history=$('memory-only').checked?[]:localHistory.slice(-20);
  const listCommand=attachedImage?null:aliviListIntent(q,history);
  const actionView={id:null};
  const actionReply=attachedImage||listCommand?null:await aliviActionTry(originalQuestion,history,token,g,actionView);
  if(g!==generation)return;
  const coreReply=actionReply!==null?actionReply:attachedImage||listCommand||(isDaily&&!aliviCoreScenarioCandidate(originalQuestion))?null:await aliviCoreTry(originalQuestion,history,token,g,readPlan,reportSpec);
  if(g!==generation)return;
  // Comandos explícitos e lembretes não precisam baixar a memória duas vezes.
  const naturalLedger=!attachedImage&&!reportSpec&&!isReminder&&!isAgenda?aliviNaturalLedger(q,localHistory):null;
  let fact=(listCommand||coreReply!==null||reportSpec||noReminder||isReminder||isAgenda||naturalLedger||attachedImage||nameChange||memoryChange)?'':memoryFact(reminderCleanVoiceLead(q));
  if(!listCommand&&coreReply===null&&!fact&&!reportSpec&&!noReminder&&!isReminder&&!attachedImage&&!nameChange&&!memoryChange&&/^(?:guarde|salve|registre|memorize|anote) (?:isso|essa informacao|esse detalhe)(?: (?:na|em) (?:minha |sua )?memoria)?[.!?]*$/.test(agendaNorm(reminderRequestText(q)))){const prev=[...visibleMessages()].reverse().find(m=>m.role==='user');if(prev&&prev.text.length<=1000&&!isReminderIntent(prev.text)&&!aliviNeedsManagement(prev.text)&&!AliviReports.intent(prev.text,localDay())){if(confirm('Salvar esta mensagem anterior na memória?\n\n'+prev.text))fact=prev.text;}}
  const listMemory=!listCommand&&!isReminder&&!attachedImage&&!fact&&!nameChange&&!memoryChange&&/\b(?:mostre|liste|exiba|consulte|quais)\b[\s\S]*\bmem[oó]rias?\b[\s\S]*\b(?:salvas?|permanentes?)\b/iu.test(q);
  let memory=[];
  // Pré-leitura paralela; a rejeição é tratada mesmo se uma ação local responder.
  const memoryJob=(!listCommand&&coreReply===null&&!reportSpec&&!isDaily&&!isReminder&&!isAgenda&&!naturalLedger&&!attachedImage&&!fact&&!listMemory&&!nameChange&&!memoryChange)?readChatMemories().then(rows=>({rows}),error=>({error})):null;
  if(g!==generation)return;
  const user=stamp({role:'user',text:attachedImage?'[Imagem analisada; arquivo não armazenado]\n'+originalQuestion:originalQuestion});
  try{
   await db('chat_messages','POST','on_conflict=id',{id:user.id,role:user.role,content:originalQuestion,created_at:user.created_at});
  }catch(e){if(!isReminder)throw e;}
  if(g!==generation)return;
  if($('message').value.trim()===originalQuestion)$('message').value='';
  associate(user,project);messages.push(user);maybeTitleNewChat(project,q);chatSave();questionRecorded=true;
  let memoryStatus='',directReply=imageAnswer?.reply||'',receipt='',pdfText='';
  if(listCommand){try{directReply=await aliviListExecute(listCommand,g);}catch(e){if(g!==generation)return;directReply="Não consegui confirmar a operação da lista no banco. Consulte a lista antes de tentar novamente. "+e.message;}}
  else if(coreReply!==null){directReply=coreReply;}
  else if(reportSpec){
   if(reportSpec.error)directReply=reportSpec.error;
   else if(reportSpec.previous){const last=[...visibleMessages()].reverse().find(m=>m.role==='assistant'&&AliviReports.parse(m.text));if(last){directReply=last.text;pdfText=last.text;receipt='Relatório';}else directReply='Solicite primeiro um relatório de fluxo de caixa, despesas ou estoque e depois peça para gerar em PDF.';}
   else{await syncManagement();if(g!==generation)return;const k=reportSpec.kind==='auto'?aliviBookScope(q,localHistory):reportSpec.kind;if(!k)directReply='Você deseja o relatório financeiro pessoal ou empresarial? Diga, por exemplo, “relatório de fluxo de caixa empresarial”.';else if(!ledger[k].length&&!$('management-sync').textContent.startsWith('Sincronizado'))directReply='Não consegui confirmar os dados do '+(k==='stock'?'estoque':'financeiro')+' no servidor. Não vou emitir um relatório zerado sem confirmação. Confira a sincronização e tente novamente.';else{const company=await aliviReportCompany(k,g);if(g!==generation)return;directReply=AliviReports.build({...reportSpec,kind:k,company},ledger,$('management-sync').textContent);if(reportSpec.pdf)pdfText=directReply;receipt='Relatório';}}
  }else if(readPlan){
   directReply=await aliviReadAnswer(readPlan,q,localHistory,g);if(g!==generation)return;
  }else if(isDaily){
   await syncManagement();
   if(g!==generation)return;
   directReply=aliviDailyText();
   try{const rows=await readChatMemories();if(g!==generation)return;const related=aliviMemoryRanking(rows,'agenda compromisso prioridade rotina tarefa lembrete financeiro',history).filter(x=>x.direct>0).slice(0,4);if(related.length)directReply+='\n\nMEMÓRIAS RELACIONADAS (não são compromissos confirmados)\n'+related.map(x=>'• '+x.m.memory_value).join('\n');}catch{if(g!==generation)return;directReply+='\nMemórias não puderam ser consultadas.';}
  }else if(!attachedImage&&/\b(?:ultima informacao|ultimo registro de memoria|ultima memoria)\b/.test(agendaNorm(q))&&/\b(?:guardar|guardou|salvou|salvar|memoria|memorizar|pedi)\b/.test(agendaNorm(q))){
   const rows=await readMemories(10000);if(g!==generation)return;const explicit=rows.filter(x=>String(x.memory_key).startsWith('explicit:'));const prior=[...localHistory].reverse().filter(m=>m.role==='user').map(m=>memoryFact(aliviNoticeException(m.text).text)).filter(Boolean)[0];const hit=prior&&explicit.find(x=>canonical(x.memory_value)===canonical(prior));directReply=hit?'A última informação que você pediu para guardar nesta conversa e que está confirmada na memória é: '+hit.memory_value:prior?'Encontrei o pedido anterior, mas não confirmei essa informação na memória salva.':explicit.length?'A memória explícita mais recente disponível é: '+explicit[0].memory_value:'Não encontrei memórias explícitas salvas.';
  }else if(!attachedImage&&/^(?:qual (?:e )?o nome (?:da|de) (?:minha|nossa) empresa(?: de teste)?|como (?:se chama|chama) (?:a )?(?:minha|nossa) empresa(?: de teste)?)[.!?]*$/.test(agendaNorm(reminderRequestText(q)))){
   const rows=await readMemories(10000);if(g!==generation)return;const matches=rows.filter(x=>String(x.memory_key).startsWith('explicit:')&&/\b(?:minha|nossa) empresa(?: de teste)? (?:se chama|chama-se|tem o nome de|e)\b/.test(agendaNorm(x.memory_value)));const names=[...new Set(matches.map(x=>x.memory_value.replace(/^.*?\bempresa(?: de teste)?\s+(?:se chama|chama-se|tem o nome de|[ée])\s+/iu,'').replace(/[.!?]+$/,'').trim()).filter(Boolean))];directReply=names.length===1?'O nome registrado na sua memória é '+names[0]+'.':names.length?'Encontrei mais de um nome de empresa salvo. Qual deles você quer consultar?':'Não encontrei um nome de empresa confirmado na sua memória.';
  }else if(noReminder){
   directReply='Não criei nenhum lembrete ou notificação. Para cancelar um lembrete existente, diga “Cancele o lembrete” seguido do título.';
  }else if(isAgenda||naturalLedger){
   await syncManagement();if(g!==generation)return;aliviSilentWrite=exception.silent;try{directReply=isAgenda?aliviAgendaWithNotice(q,exception.silent):aliviSaveNaturalLedger(aliviNaturalLedger(q,localHistory)||{error:'Não consegui confirmar o tipo de lançamento. Nada foi registrado.'});}finally{aliviSilentWrite=false;}
   if(/^Registrado/u.test(directReply)){await syncManagement();if(g!==generation)return;const synced=!Object.keys(pending).length&&$('management-sync').textContent.startsWith('Sincronizado');directReply=directReply.replace(' Sincronização pendente até confirmação no painel de alertas.','')+(synced?' Registro sincronizado.':' Registro local; sincronização não confirmada.');if(synced)receipt=isAgenda?'Agenda':naturalLedger.k==='stock'?'Estoque':'Financeiro';if(isAgenda&&!exception.silent)directReply+=' Entrega externa depende do serviço de notificações.';}
  }else if(isReminder){
   await syncManagement();
   if(g!==generation)return;
   if(exception.silent&&!/^(?:liste|mostre|consulte|cancele|cancelar|reagende|remarque)\b/.test(agendaNorm(reminderRequestText(q)))){const v=reminderTime(reminderRequestText(q));if(v.error)directReply=v.error;else{const task={id:crypto.randomUUID(),title:v.title,date:v.date,time:v.time,done:false,reminder:false,silentReminder:true,notify:false,daily:v.daily};if(!validTask(task))directReply='Confira assunto, data e hora.';else if(agenda.some(x=>!x.done&&x.date===task.date&&x.time===task.time&&agendaNorm(x.title)===agendaNorm(task.title)))directReply='Já existe um registro igual. Não alterei o aviso existente.';else if(saveAgenda([...agenda,task])){await syncManagement();directReply='Registro silencioso salvo na agenda: '+task.title+' — '+agendaDateLabel(task.date)+' às '+task.time+'. Sem agendamento de lembrete remoto; '+(pending['agenda:'+task.id]||!$('management-sync').textContent.startsWith('Sincronizado')?'sincronização não confirmada.':'sincronizado.');}else directReply='Não consegui salvar o registro.';}}else if(exception.silent){directReply='Para alterar um lembrete existente sem aviso, cancele-o pelo título e crie um novo registro silencioso. Não alterei o lembrete.';}else{directReply=await reminderCommand(q);if(/^Lembrete salvo e confirmado no banco:/u.test(directReply||''))receipt='Lembrete';}
   if(!directReply)directReply='Não consegui entender o pedido de lembrete. Diga: “Me avise de beber água daqui a 5 minutos”.';
  }else if(nameChange){
   try{directReply=await aliviSaveNameCommand(nameChange,g,uid,token);}catch(e){directReply='Não foi possível confirmar o nome: '+e.message;}
  }else if(memoryChange){
   try{directReply=await aliviCorrectMemory(memoryChange,g);}catch(e){directReply='Não foi possível confirmar a correção: '+e.message;}
  }else if(!fact&&!attachedImage&&!listMemory&&aliviNeedsManagement(q)){
   await syncManagement();
   if(g!==generation)return;
   const beforeIds=new Set(agenda.map(x=>x.id));
   if(exception.silent&&/^(?:reagende|remarque|liquide)\b/.test(agendaNorm(reminderCleanVoiceLead(q))))directReply='Para alterar avisos existentes, use o controle individual da agenda. Nenhum registro foi alterado.';
   else{aliviSilentWrite=exception.silent;try{directReply=extendedManagement(reminderRequestText(q))||managementCommand(naturalCommand(reminderRequestText(q)))||agendaCommand(reminderRequestText(q));}finally{aliviSilentWrite=false;}}
   if(directReply&&/^(?:registrado|compromisso atualizado|tarefa concluída|lançamento atualizado|conta registrada|conta liquidada)/iu.test(directReply)){
    await syncManagement();
    if(g!==generation)return;
    directReply=directReply.replace('Registrado neste aparelho:','Registrado:').replace('Registrado na agenda:','Registrado:').replace(' Sincronização pendente até confirmação no painel de alertas.','');
    if(Object.keys(pending).length||!$('management-sync').textContent.startsWith('Sincronizado'))directReply+=' (Gravação local; confirmação do servidor indisponível. Confira em Alertas.)';
    else receipt=agenda.some(x=>!beforeIds.has(x.id))||/compromisso|tarefa/u.test(directReply.toLowerCase())?'Agenda':/estoque|produzi/iu.test(q)?'Estoque':'Financeiro';
    if(exception.silent)directReply+=' Confirmação externa dispensada para este registro; avisos do servidor para vencimentos ainda dependem da integração.';
   }
  }
  if(coreReply===null&&fact){
   try{memoryStatus=await storeMemory(fact,g);directReply=memoryStatus+' Informação: '+fact;if(/^Memória salva/u.test(memoryStatus))receipt='Memória';}
   catch(e){memoryStatus='Memória não salva: '+e.message;directReply=memoryStatus;}
  }else if(!directReply&&listMemory){
   const rows=await readMemories(10000);
   directReply=rows.length?'Memórias salvas ('+rows.length+'):\n'+rows.map((r,i)=>(i+1)+'. '+r.memory_value).join('\n'):'Nenhuma memória salva.';
  }
  if(!directReply&&!attachedImage&&/^(?:registre|registrar|lance|lancar|cadastre|cadastrar|adicione|adicionar|inclua|incluir|salve|salvar|anote|anotar|crie|agende|marque|liquide|cancele|reagende|remarque|exclua|apague)\b/.test(agendaNorm(reminderRequestText(q)))&&/\b(?:saldo|caixa|receita|despesa|entrada|saida|estoque|financeiro|conta a pagar|conta a receber|agenda|compromisso|lembrete|memoria)\b/.test(agendaNorm(q)))directReply='Não consegui identificar com segurança os dados para essa operação. Nenhum registro foi confirmado. Informe o tipo, a descrição, o valor ou quantidade e a data, conforme a operação.';
  if(g!==generation)return;
  if(receipt&&exception.silent&&!reportSpec)directReply+=' Sem notificação de confirmação externa, conforme solicitado.';
  $('memory-status').textContent=memoryStatus;
  let data;
  if(directReply)data={reply:directReply,searched:false};
  else{
   if(memoryJob){const result=await memoryJob;if(g!==generation)return;if(result.error)throw result.error;memory=result.rows;}
   const memoryQuery=/^(?:e (?:isso|aquilo|sobre|quanto|como|qual)|e depois|e agora|sobre isso|e ele|e ela|e o restante)\b/i.test(agendaNorm(q))?q+' '+history.filter(m=>m.role==='user').slice(-2).map(m=>m.text).join(' '):q;
   const uniqueMemory=contextualMemories(memory,memoryQuery,history);
   aiStarted=performance.now();
   const r=await fetch(getBase()+'/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({message:aliviQuestionForAI(q),...aliviSearchPolicy(q),history,memory:['Capacidades da interface ALIVI: registros de gestão, agenda, memória e PDF são executados localmente por módulos próprios. Nesta resposta conversacional nenhuma gravação ou exportação foi confirmada: não declare que salvou, registrou, agendou ou gerou arquivos sem execução comprovada. Para dados pessoais use o contexto disponível, sem pesquisas externas irrelevantes. Não exiba IDs internos, referências técnicas ou horários de auditoria, salvo pedido explícito. Não invente pesquisa, prévia validada ou autorização de venda; use linguagem natural e concisa. Perguntas públicas novas não herdam intenção de registrar vendas do histórico. Uma pesquisa real não é um lançamento financeiro. Se o pedido for uma pesquisa, responda à pesquisa e não repita comprovantes anteriores.',...aliviIdentityMemory(uniqueMemory,aliviProfile,uid).slice(0,29)]})});
   data=await r.json().catch(()=>({}));
   if(r.ok&&typeof data.reply==='string')data.reply=aliviUnverifiedChatReply(data.reply,q,history);
   const policy=aliviSearchPolicy(q);if((!policy.search&&!policy.auto_search)||data.searched!==true){if(typeof data.reply==='string')data.reply=data.reply.replace(/(?:^|\n)\s*Pesquisa realizada em[^\n]*(?:\n[\s\S]*)?$/iu,'').trim();data.searched=false;}
   aiEnded=performance.now();
   if(!r.ok||!data.reply){const detail=typeof data.detail==='string'?data.detail:typeof data.message==='string'?data.message:'Serviço de IA temporariamente indisponível';throw Error(detail+' (HTTP '+r.status+').');}
  }
  if(g!==generation)return;
  const answer=stamp({role:'assistant',text:data.reply});
  let answerSynced=true;
  saveStarted=performance.now();
  try{await db('chat_messages','POST','on_conflict=id',{id:answer.id,role:answer.role,content:answer.text,created_at:answer.created_at})}
  catch(e){answerSynced=false;}
  if(g!==generation)return;
  associate(answer,project);messages.push(answer);lastReply=answer.text;
  aliviActionControlAnchor=actionReply!==null&&actionView.id?{account:uid,g,id:actionView.id,messageId:answer.id}:null;
  chatSave();
  if(attachedImage&&aliviPendingImage===attachedImage)aliviClearImage();
  let pdfError='';if(pdfText){try{AliviReports.download(pdfText);}catch(e){pdfError=' PDF não gerado: '+e.message;}}
  if(receipt&&!exception.silent)void aliviReceipt(receipt,answer.id,g);
  $('chat-notice').textContent=answerSynced?(data.searched?'Pesquisa realizada.':'Resposta concluída.'):'Resposta exibida; histórico ainda não sincronizado.';
  const elapsed=((performance.now()-started)/1000).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s';
  $('last-response-time').textContent='Última resposta: '+elapsed+' (sem áudio). '+aliviTimingText(started,aiStarted,aiEnded,saveStarted,performance.now());
  if(pdfError)$('chat-notice').textContent+=pdfError;
  if(voiceModeOn)void say(answer.text,false);
  if(!directReply)suggestPreference(q,memory);
 }catch(e){
  if(g===generation){
   $('chat-notice').textContent='Falha: '+e.message+' Confira a conexão e tente novamente.';
    if(attachedImage&&aliviPendingImage===attachedImage)$('alivi-image-label').textContent=attachedImage.name+' • Falha: '+e.message;
   if(!questionRecorded&&!$('message').value.trim())$('message').value=originalQuestion;
   if(voiceModeOn)voicePause('Houve uma falha. Confira a mensagem na tela e toque em Retomar para continuar.');
  }
 }finally{
  busy=false;$('send').disabled=false;
  if(g===generation)syncChat();
  if(voiceModeOn&&!voiceIdleTimer&&!voiceLoading&&!voiceDraftText()&&(!audio||audio.paused))voiceStartIdleCountdown();
 }
}
$('alivi-avatar-open').onclick=()=>{const d=$('alivi-avatar-dialog');if(!d.open)d.showModal();};$('alivi-avatar-close').onclick=()=>$('alivi-avatar-dialog').close();$('alivi-avatar-dialog').addEventListener('click',e=>{if(e.target===$('alivi-avatar-dialog'))$('alivi-avatar-dialog').close();});
$('send').onclick=sendChat;$('message').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat()}});
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
if(Recognition){
 rec=new Recognition();rec.lang='pt-BR';rec.interimResults=true;rec.continuous=false;
 rec.onstart=()=>{
  voiceStarting=false;voiceListening=true;voiceRecognitionFailed=false;voiceLastError='';
  voiceFinalTranscript=false;voiceRecognitionText='';
  voiceStatus(voiceModeOn?'🎙 Ouvindo. Pode fazer pausas; aguardo 6 segundos antes de enviar.':'🎙 Ouvindo... Pode falar.');
  voiceShowResume(false);$('mic').disabled=true;$('voice-talk').disabled=true;
 };
 rec.onresult=e=>{
  let partial='',final='';
  for(let i=0;i<e.results.length;i++){const part=e.results[i][0]?.transcript||'';partial+=part+' ';if(e.results[i].isFinal)final+=part+' '}
  if(voiceModeOn){
   if(!voiceRequested)return;
   const next=partial.trim();
   if(next&&next!==voiceCurrentTranscript){
    voiceCurrentTranscript=next;voiceRecognitionText=final.trim();voiceFinalTranscript=!!final.trim();
    voiceLastInputTime=Date.now();voiceSilenceRetries=0;clearVoiceIdleTimer();
    voiceUpdateDraft();voiceScheduleDraftSend();
    voiceStatus('🎙 Pode continuar. A ALIVI aguarda sua pausa para enviar.');
    if(isVoiceStop(voiceDraftText())||/\b(?:alivi[\s,]+)?(?:pode responder|responda agora|pode enviar)[.!?]?\s*$/iu.test(next))voiceSubmitDraft(true);
   }
  }else{$('message').value=partial.trim();if(final.trim()){voiceRecognitionText=final.trim();voiceFinalTranscript=true}}
 };
 rec.onerror=e=>{
  voiceRecognitionFailed=true;voiceStarting=false;voiceLastError=e.error||'unknown';
  const problem=({'not-allowed':'Permita o microfone nas configurações do navegador.','service-not-allowed':'Reconhecimento bloqueado pelo navegador.','audio-capture':'Microfone indisponível.','no-speech':'Não ouvi sua fala.','network':'Reconhecimento indisponível na rede.','aborted':'Escuta interrompida.'})[e.error]||'Microfone: '+e.error;
  if(voiceModeOn&&e.error==='no-speech'){
   if(!voiceDraftText())voiceSilenceRetries++;
   if(voiceSilenceRetries>2)voicePause('Não ouvi sua fala. Toque em Retomar quando quiser continuar.');
  }else if(voiceModeOn&&e.error!=='aborted')voicePause(problem+' Toque em Retomar.');
  else if(!voiceModeOn&&e.error!=='aborted')voiceStatus(problem);
 };
 rec.onend=()=>{
  voiceListening=false;voiceStarting=false;$('mic').disabled=false;$('voice-talk').disabled=false;
  const shouldProcess=voiceRequested;voiceRequested=false;
  if(!shouldProcess)return;
  if(voiceModeOn){
   // O navegador encerra sessões após silêncio: nunca enviamos aqui.
   if(voiceCurrentTranscript){
    voiceSavedTranscript=[voiceSavedTranscript,voiceCurrentTranscript].filter(Boolean).join(' ').trim();
    voiceCurrentTranscript='';voiceUpdateDraft();
   }
   if(voiceLastError&&voiceLastError!=='no-speech'&&voiceLastError!=='aborted')return;
   if(!voiceDraftText()&&voiceSilenceRetries>2){voicePause('Toque em Retomar quando quiser conversar.');return}
   if(voiceDraftText())voiceStatus('🎙 Pausa detectada. Pode continuar falando; sua mensagem ainda não foi enviada.');
   scheduleVoiceResume(350);
  }else if(!voiceRecognitionFailed)voiceStatus('Ditado concluído. Confira e envie a mensagem.');
 };
}else $('mic').title='Reconhecimento de voz indisponível neste navegador';
function startSpeechInput(automatic=false){
 if(!rec){voiceStatus('Este navegador não oferece reconhecimento de fala. Use o teclado.');return}
 if(voiceStarting||voiceListening)return;
 if(busy||syncing||voiceLoading){if(voiceModeOn)voicePause('Ainda estou respondendo. Toque em Retomar em instantes.');return}
 if(automatic&&(!voiceModeOn||document.hidden))return;
 clearVoiceTimer();stopAudio();voiceShowResume(false);
 voiceRecognitionFailed=false;voiceFinalTranscript=false;voiceRecognitionText='';voiceLastError='';voiceRequested=true;voiceStarting=true;
 // continuous melhora o Chrome no computador, mas o Android pode ignorar esta opção;
 // quando o navegador encerrar mesmo assim, onend preserva o texto e retoma a escuta.
 rec.continuous=!!voiceModeOn;
 if(!voiceModeOn)$('message').value='';
 try{rec.start()}catch(e){voiceStarting=false;voiceRequested=false;voicePause('Microfone não iniciou. Toque em Retomar: '+e.message)}
}
$('mic').onclick=()=>startSpeechInput(false);
$('repeat-voice').onclick=()=>{if(lastReply)say(lastReply,true);else voiceStatus('Ainda não há resposta para reproduzir.')};
// Botão + configurado no módulo de imagem 3.10.12.
async function aliviLeaveAccount(switching=false){
 if(!uid||remotePushSigningOut)return;
 if(busy||syncing||feedbackBusy||feedbackRec||mgRunning||aliviPrivacyCheckRunning||$('alivi-profile-save').disabled){alert('Conclua a operação em andamento e tente novamente.');return;}
 if(!confirm(switching?'Trocar de conta? Você poderá entrar com Google ou e-mail e senha da outra conta. Seus dados salvos serão preservados.':'Sair desta conta neste aparelho?'))return;
 remotePushSigningOut=true;busy=true;const button=$('clear-token');button.disabled=true;
 try{
  const token=await getToken();if(!token)throw Error('Sessão indisponível.');
  const who=uid;await queueRemotePush(async ctx=>{
   const registered=localStorage.getItem(remotePushTokenKey(who));
   if(registered||remotePushConsent(who))await unregisterRemotePush(ctx,true);
  });
  const r=await fetch(SB+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:PUB,Authorization:'Bearer '+token}});
  if(!r.ok&&r.status!==401)throw Error('Não foi possível encerrar a sessão no servidor (HTTP '+r.status+').');
  lock();$('email').value='';$('password').value='';$('search-web').checked=false;$('project-name').value='';$('desktop-search').value='';closeMobileDrawer();$('menu').hidden=true;$('auth-status').textContent=switching?'Entre com a outra conta.':'Você saiu da conta.';$('email').focus();
 }catch(e){alert('Não foi possível concluir a saída com segurança: '+e.message+' Tente novamente com internet.');}
 finally{remotePushSigningOut=false;busy=false;button.disabled=false;}
}
$('clear-token').onclick=()=>aliviLeaveAccount(false);
$('menu-switch-account').onclick=()=>aliviLeaveAccount(true);
$('profile-switch-account').onclick=()=>aliviLeaveAccount(true);
$('settings-switch-account').onclick=()=>aliviLeaveAccount(true);
$('alivi-change-password').onclick=async()=>{
 if(!uid||busy||remotePushSigningOut)return;
 $('alivi-password-dialog').showModal();
};
$('alivi-password-cancel').onclick=()=>{$('alivi-password-form').reset();$('alivi-password-dialog').close()};
$('alivi-password-dialog').addEventListener('close',()=>{$('alivi-password-form').reset();$('alivi-password-status').textContent=''});
$('alivi-password-form').onsubmit=async e=>{
 e.preventDefault();if(!uid||busy||remotePushSigningOut)return;
 const status=$('alivi-password-status'),password=$('alivi-new-password').value;
 if(password!==$('alivi-confirm-password').value){status.textContent='As senhas não coincidem.';return;}
 const who=uid,g=generation;busy=true;$('alivi-password-save').disabled=true;
 try{const current=await authRequest('token?grant_type=password',{email:aliviProfile.email,password:$('alivi-current-password').value});
 if(current.user?.id!==who||uid!==who||g!==generation)throw Error('Identidade não confirmada.');
 const r=await fetch(SB+'/auth/v1/user',{method:'PUT',headers:{apikey:PUB,Authorization:'Bearer '+current.access_token,'Content-Type':'application/json'},body:JSON.stringify({password})});
 if(!r.ok)throw Error('O servidor não aceitou a nova senha.');
 if(uid!==who||g!==generation)throw Error('Sessão alterada.');saveSession(current);$('alivi-password-form').reset();$('alivi-password-dialog').close();alert('Senha alterada. Use a nova senha no próximo acesso.');
 }catch(e){status.textContent='Não foi possível alterar: '+e.message;}finally{busy=false;$('alivi-password-save').disabled=false;}
};
$('clear-chat').onclick=async()=>{if(!uid||busy||syncing||!confirm('Apagar conversas sincronizadas em todos os aparelhos?'))return;busy=true;try{await db('chat_messages','DELETE','user_id=eq.'+encodeURIComponent(uid));messages=[];associations=Object.create(null);saveProjects();lastReply='';chatSave();stopAudio()}catch(e){alert(e.message)}finally{busy=false}};chatRender();
async function update(){await aliviCheckVersion(true);}
$('update').onclick=update;$('menu-update').onclick=update;render();if('serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})}navigator.serviceWorker?.addEventListener('controllerchange',()=>{void aliviCheckVersion()});


// Agenda local, isolated by authenticated account. No cloud schema changes.
const AGENDAKEY='alivi-mobile-agenda-v1';
let agenda=[],agendaEditing='';
function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function validDay(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v}
function validTask(t){return t&&typeof t.id==='string'&&t.id.length<=100&&typeof t.title==='string'&&t.title.trim().length>0&&t.title.length<=160&&validDay(t.date)&&typeof t.time==='string'&&(!t.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))&&typeof t.done==='boolean'}
function resetAgenda(){agenda=[];agendaEditing='';$('agenda-form').reset();$('agenda-filter').value='pending';$('agenda-list').replaceChildren();$('agenda-summary').textContent='';$('agenda-save').textContent='Adicionar';$('agenda-cancel').hidden=true}
function loadAgenda(){resetAgenda();agenda=readList(AGENDAKEY+':'+uid).filter(validTask);$('agenda-date').value=localDay()}
function saveAgenda(next){if(!uid)return false;const byId=new Map(next.map(x=>[x.id,x]));next=next.flatMap(x=>{if(!x.parentId)return [x];const parent=byId.get(x.parentId);if(!parent||parent.done||!parent.time)return [];const d=new Date(parent.date+'T'+parent.time);d.setMinutes(d.getMinutes()-(x.leadMinutes||0));return [{...x,title:('Aviso: '+parent.title).slice(0,160),date:reminderDay(d),time:reminderClock(d)}];});if(aliviSilentWrite)next=next.map(x=>agenda.some(y=>y.id===x.id)?x:{...x,notify:false});const previous=agenda,oldQueue={...pending};try{agenda=next;queueChanges('agenda',previous,next)}catch(e){agenda=previous;pending=oldQueue;alert('Não foi possível salvar a agenda: '+e.message);return false}try{localStorage.setItem(AGENDAKEY+':'+uid,JSON.stringify(next))}catch{}renderAgenda();renderAlerts();return true}
function cancelAgendaEdit(){agendaEditing='';$('agenda-form').reset();$('agenda-date').value=localDay();$('agenda-save').textContent='Adicionar';$('agenda-cancel').hidden=true}
function renderAgenda(){const list=$('agenda-list');list.replaceChildren();if(!uid)return;const today=localDay();const pending=agenda.filter(t=>!t.done);$('agenda-summary').textContent='Hoje: '+pending.filter(t=>t.date===today).length+' • Atrasadas: '+pending.filter(t=>t.date<today).length+' • Pendentes: '+pending.length;const mode=$('agenda-filter').value;const rows=agenda.filter(t=>mode==='all'||(mode==='done'?t.done:!t.done)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));if(!rows.length)list.textContent='Nenhum registro nesta seleção.';for(const t of rows){const row=document.createElement('div');row.className='item';const heading=document.createElement('b');heading.textContent=t.title;const date=document.createElement('p');date.textContent=t.date.split('-').reverse().join('/')+(t.time?' às '+t.time:'')+(t.done?' — Concluída':t.date<today?' — Atrasada':'');row.append(heading,date);for(const [label,action] of [[t.done?'Reabrir':'Concluir',()=>saveAgenda(agenda.map(x=>x.id===t.id?{...x,done:!x.done}:x))],['Editar',()=>{agendaEditing=t.id;$('agenda-title').value=t.title;$('agenda-date').value=t.date;$('agenda-time').value=t.time;$('agenda-save').textContent='Salvar edição';$('agenda-cancel').hidden=false;$('agenda-title').focus()}],['Excluir',()=>{if(confirm('Excluir este registro da agenda?')&&saveAgenda(agenda.filter(x=>x.id!==t.id))&&agendaEditing===t.id)cancelAgendaEdit()}]]){const b=document.createElement('button');b.className='secondary';b.textContent=label;b.onclick=action;row.append(b)}list.append(row)}}
$('agenda-form').onsubmit=e=>{e.preventDefault();if(!uid)return;const old=agenda.find(t=>t.id===agendaEditing);const t={...(old||{}),id:old?.id||crypto.randomUUID(),title:$('agenda-title').value.trim(),date:$('agenda-date').value,time:$('agenda-time').value,done:old?.done||false};if(!validTask(t)){alert('Confira título, data e horário.');return}if(saveAgenda(old?agenda.map(x=>x.id===old.id?t:x):[...agenda,t]))cancelAgendaEdit()};
$('agenda-cancel').onclick=cancelAgendaEdit;$('agenda-filter').onchange=renderAgenda;
$('agenda-export').onclick=()=>{if(!uid)return;const url=URL.createObjectURL(new Blob([JSON.stringify({format:AGENDAKEY,agenda},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='alivi_agenda_backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
$('agenda-import').onchange=async e=>{const file=e.target.files[0],g=generation;try{if(!file||!uid)return;if(file.size>5000000)throw Error('Arquivo muito grande');const data=JSON.parse(await file.text());if(g!==generation)return;if(data.format!==AGENDAKEY||!Array.isArray(data.agenda)||data.agenda.length>10000||!data.agenda.every(validTask)||new Set(data.agenda.map(t=>t.id)).size!==data.agenda.length)throw Error('Backup inválido');if(confirm('Substituir a agenda local pelo backup?')&&saveAgenda(data.agenda))cancelAgendaEdit()}catch(err){alert(err.message)}finally{e.target.value=''}};


// Agenda por conversa: comandos locais determinísticos, sem promessas do modelo.
function agendaDay(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function agendaDateLabel(d){return d.split('-').reverse().join('/')}
function agendaNorm(t){return t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')}
function agendaTimeDate(text){let date='',time='',rest=text.trim();let m=rest.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?|hoje|amanh[ãa])(?=\s|[.,!?;:]|$)/iu);if(m){const v=agendaNorm(m[0]);if(v==='hoje'||v==='amanha')date=agendaDay(v==='amanha'?1:0);else if(v.includes('/')){const [day,month,year]=v.split('/');date=(year||localDay().slice(0,4))+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0')}else date=v;rest=rest.replace(m[0],' ').trim()}
 m=rest.match(/(?:(?:^|\s)(?:[àa]s)\s*(\d{1,2})(?:[:h](\d{2}))?\s*h?(?!\d)|\b(\d{1,2})[:h](\d{2})\b|\b(\d{1,2})h\b)/iu);if(m){const h=Number(m[1]||m[3]||m[5]),min=Number(m[2]||m[4]||0);if(h>23||min>59)return {error:'Horário inválido.'};time=String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');rest=rest.replace(m[0],' ').trim()}
 if(date&&!validDay(date))return {error:'Data inválida.'};return {date,time,title:rest.replace(/\s+/g,' ').replace(/\s+(?:para|no dia|dia|em)\s*$/iu,'').trim().replace(/^[\s:,-]+|[\s.,!?-]+$/g,'')};}
function agendaCommand(q){const t=q.trim().replace(/^alivi[,!:]?\s*/iu,'');let m;
 if(/^(?:liste|mostre|consulte|exiba|qual [ée]|quais (?:s[ãa]o|sao))\b/iu.test(t)&&/\b(?:agenda|tarefas|compromissos)\b/iu.test(t)){const normalized=agendaNorm(t);const day=/\bamanha\b/.test(normalized)?agendaDay(1):/\bhoje\b/.test(normalized)?agendaDay():'';const rows=agenda.filter(x=>!x.done&&(!day||x.date===day)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));return rows.length?'Agenda — '+(day?agendaDateLabel(day):'pendências')+':\n'+rows.slice(0,100).map((x,i)=>`${i+1}. ${x.title} — ${agendaDateLabel(x.date)}${x.time?' às '+x.time:''}`).join('\n'):'Não há compromissos pendentes nesta seleção.'}
 if((m=t.match(/^(?:conclu(?:ir|a|[íi]))\s+(?:(?:a|minha)\s+)?(?:tarefa\s*:?\s*)?(.+)$/iu))){const name=agendaNorm(m[1].replace(/[.!?]$/,''));const rows=agenda.filter(x=>!x.done&&agendaNorm(x.title)===name);if(rows.length!==1)return rows.length?'Encontrei mais de uma tarefa com esse título. Conclua a desejada na aba Agenda.':'Não encontrei uma tarefa pendente com esse título exato.';return saveAgenda(agenda.map(x=>x.id===rows[0].id?{...x,done:true}:x))?'Tarefa concluída na agenda: '+rows[0].title+'.':'Não consegui concluir a tarefa.'}
 if((m=t.match(/^(?:reagende|remarque)\s+(.+)$/iu))){const v=agendaTimeDate(m[1]);if(v.error)return v.error;if(!v.date)return 'Informe a nova data, por exemplo: Reagende reunião para amanhã às 10h.';const rows=agenda.filter(x=>!x.done&&agendaNorm(x.title)===agendaNorm(v.title));if(rows.length!==1)return 'Não encontrei exatamente um compromisso com esse título. Confira na aba Agenda.';const next={...rows[0],date:v.date,time:v.time||rows[0].time};return saveAgenda(agenda.map(x=>x.id===next.id?next:x))?'Compromisso atualizado: '+next.title+' — '+agendaDateLabel(next.date)+(next.time?' às '+next.time:'')+'.':'Não consegui atualizar o compromisso.'}
 if((m=t.match(/^(?:agende|marque|cadastre|adicione|registre)\s+(?:(?:um[ a]?|uma|o|a)\s+)?(?:(?:compromisso|tarefa)\s*[:\-]?\s*)?(.+)$/iu))){if(!/^(?:agende|marque)\b/iu.test(t)&&!/\b(?:tarefa|compromisso|agenda)\b/iu.test(t))return '';const v=agendaTimeDate(m[1]);if(v.error)return v.error;if(!v.date||!v.title)return 'Informe o título e a data. Exemplo: Agende reunião amanhã às 9h.';const task={id:crypto.randomUUID(),title:v.title,date:v.date,time:v.time,done:false};if(!validTask(task))return 'Confira o título, a data e o horário.';if(agenda.some(x=>!x.done&&x.date===task.date&&x.time===task.time&&agendaNorm(x.title)===agendaNorm(task.title)))return 'Esse compromisso já está na agenda.';return saveAgenda([...agenda,task])?'Registrado na agenda: '+task.title+' — '+agendaDateLabel(task.date)+(task.time?' às '+task.time:'')+'.':'Não consegui salvar o compromisso.'}
 return ''}
$('menu-advanced').onclick=()=>{const p=$('advanced-options');p.hidden=!p.hidden;$('menu-advanced').setAttribute('aria-expanded',String(!p.hidden))};
$('menu-memories').onclick=()=>{go('settings');$('show-memory').scrollIntoView({block:'center'});showMemories()};
$('menu-backup').onclick=()=>{go('settings');$('export').scrollIntoView({block:'center'})};

if('scrollRestoration'in history)history.scrollRestoration='manual';
// Gestão 3.2 — dados por conta, valores em centavos / gramas e fila local durável.
const MGKEY='alivi-management-v1';
const kinds=['agenda','finance','business','stock'];
let ledger={finance:[],business:[],stock:[]}, edits={}, pending={}, mgRunning=false, mgReady=false, mgCycle=0;
const mgKey=()=>MGKEY+':'+uid;
const mgRows=k=>k==='agenda'?agenda:ledger[k];
function validEntry(k,r){return r&&typeof r.id==='string'&&r.id.length<=100&&typeof r.title==='string'&&r.title.trim()&&r.title.length<=160&&validDay(r.date)&&(r.account===undefined||(typeof r.account==='string'&&r.account.length<=80))&&(r.status===undefined||['paid','pending'].includes(r.status))&&Number.isSafeInteger(r.amount)&&r.amount>0&&r.amount<=999999999000&&(k==='stock'?['in','out']:['income','expense','opening']).includes(r.kind)}
function validManagement(k,r){return k==='agenda'?validTask(r):validEntry(k,r)}
function mgPersist(){localStorage.setItem(mgKey(),JSON.stringify({ledger,agenda,pending,ready:mgReady}))}
function resetManagement(){mgCycle++;mgRunning=false;mgReady=false;ledger={finance:[],business:[],stock:[]};edits={};pending={};$('alert-badge').hidden=false;$('alert-badge').textContent='🔔';$('management-sync').textContent='Aguardando conexão.';for(const k of ['finance','business','stock']){$(k+'-form').reset();$(k+'-list').replaceChildren()}}
function loadManagement(){resetManagement();try{const data=JSON.parse(localStorage.getItem(mgKey())||'{}');for(const k of ['finance','business','stock'])ledger[k]=Array.isArray(data.ledger?.[k])?data.ledger[k].filter(r=>validEntry(k,r)):[];if(Array.isArray(data.agenda))agenda=data.agenda.filter(validTask);pending=data.pending&&typeof data.pending==='object'?data.pending:{};mgReady=data.ready===true}catch{}for(const k of ['finance','business','stock'])$(k+'-date').value=localDay();renderLedger()}
function queueChanges(k,before,after){if(!uid)return;const old=new Map(before.map(r=>[r.id,r])),next=new Map(after.map(r=>[r.id,r]));for(const r of after)if(JSON.stringify(old.get(r.id))!==JSON.stringify(r))pending[k+':'+r.id]={kind:k,record_id:r.id,payload:r,deleted:false,revision:crypto.randomUUID()};for(const r of before)if(!next.has(r.id))pending[k+':'+r.id]={kind:k,record_id:r.id,payload:{},deleted:true,revision:crypto.randomUUID()};mgPersist();$('management-sync').textContent='Alterações locais aguardando sincronização.'}
let mgPromise=null;
async function syncManagement(){if(!uid)return;if(mgPromise){await mgPromise;if(!uid)return;if(mgPromise)return mgPromise;}const p=syncManagementCycle();mgPromise=p;try{return await p}finally{if(mgPromise===p)mgPromise=null}}
async function syncManagementCycle(){if(!uid||mgRunning)return;mgRunning=true;const g=generation,cycle=mgCycle,account=uid;const current=()=>g===generation&&cycle===mgCycle&&account===uid;try{
 // Insert existing local records once without overwriting remote records or tombstones.
 if(!mgReady){for(const k of kinds){const rows=mgRows(k).filter(r=>!pending[k+':'+r.id]).map(r=>({user_id:account,kind:k,record_id:r.id,payload:r,deleted:false}));for(let i=0;i<rows.length;i+=100){await db('alivi_management','POST','on_conflict=user_id,kind,record_id',rows.slice(i,i+100));if(!current())return}}mgReady=true;mgPersist()}
 const batch=Object.entries(pending);for(let i=0;i<batch.length;i+=100){const part=batch.slice(i,i+100);const rows=part.map(([,v])=>({user_id:account,kind:v.kind,record_id:v.record_id,payload:v.payload,deleted:v.deleted}));await db('alivi_management','POST','on_conflict=user_id,kind,record_id',rows,false,true);if(!current())return;mgPersist()}
 let all=[];for(let offset=0;;offset+=500){const rows=await db('alivi_management','GET','select=user_id,kind,record_id,payload,deleted&user_id=eq.'+encodeURIComponent(account)+'&order=kind.asc,record_id.asc&limit=500&offset='+offset);if(!current())return;if(!Array.isArray(rows)||rows.some(r=>r.user_id!==account))throw Error('Resposta inválida ou fora da conta; dados locais preservados');all.push(...rows);if(rows.length<500)break}
 if(all.some(r=>kinds.includes(r.kind)&&!r.deleted&&(r.payload?.id!==r.record_id||!validManagement(r.kind,r.payload))))throw Error('Há registros incompatíveis no servidor; nenhuma informação local foi substituída');const remote=new Map(all.map(r=>[r.kind+':'+r.record_id,r]));for(const [key,v] of batch){const r=remote.get(key);if(pending[key]?.revision===v.revision&&r&&r.deleted===v.deleted&&(v.deleted||samePayload(r.payload,v.payload)))delete pending[key];}mgPersist();
 for(const k of kinds){const map=new Map(all.filter(r=>r.kind===k&&!r.deleted&&r.payload?.id===r.record_id&&validManagement(k,r.payload)).map(r=>[r.record_id,r.payload]));for(const v of Object.values(pending))if(v.kind===k){if(v.deleted)map.delete(v.record_id);else if(validManagement(k,v.payload))map.set(v.record_id,v.payload)}const next=[...map.values()];if(k==='agenda')agenda=next;else ledger[k]=next}mgPersist();try{localStorage.setItem(AGENDAKEY+':'+uid,JSON.stringify(agenda))}catch{};renderAgenda();renderLedger();renderAlerts();$('management-sync').textContent=Object.keys(pending).length?'Alterações aguardando sincronização.':'Sincronizado em '+new Date().toLocaleString('pt-BR');
 }catch(e){if(current())$('management-sync').textContent='Dados locais preservados. Sincronização indisponível: '+e.message+' (confira instalação SQL e conexão).'}finally{if(current())mgRunning=false}}
function samePayload(a,b){return a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k])}
function money(c){return (c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}
function kilos(g){return (g/1000).toLocaleString('pt-BR',{maximumFractionDigits:3})+' kg'}
function summary(k){const rows=ledger[k];if(k==='stock'){const totals=new Map();for(const r of rows){const key=AliviReports.stockKey(r.title),old=totals.get(key)||{title:AliviReports.stockTitle(r.title),n:0};old.n+=(r.kind==='in'?1:-1)*r.amount;totals.set(key,old)}return totals.size?[...totals.values()].map(r=>r.title+': '+kilos(r.n)+(r.n<0?' (saldo negativo: conferir)':'')).join('\n'):'Nenhum movimento de estoque.'}const incoming=rows.filter(r=>r.kind==='income'&&r.status!=='pending').reduce((n,r)=>n+r.amount,0),out=rows.filter(r=>r.kind==='expense'&&r.status!=='pending').reduce((n,r)=>n+r.amount,0);return 'Receitas: '+money(incoming)+'\nDespesas: '+money(out)+'\nSaldo dos lançamentos: '+money(incoming-out)+'\nSaldo inicial registrado: '+money(rows.filter(r=>r.kind==='opening').reduce((n,r)=>n+r.amount,0))+'\nSaldo de caixa: '+money(incoming-out+rows.filter(r=>r.kind==='opening').reduce((n,r)=>n+r.amount,0))}
function renderLedger(){for(const k of ['finance','business','stock']){const list=$(k+'-list');list.replaceChildren();$(k+'-summary').textContent=summary(k);for(const r of [...ledger[k]].sort((a,b)=>b.date.localeCompare(a.date))){const item=document.createElement('div');item.className='item';const b=document.createElement('b');b.textContent=r.title;const p=document.createElement('p');p.textContent=agendaDateLabel(r.date)+' • '+(['income','in','opening'].includes(r.kind)?'+':'−')+(k==='stock'?kilos(r.amount):money(r.amount));item.append(b,p);if(k!=='stock'){const info=document.createElement('small');info.textContent=(r.account||'Sem conta')+(r.status==='pending'?' • Pendente':' • Liquidado');item.append(info)}for(const [label,fn] of [['Editar',()=>{edits[k]=r.id;$(k+'-title').value=r.title;$(k+'-kind').value=r.kind;$(k+'-amount').value=r.amount/(k==='stock'?1000:100);$(k+'-date').value=r.date;if(k!=='stock'){$(k+'-account').value=r.account||'';$(k+'-status').value=r.status||'paid'}$(k+'-title').focus()}],['Excluir',()=>{if(confirm('Excluir este lançamento?')){saveLedger(k,ledger[k].filter(x=>x.id!==r.id));clearLedgerForm(k)}}]]){const btn=document.createElement('button');btn.className='secondary';btn.textContent=label;btn.onclick=fn;item.append(btn)}list.append(item)}}}
function saveLedger(k,next){if(!uid)return false;next=next.map(r=>!ledger[k].some(x=>x.id===r.id)&&!r.created_at?{...r,created_at:new Date().toISOString()}:r);if(k==='stock')next=next.map(r=>{const old=ledger[k].find(x=>x.id===r.id);return !old||old.title!==r.title?{...r,title:AliviReports.stockTitle(r.title)}:r;});if(next.some(r=>!validEntry(k,r)))return false;if(aliviSilentWrite)next=next.map(x=>ledger[k].some(y=>y.id===x.id)?x:{...x,notify:false});const old=ledger[k];const oldQueue={...pending};try{ledger[k]=next;queueChanges(k,old,next);renderLedger();return true}catch(e){ledger[k]=old;pending=oldQueue;alert('Falha ao salvar: '+e.message);return false}}
function clearLedgerForm(k){delete edits[k];$(k+'-form').reset();$(k+'-date').value=localDay()}
for(const k of ['finance','business','stock']){$(k+'-cancel').onclick=()=>clearLedgerForm(k);$(k+'-form').onsubmit=e=>{e.preventDefault();const previous=ledger[k].find(r=>r.id===edits[k]);const row={...previous,id:edits[k]||crypto.randomUUID(),kind:$(k+'-kind').value,title:$(k+'-title').value.trim(),amount:Math.round(Number($(k+'-amount').value)*(k==='stock'?1000:100)),date:$(k+'-date').value,...(k==='stock'?{}:{account:$(k+'-account').value.trim()||'Sem conta',status:$(k+'-status').value})};if(!validEntry(k,row)){alert('Confira os dados.');return}if(saveLedger(k,[...ledger[k].filter(r=>r.id!==row.id),row]))clearLedgerForm(k)}}
function parseBRMoney(raw){const t=raw.trim();if(!/^(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)$/.test(t))return NaN;const normalized=t.includes(',')?t.replace(/\./g,'').replace(',','.'): /^\d{1,3}(?:\.\d{3})+$/.test(t)?t.replace(/\./g,''):t;const [whole,frac='']=normalized.split('.');const cents=Number(whole)*100+Number(frac.padEnd(2,'0'));return Number.isSafeInteger(cents)?cents:NaN}
function managementCommand(q){const t=q.trim().replace(/^alivi[,!:]?\s*/iu,'');let m;if(/^(?:mostre|liste|consulte|qual [ée])\b/iu.test(t)){const n=agendaNorm(t);if(/\b(?:financeiro pessoal|saldo pessoal|caixa pessoal)\b/.test(n))return summary('finance');if(/\b(?:caixa empresarial|saldo empresarial|financeiro empresarial)\b/.test(n))return summary('business');if(/\b(?:saldo de estoque|estoque de materiais|meu estoque|estoque)\b/.test(n))return summary('stock');if(/\b(?:alertas|lembretes)\b/.test(n))return alertText()}
 let k,kind,amount,title;
 if((m=t.match(/^registre\s+(despesa|receita)\s+(pessoal|empresarial)\s+de\s+(?:R\$\s*)?([\d.,]+)\s+em\s+(.+)$/iu))){k=m[2].toLowerCase()==='pessoal'?'finance':'business';kind=m[1].toLowerCase()==='receita'?'income':'expense';amount=parseBRMoney(m[3]);title=m[4]}
 else if((m=t.match(/^registre\s+(entrada|sa[íi]da)\s+de\s+estoque\s+de\s+(\d+(?:[.,]\d{1,3})?)\s*kg\s+de\s+(.+)$/iu))){k='stock';kind=m[1].toLowerCase()==='entrada'?'in':'out';amount=Math.round(Number(m[2].replace(',','.'))*1000);title=m[3]}
 else return /^registre\s+(?:despesa|receita|entrada|sa[íi]da)\b/iu.test(t)?'Não registrei: confira o formato do lançamento. Exemplo: Registre receita pessoal de R$ 1.000,00 em salário.':'';
 const v=agendaTimeDate(title);if(v.error||v.time)return 'Confira a data e descrição do lançamento.';const row={id:crypto.randomUUID(),kind,amount,title:v.title,date:v.date||localDay()};if(!validEntry(k,row))return 'Lançamento inválido. Confira descrição, data e valor.';if(ledger[k].some(r=>r.kind===kind&&r.amount===amount&&r.date===row.date&&agendaNorm(r.title)===agendaNorm(row.title)))return 'Já existe lançamento igual nesta data. Se for uma operação diferente, use o formulário do módulo para registrar.';return saveLedger(k,[...ledger[k],row])?'Registrado neste aparelho: '+row.title+' — '+(k==='stock'?kilos(amount):money(amount))+' — '+agendaDateLabel(row.date)+'. Sincronização pendente até confirmação no painel de alertas.':'Não consegui salvar o lançamento.'}
function dueTasks(){const now=Date.now(),today=localDay();return agenda.filter(t=>!t.done&&!t.reminder&&t.notify!==false&&(t.date<today||(!t.time?t.date===today:new Date(t.date+'T'+t.time).getTime()<=now+86400000))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))}
function alertText(){const rows=dueTasks();const bills=['finance','business'].flatMap(k=>ledger[k].filter(r=>r.status==='pending'&&r.date<=agendaDay(1)).map(r=>r.title+' — '+money(r.amount)+' — '+agendaDateLabel(r.date)));if(bills.length)return 'Contas próximas ou vencidas:\n'+bills.join('\n')+(rows.length?'\nAgenda:\n'+rows.map(t=>t.title+' — '+agendaDateLabel(t.date)).join('\n'):'');return rows.length?'Alertas — vencidos, hoje sem horário ou próximas 24 horas:\n'+rows.map(t=>t.title+' — '+agendaDateLabel(t.date)+(t.time?' às '+t.time:'')).join('\n'):'Nenhum compromisso vencido ou próximo.'}
function noticeRows(){const today=localDay();return [...aliviReceiptRows(),...communicationNoticeRows(),...reminderRows(),...dueTasks().map(t=>({key:'agenda:'+t.id+':'+t.date+':'+t.time,page:'agenda',category:'Agenda',title:t.title,detail:agendaDateLabel(t.date)+(t.time?' às '+t.time:''),urgent:t.date<=today})),...['finance','business'].flatMap(k=>ledger[k].filter(r=>r.status==='pending'&&r.notify!==false&&r.date<=agendaDay(1)).map(r=>({key:k+':'+r.id+':'+r.date+':'+r.amount,page:k,category:k==='finance'?'Financeiro':'Negócios',title:(r.kind==='income'?'Receber: ':'Pagar: ')+r.title,detail:money(r.amount)+' • '+agendaDateLabel(r.date),urgent:r.date<=today})) )].sort((a,b)=>Number(b.urgent)-Number(a.urgent))}
const noticeKey=()=> 'alivi-notice-v1:'+uid;
let noticeFilter='all',noticeBusy=false;
function noticePrefs(){try{return {...{auto:true,quiet:true,agenda:true,finance:true,business:true,seen:[],sent:[]},...JSON.parse(localStorage.getItem(noticeKey())||'{}')}}catch{return {auto:true,quiet:true,agenda:true,finance:true,business:true,seen:[],sent:[]}}}
function storeNotice(p){localStorage.setItem(noticeKey(),JSON.stringify(p))}
function renderAlerts(){if(!uid)return;const prefs=noticePrefs(),rows=noticeRows(),unseen=rows.filter(r=>!prefs.seen.includes(r.key));$('alert-badge').textContent=unseen.length?'🔔 '+unseen.length:'🔔';$('alert-badge').hidden=false;$('alert-badge').setAttribute('aria-label',unseen.length?'Abrir notificações inteligentes: '+unseen.length+' não vistas':'Abrir notificações inteligentes');$('alert-menu').textContent='🔔 Notificações inteligentes'+(unseen.length?' ('+unseen.length+')':'');$('notice-count').textContent=unseen.length+' não vistas';const root=$('alerts-list');root.replaceChildren();const selected=rows.filter(r=>noticeFilter==='all'||(noticeFilter==='priority'?r.urgent:!prefs.seen.includes(r.key)));if(!selected.length)root.textContent='Nenhum aviso nesta seleção.';for(const r of selected){const item=document.createElement('article');item.className='neon-notice'+(r.urgent?' urgent':'')+(prefs.seen.includes(r.key)?' seen':'');const h=document.createElement('header'),img=document.createElement('img'),label=document.createElement('strong');img.src='./alivi-icon-192-r2.png';img.alt='';label.textContent=(r.category==='Comunicado'?'ALIVI CONTROL • ':'ALIVI • ')+r.category+(r.urgent?' • Atenção':'');h.append(img,label);const title=document.createElement('h3');title.textContent=r.title;const detail=document.createElement('p');detail.textContent=r.detail;const actions=document.createElement('div');actions.className='neon-actions';const seen=document.createElement('button');seen.className='secondary';seen.textContent=prefs.seen.includes(r.key)?'Visto':'Marcar como visto';seen.disabled=prefs.seen.includes(r.key);seen.onclick=()=>{const p=noticePrefs();p.seen=[...new Set([...p.seen,r.key])];try{storeNotice(p);renderAlerts()}catch{alert('Não consegui salvar a preferência.')}};const open=document.createElement('button');open.className='primary';open.textContent='Abrir';open.onclick=()=>go(r.page);actions.append(seen);if(r.category!=='Comunicado')actions.append(open);item.append(h,title,detail,actions);root.append(item)}for(const k of ['auto','quiet','agenda','finance','business'])$('notice-'+k).checked=!!prefs[k];for(const k of ['all','priority','unseen'])$('notice-'+k).setAttribute('aria-pressed',String(noticeFilter===k));renderUpcomingReminders();maybeNotify(rows)}

// Próximos lembretes: consultar, editar e cancelar sem perder sincronização.
function nextReminderOccurrence(t,now=new Date()){
 const base=new Date(t.date+'T'+t.time);
 if(!t.daily)return base;
 const d=new Date(now);
 d.setSeconds(0,0);
 d.setHours(Number(t.time.slice(0,2)),Number(t.time.slice(3,5)),0,0);
 if(d<base)d.setTime(base.getTime());
 if(d<now)d.setDate(d.getDate()+1);
 return d;
}
function renderUpcomingReminders(){
 const root=$('upcoming-reminders'),count=$('upcoming-count');if(!root||!count)return;
 root.replaceChildren();
 const rows=agenda.filter(t=>t.reminder&&!t.done&&t.time).map(t=>({task:t,next:nextReminderOccurrence(t)}))
  .filter(v=>v.task.daily||v.next.getTime()>=Date.now()-60000)
  .sort((a,b)=>a.next-b.next);
 count.textContent=rows.length+' ativo(s)';
 if(!rows.length){const p=document.createElement('p');p.className='hint';p.textContent='Nenhum lembrete futuro ativo. Você pode criar um pelo chat.';root.append(p);return;}
 for(const {task:t,next} of rows.slice(0,30)){
  const item=document.createElement('div');item.className='reminder-entry';
  const wrap=document.createElement('div');wrap.className='reminder-entry-content';
  const name=document.createElement('strong');name.textContent=t.title;
  const time=document.createElement('small');time.textContent=(t.daily?'Todos os dias • Próximo: ':'')+next.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
  wrap.append(name,time);
  const actions=document.createElement('div');actions.className='reminder-entry-actions';
  const edit=document.createElement('button');edit.className='secondary';edit.type='button';edit.textContent='Editar';
  edit.onclick=()=>{go('agenda');agendaEditing=t.id;$('agenda-title').value=t.title;$('agenda-date').value=t.date;$('agenda-time').value=t.time;$('agenda-save').textContent='Salvar edição';$('agenda-cancel').hidden=false;$('agenda-title').focus()};
  const cancel=document.createElement('button');cancel.className='secondary';cancel.type='button';cancel.textContent='Cancelar';
  cancel.onclick=()=>{if(confirm('Cancelar o lembrete “'+t.title+'”?'))saveAgenda(agenda.filter(x=>x.id!==t.id))};
  actions.append(edit,cancel);item.append(wrap,actions);root.append(item);
 }
 if(rows.length>30){const info=document.createElement('p');info.className='hint';info.textContent='Mostrando os próximos 30 lembretes. Consulte a agenda para ver todos.';root.append(info)}
}
for(const k of ['all','priority','unseen'])$('notice-'+k).onclick=()=>{noticeFilter=k;renderAlerts()};
for(const k of ['auto','quiet','agenda','finance','business'])$('notice-'+k).onchange=()=>{if(!uid)return;const p=noticePrefs();p[k]=$('notice-'+k).checked;try{storeNotice(p)}catch{alert('Não consegui salvar a configuração.')}if(k==='quiet')syncRemoteQuiet(p.quiet).catch(e=>pushStatus('Preferência remota não sincronizada: '+e.message));renderAlerts()};
function noticePermission(){return typeof Notification!=='undefined'&&Notification.permission==='granted'}
async function showSystemNotice(title,body,tag){if(!noticePermission()||!navigator.serviceWorker)throw Error('Autorize as notificações em um navegador compatível.');const reg=await navigator.serviceWorker.getRegistration(new URL('./',location.href).href);if(!reg?.active||reg.scope!==new URL('./',location.href).href)throw Error('Serviço de notificações ainda não disponível neste ambiente.');await reg.showNotification(title,{body,tag,icon:'./alivi-icon-192-r2.png',badge:'./badge-96.png',data:{page:'alerts'}})}
$('notice-enable').onclick=async()=>{try{if(typeof Notification==='undefined')throw Error('Notificações indisponíveis neste navegador. No iPhone, instale a ALIVI na tela inicial.');const result=await Notification.requestPermission();$('notice-status').textContent=result==='granted'?'Notificações autorizadas.':'Permissão não concedida.'}catch(e){$('notice-status').textContent=e.message}};
$('notice-test').onclick=async()=>{try{await showSystemNotice('ALIVI • Teste','Suas notificações estão prontas.','alivi-test');$('notice-status').textContent='Aviso de teste solicitado ao sistema.'}catch(e){$('notice-status').textContent=e.message}};
async function maybeNotify(rows){if(!uid||noticeBusy||!noticePermission())return;const p=noticePrefs(),hour=new Date().getHours(),account=uid;if(!p.auto||(p.quiet&&(hour>=22||hour<6)))return;const next=rows.filter(r=>p[r.page]&&!p.sent.includes(r.key)&&!p.seen.includes(r.key));if(!next.length)return;noticeBusy=true;try{await showSystemNotice('ALIVI • '+next.length+' aviso(s)',next.length===1?next[0].title+' — '+next[0].detail:'Você tem '+next.length+' avisos para conferir.','alivi-reminders');if(uid===account){const latest=noticePrefs();latest.sent=[...new Set([...latest.sent,...next.map(r=>r.key)])];storeNotice(latest)}}catch(e){if(uid===account)$('notice-status').textContent='Aviso não enviado: '+e.message}finally{noticeBusy=false}}
$('alerts-refresh').onclick=()=>{renderAlerts();void loadCommunications(true);};$('management-refresh').onclick=syncManagement;
$('management-export').onclick=()=>{if(!uid)return;const url=URL.createObjectURL(new Blob([JSON.stringify({format:MGKEY,agenda,ledger},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='alivi_gestao_backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};
// 3.10.19 — preserva alertas a cada 8 s; evita baixar toda a gestão a cada ciclo ocioso.
let aliviLastIdleManagement=0;
function aliviManagementPollDue(now,last,hasPending,ready){return hasPending||!ready||now-last>=30000;}
function aliviPollManagement(force=false){
 if(!uid||document.hidden)return;
 renderAlerts();
 const now=Date.now();
 if(!mgPromise&&(force||aliviManagementPollDue(now,aliviLastIdleManagement,Object.keys(pending).length>0,mgReady))){aliviLastIdleManagement=now;void syncManagement();}
}
setInterval(()=>aliviPollManagement(),8000);
document.addEventListener('visibilitychange',()=>aliviPollManagement(true));
window.addEventListener('online',()=>aliviPollManagement(true));


function naturalCommand(q){const t=q.trim().replace(/^alivi[,!:]?\s*/iu,'');let m;
 if((m=t.match(/^abasteci\s+(?:R\$\s*)?([\d.,]+)\s*(?:reais)?\s*(hoje|ontem)?[.!]?$/iu)))return 'Registre despesa pessoal de R$ '+m[1]+' em combustível'+(m[2]?.toLowerCase()==='ontem'?' '+agendaDay(-1):'');
 if((m=t.match(/^(gastei|recebi)\s+(?:R\$\s*)?([\d.,]+)\s*(?:reais)?\s+(?:em|de|com)\s+(.+)$/iu)))return 'Registre '+(m[1].toLowerCase()==='gastei'?'despesa':'receita')+' pessoal de R$ '+m[2]+' em '+m[3];
 if((m=t.match(/^produzi\s+([\d.,]+)\s*kg\s+de\s+(.+)$/iu)))return 'Registre entrada de estoque de '+m[1]+' kg de '+m[2];
 return q;
}
function extendedManagement(q){const t=q.trim().replace(/^alivi[,!:]?\s*/iu,'').replace(/[.!?]$/,'');let m;
 if((m=t.match(/^registre\s+conta\s+a\s+(pagar|receber)\s+(pessoal|empresarial)\s+de\s+(?:R\$\s*)?([\d.,]+)\s+em\s+(.+)$/iu))){const k=m[2].toLowerCase()==='pessoal'?'finance':'business',v=agendaTimeDate(m[4]),row={id:crypto.randomUUID(),kind:m[1].toLowerCase()==='pagar'?'expense':'income',amount:parseBRMoney(m[3]),title:v.title,date:v.date,status:'pending',account:'Sem conta'};if(v.error||!validEntry(k,row))return 'Informe descrição, valor e vencimento.';if(ledger[k].some(r=>r.status==='pending'&&r.kind===row.kind&&r.amount===row.amount&&r.date===row.date&&agendaNorm(r.title)===agendaNorm(row.title)))return 'Essa conta já está cadastrada.';return saveLedger(k,[...ledger[k],row])?'Conta registrada: '+row.title+' — '+money(row.amount)+' — vence '+agendaDateLabel(row.date)+'.':'Não consegui registrar.';}
 if((m=t.match(/^liquide conta\s+(pessoal|empresarial)\s*:\s*(.+)$/iu))){const k=m[1].toLowerCase()==='pessoal'?'finance':'business',rows=ledger[k].filter(r=>r.status==='pending'&&agendaNorm(r.title)===agendaNorm(m[2]));if(rows.length!==1)return 'Encontrei '+rows.length+' contas correspondentes. Confira no painel financeiro.';return saveLedger(k,ledger[k].map(r=>r.id===rows[0].id?{...r,status:'paid',dueDate:r.date,date:localDay()}:r))?'Conta liquidada: '+rows[0].title+' — '+money(rows[0].amount)+'.':'Não consegui liquidar.';}
 if(/^(?:mostre|liste)\s+(?:minhas\s+)?contas a (?:pagar|receber)/iu.test(t)){const kind=/receber/iu.test(t)?'income':'expense';const rows=['finance','business'].flatMap(k=>ledger[k].filter(r=>r.status==='pending'&&r.kind===kind).map(r=>(k==='finance'?'Pessoal':'Empresa')+': '+r.title+' — '+money(r.amount)+' — '+agendaDateLabel(r.date)));return rows.length?rows.join('\n'):'Nenhuma conta pendente.';}
 if((m=t.match(/^(?:mostre|liste)\s+(?:meu\s+)?relat[oó]rio\s+(pessoal|empresarial)\s+(?:de\s+)?(hoje|(?:deste|do) m[eê]s)$/iu))){const k=m[1].toLowerCase()==='pessoal'?'finance':'business',prefix=m[2].toLowerCase()==='hoje'?localDay():localDay().slice(0,7);const rows=ledger[k].filter(r=>r.status!=='pending'&&r.date.startsWith(prefix));const a=rows.filter(r=>r.kind==='income').reduce((n,r)=>n+r.amount,0),b=rows.filter(r=>r.kind==='expense').reduce((n,r)=>n+r.amount,0);return 'Relatório '+m[1]+' — '+prefix+'\nReceitas: '+money(a)+'\nDespesas: '+money(b)+'\nResultado de caixa: '+money(a-b);}
 if(/^(?:mostre|liste)\s+(?:meus\s+)?saldos por conta$/iu.test(t)){const totals=new Map();for(const k of ['finance','business'])for(const r of ledger[k])if(r.status!=='pending'){const key=(k==='finance'?'Pessoal':'Empresa')+' / '+(r.account||'Sem conta');totals.set(key,(totals.get(key)||0)+(['income','opening'].includes(r.kind)?1:-1)*r.amount)}return [...totals].map(([k,v])=>k+': '+money(v)).join('\n')||'Nenhum lançamento.';}
 if(/^(?:mostre|liste)\s+(?:meu\s+)?painel gerencial$/iu.test(t))return 'Pessoal\n'+summary('finance')+'\n\nEmpresa\n'+summary('business')+'\n\nEstoque\n'+summary('stock')+'\n\n'+alertText();
 return '';
}


// 3.11.5 — Intenção de lembrete por voz e texto, antes de memória.
function reminderCleanVoiceLead(q){
 let t=String(q||'').trim();
 // Nomes completos só no início, sem remover palavras do assunto.
 t=t.replace(/^(?:(?:oi|ei|ol[áa]|[oô])\s+)?(?:alivi|alive|alívi|alívio|alivio|alvi|aliv|ali\s+vi)(?=[,!:;\s]|$)[,!:;\s]*/iu,'');
 t=t.replace(/^(?:ali|vi)[,!:\s]+(?=(?:me\s+)?(?:avise|avisa|avisar|lembre|lembra|lembrar|notifique|notifica|notificar)\b)/iu,'');
 return t.trim();
}
function reminderRequestText(q){
 let t=reminderCleanVoiceLead(q);
 for(let i=0;i<5;i++){
  const next=t.replace(/^(?:(?:por favor|por gentileza)[,\s]+|(?:eu\s+)?(?:gostaria de|preciso de|quero|gostaria|preciso)\s+(?:que\s+)?|(?:voc[êe]\s+)?(?:pode|poderia|consegue)\s+|voc[êe]\s+)/iu,'').trim();
  if(next===t)break;t=next;
 }
 return t;
}
function reminderHasTime(t){
 return /\b(?:daqui(?:\s+a)?\s+\S+\s+(?:minut\w*|min\b|horas?|dias?)|em\s+\S+\s+(?:minut\w*|horas?|dias?)|hoje|amanha|todos os dias|todo dia|diariamente|as\s+\d{1,2}|\d{1,2}[:h]\d{0,2}|\d{1,2}\s+horas?)\b/.test(agendaNorm(t));
}
function isReminderIntent(q){
 const t=agendaNorm(reminderRequestText(q));
 if(/^(?:liste|mostre|consulte)\s+(?:meus\s+)?lembretes\b/.test(t))return true;
 if(/^(?:registre|registrar|adicione|salve)\s+(?:(?:um|o)\s+)?lembrete\b/.test(t))return true;
 if(/^(?:cancele|cancelar|reagende|remarque)\s+(?:o\s+)?lembrete\b/.test(t))return true;
 // Não confundir uma memória expressa ou uma pergunta com um aviso.
 if(/^(?:memorize|memorizar|memoriza|(?:guarde|guardar|guarda|salve|salvar|salva|anote|anotar|anota|registre|registrar)\b.*\bmemoria\b)/.test(t))return false;
 if(/^(?:nao me (?:deixe esquecer|deixar esquecer)|(?:me\s+)?(?:mande|manda|mandar|envie|envia|enviar|dispare|disparar|receber)\s+(?:(?:um|uma)\s+)?(?:aviso|lembrete|notificacao)|(?:crie|cadastre|agende|marque|programe|programar|coloque)\s+(?:(?:um|uma)\s+)?(?:lembrete|aviso|notificacao))\b/.test(t))return true;
 if(/^(?:me\s+)(?:avise|avisa|avisar|lembre|lembra|lembrar|recorde|recordar|notifique|notifica|notificar)\b/.test(t))return true;
 if(/^(?:avise|avisa|avisar|notifique|notifica|notificar|recorde|recordar)(?:-me)?\b/.test(t))return true;
 if(/^(?:lembre|lembra|lembrar)(?:-me|\s+me)\b/.test(t))return true;
 // “Lembre-se de que...” sem horário continua sendo memória.
 if(/^(?:lembre|lembra|lembrar)(?:[- ]se)?\b/.test(t))return reminderHasTime(t);
 if(/^(?:agenda|agende|agendar|marque|programa|programe|programar)\b/.test(t)&&/\b(?:me avise|me avisar|me lembre|me lembrar|lembrete|notificacao|aviso)\b/.test(t))return true;
 return false;
}
function reminderDay(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function reminderClock(d){return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function cleanReminder(t){
 let s=reminderRequestText(t);
 for(let i=0;i<8;i++){
  const next=s.replace(/^(?:(?:n[aã]o\s+me\s+deix[ea](?:r)?\s+esquecer)\s+|(?:me\s+)?(?:mande|manda|mandar|envie|envia|enviar|dispare|disparar|receber)\s+(?:(?:um|uma)\s+)?(?:aviso|lembrete|notifica[cç][aã]o)\s+|(?:crie|cadastre|agende|marque|programe|programar|coloque|registre|registrar|adicione|salve)\s+(?:(?:um|uma)\s+)?(?:lembrete|aviso|notifica[cç][aã]o)\s+|(?:o\s+)?(?:agenda|agende|agendar|marque|programa|programe|programar)\s+|(?:para|pra)\s+(?:mim|voc[êe]|me)\s+|(?:me\s+)?(?:avise|avisa|avisar|lembre|lembra|lembrar|recorde|recordar|notifique|notifica|notificar)(?:-me|[- ]se|\s+me)?\s+|(?:(?:um|uma)\s+)?(?:lembrete|aviso|notifica[cç][aã]o)\s+|(?:de|para|pra|que|sobre)\s+)/iu,'').trim();
  if(next===s)break;s=next;
 }
 return s.replace(/\s*[,;]?\s*(?:por favor|por gentileza)\s*[.!?]*$/iu,'').replace(/^[\s:,-]+|[\s.,!?-]+$/g,'').replace(/\s+/g,' ').trim();
}
function reminderTime(text,now=new Date()){
 let rest=String(text||'').trim();
 const daily=/\b(?:todos os dias|diariamente|todo dia)\b/iu.test(rest);
 rest=rest.replace(/\b(?:todos os dias|diariamente|todo dia)\b/iu,' ').trim();
 // Aceita minutos numéricos ou falados: daqui um minuto, daqui a dois, em 3 minutos.
 const rel=rest.match(/\b(?:daqui(?:\s+a)?|em)\s+(\d{1,5}|[a-zà-ÿ]+)\s+(minutos?|minutinhos?|mins?|horas?|h|dias?)\b/iu);
 if(rel){
  if(daily)return {error:'Para lembrete diário, informe um horário fixo.'};
  const numbers={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60};
  const spoken=agendaNorm(rel[1]);
  const n=/^\d+$/.test(spoken)?Number(spoken):numbers[spoken];
  const multiplier=/^dias?$/iu.test(rel[2])?86400000:/^h(?:oras?)?$/iu.test(rel[2])?3600000:60000;
  if(!Number.isInteger(n)||n<1||n*multiplier>7*24*3600000)return {error:'Não agendei: informe um intervalo de 1 minuto a 7 dias.'};
  // A agenda armazena HH:mm: nunca marcar antes do intervalo pedido.
  const due=new Date(Math.ceil((now.getTime()+n*multiplier)/60000)*60000);
  let title=cleanReminder(rest.replace(rel[0],' '));
  if(/^(?:me\s+)?(?:avise|avisa|avisar|lembre|lembra|lembrar|notifique|notifica|notificar)(?:-me)?$/iu.test(title))title='';
  if(!title||/^(?:(?:me\s+)?(?:mande|envie|avise|lembre|recorde|notifique)(?:-me)?|(?:me\s+)?(?:mande|envie)\s+(?:um|uma)\s+(?:aviso|lembrete|notifica[cç][aã]o))$/iu.test(title))return {error:'Não agendei: informe também o assunto do lembrete.'};
  return {date:reminderDay(due),time:reminderClock(due),title,daily:false};
 }
 // Horários falados: “às 5 horas da tarde”, “às 17h”, “8h30”, “amanhã às 9”.
 const dateMatch=rest.match(/(?:^|\s)(hoje|amanh[ãa]|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?)(?=\s|[.,!?;:]|$)/iu);
 let day='';
 if(dateMatch){
  const v=agendaNorm(dateMatch[1]);
  if(v==='hoje')day=reminderDay(now);
  else if(v==='amanha'){const d=new Date(now);d.setDate(d.getDate()+1);day=reminderDay(d)}
  else if(v.includes('/')){const [d,m,y]=v.split('/');day=(y||String(now.getFullYear()))+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0')}
  else day=v;
  rest=rest.replace(dateMatch[0],' ').trim();
 }
 const clock=rest.match(/(?:^|\s)[àa]s?\s+(\d{1,2})(?:[:h](\d{1,2}))?\s*(?:horas?|h)?(?:\s+e\s+(\d{1,2})\s*minutos?)?(?:\s+(?:da|de)\s+(manh[ãa]|tarde|noite))?(?=\s|[.,!?;:]|$)/iu)
  ||rest.match(/\b(\d{1,2})h(\d{1,2})?(?:\s+(?:da|de)\s+(manh[ãa]|tarde|noite))?\b/iu)
  ||rest.match(/\b(\d{1,2})\s+horas?(?:\s+(?:da|de)\s+(manh[ãa]|tarde|noite))?\b/iu);
 if(!clock)return {error:'Não agendei. Informe o horário, por exemplo: “Me avise hoje às 19 horas de estudar”.'};
 let hour=Number(clock[1]);
 // Se o horário tiver grupo de minuto por "e X minutos", ele é o terceiro grupo.
 const minute=clock[3]&&/\se\s\d+/iu.test(clock[0])?Number(clock[3]):Number(clock[2]||0);
 // Padrão sem grupo de minutos ("8h30") usa grupo 2; grupo 3 pode ser o período.
 let suffix='';const pm=clock[0].match(/\b(?:da|de)\s+(manh[ãa]|tarde|noite)/iu);if(pm)suffix=agendaNorm(pm[1]);
 if(hour>23||minute>59)return {error:'Não agendei: horário inválido.'};
 if(suffix==='tarde'&&hour>=1&&hour<12)hour+=12;
 else if(suffix==='noite'&&hour>=1&&hour<=11)hour+=12;
 else if(suffix==='manha'&&hour===12)hour=0;
 if(hour>23)return {error:'Não agendei: horário inválido.'};
 const time=String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
 rest=rest.replace(clock[0],' ').trim();
 if(day&&!validDay(day))return {error:'Não agendei: data inválida.'};
 if(!day)day=reminderDay(now);
 const due=new Date(day+'T'+time+':00');
 if(due<=now){
  if(!dateMatch&&daily){due.setDate(due.getDate()+1);day=reminderDay(due)}
  else return {error:'Não agendei: esse horário já passou. Informe outro horário ou dia.'};
 }
 const title=cleanReminder(rest);
 if(!title)return {error:'Não agendei: informe também o assunto do lembrete.'};
 return {date:day,time,title,daily};
}
async function confirmReminderRemote(task){
 const key='agenda:'+task.id;
 try{
  await syncManagement();
  if(pending[key])await syncManagement();
  if(pending[key])return false;
  const rows=await db('alivi_management','GET','select=payload,deleted&user_id=eq.'+encodeURIComponent(uid)+'&kind=eq.agenda&record_id=eq.'+encodeURIComponent(task.id)+'&limit=1');
  const row=rows?.[0];
  return !!(row&&!row.deleted&&row.payload?.id===task.id&&row.payload?.title===task.title&&row.payload?.date===task.date&&row.payload?.time===task.time&&row.payload?.reminder===true);
 }catch(e){return false}
}
async function reminderCommand(q){
 const t=reminderRequestText(q).replace(/[.!?]+$/,'');let m;
 if(/^(?:liste|mostre|consulte)\s+(?:meus\s+)?lembretes$/iu.test(t)){
  await syncManagement();
  const rows=agenda.filter(x=>x.reminder&&!x.done);
  return rows.length?'Lembretes registrados:\n'+rows.map(x=>x.title+' — '+(x.daily?'Todos os dias, a partir de ':'')+agendaDateLabel(x.date)+' às '+x.time).join('\n'):'Nenhum lembrete ativo registrado.';
 }
 if((m=t.match(/^cancel(?:e|ar)\s+(?:o\s+)?lembrete\s*[: -]?\s*(.+)$/iu))){
  const rows=agenda.filter(x=>x.reminder&&!x.done&&agendaNorm(x.title)===agendaNorm(m[1]));
  if(rows.length!==1)return 'Informe o título exato de um único lembrete ativo.';
  if(!saveAgenda(agenda.filter(x=>x.id!==rows[0].id)))return 'Não consegui cancelar o lembrete.';
  await syncManagement();
  return pending['agenda:'+rows[0].id]?'Cancelamento salvo neste aparelho, aguardando sincronização.':'Cancelamento enviado à sincronização. Confira em Notificações.';
 }
 if((m=t.match(/^(?:reagende|remarque)\s+(?:o\s+)?lembrete\s*[: -]?\s*(.+)$/iu))){
  const v=reminderTime(m[1]);if(v.error)return v.error;
  const rows=agenda.filter(x=>x.reminder&&!x.done&&agendaNorm(x.title)===agendaNorm(v.title));
  if(rows.length!==1)return 'Informe o título exato do lembrete e seu novo horário.';
  const task={...rows[0],date:v.date,time:v.time,daily:v.daily||rows[0].daily};
  if(!saveAgenda(agenda.map(x=>x.id===task.id?task:x)))return 'Não consegui salvar a alteração.';
  return await confirmReminderRemote(task)?'Lembrete atualizado e confirmado no banco: '+task.title+' — '+agendaDateLabel(task.date)+' às '+task.time+'.':'Alteração salva neste aparelho, mas ainda sem confirmação do banco. Confira a sincronização em Notificações.';
 }
 const v=reminderTime(t);
 if(v.error)return v.error;
 const duplicate=agenda.find(x=>x.reminder&&!x.done&&x.date===v.date&&x.time===v.time&&x.daily===v.daily&&agendaNorm(x.title)===agendaNorm(v.title));
 if(duplicate){
  return await confirmReminderRemote(duplicate)?'Esse lembrete já existe e está confirmado no banco: '+duplicate.title+' — '+agendaDateLabel(duplicate.date)+' às '+duplicate.time+'.':'Esse lembrete já existe neste aparelho, mas a confirmação do banco está pendente. Abra Notificações para verificar.';
 }
 const task={id:crypto.randomUUID(),title:v.title,date:v.date,time:v.time,done:false,reminder:true,daily:v.daily};
 if(!validTask(task))return 'Não consegui cadastrar: confira o assunto, a data e a hora.';
 if(!saveAgenda([...agenda,task]))return 'Não consegui salvar o lembrete.';
 const saved=await confirmReminderRemote(task);
 const label=task.title+' — '+(task.daily?'diariamente, a partir de ':'')+agendaDateLabel(task.date)+' às '+task.time+'.';
 return saved?'Lembrete salvo e confirmado no banco: '+label+(remotePushConsent(uid)&&noticePermission()&&localStorage.getItem(remotePushTokenKey(uid))?' O envio remoto depende do serviço de notificações.':' Avisos externos ainda não confirmados neste aparelho. Ative e teste em Notificações.'):'Lembrete salvo apenas neste aparelho: '+label+' A sincronização com o banco não foi confirmada. Não posso garantir notificação com o aplicativo fechado. Confira em Notificações.';
}
function reminderRows(now=new Date()){const today=reminderDay(now);return agenda.filter(x=>x.reminder&&!x.done&&x.time).flatMap(x=>{const day=x.daily?today:x.date;if(day<x.date||new Date(day+'T'+x.time)>now)return [];return [{key:'reminder:'+x.id+':'+day+':'+x.time,page:'agenda',category:'Lembrete',title:x.title,detail:agendaDateLabel(day)+' às '+x.time,urgent:true}];});}


// ALIVI 3.6.1 — Firebase Cloud Messaging (FCM), preservando a mesma conta Supabase.
// As configurações de aplicativo Firebase e a chave Web Push são PÚBLICAS.
 // Credenciais para envio ficam SOMENTE na Edge Function do Supabase.
const FIREBASE_CONFIG={
 apiKey:'AIzaSyA-ZCZjAioKCSpN5HVEJjy_vvIWDpYYUrM',
 authDomain:'alivi-ia.firebaseapp.com',
 projectId:'alivi-ia',
 storageBucket:'alivi-ia.firebasestorage.app',
 messagingSenderId:'1020176262495',
 appId:'1:1020176262495:web:ee55571390dbc2b67d02ea'
};
const FIREBASE_VAPID='BJoT1JuBVbPqjAzpVDBeoHJR8mJdiMJKg7IGdDPW_rXS2vXYDHeRdgvXC_NNjw5Uz_eAgG4CGDRR3qiMmsUr6kI';
const FCM_URL=SB+'/functions/v1/alivi-fcm';
let fcmModules=null, fcmMessaging=null, fcmForegroundListener=false;
// 3.11.2 — consentimento por conta/aparelho, separado do token remoto.
let remotePushQueue=Promise.resolve(), remotePushSigningOut=false, remotePushRestoreTask=null;
const remotePushTokenKey=account=>'alivi-teste-fcm-token:'+account;
const remotePushConsentKey=account=>'alivi-teste-fcm-consent-v1:'+account;
function aliviPushOptOut(account){const v=localStorage.getItem(remotePushConsentKey(account));return v==='no'||(v===null&&localStorage.getItem('alivi-fcm-consent-v1:'+account)==='no');}
function remotePushConsent(account){const value=localStorage.getItem(remotePushConsentKey(account));return value==='yes'||(value!=='no'&&!!localStorage.getItem(remotePushTokenKey(account)))}
function remotePushCurrent(ctx){return !!ctx.account&&uid===ctx.account&&generation===ctx.g&&!!session}
function requireRemotePushCurrent(ctx){if(!remotePushCurrent(ctx))throw Error('Sessão de notificações alterada. Entre novamente.')}
function queueRemotePush(action){const ctx={account:uid,g:generation};const task=remotePushQueue.then(()=>{requireRemotePushCurrent(ctx);return action(ctx)});remotePushQueue=task.catch(()=>{});return task}
async function restoreRemotePush(){return aliviDailyPushCheck(true)}
const pushDismissKey=account=>'alivi-teste-push-dismiss-day:'+account;
const aliviPushDayKey=account=>'alivi-teste-push-check-day:'+account;
let aliviPushCheck=null;
function pushStatus(t){const el=$('push-status');if(el)el.textContent=t;const hint=$('push-onboarding-status');if(hint)hint.textContent=t}
function renderPushOnboarding(){
 const panel=$('push-onboarding');if(!uid||!session){if(panel.open)panel.close();return;}
 const no=aliviPushOptOut(uid);
 if(no||localStorage.getItem(pushDismissKey(uid))===localDay()){if(panel.open)panel.close();}
}
function aliviPushPrompt(message,ctx){
 if(!remotePushCurrent(ctx)||aliviPushOptOut(ctx.account)||localStorage.getItem(pushDismissKey(ctx.account))===localDay())return;
 pushStatus(message);const panel=$('push-onboarding');
 if(!panel.open&&!document.querySelector('dialog[open]'))panel.showModal();
}
async function aliviDailyPushCheck(force=false){
 if(!uid||!session||document.hidden||remotePushSigningOut||aliviPushCheck)return;
 const ctx={account:uid,g:generation},day=localDay();
 if(aliviPushOptOut(ctx.account))return;
 if(!force&&localStorage.getItem(aliviPushDayKey(ctx.account))===day)return;
 const job=(async()=>{
  if(!pushAvailable()){aliviPushPrompt('Este navegador não oferece notificações externas. No iPhone, instale na tela de início e abra por lá.',ctx);return;}
  if(Notification.permission!=='granted'){aliviPushPrompt(Notification.permission==='denied'?'Permissão bloqueada. Abra as configurações do site no navegador, permita notificações e depois toque em Ativar.':'Autorize uma vez para receber avisos mesmo com a ALIVI fechada.',ctx);return;}
  if(!remotePushConsent(ctx.account)){aliviPushPrompt('Autorize o registro deste aparelho na sua conta ALIVI.',ctx);return;}
  pushStatus('Conferindo cadastro remoto deste aparelho...');
  try{const result=await queueRemotePush(c=>registerRemotePush(c,true));if(remotePushCurrent(ctx)){pushStatus(result);if($('push-onboarding').open)$('push-onboarding').close();}}
  catch(e){aliviPushPrompt('Não foi possível confirmar o cadastro remoto. Toque em Ativar para tentar novamente. '+pushStepError(e),ctx);}
 })();aliviPushCheck=job;
 try{await job;}finally{if(aliviPushCheck===job)aliviPushCheck=null;if(remotePushCurrent(ctx))localStorage.setItem(aliviPushDayKey(ctx.account),day);}
}
setInterval(()=>void aliviDailyPushCheck(),60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void aliviDailyPushCheck()});
window.addEventListener('online',()=>void aliviDailyPushCheck(true));
function pushStepError(error){
 const message=String(error?.message||'Erro desconhecido');
 // Não mostre detalhes retornados por operações de token ou credenciais.
 const http=message.match(/HTTP \d{3}(?: \([A-Z0-9]+\))?/i);
 const code=String(error?.code||'');
 return http?http[0]:/^[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(code)?code:'não concluído';
}
async function pushStage(label,fn){try{return await fn()}catch(e){throw Error(label+': '+pushStepError(e)+'. Confira a permissão e tente novamente.')}}
async function pushWait(promise,ms=15000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(Error('Tempo limite'),{code:'push/timeout'})),ms)})])}finally{clearTimeout(timer)}}

function pushAvailable(){return !!(window.isSecureContext&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window)}
async function initFirebaseMessaging(){
 if(fcmMessaging)return fcmMessaging;
 if(!pushAvailable())throw Error('Notificações indisponíveis neste navegador. No iPhone, instale a ALIVI na tela de início.');
 if(!fcmModules){
  const [appMod,msgMod]=await Promise.all([
   import('https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging.js')
  ]);
  fcmModules={appMod,msgMod};
 }
 const {appMod,msgMod}=fcmModules;
 if(!(await msgMod.isSupported()))throw Error('Firebase Messaging não é compatível com este navegador.');
 const instance=appMod.getApps().find(x=>x.name==='alivi-mobile')||appMod.initializeApp(FIREBASE_CONFIG,'alivi-mobile');
 fcmMessaging=msgMod.getMessaging(instance);
 if(!fcmForegroundListener){
  msgMod.onMessage(fcmMessaging,async payload=>{
   try{
    const v=payload.data||{};
    if(uid&&session&&remotePushConsent(uid)&&!remotePushSigningOut)await showSystemNotice('ALIVI TESTE • Novo aviso','Abra sua ALIVI para conferir.',String(v.tag||'alivi-fcm'));
   }catch(e){pushStatus('Aviso recebido, mas não exibido: '+e.message)}
  });
  fcmForegroundListener=true;
 }
 return fcmMessaging;
}
async function fcmRegistration(){
 const scope=new URL('./',location.href).href;
 const reg=await pushWait(navigator.serviceWorker.ready,15000);
 if(!reg?.active||!reg.pushManager||reg.scope!==scope)throw Object.assign(Error('Escopo incorreto ou serviço indisponível'),{code:'push/scope'});
 return reg;
}
async function syncRemoteQuiet(quiet){
 if(!uid)return;
 try{
  const token=localStorage.getItem(remotePushTokenKey(uid));
  if(token)await db('alivi_fcm_tokens','PATCH','user_id=eq.'+encodeURIComponent(uid)+'&token=eq.'+encodeURIComponent(token),{quiet:!!quiet});
 }catch(e){pushStatus('Não foi possível sincronizar Não incomodar: '+e.message)}
}
async function registerRemotePush(ctx,automatic=false){
 requireRemotePushCurrent(ctx);
 const account=ctx.account, oldToken=localStorage.getItem(remotePushTokenKey(account));
 if(!pushAvailable())throw Error('Web Push indisponível neste navegador.');
 if(automatic&&(!remotePushConsent(account)||Notification.permission!=='granted'))throw Error('Avisos não autorizados neste aparelho');
 const permission=Notification.permission;
 requireRemotePushCurrent(ctx);
 if(permission!=='granted')throw Error('Permissão de notificações não concedida.');
 const reg=await pushStage('Serviço de notificações',()=>fcmRegistration());
 requireRemotePushCurrent(ctx);
 // Preserva a assinatura existente; não cancela tokens de outros ambientes.
 const messaging=await pushStage('Inicialização do Firebase',()=>pushWait(initFirebaseMessaging()));
 requireRemotePushCurrent(ctx);
 const token=await pushStage('Registro no Firebase',()=>pushWait(fcmModules.msgMod.getToken(messaging,{vapidKey:FIREBASE_VAPID,serviceWorkerRegistration:reg}),20000));
 requireRemotePushCurrent(ctx);
 if(!token)throw Error('O Firebase não retornou o token de notificações.');
 const query='user_id=eq.'+encodeURIComponent(account)+'&token=eq.'+encodeURIComponent(token);
 await pushStage('Cadastro do aparelho no Supabase',()=>db('alivi_fcm_tokens','POST','on_conflict=user_id,token',{
  user_id:account,token,quiet:!!noticePrefs().quiet,enabled:true,updated_at:new Date().toISOString()
 },false,true));
 requireRemotePushCurrent(ctx);
 const rows=await pushStage('Conferência do cadastro',()=>db('alivi_fcm_tokens','GET','select=enabled&'+query+'&limit=1'));
 requireRemotePushCurrent(ctx);
 if(!Array.isArray(rows)||!rows.some(row=>row.enabled===true))throw Error('O cadastro habilitado do aparelho não foi confirmado no banco.');
 // Remove somente o token anterior deste mesmo aparelho/conta, se houve rotação.
 if(oldToken&&oldToken!==token){
  await db('alivi_fcm_tokens','DELETE','user_id=eq.'+encodeURIComponent(account)+'&token=eq.'+encodeURIComponent(oldToken));
  requireRemotePushCurrent(ctx);
 }
 localStorage.setItem(remotePushTokenKey(account),token);
 localStorage.setItem(remotePushConsentKey(account),'yes');
 renderPushOnboarding();
 if(!automatic)renderAlerts();
 return automatic?'Avisos do Firebase sincronizados e confirmados neste aparelho.':'Avisos do Firebase ativados neste aparelho. Agora use Testar envio remoto.';
}
async function unregisterRemotePush(ctx,preserveConsent=false){
 requireRemotePushCurrent(ctx);
 const account=ctx.account;
 const token=localStorage.getItem(remotePushTokenKey(account));
 // Sair protege a conta, mas não esquece a escolha de receber avisos após novo login.
 if(preserveConsent){if(remotePushConsent(account))localStorage.setItem(remotePushConsentKey(account),'yes');}
 else localStorage.setItem(remotePushConsentKey(account),'no');
 if(token){await db('alivi_fcm_tokens','DELETE','user_id=eq.'+encodeURIComponent(account)+'&token=eq.'+encodeURIComponent(token));requireRemotePushCurrent(ctx);localStorage.removeItem(remotePushTokenKey(account))}
 try{const messaging=await initFirebaseMessaging();requireRemotePushCurrent(ctx);await fcmModules.msgMod.deleteToken(messaging)}catch(e){if(!token)throw e}
 return 'Avisos remotos desativados neste aparelho.';
}
async function remotePushTest(){
 if(!uid)throw Error('Entre na sua conta ALIVI.');
 const ctx={account:uid,g:generation};
 if(!pushAvailable()||Notification.permission!=='granted')throw Error('Autorize as notificações no navegador primeiro.');
 if(!remotePushConsent(ctx.account))throw Error('Ative os avisos pelo Firebase antes de testar.');
 const deviceToken=localStorage.getItem(remotePushTokenKey(ctx.account));
 if(!deviceToken)throw Error('Este aparelho ainda não tem cadastro confirmado. Clique em Ativar avisos pelo Firebase.');
 const rows=await pushStage('Consulta do aparelho no Supabase',()=>db('alivi_fcm_tokens','GET','select=enabled&user_id=eq.'+encodeURIComponent(ctx.account)+'&token=eq.'+encodeURIComponent(deviceToken)+'&limit=1'));
 requireRemotePushCurrent(ctx);
 if(!Array.isArray(rows)||!rows.some(row=>row.enabled===true))throw Error('Aparelho sem cadastro ativo no Supabase. Ative o Firebase novamente.');
 const token=await getToken();requireRemotePushCurrent(ctx);if(!token)throw Error('Sua sessão expirou. Entre novamente.');
 const response=await fetch(FCM_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({action:'test'})});
 const result=await response.json().catch(()=>({}));requireRemotePushCurrent(ctx);
 if(!response.ok)throw Error('Serviço de envio retornou HTTP '+response.status+'. Consulte os registros no Supabase.');
 if(!result.sent)throw Error(Number(result.failed||0)>0?'O Firebase recusou '+Number(result.failed)+' envio(s). Consulte os registros do servidor.':'Nenhum envio elegível confirmado pelo servidor (0 falhas). Confira o cadastro e os filtros de envio.');
 return 'Firebase aceitou '+Number(result.sent)+' envio(s) para sua conta. Confira se o aviso chegou neste aparelho.';
}
async function activateRemotePush(){
 if(remotePushSigningOut||!uid||!session)return;
 const ctx={account:uid,g:generation}, buttons=[$('push-enable'),$('push-onboarding-enable'),$('notice-enable')].filter(Boolean);
 if(buttons.some(b=>b.disabled))return;
 buttons.forEach(b=>b.disabled=true);pushStatus('Solicitando autorização de notificações...');
 try{
  if(!pushAvailable())throw Error('Web Push indisponível neste navegador. No iPhone, instale a ALIVI na tela de início.');
  if(Notification.permission==='denied')throw Error('Permissão bloqueada. Autorize notificações nas configurações do navegador e tente novamente.');
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  requireRemotePushCurrent(ctx);
  if(permission!=='granted'){throw Error('Permissão não concedida. Você pode ativar depois pela central de notificações.');}
  localStorage.setItem(remotePushConsentKey(ctx.account),'yes');
  pushStatus('Autorizado. Registrando aparelho no Firebase e no Supabase...');
  const result=await queueRemotePush(c=>registerRemotePush(c));
  if(remotePushCurrent(ctx)){pushStatus(result);localStorage.setItem(aliviPushDayKey(ctx.account),localDay());localStorage.removeItem(pushDismissKey(ctx.account));if($('push-onboarding').open)$('push-onboarding').close();}
 }catch(e){if(remotePushCurrent(ctx))pushStatus('Não foi possível ativar: '+e.message)}
 finally{buttons.forEach(b=>b.disabled=false);if(remotePushCurrent(ctx))renderPushOnboarding()}
}
$('push-enable').onclick=activateRemotePush;
$('notice-enable').onclick=activateRemotePush;
$('push-onboarding-enable').onclick=activateRemotePush;
$('push-onboarding-later').onclick=()=>{if(uid)localStorage.setItem(pushDismissKey(uid),localDay());if($('push-onboarding').open)$('push-onboarding').close()};
$('push-onboarding').addEventListener('cancel',e=>{e.preventDefault();$('push-onboarding-later').click()});
$('push-disable').onclick=async()=>{if(remotePushSigningOut||!uid)return;const b=$('push-disable'),ctx={account:uid,g:generation};b.disabled=true;try{const result=await queueRemotePush(c=>unregisterRemotePush(c));if(remotePushCurrent(ctx))pushStatus(result)}catch(e){if(remotePushCurrent(ctx))pushStatus('Não foi possível desativar: '+pushStepError(e))}finally{b.disabled=false;if(remotePushCurrent(ctx))renderPushOnboarding()}};
$('push-test').onclick=async()=>{if(!uid)return;const b=$('push-test'),ctx={account:uid,g:generation};b.disabled=true;pushStatus('Solicitando teste ao Firebase...');try{const result=await remotePushTest();if(remotePushCurrent(ctx))pushStatus(result)}catch(e){if(remotePushCurrent(ctx))pushStatus('Teste remoto falhou: '+e.message)}finally{b.disabled=false}};
$('push-settings-shortcut').onclick=()=>{go('alerts');$('push-settings-details').open=true;$('push-settings-details').scrollIntoView({block:'start'})};

// 3.10.13 — Comunicados internos publicados pela CONTROL. Não exigem Firebase.
// RPC protegido: o servidor exige conta autenticada com e-mail confirmado.
function resetCommunications(){
 communicationRows=[];communicationRequest=null;communicationLast=0;
 const el=$('communications-status');if(el)el.textContent='Comunicados: aguardando conexão.';
 const menu=$('alert-menu');if(menu)menu.textContent='🔔 Notificações inteligentes';
 const count=$('notice-count');if(count)count.textContent='';
}
function communicationNoticeRows(){
 return communicationRows.map(r=>({key:'communication:'+r.id,page:'alerts',category:'Comunicado',title:r.title,
  detail:r.body+'\n\nEquipe ALIVI IA\nPublicado em '+new Date(r.published_at).toLocaleString('pt-BR'),urgent:false}));
}
async function loadCommunications(force=false){
 if(!uid||!session)return;
 if(communicationRequest)return communicationRequest;
 if(!force&&Date.now()-communicationLast<60000)return;
 const who=uid,g=generation,current=()=>uid===who&&generation===g&&!!session;
 const status=$('communications-status');
 communicationLast=Date.now();
 if(force&&status)status.textContent='Consultando comunicados da sua ALIVI...';
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);
 const task=(async()=>{
  try{
   const token=await getToken();if(!current()||!token)return;
   const r=await fetch(SB+'/rest/v1/rpc/alivi_mobile_list_communications',{method:'POST',cache:'no-store',signal:controller.signal,
    headers:{apikey:PUB,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});
   const rows=await r.json().catch(()=>null);if(!current())return;
   if(!r.ok)throw Error(rows?.message||'HTTP '+r.status);
   if(!Array.isArray(rows))throw Error('Resposta inesperada.');
   communicationRows=rows.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&typeof x.body==='string'&&Number.isFinite(Date.parse(x.published_at))).slice(0,50);
   if(status)status.textContent=communicationRows.length?'Comunicados da sua ALIVI: '+communicationRows.length+' disponíveis.':'Nenhum comunicado publicado.';
   renderAlerts();
  }catch(e){if(current()&&status)status.textContent='Não foi possível consultar os comunicados. Toque em Atualizar alertas. '+(e.name==='AbortError'?'Tempo de conexão excedido.':String(e.message||e).slice(0,160));}
  finally{clearTimeout(timeout);}
 })();
 communicationRequest=task;
 try{await task}finally{if(communicationRequest===task)communicationRequest=null;}
}
setInterval(()=>{if(uid&&!document.hidden)void loadCommunications();},60000);
document.addEventListener('visibilitychange',()=>{if(uid&&!document.hidden)void loadCommunications();});
window.addEventListener('online',()=>{if(uid)void loadCommunications(true);});

$('daily-refresh').addEventListener('click',aliviRefreshDaily);


// ALIVI FEEDBACK 3.10.5: envio EXPLÍCITO; não envia histórico nem memórias.
const feedbackLabels={suggestion:'Sugestão',bug:'Problema',feature:'Nova função',other:'Outro'};
const feedbackStatuses={received:'Recebido',reviewing:'Em análise',planned:'Planejado',resolved:'Resolvido',closed:'Encerrado'};
let feedbackBusy=false,feedbackRec=null;
function feedbackInfo(text){$('feedback-status').textContent=text}
function feedbackRow(entry){
 const d=document.createElement('div');d.className='item';
 const tag=document.createElement('span');tag.className='feedback-tag';tag.textContent=(feedbackLabels[entry.category]||'Mensagem')+' • '+(feedbackStatuses[entry.status]||entry.status);
 const date=document.createElement('small');date.textContent=new Date(entry.created_at).toLocaleString('pt-BR');
 const p=document.createElement('p');p.textContent=entry.body;
 d.append(tag,date,p);
 if(entry.owner_reply){const reply=document.createElement('p');reply.textContent='Equipe ALIVI: '+entry.owner_reply;d.append(reply)}
 return d;
}
async function loadFeedbackMine(){
 if(!uid)return;
 const user=uid;
 const list=$('feedback-list');list.textContent='Consultando suas mensagens...';
 try{const token=await getToken();if(uid!==user)return;
 const url=SB+'/rest/v1/alivi_feedback_messages?select=id,category,body,app_version,status,owner_reply,created_at&user_id=eq.'+encodeURIComponent(user)+'&order=created_at.desc&limit=15';
 const r=await fetch(url,{headers:{apikey:PUB,Authorization:'Bearer '+token},cache:'no-store'});
 const rows=await r.json().catch(()=>[]);if(!r.ok)throw Error(rows.message||'HTTP '+r.status);
 if(uid!==user)return;list.replaceChildren();if(!rows.length){const p=document.createElement('p');p.className='hint';p.textContent='Nenhum feedback enviado ainda.';list.append(p)}
 for(const row of rows)list.append(feedbackRow(row));
 }catch(e){if(uid===user)list.textContent='Não foi possível carregar. '+e.message}
}
$('feedback-refresh').addEventListener('click',loadFeedbackMine);
$('feedback-form').addEventListener('submit',async ev=>{
 ev.preventDefault();if(!uid||feedbackBusy)return;
 const text=$('feedback-body').value.trim();if(text.length<3||text.length>1800){feedbackInfo('Digite entre 3 e 1800 caracteres.');return}
 if(!window.confirm('Enviar esta mensagem para a equipe ALIVI? Apenas o texto deste formulário será compartilhado.'))return;
 feedbackBusy=true;$('feedback-send').disabled=true;feedbackInfo('Enviando à equipe ALIVI...');
 const who=uid;
 try{const token=await getToken();if(!token||uid!==who)throw Error('Entre novamente para enviar.');
 const r=await fetch(SB+'/rest/v1/alivi_feedback_messages',{method:'POST',headers:{apikey:PUB,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({user_id:who,category:$('feedback-category').value,body:text,app_version:VERSION})});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.message||'HTTP '+r.status)}
 if(uid===who){$('feedback-body').value='';feedbackInfo('Mensagem enviada e registrada. Obrigado por ajudar a ALIVI!');await loadFeedbackMine()}
 }catch(e){feedbackInfo('Não foi possível enviar: '+e.message)}finally{feedbackBusy=false;$('feedback-send').disabled=false}
});
const FeedbackRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
$('feedback-dictate').addEventListener('click',()=>{
 if(!FeedbackRecognition){feedbackInfo('Ditado não disponível neste navegador. Escreva sua mensagem.');return}
 if(feedbackRec){feedbackRec.stop();return}
 if(voiceModeOn)setVoiceMode(false);
 const rec=new FeedbackRecognition();feedbackRec=rec;rec.lang='pt-BR';rec.interimResults=true;rec.continuous=false;
 const previous=$('feedback-body').value.trim();let words='';
 $('feedback-dictate').textContent='■ Parar ditado';feedbackInfo('🎙 Ouvindo. Sua fala será escrita, mas não enviada automaticamente.');
 rec.onresult=e=>{let s='';for(let i=0;i<e.results.length;i++)s+=(e.results[i][0]?.transcript||'')+' ';words=s.trim();$('feedback-body').value=(previous+' '+words).trim()};
 rec.onerror=e=>feedbackInfo('Microfone: '+(e.error||'indisponível'));
 rec.onend=()=>{feedbackRec=null;$('feedback-dictate').textContent='🎙 Ditar mensagem';if(words)feedbackInfo('Texto registrado. Revise e clique em Enviar à equipe.')};
 try{rec.start()}catch(e){feedbackRec=null;$('feedback-dictate').textContent='🎙 Ditar mensagem';feedbackInfo('Não foi possível iniciar o microfone: '+e.message)}
});
// 3.11.7 — instalação e identificação da versão, exclusivamente no escopo atual.
let aliviInstallPrompt=null;
function aliviInstalled(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}
function aliviInstallUI(){for(const id of ['alivi-install','auth-install'])$(id).hidden=aliviInstalled();}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();aliviInstallPrompt=e;aliviInstallUI()});
window.addEventListener('appinstalled',()=>{aliviInstallPrompt=null;aliviInstallUI()});
async function aliviInstall(){if(aliviInstalled())return;if(aliviInstallPrompt){const p=aliviInstallPrompt;aliviInstallPrompt=null;await p.prompt();return;}alert(/iPhone|iPad|iPod/i.test(navigator.userAgent)?'No Safari, toque em Compartilhar e Adicionar à Tela de Início.':'Abra o menu do navegador e procure Instalar aplicativo ou Adicionar à tela inicial. Se não aparecer, o navegador não oferece instalação neste momento.');}
$('alivi-install').onclick=aliviInstall;$('auth-install').onclick=aliviInstall;aliviInstallUI();
// 3.11.21 — atualização verificada, sem recarga enquanto houver trabalho não salvo.
let aliviUpdateChecking=false,aliviUpdateSnooze=0,aliviUpdateReloading=false;
const aliviUpdateDrafts=['message','title','content','feedback-body','project-name','agenda-title','finance-title','business-title','stock-title','finance-amount','business-amount','stock-amount','finance-account','business-account'];
function aliviSafeReload(){
 const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));
 return !document.hidden&&!q.has('code')&&!q.has('error')&&!q.has('error_code')&&!h.has('access_token')&&!h.has('error')&&!h.has('error_code')&&!$('login').disabled&&!$('google-login').disabled&&!(!uid&&($('password').value||$('email').value.trim()))&&!refreshing&&!busy&&!syncing&&!mgRunning&&!voiceLoading&&!voiceModeOn&&!feedbackBusy&&!feedbackRec&&!remotePushSigningOut&&!aliviPushCheck&&!remotePushRestoreTask&&!document.querySelector('dialog[open]')&&!Object.keys(pending).length&&!Object.keys(edits).length&&!agendaEditing&&!aliviPendingImage&&!$('page-reports').classList.contains('active')&&!aliviUpdateDrafts.some(id=>String($(id)?.value||'').trim());
}
function aliviNewer(v){const x=v.split('.').map(Number),y=VERSION.split('.').map(Number);for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}return false;}
function aliviUpdateStatus(text){$('updateStatus').textContent=text;$('alivi-update-detail').textContent=text;}
function aliviUpdateNotice(version,text,force=false){aliviUpdateStatus(text);$('alivi-update-target').textContent=version;const n=$('alivi-update-banner');n.hidden=!(force||Date.now()>=aliviUpdateSnooze);}
function aliviUpdateHide(){$('alivi-update-banner').hidden=true;}
$('alivi-update-now').onclick=()=>void aliviCheckVersion(true);
$('alivi-update-later').onclick=()=>{aliviUpdateSnooze=Date.now()+600000;aliviUpdateHide();};
async function aliviUpdateFetch(path){const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);try{const u=new URL(path,location.href);u.searchParams.set('alivi-update-check',String(Date.now()));const r=await fetch(u.href,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('Servidor indisponível');return await r.text();}finally{clearTimeout(timer);}}
async function aliviUpdatePublished(version){const [html,app,sw]=await Promise.all([aliviUpdateFetch('./index.html'),aliviUpdateFetch('./app.js?v='+version),aliviUpdateFetch('./sw.js')]);return html.includes('app.js?v='+version+'"')&&app.includes("const VERSION='"+version+"'")&&sw.includes("alivi-homologacao-v"+version+"'");}
function aliviWorkerVersion(worker){return new Promise(resolve=>{if(!worker||typeof MessageChannel==='undefined')return resolve('');const channel=new MessageChannel();let timer;const done=v=>{clearTimeout(timer);channel.port1.close();resolve(v||'');};timer=setTimeout(()=>done(''),700);channel.port1.onmessage=e=>done(e.data?.version);try{worker.postMessage({type:'ALIVI_VERSION'},[channel.port2]);}catch{done('');}});}
async function aliviWorkerReady(version){
 if(!navigator.serviceWorker)return true;const scope=new URL('./',location.href).href;let reg=await navigator.serviceWorker.getRegistration(scope);if(!reg)reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});if(reg.scope!==scope)return false;
 await reg.update();
 for(let i=0;i<20;i++){
  if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'});
  if(!reg.installing&&!reg.waiting&&await aliviWorkerVersion(reg.active)===version){const controller=navigator.serviceWorker.controller;if(controller&&await aliviWorkerVersion(controller)===version)return true;if(!controller)return true;}
  await new Promise(resolve=>setTimeout(resolve,500));
 }return false;
}
async function aliviCheckVersion(manual=false){
 if(aliviUpdateChecking||aliviUpdateReloading)return;aliviUpdateChecking=true;let target='';
 try{
  const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),10000);let v;try{const r=await fetch('./version.json?check='+Date.now(),{cache:'no-store',signal:ctl.signal});if(!r.ok)throw Error('Servidor indisponível');v=await r.json();}finally{clearTimeout(timeout);}if(!/^\d+\.\d+\.\d+$/.test(v.version))throw Error('Versão inválida');target=v.version;
  const newer=aliviNewer(target);$('alivi-version-available').textContent='Versão publicada: '+target+(target===VERSION?' (atualizada)':newer?' — atualização disponível.':' — versão instalada mais recente.');
  if(!newer){aliviUpdateHide();aliviUpdateStatus('ALIVI atualizada: '+VERSION+'.');return;}
  if(!aliviSafeReload()){aliviUpdateNotice(target,'Nova versão disponível. Conclua a operação, feche a janela aberta ou salve o rascunho; a atualização será retomada automaticamente.',manual);return;}
  const key='alivi-teste-update-attempt:'+target,last=Number(sessionStorage.getItem(key)||0);if(!manual&&Date.now()-last<60000){aliviUpdateNotice(target,'Nova versão detectada. Aguardando nova tentativa automática.');return;}
  if(!await aliviUpdatePublished(target)){aliviUpdateNotice(target,'O GitHub ainda está publicando os arquivos. Tentaremos novamente.',manual);return;}
  aliviUpdateNotice(target,'Preparando os arquivos da nova versão. Você pode continuar usando a ALIVI.',manual);
  if(!await aliviWorkerReady(target)){aliviUpdateNotice(target,'A nova versão ainda não está pronta no navegador. Tentaremos novamente; você também pode usar Atualizar minha ALIVI.',manual);return;}
  if(!aliviSafeReload()){aliviUpdateNotice(target,'Atualização pronta. Será aplicada assim que você concluir a operação.',manual);return;}
  sessionStorage.setItem(key,String(Date.now()));aliviUpdateReloading=true;aliviUpdateStatus('Aplicando a versão '+target+'...');try{location.reload();}catch(e){aliviUpdateReloading=false;throw e;}
 }catch(e){if(target&&aliviNewer(target))aliviUpdateNotice(target,'Não foi possível concluir a atualização. Tentaremos novamente quando a conexão estiver disponível.',manual);else{$('alivi-version-available').textContent='Versão publicada: não foi possível consultar.';if(manual)aliviUpdateStatus('Não foi possível verificar a atualização. Confira a conexão.');}}
 finally{aliviUpdateChecking=false;}
}
setInterval(()=>void aliviCheckVersion(),30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void aliviCheckVersion()});window.addEventListener('focus',()=>void aliviCheckVersion());window.addEventListener('online',()=>void aliviCheckVersion());

// 3.11.12 — confirmação local de ações, individual e discreta.
let aliviSilentWrite=false;
function aliviNoticeException(q){const re=/[,;.!\s]+(?:mas\s+)?(?:n[aã]o\s+precisa\s+(?:me\s+)?(?:avisar|notificar|enviar(?:\s+me)?(?:\s+(?:um|uma|o|a))?(?:\s+(?:aviso|notifica[cç][aã]o|lembrete))?)|sem\s+(?:aviso|notifica[cç][aã]o)(?:\s+extern[ao])?|n[aã]o\s+(?:me\s+)?(?:avise|notifique|envie\s+(?:uma?\s+)?notifica[cç][aã]o))\s*(?:disso|sobre isso|deste registro)?[.!?]*$/iu;const m=String(q).match(re);return m?{text:q.slice(0,m.index).trim(),silent:true}:{text:q,silent:false};}
const aliviReceiptKey=account=>'alivi-teste-receipts-v1:'+account;
function aliviReceiptRows(){if(!uid)return [];try{return JSON.parse(localStorage.getItem(aliviReceiptKey(uid))||'[]').filter(r=>r&&r.key&&r.category&&r.title&&r.detail).slice(0,100);}catch{return [];}}
async function aliviReceipt(category,id,g){const account=uid;if(!account||g!==generation)return;const p=noticePrefs();if(!p.auto)return;const key='receipt:'+id;const rows=aliviReceiptRows();if(rows.some(r=>r.key===key))return;const row={key,page:'home',category,title:category==='Relatório'?'Relatório disponível':'Registro confirmado: '+category,detail:'Confira os detalhes na sua ALIVI.',urgent:false};try{localStorage.setItem(aliviReceiptKey(account),JSON.stringify([row,...rows].slice(0,100)));renderAlerts();}catch{}if(!noticePermission()||aliviPushOptOut(account)||!remotePushConsent(account)||(p.quiet&&(new Date().getHours()>=22||new Date().getHours()<6)))return;try{if(g===generation&&uid===account)await showSystemNotice('ALIVI TESTE • '+category,row.title,key);}catch{if(g===generation)pushStatus('Confirmação registrada em Notificações; aviso do sistema não exibido.');}}
function aliviOpenReports(){const d=localDay();$('report-start').value=d.slice(0,7)+'-01';$('report-end').value=d;$('report-preview').replaceChildren();$('report-status').textContent='Selecione o período e o tipo. Nenhum lançamento será alterado.';}
$('report-form').addEventListener('submit',async e=>{e.preventDefault();if(!uid||busy)return;const g=generation,button=e.submitter;const kind=$('report-kind').value,start=$('report-start').value,end=$('report-end').value,mode=$('report-mode').value; if(!validDay(start)||!validDay(end)||start>end){$('report-status').textContent='Confira o período.';return;}if(kind==='stock'&&mode!=='all'){$('report-status').textContent='Selecione relatório completo para estoque.';return;}busy=true;try{await syncManagement();if(g!==generation)return;if(!ledger[kind].length&&!$('management-sync').textContent.startsWith('Sincronizado'))throw Error('Não foi possível confirmar os dados no servidor. Relatório zerado não emitido.');const company=await aliviReportCompany(kind,g);if(g!==generation)return;const text=AliviReports.build({kind,mode,start,end,company},ledger,$('management-sync').textContent);$('report-preview').replaceChildren();AliviReports.render(text,$('report-preview'));$('report-status').textContent='Relatório disponível. '+$('management-sync').textContent;if(button?.id==='report-pdf')AliviReports.download(text);void aliviReceipt('Relatório',crypto.randomUUID(),g);}catch(e){if(g===generation)$('report-status').textContent='Falha: '+e.message;}finally{busy=false;}});
void restore().finally(()=>void aliviCheckVersion());
