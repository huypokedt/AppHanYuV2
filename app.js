(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const KEY='hanziDesk_v1';
  const THEME_KEY='hanziDesk_theme';
  const state = loadState();
  let currentPage='dashboard', flashIndex=0, flashRevealed=false, quiz=null, installPrompt=null, toastTimer, activePassageId=null, recorder=null, recordingStream=null, recordingUrl=null;
  function loadState(){try{const data=JSON.parse(localStorage.getItem(KEY))||{};return {words:Array.isArray(data.words)?data.words:[],quizzes:data.quizzes||0,lessons:Array.isArray(data.lessons)?data.lessons:[],passages:Array.isArray(data.passages)?data.passages:[]}}catch{return {words:[],quizzes:0,lessons:[],passages:[]}}}
  state.lessons=[...new Set([...state.lessons,...state.words.map(word=>word.lesson),...state.passages.map(passage=>passage.lesson)].filter(Boolean))];
  function save(){localStorage.setItem(KEY,JSON.stringify(state));renderAll()}
  function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
  function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
  function setTheme(theme,persist=true){const selected=theme==='dark'?'dark':'light';document.documentElement.dataset.theme=selected;$$('[data-theme-choice]').forEach(button=>{const active=button.dataset.themeChoice===selected;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});$('#themeColor').content=selected==='dark'?'#101722':'#f6f8fb';if(persist)localStorage.setItem(THEME_KEY,selected)}
  function speakChinese(text){if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){toast('Trình duyệt này chưa hỗ trợ phát âm');return}const utterance=new SpeechSynthesisUtterance(text);utterance.lang='zh-CN';utterance.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(utterance)}
  function go(page){if(currentPage==='readings')cleanupPassageMedia();currentPage=page;$$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));$$('.nav-item[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));const names={dashboard:'Tổng quan',vocabulary:'Từ vựng',flashcards:'Flashcard',readings:'Bài khóa & luyện tập',quiz:'Kiểm tra nhanh',settings:'Dữ liệu & cài đặt'};$('#pageCrumb').textContent=names[page]||'';$('#sidebar').classList.remove('open');if(page==='flashcards')renderFlash();if(page==='readings'){renderPassages();showPassageLibrary()}if(page==='quiz')resetQuiz();window.scrollTo(0,0)}
  function renderAll(){renderDashboard();renderWords();renderPassages()}
  function renderDashboard(){
    const words=state.words;$('#statWords').textContent=words.length;$('#statKnown').textContent=words.filter(w=>w.known).length;$('#statReview').textContent=words.filter(w=>!w.known).length;$('#statQuizzes').textContent=state.quizzes||0;
    const recent=[...words].slice(-4).reverse();$('#recentWords').innerHTML=recent.length?recent.map(w=>`<div class="recent-item"><div class="recent-hanzi">${esc(w.hanzi)}</div><div><b>${esc(w.meaning)}</b><small>${esc(w.pinyin)}</small></div></div>`).join(''):'<div class="empty-state">Chưa có từ vựng. Hãy thêm từ đầu tiên nhé!</div>';
  }
  function renderWords(){
    const selectedLesson=$('#filterLesson').value;
    $('#filterLesson').innerHTML='<option value="all">Tất cả bài</option><option value="unassigned">Chưa phân loại</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
    $('#filterLesson').value=[...$('#filterLesson').options].some(option=>option.value===selectedLesson)?selectedLesson:'all';
    const wordLesson=$('#wordLesson').value;
    $('#wordLesson').innerHTML='<option value="">Chưa phân loại</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
    $('#wordLesson').value=[...$('#wordLesson').options].some(option=>option.value===wordLesson)?wordLesson:'';
    const selectedFilter=$('#filterLesson').value,q=($('#searchInput')?.value||'').trim().toLowerCase(),filter=$('#filterStatus')?.value||'all';
    const arr=state.words.filter(w=>(filter==='all'||(filter==='known'?w.known:!w.known))&&(selectedFilter==='all'||(selectedFilter==='unassigned'?!w.lesson:w.lesson===selectedFilter))&&[w.hanzi,w.pinyin,w.meaning].some(x=>String(x).toLowerCase().includes(q)));
    $('#wordTable').innerHTML=arr.map(w=>`<tr><td class="hanzi-cell">${esc(w.hanzi)}</td><td class="pinyin-cell">${esc(w.pinyin)}</td><td>${esc(w.meaning)}</td><td><span class="lesson-pill">${esc(w.lesson||'Chưa phân loại')}</span></td><td><span class="status-pill ${w.known?'known':''}">${w.known?'Đã ghi nhớ':'Chưa thuộc'}</span></td><td><div class="row-actions"><button class="mini-btn" data-speak="${w.id}" aria-label="Phát âm ${esc(w.hanzi)}" title="Phát âm">🔊</button><button class="mini-btn" data-edit="${w.id}">Sửa</button><button class="mini-btn" data-toggle="${w.id}">${w.known?'Ôn lại':'Đã thuộc'}</button><button class="mini-btn" data-delete="${w.id}">×</button></div></td></tr>`).join('');
    $('#emptyWords').classList.toggle('hidden',arr.length>0);$('#wordCountLabel').textContent=`Hiển thị ${arr.length}/${state.words.length} từ vựng`;
  }
  function renderPassages(){
    const lessonFilter=$('#passageLessonFilter').value;
    $('#passageLessonFilter').innerHTML='<option value="all">Tất cả bài học</option><option value="unassigned">Không gắn bài học</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
    $('#passageLessonFilter').value=[...$('#passageLessonFilter').options].some(option=>option.value===lessonFilter)?lessonFilter:'all';
    const selected=$('#passageLessonFilter').value,passages=state.passages.filter(passage=>selected==='all'||(selected==='unassigned'?!passage.lesson:passage.lesson===selected));
    $('#passageList').innerHTML=passages.map(passage=>`<article class="panel reading-card"><div class="reading-card-top"><span class="lesson-pill">${esc(passage.lesson||'Chưa gắn bài')}</span><div class="row-actions"><button class="mini-btn" data-edit-passage="${esc(passage.id)}">Sửa</button><button class="mini-btn" data-delete-passage="${esc(passage.id)}">×</button></div></div><h3>${esc(passage.title)}</h3><p class="reading-excerpt">${esc(passage.content.slice(0,180))}${passage.content.length>180?'…':''}</p><button class="primary-btn" data-practice-passage="${esc(passage.id)}">Mở bài luyện tập →</button></article>`).join('');
    $('#emptyPassages').classList.toggle('hidden',passages.length>0);
  }
  function openPassageModal(passage){
    const select=$('#passageLesson');
    select.innerHTML='<option value="">Không gắn bài học</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
    $('#passageForm').reset();$('#passageId').value=passage?.id||'';$('#passageModalTitle').textContent=passage?'Chỉnh sửa bài đọc':'Thêm bài đọc';
    $('#passageTitle').value=passage?.title||'';$('#passageLesson').value=passage?.lesson||'';$('#passageContent').value=passage?.content||'';$('#passageTranslation').value=passage?.translation||'';
    $('#passageModal').classList.remove('hidden');setTimeout(()=>$('#passageTitle').focus(),50);
  }
  function closePassageModal(){$('#passageModal').classList.add('hidden')}
  function showPassageLibrary(){$('#passageLibrary').classList.remove('hidden');$('#passagePractice').classList.add('hidden');activePassageId=null}
  function openPassagePractice(passage){
    activePassageId=passage.id;$('#passageLibrary').classList.add('hidden');$('#passagePractice').classList.remove('hidden');
    $('#practiceTitle').textContent=passage.title;$('#practiceLesson').textContent=passage.lesson||'Chưa gắn bài học';$('#practiceText').textContent=passage.content;
    $('#translationText').textContent=passage.translation||'Chưa có bản dịch hoặc ghi chú cho bài này.';$('#translationText').classList.add('hidden');$('#toggleTranslation').textContent='Hiện bản dịch / ghi chú';
    $('#recordedAudio').classList.add('hidden');$('#recordingStatus').textContent='Cho phép dùng micro để ghi âm và nghe lại giọng đọc của bạn. Bản ghi chỉ giữ tạm trên trang này.';
  }
  function cleanupPassageMedia(){
    if(recorder&&recorder.state==='recording'){recorder.onstop=null;recorder.stop()}
    recorder=null;if(recordingStream){recordingStream.getTracks().forEach(track=>track.stop());recordingStream=null}
    if(recordingUrl){URL.revokeObjectURL(recordingUrl);recordingUrl=null}
    if('speechSynthesis'in window)speechSynthesis.cancel();$('#recordedAudio').removeAttribute('src');$('#recordedAudio').classList.add('hidden');$('#startRecording').disabled=false;$('#stopRecording').disabled=true;
  }
  async function startPassageRecording(){
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){toast('Trình duyệt này chưa hỗ trợ ghi âm. Hãy dùng trình duyệt mới qua HTTPS hoặc localhost.');return}
    try{
      $('#recordingStatus').textContent='Đang chờ quyền truy cập micro...';const passageId=activePassageId,stream=await navigator.mediaDevices.getUserMedia({audio:true});if(currentPage!=='readings'||activePassageId!==passageId){stream.getTracks().forEach(track=>track.stop());return}recordingStream=stream;const chunks=[];recorder=new MediaRecorder(recordingStream);
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)};
      recorder.onerror=()=>{toast('Đã xảy ra lỗi khi ghi âm.');cleanupPassageMedia()};
      recorder.onstop=()=>{recordingStream?.getTracks().forEach(track=>track.stop());recordingStream=null;const blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});if(recordingUrl)URL.revokeObjectURL(recordingUrl);recordingUrl=URL.createObjectURL(blob);$('#recordedAudio').src=recordingUrl;$('#recordedAudio').classList.remove('hidden');$('#recordingStatus').textContent='Ghi âm hoàn tất. Nghe lại để tự kiểm tra phát âm của bạn.';$('#startRecording').disabled=false;$('#stopRecording').disabled=true};
      recorder.start();$('#startRecording').disabled=true;$('#stopRecording').disabled=false;$('#recordingStatus').textContent='Đang ghi âm... Hãy đọc đoạn văn thành tiếng.';
    }catch(error){if(recordingStream){recordingStream.getTracks().forEach(track=>track.stop());recordingStream=null}recorder=null;$('#startRecording').disabled=false;$('#stopRecording').disabled=true;$('#recordingStatus').textContent='Chưa ghi âm được. Kiểm tra quyền micro rồi thử lại.';console.error('Passage recording failed:',error);toast(error instanceof Error&&error.name==='NotAllowedError'?'Chưa được cấp quyền dùng micro. Hãy cho phép micro trong trình duyệt.':'Không thể bắt đầu ghi âm. Kiểm tra micro và thử lại.')}
  }
  function stopPassageRecording(){if(recorder&&recorder.state==='recording')recorder.stop()}
  function openModal(word){$('#wordModal').classList.remove('hidden');$('#wordForm').reset();$('#wordId').value=word?.id||'';$('#modalTitle').textContent=word?'Chỉnh sửa từ':'Thêm từ mới';$('#wordLesson').value=word?.lesson||($('#filterLesson').value!=='all'&&$('#filterLesson').value!=='unassigned'?$('#filterLesson').value:'');if(word){$('#hanzi').value=word.hanzi;$('#pinyin').value=word.pinyin;$('#meaning').value=word.meaning;$('#example').value=word.example||''}setTimeout(()=>$('#hanzi').focus(),50)}
  function closeModal(){$('#wordModal').classList.add('hidden')}
  function addLesson(name){const lesson=name.trim();if(!lesson){toast('Nhập tên bài học');return false}if(state.lessons.some(item=>item.toLocaleLowerCase()===lesson.toLocaleLowerCase())){toast('Bài học này đã tồn tại');return false}state.lessons.push(lesson);save();toast(`Đã thêm ${lesson}`);return true}
  function closeLessonModal(){$('#lessonModal').classList.add('hidden')}
  $('#addWordBtn').onclick=()=>openModal();$('#addLessonBtn').onclick=()=>{$('#lessonForm').reset();$('#lessonModal').classList.remove('hidden');$('#lessonName').focus()};$$('[data-go]').forEach(b=>b.onclick=()=>{go(b.dataset.go);if(b.dataset.go==='vocabulary')openModal()});$$('.nav-item[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));
  $('#addPassageBtn').onclick=()=>openPassageModal();$('#passageLessonFilter').onchange=renderPassages;
  $('#passageList').onclick=e=>{const button=e.target.closest('button');if(!button)return;const passage=state.passages.find(item=>item.id===(button.dataset.practicePassage||button.dataset.editPassage||button.dataset.deletePassage));if(!passage)return;if(button.dataset.practicePassage)openPassagePractice(passage);if(button.dataset.editPassage)openPassageModal(passage);if(button.dataset.deletePassage&&confirm(`Xóa bài đọc "${passage.title}"?`)){state.passages=state.passages.filter(item=>item.id!==passage.id);save();toast('Đã xóa bài đọc')}};
  $('#passageForm').onsubmit=e=>{e.preventDefault();const id=$('#passageId').value||crypto.randomUUID(),old=state.passages.find(item=>item.id===id),lesson=$('#passageLesson').value,title=$('#passageTitle').value.trim(),content=$('#passageContent').value.trim();if(!title||!content){toast('Nhập tiêu đề và nội dung bài đọc');return}const passage={id,title,lesson,content,translation:$('#passageTranslation').value.trim(),created:old?.created||Date.now(),updated:Date.now()};const index=state.passages.findIndex(item=>item.id===id);if(index>=0)state.passages[index]=passage;else state.passages.unshift(passage);if(lesson&&!state.lessons.includes(lesson))state.lessons.push(lesson);save();closePassageModal();toast(index>=0?'Đã cập nhật bài đọc':'Đã thêm bài đọc')};
  $('#closePassageModal').onclick=$('#cancelPassageModal').onclick=closePassageModal;$('#passageModal').addEventListener('click',e=>{if(e.target.id==='passageModal')closePassageModal()});
  $('#backToPassages').onclick=()=>{cleanupPassageMedia();showPassageLibrary()};$('#speakPassage').onclick=()=>{const passage=state.passages.find(item=>item.id===activePassageId);if(passage)speakChinese(passage.content)};$('#stopPassageSpeech').onclick=()=>{if('speechSynthesis'in window)speechSynthesis.cancel()};$('#startRecording').onclick=startPassageRecording;$('#stopRecording').onclick=stopPassageRecording;$('#toggleTranslation').onclick=()=>{const text=$('#translationText'),visible=text.classList.toggle('hidden');$('#toggleTranslation').textContent=visible?'Hiện bản dịch / ghi chú':'Ẩn bản dịch / ghi chú'};
  $('#lessonForm').onsubmit=e=>{e.preventDefault();if(addLesson($('#lessonName').value)){const name=$('#lessonName').value.trim();closeLessonModal();$('#filterLesson').value=name;renderWords()}};
  $('#closeLessonModal').onclick=$('#cancelLessonModal').onclick=closeLessonModal;$('#lessonModal').addEventListener('click',e=>{if(e.target.id==='lessonModal')closeLessonModal()});
  $('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
  $('#closeModal').onclick=$('#cancelModal').onclick=closeModal;$('#wordModal').addEventListener('click',e=>{if(e.target.id==='wordModal')closeModal()});
  $('#wordForm').onsubmit=e=>{e.preventDefault();const id=$('#wordId').value||crypto.randomUUID();const old=state.words.find(w=>w.id===id),lesson=$('#wordLesson').value;const word={id,hanzi:$('#hanzi').value.trim(),pinyin:$('#pinyin').value.trim(),meaning:$('#meaning').value.trim(),example:$('#example').value.trim(),lesson,known:old?.known||false,created:old?.created||Date.now()};if(!word.hanzi||!word.pinyin||!word.meaning)return;if(lesson&&!state.lessons.includes(lesson))state.lessons.push(lesson);const i=state.words.findIndex(w=>w.id===id);if(i>=0)state.words[i]=word;else state.words.push(word);save();closeModal();toast(i>=0?'Đã cập nhật từ vựng':'Đã thêm từ mới')};
  $('#wordTable').onclick=e=>{const b=e.target.closest('button');if(!b)return;const w=state.words.find(x=>x.id=== (b.dataset.edit||b.dataset.toggle||b.dataset.delete||b.dataset.speak));if(!w)return;if(b.dataset.speak)speakChinese(w.hanzi);if(b.dataset.edit)openModal(w);if(b.dataset.toggle){w.known=!w.known;save();toast(w.known?'Đã đánh dấu đã thuộc':'Đã chuyển về cần ôn tập')}if(b.dataset.delete&&confirm(`Xóa từ "${w.hanzi}"?`)){state.words=state.words.filter(x=>x.id!==w.id);save();toast('Đã xóa từ')}};
  $('#searchInput').oninput=renderWords;$('#filterStatus').onchange=renderWords;$('#filterLesson').onchange=renderWords;
  function renderFlash(){const selectedLesson=$('#flashLessonFilter').value;$('#flashLessonFilter').innerHTML='<option value="all">Tất cả bài</option><option value="unassigned">Chưa phân loại</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');$('#flashLessonFilter').value=[...$('#flashLessonFilter').options].some(option=>option.value===selectedLesson)?selectedLesson:'all';const lessonFilter=$('#flashLessonFilter').value,lessonWords=state.words.filter(w=>lessonFilter==='all'||(lessonFilter==='unassigned'?!w.lesson:w.lesson===lessonFilter)),words=$('#flashFilter').value==='review'?lessonWords.filter(w=>!w.known):lessonWords;if(!words.length){const message=!state.words.length?'Bạn cần thêm từ vựng trước khi học Flashcard.':!lessonWords.length?'Bài này chưa có từ vựng.':$('#flashFilter').value==='review'?'Bài này không còn từ cần ôn.':'Không có từ vựng trong lựa chọn này.';$('#flashArea').innerHTML=`<div class="empty-state">${message}</div>`;$('#flashCount').textContent='0 thẻ';return}flashIndex=Math.min(flashIndex,words.length-1);const w=words[flashIndex];$('#flashCount').textContent=`${words.length} thẻ` ;$('#flashArea').innerHTML=`<div class="flash-progress">THẺ ${flashIndex+1} / ${words.length}</div><div class="flash-card" id="flashCard"><button class="flash-audio" id="flashAudio" aria-label="Phát âm tiếng Trung" title="Phát âm tiếng Trung">🔊</button><div class="flash-label">${flashRevealed?'NGHĨA TIẾNG VIỆT':'CHỮ HÁN'}</div><div class="flash-hanzi">${esc(flashRevealed?w.meaning:w.hanzi)}</div>${flashRevealed?`<div class="flash-pinyin">${esc(w.pinyin)}</div><div class="muted">${esc(w.example||'')}</div>`:'<div class="muted">Chạm vào thẻ để lật mặt sau</div>'}</div><div class="flash-controls"><button class="secondary-btn" id="flashPrev">← Trước</button><button class="secondary-btn" id="flashKnown">${w.known?'✓ Đã thuộc':'Đánh dấu đã thuộc'}</button><button class="primary-btn" id="flashNext">Tiếp theo →</button></div>`;$('#flashCard').onclick=e=>{if(e.target.closest('#flashAudio')){speakChinese(w.hanzi);return}flashRevealed=!flashRevealed;renderFlash()};$('#flashPrev').onclick=()=>{flashIndex=(flashIndex-1+words.length)%words.length;flashRevealed=false;renderFlash()};$('#flashNext').onclick=()=>{flashIndex=(flashIndex+1)%words.length;flashRevealed=false;renderFlash()};$('#flashKnown').onclick=()=>{w.known=!w.known;save();renderFlash();toast(w.known?'Đã ghi nhớ từ':'Đã chuyển về cần ôn tập')}}
  $('#flashFilter').onchange=$('#flashLessonFilter').onchange=()=>{flashIndex=0;flashRevealed=false;renderFlash()};
  window.addEventListener('keydown',e=>{if(currentPage!=='flashcards'||!$('#wordModal').classList.contains('hidden')||e.target.closest?.('button,a,input,textarea,select,[contenteditable="true"]'))return;if(e.code==='Space'){e.preventDefault();flashRevealed=!flashRevealed;renderFlash()}if(e.key==='ArrowLeft')$('#flashPrev')?.click();if(e.key==='ArrowRight')$('#flashNext')?.click()});
  function getQuizWords(){const lesson=$('#quizLessonFilter').value;return state.words.filter(word=>lesson==='all'||(lesson==='unassigned'?!word.lesson:word.lesson===lesson))}
  function updateQuizAvailability(){const count=getQuizWords().length;$('#quizHint').textContent=`Có ${count} từ trong lựa chọn này. Cần ít nhất 4 từ để tạo câu hỏi.`}
  function resetQuiz(){const selected=$('#quizLessonFilter').value||'all';$('#quizLessonFilter').innerHTML='<option value="all">Tất cả từ vựng</option><option value="unassigned">Chưa phân loại</option>'+state.lessons.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');$('#quizLessonFilter').value=[...$('#quizLessonFilter').options].some(option=>option.value===selected)?selected:'all';$('#quizSetup').classList.remove('hidden');$('#quizPlay').classList.add('hidden');quiz=null;updateQuizAvailability()}
  $('#quizLessonFilter').onchange=updateQuizAvailability;
  $('#startQuiz').onclick=()=>{const lessonWords=getQuizWords();if(lessonWords.length<4){toast('Cần ít nhất 4 từ trong phạm vi đã chọn để bắt đầu Quiz');return}const mode=$('input[name="quizMode"]:checked').value,shuffled=[...lessonWords].sort(()=>Math.random()-.5).slice(0,Math.min(15,lessonWords.length));quiz={items:shuffled,mode,index:0,score:0,answered:false,lesson:$('#quizLessonFilter').value};$('#quizSetup').classList.add('hidden');$('#quizPlay').classList.remove('hidden');renderQuestion()};
  function renderQuestion(){
    if(quiz.index>=quiz.items.length){renderResult();return}
    const w=quiz.items[quiz.index],mode=quiz.mode==='mixed'?(Math.random()<.5?'zhvi':'vizh'):quiz.mode;
    quiz.currentMode=mode;
    const prompt=mode==='zhvi'?w.hanzi:w.meaning,correct=mode==='vizh'?w.hanzi:w.meaning,others=quiz.items.filter(x=>x.id!==w.id).sort(()=>Math.random()-.5).slice(0,3).map(x=>mode==='vizh'?x.hanzi:x.meaning),opts=[correct,...others].sort(()=>Math.random()-.5);
    quiz.correct=correct;
    const questionLabel=mode==='listen'?'NGHE VÀ CHỌN NGHĨA TIẾNG VIỆT':mode==='zhvi'?'CHỌN NGHĨA TIẾNG VIỆT':'CHỌN CHỮ HÁN TƯƠNG ỨNG';
    const audioPrompt=mode==='listen'||mode==='zhvi'?`<button class="quiz-audio" id="quizSpeak" aria-label="Phát âm từ tiếng Trung" title="Phát âm từ tiếng Trung">🔊 ${mode==='listen'?'Nhấn để nghe':'Nghe phát âm'}</button>`:'';
    const question=mode==='listen'?'<span class="listen-question">Nghe từ tiếng Trung rồi chọn nghĩa</span>':esc(prompt);
    $('#quizPlay').innerHTML=`<div class="quiz-top"><span>CÂU ${quiz.index+1} / ${quiz.items.length}</span><span>Điểm: ${quiz.score}</span></div><div class="progress-track"><div class="progress-fill" style="width:${quiz.index/quiz.items.length*100}%"></div></div><div class="question-label">${questionLabel}</div>${audioPrompt}<div class="question-word">${question}</div><div class="answers">${opts.map((o,i)=>`<button class="answer-btn" data-answer="${i}">${esc(o)}</button>`).join('')}</div><div class="quiz-feedback" id="quizFeedback"></div><button class="primary-btn quiz-next hidden" id="quizNext">${quiz.index===quiz.items.length-1?'Xem kết quả':'Câu tiếp theo →'}</button>`;
    if($('#quizSpeak'))$('#quizSpeak').onclick=()=>speakChinese(w.hanzi);
    $$('[data-answer]').forEach(btn=>btn.onclick=()=>answer(btn,opts));
  }
  function answer(btn,opts){if(quiz.answered)return;quiz.answered=true;const chosen=opts[Number(btn.dataset.answer)],ok=chosen===quiz.correct,word=quiz.items[quiz.index];if(ok)quiz.score++;$$('[data-answer]').forEach(b=>{b.disabled=true;if(opts[Number(b.dataset.answer)]===quiz.correct)b.classList.add('correct')});if(!ok)btn.classList.add('wrong');$('#quizFeedback').innerHTML=`<div>${ok?'Chính xác! Rất tốt.':`Chưa chính xác. Đáp án: ${esc(quiz.correct)}`}</div><div class="quiz-answer-detail"><span><b>Chữ Hán:</b> ${esc(word.hanzi)}</span><span><b>Pinyin:</b> ${esc(word.pinyin)}</span><span><b>Nghĩa:</b> ${esc(word.meaning)}</span></div>`;$('#quizNext').classList.remove('hidden');$('#quizNext').onclick=()=>{quiz.index++;quiz.answered=false;renderQuestion()}}
  function renderResult(){state.quizzes=(state.quizzes||0)+1;localStorage.setItem(KEY,JSON.stringify(state));const pct=Math.round(quiz.score/quiz.items.length*100),scope=quiz.lesson==='all'?'Tất cả từ vựng':quiz.lesson==='unassigned'?'Từ chưa phân loại':quiz.lesson;$('#quizPlay').innerHTML=`<div class="question-label">HOÀN THÀNH BÀI KIỂM TRA</div><div class="result-title">Bạn đã hoàn thành!</div><div class="result-score">${quiz.score}/${quiz.items.length}</div><p class="muted">Phạm vi: ${esc(scope)}<br>${pct>=80?'Tuyệt vời! Bạn đang ghi nhớ rất tốt.':pct>=50?'Khá tốt! Hãy tiếp tục ôn những từ chưa chắc.':'Đừng nản nhé, luyện tập thêm sẽ tiến bộ.'}</p><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><button class="primary-btn large-btn" id="againQuiz">Làm bài khác</button> <button class="secondary-btn" id="backDash">Về tổng quan</button>`;$('#againQuiz').onclick=resetQuiz;$('#backDash').onclick=()=>{renderAll();go('dashboard')};renderDashboard()}
  function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
  $('#backupBtn').onclick=()=>download('hanzi-desk-backup.json',JSON.stringify(state,null,2),'application/json');
  $('#restoreInput').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!Array.isArray(data.words))throw Error();if(confirm(`Khôi phục ${data.words.length} từ và ${Array.isArray(data.passages)?data.passages.length:0} bài đọc? Dữ liệu hiện tại sẽ được thay thế.`)){state.words=data.words;state.passages=Array.isArray(data.passages)?data.passages:[];state.lessons=[...new Set([...(Array.isArray(data.lessons)?data.lessons:[]),...state.words.map(word=>word.lesson),...state.passages.map(passage=>passage.lesson)].filter(Boolean))];state.quizzes=data.quizzes||0;save();toast('Đã khôi phục dữ liệu')}}catch{toast('File sao lưu không hợp lệ')}e.target.value=''};
  function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
  $('#exportCsv').onclick=()=>{const rows=[['hanzi','pinyin','meaning','lesson','example','known'],...state.words.map(w=>[w.hanzi,w.pinyin,w.meaning,w.lesson||'',w.example,w.known?'1':'0'])];download('hanzi-vocabulary.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8')};
  function parseXml(text){const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('File Excel bị lỗi định dạng XML.');return doc}
  function normalizeZipPath(path){const parts=[];for(const part of path.split('/')){if(!part||part==='.')continue;if(part==='..'){if(!parts.length)throw Error('File Excel có đường dẫn không hợp lệ.');parts.pop()}else parts.push(part)}return parts.join('/')}
  async function readXlsx(file){
    if(file.size>50*1024*1024)throw Error('File Excel quá lớn (giới hạn 50 MB).');
    const data=await file.arrayBuffer(),view=new DataView(data);let eocd=-1;
    for(let i=data.byteLength-22;i>=Math.max(0,data.byteLength-65557);i--)if(view.getUint32(i,true)===0x06054b50){eocd=i;break}
    if(eocd<0)throw Error('Không tìm thấy cấu trúc workbook .xlsx hợp lệ.');
    const disk=view.getUint16(eocd+4,true),directoryDisk=view.getUint16(eocd+6,true),entryCount=view.getUint16(eocd+10,true),directorySize=view.getUint32(eocd+12,true),directoryOffset=view.getUint32(eocd+16,true);
    if(disk||directoryDisk||entryCount===0xffff||directorySize===0xffffffff||directoryOffset===0xffffffff)throw Error('Workbook nhiều phần hoặc định dạng ZIP64 chưa được hỗ trợ.');
    if(entryCount>1000||directoryOffset+directorySize>eocd)throw Error('Cấu trúc workbook .xlsx không hợp lệ.');
    const files=new Map(),decoder=new TextDecoder();let cursor=directoryOffset,totalSize=0;
    for(let i=0;i<entryCount;i++){
      if(cursor+46>data.byteLength||view.getUint32(cursor,true)!==0x02014b50)throw Error('Danh sách file trong workbook .xlsx không hợp lệ.');
      const flags=view.getUint16(cursor+8,true),method=view.getUint16(cursor+10,true),compressedSize=view.getUint32(cursor+20,true),uncompressedSize=view.getUint32(cursor+24,true),nameLength=view.getUint16(cursor+28,true),extraLength=view.getUint16(cursor+30,true),commentLength=view.getUint16(cursor+32,true),localOffset=view.getUint32(cursor+42,true);
      if(flags&1)throw Error('Không hỗ trợ workbook Excel được mã hóa bằng mật khẩu.');
      if(uncompressedSize===0xffffffff||compressedSize===0xffffffff||localOffset===0xffffffff)throw Error('Workbook ZIP64 chưa được hỗ trợ.');
      if(cursor+46+nameLength+extraLength+commentLength>data.byteLength)throw Error('Cấu trúc workbook .xlsx không hợp lệ.');
      const name=decoder.decode(new Uint8Array(data,cursor+46,nameLength));files.set(name,{method,compressedSize,uncompressedSize,localOffset});totalSize+=uncompressedSize;
      if(totalSize>100*1024*1024)throw Error('Dung lượng giải nén của workbook vượt quá giới hạn 100 MB.');
      cursor+=46+nameLength+extraLength+commentLength;
    }
    async function readEntry(name){
      const entry=files.get(name);if(!entry)throw Error(`Workbook thiếu thành phần ${name}.`);
      const offset=entry.localOffset;if(offset+30>data.byteLength||view.getUint32(offset,true)!==0x04034b50)throw Error('Dữ liệu workbook .xlsx không hợp lệ.');
      const start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true),end=start+entry.compressedSize;
      if(end>data.byteLength)throw Error('Dữ liệu workbook .xlsx bị thiếu.');
      const compressed=new Uint8Array(data,start,entry.compressedSize);let result;
      if(entry.method===0)result=compressed;
      else if(entry.method===8){
        if(typeof DecompressionStream==='undefined')throw Error('Trình duyệt chưa hỗ trợ đọc Excel .xlsx. Hãy lưu file thành CSV UTF-8 để nhập.');
        try{result=new Uint8Array(await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
        catch{throw Error('Không thể giải nén workbook .xlsx trên trình duyệt này. Hãy lưu file thành CSV UTF-8 để nhập.')}
      }else throw Error('Workbook dùng kiểu nén chưa được hỗ trợ.');
      if(result.byteLength!==entry.uncompressedSize)throw Error('Dữ liệu giải nén trong workbook .xlsx không khớp.');
      return decoder.decode(result);
    }
    const mainNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main',relNs='http://schemas.openxmlformats.org/officeDocument/2006/relationships',packageRelNs='http://schemas.openxmlformats.org/package/2006/relationships';
    const workbook=parseXml(await readEntry('xl/workbook.xml')),relationships=parseXml(await readEntry('xl/_rels/workbook.xml.rels'));
    const targets=new Map(Array.from(relationships.getElementsByTagNameNS(packageRelNs,'Relationship'),r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
    const shared=files.has('xl/sharedStrings.xml')?parseXml(await readEntry('xl/sharedStrings.xml')):null;
    const sharedStrings=shared?Array.from(shared.getElementsByTagNameNS(mainNs,'si'),si=>Array.from(si.getElementsByTagNameNS(mainNs,'t'),t=>t.textContent).join('')):[];
    const sheets=Array.from(workbook.getElementsByTagNameNS(mainNs,'sheet')).map(sheet=>{
      const target=targets.get(sheet.getAttributeNS(relNs,'id'));
      if(!target)throw Error('Workbook có sheet thiếu đường dẫn dữ liệu.');
      return {name:sheet.getAttribute('name'),path:normalizeZipPath(target.startsWith('/')?target.slice(1):`xl/${target}`)};
    });
    const columnFor=(headers,aliases)=>headers.findIndex(header=>aliases.includes(header));
    const normalizeHeader=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim().toLowerCase();
    const parsedSheets=[];
    for(const sheet of sheets){
      const sheetWords=[];
      const sheetDoc=parseXml(await readEntry(sheet.path)),rows=Array.from(sheetDoc.getElementsByTagNameNS(mainNs,'row'));
      const valuesForRow=row=>{
        const values=[];let nextColumn=0;
        for(const cell of Array.from(row.children).filter(el=>el.localName==='c')){
          const letters=(cell.getAttribute('r').match(/^[A-Z]+/i)||[''])[0].toUpperCase();let column=0;
          if(letters){for(const char of letters)column=column*26+char.charCodeAt(0)-64;column--}else column=nextColumn;
          nextColumn=column+1;
          const type=cell.getAttribute('t'),value=cell.getElementsByTagNameNS(mainNs,'v')[0],inline=cell.getElementsByTagNameNS(mainNs,'is')[0];
          let text=value?.textContent||'';
          if(type==='s'){const index=Number(text);text=Number.isInteger(index)?sharedStrings[index]||'':''}
          else if(type==='inlineStr'&&inline)text=Array.from(inline.getElementsByTagNameNS(mainNs,'t'),t=>t.textContent).join('');
          values[column]=text;
        }
        return values;
      };
      let headerIndex=-1,columns;
      for(let i=0;i<Math.min(rows.length,10);i++){
        const headers=valuesForRow(rows[i]).map(normalizeHeader),hanzi=columnFor(headers,['tieng han','hanzi','chu han','tieng trung','chinese']),pinyin=columnFor(headers,['pinyin']),meaning=columnFor(headers,['nghia tieng viet','nghia','meaning','vietnamese','tieng viet']);
        if(hanzi>=0&&pinyin>=0&&meaning>=0){headerIndex=i;columns={hanzi,pinyin,meaning};break}
      }
      if(headerIndex<0)continue;
      for(const row of rows.slice(headerIndex+1)){
        const cells=valuesForRow(row),hanzi=String(cells[columns.hanzi]||'').trim(),pinyin=String(cells[columns.pinyin]||'').trim(),meaning=String(cells[columns.meaning]||'').trim();
        if(hanzi&&pinyin&&meaning)sheetWords.push({hanzi,pinyin,meaning,example:'',known:false,created:Date.now(),lesson:sheet.name});
      }
      if(sheetWords.length)parsedSheets.push({name:sheet.name,words:sheetWords});
    }
    if(!parsedSheets.length)throw Error('Không tìm thấy từ vựng theo các cột Tiếng Hán, Pinyin, Nghĩa Tiếng Việt trong workbook.');
    return parsedSheets;
  }
  function chooseSheets(sheets){
    return new Promise(resolve=>{
      const backdrop=$('#sheetModal'),list=$('#sheetList'),all=$('#selectAllSheets'),form=$('#sheetForm');
      list.innerHTML=sheets.map((sheet,index)=>`<label class="sheet-option"><input type="checkbox" name="sheet" value="${index}" checked><span><b>${esc(sheet.name)}</b><small>${sheet.words.length} từ vựng</small></span></label>`).join('');
      all.checked=true;
      const finish=value=>{backdrop.classList.add('hidden');resolve(value)};
      const close=()=>finish(null);
      form.onsubmit=e=>{e.preventDefault();const selected=[...list.querySelectorAll('input[name="sheet"]:checked')].map(input=>Number(input.value));finish(selected)};
      all.onchange=()=>{list.querySelectorAll('input[name="sheet"]').forEach(input=>input.checked=all.checked)};
      list.onchange=()=>{all.checked=[...list.querySelectorAll('input[name="sheet"]')].every(input=>input.checked)};
      $('#cancelSheetImport').onclick=$('#closeSheetModal').onclick=close;
      backdrop.onclick=e=>{if(e.target===backdrop)close()};
      backdrop.classList.remove('hidden');
    });
  }
  async function importExcelFile(file){
    try{
      const sheets=await readXlsx(file),selected=await chooseSheets(sheets);if(!selected||!selected.length){if(selected)toast('Chọn ít nhất một bài để nhập');return}
      const chosen=sheets.filter((sheet,index)=>selected.includes(index)),words=chosen.flatMap(sheet=>sheet.words),seen=new Map(state.words.map(word=>[[word.hanzi,word.pinyin,word.meaning].map(v=>String(v||'').trim().toLowerCase()).join('\u0000'),word])),imported=[],assignments=[],plannedLessons=new Set();
      let duplicates=0;
      for(const word of words){const key=[word.hanzi,word.pinyin,word.meaning].map(v=>v.trim().toLowerCase()).join('\u0000'),existing=seen.get(key);if(existing){duplicates++;if(!existing.lesson&&!plannedLessons.has(key)){assignments.push({word:existing,lesson:word.lesson});plannedLessons.add(key)}continue}word.id=crypto.randomUUID();seen.set(key,word);imported.push(word)}
      if(!imported.length&&!assignments.length){toast(`Không có từ mới để nhập; ${duplicates} từ đã tồn tại.`);return}
      const lessonNames=chosen.map(sheet=>sheet.name),lessonSummary=lessonNames.length>3?`${lessonNames.slice(0,3).join(', ')} và ${lessonNames.length-3} bài khác`:lessonNames.join(', ');
      if(confirm(`Đã chọn ${lessonNames.length} bài (${lessonSummary}). Thêm ${imported.length} từ mới, gán bài cho ${assignments.length} từ đã có và bỏ qua ${duplicates} từ trùng? Dữ liệu hiện tại sẽ được giữ lại.`)){assignments.forEach(({word,lesson})=>word.lesson=lesson);state.lessons=[...new Set([...state.lessons,...lessonNames])];state.words.push(...imported);save();toast(`Đã nhập ${imported.length} từ và gán bài cho ${assignments.length} từ đã có`)}
    }catch(error){console.error('Excel import failed:',error);toast(error instanceof Error?error.message:'Không thể đọc file Excel. Hãy kiểm tra định dạng .xlsx.')}
  }
  $('#importXlsx').onchange=async e=>{
    const input=e.target,file=input.files[0];if(!file)return;
    try{await importExcelFile(file)}
    finally{input.value=''}
  };
  $('#importCsv').onchange=async e=>{
    const input=e.target,file=input.files[0];if(!file)return;
    try{
      if(/\.xlsx$/i.test(file.name)||file.type==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'){await importExcelFile(file);return}
      const text=(await file.text()).replace(/^\ufeff/,'');
      const rows=[];let row=[],cell='',quoted=false;
      for(let i=0;i<text.length;i++){const char=text[i];if(char==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}else if(char==='"'){quoted=!quoted}else if(char===','&&!quoted){row.push(cell);cell=''}else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(value=>value.trim()))rows.push(row);row=[];cell=''}else cell+=char}
      if(quoted)throw Error('CSV có dấu ngoặc kép chưa được đóng.');
      row.push(cell);if(row.some(value=>value.trim()))rows.push(row);
      if(!rows.length)throw Error('File CSV đang trống.');
      const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim().toLowerCase(),headers=rows.shift().map(normalize);
      const column=names=>headers.findIndex(header=>names.includes(header)),hanziCol=column(['hanzi','tieng han','chu han','tieng trung','chinese']),pinyinCol=column(['pinyin']),meaningCol=column(['meaning','nghia','nghia tieng viet','tieng viet','vietnamese']),lessonCol=column(['lesson','bai','bai hoc']);
      if(hanziCol<0||pinyinCol<0||meaningCol<0)throw Error('Không tìm thấy đủ cột Chữ Hán, Pinyin và Nghĩa. Nếu chọn file Excel, hãy dùng nút “Nhập file Excel (.xlsx)”.');
      const imported=rows.map(values=>({id:crypto.randomUUID(),hanzi:values[hanziCol]?.trim()||'',pinyin:values[pinyinCol]?.trim()||'',meaning:values[meaningCol]?.trim()||'',lesson:values[lessonCol]?.trim()||'',example:values[column(['example','vi du','ghi chu'])]?.trim()||'',known:values[column(['known','da thuoc'])]==='1',created:Date.now()})).filter(word=>word.hanzi&&word.pinyin&&word.meaning);
      if(!imported.length)throw Error('Không tìm thấy dòng từ vựng hợp lệ trong file CSV.');
      if(confirm(`Nhập ${imported.length} từ? Chọn OK để thêm vào danh sách hiện tại.`)){state.lessons=[...new Set([...state.lessons,...imported.map(word=>word.lesson).filter(Boolean)])];state.words.push(...imported);save();toast(`Đã nhập ${imported.length} từ`)}
    }catch(error){console.error('CSV import failed:',error);toast(error instanceof Error?error.message:'Không thể đọc file CSV. Hãy kiểm tra định dạng và các cột dữ liệu.')}
    finally{input.value=''}
  };
  $('#clearData').onclick=()=>{if(confirm('Bạn chắc chắn muốn xóa toàn bộ từ vựng, bài học, bài đọc và lịch sử?')){state.words=[];state.passages=[];state.lessons=[];state.quizzes=0;save();resetQuiz();cleanupPassageMedia();toast('Đã xóa dữ liệu trên thiết bị')}};
  $$('[data-theme-choice]').forEach(button=>button.onclick=()=>setTheme(button.dataset.themeChoice));
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').disabled=false;$('#installBtn').textContent='Cài đặt Hanzi Desk'});$('#installBtn').onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#installBtn').disabled=true};
  if('serviceWorker'in navigator && location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.error('Service worker registration failed:',error)));
  const now=new Date();$('#todayText').textContent=now.toLocaleDateString('vi-VN',{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'});
  setTheme(localStorage.getItem(THEME_KEY),false);
  renderAll();
})();