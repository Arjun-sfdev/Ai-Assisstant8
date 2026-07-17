const canvas = document.getElementById('bgCanvas');
const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 1000);
camera.position.z = 14;

const rootGroup = new THREE.Group();
scene.add(rootGroup);

// ---- Node swarm (organic, independently drifting) ----
const NODE_COUNT = 110;
const nodes = [];
for(let i=0;i<NODE_COUNT;i++){
  nodes.push({
    base: new THREE.Vector3((Math.random()-0.5)*22, (Math.random()-0.5)*16, (Math.random()-0.5)*14),
    phase: Math.random()*Math.PI*2,
    freq: 0.15 + Math.random()*0.25,
    amp: 0.6 + Math.random()*1.4,
    axis: new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).normalize()
  });
}
const nodeGeo = new THREE.BufferGeometry();
const nodePositions = new Float32Array(NODE_COUNT*3);
nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
const nodeMat = new THREE.PointsMaterial({color:0xE8A33D, size:0.09, transparent:true, opacity:0.85, blending:THREE.AdditiveBlending});
const nodePoints = new THREE.Points(nodeGeo, nodeMat);
rootGroup.add(nodePoints);

// ---- Dynamic connections (recomputed periodically) ----
const MAX_LINES = 260;
const lineGeo = new THREE.BufferGeometry();
const linePositions = new Float32Array(MAX_LINES*2*3);
lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
lineGeo.setDrawRange(0,0);
const lineMat = new THREE.LineBasicMaterial({color:0x47D6C5, transparent:true, opacity:0.22});
const lines = new THREE.LineSegments(lineGeo, lineMat);
rootGroup.add(lines);

// ---- Signal pulses traveling along active connections ----
const PULSE_COUNT = 24;
const pulses = [];
const pulseGeo = new THREE.BufferGeometry();
const pulsePositions = new Float32Array(PULSE_COUNT*3);
pulseGeo.setAttribute('position', new THREE.BufferAttribute(pulsePositions,3));
const pulseMat = new THREE.PointsMaterial({color:0xffffff, size:0.16, transparent:true, opacity:0.9, blending:THREE.AdditiveBlending});
const pulsePoints = new THREE.Points(pulseGeo, pulseMat);
rootGroup.add(pulsePoints);
for(let i=0;i<PULSE_COUNT;i++) pulses.push({edge:null, t:Math.random()});

let activeEdges = [];

function recomputeConnections(){
  activeEdges = [];
  const threshold = 4.2;
  for(let i=0;i<NODE_COUNT && activeEdges.length < MAX_LINES;i++){
    for(let j=i+1;j<NODE_COUNT && activeEdges.length < MAX_LINES;j++){
      const a = nodes[i].current, b = nodes[j].current;
      if(!a || !b) continue;
      const d = a.distanceTo(b);
      if(d < threshold && Math.random() < 0.9){
        activeEdges.push([i,j]);
      }
    }
  }
  let idx = 0;
  for(const [i,j] of activeEdges){
    const a = nodes[i].current, b = nodes[j].current;
    linePositions[idx++] = a.x; linePositions[idx++] = a.y; linePositions[idx++] = a.z;
    linePositions[idx++] = b.x; linePositions[idx++] = b.y; linePositions[idx++] = b.z;
  }
  lineGeo.attributes.position.needsUpdate = true;
  lineGeo.setDrawRange(0, activeEdges.length*2);
  // reassign pulses to random active edges
  pulses.forEach(p => { p.edge = activeEdges.length ? activeEdges[Math.floor(Math.random()*activeEdges.length)] : null; p.t = Math.random(); });
}

let mouseX=0, mouseY=0, targetX=0, targetY=0;
window.addEventListener('mousemove', e => {
  mouseX = (e.clientX/window.innerWidth - 0.5)*2;
  mouseY = (e.clientY/window.innerHeight - 0.5)*2;
});

let bgState = 'idle';
const stateColors = {
  idle: new THREE.Color(0xE8A33D),
  listening: new THREE.Color(0x47D6C5),
  speaking: new THREE.Color(0x47D6C5),
  thinking: new THREE.Color(0x8B7FE8)
};
let speedMul = 1;
let frame = 0;

function animate(){
  requestAnimationFrame(animate);
  frame++;

  targetX += (mouseX - targetX) * 0.02;
  targetY += (mouseY - targetY) * 0.02;
  rootGroup.rotation.y += 0.0007 * speedMul;
  rootGroup.rotation.x = targetY * 0.12;

  // drift each node organically (layered sine motion = non-mechanical, alive feel)
  const t = performance.now()*0.001;
  for(let i=0;i<NODE_COUNT;i++){
    const n = nodes[i];
    const wobble = Math.sin(t*n.freq*speedMul + n.phase) * n.amp;
    const pos = n.base.clone().addScaledVector(n.axis, wobble);
    n.current = pos;
    nodePositions[i*3] = pos.x;
    nodePositions[i*3+1] = pos.y;
    nodePositions[i*3+2] = pos.z;
  }
  nodeGeo.attributes.position.needsUpdate = true;

  if(frame % 14 === 0) recomputeConnections();

  // animate pulses traveling along their assigned edge
  const speed = 0.01 * speedMul;
  for(let i=0;i<PULSE_COUNT;i++){
    const p = pulses[i];
    if(!p.edge){ pulsePositions[i*3]=9999; continue; }
    p.t += speed;
    if(p.t > 1){ p.t = 0; }
    const a = nodes[p.edge[0]].current, b = nodes[p.edge[1]].current;
    if(!a || !b) continue;
    const x = a.x + (b.x-a.x)*p.t, y = a.y + (b.y-a.y)*p.t, z = a.z + (b.z-a.z)*p.t;
    pulsePositions[i*3]=x; pulsePositions[i*3+1]=y; pulsePositions[i*3+2]=z;
  }
  pulseGeo.attributes.position.needsUpdate = true;

  const targetColor = stateColors[bgState];
  nodeMat.color.lerp(targetColor, 0.03);
  lineMat.color.lerp(targetColor, 0.03);
  lineMat.opacity = bgState === 'idle' ? 0.18 : 0.4;

  camera.position.x += (targetX*0.6 - camera.position.x) * 0.02;
  camera.position.y += (-targetY*0.6 - camera.position.y) * 0.02;
  camera.lookAt(0,0,0);

  renderer.render(scene, camera);
}
recomputeConnections();
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// exposed so app.js can drive background state + intensity
window.OrbitBG = {
  setState: (state) => {
    bgState = state;
    speedMul = state === 'idle' ? 1 : state === 'thinking' ? 2.2 : 3;
  }
};