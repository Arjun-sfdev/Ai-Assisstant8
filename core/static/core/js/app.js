const beacon = document.getElementById('beacon');
const stateText = document.getElementById('stateText');
const modeLabel = document.getElementById('modeLabel');
const transcript = document.getElementById('transcript');
const chatInput = document.getElementById('chatInput');
const sendBtn = document.getElementById('sendBtn');
const modeTextBtn = document.getElementById('modeTextBtn');
const modeVoiceBtn = document.getElementById('modeVoiceBtn');
const textPanel = document.getElementById('textPanel');
const voicePanel = document.getElementById('voicePanel');
const voiceCaption = document.getElementById('voiceCaption');
const centerEl = document.querySelector('.center');

function tick(){
  document.getElementById('clock').textContent = new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
}
tick(); setInterval(tick, 30000);

function switchMode(mode){
  modeTextBtn.classList.toggle('active', mode === 'text');
  modeVoiceBtn.classList.toggle('active', mode === 'voice');
  textPanel.style.display = mode === 'text' ? 'flex' : 'none';
  voicePanel.classList.toggle('show', mode === 'voice');
}
modeTextBtn.addEventListener('click', () => switchMode('text'));
modeVoiceBtn.addEventListener('click', () => switchMode('voice'));

function setState(state, label){
  beacon.classList.remove('listening','thinking','speaking','active');
  if(state !== 'idle') beacon.classList.add(state, 'active');
  stateText.textContent = label;
  modeLabel.textContent = 'STATE: ' + state;
  const colorMap = {idle:'var(--amber)', listening:'var(--teal)', speaking:'var(--teal)', thinking:'var(--violet)'};
  document.querySelector('.beacon-status b').style.color = colorMap[state];
  if(window.OrbitBG) window.OrbitBG.setState(state);
}

function scrollToBottom(){
  transcript.scrollTop = transcript.scrollHeight;
}

function addMessage(role, text, spoken){
  centerEl.classList.add('started');
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  const roleLabel = role === 'user' ? 'You' : 'Orbit';
  const eq = spoken ? '<span class="mini-eq"><span></span><span></span><span></span></span>' : '';
  div.innerHTML = '<span class="role">' + roleLabel + eq + '</span><div class="msg-body"></div>';
  div.querySelector('.msg-body').innerHTML = window.marked ? marked.parse(text) : text;
  transcript.appendChild(div);
  scrollToBottom();
  return div;
}

// ---- streaming assistant message ----
let streamingDiv = null;
let streamingBuffer = '';

function startStreamingMessage(){
  centerEl.classList.add('started');
  streamingBuffer = '';
  const div = document.createElement('div');
  div.className = 'msg assistant streaming';
  div.innerHTML = '<span class="role">Orbit</span><div class="msg-body"></div>';
  transcript.appendChild(div);
  streamingDiv = div;
  scrollToBottom();
}

function appendStreamingChunk(text){
  if(!streamingDiv) startStreamingMessage();
  streamingBuffer += text;
  streamingDiv.querySelector('.msg-body').innerHTML = window.marked ? marked.parse(streamingBuffer) : streamingBuffer;
  scrollToBottom();
}

function endStreamingMessage(){
  if(streamingDiv) streamingDiv.classList.remove('streaming');
  streamingDiv = null;
}

// ---- WebSocket ----
const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
const socket = new WebSocket(`${wsProtocol}://${window.location.host}/ws/assistant/`);

socket.onopen = () => setState('idle', 'idle — always listening for "Hey Jarvis"');
socket.onclose = () => setState('idle', 'disconnected — check server terminal');

socket.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if(data.kind === 'state'){
    const labels = {
      idle: 'idle — always listening for "Hey Jarvis"',
      listening: 'listening…', thinking: 'thinking…', speaking: 'speaking…'
    };
    setState(data.state, labels[data.state] || data.state);
    if(data.state === 'listening') { switchMode('voice'); voiceCaption.textContent = ''; }
  }

  if(data.kind === 'message'){ // used only for voice-transcribed user turns
    addMessage(data.role, data.text, data.spoken);
    if(data.spoken && data.role === 'user') voiceCaption.textContent = data.text;
  }

  if(data.kind === 'stream_start') startStreamingMessage();
  if(data.kind === 'stream_chunk') appendStreamingChunk(data.text);
  if(data.kind === 'stream_end') endStreamingMessage();

  if(data.kind === 'audio'){
    const audio = new Audio(data.url);
    audio.play().catch(err => console.warn('Autoplay blocked, click the page once first:', err));
  }
};

sendBtn.addEventListener('click', () => {
  const val = chatInput.value.trim();
  if(!val) return;
  addMessage('user', val, false);       // instant local render — no round-trip wait
  socket.send(JSON.stringify({type:'text_message', text: val}));
  chatInput.value = '';
});
chatInput.addEventListener('keydown', e => { if(e.key === 'Enter') sendBtn.click(); });

// ---- Brief overlay (unchanged) ----
const briefBtn = document.getElementById('briefBtn');
const briefOverlay = document.getElementById('briefOverlay');
const flash = document.getElementById('flash');
const hudClose = document.getElementById('hudClose');
const hudTitle = document.getElementById('hudTitle');

function scrambleText(el, finalText, duration){
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!<>-_/\\[]{}—=+*^?#$";
  let frame = 0;
  const totalFrames = Math.floor(duration/30);
  const interval = setInterval(() => {
    let out = '';
    for(let i=0;i<finalText.length;i++){
      if(finalText[i]===' '){ out+=' '; continue; }
      const progress = frame/totalFrames;
      out += (progress > (i/finalText.length)+0.15) ? finalText[i] : chars[Math.floor(Math.random()*chars.length)];
    }
    el.textContent = out;
    frame++;
    if(frame > totalFrames){ el.textContent = finalText; clearInterval(interval); }
  }, 30);
}
function openBrief(){
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  setTimeout(() => { briefOverlay.classList.add('open'); scrambleText(hudTitle, "TODAY'S BRIEF", 500); }, 140);
}
function closeBrief(){
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  briefOverlay.classList.remove('open');
}
briefBtn.addEventListener('click', openBrief);
hudClose.addEventListener('click', closeBrief);
briefOverlay.addEventListener('click', e => { if(e.target === briefOverlay) closeBrief(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeBrief(); });