// Các đường dẫn đều tương đối để dùng được cả ở / và /ten-kho/.
const pending = new Map(), localFiles = new Map();
const fromDisk = location.protocol === 'file:';
let first, second, W, G, DL, TT, GEN, RD, RN, CA, MWD, CMP, CPY, STR, strokeIndex;
let bankData={}, levelRun=0, strokeObserver;
const CH = {};
const label = n => 'HSK '+(n>15?2:1)+' · Bài '+(n>15?n-15:n);
function cached(path, fn) {
 if (!pending.has(path)) {
  const task=fn().catch(err=>{pending.delete(path);throw err});
  pending.set(path,task);
 }
 return pending.get(path)
}
function data(name) {
 const path='data/'+name+'.json';
 return cached(path,async()=>{
  if(fromDisk){
   const file=localFiles.get(path);
   if(!file)throw Error('Thiếu '+path);
   return JSON.parse(await file.text())
  }
  const response=await fetch(path);
  if(!response.ok)throw Error(path+' HTTP '+response.status);
  return response.json()
 })
}
function loadScript(path) {
 return cached(path,()=>new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=path;
  script.onload=resolve;
  script.onerror=()=>{script.remove();reject(Error(path))};
  document.head.append(script)
 }))
}
function tryAgain(host, message, retry){
 host.innerHTML='<div role="alert" class="load-error"><span></span> <button class="btn">Thử lại</button></div>';
 host.querySelector('span').textContent=message;
 host.querySelector('button').onclick=retry
}
async function start(){
 const status=$('startup');
 status.hidden=false;
 status.textContent='Đang tải từ vựng…';
 try{
  first=await data('hsk1');
  ({GEN,RD,RN,CA,MWD,CMP,CPY,STR,strokeIndex}=first);
  applyLevel(1);
  status.hidden=true;
  document.querySelectorAll('.top,.page').forEach(el=>el.inert=false);
  hdraw()
 }catch(e){
  console.warn(e);
  if(fromDisk)return pickFolder(true);
  tryAgain(status,'Chưa tải được dữ liệu HSK 1. Kiểm tra kết nối và thư mục data.',start)
 }
}
// Khi mở bằng file://, trình duyệt chặn fetch JSON. Chỉ đọc tệp được chọn tại máy.
function pickFolder(failed=false){
 const host=$('startup');
 host.innerHTML='<h2>Mở bản trên máy</h2><p>'+(failed?'Chưa tìm thấy dữ liệu hợp lệ. ':'')+
  'Chọn thư mục <b>data</b> đã giải nén cùng index.html. Trình duyệt chỉ đọc các tệp JSON trên thiết bị của bạn.</p>'+
  '<label class="btn pri" for="pickData">Chọn thư mục data</label><input type="file" id="pickData" webkitdirectory multiple hidden>';
 $('pickData').onchange=e=>{
  localFiles.clear(); pending.clear();
  for(const file of e.target.files){
   const match=file.webkitRelativePath.match(/(?:^|\/)(data\/(?:strokes\/)?[a-z0-9-]+\.json)$/i);
   if(match)localFiles.set(match[1],file)
  }
  start()
 }
}
function showLoad(target,text,action){
 target.hidden=false;target.innerHTML='';
 const msg=document.createElement('span');
 msg.textContent=text;target.append(msg);
 if(action){
  const btn=document.createElement('button');
  btn.className='btn';btn.textContent='Thử lại';btn.onclick=action;target.append(btn)
 }
}
function cancelLevel(){
 ++levelRun;
 $('loadingLevel').hidden=true;
 document.querySelectorAll('[data-level][aria-busy]').forEach(el=>el.removeAttribute('aria-busy'))
}
async function change(l){
 cancelLevel();
 const current=levelRun;
 if(l===level)return;
 if(l!==1&&!second){
  const target=document.querySelector('[data-level="'+l+'"]');
  target.setAttribute('aria-busy','true');
  showLoad($('loadingLevel'),'Đang tải HSK 2…');
  try{
   const next=await data('hsk2');
   if(current!==levelRun)return;
   second=next;
   for(const [k,obj] of Object.entries({CA,CPY,RD}))Object.assign(obj,next[k]);
  }catch(e){
   if(current!==levelRun)return;
   console.warn(e);
   showLoad($('loadingLevel'),'Chưa tải được HSK 2.',()=>change(l));
   return
  }finally{
   if(current===levelRun)target.removeAttribute('aria-busy')
  }
 }
 $('loadingLevel').hidden=true;
 applyLevel(l)
}
async function loadReadings(host,show){
 if(!second.lex){
  host.innerHTML='<p role="status" class="load-note">Đang tải bài đọc…</p>';
  try{
   const {tokens,lex}=await data('readings-hsk2');
   for(const [id,lines] of Object.entries(tokens))second.DL[id][3]=lines;
   second.lex=lex;
  }catch(e){
   console.warn(e);
   if(host.isConnected)tryAgain(host,'Chưa tải được bài đọc.',()=>loadReadings(host,show));
   return
  }
 }
 if(host.isConnected)show()
}
async function launchQuiz(button){
 range=+$('range').value;
 if(!mode)return startTest();
 const wanted=range?(range<=15?1:2):level;
 const which= wanted?[wanted]:[1,2];
 const before=button.innerHTML;
 const controls=document.querySelectorAll('#range,[data-mode]');
 controls.forEach(el=>el.disabled=true);
 button.disabled=true;
 button.textContent='Đang tải câu hỏi…';
 try{
  const packs=await Promise.all(which.map(n=>data('quiz-hsk'+n)));
  if(!button.isConnected)return;
  bankData=Object.assign({},...packs)
 }catch(e){
  if(button.isConnected)$('instruction').textContent='Chưa tải được câu hỏi. Kiểm tra kết nối rồi bấm Bắt đầu để thử lại.';
  console.warn(e);return
 }finally{
  controls.forEach(el=>el.disabled=false);button.disabled=false;button.innerHTML=before
 }
 if(button.isConnected)startTest()
}
function audioUrl(id){
 const [b,k]=id.split('.');
 return 'audio/hsk'+(b>15?2:1)+'/bai-'+String((b-1)%15+1).padStart(2,'0')+'-'+k+'.mp3'
}
async function initDrawing(){
 if(MD)return;
 const host=$('cand');
 try{
  const points=await data('handwriting');
  if(!MD)buildMD(points);
  if(strokes.length)recog();
  else host.innerHTML='<span class="hint">Vẽ từng nét chữ Hán vào ô. Chọn chữ gợi ý để tìm từ.</span>'
 }catch(e){
  console.warn(e);tryAgain(host,'Chưa tải được dữ liệu nhận diện.',initDrawing)
 }
}
function startStrokes(cs){
 const host=$('strokeArea');
 if(!host)return;
 if(!cs.length){host.textContent='Không có chữ Hán.';return}
 if(!('IntersectionObserver' in window))return drawStrokes(host,cs);
 strokeObserver?.disconnect();
 strokeObserver=new IntersectionObserver(([entry],observer)=>{
  if(entry.isIntersecting){
   observer.disconnect();
   if(host.isConnected)drawStrokes(host,cs)
  }
 },{root:$('m'),rootMargin:'240px 0px'});
 strokeObserver.observe(host)
}
async function drawStrokes(host,cs){
 host.textContent='Đang tải nét viết…';
 const packs=[...new Set(cs.map(c=>strokeIndex[c][0]))];
 try{
  const groups=await Promise.all([
   ...packs.map(n=>data('strokes/'+n)),loadScript('js/vendor/hanzi-writer.min.js')
  ]);
  if(!host.isConnected)return;
  Object.assign(CH,...groups.slice(0,-1));
  const tot=cs.map(c=>strokeIndex[c][1]);
  const wrt=cs.map((c,n)=>`<div class="cb"><b style="font:700 20px var(--han)">${c}</b> · ${tot[n]} nét<div class="ch" style="margin-top:8px"><div><div class="hwb" id="hw-${c}"></div><div style="margin-top:6px"><button class="btn" data-anim="${c}"><svg class="ic ic-play" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l14 8-14 8z"/></svg> Xem nét</button><button class="btn" data-quiz="${c}"><svg class="ic ic-pen" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.5 16.5 3a1.5 1.5 0 0 1 2 0l2.5 2.5a1.5 1.5 0 0 1 0 2L8.5 20 3 21Zm10-10 4.5 4.5M13 21h8"/></svg> Luyện viết</button></div></div><div class="th">${CH[c].strokes.map((_,j)=>`<div>${sv(c,j+1,54,true)}${j+1}</div>`).join("")}</div></div></div>`).join("");
  host.innerHTML=wrt;
  new Set(cs).forEach(mkWriter)
 }catch(e){
  console.warn(e);
  if(host.isConnected)tryAgain(host,'Chưa tải được nét viết.',()=>drawStrokes(host,cs))
 }
}

