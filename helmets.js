// =====================================================================
//  HELMETS: 10 realistic paintball masks / helmets
//  Each one is built inside a "head" group. The face looks toward -z
//  and the middle of the head is at about (0, 0.165, 0.02).
// =====================================================================
(function () {
  const ZS = 1.12, CY = 0.165, CZ = 0.02, TAU = Math.PI * 2, FRONT = Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DS = THREE.DoubleSide;
  const std = (color, roughness = 0.5, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: DS, ...x });
  const gloss = (color, roughness = 0.28, x = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, side: DS, ...x });
  const phys = x => new THREE.MeshPhysicalMaterial({ side: DS, ...x });

  // ---------- lenses (the shiny ones are mirror-coated, some shimmer like oil on water) ----------
  const LENS = {
    chrome:  () => phys({ color: 0xeef2f8, metalness: 1, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6 }),
    gold:    () => phys({ color: 0xffb020, metalness: 1, roughness: 0.04, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 520], envMapIntensity: 2.4 }),
    ice:     () => phys({ color: 0x78b8ff, metalness: 1, roughness: 0.04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [120, 420], envMapIntensity: 2.4 }),
    slick:   () => phys({ color: 0xd080ff, metalness: 1, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 2.2, iridescenceThicknessRange: [300, 900], envMapIntensity: 2.6 }),
    emerald: () => phys({ color: 0x35e8a0, metalness: 1, roughness: 0.04, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.6, envMapIntensity: 2.4 }),
    fire:    () => phys({ color: 0xff5a1f, metalness: 1, roughness: 0.04, clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.8, iridescenceThicknessRange: [350, 650], envMapIntensity: 2.4 }),
    smoke:   () => phys({ color: 0x0c0f14, metalness: 0.75, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2 }),
    clear:   () => phys({ color: 0xd6e8f4, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6 }),
    amber:   () => phys({ color: 0xe0a030, metalness: 0.5, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.85, envMapIntensity: 2 }),
    shield:  () => phys({ color: 0xcfe4f2, roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.4 }),
  };

  // ---------- shape helpers ----------
  // A curved piece of a ball shape between two heights, centered around direction "at" (π = straight ahead)
  function sphereBand(R, yTop, yBot, arc = TAU, at = FRONT) {
    const t0 = Math.acos(clamp(yTop / R, -1, 1)), t1 = Math.acos(clamp(yBot / R, -1, 1));
    return new THREE.SphereGeometry(R, Math.max(10, Math.round(72 * arc / TAU)), 12, at + Math.PI / 2 - arc / 2, arc, t0, t1 - t0);
  }
  function maker(g) {
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const shell = (R, yT, yB, arc, mat, at = FRONT) => { const m = add(sphereBand(R, yT, yB, arc, at), mat, 0, CY, CZ); m.scale.z = ZS; return m; };
    const cone = (rT, rB, yT, yB, arc, mat, at = FRONT, closed = false) => {
      const m = add(new THREE.CylinderGeometry(rT, rB, Math.max(0.001, yT - yB), Math.max(12, Math.round(64 * arc / TAU)), 1, !closed, at - arc / 2, arc), mat, 0, CY + (yT + yB) / 2, CZ);
      m.scale.z = ZS; return m; };
    const surf = (at, r, y) => new THREE.Vector3(r * Math.sin(at), CY + y, CZ + r * Math.cos(at) * ZS);
    const onSurf = (geo, mat, at, r, y, tilt = 0, roll = 0) => { const p = surf(at, r, y), m = add(geo, mat, p.x, p.y, p.z); m.rotation.set(tilt, at, roll); return m; };
    return { add, shell, cone, surf, onSurf };
  }

  // Push the front of a curved piece forward into a smooth point (like a mask's nose)
  const fromFront = th => Math.abs(((th - FRONT + Math.PI * 3) % TAU) - Math.PI);
  const bulgeF = (th, k, p) => 1 + k * Math.pow(Math.max(0, Math.cos(fromFront(th))), p);
  function bulge(geo, k, p = 4) {
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), f = bulgeF(Math.atan2(x, z), k, p); P.setX(i, x * f); P.setZ(i, z * f); }
    geo.computeVertexNormals(); return geo;
  }
  const hr = (Rs, y) => Math.sqrt(Math.max(0, Rs * Rs - y * y)); // how wide a ball shape is at height y

  // The classic paintball mask: goggle frame + lens + visor + vented face guard + ear covers + strap
  function goggleMask(g, o) {
    const { add, shell, cone, surf } = maker(g);
    const R = o.R || 0.172, lt = o.lensTop ?? 0.05, lb = o.lensBot ?? -0.038, arc = o.lensArc || 2.4, fa = arc + 0.34;
    const ft = lt + 0.024, fb = lb - 0.02;                                           // frame top / bottom
    shell(R + 0.002, ft, lt - 0.004, fa, o.frame);                                   // goggle frame: top
    shell(R + 0.002, lb + 0.004, fb, fa, o.frame);                                   //               bottom
    for (const sd of [-1, 1]) shell(R + 0.002, lt, lb, (fa - arc) / 2 + 0.02, o.frame, FRONT + sd * (arc / 2 + (fa - arc) / 4 - 0.01)); // sides
    if (!o.seeThrough) shell(R - 0.006, ft, fb, fa, std(0x050608, 0.9));             // dark inside
    shell(R + 0.011, lt, lb, arc, o.lens);                                           // lens, a bit in front of the frame
    if (o.visor) { const v = o.visor, r0 = hr(R + 0.002, ft);                        // short brim over the lens
      const va = v.arc || fa - 0.5, d = v.depth * 0.7, prof = [[r0 - 0.004, ft - 0.006], [r0 + d, ft + 0.016], [r0 + d + 0.002, ft + 0.022], [r0 + d - 0.002, ft + 0.026], [r0 - 0.004, ft + 0.012]];
      const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), Math.round(64 * va / TAU), FRONT - va / 2, va); bulge(geo, 0.04, 3);
      const m = add(geo, v.mat, 0, CY, CZ); m.scale.z = ZS; }
    if (o.foam) cone(hr(R, ft) - 0.004, hr(R, ft) - 0.006, ft + 0.02, ft, fa, o.foam);
    let guardR = null;
    if (o.guard !== false) {
      const gb = o.guardBot ?? -0.15, rb = o.guardR ?? 0.118, ga = o.guardArc || 2.75, gt = fb + 0.004, rt = hr(R + 0.002, gt) + 0.002;
      const k = o.snout ? (o.snoutK ?? 0.3) : 0.1, prof = y => rb + (rt - rb) * Math.pow((y - gb) / (gt - gb), 0.45);
      const pts = [[rb * 0.45, gb - 0.012], [rb * 0.8, gb - 0.008], [rb, gb]];
      for (let i = 1; i <= 8; i++) { const y = gb + (gt - gb) * i / 8; pts.push([prof(y), y]); }
      const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), Math.round(64 * ga / TAU), FRONT - ga / 2, ga);
      bulge(geo, k, 6);
      const m = add(geo, o.shell, 0, CY, CZ); m.scale.z = ZS;
      guardR = (th, y) => prof(y) * bulgeF(th, k, 6);
      const put = (geo2, mat, th, y, out = 0.002, tilt = -0.3, roll = 0) => { const p = surf(th, guardR(th, y) + out, y), mm = add(geo2, mat, p.x, p.y, p.z);
        mm.rotation.order = 'YXZ'; mm.rotation.set(tilt, th, roll); return mm; };
      const dark = std(0x050506, 0.95);
      if (o.accent) { const sa = 0.22, g2 = new THREE.LatheGeometry(pts.slice(2).map(([r, y]) => new THREE.Vector2(r + 0.0025, y)), 12, FRONT - sa / 2, sa); bulge(g2, k, 6);
        const st = add(g2, o.accent, 0, CY, CZ); st.scale.z = ZS; }
      if (o.holes) for (const [a, y] of [[0.24, -0.075], [0.46, -0.07], [0.32, -0.112], [0.6, -0.1]]) for (const sd of [-1, 1]) {
        const h = put(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 16), dark, FRONT + sd * a, y); h.rotation.set(Math.PI / 2 - 0.3, FRONT + sd * a, 0, 'YXZ'); }
      else for (const [y, angs] of (o.vents || [[-0.062, [0.2, 0.3, 0.4]], [-0.09, [0.22, 0.32, 0.42]], [-0.118, [0.26, 0.36]]]))
        for (const a of angs) for (const sd of [-1, 1]) put(new THREE.BoxGeometry(0.022, 0.0075, 0.004), dark, FRONT + sd * a, y, 0.0005, -0.35, sd * (o.ventTilt ?? -0.4));
      if (o.cheek) { const ca = 0.5; for (const sd of [-1, 1]) { const g3 = new THREE.LatheGeometry(pts.slice(3, 8).map(([r, y]) => new THREE.Vector2(r + 0.002, y)), 8, FRONT + sd * 0.62 - ca / 2 * (sd > 0 ? 0 : 1), ca / 2); bulge(g3, k, 6);
        const c3 = add(g3, o.cheek, 0, CY, CZ); c3.scale.z = ZS; } }
    }
    if (o.ears !== false) for (const sd of [-1, 1]) {                                   // ear covers that hug the side of the head
      const at = sd * Math.PI / 2 + (sd > 0 ? -0.1 : 0.1), em = o.earMat || o.shell;
      const e = shell(R + 0.004, ft - 0.006, -0.085, o.earArc || 0.95, em, at); e.geometry.computeVertexNormals();
      const c = add(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 24), o.accent || o.frame, sd * (R + 0.008), CY - 0.022, CZ + 0.012); c.rotation.z = Math.PI / 2;
    }
    if (o.strap !== false) cone(0.154, 0.154, ft - 0.002, ft - 0.036, TAU - fa + 0.2, o.strap, 0);
    return { R, lt, lb, arc, guardR };
  }

  // ---------- the 10 styles ----------
  const STYLES = [
    { id: 'chrome', name: 'Chrome Pro', desc: 'Slim pro mask in team color with a mirror-chrome lens and a pointed vented nose.',
      build(g, t) { goggleMask(g, { shell: gloss(t.main), frame: gloss(0x16181c, 0.35), lens: LENS.chrome(), accent: std(0xf2f2f2, 0.4), cheek: std(0xf2f2f2, 0.4),
        visor: { mat: gloss(t.main), depth: 0.02 }, strap: std(t.dark, 0.8), snout: true, lensArc: 2.35, guardR: 0.11 }); } },
    { id: 'gold', name: 'Gold Rush', desc: 'Glossy black shell, team-colored visor and a shiny gold mirror lens.',
      build(g, t) { goggleMask(g, { shell: gloss(0x121316, 0.25), frame: gloss(0x121316, 0.25), lens: LENS.gold(), accent: gloss(t.main), cheek: gloss(t.main),
        visor: { mat: gloss(t.main), depth: 0.035 }, strap: std(0x111111, 0.8), snout: true }); } },
    { id: 'ice', name: 'Ice Storm', desc: 'White shell with a blue-purple mirror lens that shimmers as you turn.',
      build(g, t) { goggleMask(g, { shell: gloss(0xf2f4f7, 0.3), frame: gloss(0x1a1c22, 0.3), lens: LENS.ice(), accent: gloss(t.main), cheek: gloss(t.main),
        visor: { mat: gloss(0xf2f4f7, 0.3), depth: 0.026 }, strap: std(t.main, 0.8), snout: true, vents: [[-0.06, [0.3, 0.4, 0.5]], [-0.09, [0.34, 0.44]], [-0.118, [0.38]]] }); } },
    { id: 'slick', name: 'Rainbow Slick', desc: 'Carbon-black mask with a rainbow oil-slick mirror lens and team stripes.',
      build(g, t) {
        const carbon = gloss(0x1b1c20, 0.35);
        goggleMask(g, { shell: carbon, frame: gloss(t.main), lens: LENS.slick(), accent: gloss(t.main), cheek: gloss(t.light),
          visor: { mat: carbon, depth: 0.03 }, strap: std(t.dark, 0.8), snout: true, lensArc: 2.55 }); } },
    { id: 'rental', name: 'Classic Rental', desc: 'Big tough field mask with a clear lens (you can see their eyes) and round vent holes.',
      build(g, t) { goggleMask(g, { shell: std(0x1a1b1f, 0.75), frame: std(0x1a1b1f, 0.75), lens: LENS.clear(), accent: std(0x2a2b30, 0.7),
        visor: { mat: std(0x1a1b1f, 0.75), depth: 0.055 }, strap: std(0x0e0e0e, 0.9), holes: true, seeThrough: true, R: 0.178, lensTop: 0.045, lensBot: -0.045, guardR: 0.13, earR: 0.058 }); } },
    { id: 'moto', name: 'Moto Helmet', desc: 'Full glossy helmet like a dirt-bike rider, with a peak, chin bar and smoke-mirror goggles.',
      build(g, t) {
        const { add, shell, cone, onSurf } = maker(g);
        const sh = gloss(0xf4f5f7, 0.22), st = gloss(t.main, 0.22), dk = gloss(0x15171b, 0.3);
        shell(0.2, 0.2, -0.1, TAU - 1.75, sh, 0);                 // back + sides
        shell(0.2, 0.2, 0.062, 1.75, sh);                         // forehead
        shell(0.2025, 0.2, 0.02, 0.5, st, 0);                     // team stripe over the top
        cone(0.2, 0.15, -0.055, -0.165, 1.95, st);                // chin bar
        cone(0.15, 0.15, -0.16, -0.17, 1.95, st, FRONT, true);
        for (let i = -2; i <= 2; i++) onSurf(new THREE.BoxGeometry(0.012, 0.04, 0.012), std(0x050506, 0.9), FRONT + i * 0.16, 0.185, -0.105, -0.35);
        cone(hr(0.2, 0.128) + 0.002, hr(0.2, 0.128) + 0.065, 0.128, 0.098, 1.5, std(t.main, 0.55));      // peak, angled down like a dirt-bike helmet
        // goggles
        shell(0.208, 0.05, -0.04, 1.6, LENS.smoke());
        cone(0.214, 0.21, 0.062, 0.046, 1.8, dk); cone(0.21, 0.206, -0.038, -0.052, 1.8, dk);
        for (const s of [-1, 1]) onSurf(new THREE.BoxGeometry(0.03, 0.12, 0.04), dk, FRONT + s * 0.92, 0.2, 0.006);
        cone(0.208, 0.208, 0.03, -0.012, TAU - 2, std(t.main, 0.7), 0);                 // goggle strap
      } },
    { id: 'bubble', name: 'Bubble Visor', desc: 'Rounded helmet with one big wraparound mirror visor that covers the whole face.',
      build(g, t) {
        const { shell, cone, onSurf } = maker(g);
        const sh = gloss(0x23262d, 0.3), tr = gloss(t.main, 0.25);
        shell(0.19, 0.19, -0.13, TAU - 2.6, sh, 0);
        shell(0.19, 0.19, 0.08, 2.6, sh);
        shell(0.197, 0.08, -0.14, 2.6, LENS.fire());              // big visor
        cone(0.2, 0.198, 0.09, 0.074, 2.75, tr);                   // trim around the visor
        cone(hr(0.197, -0.135) + 0.004, hr(0.197, -0.148) + 0.004, -0.135, -0.148, 2.75, tr);
        for (const s of [-1, 1]) { const p = onSurf(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20), tr, FRONT + s * 1.42, 0.19, -0.02); p.rotation.order = 'YXZ'; p.rotation.set(Math.PI / 2, FRONT + s * 1.42, 0); }
        for (let i = 0; i < 4; i++) onSurf(new THREE.BoxGeometry(0.012, 0.008, 0.05), std(0x050506, 0.9), FRONT + (i - 1.5) * 0.13, hr(0.19, 0.15) + 0.003, 0.15, -0.9);
        shell(0.192, 0.19, 0.11, 0.35, tr, 0);
      } },
    { id: 'tactical', name: 'Tactical Bump Helmet', desc: 'Olive bump helmet with rails, a headset, smoke goggles and a mesh face guard.',
      build(g, t) {
        const { add, shell, cone, onSurf } = maker(g);
        const ol = std(0x4b5236, 0.7), dk = std(0x23261c, 0.75);
        goggleMask(g, { shell: std(0x2d3122, 0.8), frame: dk, lens: LENS.smoke(), visor: false, strap: std(0x2a2d20, 0.9), ears: false, guard: false, lensArc: 2.3, lensTop: 0.036, lensBot: -0.032 });
        const mesh = cone(0.178, 0.12, -0.048, -0.15, 2.5, std(0x111111, 0.9, 0, { wireframe: true })); mesh.scale.x = 1.01;
        cone(0.18, 0.175, -0.04, -0.052, 2.5, dk);
        shell(0.19, 0.19, 0.06, TAU, ol, 0);                       // helmet
        shell(0.19, 0.06, -0.035, 1.5, ol, 0);                     // back
        cone(hr(0.19, 0.066) + 0.004, hr(0.19, 0.054) + 0.004, 0.066, 0.054, TAU, dk, 0);               // rim
        for (const s of [-1, 1]) {
          const rail = add(new THREE.BoxGeometry(0.02, 0.025, 0.14), std(0x2f3326, 0.5, 0.4), s * (hr(0.19, 0.085) + 0.006), CY + 0.085, CZ + 0.02);
          const cup = add(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 28), dk, s * 0.178, CY - 0.012, CZ + 0.02); cup.rotation.z = Math.PI / 2;
          add(new THREE.CylinderGeometry(0.035, 0.035, 0.056, 20), ol, s * 0.182, CY - 0.012, CZ + 0.02).rotation.z = Math.PI / 2;
        }
        onSurf(new THREE.BoxGeometry(0.07, 0.04, 0.03), std(0x1a1a1a, 0.6), FRONT, hr(0.19, 0.11) + 0.01, 0.11, -0.5);  // night-vision mount
        onSurf(new THREE.BoxGeometry(0.06, 0.04, 0.01), std(t.main, 0.7), 0, hr(0.19, 0.1) + 0.004, 0.1, 0.5);           // team patch on the back
      } },
    { id: 'ninja', name: 'Ninja Wrap', desc: 'Super slim mask with an emerald mirror lens and a team headwrap with tails.',
      build(g, t) {
        const { add, shell } = maker(g);
        const wrapTex = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
          x.fillStyle = '#' + t.main.toString(16).padStart(6, '0'); x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff';
          for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { x.beginPath(); x.arc(i * 22 + (j % 2) * 11, j * 22 + 11, 3, 0, 7); x.fill(); } return c; })());
        wrapTex.encoding = THREE.sRGBEncoding; wrapTex.wrapS = wrapTex.wrapT = THREE.RepeatWrapping; wrapTex.repeat.set(3, 1);
        const wrap = std(0xffffff, 0.9, 0, { map: wrapTex });
        shell(0.155, 0.155, -0.02, TAU, wrap, 0);
        for (const s of [-1, 1]) { const tail = add(new THREE.PlaneGeometry(0.05, 0.2), wrap, s * 0.025, CY + 0.0, CZ + 0.17); tail.rotation.set(0.35, 0, s * 0.18); tail.geometry.translate(0, -0.08, 0); }
        goggleMask(g, { shell: gloss(0x15161a, 0.35), frame: gloss(0x15161a, 0.35), lens: LENS.emerald(), accent: gloss(t.main), visor: false, strap: std(0x111111, 0.8),
          lensArc: 2.2, lensTop: 0.034, lensBot: -0.034, guardR: 0.104, guardArc: 2.3, snout: true, earR: 0.042,
          vents: [[-0.06, [0.2, 0.3, 0.4, 0.5]], [-0.085, [0.24, 0.34, 0.44]], [-0.11, [0.28, 0.38]]] });
      } },
    { id: 'retro', name: 'Retro Shield', desc: 'Old-school 90s mask: thick foam, gold lens and a clear face shield over the front.',
      build(g, t) {
        const { cone } = maker(g);
        goggleMask(g, { shell: std(0x2a2b2f, 0.6), frame: std(0x18191c, 0.7), lens: LENS.amber(), foam: std(0x111111, 1), visor: { mat: std(t.main, 0.5), depth: 0.03 },
          strap: std(t.main, 0.85), lensTop: 0.045, lensBot: -0.045, guardR: 0.125, earR: 0.06, earMat: std(t.main, 0.5), vents: [[-0.075, [0.3, 0.45]], [-0.11, [0.35]]], ventTilt: 0 });
        cone(0.215, 0.165, 0.065, -0.16, 2.2, LENS.shield());       // face shield
        cone(0.218, 0.215, 0.07, 0.058, 2.25, std(0x18191c, 0.7));
      } },
  ];

  function buildHelmet(head, id, team) {
    const st = STYLES.find(s => s.id === id) || STYLES[0], g = new THREE.Group();
    st.build(g, team);
    head.add(g); return g;
  }
  window.HELMETS = { STYLES, buildHelmet, CY, CZ, ZS };
})();
