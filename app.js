import * as T from 'three';
import { OrbitControls } from './OrbitControls.js';
const $ = s => document.querySelector(s), stage = $('#view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const list = await (await fetch('./homes.json', { cache: 'no-cache' })).json();

// ---------- drawing ----------
const ren = new T.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.prepend(ren.domElement);
const cv = ren.domElement; cv.tabIndex = 0; cv.setAttribute('aria-label', '3D model of the home');
const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, .1, 600), orb = new OrbitControls(cam, cv);
Object.assign(orb, { enableDamping: !calm, dampingFactor: .09, minDistance: 2, maxDistance: 170, maxPolarAngle: 1.53, zoomToCursor: true, zoomSpeed: 1.2 });
const blank = new T.DataTexture(new Uint8Array([200, 196, 190, 255]), 1, 1); blank.needsUpdate = true;
// The photo of the current spot can be laid over everything its camera saw
const U = { uPM: { value: new T.Matrix4() }, uPos: { value: new T.Vector3() }, uPhoto: { value: blank }, uMix: { value: 0 } };
const vert = `varying vec2 vT; varying vec3 vW; void main(){ vT=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const frag = `varying vec2 vT; varying vec3 vW; uniform sampler2D map,uPhoto; uniform mat4 uPM; uniform float uMix,cut,solid,shade; uniform vec3 cap;
void main(){ if(vW.y>cut) discard; vec3 c=texture2D(map,vT).rgb;
 if(solid>.5&&!gl_FrontFacing) c=cap; else if(shade>0.){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); c*=mix(1.,.72+.28*abs(n.y)+.14*abs(n.x),shade); }
 if(uMix>0.){ vec4 q=uPM*vec4(vW,1.); if(q.w>.1){ vec2 p=q.xy/q.w*.5+.5; if(p.x>0.&&p.y>0.&&p.x<1.&&p.y<1.) c=mix(c,texture2D(uPhoto,vec2(p.x,1.-p.y)).rgb,uMix); } }
 gl_FragColor=vec4(c,1.); }`;
// Furniture surfaces: each comes from one photo. Where a better-placed photo of the same room saw the spot, that photo's version is used instead.
const BOX = new T.Vector4(), NEAR = 7, fvert = `attribute float edge; varying vec2 vT; varying vec3 vW; varying float vE; void main(){ vT=uv; vE=edge; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const ffrag = `varying vec2 vT; varying vec3 vW; varying float vE; uniform sampler2D map; uniform float cut; uniform vec4 box; uniform mat4 over[${NEAR}]; uniform float row[${NEAR}]; uniform int count; uniform highp sampler2D seen;
void main(){ if(vE<.5||vW.y>cut||vW.x<box.x||vW.z<box.y||vW.x>box.z||vW.z>box.w) discard; for(int i=0;i<${NEAR};i++){ if(i>=count) break; vec4 q=over[i]*vec4(vW,1.); if(q.w>.6){ vec2 p=q.xy/q.w; if(abs(p.x)<.97&&abs(p.y)<.97){ vec2 t=vec2(p.x*.5+.5,(row[i]+.5-p.y*.5)/float(textureSize(seen,0).y/64)); float d=.3*exp(texture2D(seen,t).r*5.99146); if(q.w<d*1.06+.35) discard; } } }
 gl_FragColor=vec4(texture2D(map,vT).rgb,1.); }`;
const fmat = () => new T.ShaderMaterial({ vertexShader: fvert, fragmentShader: ffrag, side: T.DoubleSide, uniforms: { map: { value: blank }, cut: { value: 1e4 }, box: { value: BOX }, over: { value: Array.from({ length: NEAR }, () => new T.Matrix4()) }, row: { value: new Float32Array(NEAR) }, seen: { value: blank }, count: { value: 0 } } });
const unzip = async s => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
async function reliefGeo(r, s) {
  const b = await unzip(r.z), { W, H } = r, n = W * H, z = new Float32Array(n), id = new Int32Array(n).fill(-1), P = [], Q = [], E = [], I = []; for (let y = 0; y < H; y++) { let v = 0; for (let x = 0; x < W; x++) { const i = y * W + x; v = (v + b[i] + b[n + i] * 256) & 65535; if (v) z[i] = .3 * Math.exp((v - 1) / 65000 * Math.log(400)); } }
  const [cx, cy, cz, yw, f, py, pt, rl] = s.q, e = new T.Euler(pt, yw, rl, 'YXZ'), R = new T.Vector3(1, 0, 0).applyEuler(e), V = new T.Vector3(0, 1, 0).applyEuler(e), F = new T.Vector3(0, 0, -1).applyEuler(e);
  for (let i = 0; i < n; i++) if (z[i]) { const u = (i % W + .5) * r.s, v = ((i / W | 0) + .5) * r.s, a = (u - s.w / 2) / f, c = -(v - py) / f; id[i] = E.length; P.push(cx + (F.x + a * R.x + c * V.x) * z[i], cy + (F.y + a * R.y + c * V.y) * z[i], cz + (F.z + a * R.z + c * V.z) * z[i]); Q.push(u / s.w, v / s.h); E.push(b[2 * n + i] / 15); }
  r.see = b.slice(3 * n, 3 * n + 6144); const lim = 1.055, ok = (a, b, c) => z[a] && z[b] && z[c] && Math.max(z[a], z[b], z[c]) < lim * Math.min(z[a], z[b], z[c]); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const a = y * W + x, b_ = a + 1, c = a + W, d = c + 1; if (Math.abs(z[a] - z[d]) < Math.abs(z[b_] - z[c])) { if (ok(a, c, d)) I.push(id[a], id[c], id[d]); if (ok(a, d, b_)) I.push(id[a], id[d], id[b_]); } else { if (ok(a, c, b_)) I.push(id[a], id[c], id[b_]); if (ok(b_, c, d)) I.push(id[b_], id[c], id[d]); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Q, 2)); g.setAttribute('edge', new T.Float32BufferAttribute(E, 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
function camera(s) { const [x, y, z, yw, f, cy, pt, rl] = s.q, p = new T.PerspectiveCamera(); p.position.set(x, y, z); p.rotation.set(pt, yw, rl, 'YXZ'); p.updateMatrixWorld(); const n = .1, F = 600; return new T.Matrix4().set(2 * f / s.w, 0, 0, 0, 0, 2 * f / s.h, 2 * cy / s.h - 1, 0, 0, 0, -(F + n) / (F - n), -2 * F * n / (F - n), 0, 0, -1, 0).multiply(p.matrixWorldInverse); }
const mat = (map, solid = 0, shade = 0) => new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: solid ? T.DoubleSide : T.FrontSide, uniforms: { ...U, map: { value: map }, cut: { value: 1e4 }, solid: { value: solid }, shade: { value: shade }, cap: { value: new T.Color(.43, .4, .37) } } });
T.ColorManagement.enabled = false; ren.outputColorSpace = T.LinearSRGBColorSpace;
async function picture(url, mips) { const r = await fetch(url); if (!r.ok) throw Error(url); const b = await createImageBitmap(await r.blob()); const t = new T.Texture(b); t.flipY = false; if (mips) t.anisotropy = 8; else { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true; return t; }
const raw = (s, C) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new C(a.buffer); };

// ---------- fully modelled homes ----------
// Every surface is a solid shape with its own material and light worked out ahead of time. Mirrors and shiny surfaces reflect the rooms live.
const CLIP = { value: new T.Vector4(0, 0, 0, -1) }, ENV = { value: null }, dim = new T.WebGLCubeRenderTarget(1), cube = new T.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), eyes = new T.CubeCamera(.1, 200, cube); ENV.value = dim.texture;
const mvert = `attribute vec2 lit; attribute vec4 tone; varying vec2 vT,vL; varying vec3 vW; varying vec4 vC; uniform mat4 flat_; varying vec4 vM; void main(){ vT=uv; vL=lit; vC=tone; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vM=flat_*w; gl_Position=projectionMatrix*viewMatrix*w; }`;
const mfrag = `varying vec2 vT,vL; varying vec3 vW; varying vec4 vC,vM; uniform sampler2D map,lm; uniform samplerCube env; uniform vec3 tint; uniform vec4 clip; uniform float cut,hasMap,shine,metal,open_; uniform int kind;
void main(){ if(vW.y>cut||dot(vW,clip.xyz)<clip.w) discard; vec4 t=hasMap>.5?texture2D(map,vT):vec4(tint,1.);
 if(kind==1){ if(t.a<.45) discard; gl_FragColor=vec4(pow(pow(t.rgb,vec3(2.2))*vC.r*2.1,vec3(1./2.2)),1.); return; }
 if(kind==2){ gl_FragColor=vec4(t.rgb,1.); return; }
 if(kind==3&&hasMap>.5){ if(!gl_FrontFacing) discard; gl_FragColor=vec4(texture2DProj(map,vM).rgb*.95,1.); return; }
 if(!gl_FrontFacing&&cut<1e3&&kind==0){ gl_FragColor=vec4(.43,.4,.37,1.); return; }
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW))), v=normalize(vW-cameraPosition), q=reflect(v,n); float fr=pow(1.-min(1.,abs(dot(v,n))),4.); if(kind==3){ if(!gl_FrontFacing) discard; gl_FragColor=vec4(textureCube(env,q).rgb*.95,1.); return; }
 if(kind==4){ vec3 e=textureCube(env,q).rgb; gl_FragColor=vec4(e,.06+.5*fr); return; }
 vec3 E=vC.a>.5?vC.rgb:texture2D(lm,vL).rgb; E=E*E*6.+.09; float y=max(dot(E,vec3(.3,.55,.15)),.004); vec3 h=mix(vec3(1.),E/y,.3); y=1.4*pow(y/LUM,GAM); if(y>.7) y=.7*pow(y/.7,.45);
 vec3 c=pow(t.rgb,vec3(2.2))*h*y; if(shine>0.){ vec3 e=pow(textureCube(env,q,metal>.5?1.5:2.5).rgb,vec3(2.2)); c=metal>.5?c*.42+e*pow(t.rgb,vec3(2.2))*.55:c+e*(shine+shine*8.*fr); }
 c=mix(c,1.-.3*exp(-(c-.7)/.3),step(.7,c)); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }`.replace('LUM', '1.0').replace('GAM', '.5');