let level=1;
function applyLevel(l){
 level=l;
 W=l===1?first.W:l===2?second.W:first.W.concat(second.W);
 G=l===1?first.G:l===2?second.G:first.G.concat(second.G);
 DL=l===1?first.DL:l===2?second.DL:{...first.DL,...second.DL};
 TT=l===1?first.TT:l===2?second.TT:{...first.TT,...second.TT};
 for(const b of document.querySelectorAll('[data-level]'))b.setAttribute('aria-pressed',Number(b.dataset.level)===l);
 $('read').hidden=l===1;
 const title=l?'HSK '+l:'HSK 1 + HSK 2';
 $('scope').textContent=title+' · '+W.length+' mục từ';
 $('q').placeholder='Tìm chữ Hán, pinyin, nghĩa hoặc bộ thủ…';
 $('q').value='';bai=0;if(tab==='r'&&l===1)goWords();fuse=null;render();scrollTo(0,0);
}
function countFav(){return W.filter(w=>fav.has(key(w))).length}
function reading(id){
 const [z,v,p,lines]=second.DL[id],b=+id.split('.')[0],k=+id.split('.')[1];
 return `<article class="g reader" data-page="${p}"><h3>Trang ${p} · ${k===4?'Đoạn văn':'Hội thoại '+k}</h3>${p===7?'<p>Ảnh bị cắt phần đầu đoạn văn.</p>':''}${lines.map((tokens,i)=>`<section><button class="btn sound" data-sp="${z[i]}" aria-label="Nghe câu"><svg class="ic ic-sound" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM15.7 8.6a5 5 0 0 1 0 6.8M18.6 5.7a9 9 0 0 1 0 12.6"/></svg></button><div class="line">${tokens.map(([h,py],j)=>py?`<button data-token="${id}:${i}:${j}">${h}</button>`:h).join('')}</div><div class="pys pronunciation">${tokens.map(([h,py])=>py||h).join(' ').replace(/ ([，。！？、])/g,'$1')}</div><p>${v[i]}</p><div class="meaning" hidden></div></section>`).join('')}</article>`
}
function explain(t){
 const [id,i,j]=t.dataset.token.split(':'),[h,py,m]=second.DL[id][3][i][j],el=t.closest('section').querySelector('.meaning');
 const on=t.classList.contains('active');
 t.parentNode.querySelectorAll('button').forEach(x=>x.classList.remove('active'));
 el.hidden=on;if(on)return;
 t.classList.add('active');
 el.innerHTML=`<strong>${h}</strong>${pinyin(py)} — ${m} <button class="btn" data-sp="${h}">Nghe</button>${h.length>1?'<div>'+[...h].map(c=>c+' <i class="pyi">'+second.lex[c][0]+'</i> — '+second.lex[c][1]).join('<br>')+'</div>':''}`;
}
function showReading(){
 const b=+$('book').value;
 $('jump').innerHTML=Object.keys(second.DL).filter(id=>id.startsWith(b+'.')).map(id=>second.DL[id][2]).map(p=>`<button class="btn" onclick="jumpPage(${p})">Tr. ${p}</button>`).join('');
 $('texts').innerHTML=(b===26?'<p>Ảnh bài 11 chỉ có ba hội thoại.</p>':'')+Object.keys(second.DL).filter(id=>id.startsWith(b+'.')).map(reading).join('');
}
function readTab(){
 $('main').innerHTML=`<div class="bookBar"><select id="book" aria-label="Chọn bài">${Object.keys(second.TT).map(b=>`<option value="${b}">Bài ${b-15} · ${second.TT[b]} · Tr. ${Object.keys(second.DL).filter(id=>id.startsWith(b+'.')).map(id=>second.DL[id][2]).join(', ')}</option>`).join('')}</select><p class="stat">Chạm vào từ tiếng Trung để xem pinyin, nghĩa và từng chữ.</p><div id="jump"></div></div><div id="texts"></div>`;
 $('book').value=bai>15?bai:16;$('book').onchange=showReading;showReading()
}
function mix(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Audio bài nghe được tổng hợp bằng mô hình Piper zh_CN-huayan-medium.
const pinyin=p=>`<small class="roman">${p}</small>`;
function speak(text,rate=.84){
 const fail=()=>{const msg='Không phát được âm thanh. Hãy bật âm lượng và cài giọng tiếng Trung (zh-CN) cho trình duyệt.';if($('audioMsg'))$('audioMsg').textContent=msg;else toast(msg)};
 try{
  const synth=window.speechSynthesis,u=new SpeechSynthesisUtterance(text);
  synth.cancel();u.lang='zh-CN';u.rate=rate;
  const voice=synth.getVoices().find(v=>/^zh[-_]CN/i.test(v.lang));
  if(voice)u.voice=voice;
  u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))fail()};
  u.onstart=()=>{if($('audioMsg'))$('audioMsg').textContent='Đang phát…'};
  u.onend=()=>{if($('audioMsg'))$('audioMsg').textContent=''};
  synth.speak(u)
 }catch(e){fail()}
}
function dialogue(id){
 const [z,v,py,pattern,note,j,h,hp,blank,bpy,pp]=bankData[id],b=parseInt(id),k=id.split('.')[1];
 const pair=(a,p)=>a.map((line,i)=>`<span><b>${i?'B':'A'}</b><div>${line}${p?pinyin(p[i]):''}</div></span>`).join('');
 const cn=pair(z,py),vi=pair(v),source=k==='d'?'Giao tiếp hằng ngày':'Hội thoại '+k+(b>15?' · Trang '+DL[id][2]:'');
 let prompt=mode===1?cn:vi,correct=mode===1?vi:cn;
 if(mode===3){
 prompt='<div class="listen"><button class="btn pri" id="play"><svg class="ic ic-play" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l14 8-14 8z"/></svg> Nghe hội thoại</button><button id="slow" class="btn">Nghe chậm</button><small id="audioMsg" role="status"></small></div>';correct=vi;
 }
 if(mode===4){
 const a=z.slice(),p=py.slice();a[j]=blank;p[j]=bpy;
 prompt=blank+pinyin(bpy)+'<div class="clue">'+v[j]+'</div>';correct=h+pinyin(hp)
 }
 return {b,id,source,prompt,correct,audio:z.join(' '),note:`<div class="pair">${cn}</div><div class="pair translation">${vi}</div><h3>Giải thích ngữ pháp</h3><strong>${pattern}</strong>${pinyin(pp)}${note}`};
}
function flashSetup(){
 $('main').innerHTML=`<section class="g test"><h2>Chọn bộ thẻ</h2><p class="intro">Lật thẻ để xem nghĩa và ví dụ. Đánh dấu những từ bạn muốn ôn lại.</p><select id="deck" aria-label="Bộ thẻ"><option value="0">Tất cả bài · ${W.length} thẻ</option>${countFav()?'<option value="fav">★ Từ yêu thích</option>':''}${Object.keys(TT).map(n=>`<option value="${n}">${label(n)} · ${TT[n]}</option>`).join('')}</select><button class="btn pri" id="deal">Bắt đầu học <svg class="ic ic-arrow" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button></section>`;
 $('deck').value=bai;
 $('deal').onclick=()=>{const n=$('deck').value;flash(mix(W.filter(w=>n==='fav'?fav.has(key(w)):!+n||w[0]==n)))}
}
function flash(cards){scrollTo({top:0,behavior:"instant"});
 let i=0,again=[],back=false;
 const draw=()=>{
 if(i===cards.length){
 $('main').innerHTML=`<section class="g test"><h2>Hoàn thành lượt học</h2><p>Đã nhớ ${i-again.length}/${i} thẻ</p>${again.length?'<button id="repeat" class="btn pri">Ôn lại '+again.length+' thẻ</button>':''}<button class="btn" id="other">Chọn bộ thẻ</button></section>`;
 if($('repeat'))$('repeat').onclick=()=>flash(mix(again));$('other').onclick=flashSetup;return}
 const [b,,h,p,pos,m,,,ex]=cards[i];
 $('main').innerHTML=`<section class="g test"><strong>${label(b)} · Thẻ ${i+1}/${cards.length}</strong><progress max="${cards.length}" value="${i+1}"></progress><button class="face" id="flip"><strong>${h}</strong>${pinyin(p)}${back?`<div>${m}</div><small>${pos}</small>${ex?'<div class="eg">'+ex[0]+pinyin(ex[1])+ex[2]+'</div>':''}`:''}<small><svg class="ic ic-rotate" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2.5 7.5M3 5v6h6"/></svg> Chạm để lật thẻ</small></button><button class="btn" data-sp="${h}"><svg class="ic ic-sound" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM15.7 8.6a5 5 0 0 1 0 6.8M18.6 5.7a9 9 0 0 1 0 12.6"/></svg> Nghe</button><button class="btn" id="retry">Cần ôn</button><button class="btn pri" id="known">Đã nhớ <svg class="ic ic-check" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg></button><p><button id="other">Đổi bộ thẻ</button></p></section>`;
 $('flip').onclick=()=>{back=!back;draw()};
 $('retry').onclick=()=>{again.push(cards[i]);$('known').click()};
 $('known').onclick=()=>{i++;back=false;draw()};$('other').onclick=flashSetup
 };draw()
}
let voicePlayer;
function silence(){
 if(voicePlayer){
  const previous=voicePlayer;voicePlayer=null;
  previous.pause();previous.removeAttribute('src');previous.load()
 }
 if($('audioMsg'))$('audioMsg').textContent='';
 window.speechSynthesis?.cancel()
}
function hear(q,slow=false){
 silence();
 
 const audio=voicePlayer=new Audio(audioUrl(q.id));
 audio.playbackRate=slow?.72:1;
 const state=t=>{if(voicePlayer===audio&&$('audioMsg'))$('audioMsg').textContent=t};
 state('Đang tải âm thanh…');
 audio.onplaying=()=>state(slow?'Đang phát chậm…':'Đang phát…');
 audio.onended=()=>state('Đã nghe xong');
 audio.play().catch(e=>{
 if(audio!==voicePlayer)return;
 if(e.name==='NotAllowedError')state('Bấm Nghe hội thoại để phát.');
 else speak(q.audio,slow?.58:.84)
 })
}
const modes=['Từ vựng','Trung → Việt','Việt → Trung','Luyện nghe','Điền từ'];
let mode=0,range=0,qs,idx,score,errors;
function quizTab(){silence();
 range=bai;
 $('main').innerHTML=`<div class="g test"><h2>Chọn dạng bài</h2><div class="formats">${modes.map((s,i)=>`<button data-mode="${i}"><i aria-hidden="true">${['字','中 → VI','VI → 中','<svg width="26" height="22" viewBox="0 0 26 22"><path d="M2 9v4m5-8v12m6-15v18m6-15v12m5-8v4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>','填'][i]}</i>${s}</button>`).join('')}</div><p id="instruction"></p><select id="range" aria-label="Chọn bài"><option value="0">Tất cả bài</option>${Object.keys(TT).map(n=>`<option value="${n}">${label(n)} · ${TT[n]}</option>`).join('')}</select><button class="btn pri" id="start">Bắt đầu <svg class="ic ic-arrow" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button></div>`;
 $('range').value=range;
 function select(i){
  mode=i;
  document.querySelectorAll('[data-mode]').forEach(t=>t.setAttribute('aria-pressed',+t.dataset.mode===i));
  $('instruction').textContent=(mode===3?'Nghe hai lượt lời rồi chọn bản dịch tiếng Việt.':mode===4?'Chọn từ còn thiếu theo gợi ý tiếng Việt.':mode?'Chọn bản dịch đúng cho cả hai lượt lời.':'Chọn nghĩa tiếng Việt đúng.')+' Mỗi lượt tối đa 10 câu.';
 }
 document.querySelectorAll('[data-mode]').forEach(t=>t.onclick=()=>select(+t.dataset.mode));
 select(mode);
 $('start').onclick=e=>launchQuiz(e.currentTarget)
}
function testBank(){
 if(mode)return Object.keys(bankData).filter(id=>TT[parseInt(id)]&&(!range||parseInt(id)===range)).map(dialogue);
 return W.filter(w=>!range||w[0]===range).map(w=>{
 const [b,k,h,py,pos,m,p,kind,ex]=w;
 return {b,h,source:'Từ vựng',prompt:`<div class="big">${h}</div><div class="pys pronunciation">${py}</div>`,correct:m,note:`<strong>${pos==='—'?h:pos}</strong> · ${GEN[kind]||'Cách dùng trong câu'}${ex?'<div class="eg">'+ex[0]+pinyin(ex[1])+ex[2]+'</div>':''}`};
 });
}
function startTest(){
 const bank=testBank();
 const unique=mode?bank:[...new Map(mix(bank.slice()).map(q=>[q.h,q])).values()];
 qs=mix(unique).slice(0,10);
 for(const q of qs){
 const other=mode?bank.filter(x=>x.b===q.b&&x.id!==q.id):bank.filter(x=>x.h!==q.h);
 const excluded=new Set(mode?[q.correct]:W.filter(w=>w[2]===q.h).map(w=>w[5]));
 q.options=mix([q.correct,...[...new Set(mix(other).map(x=>x.correct).filter(s=>!excluded.has(s)))].slice(0,3)]);
 }
 score=idx=0;errors=[];question()
}
function question(){silence();
 scrollTo({top:0,behavior:'instant'});
 if(idx===qs.length){
 $('main').innerHTML=`<div class="g test"><h2>${modes[mode]} · Kết quả ${score}/${qs.length}</h2>${errors.length?'<h3>Ôn lại câu sai</h3>'+errors.map(q=>`<details class="review"><summary>${label(q.b)} · ${q.source}</summary><div class="pair">${mode===3?"Nghe hội thoại":q.prompt}</div><p>Bạn chọn</p><div class="pair">${q.chosen}</div><p>Đáp án đúng</p>${mode>0&&mode<4?'':`<div class="pair">${q.correct}</div>`}<div class="why">${q.note}</div></details>`).join(''):'Bạn đã trả lời đúng tất cả!'}<button class="btn pri" id="again">Làm lại</button><button class="btn" id="setup">Đổi bài hoặc dạng đề</button></div>`;
 $('again').onclick=startTest;$('setup').onclick=()=>{quizTab();$('range').value=qs[0].range||0};return
 }
 const q=qs[idx];q.range=range;
 $('main').innerHTML=`<div class="g test running"><strong>${modes[mode]} · Câu ${idx+1}/${qs.length} · Đúng ${score}</strong><progress max="${qs.length}" value="${idx}"></progress><p>${label(q.b)} · ${q.source}</p><div class="${mode?'pair prompt':''}">${q.prompt}</div>${q.options.map((a,i)=>`<button class="btn option ${mode?'pair':''}" data-answer="${i}">${a}</button>`).join('')}<div id="feedback" aria-live="polite"></div><button class="backSetup" onclick="quizTab()">Đổi dạng bài</button></div>`
 if(mode===3){$('play').onclick=()=>hear(q);$('slow').onclick=()=>hear(q,true);$('play').click()}
}
function answer(t){
 if(t.disabled)return;
 silence();const q=qs[idx];q.chosen=q.options[+t.dataset.answer];const ok=q.chosen===q.correct;
 if(ok)score++;else errors.push(q);
 document.querySelectorAll('.option').forEach((x,i)=>{x.disabled=true;if(q.options[i]===q.correct)x.classList.add('correct');else if(x===t)x.classList.add('wrong')});
 document.querySelector('.test progress').value=idx+1;
 $('feedback').innerHTML=`<div class="why"><strong class="${ok?'rightAnswer':'tryAgain'}">${ok?'Chính xác!':'Chưa đúng'}</strong>${mode>0&&mode<4?'<h3>Hội thoại đúng</h3>':`<div class="pair solution">Đáp án đúng · ${q.correct}</div>`}${mode?'':'<h3>Cách dùng và ngữ pháp</h3>'}${q.note}</div><button class="btn pri" id="next">${idx+1===qs.length?'Xem kết quả':'Câu tiếp theo →'}</button>`;
 $('next').onclick=()=>{idx++;question()};
 $('feedback').scrollIntoView({block:'nearest'})
}
function jumpPage(p){
 const el=$('texts').querySelector('[data-page="'+p+'"]');
 scrollTo({top:scrollY+el.getBoundingClientRect().top-document.querySelector('.top').offsetHeight-12,behavior:'smooth'})
}

