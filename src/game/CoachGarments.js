// Giacche modellate dell'allenatore in panchina (window.HIL_COACH_GARMENTS).
// Forme da src/game/CoachGarmentModels.js (giacca da completo e giacca della tuta, posa ad A, davanti +Z),
// texture in assets/textures/coach/ (solo luminanza: il colore lo mette questo modulo).
// Il capo è adattato al busto dello staff (createBenchStaffMember: bodyPivot, perni delle braccia a y 0.56):
// scala dalla lunghezza spalla-orlo, spalle alla larghezza del capo, manica allungata fino al polso, colletto
// stretto attorno al collo; pelle su tre ossa (busto, braccio sinistro, braccio destro), così le animazioni
// dello staff (rotazioni dei perni delle braccia) muovono le maniche.
// Tre vestiti: 'suit' (completo, camicia e cravatta), 'track' (tuta nei colori della squadra con lo stemma
// sul petto), 'hoodie' (felpa con la zip e il cappuccio sulla forma della tuta, stemma sul petto).
(function () {
    'use strict';
    const DATA = window.HIL_COACH_GARMENT_DATA;
    const TEX_DIR = 'assets/textures/coach/';
    // spalla dello staff nel bodyPivot e lunghezza del braccio fino al polso (la mano è a -0.45 sul perno)
    const SY = 0.56, WRIST = 0.45;
    const STYLE = {
        suit: { geo: 'suit', len: 0.74, neckFit: 0.07, headUp: 0.142, rough: 0.72 },
        track: { geo: 'track', len: 0.64, neckFit: 0.068, headUp: 0.118, rough: 0.5 },
        hoodie: { geo: 'track', len: 0.66, neckFit: 0.068, headUp: 0.118, rough: 0.85 }
    };
    const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };

    function decode(key) {
        const d = DATA[key], q = b64(d.pos, Int16Array), uq = b64(d.uv, Uint16Array);
        const [lo, hi] = d.range, n = q.length / 3, pos = new Float32Array(q.length), uv = new Float32Array(uq.length);
        for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) pos[i * 3 + a] = lo[a] + (q[i * 3 + a] + 32768) / 65535 * (hi[a] - lo[a]);
        for (let i = 0; i < uq.length; i++) uv[i] = uq[i] / 65535;
        return { pos, uv, index: b64(d.index, Uint16Array) };
    }

    // forma del capo: busto all'orlo, asse della manica (PCA), spalla, polsino, anello del collo
    function analyze(pos) {
        const n = pos.length / 3; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = y1 - y0;
        // centrato, davanti verso -Z (mezzo giro attorno a Y)
        const P = new Float32Array(pos.length);
        for (let i = 0; i < n; i++) { P[i * 3] = -(pos[i * 3] - cx); P[i * 3 + 1] = pos[i * 3 + 1] - y0; P[i * 3 + 2] = -(pos[i * 3 + 2] - cz); }
        let wt = 0; for (let i = 0; i < n; i++) if (P[i * 3 + 1] < 0.07 * H) wt = Math.max(wt, Math.abs(P[i * 3]));
        const S = [];
        for (let i = 0; i < n; i++) if (P[i * 3] > wt * 1.2 && P[i * 3 + 1] > 0.12 * H) S.push(i);
        let mx = 0, my = 0, mz = 0; S.forEach(i => { mx += P[i * 3]; my += P[i * 3 + 1]; mz += P[i * 3 + 2]; }); mx /= S.length; my /= S.length; mz /= S.length;
        let sxx = 0, sxy = 0, syy = 0; S.forEach(i => { const dx = P[i * 3] - mx, dy = P[i * 3 + 1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; });
        const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy); let dx = Math.cos(ang), dy = Math.sin(ang); if (dx < 0) { dx = -dx; dy = -dy; }
        let tmax = -1e9; S.forEach(i => { tmax = Math.max(tmax, (P[i * 3] - mx) * dx + (P[i * 3 + 1] - my) * dy); });
        const ts = (wt * 1.02 - mx) / dx;
        const sh = [mx + dx * ts, my + dy * ts, mz];
        let rc = 0, nc = 0; S.forEach(i => { const t = (P[i * 3] - mx) * dx + (P[i * 3 + 1] - my) * dy; if (t > tmax - 0.03 * H) { const px = mx + dx * t, py = my + dy * t; rc += Math.hypot(P[i * 3] - px, P[i * 3 + 1] - py, P[i * 3 + 2] - mz); nc++; } }); rc /= Math.max(1, nc);
        let ny = -1e9; for (let i = 0; i < n; i++) ny = Math.max(ny, P[i * 3 + 1]);
        let nr = 0, nn = 0, nzc = 0; for (let i = 0; i < n; i++) if (P[i * 3 + 1] > ny - 0.03 * H) { nr += Math.hypot(P[i * 3], P[i * 3 + 2]); nzc += P[i * 3 + 2]; nn++; } nr /= nn; nzc /= nn;
        return { P, n, axis: [dx, dy], sh, sleeveLen: tmax - ts, rc, neckY: ny, neckR: nr, neckZ: nzc, angle: Math.atan2(dx, -dy) };
    }

    // appartenenza alla manica (0..1) e parametro lungo il braccio
    function armOf(x, y, z, sx, dx, dy, R0, L) {
        const sd = x < 0 ? -1 : 1, ax = sd * dx;
        const vx = x - sd * sx, vy = y - SY;
        const t = vx * ax + vy * dy;
        const px = vx - t * ax, py = vy - t * dy, perp = Math.hypot(px, py, z);
        // verso il polsino il raggio di cattura si allarga (niente schegge rimaste al busto)
        const wide = L ? ss(0.45 * L, 0.7 * L, t) * 0.05 : 0;
        return { t, sd, ax, m: ss(-0.05, 0.05, t) * (1 - ss(R0 + wide, R0 + 0.035 + wide, perp)) };
    }

    // posizioni nel bodyPivot dello staff, pesi e misure per testa, collo, mani e cravatta (una volta per capo)
    const fitCache = {};
    function fitted(styleKey) {
        const st = STYLE[styleKey], key = st.geo + '_' + st.len;
        if (fitCache[key]) return fitCache[key];
        const G = decode(st.geo), A = analyze(G.pos);
        const k = st.len / A.sh[1], n = A.n, P = new Float32Array(A.P.length);
        const [dx, dy] = A.axis, L = A.sleeveLen * k, want = WRIST + 0.035;
        const sx = A.sh[0] * k, R0 = Math.max(0.07, A.rc * k * 1.9);
        for (let i = 0; i < n; i++) {
            let x = A.P[i * 3] * k, y = (A.P[i * 3 + 1] - A.sh[1]) * k + SY;
            const z = (A.P[i * 3 + 2] - A.sh[2]) * k;
            const q = armOf(x, y, z, sx, dx, dy, R0, L);
            if (q.t > 0 && q.m > 0) { const s = Math.min(1, q.t / 0.08) * q.m, d = q.t * (want / L - 1) * s; x += q.ax * d; y += dy * d; }
            P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
        }
        const neckY = (A.neckY - A.sh[1]) * k + SY, neckZ = (A.neckZ - A.sh[2]) * k, neckR = A.neckR * k;
        // colletto stretto attorno al collo
        for (let i = 0; i < n; i++) {
            const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], r = Math.hypot(x, z - neckZ);
            if (r > neckR * 1.7 || neckR <= st.neckFit) continue;
            const t = ss(neckY - 0.07, neckY + 0.01, y) * (1 - ss(neckR * 1.25, neckR * 1.7, r));
            const f = 1 + t * (st.neckFit / neckR - 1);
            P[i * 3] = x * f; P[i * 3 + 2] = neckZ + (z - neckZ) * f;
        }
        // centro del busto (fronte-retro a metà petto), schiena per il cappuccio, petto per la cravatta
        let c0 = 1, c1 = -1, back = -1, tieZ = 0;
        for (let i = 0; i < n; i++) {
            const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
            if (Math.abs(x) < 0.04 && Math.abs(y - (neckY - 0.15)) < 0.03) { c0 = Math.min(c0, z); c1 = Math.max(c1, z); }
            if (Math.abs(x) < 0.05 && y > neckY - 0.16 && y < neckY - 0.05) back = Math.max(back, z);
            if (Math.abs(x) < 0.012 && y < neckY - 0.06 && y > neckY - 0.3) tieZ = Math.min(tieZ, z);
        }
        // pesi: 0 busto, 1 braccio sinistro, 2 braccio destro
        const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
            const q = armOf(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], sx, dx, dy, R0 * 1.05, want);
            SI[i * 4 + 1] = q.sd < 0 ? 1 : 2;
            SW[i * 4] = 1 - q.m; SW[i * 4 + 1] = q.m;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
        g.setIndex(new THREE.BufferAttribute(G.index, 1));
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
        g.computeVertexNormals();
        // le braccia si muovono: sfera ampia attorno al busto (niente sparizioni ai bordi dello schermo)
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.3, 0), 0.95);
        return (fitCache[key] = { geo: g, angle: A.angle, sx, neckY, cz: (c0 + c1) / 2 + 0.015, back, tieZ, rc: A.rc * k });
    }

    // ---------- texture: luminanza del capo -> colori; stemma della squadra sul petto della tuta e della felpa
    const imgCache = {}, texCache = {}, normalCache = {};
    function image(src) {
        if (imgCache[src]) return imgCache[src];
        const img = new Image();
        img.src = src;
        return (imgCache[src] = img);
    }
    const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
    const SIZE = 1024;
    // stemma sul petto sinistro (UV, al posto del logo originale, un po' più verso la zip per stare tutto
    // sul pannello davanti): in quella zona la texture è capovolta in verticale, non specchiata
    const CREST = { u: 0.668, v: 0.365, size: 0.068 };
    function colorTexture(styleKey, colors, logoSrc) {
        const key = [styleKey, colors.col, colors.col2, colors.tie, logoSrc || ''].join('|');
        if (texCache[key]) return texCache[key];
        const c = document.createElement('canvas');
        c.width = c.height = SIZE;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#' + colors.col.toString(16).padStart(6, '0');
        ctx.fillRect(0, 0, SIZE, SIZE);
        const tex = new THREE.CanvasTexture(c);
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        const base = image(TEX_DIR + STYLE[styleKey].geo + '_base.jpg');
        const logo = logoSrc && styleKey !== 'suit' ? image(logoSrc) : null;
        const C1 = rgb(colors.col), C2 = rgb(colors.col2 != null ? colors.col2 : 0xf4f4f5);
        const paint = () => {
            ctx.drawImage(base, 0, 0, SIZE, SIZE);
            const id = ctx.getImageData(0, 0, SIZE, SIZE), d = id.data;
            for (let i = 0; i < d.length; i += 4) {
                const l = d[i] / 255;
                let o;
                if (styleKey === 'suit') o = l > 0.45 ? mul(C2, 0.55 + 0.5 * l) : mul(C1, 0.75 + 1.6 * l);   // camicia / giacca
                else if (styleKey === 'track') o = l > 0.74 ? mul(C2, 0.8 + 0.2 * l) : l > 0.22 ? mul(C1, 0.5 + 0.3 * l) : mul(C1, 0.9 + 1.4 * l);   // righe / fodera / tessuto
                else o = l > 0.74 ? mul(C1, 1.05) : l > 0.22 ? mul(C1, 0.55 + 0.3 * l) : mul(C1, 0.95 + 1.2 * l);   // felpa: niente righe
                d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
            }
            ctx.putImageData(id, 0, 0);
            if (styleKey === 'hoodie') hoodieFront(ctx);
            tex.needsUpdate = true;
            if (logo) whenReady(logo, () => {
                const s = CREST.size * SIZE, k = Math.min(s / logo.naturalWidth, s / logo.naturalHeight);
                ctx.save();
                ctx.translate(CREST.u * SIZE, CREST.v * SIZE);
                ctx.scale(1, -1);
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(logo, -logo.naturalWidth * k / 2, -logo.naturalHeight * k / 2, logo.naturalWidth * k, logo.naturalHeight * k);
                ctx.restore();
                tex.needsUpdate = true;
            });
        };
        whenReady(base, paint);
        return (texCache[key] = tex);
    }
    // felpa chiusa: via la zip (stesso tessuto attorno) e tasca a marsupio sulla pancia. Nella texture il
    // davanti è capovolto: v piccola = orlo, v 0.42 = collo; la zip corre a u 0.625
    const ZIP = { u0: 0.592, u1: 0.648, v1: 0.47 };
    const POCKET = { u: 0.625, v0: 0.075, v1: 0.18, wBot: 0.075, wTop: 0.055, open: 0.025 };
    function hoodieFront(ctx) {
        const px = ctx.getImageData(Math.round(0.565 * SIZE), Math.round(0.25 * SIZE), 1, 1).data;
        const fab = `rgb(${px[0]},${px[1]},${px[2]})`;
        ctx.fillStyle = fab;
        ctx.fillRect(ZIP.u0 * SIZE, 0, (ZIP.u1 - ZIP.u0) * SIZE, ZIP.v1 * SIZE);
        const X = u => u * SIZE, Y = v => v * SIZE, P = POCKET;
        // tasca: orlo in basso (largo), aperture laterali oblique, cucitura in alto
        ctx.beginPath();
        ctx.moveTo(X(P.u - P.wBot), Y(P.v0)); ctx.lineTo(X(P.u + P.wBot), Y(P.v0));
        ctx.lineTo(X(P.u + P.wBot), Y(P.v0 + P.open)); ctx.lineTo(X(P.u + P.wTop), Y(P.v1));
        ctx.lineTo(X(P.u - P.wTop), Y(P.v1)); ctx.lineTo(X(P.u - P.wBot), Y(P.v0 + P.open)); ctx.closePath();
        ctx.fillStyle = `rgb(${px[0] * 0.93 | 0},${px[1] * 0.93 | 0},${px[2] * 0.93 | 0})`;
        ctx.fill();
        ctx.lineWidth = SIZE * 0.0035;
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.stroke();
        // aperture delle mani più scure
        ctx.lineWidth = SIZE * 0.006;
        [[1, P.wBot, P.wTop], [-1, P.wBot, P.wTop]].forEach(([sd, wb, wt]) => {
            ctx.beginPath(); ctx.moveTo(X(P.u + sd * wb), Y(P.v0 + P.open)); ctx.lineTo(X(P.u + sd * wt), Y(P.v1)); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
        });
    }
    function whenReady(img, fn) {
        if (img.complete && img.naturalWidth) fn();
        else img.addEventListener('load', fn, { once: true });
    }
    // mappa normale del capo; per la felpa senza la zip (tessuto piatto dove c'era)
    function normalTexture(styleKey) {
        if (normalCache[styleKey]) return normalCache[styleKey];
        const src = TEX_DIR + STYLE[styleKey].geo + '_normal.jpg';
        let t;
        if (styleKey === 'hoodie') {
            const c = document.createElement('canvas');
            c.width = c.height = SIZE;
            const ctx = c.getContext('2d');
            ctx.fillStyle = 'rgb(128,128,255)';
            ctx.fillRect(0, 0, SIZE, SIZE);
            t = new THREE.CanvasTexture(c);
            whenReady(image(src), () => {
                ctx.drawImage(image(src), 0, 0, SIZE, SIZE);
                ctx.fillStyle = 'rgb(128,128,255)';
                ctx.fillRect(ZIP.u0 * SIZE, 0, (ZIP.u1 - ZIP.u0) * SIZE, ZIP.v1 * SIZE);
                t.needsUpdate = true;
            });
        } else t = new THREE.TextureLoader().load(src);
        t.flipY = false;
        return (normalCache[styleKey] = t);
    }

    // ---------- vestizione di un allenatore già costruito (gambe, scarpe e pantaloni restano quelli di People.js)
    // s: { root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, skinMat }, style 'suit'|'track'|'hoodie',
    // colors: { col, col2, tie }, logoSrc: stemma della squadra
    function dressCoach(s, style, colors, logoSrc) {
        if (!DATA || !STYLE[style]) return null;
        const st = STYLE[style], F = fitted(style);
        const { root, bodyPivot, headGroup } = s;
        const arms = [s.leftArmPivot, s.rightArmPivot];
        const B = root.userData.bodyParts || {};
        // via busto, maniche e collo del corpo semplice (restano le mani, ingrandite sul polsino)
        if (B.torso) B.torso.visible = false;
        (B.sleeves || []).forEach(sl => { sl.mesh.visible = false; });
        bodyPivot.children.forEach(c => { if (c.isMesh && c.material === s.skinMat) c.visible = false; });
        const hs = Math.max(1.15, Math.min(1.55, F.rc / 0.05));
        arms.forEach(a => a.children.forEach(c => {
            if (c.isMesh && c.userData.isHand) c.scale.setScalar(hs);
            else if (c.isMesh && !c.isSkinnedMesh) c.visible = false;
        }));
        // gambe un filo più vicine e sottili, sotto una giacca senza imbottiture; bacino nel colore dei pantaloni
        (B.legs || []).forEach(({ mesh }) => { mesh.position.x *= 0.8; mesh.scale.x *= 0.92; mesh.scale.z *= 0.92; });
        const legMat = B.legs && B.legs[0] && B.legs[0].mesh.material;
        if (legMat) {
            const pg = new THREE.CylinderGeometry(0.15, 0.185, 0.18, 20);
            const puv = pg.attributes.uv; for (let i = 0; i < puv.count; i++) puv.setXY(i, 0.25, 0.6);
            const pelvis = new THREE.Mesh(pg, legMat);
            pelvis.scale.set(0.9, 1, 0.8);
            pelvis.position.y = bodyPivot.position.y;
            root.add(pelvis);
        }
        // capo con la pelle: legato con le braccia lungo la manica (posa ad A), poi le braccia tornano com'erano
        const mat = new THREE.MeshStandardMaterial({ map: colorTexture(style, colors, logoSrc), normalMap: normalTexture(style), roughness: st.rough });
        arms.forEach((a, i) => { a.position.x = (i ? 1 : -1) * F.sx; a.position.y = SY; });
        const saved = arms.map(a => a.rotation.clone());
        arms[0].rotation.set(0, 0, -F.angle); arms[1].rotation.set(0, 0, F.angle);
        const bones = [bodyPivot, arms[0], arms[1]].map(p => { const b = new THREE.Bone(); p.add(b); return b; });
        const mesh = new THREE.SkinnedMesh(F.geo, mat);
        mesh.castShadow = true;
        bodyPivot.add(mesh);
        root.updateMatrixWorld(true);
        mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
        arms.forEach((a, i) => a.rotation.copy(saved[i]));
        // collo pieno che riempie il colletto, testa centrata sopra e alzata sul colletto di questo capo
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.064 * 0.88, 0.064 * 1.05, 0.3, 16), s.skinMat);
        neck.position.set(0, F.neckY + 0.04, F.cz + 0.012);
        bodyPivot.add(neck);
        headGroup.position.set(0, F.neckY + st.headUp, 0);
        root.updateMatrixWorld(true);
        const hc = new THREE.Box3().setFromObject(headGroup).getCenter(new THREE.Vector3());
        bodyPivot.worldToLocal(hc);
        headGroup.position.z = F.cz - hc.z - 0.01;
        if (style === 'suit' && colors.tie != null) {
            // cravatta sul petto della camicia: nodo sotto il colletto, pala fino a metà busto
            const sh = new THREE.Shape();
            sh.moveTo(-0.018, 0); sh.lineTo(0.018, 0); sh.lineTo(0.012, -0.03); sh.lineTo(0.034, -0.27);
            sh.lineTo(0, -0.3); sh.lineTo(-0.034, -0.27); sh.lineTo(-0.012, -0.03); sh.closePath();
            const tie = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: colors.tie, roughness: 0.45 }));
            tie.position.set(0, F.neckY - 0.035, F.tieZ - 0.012);
            tie.rotation.x = 0.1;
            bodyPivot.add(tie);
        }
        if (style !== 'suit') {
            // maglietta bianca sotto la zip: riempie lo scollo tra collo e colletto, con il girocollo a coste
            const tee = new THREE.MeshStandardMaterial({ color: 0xf1f1ef, roughness: 0.9 });
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.09, 0.2, 18, 1, true), tee);
            body.position.set(0, F.neckY - 0.13, F.cz + 0.004);
            const rib = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.006, 6, 24), tee);
            rib.rotation.x = Math.PI / 2;
            rib.position.set(0, F.neckY - 0.035, F.cz + 0.004);
            bodyPivot.add(body, rib);
        }
        if (style === 'hoodie') {
            // cappuccio ripiegato sulla schiena, sotto il colletto (davanti non si vede)
            const hm = new THREE.MeshStandardMaterial({ color: new THREE.Color(colors.col).multiplyScalar(0.8), roughness: 0.9 });
            const flap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hm);
            flap.rotation.x = Math.PI + 0.2;            // cupola rovesciata: il cappuccio pende con la punta in basso
            flap.scale.set(0.13, 0.17, 0.05);
            flap.position.set(0, F.neckY - 0.14, F.back + 0.012);
            bodyPivot.add(flap);
        }
        return { mesh, neckY: F.neckY };
    }

    window.HIL_COACH_GARMENTS = {
        styles: Object.keys(STYLE),
        dressCoach,
        credits: (DATA && DATA.credits) || []
    };
})();