const face = new T.Matrix4(), glassT = new T.WebGLRenderTarget(1024, 768, { samples: 4 }), twin = new T.PerspectiveCamera(); let mirrors = [], envAt = null, envT = 0;
async function modelled(id) {
  const r = await fetch(url(id, 'model.bin')); if (!r.ok) throw Error('model'); const all = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(all).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))), at = 4 + n;
  const pic = async (o, wrap) => { const t = new T.Texture(await createImageBitmap(new Blob([new Uint8Array(all, at + o[0], o[1])]), { premultiplyAlpha: 'none', imageOrientation: 'flipY' })); t.flipY = false; if (wrap) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; } else { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } t.needsUpdate = true; return t; };
  h.light = await Promise.all(h.lm.map(o => pic(o))); await Promise.all(Object.values(h.mats).map(async m => { if (m.t) m.map = await pic(m.t, true); })); h.buf = (o, C) => new C(all, at + o[0], o[1] / C.BYTES_PER_ELEMENT); return h;
}
function raise(h) {
  const sp = h.hi.map((v, i) => (v - h.lo[i]) / 65535), kinds = { leaf: 1, emit: 2, mirror: 3, glass: 4 }; mirrors = []; envAt = null;
  for (const s of h.meshes) {
    const m = h.mats[s.m], p = h.buf(s.p, Uint16Array), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = h.lo[i % 3] + p[i] * sp[i % 3];
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(h.buf(s.q, Float32Array), 2)); g.setAttribute('lit', new T.BufferAttribute(h.buf(s.u, Uint16Array), 2, true)); g.setAttribute('tone', new T.BufferAttribute(h.buf(s.c, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(h.buf(s.i, s.b ? Uint32Array : Uint16Array), 1));
    const k = kinds[m.k] || 0, make = () => new T.ShaderMaterial({ vertexShader: mvert, fragmentShader: mfrag, side: k === 4 || k === 0 || k === 1 ? T.DoubleSide : T.FrontSide, transparent: k === 4, depthWrite: k !== 4, uniforms: { map: { value: k === 3 ? glassT.texture : m.map || blank }, lm: { value: h.light[s.a] }, env: ENV, clip: CLIP, tint: { value: new T.Color(...(m.c || [1, 1, 1])) }, cut: { value: 1e4 }, hasMap: { value: +!!m.map }, shine: { value: m.s }, metal: { value: m.e }, kind: { value: k }, flat_: { value: k === 3 ? face : new T.Matrix4() } } });
    const add = (o, x) => { const q = new T.Mesh(g, make()); q.matrixAutoUpdate = false; if (x != null) { q.matrix.set(-1, 0, 0, 2 * x, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); q.matrixWorldNeedsUpdate = true; } parts.push({ m: q, l: s.l, w: s.w < 0 ? undefined : s.w, ...o }); root.add(q); return q; };
    // each mirror is its own piece, so that it can show its own reflection
    if (k === 3) { const I = g.index.array, runs = new Map(); for (let i = 0; i < I.length; i += 3) (runs.get(I[i]) || runs.set(I[i], []).get(I[i])).push(I[i], I[i + 1], I[i + 2]);
      for (const run of runs.values()) { g = g.clone(); g.setIndex(run); const v = i => new T.Vector3().fromArray(P, run[i] * 3), n = v(1).sub(v(0)).cross(v(2).sub(v(0))).normalize(), c = run.reduce((a, i) => a.add(new T.Vector3().fromArray(P, i * 3)), new T.Vector3()).divideScalar(run.length); mirrors.push({ m: add({ g: s.g }), n, c, d: n.dot(c), a: v(1).sub(v(0)).cross(v(2).sub(v(0))).length() }); } continue; }
    add({ g: s.g });
    // The units on either side are this one mirrored, and only show from ground level
    const w = s.w >= 0 && walls[s.w]; if (k !== 3 && (s.g === 'r' || s.g === 'o' || w && w.hz && w.ext && s.g === 'w')) for (const x of D.next || []) add({ g: 'n', w: undefined }, x);
  }
}
function reflections() {
  if (!D?.model) return; const now = performance.now(), p = cam.position; if (S.inside && (!envAt || envAt.distanceTo(p) > 2.5 && now - envT > 350)) { const v = parts.filter(q => q.m.visible && q.m.material.uniforms.kind?.value >= 3); v.forEach(q => q.m.visible = false); ENV.value = dim.texture; eyes.position.copy(p); eyes.updateMatrixWorld(); eyes.update(ren, scene); ENV.value = cube.texture; v.forEach(q => q.m.visible = true); envAt = p.clone(); envT = now; }
  const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); let best = null, most = 0; // the mirror that fills most of the view gets the reflection
  if (S.inside) for (const m of mirrors) { const w = m.c.clone().sub(p), d = w.length(); const big = m.a * -w.dot(m.n) / d ** 3 * (w.dot(f) > d * .3 ? 1 : .3); if (d < 18 && Math.abs(w.y) < 5 && w.dot(f) > -1 && big > most) { most = big; best = m; } }
  // the panels of one sliding door lie almost in one plane and share a reflection
  const same = best ? mirrors.filter(m => m.n.dot(best.n) > .999 && Math.abs(m.d - best.d) < .2 && m.c.distanceTo(best.c) < 9) : []; for (const m of mirrors) m.m.material.uniforms.hasMap.value = +same.includes(m); if (!best) return;
  const n = best.n, flip = v => v.clone().addScaledVector(n, -2 * v.dot(n)); twin.position.copy(p).addScaledVector(n, 2 * (best.d - p.dot(n))); twin.up.copy(flip(u)); twin.lookAt(twin.position.clone().add(flip(f))); twin.updateMatrixWorld(); twin.projectionMatrix.copy(cam.projectionMatrix); twin.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  face.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(twin.projectionMatrix).multiply(twin.matrixWorldInverse); same.forEach(m => m.m.visible = false); CLIP.value.set(n.x, n.y, n.z, Math.max(...same.map(m => m.d)) + .03); ren.setRenderTarget(glassT); ren.render(scene, twin); ren.setRenderTarget(null); CLIP.value.set(0, 0, 0, -1); same.forEach(m => m.m.visible = true);
}