const $=id=>document.getElementById(id);
const N=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").toLowerCase();
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(_){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(_){}}};
const pg=n=>String(n).padStart(3,"0"),key=w=>w[0]+"."+w[1]+"."+w[2];
const cmpAll=c=>{const a=CA[c];return a?[...a.c,...Object.values(a.x).flat(),a.sem,a.pho].filter(Boolean):[]};
const wr=w=>[...new Set([...w[2]].flatMap(c=>[RD[c],...cmpAll(c)]).filter(Boolean))];
let tab="w",bai=0,fav=new Set(LS.get("fav",[])),writers={},strokes=[],cur=null,MD=null,fuse=null;
const root=document.documentElement;
const preferredDark=matchMedia("(prefers-color-scheme:dark)");
function applyTheme(){root.dataset.theme=LS.get("theme",preferredDark.matches?"dark":"light")}
applyTheme();preferredDark.addEventListener?.('change',applyTheme);
if(LS.get("nopy",false)){document.body.classList.add("nopy");$("pyb").classList.add("off");$("pyb").setAttribute("aria-pressed","false")}
function toast(t){const e=$("toast");e.textContent=t;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),1600)}
function gFor(h){return G.filter(g=>g[0].includes(h))}
const gHtml=g=>`<div class="g"><h3>${g[1].replace(/\((de|ma|ne|ba|le|zhe|guo)\)/g,'<i class="pyi">($1)</i>')}</h3><p>${g[2]}</p><p class="ex">Ví dụ: ${g[3]}</p></div>`;
const sectionNames={w:'Từ vựng',f:'Từ yêu thích',g:'Ngữ pháp',flash:'Flashcard',test:'Trắc nghiệm',r:'Bài đọc'};
function setView(rows){
 document.body.classList.toggle('rows',rows);
 $('gridView').setAttribute('aria-pressed',!rows);
 $('rowView').setAttribute('aria-pressed',rows);
 LS.set('vocabView',rows?'list':'grid')
}
setView(LS.get('vocabView','grid')==='list');
$('rowView').onclick=()=>setView(true);
$('gridView').onclick=()=>setView(false);
$('finishHw').onclick=()=>$('hwb').click();
$('home').onclick=()=>{bai=0;$('q').value='';goWords();render();scrollTo(0,0)};
$('vista').addEventListener('click',e=>{
 const launch=e.target.closest('[data-launch]');
 if(launch)document.querySelector('[data-t="'+launch.dataset.launch+'"]').click()
});
$('lesson').onchange=e=>{
 bai=+e.target.value;render();scrollTo({top:0,behavior:'instant'})
};
function updateHint(){
 const small=matchMedia('(max-width:640px), (min-width:901px) and (max-width:1160px)').matches;
 $('q').placeholder=tab==='g'?'Tìm điểm ngữ pháp…':tab==='f'?'Tìm từ đã lưu…':small?'Tìm từ, pinyin…':'Tìm chữ Hán, pinyin, nghĩa hoặc bộ thủ…'
}
matchMedia('(max-width:640px), (min-width:901px) and (max-width:1160px)').addEventListener?.('change',updateHint);
function viewHeader(){
 const words=tab==='w',isFav=tab==='f',isGram=tab==='g',isRead=tab==='r',short=!words;
 const title=level?'HSK '+level:'HSK 1 & 2';
 const scope=bai?label(bai):title;
 const amount=words&&bai?W.filter(w=>w[0]==bai).length:W.length;
 const units=Object.keys(TT).length;
 const meta=words?`<span><svg class="ic ic-book" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6C9 4 6 3.5 2 4v15c4-.5 7 0 10 2 3-2 6-2.5 10-2V4c-4-.5-7 0-10 2v15"/></svg> ${bai?'Bài '+((bai-1)%15+1):units+' bài học'}</span><i></i><span><svg class="ic ic-layers" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/></svg> ${amount} từ vựng</span>`:isRead?'59 bài khóa · 15 bài học':isFav?countFav()+' từ đã lưu':isGram?G.length+' điểm ngữ pháp':tab==='test'?'5 dạng bài tập':W.length+' thẻ từ vựng';
 document.body.dataset.section=tab;
 const stamp=[tab,level,bai,isFav?countFav():0].join('-');
 if($('vista').dataset.stamp!==stamp){
 $('vista').dataset.stamp=stamp;
 $('vista').classList.toggle('short',short);
 $('vista').innerHTML=`<div class="scene"></div><div class="headline"><h1 id="pageTitle">${sectionNames[tab]}${words?' '+title:isRead?' HSK 2':''}</h1><div class="meta">${meta}</div>
 ${words?`<div class="actions"><button class="solid" data-launch="flash"><svg class="ic ic-cards" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h13a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H7a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 7 7ZM2.5 16V5a1.5 1.5 0 0 1 1.5-1.5h13m-7 8h7m-7 4h4"/></svg> Học flashcard</button><button class="paper" data-launch="test"><svg class="ic ic-test" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3M9 3h6v4H9zM8.5 14l2.5 2.5 5-5.5"/></svg> Trắc nghiệm</button></div>`:''}</div>`;
 }
 if(!words){
  $('hw').classList.remove('on');$('hwb').classList.remove('on');$('hwb').setAttribute('aria-expanded','false')
 }
 $('hwb').hidden=!words;
 $('views').hidden=!words&&!isFav;
 $('fl').hidden=!words;
 updateHint();
 $('q').parentElement.hidden=!(words||isFav||isGram);
 $('scope').hidden=words||isFav||isGram||isRead;
 $('scope').textContent=tab==='flash'?'Bộ thẻ '+title:'Luyện tập '+title;
 $('toolbar').hidden=isRead;
 $('fc').textContent=countFav()||'';
 document.querySelectorAll('.tabs button').forEach(t=>t.setAttribute('aria-current',t.dataset.t===tab?'page':'false'));
 if(words&&$('lesson').dataset.level!==String(level)){
  $('lesson').dataset.level=level;
  $('lesson').innerHTML='<option value="0">Tất cả bài học</option>'+Object.keys(TT).map(n=>`<option value="${n}">${!level?label(n):'Bài '+((n-1)%15+1)} · ${TT[n]}</option>`).join('');
 }
 $('lesson').value=bai;
 $('lessonText').textContent=bai?(level?'Bài '+((bai-1)%15+1):label(bai)):'Tất cả bài học'
}
function pills(){viewHeader()}
function card(w,i){
 const k=key(w),saved=fav.has(k),han=w[2];
 const category=w[4]==='—'?(['你好','不客气','没关系'].includes(han)?'Giao tiếp':'Cụm động từ'):w[4];
 const tone=({'dt':'blue','đgt':'green','tt':'gold','đt':'violet','riêng':'pink','phó':'aqua','số':'blue','lượng':'aqua'})[w[7]]||'slate';
 return `<div class="w" data-i="${i}" tabindex="0" role="group" aria-label="${han}, ${w[5]}">
 <div class="word"><b class="han" lang="zh-CN">${han}</b><span class="py">${w[3]}</span></div>
 <span class="mean">${w[5]}</span><em class="tag ${tone}">${!level?(w[0]>15?'HSK 2 · ':'HSK 1 · '):''}${category}</em>
 <button class="st ${saved?'on':''}" aria-pressed="${saved}" data-fav="${i}" title="Yêu thích" aria-label="Yêu thích ${han}"><svg class="ic ic-star" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l3 6.2 6.9 1-5 4.85 1.2 6.85L12 18.2l-6.1 3.2 1.2-6.85-5-4.85 6.9-1z"/></svg></button>
 <button class="listenWord" data-sp="${han}" title="Nghe phát âm" aria-label="Nghe ${han}"><svg class="ic ic-sound" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM15.7 8.6a5 5 0 0 1 0 6.8M18.6 5.7a9 9 0 0 1 0 12.6"/></svg></button></div>`
}
function wordList(raw,q){
 const list=search(q,raw).filter(x=>tab!=='f'||fav.has(key(x.w)));
 const h=[];
 if(q||tab==='f'){
  h.push(`<div class="lessonTitle"><h2>${q?'Kết quả tìm kiếm':'Đã lưu'}</h2><span>${list.length} từ</span></div>`);
  if(list.length)h.push('<div class="grid">'+list.map(({w,i})=>card(w,i)).join('')+'</div>');
  else h.push(`<div class="empty">${tab==='f'&&!q?'<svg class="ic ic-star" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l3 6.2 6.9 1-5 4.85 1.2 6.85L12 18.2l-6.1 3.2 1.2-6.85-5-4.85 6.9-1z"/></svg><h3>Chưa có từ yêu thích</h3>Chạm vào ngôi sao trên thẻ từ để lưu vào đây.':'<svg class="ic ic-search" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5"/></svg><h3>Không tìm thấy từ phù hợp</h3>Hãy thử từ khác hoặc chọn lại bài học.'}</div>`);
  if(q&&tab==='w'){
   const related=G.filter(g=>N(g[1]).includes(q)||g[0].some(k=>k.includes(raw)));
   if(related.length)h.push('<h2>Ngữ pháp liên quan</h2>'+related.map(gHtml).join(''))
  }
 }else{
  const groups={};
  for(const {w,i} of list)(groups[w[0]]??=[]).push(card(w,i));
  for(const [n,items] of Object.entries(groups)){
   h.push(`<section class="lesson" style="--n:${items.length}"><div class="lessonTitle"><b>${level?'Bài '+((n-1)%15+1):label(n)}</b><h2>${TT[n]}</h2><span>${items.length} từ</span></div><div class="grid">${items.join('')}</div></section>`)
  }
 }
 $('main').innerHTML=h.join('')
}
function render(){
 silence();viewHeader();
 const raw=$('q').value.trim(),q=N(raw);
 if(tab==='r'){
  const host=document.createElement('div');
  $('main').replaceChildren(host);
  return loadReadings(host,readTab)
 }
 if(tab==='test')return quizTab();
 if(tab==='flash')return flashSetup();
 if(tab==='g'){
  const list=G.filter(g=>!q||N(g[1]+g[2]+g[3]).includes(q)||g[0].some(k=>k.includes(raw)));
  $('main').innerHTML=list.length?'<div class="grammarList">'+list.map(gHtml).join('')+'</div>':'<div class="empty"><svg class="ic ic-search" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5"/></svg> Không có điểm ngữ pháp phù hợp.</div>';
  return
 }
 wordList(raw,q)
}
function search(q,raw){
 let L=W.map((w,i)=>({w,i})).filter(({w})=>(!bai||w[0]==bai)&&(!q||w[2].includes(raw)||N(w[3]).includes(q)||N(w[3]).replaceAll(" ","").includes(q.replaceAll(" ",""))||N(w[5]).includes(q)||N(w[4]).includes(q)||wr(w).includes(raw)||(q.length>2&&wr(w).some(r=>RN[r]&&N(RN[r][0]).includes(q)))));
 if(q){const ex=x=>N(x.w[3]).split(/[\s\/]+/).includes(q)||x.w[2]==raw?0:1;L.sort((a,b)=>ex(a)-ex(b));
  if(L.length<3&&q.length>1&&!fuse)indexWords();
  if(L.length<3&&fuse&&q.length>1){const have=new Set(L.map(x=>x.i));fuse.search(q,{limit:12}).forEach(r=>{const i=r.item.i;if(!have.has(i)&&(!bai||W[i][0]==bai))L.push({w:W[i],i})})}}
 return L}
