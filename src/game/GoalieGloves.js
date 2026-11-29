// --- src/game/GoalieGloves.js ---
// Guanti del portiere: guantone da presa (mano sinistra) e bloccatore (mano destra), modellati come quelli
// veri e bianchi come i gambali. Non hanno i colori della squadra: la grafica è una delle varianti di stile
// (STYLES: disegno + colore d'accento), scelta in modo stabile dal nome del portiere.
//  - guantone: sagoma con il pollice davanti, le dita lunghe dietro e la rete fra i due (laccio a "T"),
//    polsino rettangolare; la tasca (il palmo) guarda il lato +X del gomito, cioè il tiratore nella posa
//    di parata (vedi setSkaterHockeyReadyPose: avambraccio ruotato);
//  - bloccatore: tavola rettangolare leggermente curva sul dorso della mano (davanti, -Z), il guanto
//    sotto tiene la stecca.
// Sistema di riferimento: quello del gomito (elbowPivot) dei giocatori: avambraccio verso -Y, davanti -Z,
// mano a y -0,31. Script classico: usa THREE.
(function () {
    'use strict';

    // varianti di stile: base bianca (o nera), accento e disegno della grafica
    const STYLES = [
        { id: 'pro-red',      base: '#f5f6f8', accent: '#d42027', trim: '#1b1b1f', design: 'lines' },
        { id: 'pro-black',    base: '#f5f6f8', accent: '#1b1b1f', trim: '#1b1b1f', design: 'lines' },
        { id: 'chevron-navy', base: '#f5f6f8', accent: '#1d2f6b', trim: '#1d2f6b', design: 'chevron' },
        { id: 'split-red',    base: '#f5f6f8', accent: '#c8102e', trim: '#c8102e', design: 'split' },
        { id: 'retro-blue',   base: '#f5f6f8', accent: '#1f5fbf', trim: '#f5f6f8', design: 'retro' },
        { id: 'clean-white',  base: '#f5f6f8', accent: '#9aa1ab', trim: '#c9ced6', design: 'clean' },
        { id: 'stealth',      base: '#1c1d21', accent: '#e6e8ec', trim: '#e6e8ec', design: 'lines' }
    ];

    function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    // stile del portiere: stabile per nome (lo stesso portiere ha sempre gli stessi guanti)
    function pickStyle(name, clubId) {
        // la versione nera è rara, come nella realtà
        const h = hash('gloves|' + String(clubId || '') + '|' + String(name || ''));
        const i = h % 20 === 0 ? STYLES.length - 1 : h % (STYLES.length - 1);
        return STYLES[i];
    }
    function styleById(id) { return STYLES.find(s => s.id === id) || STYLES[0]; }

    // ------------------------------------------------------------------ sagome (metri)
    // guantone: x lungo la larghezza (pollice a x < 0), y dal polso (0) alla punta delle dita
    const TRAPPER_PTS = [
        [-0.075, 0.0], [0.075, 0.0], [0.118, 0.07], [0.145, 0.18], [0.152, 0.29], [0.135, 0.375],
        [0.085, 0.415], [0.035, 0.405], [0.0, 0.36], [-0.04, 0.345], [-0.085, 0.35], [-0.125, 0.325],
        [-0.15, 0.255], [-0.145, 0.15], [-0.115, 0.06]
    ];
    const TRAPPER_BOX = { x0: -0.17, x1: 0.17, y0: -0.13, y1: 0.43 };
    const CUFF = { x0: -0.1, x1: 0.1, y0: -0.13, y1: 0.03 };
    const BLOCKER = { w: 0.215, h: 0.37, r: 0.03 };
    // flessione del polso del guantone (Euler XYZ nel sistema del gomito), ricavata per la posa d'attesa del
    // portiere in index.html (setSkaterHockeyReadyPose): tasca verso il tiratore, dita in su e un po' in fuori
    const WRIST = [0.598, -0.939, -1.267];

    function trapperShape() {
        const s = new THREE.Shape();
        s.moveTo(TRAPPER_PTS[0][0], TRAPPER_PTS[0][1]);
        s.splineThru(TRAPPER_PTS.slice(1).concat([TRAPPER_PTS[0]]).map(p => new THREE.Vector2(p[0], p[1])));
        return s;
    }
    function roundRectShape(x0, y0, x1, y1, r) {
        const s = new THREE.Shape();
        s.moveTo(x0 + r, y0);
        s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
        s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
        s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
        s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
        return s;
    }
    function drawPath(ctx, pts, map) {
        ctx.beginPath();
        pts.forEach((p, i) => { const [x, y] = map(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.closePath();
    }

    // estrusione con le UV dalla sagoma (u, v nel riquadro box): facce e bordi prendono la stessa grafica
    function extrude(shape, depth, bevel, box, low) {
        const g = new THREE.ExtrudeGeometry(shape, {
            depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: low ? 1 : 3,
            curveSegments: low ? 6 : 14
        });
        g.translate(0, 0, -depth / 2);
        const pos = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
            uv.setXY(i, (pos.getX(i) - box.x0) / (box.x1 - box.x0), (pos.getY(i) - box.y0) / (box.y1 - box.y0));
        }
        g.computeVertexNormals();
        return g;
    }

    // suddivide i triangoli finché nessun lato supera maxEdge (le facce dell'estrusione hanno solo i vertici
    // del bordo: per incavare la tasca servono vertici anche all'interno)
    function tessellate(geo, maxEdge) {
        const g = geo.index ? geo.toNonIndexed() : geo;
        const P = g.attributes.position.array, U = g.attributes.uv.array;
        const outP = [], outU = [];
        const max2 = maxEdge * maxEdge;
        const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
        function split(a, b, c, ua, ub, uc, depth) {
            const ab = d2(a, b), bc = d2(b, c), ca = d2(c, a);
            const m = Math.max(ab, bc, ca);
            if (m <= max2 || depth > 8) { outP.push(...a, ...b, ...c); outU.push(...ua, ...ub, ...uc); return; }
            if (m === ab) { const p = mid(a, b), u = mid(ua, ub); split(a, p, c, ua, u, uc, depth + 1); split(p, b, c, u, ub, uc, depth + 1); }
            else if (m === bc) { const p = mid(b, c), u = mid(ub, uc); split(a, b, p, ua, ub, u, depth + 1); split(a, p, c, ua, u, uc, depth + 1); }
            else { const p = mid(c, a), u = mid(uc, ua); split(a, b, p, ua, ub, u, depth + 1); split(p, b, c, u, ub, uc, depth + 1); }
        }
        for (let t = 0; t < P.length / 9; t++) {
            const v = k => [P[t * 9 + k * 3], P[t * 9 + k * 3 + 1], P[t * 9 + k * 3 + 2]];
            const w = k => [U[t * 6 + k * 2], U[t * 6 + k * 2 + 1]];
            split(v(0), v(1), v(2), w(0), w(1), w(2), 0);
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(outU, 2));
        return out;
    }

    // ------------------------------------------------------------------ grafica
    const texCache = {};
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function finishTex(c) {
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = 4;
        if ('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
        return t;
    }

    // le facce viste dal tiratore (tasca del guantone, tavola del bloccatore) hanno la sagoma specchiata:
    // la grafica è simmetrica o non importa, le scritte vanno scritte al contrario per leggersi dritte
    function mirroredText(ctx, text, x, y) {
        ctx.save();
        ctx.translate(x, y); ctx.scale(-1, 1);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 0);
        ctx.restore();
    }

    function trapperTexture(style) {
        const key = 'trap_' + style.id;
        if (texCache[key]) return texCache[key];
        const S = 512, c = canvas(S, S), ctx = c.getContext('2d');
        const B = TRAPPER_BOX;
        const map = p => [(p[0] - B.x0) / (B.x1 - B.x0) * S, S - (p[1] - B.y0) / (B.y1 - B.y0) * S];
        ctx.fillStyle = style.base; ctx.fillRect(0, 0, S, S);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // grafica sul corpo del guanto
        ctx.save();
        drawPath(ctx, TRAPPER_PTS, map); ctx.clip();
        ctx.strokeStyle = style.accent; ctx.fillStyle = style.accent;
        if (style.design === 'lines') {
            // linee che seguono il dito lungo e il pollice (come nella foto)
            ctx.lineWidth = 9;
            [0, 1].forEach(k => {
                ctx.beginPath();
                const [ax, ay] = map([0.055 + k * 0.035, 0.03]), [bx, by] = map([0.07 + k * 0.03, 0.25]), [cx, cy] = map([0.06 + k * 0.025, 0.4]);
                ctx.moveTo(ax, ay); ctx.quadraticCurveTo(bx, by, cx, cy); ctx.stroke();
            });
            ctx.lineWidth = 7;
            ctx.beginPath();
            const [px, py] = map([-0.06, 0.03]), [qx, qy] = map([-0.12, 0.2]), [rx, ry] = map([-0.1, 0.33]);
            ctx.moveTo(px, py); ctx.quadraticCurveTo(qx, qy, rx, ry); ctx.stroke();
        } else if (style.design === 'chevron') {
            ctx.lineWidth = 16;
            [0.1, 0.19].forEach(y => {
                ctx.beginPath();
                const [ax, ay] = map([-0.16, y]), [bx, by] = map([0, y + 0.08]), [cx, cy] = map([0.16, y]);
                ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.stroke();
            });
        } else if (style.design === 'split') {
            ctx.beginPath();
            const a = map([0.17, 0.0]), b = map([0.17, 0.43]), d = map([0.07, 0.43]), e = map([0.02, 0.0]);
            ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); ctx.fill();
        } else if (style.design === 'retro') {
            ctx.lineWidth = 12;
            ctx.beginPath(); const r0 = map([0.0, 0.17]); ctx.arc(r0[0], r0[1], 120, 0, Math.PI * 2); ctx.stroke();
            ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(r0[0], r0[1], 98, 0, Math.PI * 2); ctx.stroke();
        } else {
            ctx.lineWidth = 4;
            ctx.beginPath(); const r0 = map([0.0, 0.17]); ctx.arc(r0[0], r0[1], 110, 0, Math.PI * 2); ctx.stroke();
        }
        // tasca: un po' più scura al centro (il palmo incavato)
        const pc = map([0.01, 0.2]);
        const gr = ctx.createRadialGradient(pc[0], pc[1], 10, pc[0], pc[1], 150);
        gr.addColorStop(0, 'rgba(0,0,0,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, S, S);
        // rete fra pollice e dita: laccio a "T" con la griglia di lacci
        const w0 = map([-0.085, 0.27]), w1 = map([0.03, 0.41]);
        ctx.fillStyle = 'rgba(20,20,24,0.88)';
        ctx.beginPath();
        const wp = [[-0.12, 0.31], [-0.085, 0.35], [-0.04, 0.345], [0.0, 0.36], [0.035, 0.405], [0.05, 0.33], [0.02, 0.27], [-0.05, 0.26]].map(map);
        wp.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = style.base === '#1c1d21' ? '#8a8f98' : '#f1f2f4'; ctx.lineWidth = 3;
        for (let x = w0[0]; x < w1[0]; x += 14) { ctx.beginPath(); ctx.moveTo(x, w0[1]); ctx.lineTo(x + 10, w1[1]); ctx.stroke(); }
        for (let y = w1[1]; y < w0[1]; y += 14) { ctx.beginPath(); ctx.moveTo(w0[0], y); ctx.lineTo(w1[0], y); ctx.stroke(); }
        ctx.restore();
        // bordo cucito lungo la sagoma
        ctx.strokeStyle = style.trim; ctx.lineWidth = 10;
        drawPath(ctx, TRAPPER_PTS, map); ctx.stroke();
        // polsino: fascia d'accento e marchio
        const c0 = map([CUFF.x0, CUFF.y1]), c1 = map([CUFF.x1, CUFF.y0]);
        ctx.fillStyle = style.base; ctx.fillRect(c0[0], c0[1], c1[0] - c0[0], c1[1] - c0[1]);
        ctx.fillStyle = style.accent; ctx.fillRect(c0[0], c0[1] + 22, c1[0] - c0[0], 16);
        ctx.fillStyle = style.trim; ctx.fillRect(c0[0], c1[1] - 10, c1[0] - c0[0], 10);
        ctx.fillStyle = style.design === 'clean' ? '#6b7280' : style.accent;
        // sul polsino la sagoma è capovolta (dita verso -Y) e vista dal palmo: le due cose si annullano
        ctx.font = '900 26px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('HIL', (c0[0] + c1[0]) / 2, c0[1] + 75);
        return (texCache[key] = finishTex(c));
    }

    function blockerTexture(style) {
        const key = 'block_' + style.id;
        if (texCache[key]) return texCache[key];
        const W = 256, H = 440, c = canvas(W, H), ctx = c.getContext('2d');
        ctx.fillStyle = style.base; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = style.accent; ctx.fillStyle = style.accent; ctx.lineCap = 'round';
        if (style.design === 'lines') {
            // due linee diagonali come nella foto
            ctx.lineWidth = 12;
            ctx.beginPath(); ctx.moveTo(30, H - 20); ctx.quadraticCurveTo(110, 200, 220, 30); ctx.stroke();
            ctx.lineWidth = 7;
            ctx.beginPath(); ctx.moveTo(70, H - 20); ctx.quadraticCurveTo(150, 230, 236, 90); ctx.stroke();
        } else if (style.design === 'chevron') {
            ctx.lineWidth = 22; ctx.lineJoin = 'miter';
            [150, 250].forEach(y => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W / 2, y - 70); ctx.lineTo(W, y); ctx.stroke(); });
        } else if (style.design === 'split') {
            ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * 0.55, H); ctx.lineTo(W * 0.8, 0); ctx.closePath(); ctx.fill();
        } else if (style.design === 'retro') {
            ctx.lineWidth = 12; ctx.strokeRect(28, 28, W - 56, H - 56);
            ctx.lineWidth = 5; ctx.strokeRect(46, 46, W - 92, H - 92);
        } else {
            ctx.lineWidth = 4; ctx.strokeRect(24, 24, W - 48, H - 48);
        }
        // bordo cucito e marchio in basso
        ctx.strokeStyle = style.trim; ctx.lineWidth = 12; ctx.strokeRect(6, 6, W - 12, H - 12);
        ctx.fillStyle = style.design === 'clean' ? '#6b7280' : style.accent;
        ctx.font = '900 34px Arial, sans-serif';
        mirroredText(ctx, 'HIL', W / 2, H - 60);
        return (texCache[key] = finishTex(c));
    }

    const matCache = {};
    function gearMaterial(tex, key) {
        if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.02 });
        return matCache[key];
    }
    // materiali del guanto della mano del bloccatore (base e accento dello stile)
    function handMaterials(style) {
        const key = 'hand_' + style.id;
        if (!matCache[key]) {
            matCache[key] = {
                glove: new THREE.MeshStandardMaterial({ color: new THREE.Color(style.base).getHex(), roughness: 0.55 }),
                trim: new THREE.MeshStandardMaterial({ color: new THREE.Color(style.accent).getHex(), roughness: 0.5 })
            };
        }
        return matCache[key];
    }

    const geoCache = {};
    // corpo del guantone: la sagoma estrusa diventa una conca. Pollice e dita si chiudono verso il palmo (+z)
    // e la tasca al centro del palmo è incavata; il dorso resta pieno
    function trapperBodyGeometry(low) {
        const g = tessellate(extrude(trapperShape(), 0.075, 0.022, TRAPPER_BOX, low), low ? 0.045 : 0.022);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i);
            let z = pos.getZ(i);
            z += 1.4 * x * x + 0.35 * Math.max(0, y - 0.22) * Math.max(0, y - 0.22);
            if (pos.getZ(i) > 0) {
                const d2 = Math.pow(x / 0.11, 2) + Math.pow((y - 0.21) / 0.14, 2);
                z -= 0.05 * Math.pow(Math.max(0, 1 - d2), 1.5);
            }
            pos.setZ(i, z);
        }
        smoothNormals(g);
        return g;
    }

    // normali lisciate su una geometria non indicizzata: media delle normali delle facce che toccano lo
    // stesso punto (gli smussi raccordano già facce e bordi, quindi niente spigoli da tenere vivi)
    function smoothNormals(g) {
        const P = g.attributes.position.array, n = P.length / 3;
        const acc = new Map(), keys = new Array(n);
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        for (let t = 0; t < n / 3; t++) {
            a.fromArray(P, t * 9); b.fromArray(P, t * 9 + 3); c.fromArray(P, t * 9 + 6);
            const fn = c.clone().sub(b).cross(a.clone().sub(b));     // non normalizzata: pesata sull'area
            for (let k = 0; k < 3; k++) {
                const i = t * 3 + k;
                const key = Math.round(P[i * 3] * 2e4) + '_' + Math.round(P[i * 3 + 1] * 2e4) + '_' + Math.round(P[i * 3 + 2] * 2e4);
                keys[i] = key;
                const v = acc.get(key);
                if (v) v.add(fn); else acc.set(key, fn.clone());
            }
        }
        const N = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { const v = acc.get(keys[i]).clone().normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
        g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    }

    // guantone: gruppo da mettere nel gomito sinistro; userData.pocket = punto al centro della tasca
    function buildTrapper(style, low) {
        const lod = low ? 'lo' : 'hi';
        const body = geoCache['trapBody_' + lod] || (geoCache['trapBody_' + lod] = trapperBodyGeometry(low));
        const cuff = geoCache['trapCuff_' + lod] || (geoCache['trapCuff_' + lod] = extrude(roundRectShape(CUFF.x0, CUFF.y0, CUFF.x1, CUFF.y1, 0.03), 0.085, 0.016, TRAPPER_BOX, low));
        const mat = gearMaterial(trapperTexture(style), 'trap_' + style.id);
        // dalla sagoma al gomito: x della sagoma -> +Z (pollice davanti, -Z), y -> giù lungo l'avambraccio, spessore -> X
        const inner = new THREE.Group();
        inner.matrixAutoUpdate = false;
        inner.matrix.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0));
        const bodyMesh = new THREE.Mesh(body, mat);
        const cuffMesh = new THREE.Mesh(cuff, mat);
        bodyMesh.castShadow = cuffMesh.castShadow = true;
        inner.add(bodyMesh);
        const cuffInner = new THREE.Group();
        cuffInner.matrixAutoUpdate = false;
        cuffInner.matrix.copy(inner.matrix);
        cuffInner.add(cuffMesh);
        const grp = new THREE.Group();
        grp.position.set(0.005, -0.25, -0.02);         // polso in fondo all'avambraccio (il polsino lo copre), dita oltre la mano
        // polso piegato all'indietro come i portieri veri: con la posa d'attesa la tasca guarda il tiratore e le
        // dita puntano in su (il polsino resta sull'avambraccio)
        const wrist = new THREE.Group();
        wrist.rotation.set(WRIST[0], WRIST[1], WRIST[2]);
        wrist.add(inner);
        grp.add(cuffInner, wrist);
        const pocket = new THREE.Object3D();
        pocket.position.set(0.05, -0.2, -0.01);       // centro della tasca, sul lato del palmo
        wrist.add(pocket);
        grp.userData.pocket = pocket;
        grp.userData.wrist = wrist;
        return grp;
    }

    // bloccatore: tavola sul dorso della mano (davanti, -Z), leggermente curva
    function buildBlocker(style, low) {
        const lod = low ? 'lo' : 'hi';
        let g = geoCache['block_' + lod];
        if (!g) {
            const { w, h, r } = BLOCKER;
            g = extrude(roundRectShape(-w / 2, -h / 2, w / 2, h / 2, r), 0.026, 0.012, { x0: -w / 2, x1: w / 2, y0: -h / 2, y1: h / 2 }, low);
            const pos = g.attributes.position;
            for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, pos.getZ(i) + 1.1 * x * x); }   // bordi verso la mano
            g.computeVertexNormals();
            geoCache['block_' + lod] = g;
        }
        const m = new THREE.Mesh(g, gearMaterial(blockerTexture(style), 'block_' + style.id));
        m.castShadow = true;
        m.position.set(0.035, -0.28, -0.1);
        return m;
    }

    window.HIL_GOALIE_GLOVES = { STYLES, pickStyle, styleById, buildTrapper, buildBlocker, handMaterials };
})();