// ---------- one home ----------
let D = null, root = null, walls = [], rooms = [], shots = [], floorY = [], label = [], parts = [], opening = 0;
const S = { view: 'all', room: null, inside: false, full: false, shot: null, away: false }; let yaw = 0, pitch = 0, fly = null; const keys = new Set();
const cx = r => (r.x1 + r.x2) / 2, cz = r => (r.z1 + r.z2) / 2;
function build(d, atlas) {
  root = new T.Group(); scene.add(root); parts = []; const lo = d.lo, sp = d.hi.map((h, i) => (h - lo[i]) / 65535);
  const geo = (o, flip) => { const p = raw(o.p, Uint16Array), P = new Float32Array(p.length), t = raw(o.t, Uint16Array), Q = new Float32Array(t.length); for (let i = 0; i < p.length; i++) P[i] = lo[i % 3] + p[i] * sp[i % 3]; for (let i = 0; i < t.length; i++) Q[i] = t[i] / 65535; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(Q, 2)); if (o.i) g.setIndex(new T.BufferAttribute(raw(o.i, o.k === 2 ? Uint16Array : Uint32Array), 1)); return g; };
  for (const s of d.shell) { const m = new T.Mesh(geo(s), mat(atlas, s.g[0] === 'w' ? 1 : 0, /^[ro]/.test(s.g) ? 1 : 0)); m.matrixAutoUpdate = false; parts.push({ m, g: s.g[0], l: +s.g.slice(1) || 0, w: s.w }); root.add(m); }
  walls = d.walls; floorY = d.levels;
}
const url = (id, f) => `./h/${id}/${f}`;
async function open(id) {
  const info = list.find(h => h.id === id), mine = ++opening; if (!info) return close(); shut();
  document.body.classList.add('open'); if (phone()) { bare(true); wantFull = !isFull() && !!document.fullscreenEnabled; } $('#name').textContent = info.address; $('#facts').textContent = `${info.price}. ${info.facts}. ${info.drive}.`; $('#about').textContent = info.note; $('#maplink').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(info.map || [info.address, (info.place || '').split(',')[0]].filter(Boolean).join(', ')); $('#wait').hidden = false; $('#wait').textContent = 'Loading the rooms…'; document.title = info.address + ' in 3D'; $('#rooms').replaceChildren(); $('#strip').replaceChildren(); $('#tags').replaceChildren();
  scrollTo(0, 0); let d, atlas; try { d = await fetch(url(id, 'home.json')).then(r => r.json()); atlas = d.model ? await modelled(id) : await picture(url(id, 'walls.jpg'), true); } catch (e) { if (mine === opening) $('#wait').textContent = 'This home could not be loaded. Check your connection, then open it again.'; console.error(e); return; }
  if (atlas.light) { const h = atlas; h.dispose = () => { h.light.forEach(t => { t.dispose(); t.image.close?.(); }); for (const m of Object.values(h.mats)) if (m.map) { m.map.dispose(); m.map.image.close?.(); } }; }
  if (mine !== opening) return atlas.dispose(); D = d; D.id = id; D.atlas = atlas; build(d, d.model ? null : atlas); if (d.model) raise(atlas); asPhoto = !d.model; rooms = d.rooms; shots = d.shots; menu(); film();
  S.view = 'all'; S.room = null; S.inside = false; S.shot = null; orb.enabled = true; size(); stageSet(); $('#wait').hidden = true;
  const r = d.reach; cam.position.set(r * 1.1, r * .9, r * 1.5); orb.target.set(...d.mid); home(); if (calm) { fly = null; const [p, t] = homeSpot(); cam.position.set(...p); orb.target.set(...t); } ui(); if (phone() && !d.photosOnly && shots.length) { const s = shots.find(s => s.q) || shots[0]; show(s); if (s.q) { stageSet(); size(); spot(); cv.style.opacity = 1; } } // in place at once, before its photo has loaded
  // Furniture surfaces use the listing photos themselves as their texture
  const todo = [...d.relief]; for (const r of todo) { const s = shots.find(q => q.n === r.n), rm = rooms.find(q => floorY[q.l] < s.q[1] - 2 && s.q[1] < floorY[q.l] + 9 && s.q[0] > q.x1 - .4 && s.q[0] < q.x2 + .4 && s.q[2] > q.z1 - .4 && s.q[2] < q.z2 + .4); r.shot = s; r.room = rm ? rm.set ?? rm.name : 'out'; r.l = rm ? rm.l : +(multi() && s.q[1] > floorY[1] + 2); r.pm = camera(s); }
  if (!d.relief.length) { loaded = mine; return; }
  const N = d.relief.length, sees = new T.DataTexture(new Uint8Array(6144 * N), 96, 64 * N, T.RedFormat); sees.unpackAlignment = 1; sees.needsUpdate = true; D.sees = sees; d.relief.forEach((r, i) => r.row = i);
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length) { const r = todo.shift(); try { const [t, g] = await Promise.all([load(r.shot), reliefGeo(r, r.shot)]); if (mine !== opening) return; const m = new T.Mesh(g, fmat()); m.material.uniforms.map.value = t; m.material.uniforms.seen.value = sees; sees.image.data.set(r.see, r.row * 6144); sees.needsUpdate = true; m.matrixAutoUpdate = false; m.visible = false; root.add(m); parts.push({ m, g: 'x', l: r.l, n: r.n, out: r.o, r, ready: true }); lead = null; stageSet(); } catch (e) { console.error(e); } } })); loaded = mine;
}
// Rank the photos of each room: the one nearest the current view wins, then the ones that show most
const far = (a, b) => a.n === lead ? -1 : Math.hypot(a.r.shot.q[0] - b.r.shot.q[0], a.r.shot.q[2] - b.r.shot.q[2]) - (a.r.room === b.r.room ? 8 : 0);
let lead = null, loaded = 0;
function rank(force) {
  let best = S.shot?.q ? S.shot.n : 0, bs = 1e9; if (S.inside && !S.shot?.q || S.away) for (const p of parts) if (p.g === 'x') { const q = p.r.shot.q, d = Math.hypot(q[0] - cam.position.x, (q[1] - cam.position.y) * 2, q[2] - cam.position.z); if (d > 30) continue; const c = d + 5 * (1 - Math.cos(q[3] - yaw)) - (p.n === lead ? 1.5 : 0); if (c < bs) { bs = c; best = p.n; } }
  if (best === lead && !force) return; lead = best; dirty = 2; const X = parts.filter(p => p.g === 'x').sort((a, b) => (b.n === best) - (a.n === best) || b.r.a - a.r.a);
  X.forEach((p, i) => { const u = p.m.material.uniforms, o = X.slice(0, i).filter(q => q.l === p.l && q.out === p.out).sort((a, b) => far(a, p) - far(b, p)).slice(0, NEAR); u.count.value = o.length; o.forEach((q, k) => { u.over.value[k].copy(q.r.pm); u.row.value[k] = q.r.row; }); });
}
function shut() { if (!D) return; quit(); for (const { m } of parts) { m.geometry.dispose(); m.material.dispose(); } D.atlas.dispose(); D.sees?.dispose(); for (const p of kept.values()) p.then(t => { t.dispose(); t.image?.close?.(); }).catch(() => 0); kept.clear(); scene.remove(root); parts = []; rooms = []; shots = []; label = []; D = null; U.uPhoto.value = blank; }
function close() { opening++; shut(); document.body.classList.remove('open', 'wide', 'bare'); document.title = '14 homes in 3D'; held = false; if (isFull()) { own = true; document.exitFullscreen(); } }