/* ---------- nét viết ---------- */
function sv(c,s,z,hi){const st=CH[c].strokes;let p=st.map(d=>`<path class="gh" d="${d}"/>`).join("");for(let i=0;i<s;i++)p+=`<path class="${hi&&i==s-1?"cur":"dn"}" d="${st[i]}"/>`;
 return `<svg viewBox="0 0 1024 1024" width="${z}" height="${z}"><path d="M0 0H1024V1024H0Z M512 0V1024 M0 512H1024" fill="none" stroke="var(--line)" stroke-width="10" stroke-dasharray="26 26"/><g transform="translate(0,900) scale(1,-1)">${p}</g></svg>`}
function mkWriter(c){const el=$("hw-"+c);if(!el)return;
 if(!window.HanziWriter){el.innerHTML=sv(c,CH[c].strokes.length,150,false);return}
 const cs=getComputedStyle(root),v=n=>cs.getPropertyValue(n).trim();
 writers[c]=HanziWriter.create(el,c,{width:150,height:150,padding:8,showOutline:true,strokeAnimationSpeed:1.2,delayBetweenStrokes:260,strokeColor:v("--ink"),outlineColor:v("--line"),radicalColor:v("--ac2"),drawingColor:v("--ac"),highlightColor:v("--ac"),charDataLoader:(ch,done)=>done(CH[ch])});
 writers[c].animateCharacter()}
