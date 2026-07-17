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

function addMessage(role, text, spoken){
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  const roleLabel = role === 'user' ? 'You' : 'Orbit';
  const eq = spoken ? '<span class="mini-eq"><span></span><span></span><span></span></span>' : '';
  div.innerHTML = '<span class="role">' + roleLabel + eq + '</span>' + text;
  transcript.appendChild(div);
  transcript.scrollTop = transcript.scrollHeight;
}

// ---- WebSocket connection to the always-on backend ----
const wsProtocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
const socket = new WebSocket(`${wsProtocol}://${window.location.host}/ws/assistant/`);

socket.onopen = () => setState('idle', 'idle — always listening for "Hey Jarvis"');
socket.onclose = () => setState('idle', 'disconnected — check server terminal');

socket.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if(data.kind === 'state'){
    const labels = {
      idle: 'idle — always listening for "Hey Jarvis"',
      listening: 'listening…',
      thinking: 'thinking…',
      speaking: 'speaking…'
    };
    setState(data.state, labels[data.state] || data.state);
    if(data.state === 'listening') { switchMode('voice'); voiceCaption.textContent = ''; }
  }

  if(data.kind === 'message'){
    addMessage(data.role, data.text, data.spoken);
    if(data.spoken && data.role === 'user') voiceCaption.textContent = data.text;
  }

  if(data.kind === 'audio'){
    const audio = new Audio(data.url);
    audio.play().catch(err => console.warn('Autoplay blocked, click page once first:', err));
  }
};

sendBtn.addEventListener('click', () => {
  const val = chatInput.value.trim();
  if(!val) return;
  socket.send(JSON.stringify({type:'text_message', text: val}));
  chatInput.value = '';
});
chatInput.addEventListener('keydown', e => { if(e.key === 'Enter') sendBtn.click(); });

// ---- Brief overlay ----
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
  setTimeout(() => {
    briefOverlay.classList.add('open');
    scrambleText(hudTitle, "TODAY'S BRIEF", 500);
  }, 140);
}
function closeBrief(){
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  briefOverlay.classList.remove('open');
}
briefBtn.addEventListener('click', openBrief);
hudClose.addEventListener('click', closeBrief);
briefOverlay.addEventListener('click', e => { if(e.target === briefOverlay) closeBrief(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape') closeBrief(); });