const multi = () => floorY.length > 1;
function stageSet() {
  if (!D) return; rank(true); const { view, room, inside } = S, whole = view === 'all' && !room, lv = room ? room.l : view === 'up' ? 1 : 0;
  const here = S.shot?.q && parts.some(p => p.g === 'x' && p.out && p.n === S.shot.n);   // outdoors: leave out pieces seen from the other side of the house
  for (const p of parts) { let on = true;
    if (p.g === 'r') on = inside || whole; else if ('ogp'.includes(p.g)) on = true; else if (p.g === 'n' || p.g === 't') on = inside || whole && p.g === 'n' && !D.next;
    else if (!inside && !whole) { on = p.l === lv || (p.l > 1 && lv === 0 && p.l === 9); if (p.g === 'c') on = false; if (lv === 1 && p.l === 0) on = p.g !== 'x' && p.g !== 'c'; }
    else if (whole) on = p.g !== 'x';
    if (p.g === 'x' && !inside && p.r.room === 'out') on = false; if (p.g === 'x' && (!p.ready || (p.out && !inside))) on = false; if (p.g === 'x' && p.out && inside && here && p.n !== S.shot.n && (Math.cos(p.r.shot.q[3] - S.shot.q[3]) < .25 || Math.hypot(p.r.shot.q[0] - S.shot.q[0], p.r.shot.q[2] - S.shot.q[2]) > 70)) on = false; p.m.visible = on; }
  room && !inside ? BOX.set(room.x1 - .1, room.z1 - .1, room.x2 + .1, room.z2 + .1) : inside ? BOX.set(-999, -999, 999, 999) : BOX.set(D.box[0], D.box[1], D.box[2], D.box[3]);
  cut();
}
const cross = (w, p, q) => { const [a, b, c, d] = w.hz ? [p.z, q.z, p.x, q.x] : [p.x, q.x, p.z, q.z]; if ((a - w.C) * (b - w.C) >= 0) return false; const t = c + (d - c) * (w.C - a) / (b - a); return t > w.A - .3 && t < w.B + .3; };
// In a room view only the walls between you and the room drop; in a storey view all of that storey's do
function cut() {
  const r = S.room, lv = S.view === 'up' ? 1 : 0, pts = r && !S.inside ? [[.5, .5], [.08, .08], [.92, .08], [.08, .92], [.92, .92]].map(([u, v]) => ({ x: r.x1 + (r.x2 - r.x1) * u, z: r.z1 + (r.z2 - r.z1) * v })) : null;
  for (const p of parts) { let top = 1e4; const y = floorY[p.l] ?? 0;
    if (!S.inside) { if (p.g === 'w') { const w = walls[p.w]; if (pts ? w.l === r.l && pts.some(q => cross(w, cam.position, q)) : S.view !== 'all' && !S.full && w.l === lv) top = y + 3.2; } else if ('xbf'.includes(p.g[0]) && p.l < 2 && (r || S.view !== 'all')) top = y + 6.4; }
    if (p.top !== top) { p.top = top; p.m.material.uniforms.cut.value = top; dirty = 2; } }
}
let dirty = 2;
function go(pos, tgt, fov = 45) { fly = { a: { p: cam.position.clone(), t: orb.target.clone(), f: cam.fov }, to: { p: new T.Vector3(...pos), t: new T.Vector3(...tgt), f: fov }, s: performance.now(), d: calm ? 1 : 950 }; }
function homeSpot() { const k = cam.aspect < .9 ? 1.5 : 1, r = D.reach * k, [x, y, z] = D.mid, f = D.front || 1, e = D.side || 1; if (S.view === 'all') return [[x + r * .75 * e, y + r * .62, z + r * 1.32 * f], [x, y, z]]; const Y = S.view === 'up' ? floorY[1] : 0; return [[x + r * .16, Y + r * 1.15, z + r * .72], [x, Y, z]]; }
const home = () => go(...homeSpot());
// between the outside and floor views the camera stays put; coming out of virtual mode it needs a fresh spot
function setView(v) { const stay = !S.inside && !S.shot; quit(); S.view = v; S.room = null; S.inside = false; orb.enabled = true; stageSet(); if (!stay) home(); else if (fly) { fly = null; cam.fov = 45; cam.updateProjectionMatrix(); } ui(); }
function pick(r) { const was = S.shot; quit(); S.room = r; S.view = r.l === 1 ? 'up' : 'down'; was ? stepIn() : frame(); ui(); }
function frame() { const r = S.room, w = r.x2 - r.x1, d = r.z2 - r.z1, y = floorY[r.l], q = (Math.max(w, d) * 1.05 + 9) * (cam.aspect < .9 ? 1.45 : 1), a = r.az * Math.PI / 180; orb.enabled = true; stageSet(); go([cx(r) + Math.sin(a) * q * .72, y + q * .82, cz(r) + Math.cos(a) * q * .72], [cx(r), y + 2, cz(r)]); }
function enter() { const r = S.room, e = r.eye; S.inside = true; orb.enabled = false; feet = floorY[r.l]; eye = 5; stageSet(); fly = null; cam.position.set(e[0], feet + eye, e[1]); yaw = e[2]; pitch = -.08; cam.fov = cam.aspect < .9 ? 88 : 74; cam.updateProjectionMatrix(); }
// Stepping inside opens virtual mode where the room's best photo was taken; a room without a photo is entered at its middle
function stepIn() { const r = S.room, all = shots.filter(s => s.q && placeOf(s) === r), real = all.filter(s => !NOPLACE.test(s.name)), inR = s => s.q[0] > r.x1 && s.q[0] < r.x2 && s.q[2] > r.z1 && s.q[2] < r.z2, s = real.find(inR) || real[0] || all[0]; if (!s) return enter(); asPhoto = !D.model; show(s); }
function leave() { S.inside = false; const v = new T.Vector3(); cam.getWorldDirection(v); orb.target.copy(cam.position).addScaledVector(v, 6); frame(); ui(); }
function zoom(k) { if (S.inside) { cam.fov = T.MathUtils.clamp(cam.fov * k, 14, 95); cam.updateProjectionMatrix(); return; } const v = cam.position.clone().sub(orb.target); v.setLength(T.MathUtils.clamp(v.length() * k, orb.minDistance, orb.maxDistance)); go(cam.position.clone().copy(orb.target).add(v).toArray(), orb.target.toArray()); fly.d = calm ? 1 : 220; }