function openW(i){
 const w=W[i],[b,k,han,py,pos,mean,page,pk]=w,cs=[...han].filter(c=>strokeIndex[c]);
 let mw="";const pyi=t=>`<span class="pyi">${t}</span>`;
 if(pk=="dt"){const m=MWD[han];mw=`<div class="sec"><h4>Lượng từ</h4>${m?`<b style="font-family:var(--han);font-size:18px">${m.m.map(x=>x[0]+" "+pyi("("+x[1]+")")).join(" / ")}</b> · ví dụ: <span style="font-family:var(--han)">${m.ex[0]}</span> <span class="pys pyi">${m.ex[1]}</span>`:"Chưa có thông tin lượng từ đi kèm cho từ này."}</div>`}
 else if(pk=="lượng")mw=`<div class="sec"><h4>Lượng từ</h4>Đây là một lượng từ: số từ + <b style="font-family:var(--han)">${han}</b> ${pyi("("+py+")")} + danh từ.</div>`;
 const us=gFor(han).map(gHtml).join("")+`<p>${GEN[pk]}</p>`;
 const ex=[],keys=[b+"."+k,...Object.keys(DL).filter(x=>x!=b+"."+k)];
 keys.forEach(kk=>DL[kk][0].forEach((l,j)=>{if((+kk.split(".")[0]>15)===(b>15)&&ex.length<3&&l.includes(han))ex.push([l,DL[kk][1][j],kk])}));
 const hl=l=>l.split(han).join(`<mark>${han}</mark>`),dlg=DL[b+"."+k],tot=cs.map(c=>strokeIndex[c][1]),sum=tot.reduce((a,x)=>a+x,0);
 const roleOf=(c,x)=>{const a=CA[c]||{},r=[];if(RD[c]==x)r.push("bộ thủ chính");if(a.sem==x)r.push("biểu nghĩa");if(a.pho==x)r.push("biểu âm");return r.join(" · ")};
 const chip=(x,role)=>{const i=CMP[x]||["","",""];return `<button class="chip" data-rad="${x}"><b class="hn">${x}</b>${i[0]?` ${pyi(i[0])}`:""}${i[1]?` · ${i[1]}`:""}${i[2]?` (${i[2]})`:""}${role?` <em class="rt">${role}</em>`:""}</button>`};
 const rdh=cs.map(c=>{const a=CA[c]||{c:[],x:{}},st=a.s?STR[a.s]:"",seen=new Set,items=[],add=x=>{if(x&&!seen.has(x)){seen.add(x);items.push(x)}};
  add(RD[c]);a.c.forEach(x=>{add(x);(a.x[x]||[]).forEach(add)});add(a.sem);add(a.pho);
  const f=a.c.map(x=>a.x[x]?x+"("+a.x[x].join(" + ")+")":x).join(" + ")+(a.u?" + …":"");
  return `<div class="cb"><div><b class="hn" style="font-size:24px">${c}</b> ${pyi(CPY[c]||"")}</div>${a.c.length?`<div class="hint">Cấu tạo${st?" ("+st+")":""}: <b style="font-family:var(--han);font-size:15px;color:var(--ink)">${c} = ${f}</b></div>`:`<div class="hint">Chữ độc thể hoặc dữ liệu chưa tách được thêm.</div>`}<div class="rl">${items.map(x=>chip(x,roleOf(c,x))).join("")}</div></div>`}).join("");
 const e8=w[8],exs=e8?`<div class="sec"><h4>Ví dụ ngoài sách</h4><div class="q">${hl(e8[0])}<small class="pys pyi">${e8[1]}</small><small>${e8[2]}</small></div></div>`:"";
 $("box").innerHTML=`<button class="x" data-x aria-label="Đóng"><svg class="ic ic-close" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M6 18 18 6"/></svg></button><div class="big">${han}</div>
 <div class="pyl"><span class="pys">${py}</span><button class="btn" data-sp="${han}"><svg class="ic ic-sound" width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM15.7 8.6a5 5 0 0 1 0 6.8M18.6 5.7a9 9 0 0 1 0 12.6"/></svg> Nghe</button><button class="btn ${fav.has(key(w))?"pri":""}" data-fav2="${i}">★ ${fav.has(key(w))?"Đã lưu":"Lưu"}</button></div>
 <div style="margin-top:4px"><span class="chip">${pos}</span><span class="chip">${label(b)} · Bài khoá ${k}</span><span class="chip">Trang từ vựng ${pg(page)}</span></div>
 <p style="font-size:18px;margin:8px 0 0"><b>${mean}</b></p>${mw}
 <div class="sec"><h4>Cách dùng</h4>${us}</div>
 <div class="sec"><h4>Ví dụ trong hội thoại</h4>${ex.length?ex.map(e=>`<div class="q">${hl(e[0])}<small>${e[1]} (${label(+e[2].split('.')[0])}.${e[2].split('.')[1]})</small></div>`).join(""):"Từ này không xuất hiện trong phần hội thoại đã nhập."}
 <details><summary>Xem cả bài hội thoại (${label(b)}.${k})</summary>${b>15?'<div id="wordReading"></div>':dlg[0].map((l,j)=>`<div class="q">${hl(l)}<small>${dlg[1][j]}</small></div>`).join("")}</details></div>
 ${exs}<div class="sec"><h4>Bộ thủ và cấu tạo chữ</h4>${rdh}<div class="hint">Bấm vào một bộ thủ hoặc thành phần để tìm các từ có chứa nó.</div></div>
 <div class="sec"><h4>Cách viết · Tổng số nét: ${sum}${cs.length>1?" ("+tot.join(" + ")+")":""}</h4><div id="strokeArea" aria-live="polite">Đang tải nét viết…</div></div>`;
 $("m").classList.add("on");$("m").scrollTop=0;document.body.style.overflow="hidden";
 previousCard=String(i);
 document.querySelectorAll('.top,.page').forEach(e=>e.inert=true);
 document.querySelector('#box [data-x]').focus({preventScroll:true});writers={};startStrokes([...new Set(cs)]);
 const host=$('wordReading');
 if(host){
  const summary=host.closest('details');
  summary.ontoggle=()=>{
   if(summary.open&&!host.firstChild)loadReadings(host,()=>{host.innerHTML=reading(b+"."+k)})
  }
 }
}
let previousCard;
function closeM(){
 strokeObserver?.disconnect();strokeObserver=null;
 $("m").classList.remove("on");
 $('box').replaceChildren();
 document.querySelectorAll('.top,.page').forEach(e=>e.inert=false);
 if(previousCard)document.querySelector('.w[data-i="'+previousCard+'"]')?.focus({preventScroll:true});
 previousCard=null;document.body.style.overflow="";writers={}}
