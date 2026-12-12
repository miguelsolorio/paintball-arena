// =====================================================================
//  HELMETS: full-face dirt-bike style helmets with reflective goggles
//  Built inside a "head" group: the face looks toward -z,
//  the middle of the head is at about (0, 0.165, 0.02).
// =====================================================================
(function () {
  const TAU = Math.PI * 2, FRONT = Math.PI, DS = THREE.DoubleSide;
  const C = new THREE.Vector3(0, 0.175, 0.016);            // middle of the helmet
  const RX = 0.18, RY = 0.198, RZ = 0.202;                 // helmet size (wide, tall, long)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  const fromFront = a => Math.abs(((a - FRONT + Math.PI * 3) % TAU) - Math.PI);   // 0 = straight ahead, π = back
  const std = (color, roughness = 0.5, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
  const paint = (map, x = {}) => new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06, ...x });

  // ---------- the helmet's shape ----------
  // a = angle around the head (π = front), t = from the top (0) down to the bottom edge
  function shellPoint(a, t, inflate, out) {
    let x = (RX + inflate) * Math.sin(t) * Math.sin(a), y = (RY + inflate) * Math.cos(t), z = (RZ + inflate) * Math.sin(t) * Math.cos(a);
    const f = Math.max(0, Math.cos(fromFront(a)));            // 1 straight ahead, 0 at the sides
    const low = smooth(-0.02, -0.16, y);                       // 0 above the mouth, 1 at the chin
    z -= 0.11 * Math.pow(f, 1.8) * low;                        // chin bar pushes forward into a pointed "beak"
    y -= 0.03 * Math.pow(f, 1.8) * low;
    x *= 1 - 0.3 * Math.pow(f, 3) * low;                       // and gets narrower toward its tip
    const back = Math.max(0, Math.cos(a));                     // back of the helmet bulges a little
    z += 0.012 * back * Math.sin(t);
    return out.set(C.x + x, C.y + y, C.z + z);
  }
  const bottomT = a => { const f = Math.max(0, Math.cos(fromFront(a))), b = Math.max(0, Math.cos(a));
    return Math.acos(clamp((-0.118 - 0.05 * f * f - 0.025 * b) / RY, -1, 1)); };
  const PORT = { w: 0.98, y: 0.014, h: 0.05 };                // the eye opening
  const inPort = (a, y) => Math.pow(fromFront(a) / PORT.w, 4) + Math.pow((y - PORT.y) / PORT.h, 4) < 1;

  // A surface made from a grid. fn(u, s, tmp) -> {p: Vector3, keep: bool}
  function gridSurface(NU, NV, fn) {
    const pos = [], uv = [], keep = [], v = new THREE.Vector3();
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const r = fn(i / NU, j / NV, v); pos.push(r.p.x, r.p.y, r.p.z); keep.push(r.keep !== false); uv.push(i / NU, 1 - j / NV);
    }
    const idx = [], W = NU + 1;
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
      if (keep[a] && keep[b] && keep[c] && keep[d]) idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  // helmet shell (with the eye opening cut out)
  function shellGeo(inflate) {
    return gridSurface(128, 64, (u, s, v) => {
      const a = u * TAU, t = s * bottomT(a); shellPoint(a, t, inflate, v);
      return { p: v.clone(), keep: !inPort(a, v.y - C.y) };
    });
  }
  // a patch that sits on the shell around angle "center", heights y0..y1 (relative to the middle)
  function patchGeo(halfA, y0, y1, inflate, center = FRONT, NU = 48, NV = 16) {
    return gridSurface(NU, NV, (u, s, v) => {
      const a = center - halfA + u * 2 * halfA, y = y1 + (y0 - y1) * s;
      shellPoint(a, Math.acos(clamp(y / (RY + inflate), -1, 1)), inflate, v);
      return { p: v.clone() };
    });
  }

  // ---------- goggle lenses: dark mirror that reflects the scenery ----------
  const lensMat = color => new THREE.MeshPhysicalMaterial({ color, metalness: 0.8, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.1 });
  const LENS = { smoke: () => lensMat(0x0c0f14), gold: () => lensMat(0x3a2a0a), blue: () => lensMat(0x0a1a3a), red: () => lensMat(0x3a0c0c) };

  // ---------- paint jobs (drawn on the helmet like a sticker wrap) ----------
  // canvas x: 512 = front, 256 = right side, 768 = left side, 0/1024 = back.  canvas y: 0 = top, 512 = bottom edge
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  function wrap(draw) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); draw(g);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  const num = (g, n, color, x, y, size = 120, stroke = '#000') => { g.font = `900 ${size}px Arial Black, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = size * 0.12; g.strokeStyle = stroke; g.strokeText(n, x, y); g.fillStyle = color; g.fillText(n, x, y); };
  const both = fn => { fn(1); fn(-1); };   // draw on one side and mirror it to the other
  const sx = (s, x) => 512 + s * x;        // x measured outward from the front center
  const carbon = g => { for (let y = 0; y < 512; y += 8) for (let x = 0; x < 1024; x += 8) { const k = ((x + y) / 8) % 2;
    const gr = k ? g.createLinearGradient(x, 0, x + 8, 0) : g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#16171a'); gr.addColorStop(0.5, '#34373d'); gr.addColorStop(1, '#16171a'); g.fillStyle = gr; g.fillRect(x, y, 8, 8); } };

  const DESIGNS = [
    { id: 'factory', name: 'Factory Racer', desc: 'White helmet with bold team racing stripes, black chin bar and a race number.', lens: 'smoke',
      paint: t => g => { g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, 1024, 512);
        g.fillStyle = hex(t.main); g.fillRect(470, 0, 84, 320); g.fillRect(0, 0, 42, 512); g.fillRect(982, 0, 42, 512);
        g.fillStyle = '#15171b'; g.fillRect(455, 0, 10, 320); g.fillRect(559, 0, 10, 320);
        g.beginPath(); g.moveTo(330, 512); g.lineTo(380, 360); g.lineTo(644, 360); g.lineTo(694, 512); g.fill();
        both(s => { g.fillStyle = hex(t.main); g.beginPath(); g.moveTo(sx(s, 150), 470); g.lineTo(sx(s, 420), 300); g.lineTo(sx(s, 470), 300); g.lineTo(sx(s, 210), 480); g.fill(); });
        num(g, '27', hex(t.main), 256, 250, 110); num(g, '27', hex(t.main), 768, 250, 110); },
      peak: t => ({ color: t.main }), frame: t => t.main },
    { id: 'flame', name: 'Hot Flames', desc: 'Gloss black helmet with flames licking back from the chin bar.', lens: 'gold',
      paint: t => g => { g.fillStyle = '#111215'; g.fillRect(0, 0, 1024, 512);
        both(s => { for (let i = 0; i < 7; i++) { const y0 = 470 - i * 30, len = 260 + i * 40 + (i % 2) * 60;
          const gr = g.createLinearGradient(sx(s, 60), 0, sx(s, 60 + len), 0); gr.addColorStop(0, '#ffd23a'); gr.addColorStop(0.35, '#ff7a1a'); gr.addColorStop(1, hex(t.main));
          g.fillStyle = gr; g.beginPath(); g.moveTo(sx(s, 40), y0 + 30); g.bezierCurveTo(sx(s, 140), y0 - 10, sx(s, len * 0.6), y0 + 40, sx(s, len), y0 - 40 - i * 6);
          g.bezierCurveTo(sx(s, len * 0.7), y0 + 10, sx(s, 160), y0 + 30, sx(s, 40), y0 + 60); g.fill(); } }); },
      peak: () => ({ color: 0x111215 }), frame: () => 0x111215 },
    { id: 'camo', name: 'Woodland Camo', desc: 'Camo-painted helmet for the forest, with a team-colored peak and goggles.', lens: 'smoke',
      paint: t => g => { g.fillStyle = '#5d6b3d'; g.fillRect(0, 0, 1024, 512);
        for (const c of ['#3f4a2a', '#7a6a45', '#22261a', '#6f7f48']) for (let i = 0; i < 40; i++) { g.fillStyle = c; g.beginPath(); const x = Math.random() * 1024, y = Math.random() * 512; g.moveTo(x, y);
          for (let k = 0; k < 7; k++) g.lineTo(x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 70); g.fill(); }
        g.fillStyle = hex(t.main); g.fillRect(0, 420, 1024, 18); },
      peak: t => ({ color: t.main }), frame: t => t.main, rough: 0.6 },
    { id: 'carbon', name: 'Carbon Pro', desc: 'Carbon-fiber weave with thin team pinstripes and a gold mirror lens.', lens: 'gold',
      paint: t => g => { carbon(g);
        g.fillStyle = hex(t.main); for (const o of [0, 14]) { g.fillRect(500 - o, 0, 5, 340); g.fillRect(519 + o, 0, 5, 340); }
        both(s => { g.fillRect(Math.min(sx(s, 120), sx(s, 460)), 380, 340, 6); g.fillRect(Math.min(sx(s, 120), sx(s, 420)), 396, 300, 6); }); },
      peak: () => ({ carbon: true }), frame: () => 0x16171a },
    { id: 'checker', name: 'Checkered Flag', desc: 'Team-colored helmet with a black-and-white checkered band over the top.', lens: 'smoke',
      paint: t => g => { g.fillStyle = hex(t.main); g.fillRect(0, 0, 1024, 512);
        for (let y = 120; y < 240; y += 30) for (let x = 0; x < 1024; x += 30) { g.fillStyle = ((x + y) / 30) % 2 ? '#111' : '#fff'; g.fillRect(x, y, 30, 30); }
        g.fillStyle = '#fff'; g.fillRect(0, 240, 1024, 8); g.fillRect(0, 112, 1024, 8); g.fillStyle = '#111'; g.fillRect(400, 380, 224, 132); },
      peak: () => ({ checker: true }), frame: () => 0x111111 },
    { id: 'number', name: 'Big Number', desc: 'Team helmet with a giant white number on each side and a white chin bar.', lens: 'blue',
      paint: t => g => { g.fillStyle = hex(t.main); g.fillRect(0, 0, 1024, 512);
        g.fillStyle = '#f4f5f7'; g.beginPath(); g.moveTo(340, 512); g.lineTo(390, 350); g.lineTo(634, 350); g.lineTo(684, 512); g.fill();
        g.fillStyle = hex(t.dark); g.fillRect(0, 300, 1024, 14);
        num(g, '7', '#fff', 300, 265, 150, hex(t.dark)); num(g, '7', '#fff', 724, 265, 150, hex(t.dark)); },
      peak: () => ({ color: 0xf4f5f7 }), frame: () => 0xf4f5f7 },
    { id: 'bolt', name: 'Lightning', desc: 'White helmet with jagged lightning bolts down each side.', lens: 'blue',
      paint: t => g => { g.fillStyle = '#f2f3f5'; g.fillRect(0, 0, 1024, 512);
        both(s => { g.fillStyle = hex(t.main); g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath();
          [[40, 60], [260, 120], [200, 170], [420, 250], [330, 270], [480, 420], [230, 260], [310, 240], [110, 160], [170, 140]].forEach(([x, y], i) => i ? g.lineTo(sx(s, x), y) : g.moveTo(sx(s, x), y));
          g.closePath(); g.fill(); g.stroke(); });
        g.fillStyle = '#15171b'; g.fillRect(420, 380, 184, 132); },
      peak: t => ({ color: t.main }), frame: () => 0x15171b },
    { id: 'split', name: 'Split Shadow', desc: 'Team color up front, black in the back, split by a slanted white stripe.', lens: 'smoke',
      paint: t => g => { g.fillStyle = '#121316'; g.fillRect(0, 0, 1024, 512); g.fillStyle = hex(t.main);
        g.beginPath(); g.moveTo(330, 0); g.lineTo(694, 0); g.lineTo(820, 512); g.lineTo(204, 512); g.fill();
        g.strokeStyle = '#f4f5f7'; g.lineWidth = 14; g.beginPath(); g.moveTo(330, 0); g.lineTo(204, 512); g.moveTo(694, 0); g.lineTo(820, 512); g.stroke(); },
      peak: () => ({ split: true }), frame: () => 0xf4f5f7 },
    { id: 'shark', name: 'Shark Bite', desc: 'Gray helmet with a shark mouth and teeth painted on the chin bar.', lens: 'red',
      paint: t => g => { g.fillStyle = '#7c8590'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#c9cfd6'; g.fillRect(0, 380, 1024, 132);
        g.fillStyle = '#3a0d12'; g.beginPath(); g.moveTo(330, 430); g.quadraticCurveTo(512, 520, 694, 430); g.quadraticCurveTo(512, 470, 330, 430); g.fill();
        g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const x = 350 + i * 28, y = 440 + Math.sin((i / 11) * Math.PI) * 30; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 14, y - 6); g.lineTo(x + 7, y + 14); g.fill(); }
        both(s => { g.fillStyle = '#111'; g.beginPath(); g.ellipse(sx(s, 150), 330, 16, 10, 0, 0, 7); g.fill(); });
        g.fillStyle = hex(t.main); g.fillRect(0, 0, 1024, 60); },
      peak: t => ({ color: t.main }), frame: () => 0x2a2e34 },
    { id: 'metal', name: 'Metallic Rush', desc: 'Shiny metallic team-color paint with black tribal swooshes.', lens: 'smoke',
      paint: t => g => { g.fillStyle = hex(t.main); g.fillRect(0, 0, 1024, 512);
        both(s => { g.fillStyle = '#0f1013'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(sx(s, 60 + i * 40), 470 - i * 50);
          g.bezierCurveTo(sx(s, 200 + i * 60), 200 - i * 40, sx(s, 380), 260 - i * 30, sx(s, 470 - i * 20), 120 - i * 30);
          g.bezierCurveTo(sx(s, 360), 300 - i * 30, sx(s, 230 + i * 40), 260 - i * 30, sx(s, 90 + i * 40), 490 - i * 50); g.fill(); } }); },
      peak: () => ({ color: 0x0f1013 }), frame: () => 0x0f1013, metal: 0.55 },
  ];

  function peakMaterial(spec, t) {
    if (spec.carbon) return paint(wrap(carbon), { side: DS });
    if (spec.checker) return paint(wrap(g => { for (let y = 0; y < 512; y += 64) for (let x = 0; x < 1024; x += 64) { g.fillStyle = ((x + y) / 64) % 2 ? '#111' : '#fff'; g.fillRect(x, y, 64, 64); } }), { side: DS });
    if (spec.split) return paint(wrap(g => { g.fillStyle = hex(t.main); g.fillRect(0, 0, 512, 512); g.fillStyle = '#121316'; g.fillRect(512, 0, 512, 512); g.fillStyle = '#fff'; g.fillRect(500, 0, 24, 512); }), { side: DS });
    return new THREE.MeshPhysicalMaterial({ color: spec.color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, side: DS });
  }

  function buildHelmet(head, id, t) {
    const D = DESIGNS.find(d => d.id === id) || DESIGNS[0], g = new THREE.Group();
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
    const v = new THREE.Vector3(), v2 = new THREE.Vector3();
    add(shellGeo(0), paint(wrap(D.paint(t)), { roughness: D.rough ?? 0.32, metalness: D.metal ?? 0.05 }));
    add(shellGeo(-0.014), std(0x141518, 0.9, 0, { side: THREE.BackSide }));              // padded inside
    // rubber trim around the bottom edge
    const edge = []; for (let i = 0; i < 96; i++) { const a = i / 96 * TAU; edge.push(shellPoint(a, bottomT(a), -0.004, new THREE.Vector3())); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 160, 0.008, 8, true), std(0x111214, 0.8));
    // chin bar vents: a dark grill on the front of the beak + small side vents
    const grill = wrap(x => { x.fillStyle = '#1a1b1e'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#000'; for (let i = 0; i < 9; i++) x.fillRect(80 + i * 100, 90, 55, 330); });
    add(patchGeo(0.3, -0.125, -0.065, 0.003), std(0xffffff, 0.6, 0.2, { map: grill }));
    for (const s of [-1, 1]) add(patchGeo(0.1, -0.1, -0.075, 0.003, FRONT + s * 0.62, 12, 6), std(0x0a0a0b, 0.7));
    for (const s of [-1, 1]) add(patchGeo(0.07, 0.15, 0.13, 0.004, FRONT + s * 0.22, 10, 6), std(0x0a0a0b, 0.6));   // forehead vents
    // ---- peak (the long visor on top) ----
    const pk = Object.assign(peakMaterial(D.peak(t), t), { roughness: 0.42, specularIntensity: 0.12, clearcoat: 0, envMapIntensity: 0.5 }), NU = 40, NV = 14, fwd = new THREE.Vector3(0, 0, -1);   // satin, so the flat peak doesn't glare white
    // the peak sticks straight out (a tiny bit down) and its sides sweep back and blend into the helmet
    const peakBaseY = sv => 0.1 + 0.03 * sv * sv;                 // attaches higher at the sides
    const peakGeo = gridSurface(NU, NV, (u, l, out) => {
      const s = u * 2 - 1, a = FRONT + s * 1.0;
      shellPoint(a, Math.acos(clamp(peakBaseY(s) / (RY + 0.002), -1, 1)), 0.002, v);
      const dir = v2.set(Math.sin(a), 0, Math.cos(a)).lerp(fwd, 0.45).normalize();
      const L = 0.13 * Math.pow(Math.max(0, 1 - s * s), 0.55);       // longest in the middle, zero at the sides
      out.copy(v).addScaledVector(dir, L * l); out.y += (-0.05 * L / 0.13 + 0.006 * (1 - s * s)) * l;   // straight, slightly down, arched like the helmet
      return { p: out.clone() };
    });
    add(peakGeo, pk);
    const P = peakGeo.attributes.position, lip = [];
    for (let i = 0; i <= NU; i++) { const k = NV * (NU + 1) + i; lip.push(new THREE.Vector3(P.getX(k), P.getY(k), P.getZ(k))); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 80, 0.0065, 8, false), pk);     // thick front edge
    for (const sd of [-1, 1]) {                                        // two screws holding the peak on
      const k = 3 * (NU + 1) + Math.round((0.5 + sd * 0.3) * NU);
      const scr = add(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 14), std(0x9aa0a8, 0.3, 0.9));
      scr.position.set(P.getX(k), P.getY(k) + 0.003, P.getZ(k)); }
    // ---- goggles in the eye opening ----
    const lens = LENS[D.lens](), frameMat = std(D.frame(t), 0.45);
    const band = (inflate, halfA, hh, NU2 = 64, NV2 = 16, keepFn = null) => gridSurface(NU2, NV2, (u, s, out) => {
      const a = FRONT - halfA + u * 2 * halfA, y = PORT.y + hh - s * 2 * hh;
      shellPoint(a, Math.acos(clamp(y / (RY + inflate), -1, 1)), inflate, out);
      return { p: out.clone(), keep: keepFn ? keepFn(a, y) : true };
    });
    // goggle frame: a smooth rounded-rectangle ring with real thickness (front face + inner and outer walls)
    const se = (ph, A, H) => { const c = Math.cos(ph), s = Math.sin(ph); return [A * Math.sign(c) * Math.sqrt(Math.abs(c)), H * Math.sign(s) * Math.sqrt(Math.abs(s))]; };
    const ring = (A0, H0, i0, A1, H1, i1) => gridSurface(160, 3, (u, s, out) => {
      const ph = u * TAU, [x0, y0] = se(ph, A0, H0), [x1, y1] = se(ph, A1, H1);
      const a = FRONT + x0 + (x1 - x0) * s, y = PORT.y + y0 + (y1 - y0) * s, inf = i0 + (i1 - i0) * s;
      shellPoint(a, Math.acos(clamp(y / (RY + inf), -1, 1)), inf, out); return { p: out.clone() };
    });
    frameMat.side = DS;
    add(ring(0.885, 0.04, 0.028, 1.05, 0.06, 0.026), frameMat);          // front face
    add(ring(1.05, 0.06, 0.026, 1.06, 0.062, 0.004), frameMat);          // outer wall down to the helmet
    add(ring(0.885, 0.04, 0.019, 0.885, 0.04, 0.028), frameMat);         // inner wall down to the lens
    add(band(0.019, 0.93, 0.045), lens);                                                         // lens
    add(band(0.004, 1.0, 0.054), std(0x0b0b0c, 0.95));                                           // foam behind the goggles
    // goggle strap around the back of the helmet
    const sc = D.frame(t) === 0xf4f5f7 ? t.main : D.frame(t);
    const strapTex = wrap(x => { x.fillStyle = hex(sc); x.fillRect(0, 0, 1024, 512); x.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 12; i++) x.fillRect(i * 86 + 20, 200, 50, 112); });
    add(gridSurface(96, 4, (u, s, out) => { const a = FRONT + 1.0 + u * (TAU - 2.0), y = PORT.y + 0.017 - s * 0.034;
      shellPoint(a, Math.acos(clamp(y / (RY + 0.007), -1, 1)), 0.007, out); return { p: out.clone() }; }), std(0xffffff, 0.8, 0, { map: strapTex }));
    for (const s of [-1, 1]) { shellPoint(FRONT + s * 1.02, Math.acos(PORT.y / RY), 0.02, v);    // strap clips
      const clip = add(new THREE.BoxGeometry(0.022, 0.045, 0.03), frameMat); clip.position.copy(v); clip.lookAt(C.x, v.y, C.z); }
    head.add(g); return g;
  }
  window.HELMETS = { STYLES: DESIGNS, buildHelmet };
})();
