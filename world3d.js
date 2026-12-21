// Body Rush: 3D world.
// A continuous winding road through ten Christmas locations. The road turns left and right,
// runs through the covered-bridge tunnel and over the frozen lake, and scenery is built
// ahead of the runner and removed behind. The 2D game (game.js) still owns gameplay, HUD,
// controls and the elf sprite; it calls World3D.frame() each frame and asks World3D where
// to draw the runner on screen.
import * as THREE from './lib/three.module.min.js';
import {mergeGeometries} from './lib/BufferGeometryUtils.js';

const W = 480, H = 640;
const LANE = 2.2;           // metres between lanes
const ROAD_HW = 4.2;        // road half-width
const THEME_LEN = 160;      // metres per location
const THEMES = ['village', 'street', 'toys', 'market', 'church', 'bridge', 'lake', 'forest', 'castle', 'gate'];
const NAMES = {village:'Holly Village', street:'Lantern Street', toys:'Toy-shop Lane', market:'Christmas Market',
  church:'Church Square', bridge:'Covered Bridge', lake:'Frozen Lake', forest:'Pine Forest', castle:"Santa's Castle", gate:'Village Gate'};
const AHEAD = 230, BEHIND = 25, CHUNK = 20;

const canvas = document.getElementById('world');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
} catch (e) {
  console.warn('WebGL not available: using painted backgrounds', e);
}