/* ---------- vẽ chữ Hán (nhận diện offline bằng đường nét chuẩn) ---------- */
const hp=e=>{const r=$("cv").getBoundingClientRect();return[(e.clientX-r.left)*440/r.width,(e.clientY-r.top)*440/r.height]};
function hdraw(){const cx=$("cv").getContext("2d"),cs=getComputedStyle(root);cx.clearRect(0,0,440,440);cx.strokeStyle=cs.getPropertyValue("--line");cx.lineWidth=2;cx.setLineDash([8,8]);cx.beginPath();cx.moveTo(220,0);cx.lineTo(220,440);cx.moveTo(0,220);cx.lineTo(440,220);cx.stroke();cx.setLineDash([]);
 cx.strokeStyle=cs.getPropertyValue("--ink");cx.lineWidth=10;cx.lineCap=cx.lineJoin="round";[...strokes,...(cur?[cur]:[])].forEach(s=>{cx.beginPath();s.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.stroke()})}
function rs(p,n){const L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const T=L[L.length-1];if(!T)return Array(n).fill(p[0]);
 const o=[];let j=0;for(let k=0;k<n;k++){const t=T*k/(n-1);while(j<p.length-2&&L[j+1]<t)j++;const g=(L[j+1]-L[j])||1,u=Math.min(Math.max((t-L[j])/g,0),1);o.push([p[j][0]+(p[j+1][0]-p[j][0])*u,p[j][1]+(p[j+1][1]-p[j][1])*u])}return o}