// ---------- virtual mode ----------
let eye = 5, feet = 0, turnTo = 0, playing = 0, asPhoto = true, ready = false; const kept = new Map();
// Photos with no place in the model sit together in flat.json, as [number, picture] pairs
let flats = {}; const flat = id => flats[id] ||= fetch(url(id, 'flat.json')).then(r => r.json()).then(a => new Map(a)).catch(e => { delete flats[id]; throw e; });
const why = t => /floor plan|location/i.test(t) ? 'This is a drawing or map, so it has no spot in the 3D model.' : /staged/i.test(t) ? 'The listing edited this photo, so it has no spot in the 3D model.' : /community|aerial|shared|parking|front lawn/i.test(t) ? 'This photo was taken away from the home, so it has no spot in the 3D model.' : 'This photo has not been placed in the 3D model yet.';
const load = s => { if (!s.q) return flat(D.id).then(() => null); if (!kept.has(s.n)) kept.set(s.n, s.fl ? flat(D.id).then(m => picture(m.get(s.n))) : picture(url(D.id, String(s.n).padStart(2, '0') + '.jpg'))); return kept.get(s.n); };
const fit = s => { const a = cam.aspect, v = 2 * Math.atan(a >= s.w / s.h ? s.h / 2 / s.q[4] : s.w / 2 / s.q[4] / a) * 180 / Math.PI; cam.fov = Math.min(asPhoto ? v : Math.max(v * 1.4, 70), 95); cam.updateProjectionMatrix(); };
function spot() { const s = S.shot, q = s.q; S.away = false; mark(); if (!q) return; feet = floorY.reduce((a, y) => y < q[1] - 2 ? Math.max(a, y) : a, 0); if (!feet && yardAt(q[0], q[2])) feet = YARD; eye = Math.min(q[1] - feet, EYE); cam.position.set(q[0], feet + eye, q[2]); yaw = q[3]; pitch = q[6] + Math.atan((q[5] - s.h / 2) / q[4]); fit(s); walkTo = null; mark(); }
function aim(s) { U.uPM.value.copy(camera(s)); }
async function show(s, stop = true) {
  if (stop) play(false); const mine = ++turnTo; S.shot = s; S.room = null; S.view = 'photo'; S.inside = true; orb.enabled = false; fly = null; film(); ui(); cv.style.opacity = calm ? 1 : .15; S.away = false; mark(); if (s.q && !s.fl) $('#flat').src = url(D.id, String(s.n).padStart(2, '0') + '.jpg'); else $('#flat').removeAttribute('src'), flat(D.id).then(m => { if (mine === turnTo) $('#flat').src = m.get(s.n) || ''; }).catch(() => { if (mine === turnTo) $('#hint').textContent = 'This photo could not be loaded.'; });
  let t; try { t = await load(s); } catch { t = null; } if (mine !== turnTo) return;
  ready = !!t; stageSet(); size(); if (s.q) { aim(s); if (t) U.uPhoto.value = t; } spot(); cv.style.opacity = 1; load(shots[(shots.indexOf(s) + 1) % shots.length]).catch(() => 0);
}
function quit() { if (!S.shot) return; turnTo++; play(false); S.shot = null; S.inside = false; U.uMix.value = 0; cv.style.opacity = 1; $('#flat').hidden = true; if (document.pointerLockElement) free(); film(); size(); }
const step = (d, stop) => show(shots[(shots.indexOf(S.shot) + d + shots.length) % shots.length], stop);
function play(on) { clearInterval(playing); playing = on ? setInterval(() => step(1, false), 5000) : 0; $('#play').textContent = on ? 'Pause' : 'Play all'; }
// Photo shows the listing photo itself. 3D model shows the same spot with a wider view of the rooms around it. Walking or turning switches to the model.
function mark() { const s = S.shot, on = !!s && (!s.q || (asPhoto && !S.away)); where(true); $('#flat').hidden = !on; $('#aphoto').setAttribute('aria-pressed', on); $('#amodel').setAttribute('aria-pressed', !on); }
function moved_() { if (S.shot?.q && !S.away) { S.away = true; play(false); if (asPhoto) { cam.fov = Math.min(cam.fov * 1.15, 95); cam.updateProjectionMatrix(); } mark(); } }
function film() { const s = S.shot; $('#film').hidden = !s; if (!s) return; const i = shots.indexOf(s); $('#ft').textContent = s.name; $('#fc').textContent = `Photo ${i + 1} of ${shots.length}` + (s.q ? '' : ', no 3D view'); $('#kind').hidden = !s.q;
  [...$('#strip').children].forEach((b, k) => b.setAttribute('aria-current', k === i)); const b = $('#strip').children[i], st = $('#strip'); st.scrollTo({ left: b.offsetLeft - st.clientWidth / 2 + b.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }
$('#photo').onclick = () => { if (S.shot) return setView('all'); const to = S.inside && here().to; asPhoto = !D.model; show(to || shots[0]); }; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1); $('#play').onclick = () => play(!playing); $('#back').onclick = () => { if (!spotAt?.to) return; asPhoto = true; spotAt.to === S.shot ? spot() : show(spotAt.to); cv.focus({ preventScroll: true }); };
// The room button: names the place you are standing in and jumps to the photo that shows it best
const OUTSIDE = /^(front|patio|back (deck|patio|yard|of)|balcony|courtyard|side |stone|parking|garage|carport|driveway|covered|rear|deck|yard|street)/i;
const placeOf = s => { if (s.place !== undefined) return s.place; const n = s.name.toLowerCase(); let b = null; if (!OUTSIDE.test(s.name) || rooms.some(r => n.startsWith(r.name.toLowerCase()))) { for (const r of rooms) if (n.startsWith(r.name.toLowerCase()) && (!b || r.name.length > b.name.length)) b = r; b ||= rooms.find(r => r.name.toLowerCase().split(/ and /).some(k => n.startsWith(k))) || null; } return s.place = b; };
const NOPLACE = /floor plan|location|community|aerial|sign|staged/i;
let spotAt = null, seenAt = '';
function here() {
  const p = cam.position, s = S.shot, l = floorY.reduce((b, y, i) => Math.abs(y - feet) < Math.abs(floorY[b] - feet) ? i : b, 0);
  if (s && !S.away) { const r = placeOf(s); return { name: r ? r.name : s.name.replace(/ to the .*| \(.*/, ''), to: s }; }
  const onStairs = (D.ramps || []).some(([a, b, c, d]) => p.x > a && p.x < c && p.z > b && p.z < d) && !floorY.some(y => Math.abs(y - feet) < .4);
  const inRoom = r => floorY[r.l] === floorY[l] && p.x > r.x1 - .3 && p.x < r.x2 + .3 && p.z > r.z1 - .3 && p.z < r.z2 + .3, r = onStairs ? null : rooms.filter(inRoom).sort((a, b) => (a.x2 - a.x1) * (a.z2 - a.z1) - (b.x2 - b.x1) * (b.z2 - b.z1))[0];
  const gapTo = s => { const q = s.q; return q ? Math.hypot(q[0] - p.x, q[2] - p.z) + 5 * (1 - Math.cos(q[3] - yaw)) : 1e3; }, best = a => a.sort((x, y) => gapTo(x) - gapTo(y))[0];
  if (r) return { name: r.name, to: best(shots.filter(s => placeOf(s) === r && !NOPLACE.test(s.name))) || best(shots.filter(s => placeOf(s) === r)) };
  const [x1, z1, x2, z2] = D.box, beside = rooms.filter(r => floorY[r.l] === floorY[l] && p.x > r.x1 - 1 && p.x < r.x2 + 1), balcony = s => /balcony|deck/i.test(s.name) && s.q && Math.hypot(s.q[0] - p.x, s.q[2] - p.z) < 9;
  const home = p.x > x1 && p.x < x2 && p.z > z1 && p.z < z2 && (rooms.some(r => floorY[r.l] === floorY[l] && p.x > r.x1 - 5 && p.x < r.x2 + 5 && p.z > r.z1 - 1 && p.z < r.z2 + 1) || beside.some(r => r.z2 < p.z + 1) && beside.some(r => r.z1 > p.z - 1) || floorY[l] > 4 && !shots.some(balcony));
  if (home) return onStairs ? { name: 'Stairs', to: best(shots.filter(s => s.q && /stairs/i.test(s.name))) } : { name: 'Hall', to: best(shots.filter(s => s.q && /\bhall\b/i.test(s.name) && !/hall bath/i.test(s.name))) };
  const o = best(shots.filter(s => s.q && !placeOf(s) && OUTSIDE.test(s.name) && Math.abs(s.q[1] - p.y) < 6)); return o ? { name: o.name, to: o } : { name: 'Outside' };
}
function where(force) {
  const b = $('#back'); if (!S.shot || !D) { b.hidden = true; return; } const p = cam.position, k = [p.x.toFixed(1), p.z.toFixed(1), feet.toFixed(1), yaw.toFixed(1), S.away].join(); if (k === seenAt && !force) return; seenAt = k;
  spotAt = here(); const model = S.away || !asPhoto, t = spotAt.name + (!spotAt.to ? ': no photo' : model ? ': see photo' : ''); if (b.textContent !== t) b.textContent = t; b.hidden = false; b.disabled = !spotAt.to || !model;
}
let wheelAt = 0;
// Photo shows the room you are standing in now, not the one you came in by; a spot with no photo of its own keeps the last one
function look(photo) {
  const to = photo && S.shot && S.away ? here().to : null, r = to && rooms.find(r => r.name === here().name), same = S.shot && r && placeOf(S.shot) === r;
  asPhoto = photo; if (to && to !== S.shot && !same) return show(to); if (!S.shot?.q) return; if (photo || !S.away) spot(); else mark();
}
$('#aphoto').onclick = () => look(true); $('#amodel').onclick = () => look(false);
$('#film').addEventListener('wheel', e => { e.preventDefault(); const n = performance.now(); if (n - wheelAt > 260 && Math.abs(e.deltaY + e.deltaX) > 3) { wheelAt = n; step(Math.sign(e.deltaY + e.deltaX)); } }, { passive: false });
// Full screen shows the whole app; if the browser refuses, the page is filled already. The list can be hidden at any time.
let fullAt = 0; const bare = on => { document.body.classList.toggle('bare', on); $('#side').textContent = on ? 'Show list' : 'Hide list'; $('#side').setAttribute('aria-expanded', !on); size(); };
$('#side').onclick = e => { e.currentTarget.blur(); bare(!document.body.classList.contains('bare')); };
const isFull = () => !!document.fullscreenElement, locked = () => document.pointerLockElement === cv;
// The first Esc only frees the mouse; the next one leaves full screen. Where the page may hold the Esc key it does.
// Elsewhere the browser drops both at once, so the page keeps its full-screen layout (held) and the next click brings full screen back.
let held = false, own = false, freed = false, escOurs = false, lostAt = -1e9;
const free = () => { freed = true; document.exitPointerLock(); };
const goFull = async () => { held = own = false; await $('#app').requestFullscreen(); bare(true); escOurs = false; try { if (navigator.keyboard?.lock) { await navigator.keyboard.lock(['Escape']); escOurs = true; } } catch { } };
const kept_ = () => { if (isFull() || locked() || own || held || !S.shot || Math.abs(fullAt - lostAt) > 500) return; held = true; bare(true); $('#hint').textContent = 'Mouse is free. Click to go back to full screen, or press Esc again to leave it.'; };
async function fullScreen() { if (isFull()) { own = true; return document.exitFullscreen(); } try { await goFull(); } catch { bare(true); $('#hint').textContent = 'Full screen is blocked here, so the room list was hidden instead.'; } }
document.addEventListener('click', e => { if (held && !e.target.closest('#fs')) goFull().then(() => e.target === cv && S.shot && !locked() && cv.requestPointerLock()).catch(() => 0); });
$('#fs').onclick = e => { e.currentTarget.blur(); fullScreen(); }; document.addEventListener('fullscreenchange', () => { fullAt = performance.now(); $('#fs').textContent = isFull() ? 'Exit full screen' : 'Full screen'; if (!isFull()) { bare(false); kept_(); } size(); });
// Phones open a home in full screen with the list hidden. Browsers only allow full screen right after a tap: the tap on
// the home's card, or the first tap in the view when the page was opened straight at a home.
const phone = () => matchMedia('(pointer:coarse) and (max-width:819px),(pointer:coarse) and (max-height:500px)').matches; let wantFull = false;
document.addEventListener('click', e => {
  if (!phone() || isFull() || !document.fullscreenEnabled) return; const card = e.target.closest('.card'); if (!card && !wantFull) return;
  if (!card && !e.target.closest('#app')) return; wantFull = false; if (e.target.closest('#fs,#side,#all,#site')) return; if (card) document.body.classList.add('open'); goFull().catch(() => 0);
}, true);
document.addEventListener('fullscreenchange', () => { wantFull = false; });

// ---------- interface ----------
function menu() {
  const names = multi() ? ['Downstairs', 'Upstairs'] : ['Rooms']; $('#rooms').replaceChildren(); $('#strip').replaceChildren(); $('#tags').replaceChildren();
  names.forEach((t, l) => { const d = el('div'); d.append(el('h2', '', t)); for (const r of rooms.filter(r => multi() ? r.l === l : true)) { const b = el('button'); r.b = b; b.append(r.name); if (r.size) b.append(el('small', '', r.size)); b.onclick = () => pick(r); d.append(b); } $('#rooms').append(d); });
  label = rooms.map(r => { const b = el('button', 'tag', r.name); b.onclick = () => pick(r); $('#tags').append(b); return b; });
  shots.forEach((s, i) => { const b = el('button'); b.style.backgroundImage = `url(${url(D.id, 'strip.jpg')})`; b.style.backgroundPosition = `${-84 * i}px 0`; b.style.backgroundSize = `${84 * shots.length}px 56px`; b.setAttribute('aria-label', `Photo ${i + 1}, ${s.name}`); b.onclick = () => show(s); $('#strip').append(b); });
  $('[data-v=up]').hidden = !multi(); $('[data-v=down]').textContent = multi() ? 'Downstairs' : 'Floor plan';
}
function ui() {
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', !S.room && S.view === b.dataset.v)); $('#photo').setAttribute('aria-pressed', !!S.shot);
  $('#pick').textContent = S.shot ? 'Virtual mode' : S.room ? 'View' : document.querySelector(`[data-v=${S.view}]`)?.textContent || 'View'; $('#pad').hidden = !S.inside || !!D?.photosOnly || !!S.shot && !S.shot.q;
  rooms.forEach(r => { const on = S.room === r; r.b.setAttribute('aria-pressed', on); if (on && innerWidth < 820) r.b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); });
  $('#info').hidden = !S.room; if (S.room) { $('#rn').textContent = S.room.name; $('#rt').textContent = S.room.note || S.room.size; }
  $('#step').textContent = S.inside ? 'Back to overhead' : 'Step inside'; $('#wallsw').hidden = !!S.room || !!S.shot || S.view === 'all';
  const touch = matchMedia('(pointer: coarse)').matches; $('#hint').textContent = S.shot && !S.shot.q ? why(S.shot.name) : touch ? (S.inside ? 'Drag to look. Use the pad or tap the floor to walk.' : 'Drag to turn. Pinch to zoom.') : S.shot ? 'Drag or use W A S D to move into the 3D model. Left and right arrows change photo.' : S.inside ? 'Drag to look around. Scroll to zoom. Click the floor or use W A S D to walk.' : 'Drag to turn. Scroll to zoom. Right-drag to move sideways.';
}
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => setView(b.dataset.v));
// Phones: the views sit in a dropdown, and a pad walks while another finger looks around
const drop = on => { $('#modes').classList.toggle('on', on); $('#pick').setAttribute('aria-expanded', on); };
$('#pick').onclick = () => drop(!$('#modes').classList.contains('on')); $('#modes').addEventListener('click', () => drop(false));
addEventListener('pointerdown', e => { if (!e.target.closest('#modes,#pick')) drop(false); }, true);
$('#views').addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modes').classList.contains('on')) { e.stopPropagation(); drop(false); $('#pick').focus(); } });
const pad = $('#pad'); let thumb = null;
const press = (...on) => pad.querySelectorAll('button').forEach(b => { const k = b.dataset.k, hit = on.includes(k); b.classList.toggle('on', hit); hit ? keys.add(k) : keys.delete(k); });
const steer = e => { const b = pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5, r = Math.hypot(x, y); walkTo = null; if (r < .1) return press(); press(...[y < -.38 * r && 'KeyW', y > .38 * r && 'KeyS', x < -.38 * r && 'KeyA', x > .38 * r && 'KeyD'].filter(Boolean)); };
pad.addEventListener('pointerdown', e => { if (thumb !== null) return; e.preventDefault(); thumb = e.pointerId; pad.setPointerCapture(thumb); steer(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === thumb) steer(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => { if (e.pointerId === thumb) { thumb = null; press(); } });
pad.addEventListener('contextmenu', e => e.preventDefault());
pad.addEventListener('click', e => { const k = e.target.dataset?.k; if (k && !e.detail) { press(k); setTimeout(() => thumb === null && press(), 250); } });
$('#step').onclick = () => { S.inside ? leave() : stepIn(); ui(); cv.focus({ preventScroll: true }); };
$('#full').onchange = e => { S.full = e.target.checked; cut(); }; $('#zi').onclick = () => zoom(.75); $('#zo').onclick = () => zoom(1.33); $('#reset').onclick = () => S.shot ? spot() : S.inside ? enter() : S.room ? frame() : home();
orb.addEventListener('start', () => fly = null);
cv.addEventListener('wheel', e => { e.preventDefault(); fly = null; if (S.inside) zoom(Math.exp(T.MathUtils.clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false, capture: true });

// Inside a room: look, pinch, walk
const pt = new Map(); let moved = 0, gap = 0; const ray = new T.Raycaster();
cv.addEventListener('pointerdown', e => { if (!S.inside) return; pt.set(e.pointerId, [e.clientX, e.clientY]); if (!locked()) cv.setPointerCapture(e.pointerId); moved = 0; gap = 0; });
cv.addEventListener('pointermove', e => { const o = pt.get(e.pointerId); if (!S.inside || !o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; pt.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
  if (pt.size === 2) { const [a, b] = [...pt.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; return; } turn(dx, dy, e.pointerType === 'touch' ? -1 : 1); });
function turn(dx, dy, sgn) { const k = cam.fov / 72 * .0042 * sgn; yaw += dx * k; pitch = T.MathUtils.clamp(pitch + dy * k, -1.45, 1.45); if (dx || dy) moved_(); }
document.addEventListener('mousemove', e => { if (document.pointerLockElement === cv) turn(T.MathUtils.clamp(e.movementX, -90, 90), T.MathUtils.clamp(e.movementY, -90, 90), -.62); });
document.addEventListener('pointerlockchange', () => { if (S.shot) { ui(); if (locked()) $('#hint').textContent = 'Mouse looks around. W A S D walks, Shift is faster. ' + (isFull() && !escOurs ? 'Click to free the mouse and stay in full screen.' : 'Click or press Esc to free the mouse.'); } if (!locked()) { if (!freed) lostAt = performance.now(); freed = false; kept_(); } });
let walkTo = null;
const up = e => { const had = pt.delete(e.pointerId); if (!had || !S.inside || moved > 6 || e.type !== 'pointerup') return;
  if (e.pointerType === 'mouse' && S.shot) { if (locked()) return free(); try { cv.requestPointerLock()?.catch?.(() => 0); } catch { } return; }
  const b = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const d = ray.ray.direction, o = ray.ray.origin; if (d.y > -.05) return; const t = (feet - o.y) / d.y; if (t < 40) { moved_(); walkTo = new T.Vector3(o.x + d.x * t, 0, o.z + d.z * t); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function esc() { const t = performance.now(); if (locked()) return free(); if (t - fullAt < 400 || t - lostAt < 400) return; if (isFull()) return fullScreen(); if (held) { held = false; bare(false); ui(); return; } if (S.inside) S.shot ? setView('all') : leave(); }
addEventListener('keydown', e => { if (!D || e.ctrlKey || e.metaKey || e.altKey) return; if (S.shot && /^Arrow(Left|Right)$/.test(e.code)) { if (!e.repeat) step(e.code === 'ArrowRight' ? 1 : -1); e.preventDefault(); return; } if (S.shot && e.code === 'KeyR') spot(); if (S.shot && e.code === 'KeyT') look(!(asPhoto && !S.away)); if (e.code === 'KeyF' && !e.repeat) fullScreen(); if (e.code === 'KeyL' && !e.repeat) $('#side').click();
  if (/^(Arrow|Key[WASD]$)/.test(e.code) && S.inside) { keys.add(e.code); walkTo = null; e.preventDefault(); } fast = e.shiftKey; if (e.key === 'Escape' && !e.repeat) esc(); if (e.key === '+' || e.key === '=') zoom(.85); if (e.key === '-') zoom(1.18); });
let fast = false; addEventListener('keyup', e => { keys.delete(e.code); fast = e.shiftKey; }); addEventListener('blur', () => keys.clear());
// Height underfoot: ramps stand in for stairs. Each is [x1,z1,x2,z2,axis,height at low edge,height at high edge]
function ground(x, z) { let best = null; const take = (y, by = 1.7) => { if (Math.abs(y - feet) < by && (best === null || Math.abs(y - feet) < Math.abs(best - feet))) best = y; };
  for (const [a, b, c, d, ax, h0, h1] of D.ramps || []) if (x > a - .2 && x < c + .2 && z > b - .2 && z < d + .2) { const k = T.MathUtils.clamp(ax === 'x' ? (x - a) / (c - a) : (z - b) / (d - b), 0, 1); take(h0 + (h1 - h0) * k, 1.15); } if (best !== null) return best;
  floorY.forEach((y, i) => { if (i < 2) take(y); }); return best ?? floorY.reduce((a, y, i) => i < 2 && y < feet + .1 ? Math.max(a, y) : a, 0); }
// Walls, doors and furniture can all be walked through. Only a staircase holds you: part-way up you can leave it by its top or bottom, not through its sides.
const EYE = 5, YARD = -.35, yardAt = (x, z) => { const [a, b, c, d] = D.box; return x < a - .3 || x > c + .3 || z < b - .3 || z > d + .3; };
const rampAt = (r, x, z) => { const [a, b, c, d, ax, h0, h1] = r, k = ax === 'x' ? (x - a) / (c - a) : (z - b) / (d - b); return { r, y: h0 + (h1 - h0) * T.MathUtils.clamp(k, 0, 1), k, side: ax === 'x' ? z : x, lo: ax === 'x' ? b : a, hi: ax === 'x' ? d : c, flat: h0 === h1, on: x > a - .2 && x < c + .2 && z > b - .2 && z < d + .2 }; };
const atFloor = (y, by) => floorY.some((f, i) => i < 2 && Math.abs(f - y) < by);
function mayStep(x, z, nx, nz) {
  if (atFloor(feet, .65)) return true; const now = (D.ramps || []).map(r => rampAt(r, x, z)).filter(q => q.on && Math.abs(q.y - feet) < 1.15); if (!now.length) return true;
  const within = q => { if (q.flat) return true; const mid = (q.lo + q.hi) / 2, room = Math.max(.1, (q.hi - q.lo) / 2 - .5), off = Math.abs(q.side - mid); return off <= room || off <= Math.abs((q.r[4] === 'x' ? z : x) - mid) + 1e-6; };
  if (D.ramps.some(r => { const q = rampAt(r, nx, nz); return q.on && Math.abs(q.y - feet) < .2 + 1.4 * Math.hypot(nx - x, nz - z) && within(q); })) return true;
  return now.some(o => { const q = rampAt(o.r, nx, nz); return !o.flat && !q.on && q.side > q.lo && q.side < q.hi && atFloor(o.r[q.k < .5 ? 5 : 6], .3); });
}
function walk(dt) {
  const f = (keys.has('ArrowUp') || keys.has('KeyW')) - (keys.has('ArrowDown') || keys.has('KeyS')), s = keys.has('KeyD') - keys.has('KeyA'), t = keys.has('ArrowLeft') - keys.has('ArrowRight'), p = cam.position; yaw += t * 1.6 * dt; if (S.shot && !S.shot.q) return;
  let dx = 0, dz = 0; if (f || s) { moved_(); const v = (fast ? 11 : 5.5) * dt / Math.hypot(f, s); dx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v; dz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v; }
  else if (walkTo) { const X = walkTo.x - p.x, Z = walkTo.z - p.z, r = Math.hypot(X, Z), v = Math.min(r, 8 * dt); if (r < .1) walkTo = null; else { dx = X / r * v; dz = Z / r * v; } }
  if (dx || dz) { eye += (T.MathUtils.clamp(eye, 4.6, EYE) - eye) * (1 - Math.exp(-4 * dt)); const x = p.x, z = p.z;
    if (mayStep(x, z, x + dx, z + dz)) { p.x += dx; p.z += dz; } else if (dx && mayStep(x, z, x + dx, z)) p.x += dx; else if (dz && mayStep(x, z, x, z + dz)) p.z += dz; else walkTo = null; }
  if (S.away || !S.shot) { const [a, b, c, d] = D.box; feet = p.x < a - 6 || p.x > c + 6 || p.z < b - 6 || p.z > d + 6 ? 0 : ground(p.x, p.z); if (feet < 1 && yardAt(p.x, p.z)) feet = YARD; p.y += (feet + eye - p.y) * (1 - Math.exp(-14 * dt)); }
}
function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; if (S.shot?.q && !S.away) fit(S.shot); else cam.updateProjectionMatrix(); dirty = 2; }
new ResizeObserver(size).observe(stage);
const sky = () => { const dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); scene.background = new T.Color(dark ? '#26344a' : '#cfe3f0'); dirty = 2; };
sky(); new MutationObserver(sky).observe(document.documentElement, { attributes: true }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sky);
const v3 = new T.Vector3(), ease = t => t < .5 ? 4 * t ** 3 : 1 - ((-2 * t + 2) ** 3) / 2; let last = performance.now(), drawn = '';
function tick(now) { requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!D) return;
  if (S.inside) { walk(dt); if (S.away || !S.shot) rank(); if (S.shot) where(); const roll = S.shot?.q && !S.away ? S.shot.q[7] : 0; cam.rotation.set(pitch, yaw, roll, 'YXZ'); }
  else { if (fly) { const t = Math.min(1, Math.max(0, (now - fly.s) / fly.d)), k = ease(t); cam.position.lerpVectors(fly.a.p, fly.to.p, k); orb.target.lerpVectors(fly.a.t, fly.to.t, k); cam.fov = fly.a.f + (fly.to.f - fly.a.f) * k; cam.updateProjectionMatrix(); if (t === 1) fly = null; } orb.update(); if (S.room) cut(); }
  cam.updateMatrixWorld(); const sig = cam.matrixWorld.elements.join() + cam.projectionMatrix.elements.join() + U.uMix.value + U.uPhoto.value.uuid + S.view + S.inside + parts.reduce((a, p) => a + (p.m.visible ? 1 : 0) + (p.ready ? 1 : 0), 0); if (sig !== drawn) { drawn = sig; dirty = 2; } if (dirty > 0) { dirty--; reflections(); ren.render(scene, cam); }
  const on_ = !S.inside && !S.room && S.view !== 'all', W = stage.clientWidth, HH = stage.clientHeight;
  rooms.forEach((r, i) => { const on = on_ && r.l === (S.view === 'up' ? 1 : 0); label[i].hidden = !on; if (on) { v3.set(cx(r), floorY[r.l] + 3.4, cz(r)).project(cam); label[i].style.transform = `translate(-50%,-50%) translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * HH}px)`; } }); }
requestAnimationFrame(tick);

// ---------- list of homes ----------
let sort = 'saved'; const num = s => +String(s).replace(/[^\d.]/g, '');
function cards() { const g = $('#cards'); g.replaceChildren(); for (const h of [...list].sort((a, b) => sort === 'saved' ? (a.saved || 99) - (b.saved || 99) || num(a.price) - num(b.price) : sort === 'miles' ? a.miles - b.miles : sort === 'size' ? b.sqft - a.sqft : sort === 'per' ? num(a.price) / a.sqft - num(b.price) / b.sqft : num(a.price) - num(b.price))) {
    const a = el('a', 'card'); a.href = '#h-' + h.id; const i = el('img'); i.src = url(h.id, 'cover.jpg'); i.alt = ''; i.loading = 'lazy'; i.width = 480; i.height = 320; const p = el('p', 'price', h.price), t = el('h2', '', (h.saved ? h.saved + '. ' : '') + h.address); a.append(i, p, t, el('p', '', h.place), el('p', '', h.facts), el('p', '', h.drive)); g.append(a); } }
$('#sort').onchange = e => { sort = e.target.value; cards(); }; cards();
// The home on Google Maps, over the whole window. A page shown inside another site (Claude) may not hold a map, so there the button opens Google Maps itself
const mapPlace = () => { const h = list.find(h => h.id === location.hash.slice(3)); return h && (h.map || [h.address, (h.place || '').split(',')[0]].filter(Boolean).join(', ')); };
function mapped(on) { const m = $('#map'); if (on === !m.hidden) return; keys.clear(); m.hidden = !on; for (const n of document.querySelectorAll('#app > aside, #app > #stage')) n.inert = on; m.querySelector('iframe')?.remove();
  if (!on) return void $('#maplink').focus({ preventScroll: true }); const a = mapPlace(), f = document.createElement('iframe'); f.title = 'Google map of ' + a; f.src = 'https://www.google.com/maps?' + new URLSearchParams({ q: a, z: 17, output: 'embed' }); $('#mapname').textContent = a; m.append(f); $('#mapback').focus(); }
$('#maplink').onclick = e => { if (self !== top) return; e.preventDefault(); if (locked()) document.exitPointerLock(); history.pushState({ map: 1 }, ''); mapped(true); };
$('#mapback').onclick = () => history.back(); addEventListener('popstate', () => mapped(false)); addEventListener('hashchange', () => mapped(false));
addEventListener('keydown', e => { if ($('#map').hidden) return; e.stopImmediatePropagation(); if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); history.back(); } }, true);
const route = () => { const m = location.hash.match(/^#h-(\d+)$/); m ? open(m[1]) : close(); }; addEventListener('hashchange', route); $('#all').onclick = () => { location.hash = 'list'; }; route();
window.house = { S, get feet() { return feet; }, set feet(y) { feet = y; }, aim: a => { yaw = a; }, cam, ren, U, show, keys, walk, pick, setView, enter, get shots() { return shots; }, get rooms() { return rooms; }, get parts() { return parts; }, get D() { return D; }, get done() { return D && loaded === opening; }, put: (x, y, z, a, p = 0) => { S.away = true; U.uMix.value = 0; cam.position.set(x, y, z); yaw = a; pitch = p; eye = 5; feet = y > 9.5 ? 9 : 0; } };