if (renderer) {
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * 1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#1c2c5e');
  scene.fog = new THREE.FogExp2(FOG, 0.0125);
  scene.background = FOG;
  const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 900);

  // ---------- textures made in code ----------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  }
  function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const R = rnd(7);
  const cobbleTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#262c40'; g.fillRect(0, 0, w, h);
    const r = rnd(3), cw = 42, chh = 28;
    for (let y = 0; y < h; y += chh) {
      const off = (y / chh) % 2 ? 0 : cw / 2;
      for (let x = -cw; x < w + cw; x += cw) {
        const l = 66 + r() * 26, sx = x + off + 2, sy = y + 2;
        g.fillStyle = `rgb(${l * .82 | 0},${l * .86 | 0},${l + 14 | 0})`;
        g.beginPath(); g.roundRect ? g.roundRect(sx, sy, cw - 4, chh - 4, 9) : g.rect(sx, sy, cw - 4, chh - 4); g.fill();
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(sx + 4, sy + 3, cw - 14, 5);
        if (r() < .3) { g.fillStyle = 'rgba(232,242,255,.55)'; g.beginPath(); g.ellipse(sx + r() * cw, sy + chh - 6, 8 + r() * 12, 3, 0, 0, Math.PI * 2); g.fill(); }
      }
    }
  }, true);
  const snowTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#dfe9f7'; g.fillRect(0, 0, w, h);
    const r = rnd(11);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.7)' : 'rgba(170,190,225,.35)'; g.fillRect(r() * w, r() * h, 2, 2); }
  }, true);
  snowTex.repeat.set(30, 30);
  function plasterTex(base, beam) {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.strokeStyle = beam; g.lineWidth = 14;
      g.strokeRect(7, 7, w - 14, h - 14);
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
      g.moveTo(0, 0); g.lineTo(w / 2, h / 2); g.moveTo(w, 0); g.lineTo(w / 2, h / 2); g.stroke();
    });
  }
  const plasters = [plasterTex('#efe2c6', '#4a2c1a'), plasterTex('#e6d2b0', '#3a2414'), plasterTex('#f1e7d6', '#5a3420')];
  const stripeTex = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d7263d'; for (let y = -64; y < h + 64; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 32); g.lineTo(w, y + 56); g.lineTo(0, y + 24); g.fill(); }
  }, true);
  const glowTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,230,170,1)'); gr.addColorStop(.25, 'rgba(255,200,110,.55)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const dotTex = canvasTex(32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
  const stoneTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#6a6f80'; g.fillRect(0, 0, w, h); const r = rnd(5);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) {
      const l = 90 + r() * 40; g.fillStyle = `rgb(${l},${l + 4},${l + 18})`; g.fillRect(x + 2, y + 2, 60, 28);
    }
  }, true);
  const woodTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#7a2b22'; g.fillRect(0, 0, w, h); const r = rnd(9);
    for (let x = 0; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${.1 + r() * .2})`; g.fillRect(x, 0, 2, h); }
  }, true);

  // ---------- shared materials ----------
  const M = {
    road: new THREE.MeshStandardMaterial({map: cobbleTex, roughness: .82, metalness: 0}),
    snow: new THREE.MeshStandardMaterial({map: snowTex, color: '#e8f0ff', roughness: .9}),
    bank: new THREE.MeshStandardMaterial({color: '#f4f8ff', roughness: .85}),
    plaster: plasters.map(t => new THREE.MeshStandardMaterial({map: t, roughness: .9})),
    roof: [new THREE.MeshStandardMaterial({color: '#6e2330', roughness: .8}), new THREE.MeshStandardMaterial({color: '#3b2a4a', roughness: .8}), new THREE.MeshStandardMaterial({color: '#2f4a3a', roughness: .8})],
    roofSnow: new THREE.MeshStandardMaterial({color: '#f6f9ff', roughness: .7}),
    window: new THREE.MeshBasicMaterial({color: '#ffc870'}),
    dark: new THREE.MeshStandardMaterial({color: '#20263c', roughness: .6, metalness: .4}),
    wood: new THREE.MeshStandardMaterial({color: '#5a3420', roughness: .85}),
    redWood: new THREE.MeshStandardMaterial({map: woodTex, roughness: .85}),
    pine: new THREE.MeshStandardMaterial({color: '#1d5a3a', roughness: .85}),
    pineDark: new THREE.MeshStandardMaterial({color: '#14432b', roughness: .85}),
    trunk: new THREE.MeshStandardMaterial({color: '#4a2e1c'}),
    bulb: new THREE.MeshBasicMaterial({color: '#ffe3a0'}),
    stone: new THREE.MeshStandardMaterial({map: stoneTex, roughness: .85}),
    ice: new THREE.MeshStandardMaterial({color: '#8fb8e8', roughness: .12, metalness: .25}),
    stripe: new THREE.MeshStandardMaterial({map: stripeTex, roughness: .5}),
    gold: new THREE.MeshStandardMaterial({color: '#ffc83d', emissive: '#a86a00', emissiveIntensity: .5, metalness: .6, roughness: .35}),
    red: new THREE.MeshStandardMaterial({color: '#d7263d', roughness: .5}),
    green: new THREE.MeshStandardMaterial({color: '#1f9a55', roughness: .5}),
    white: new THREE.MeshStandardMaterial({color: '#f7fbff', roughness: .6}),
    black: new THREE.MeshStandardMaterial({color: '#141420', roughness: .5}),
    orange: new THREE.MeshStandardMaterial({color: '#ff8a00', roughness: .5}),
    church: new THREE.MeshStandardMaterial({color: '#d9d3c4', roughness: .9}),
    castle: new THREE.MeshStandardMaterial({color: '#c9c3d6', roughness: .85}),
    stained: new THREE.MeshBasicMaterial({color: '#7fd0ff'}),
  };
  const glowMat = new THREE.SpriteMaterial({map: glowTex, color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true});
  const lightColors = ['#ffd34d', '#ff5a6e', '#7fe3ff', '#9dff8a', '#ffffff'];

  // ---------- shared geometry ----------
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    prism: (() => { const g = new THREE.CylinderGeometry(0.0001, 1, 1, 4, 1, false, Math.PI / 4); g.rotateY(0); return g; })(),
    cone: new THREE.ConeGeometry(1, 1, 10),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
    sph: new THREE.SphereGeometry(1, 18, 14),
    plane: new THREE.PlaneGeometry(1, 1),
  };
  // gabled roof: triangular prism, length along z
  function roofGeo() {
    const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(0, .55); s.lineTo(.5, 0); s.lineTo(-.5, 0);
    const g = new THREE.ExtrudeGeometry(s, {depth: 1, bevelEnabled: false}); g.translate(0, 0, -.5); return g;
  }
  G.roof = roofGeo();

  // ---------- sky, aurora, stars, mountains ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec3 vP; void main(){ float h=clamp(vP.y,0.0,1.0); vec3 lo=vec3(.17,.29,.56); vec3 mid=vec3(.07,.13,.35); vec3 hi=vec3(.015,.025,.12);' +
      'vec3 c=mix(lo,mid,smoothstep(0.0,.18,h)); c=mix(c,hi,smoothstep(.18,.7,h)); gl_FragColor=vec4(c,1.0);}'
  }));
  scene.add(sky);
  const aurora = new THREE.Mesh(new THREE.CylinderGeometry(520, 520, 170, 64, 1, true), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: {t: {value: 0}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform float t; varying vec2 vUv; void main(){ float x=vUv.x*24.0; float w=sin(x*.7+t*.25)*.14+sin(x*1.9-t*.4)*.06;' +
      'float y=vUv.y-.3-w; float band=smoothstep(0.0,.08,y)*(1.0-smoothstep(.08,.55,y)); float rays=.55+.45*pow(abs(sin(x*7.0+t*.6)),3.0);' +
      'float mask=smoothstep(.2,.6,sin(x*.45+1.3)*.5+.5); vec3 c=mix(vec3(.15,1.0,.55),vec3(.25,.75,1.0),clamp(y*2.0,0.0,1.0));' +
      'gl_FragColor=vec4(c*band*rays*mask*.6,1.0);}'
  }));
  aurora.position.y = 150; scene.add(aurora);
  {
    const n = 900, pos = new Float32Array(n * 3); const r = rnd(21);
    for (let i = 0; i < n; i++) { const th = r() * Math.PI * 2, ph = .15 + r() * 1.2; pos[i * 3] = Math.cos(th) * Math.cos(ph) * 560; pos[i * 3 + 1] = Math.sin(ph) * 560; pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 560; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var stars = new THREE.Points(g, new THREE.PointsMaterial({color: '#ffffff', size: 2.2, sizeAttenuation: false, map: dotTex, transparent: true, depthWrite: false, fog: false}));
    scene.add(stars);
  }
  const mountains = new THREE.Group(); scene.add(mountains);
  {
    const mMat = new THREE.MeshStandardMaterial({color: '#2a3f78', roughness: 1, fog: false});
    const capMat = new THREE.MeshStandardMaterial({color: '#e8f0ff', roughness: 1, fog: false});
    const r = rnd(33);
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + r() * .1, dist = 420, h = 60 + r() * 90, w = 70 + r() * 60;
      const m = new THREE.Mesh(G.cone, mMat); m.scale.set(w, h, w); m.position.set(Math.cos(a) * dist, h / 2 - 10, Math.sin(a) * dist); mountains.add(m);
      const c = new THREE.Mesh(G.cone, capMat); c.scale.set(w * .32, h * .32, w * .32); c.position.set(m.position.x, h - 10 - h * .16, m.position.z); mountains.add(c);
    }
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), M.snow);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; scene.add(ground);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight('#9fb8ff', '#28345e', 1.2));
  const moon = new THREE.DirectionalLight('#c8d8ff', .9); moon.position.set(-60, 120, -40); scene.add(moon);
  const warm = new THREE.AmbientLight('#ffcf99', .12); scene.add(warm);
  const lampLights = []; for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#ffb760', 40, 16, 1.6); scene.add(l); lampLights.push(l); }

  // ---------- the route ----------
  // Each 160 m location: 40 m straight, a 50 m turn (alternating right/left, about 50 degrees),
  // then 70 m straight. The covered bridge is a straight tunnel.
  function themeIndex(s) { return Math.floor(Math.max(0, s) / THEME_LEN) % THEMES.length; }
  function themeAt(s) { return THEMES[themeIndex(s)]; }
  function curvature(s) {
    const i = Math.floor(s / THEME_LEN), t = s - i * THEME_LEN, th = THEMES[i % THEMES.length];
    if (th === 'bridge' || th === 'gate') return 0;
    if (t >= 40 && t < 90) { const dir = i % 2 ? -1 : 1; const amt = th === 'lake' ? .55 : 1; return dir * amt * (50 * Math.PI / 180) / 50; }
    return 0;
  }
  const path = [{x: 0, z: 0, h: 0}];
  function ensurePath(s) {
    while (path.length - 1 < s + 2) {
      const i = path.length - 1, p = path[i], c = curvature(i + .5);
      const h = p.h + c; path.push({x: p.x + Math.sin(p.h + c / 2), z: p.z - Math.cos(p.h + c / 2), h});
    }
  }
  function at(s) { // position and frame at distance s (interpolated)
    if (s < 0) return {x: 0, z: -s, h: 0}; // straight run-up behind the start
    ensurePath(s); const i = Math.floor(s), f = s - i, a = path[i], b = path[i + 1];
    return {x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, h: a.h + (b.h - a.h) * f};
  }
  function place(obj, s, lat, y, faceRoad) { // put obj beside the road: lat >0 = right side
    const p = at(s), rx = Math.cos(p.h), rz = Math.sin(p.h);
    obj.position.set(p.x + rx * lat, y || 0, p.z + rz * lat);
    obj.rotation.y = -p.h + (faceRoad && lat > 0 ? Math.PI : 0); // local +x faces the road
    return obj;
  }

  // ---------- scenery builders ----------
  const lampSpots = []; // world positions of lamp bulbs for the moving point-light pool
  function addGlow(group, x, y, z, size, color) {
    const s = new THREE.Sprite(glowMat.clone()); if (color) s.material.color = new THREE.Color(color);
    s.position.set(x, y, z); s.scale.set(size, size, 1); group.add(s); return s;
  }
  function stringLights(group, pts, seed) { // little coloured bulbs along points
    const r = rnd(seed), n = pts.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    pts.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; const c = new THREE.Color(lightColors[Math.floor(r() * lightColors.length)]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({size: .35, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    group.add(m);
  }
  function house(seed, w, d, h) {
    const r = rnd(seed), g = new THREE.Group();
    const body = new THREE.Mesh(G.box, M.plaster[Math.floor(r() * 3)]); body.scale.set(w, h, d); body.position.y = h / 2; g.add(body);
    const roofM = M.roof[Math.floor(r() * 3)];
    const roof = new THREE.Mesh(G.roof, roofM); roof.scale.set(w * 1.18, h * 1.25, d * 1.12); roof.position.y = h; g.add(roof);
    const cap = new THREE.Mesh(G.roof, M.roofSnow); cap.scale.set(w * 1.22, h * .42, d * 1.16); cap.position.y = h + h * 1.25 * .55 - h * .42 * .55 + .02; g.add(cap);
    const ch = new THREE.Mesh(G.box, M.stone); ch.scale.set(.6, 1.6, .6); ch.position.set(w * .25, h + h * .6, -d * .2); g.add(ch);
    // windows on the side facing the road (+x local)
    const rows = h > 5 ? 2 : 1;
    for (let row = 0; row < rows; row++) for (let k = 0; k < 2; k++) {
      const wy = 1.6 + row * 2.4, wz = (k ? 1 : -1) * d * .25;
      const win = new THREE.Mesh(G.plane, M.window); win.scale.set(.9, 1.1, 1); win.position.set(w / 2 + .02, wy, wz); win.rotation.y = Math.PI / 2; g.add(win);
      if (r() < .5) addGlow(g, w / 2 + .3, wy, wz, 2.2);
    }
    const door = new THREE.Mesh(G.plane, M.wood); door.scale.set(1, 1.9, 1); door.position.set(w / 2 + .02, .95, 0); door.rotation.y = Math.PI / 2; g.add(door);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(.28, .09, 6, 14), M.green); wreath.position.set(w / 2 + .05, 1.6, 0); wreath.rotation.y = Math.PI / 2; g.add(wreath);
    // fairy lights along the eave facing the road
    const pts = []; for (let i = 0; i <= 14; i++) pts.push(new THREE.Vector3(w / 2 + .15, h - .05 - Math.sin(i / 14 * Math.PI * 4) * .08, -d / 2 + d * i / 14));
    stringLights(g, pts, seed);
    return g;
  }
  function pine(seed, sc, lit) {
    const r = rnd(seed), g = new THREE.Group();
    const tr = new THREE.Mesh(G.cyl, M.trunk); tr.scale.set(.18 * sc, .8 * sc, .18 * sc); tr.position.y = .4 * sc; g.add(tr);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(G.cone, i % 2 ? M.pine : M.pineDark); const s = (1.5 - i * .38) * sc;
      c.scale.set(s, 1.6 * sc, s); c.position.y = (1.2 + i * .9) * sc; g.add(c);
      const sn = new THREE.Mesh(G.cone, M.roofSnow); sn.scale.set(s * .55, .7 * sc, s * .55); sn.position.y = (1.55 + i * .9) * sc; g.add(sn);
    }
    if (lit) {
      const pts = []; for (let i = 0; i < 26; i++) { const t = i / 26, a = t * Math.PI * 9, rad = (1.35 - t * 1.1) * sc; pts.push(new THREE.Vector3(Math.cos(a) * rad, (.9 + t * 2.9) * sc, Math.sin(a) * rad)); }
      stringLights(g, pts, seed + 1);
      const star = new THREE.Mesh(G.sph, M.gold); star.scale.setScalar(.18 * sc); star.position.y = 4.2 * sc; g.add(star); addGlow(g, 0, 4.2 * sc, 0, 1.4 * sc);
    }
    return g;
  }
  function lamp() {
    const g = new THREE.Group();
    const post = new THREE.Mesh(G.cyl, M.dark); post.scale.set(.07, 3.6, .07); post.position.y = 1.8; g.add(post);
    const head = new THREE.Mesh(G.box, M.dark); head.scale.set(.45, .55, .45); head.position.y = 3.75; g.add(head);
    const bulb = new THREE.Mesh(G.box, M.bulb); bulb.scale.set(.32, .38, .32); bulb.position.y = 3.75; g.add(bulb);
    const top = new THREE.Mesh(G.cone, M.dark); top.scale.set(.36, .3, .36); top.position.y = 4.15; g.add(top);
    const wr = new THREE.Mesh(new THREE.TorusGeometry(.22, .07, 6, 12), M.green); wr.position.y = 2.4; wr.rotation.y = Math.PI / 2; g.add(wr);
    addGlow(g, 0, 3.75, 0, 3.4);
    g.userData.bulbY = 3.75;
    return g;
  }
  function stall(seed) {
    const r = rnd(seed), g = new THREE.Group();
    const base = new THREE.Mesh(G.box, M.wood); base.scale.set(2.2, 1.1, 3); base.position.y = .55; g.add(base);
    const back = new THREE.Mesh(G.box, M.redWood); back.scale.set(.2, 2.4, 3); back.position.set(-1, 1.2, 0); g.add(back);
    const roof = new THREE.Mesh(G.roof, M.roof[Math.floor(r() * 3)]); roof.scale.set(2.8, 1.4, 3.4); roof.position.y = 2.4; g.add(roof);
    const cap = new THREE.Mesh(G.roof, M.roofSnow); cap.scale.set(2.9, .5, 3.5); cap.position.y = 2.65; g.add(cap);
    const goods = new THREE.Mesh(G.box, M.window); goods.scale.set(.6, .4, 2.4); goods.position.set(.4, 1.3, 0); g.add(goods);
    addGlow(g, .8, 1.8, 0, 3);
    const pts = []; for (let i = 0; i <= 12; i++) pts.push(new THREE.Vector3(1.35, 2.35 - Math.sin(i / 12 * Math.PI * 3) * .12, -1.6 + 3.2 * i / 12));
    stringLights(g, pts, seed + 3);
    return g;
  }
  function candyPost(h) { const m = new THREE.Mesh(G.cyl, M.stripe); m.scale.set(.09, h, .09); m.position.y = h / 2; return m; }
  function fence(len, seed) {
    const g = new THREE.Group();
    for (let i = 0; i <= len; i += 1.2) { const p = new THREE.Mesh(G.box, i % 2.4 < 1.2 ? M.red : M.white); p.scale.set(.12, .9, .12); p.position.set(0, .45, -len / 2 + i); g.add(p); }
    const rail = new THREE.Mesh(G.box, M.white); rail.scale.set(.08, .08, len); rail.position.y = .7; g.add(rail);
    return g;
  }
  function stoneWall(len) { const m = new THREE.Mesh(G.box, M.stone); m.scale.set(.6, 1, len); m.position.y = .5; const g = new THREE.Group(); g.add(m);
    const cap = new THREE.Mesh(G.box, M.roofSnow); cap.scale.set(.75, .18, len); cap.position.y = 1.05; g.add(cap); return g; }
  function church() {
    const g = new THREE.Group();
    const nave = new THREE.Mesh(G.box, M.church); nave.scale.set(9, 8, 14); nave.position.y = 4; g.add(nave);
    const roof = new THREE.Mesh(G.roof, M.roof[0]); roof.scale.set(10, 6, 15); roof.position.y = 8; g.add(roof);
    const tower = new THREE.Mesh(G.box, M.church); tower.scale.set(4, 16, 4); tower.position.set(0, 8, 8); g.add(tower);
    const spire = new THREE.Mesh(G.cone, M.roof[1]); spire.scale.set(3, 9, 3); spire.position.set(0, 20.5, 8); g.add(spire);
    for (let k = -1; k <= 1; k += 2) { const w = new THREE.Mesh(G.plane, M.stained); w.scale.set(1.4, 3, 1); w.position.set(4.52 * k, 4.5, 0); w.rotation.y = k * Math.PI / 2; g.add(w); addGlow(g, 5 * k, 4.5, 0, 4, '#9fdcff'); }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), M.stained); rose.position.set(0, 11, 10.05); g.add(rose); addGlow(g, 0, 11, 10.5, 5, '#9fdcff');
    return g;
  }
  function castle() {
    const g = new THREE.Group();
    const keep = new THREE.Mesh(G.box, M.castle); keep.scale.set(22, 18, 14); keep.position.y = 9; g.add(keep);
    for (const [x, z, h] of [[-12, 6, 26], [12, 6, 26], [-12, -6, 22], [12, -6, 22], [0, 0, 34]]) {
      const t = new THREE.Mesh(G.cyl, M.castle); t.scale.set(3, h, 3); t.position.set(x, h / 2, z); g.add(t);
      const c = new THREE.Mesh(G.cone, M.roof[0]); c.scale.set(3.8, 8, 3.8); c.position.set(x, h + 4, z); g.add(c);
      const sn = new THREE.Mesh(G.cone, M.roofSnow); sn.scale.set(2.2, 3.5, 2.2); sn.position.set(x, h + 6, z); g.add(sn);
    }
    for (let i = 0; i < 18; i++) { const w = new THREE.Mesh(G.plane, M.window); w.scale.set(1, 1.6, 1); w.position.set(-9 + (i % 6) * 3.6, 5 + Math.floor(i / 6) * 4.5, 7.02); g.add(w); }
    addGlow(g, 0, 12, 9, 26);
    return g;
  }
  function gateArch() {
    const g = new THREE.Group();
    for (const k of [-1, 1]) {
      const tw = new THREE.Mesh(G.box, M.plaster[0]); tw.scale.set(3, 9, 3.4); tw.position.set(k * 6.2, 4.5, 0); g.add(tw);
      const rf = new THREE.Mesh(G.roof, M.roof[0]); rf.scale.set(3.6, 3, 4); rf.rotation.y = Math.PI / 2; rf.position.set(k * 6.2, 9, 0); g.add(rf);
      const tree = pine(40 + k, 1.4, true); tree.position.set(k * 9, 0, 2); g.add(tree);
    }
    const beam = new THREE.Mesh(G.box, M.stone); beam.scale.set(15.4, 2.4, 3); beam.position.set(0, 7.6, 0); g.add(beam);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(1.3, .35, 8, 24), M.green); wreath.position.set(0, 7.6, 1.6); g.add(wreath);
    const bow = new THREE.Mesh(G.sph, M.red); bow.scale.set(.5, .35, .3); bow.position.set(0, 6.4, 1.8); g.add(bow);
    const pts = []; for (let i = 0; i <= 30; i++) pts.push(new THREE.Vector3(-7.7 + 15.4 * i / 30, 6.3 - Math.sin(i / 30 * Math.PI * 5) * .15, 1.6)); stringLights(g, pts, 77);
    return g;
  }
  function bridgeFrame(withRoof) { // one bay of the covered bridge (tunnel)
    const g = new THREE.Group(), hw = ROAD_HW + .8;
    for (const k of [-1, 1]) {
      const post = new THREE.Mesh(G.box, M.redWood); post.scale.set(.4, 5, .4); post.position.set(k * hw, 2.5, 0); g.add(post);
      const wall = new THREE.Mesh(G.box, M.redWood); wall.scale.set(.25, 1.3, 4); wall.position.set(k * hw, .65, 2); g.add(wall);
      const brace = new THREE.Mesh(G.box, M.wood); brace.scale.set(.2, .2, 2.4); brace.position.set(k * (hw - .2), 4.4, 1); brace.rotation.x = .6; g.add(brace);
    }
    const tie = new THREE.Mesh(G.box, M.wood); tie.scale.set(hw * 2 + .4, .35, .35); tie.position.y = 5; g.add(tie);
    if (withRoof) {
      for (const k of [-1, 1]) { const rf = new THREE.Mesh(G.box, M.redWood); rf.scale.set(hw * 1.15, .2, 4.2); rf.position.set(k * hw * .55, 5.9, 2); rf.rotation.z = -k * .45; g.add(rf);
        const sn = new THREE.Mesh(G.box, M.roofSnow); sn.scale.set(hw * 1.1, .15, 4.2); sn.position.set(k * hw * .55, 6.12, 2); sn.rotation.z = -k * .45; g.add(sn); }
      const lan = new THREE.Mesh(G.box, M.bulb); lan.scale.set(.3, .4, .3); lan.position.set(0, 4.6, 0); g.add(lan); addGlow(g, 0, 4.6, 0, 1.6);
      const pts = []; for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(-hw + 2 * hw * i / 10, 4.75 - Math.sin(i / 10 * Math.PI) * .3, .2)); stringLights(g, pts, 91);
    }
    return g;
  }

  // ---------- chunks: road + scenery per 20 m ----------
  const chunks = new Map();
  function ribbon(s0, s1, lat0, lat1, y, mat, vScale) {
    const n = Math.ceil(s1 - s0) + 1, pos = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) {
      const s = s0 + i * (s1 - s0) / (n - 1), p = at(s), rx = Math.cos(p.h), rz = Math.sin(p.h);
      pos.push(p.x + rx * lat0, y, p.z + rz * lat0, p.x + rx * lat1, y, p.z + rz * lat1);
      const uw = Math.abs(lat1 - lat0) / (vScale === 6 ? 2.6 : vScale); uv.push(0, s / (vScale === 6 ? 2.6 : vScale), uw, s / (vScale === 6 ? 2.6 : vScale));
      if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  function bank(s0, s1, side) { // raised snowbank along the road edge
    const n = Math.ceil(s1 - s0) + 1, pos = [], idx = [], prof = [[ROAD_HW, 0], [ROAD_HW + .5, .45], [ROAD_HW + 1.3, .3], [ROAD_HW + 2.2, .02]];
    for (let i = 0; i < n; i++) {
      const s = s0 + i * (s1 - s0) / (n - 1), p = at(s), rx = Math.cos(p.h), rz = Math.sin(p.h);
      prof.forEach(([l, y]) => pos.push(p.x + rx * l * side, y + .02, p.z + rz * l * side));
      if (i < n - 1) for (let k = 0; k < prof.length - 1; k++) { const a = i * prof.length + k, b = a + prof.length;
        if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, M.bank);
  }
  function buildChunk(c) {
    const s0 = c * CHUNK, s1 = s0 + CHUNK, grp = new THREE.Group(), lamps = [];
    const th = themeAt(s0 + 1), t0 = s0 - Math.floor(s0 / THEME_LEN) * THEME_LEN, r = rnd(c * 977 + 13);
    grp.add(ribbon(s0, s1 + .05, -ROAD_HW, ROAD_HW, .01, M.road, 6));
    if (th !== 'bridge' && th !== 'lake') { grp.add(bank(s0, s1 + .05, 1)); grp.add(bank(s0, s1 + .05, -1)); }
    const sideObj = (obj, s, lat, face) => { grp.add(place(obj, s, lat, 0, face)); return obj; };
    const addLamp = (s, side) => { const l = sideObj(lamp(), s, side * (ROAD_HW + .9)); lamps.push(l); };
    if (th === 'village' || th === 'street' || th === 'toys') {
      for (let s = s0 + 2 + r() * 2; s < s1; s += 9 + r() * 2) for (const side of [-1, 1]) {
        if (r() < .12) { sideObj(pine(c * 31 + s | 0, 1.1 + r() * .4, true), s, side * (ROAD_HW + 4)); continue; }
        const w = 6 + r() * 2, d = 7 + r() * 2, h = 4.2 + r() * 3; const hs = house(c * 101 + (s | 0) + side, w, d, h);
        sideObj(hs, s, side * (ROAD_HW + 2.6 + w / 2), true);
      }
      for (let s = s0 + 5; s < s1; s += 10) addLamp(s, (Math.floor(s / 10) % 2) ? 1 : -1);
      if (th === 'toys') for (let s = s0 + 1; s < s1; s += 5) for (const side of [-1, 1]) sideObj(candyPost(1.6), s, side * (ROAD_HW + .7));
    } else if (th === 'market' || th === 'church') {
      for (let s = s0 + 3; s < s1; s += 6) for (const side of [-1, 1]) sideObj(th === 'market' ? stall(c * 7 + (s | 0) + side) : house(c * 17 + (s | 0) + side, 6, 7, 5 + r() * 2), s, side * (ROAD_HW + (th === 'market' ? 2.4 : 5.5)), true);
      for (let s = s0 + 5; s < s1; s += 10) { addLamp(s, 1); addLamp(s, -1); }
      if (th === 'market' && t0 === 100) { grp.add(place(pine(5, 3.2, true), s0 + 10, ROAD_HW + 10)); }
      if (th === 'church' && t0 === 120) { const ch = church(); place(ch, s0 + 18, ROAD_HW + 14, 0, true); grp.add(ch); }
    } else if (th === 'bridge') {
      for (let s = s0; s < s1; s += 4) sideObj(bridgeFrame(true), s, 0);
      const ice = ribbon(s0, s1 + .05, -60, -ROAD_HW - 1, -.02, M.ice, 20); grp.add(ice);
      grp.add(ribbon(s0, s1 + .05, ROAD_HW + 1, 60, -.02, M.ice, 20));
      for (let s = s0 + 2; s < s1; s += 4) lamps.push(place(new THREE.Object3D(), s, 0, 0));
    } else if (th === 'lake') {
      grp.add(ribbon(s0, s1 + .05, -80, -ROAD_HW - .6, -.03, M.ice, 20)); grp.add(ribbon(s0, s1 + .05, ROAD_HW + .6, 80, -.03, M.ice, 20));
      for (const side of [-1, 1]) sideObj(stoneWall(CHUNK), s0 + CHUNK / 2, side * (ROAD_HW + .3));
      for (let s = s0 + 5; s < s1; s += 10) for (const side of [-1, 1]) { const l = lamp(); l.position.y = 1.1; place(l, s, side * (ROAD_HW + .3), 1.1); grp.add(l); lamps.push(l); }
      if (t0 % 40 === 0) for (const side of [-1, 1]) { const hs = house(c * 3 + side, 7, 8, 5); place(hs, s0 + 10, side * (ROAD_HW + 34 + r() * 10), 0, true); grp.add(hs); }
    } else if (th === 'forest') {
      for (let s = s0 + r() * 3; s < s1; s += 2.4 + r() * 2) for (const side of [-1, 1]) sideObj(pine(c * 13 + (s * 7 | 0) + side, 1.4 + r() * 1.3, r() < .25), s, side * (ROAD_HW + 3 + r() * 9));
      for (const side of [-1, 1]) sideObj(fence(CHUNK, c), s0 + CHUNK / 2, side * (ROAD_HW + 1.2));
      for (let s = s0 + 5; s < s1; s += 20) addLamp(s, (c % 2) ? 1 : -1);
      if (t0 % 60 === 20) { const cab = house(c * 5, 6, 6, 3.6); place(cab, s0 + 8, (c % 2 ? 1 : -1) * (ROAD_HW + 12), 0, true); grp.add(cab); }
    } else if (th === 'castle') {
      for (let s = s0 + 2; s < s1; s += 6) for (const side of [-1, 1]) { sideObj(pine(c * 19 + (s | 0) + side, 1.5, true), s, side * (ROAD_HW + 2.8)); }
      for (let s = s0 + 5; s < s1; s += 6) for (const side of [-1, 1]) sideObj(candyPost(2.4), s, side * (ROAD_HW + 1.1));
      for (let s = s0 + 5; s < s1; s += 12) { addLamp(s, 1); addLamp(s, -1); }
    } else if (th === 'gate') {
      for (let s = s0 + 4; s < s1; s += 8) for (const side of [-1, 1]) sideObj(pine(c * 23 + (s | 0) + side, 1.3 + r() * .5, r() < .4), s, side * (ROAD_HW + 4 + r() * 6));
      for (const side of [-1, 1]) sideObj(fence(CHUNK, c), s0 + CHUNK / 2, side * (ROAD_HW + 1.2));
      if (t0 === 100) { const gt = gateArch(); grp.add(place(gt, s0 + 10, 0, 0)); }
    }
    // landmark: the castle rises ahead at the end of the castle avenue
    if (th === 'castle' && t0 === 100) { const cs = castle(); place(cs, s0 + 70, ROAD_HW + 48); cs.rotation.y += -Math.PI / 2; grp.add(cs); }
    grp.updateMatrixWorld(true);
    const lampPos = lamps.map(l => { const p = new THREE.Vector3(); l.getWorldPosition(p); p.y += (l.userData.bulbY || 4.4); return p; });
    const merged = mergeChunk(grp);
    scene.add(merged);
    chunks.set(c, {grp: merged, lamps: lampPos});
  }
  function mergeChunk(grp) {
    const byMat = new Map(), keep = [], out = new THREE.Group();
    grp.traverse(o => {
      if (o.isMesh && !o.material.transparent) {
        const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
        g.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!byMat.has(o.material)) byMat.set(o.material, []);
        byMat.get(o.material).push(g);
      } else if (o.isSprite || o.isPoints || (o.isMesh && o.material.transparent)) keep.push(o);
    });
    for (const [mat, list] of byMat) {
      const m = mergeGeometries(list, false);
      list.forEach(g => g.dispose());
      if (m) out.add(new THREE.Mesh(m, mat));
    }
    for (const o of keep) { o.matrixWorld.decompose(o.position, o.quaternion, o.scale); out.add(o); }
    return out;
  }
  function disposeGroup(grp) { grp.traverse(o => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); if (o.isSprite || o.isPoints) o.material.dispose(); }); }
  function dropChunk(c) {
    const ch = chunks.get(c); if (!ch) return;
    scene.remove(ch.grp);
    ch.grp.traverse(o => { if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); if (o.isSprite) o.material.dispose(); if (o.isPoints) o.material.dispose(); });
    chunks.delete(c);
  }
  function resetWorld() { [...chunks.keys()].forEach(dropChunk); }

  // ---------- obstacles and pickups as 3D models ----------
  const live = new Set();
  function makeObstacle(type, lane) {
    const g = new THREE.Group();
    if (type === 'snowman') {
      g.scale.setScalar(.85); g.userData.base = .85;
      [[.55, .55], [.42, 1.35], [.3, 1.95]].forEach(([r, y]) => { const b = new THREE.Mesh(G.sph, M.white); b.scale.setScalar(r); b.position.y = y; g.add(b); });
      const hat = new THREE.Mesh(G.cyl, M.black); hat.scale.set(.22, .34, .22); hat.position.y = 2.38; g.add(hat);
      const brim = new THREE.Mesh(G.cyl, M.black); brim.scale.set(.34, .04, .34); brim.position.y = 2.22; g.add(brim);
      const band = new THREE.Mesh(G.cyl, M.red); band.scale.set(.225, .06, .225); band.position.y = 2.28; g.add(band);
      const nose = new THREE.Mesh(G.cone, M.orange); nose.scale.set(.05, .3, .05); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.95, .38); g.add(nose);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(.33, .07, 8, 18), M.red); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.67; g.add(scarf);
      for (const k of [-1, 1]) { const arm = new THREE.Mesh(G.cyl, M.trunk); arm.scale.set(.025, .55, .025); arm.position.set(k * .6, 1.5, 0); arm.rotation.z = -k * .9; g.add(arm); }
      for (const k of [-1, 1]) { const e = new THREE.Mesh(G.sph, M.black); e.scale.setScalar(.035); e.position.set(k * .1, 2.03, .27); g.add(e); }
    } else if (type === 'mound') {
      const d = new THREE.Mesh(G.sph, M.bank); d.scale.set(1.05, .5, .8); g.add(d);
      const bar = new THREE.Mesh(G.box, M.stripe); bar.scale.set(1.9, .18, .12); bar.position.set(0, .55, .35); g.add(bar);
      for (const k of [-1, 1]) { const p = new THREE.Mesh(G.cyl, M.wood); p.scale.set(.06, .6, .06); p.position.set(k * .9, .3, .35); g.add(p); }
    } else if (type === 'garland') {
      for (const k of [-1, 1]) { const p = candyPost(2.2); p.position.x = k * 1.05; g.add(p); }
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.05, 1.95, 0), new THREE.Vector3(0, 1.55, 0), new THREE.Vector3(1.05, 1.95, 0));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, .16, 8), M.green); g.add(tube);
      const pts = []; for (let i = 0; i <= 10; i++) { const p = curve.getPoint(i / 10); p.y -= .12; pts.push(p); } stringLights(g, pts, 5);
      const bow = new THREE.Mesh(G.sph, M.red); bow.scale.set(.25, .16, .12); bow.position.set(0, 1.62, .12); g.add(bow);
    } else if (type === 'gift') {
      const box = new THREE.Mesh(G.box, lane % 2 ? M.red : M.green); box.scale.setScalar(.55); g.add(box);
      const r1 = new THREE.Mesh(G.box, M.gold); r1.scale.set(.12, .57, .57); g.add(r1);
      const r2 = new THREE.Mesh(G.box, M.gold); r2.scale.set(.57, .57, .12); g.add(r2);
      const bow = new THREE.Mesh(G.sph, M.gold); bow.scale.set(.18, .1, .1); bow.position.y = .32; g.add(bow);
      g.userData.float = .75; g.userData.spin = 1.4; addGlow(g, 0, 0, 0, 1.6);
    } else if (type === 'star') {
      const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? .16 : .38; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: .1, bevelEnabled: false}), M.gold); m.geometry.center(); g.add(m);
      g.userData.float = 1.1; g.userData.spin = 2.6; addGlow(g, 0, 0, 0, 2.2);
    } else if (type === 'magnet') {
      const t = new THREE.Mesh(new THREE.TorusGeometry(.28, .1, 8, 20, Math.PI), M.red); t.rotation.z = Math.PI; g.add(t);
      for (const k of [-1, 1]) { const tip = new THREE.Mesh(G.box, M.white); tip.scale.set(.2, .18, .2); tip.position.set(k * .28, .08, 0); g.add(tip); }
      g.userData.float = 1; g.userData.spin = 2; addGlow(g, 0, 0, 0, 1.8, '#9fe8ff');
    } else if (type === 'shield') {
      const gl = new THREE.Mesh(G.sph, new THREE.MeshStandardMaterial({color: '#bfe6ff', transparent: true, opacity: .45, roughness: .05, metalness: .2})); gl.scale.setScalar(.36); g.add(gl);
      const tr = pine(9, .14, false); tr.position.y = -.2; g.add(tr);
      const base = new THREE.Mesh(G.cyl, M.gold); base.scale.set(.3, .12, .3); base.position.y = -.38; g.add(base);
      g.userData.float = 1; g.userData.spin = 1; addGlow(g, 0, 0, 0, 1.8, '#bfe6ff');
    }
    return g;
  }

  // ---------- state ----------
  let menuDist = 0, lastD = 0, tAccum = 0, lampTick = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v = new THREE.Vector3();
  const snapCam = {ok: false};
  let shownTheme = -1;

  function project(x, y, z) { v.set(x, y, z).project(camera); return {x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z}; }

  window.World3D = {
    ready: true,
    LANE,
    themeName(d) { return NAMES[themeAt(d)]; },
    themeIndex,
    // where to draw the runner: feet point and a size unit matching game.js conventions
    runner(d, laneVis) {
      const p = at(d), rx = Math.cos(p.h), rz = Math.sin(p.h), lat = (laneVis - 1) * LANE;
      const foot = project(p.x + rx * lat, 0, p.z + rz * lat), head = project(p.x + rx * lat, 1.6, p.z + rz * lat);
      return {x: foot.x, y: foot.y, u: Math.max(1, (foot.y - head.y) / 1.36)};
    },
    frame(info) {
      const dt = info.dt, tm = info.tm;
      tAccum += dt;
      let d;
      if (info.hasGame) d = info.dist; else { menuDist += dt * 7; d = menuDist; }
      if (d < lastD - 50) { resetWorld(); }
      lastD = d;
      // build ahead, drop behind (at most 2 chunks per frame)
      const c0 = Math.floor((d - BEHIND) / CHUNK), c1 = Math.floor((d + AHEAD) / CHUNK);
      let built = 0;
      const budget = chunks.size < 4 ? 12 : 2; // fill the view at once after a reset
      for (let c = Math.max(0, c0); c <= c1 && built < budget; c++) if (!chunks.has(c)) { buildChunk(c); built++; }
      for (const c of chunks.keys()) if (c < c0 - 1 || c > c1 + 1) dropChunk(c);
      // camera follows the road from behind; it eases into turns
      const back = at(d - 4.2), look = at(d + 9);
      camPos.set(back.x, 2.05, back.z);
      camLook.set(look.x, .95, look.z);
      if (!snapCam.ok) { camera.position.copy(camPos); snapCam.ok = true; }
      if (camera.position.distanceTo(camPos) > 6) camera.position.copy(camPos); else camera.position.lerp(camPos, Math.min(1, dt * 10) || 1);
      if (info.shake) { camera.position.x += (Math.random() - .5) * .12; camera.position.y += (Math.random() - .5) * .08; }
      camera.lookAt(camLook);
      const bank = (at(d + 8).h - at(d).h) * 1.6; camera.rotateZ(-bank * .35); // slight lean into turns
      sky.position.copy(camera.position); stars.position.copy(camera.position); aurora.position.set(camera.position.x, 150, camera.position.z);
      mountains.position.set(camera.position.x, 0, camera.position.z);
      ground.position.set(camera.position.x, -.05, camera.position.z);
      snowTex.offset.set(camera.position.x / 46.6, -camera.position.z / 46.6);
      aurora.material.uniforms.t.value = tm;
      // move the pool of point lights to the nearest lamps ahead
      if ((lampTick += dt) > .15) {
        lampTick = 0;
        const spots = [];
        for (const ch of chunks.values()) for (const l of ch.lamps) spots.push([l.distanceToSquared(camera.position), l.x, l.y, l.z]);
        spots.sort((a, b) => a[0] - b[0]);
        lampLights.forEach((L, i) => { const s = spots[i]; if (s) { L.position.set(s[1], s[2], s[3]); L.visible = true; } else L.visible = false; });
      }
      // obstacles and pickups: world distance = runner distance + (PZ - z) * 40 metres
      const seen = new Set();
      if (info.obs) for (const o of info.obs) {
        if (!o.__m) { o.__m = makeObstacle(o.type, o.lane); scene.add(o.__m); live.add(o); }
        seen.add(o);
        const m = o.__m, s = d + (info.PZ - o.z) * 40, p = at(s), lat = (o.laneF - 1) * LANE;
        m.visible = !o.done && s > d - .8; // once passed, hide it so it never blocks the chase camera
        m.position.set(p.x + Math.cos(p.h) * lat, (m.userData.float || 0) + (m.userData.float ? Math.sin(tm * 3 + o.lane) * .08 : 0), p.z + Math.sin(p.h) * lat);
        m.rotation.y = -p.h + (m.userData.spin ? tm * m.userData.spin : 0);
        const appear = Math.min(1, Math.max(0, (o.z + .85) / .25)); m.scale.setScalar(appear * (m.userData.base || 1));
      }
      for (const o of [...live]) if (!seen.has(o)) { scene.remove(o.__m); disposeGroup(o.__m); live.delete(o); }
      renderer.render(scene, camera); this.stats = {calls: renderer.info.render.calls, tris: renderer.info.render.triangles, chunks: chunks.size};
      const ti = themeIndex(d);
      const changed = ti !== shownTheme; shownTheme = ti;
      return {themeChanged: changed && info.hasGame, themeName: NAMES[THEMES[ti]]};
    },
    clearObstacles() { for (const o of [...live]) { scene.remove(o.__m); live.delete(o); } },
  };
  window.dispatchEvent(new Event('world3d-ready'));
}