function nrm(S){const xs=S.flat().map(p=>p[0]),ys=S.flat().map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0,h=Math.max(...ys)-y0,s=Math.max(w,h,1e-6),ox=(1-w/s)/2,oy=(1-h/s)/2;return S.map(st=>st.map(p=>[(p[0]-x0)/s+ox,(p[1]-y0)/s+oy]))}
function buildMD(points){MD={};for(const c in points)MD[c]=nrm(points[c].map(m=>m.map(p=>[p[0],900-p[1]]))).map(st=>rs(st,6).flat())}
function recog(){const c=$("cand");if(!strokes.length){c.innerHTML="";return}if(!MD){c.textContent="Đang tải dữ liệu nhận diện…";initDrawing();return}
 const U=nrm(strokes).map(s=>rs(s,6)),res=[];
 for(const ch in MD){const T=MD[ch],m=T.length,n=U.length;if(Math.abs(m-n)>2)continue;
  const C=U.map(u=>T.map(t=>{let d=0;for(let k=0;k<6;k++)d+=Math.hypot(u[k][0]-t[2*k],u[k][1]-t[2*k+1]);return d/6}));
  const uu=new Set,tu=new Set,K=Math.min(m,n);let tot=0,ord=0;
  for(let a=0;a<K;a++){let b=9,bi=0,bj=0;for(let i=0;i<n;i++)if(!uu.has(i))for(let j=0;j<m;j++)if(!tu.has(j)&&C[i][j]<b){b=C[i][j];bi=i;bj=j}tot+=b;ord+=Math.abs(bi-bj);uu.add(bi);tu.add(bj)}
  res.push([ch,tot/K+.12*Math.abs(m-n)+.01*ord/K])}
 res.sort((a,b)=>a[1]-b[1]);c.innerHTML=res.slice(0,12).map(r=>`<button class="c" data-pick="${r[0]}">${r[0]}</button>`).join("")}
const cv=$("cv");
cv.addEventListener("pointerdown",e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);cur=[hp(e)]});
cv.addEventListener("pointermove",e=>{if(cur){cur.push(hp(e));hdraw()}});
const hend=()=>{if(cur&&cur.length>1){strokes.push(cur);cur=null;hdraw();recog()}else{cur=null;hdraw()}};
cv.addEventListener("pointerup",hend);cv.addEventListener("pointercancel",hend);
/* ---------- sự kiện ---------- */
function goWords(){tab="w";document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("on",x.dataset.t=="w"))}
function toggleFav(i){const k=key(W[i]);fav.has(k)?fav.delete(k):fav.add(k);LS.set("fav",[...fav]);return fav.has(k)}
document.addEventListener("click",e=>{
 if(e.target.id=="m")return closeM();
 
 const t=e.target.closest("button,.w");if(!t)return;
 if(t.dataset.level!==undefined){change(+t.dataset.level);return}
 if(t.dataset.t||t.dataset.i!==undefined||t.id==='home'||t.id==='start'||t.id==='deal')cancelLevel();
 if(t.dataset.token)return explain(t);
 if(t.dataset.answer!==undefined)return answer(t);
 if(t.dataset.fav!==undefined){e.stopPropagation();const on=toggleFav(+t.dataset.fav);t.classList.toggle("on",on);t.setAttribute("aria-pressed",on);$("fc").textContent=countFav()||"";if(tab=="f")render();return}
 if(t.dataset.fav2!==undefined){const on=toggleFav(+t.dataset.fav2);t.classList.toggle("pri",on);t.textContent=on?"★ Đã lưu":"★ Lưu";render();return}
 if(t.dataset.x!==undefined)return closeM();
 if(t.id=="pyb"){const o=document.body.classList.toggle("nopy");t.classList.toggle("off",o);LS.set("nopy",o);t.setAttribute("aria-pressed",!o);toast("Pinyin: "+(o?"tắt":"bật"));return}
 if(t.id=="hwb"){$("hw").classList.toggle("on");if($("hw").classList.contains("on"))initDrawing();t.classList.toggle("on",$("hw").classList.contains("on"));t.setAttribute("aria-expanded",$("hw").classList.contains("on"));hdraw();return}
 if(t.id=="thb"){const d=(root.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"))=="dark"?"light":"dark";root.dataset.theme=d;LS.set("theme",d);hdraw();return}
 if(t.dataset.u!==undefined){strokes.pop();hdraw();recog();return}
 if(t.dataset.clr!==undefined){strokes=[];hdraw();$("cand").innerHTML="";return}
 if(t.dataset.pick){$("q").value+=t.dataset.pick;strokes=[];hdraw();$("cand").innerHTML="";$("finishHw").click();goWords();render();return}
 if(t.dataset.rad){closeM();$("q").value=t.dataset.rad;bai=0;goWords();render();scrollTo(0,0);return}
 if(t.dataset.anim){writers[t.dataset.anim]&&(writers[t.dataset.anim].cancelQuiz(),writers[t.dataset.anim].animateCharacter());return}
 if(t.dataset.quiz){const wt=writers[t.dataset.quiz];if(!wt){toast("Cần kết nối mạng để tải thư viện Hanzi Writer");return}wt.quiz({onComplete:()=>toast("Giỏi lắm! Bạn đã viết đúng cả chữ 🎉")});toast("Hãy viết từng nét vào ô");return}
 if(t.dataset.sp)return speak(t.dataset.sp);
 if(t.dataset.t){if(tab===t.dataset.t){scrollTo(0,0);return}tab=t.dataset.t;$("q").value="";if(tab==="f")bai=0;scrollTo(0,0);document.querySelectorAll(".tabs button").forEach(x=>x.classList.toggle("on",x==t));render();return}
 
 if(t.dataset.i!==undefined)openW(+t.dataset.i)});
document.addEventListener("keydown",e=>{if(e.key=="Escape"){if($("m").classList.contains("on"))closeM();else if($("hw").classList.contains("on"))$("finishHw").click()}else if(e.key=="Enter"&&e.target.classList&&e.target.classList.contains("w"))openW(+e.target.dataset.i);else if(e.key=="/"&&first&&document.activeElement!=$("q")&&!$("q").parentElement.hidden&&!$("m").classList.contains("on")){e.preventDefault();$("q").focus()}});
$("q").addEventListener("input",()=>{
 const top=$('vista').getBoundingClientRect().bottom;
 if(top<document.querySelector('.top').offsetHeight)
  scrollTo({top:scrollY+top-document.querySelector('.top').offsetHeight,behavior:'instant'});
 render()
});
function indexWords(){if(window.Fuse)fuse=new Fuse(W.map((w,i)=>({i,han:w[2],py:N(w[3]),mean:N(w[5])})),{keys:[{name:"han",weight:3},{name:"py",weight:2},{name:"mean",weight:1}],threshold:.3,ignoreLocation:true});
}

if(fromDisk)pickFolder();else start();
