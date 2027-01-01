// --- src/game/FoulAnimator.js ---
// I falli dal video (src/game/FoulMovesData.js, generato da tools/generate_foul_moves.py): chi li commette e chi li subisce si
// muovono insieme, col contatto nel punto giusto. Solo aspetto: tipo di fallo, fischio e penalità li decide index.html.
// Chi subisce resta voltato com'è: si sceglie il gesto adatto al lato da cui arriva il colpo, e la reazione va nel verso della spinta.
// Gesti e reazioni in ogni direzione: src/game/FoulAltMovesData.js (tools/generate_foul_alt_moves.py), dalla finale Asiago-Milano.
//   side(off, vic, inside)              { back, front, wall }: da che parte arriva; wall: metri dalla sponda nel verso della spinta
//   pick(type, off, vic, inside)        gesto adatto a un tipo di fallo e a come sono messi i due, o null
//   start(off, vic, id, inside)         prepara la scena; inside(v, raggio) riporta un punto dentro la pista
//   update(scene, dt, freeOff)          un passo: posizioni e pose dei due. freeOff: chi ha commesso il fallo ora lo muove qualcun altro
//   camera(scene)                       inquadratura del replay: { pos, look } attorno al contatto, dentro la pista e senza nessuno davanti
//   exit(s, id, t)                      gesti verso la panca puniti; end(id): durata
(function () {
    const D = window.HIL_FOUL_MOVES, K = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS, N = window.HIL_FOUL_ALT || {};
    if (!D || !C || typeof THREE === 'undefined') return;
    const SPEED = 7, LEAD = 0.55;                                  // velocità di corsa dell'anteprima; secondi dall'inizio del gesto al contatto
    const end = c => (c.n - 1) / c.fps, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    // cam: giro, altezza, distanza, punto guardato (nel sistema di chi commette il fallo)
    const SCENES = {
        sgambetto: { cam: [0.7, 0.10, 5] }, bastone_alto: { cam: [-0.6, 0.06, 4.4] }, pugni: { cam: [-1.15, 0.08, 3.9] },
        trattiene: { cam: [0.45, 0.10, 4.3] }, gomitata: { cam: [0.2, 0.06, 4.5] }, travolge: { cam: [-1.0, 0.10, 5] }
    };
    for (const id in SCENES) { const c = D[id]; Object.assign(SCENES[id], { off: c, vic: D[c.vs], via: c.via, path: c.dove, v: c.v, late: 0 }); }
    // spallata e caduta: i gesti dei contrasti di gioco (tools/generate_contact_moves.py)
    if (K) SCENES.spallata = { off: K.carica, vic: K.caduta, rise: [K.rialzata, 0, true], via: 0.4, v: 0.6, late: -0.1, cam: [-0.9, 0.10, 4.8],
        path: [[0, -1.05, -0.45, 0], [0.3, -0.64, -0.30, 0], [0.65, -0.62, -0.75, 0.1], [1.07, -0.75, -0.9, 0.15]] };
    // più gesti per lo stesso fallo: [gesto, peso]. Quelli di SCENES valgono solo se chi subisce è già voltato nel verso giusto
    const OF = {
        'Sgambetto': [['sgambetto', 2], ['falcia_dietro', 2], ['falcia_fronte', 2]],
        'Bastone alto': [['bastone_alto', 2], ['bastone_spalle', 2]],
        'Gomitata': [['gomitata', 2], ['gomito_nuca', 2]],
        'Eccesso di durezza': [['pugni', 3], ['spinta', 1.5], ['traverso', 1]],
        'Trattenuta': [['trattiene', 2], ['tira_maglia', 2]],
        'Carica': [['travolge', 3], ['spallata', 2], ['spalla', 2], ['spinta', 1.5]],
        'Carica da dietro': [['spinta', 3], ['spalla', 1.5]],
        'Carica alla balaustra': [['placca', 3], ['spinta', 1]],
        'Carica con la stecca': [['traverso', 1]],
        'Aggancio': [['aggancia', 1]],
        'Ostruzione': [['spallata', 2], ['spalla', 2], ['spinta', 1.5]]
    };
    // ---------- gesti (chi commette) e reazioni (chi subisce) liberi di combinarsi
    const FA = {}, SUB = {};
    for (const id in N) (N[id].who === 'fa' ? FA : SUB)[id] = Object.assign({ c: N[id] }, { via: N[id].via, p: N[id].p, v: N[id].v, push: N[id].push, kind: N[id].kind, to: N[id].to, slide: N[id].slide, down: N[id].down });
    if (K && N.spinta) FA.spalla = { c: K.carica, via: 0.4, p: [-0.62, -0.34], v: 0.75, push: 0.9, kind: 'urto' };
    if (N.spinta) {                                                // le reazioni di prima, quando il colpo arriva davvero di fronte
        SUB.indietro = { c: D.cade_indietro, via: 0.6, to: 2.95, slide: 1.1, down: 0.8, kind: 'urto testa' };
        SUB.ruotando = { c: D.cade_ruotando, via: 0.53, to: 3.0, slide: 1, down: 0.8, kind: 'urto testa' };
        SUB.sbalzato = { c: D.sbalzato, via: 1, to: -2.5, slide: 1.3, kind: 'urto testa lieve muro' };
        SUB.vola = { c: D.cade_avanti, via: 0.6, to: 0, slide: 1.5, down: 0.75, kind: 'gambe' };
        SUB.trattenuto = { c: D.trattenuto, via: 0.47, to: 3.14, slide: 0.9, kind: 'tieni' };
        SUB.frenato = { c: N.barcolla_avanti, via: 0.4, to: 0, slide: 0.8, kind: 'tieni aggancio' };
        SUB.strattone = { c: N.strattonato, via: 0.4, to: -1.57, slide: 0.8, kind: 'aggancio' };
    }
    const WEIGHT = { tuffo: 3, ginocchia: 2, cade_lato: 3, nuca: 3, barcolla_avanti: 1.2, barcolla_lato: 1.5, indietro: 2, ruotando: 1.5, sbalzato: 2 };
    const FREE_CAM = { urto: [-1.0, 0.10, 4.7], gambe: [0.8, 0.09, 4.8], testa: [-0.8, 0.07, 4.2], tieni: [0.6, 0.10, 4.3], aggancio: [0.9, 0.10, 4.8], muro: [-0.9, 0.12, 4.2] };
    const head = (ax, az) => Math.atan2(-ax, -az);
    // reazione adatta: kind del colpo, rel = verso della spinta rispetto al corpo. Ritorna { id, flip, turn } (turn: quanto manca, pochi gradi)
    function react(kind, rel, ok) {
        const L = [];
        for (const id in SUB) {
            const q = SUB[id]; if (!q.kind.split(' ').includes(kind) || (ok && !ok(id, q))) continue;
            const A = wrap(rel - q.to), B = wrap(rel + q.to), flip = Math.abs(Math.abs(A) - Math.abs(B)) < 0.02 ? Math.random() < 0.5 : Math.abs(B) < Math.abs(A), turn = flip ? B : A;
            L.push({ id, flip, turn, w: (WEIGHT[id] || 1) * Math.max(0, 1.15 - Math.abs(turn)) });
        }
        if (!L.length) return null;
        let r = Math.random() * L.reduce((a, x) => a + x.w, 0);
        for (const x of L) if (x.w > 0 && (r -= x.w) <= 0) return x;
        return L.sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn))[0];
    }
    // metri liberi da un punto fino alla sponda, in un verso (al massimo max)
    const probe = new THREE.Vector3();
    function room(x, z, yaw, inside, max) {
        if (!inside) return max;
        for (let d = 0.1; d <= max; d += 0.15) {
            const px = x - Math.sin(yaw) * d, pz = z - Math.cos(yaw) * d; probe.set(px, 0, pz); inside(probe, 0);
            if (Math.hypot(probe.x - px, probe.z - pz) > 0.02) return d;
        }
        return max;
    }
    function side(off, vic, inside) {
        const O = off.mesh.position, V = vic.mesh.position, to = head(V.x - O.x, V.z - O.z), rel = Math.abs(wrap(to - vic.rotationY));
        return { back: rel < 0.9, front: rel > 2.2, wall: room(V.x, V.z, to, inside, 3) };
    }
    // di quanto dovrebbe girarsi chi subisce per un gesto di SCENES: si usa solo se è quasi niente
    function misfit(off, vic, id) {
        const def = SCENES[id], O = off.mesh.position, V = vic.mesh.position, to = head(V.x - O.x, V.z - O.z), p = along(def.path, def.via), bear = Math.atan2(-p[0], -p[1]);
        const yA = wrap(to - bear), yB = wrap(to + bear), flip = Math.abs(wrap(yB - off.rotationY)) < Math.abs(wrap(yA - off.rotationY));
        return Math.abs(wrap((flip ? yB - p[2] : yA + p[2]) - vic.rotationY));
    }
    function pick(type, off, vic, inside) {
        let L = (OF[type] || []).filter(x => SCENES[x[0]] || FA[x[0]]);
        if (off && vic) {
            const at = side(off, vic, inside);
            L = L.filter(([id]) => SCENES[id] ? !N.spinta || misfit(off, vic, id) < 0.55 : id === 'falcia_fronte' ? !at.back : id === 'falcia_dietro' ? !at.front : true);
        }
        let r = Math.random() * L.reduce((a, x) => a + x[1], 0);
        for (const [id, w] of L) if ((r -= w) <= 0) return id;
        return L.length ? L[0][0] : null;
    }
    function along(path, t) { let i = 0; while (i < path.length - 2 && t > path[i + 1][0]) i++; const a = path[i], b = path[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * k); }
    const able = s => !!(s && s.body3D && s.stickGroup && !s.isGoalie);

    // strada fatta da chi commette il fallo rispetto al contatto: alla sua velocità, poi si spegne
    function travel(S, t) { const v = S.v * SPEED * S.pace, d = t - S.via; return d < 0.15 ? v * d : v * (0.15 + (1 - Math.exp(-2.6 * (d - 0.15))) / 2.6); }
    function spot(S, t) {
        const sn = Math.sin(S.yaw), cs = Math.cos(S.yaw), d = travel(S, t), m = S.flip ? -1 : 1, p = along(S.def.path, t), x = p[0] * m, z = p[1];
        const ox = S.at.x - sn * d, oz = S.at.z - cs * d;
        return { ox, oz, vx: ox + x * cs + z * sn, vz: oz - x * sn + z * cs, vy: S.yaw + p[2] * m };
    }
    // ---------- scena libera: il gesto parte da dove sta chi commette il fallo, chi subisce tiene la sua direzione
    function startFree(off, vic, id, inside) {
        const fa = FA[id]; if (!fa || !able(off) || !able(vic)) return null;
        const O = off.mesh.position, V = vic.mesh.position, to = head(V.x - O.x, V.z - O.z), bear = head(fa.p[0], fa.p[1]), vv = vic.velocity, sp = Math.hypot(vv.x, vv.z), lim = Math.min(1, 7 / Math.max(7, sp));
        const S = { id, free: true, off, vic, via: fa.via, v: fa.v, t: Math.max(0, fa.via - LEAD), pace: clamp(off.velocity.length() / 5, 0.5, 1.1), fa }; S.t0 = S.t;
        const yA = wrap(to - bear), yB = wrap(to + bear); S.flip = Math.abs(wrap(yB - off.rotationY)) < Math.abs(wrap(yA - off.rotationY)); S.yaw = S.flip ? yB : yA;
        const run = S.via - S.t, sn = Math.sin(S.yaw), cs = Math.cos(S.yaw), m = S.flip ? -1 : 1, q = new THREE.Vector3(), gap0 = Math.hypot(V.x - O.x, V.z - O.z);
        // il contatto: dove sarà chi subisce fra un attimo, se l'altro fa in tempo ad arrivarci
        const ahead = clamp(run * 0.75, 0, 0.4) * (gap0 > 3 ? 0.4 : 1), fx = vv.x * lim, fz = vv.z * lim;
        const hit = q.set(V.x + fx * ahead, 0, V.z + fz * ahead); if (inside) inside(hit, 0.5);
        S.hx = hit.x; S.hz = hit.z; S.fx = fx; S.fz = fz;
        S.px = fa.p[0] * m * cs + fa.p[1] * sn; S.pz = -fa.p[0] * m * sn + fa.p[1] * cs;                 // da chi commette a chi subisce, in pista
        const pull = fa.kind === 'tieni' || fa.kind === 'aggancio', line = pull ? head(-S.px, -S.pz) : head(-(sn * 0.6 - S.px / Math.hypot(S.px, S.pz) * 0.4), -(cs * 0.6 - S.pz / Math.hypot(S.px, S.pz) * 0.4));
        // preso alle gambe cade dove stava andando; in tutti gli altri casi, nel verso della spinta
        S.dir = fa.kind === 'gambe' ? (sp > 1 ? head(vv.x, vv.z) : vic.rotationY) : line;
        if (fa.kind === 'gambe') {                                 // e gli passa di fianco, non attraverso
            const ax = -S.px, az = -S.pz, far = Math.hypot(ax, az), off1 = wrap(head(ax, az) - S.dir), need = Math.asin(Math.min(1, 0.9 / far));
            if (Math.abs(off1) < need) S.dir = wrap(S.dir - (off1 < 0 ? -1 : 1) * (need - Math.abs(off1)));
        }
        const rel = fa.kind === 'gambe' ? wrap(S.dir - vic.rotationY) * 0.5 : wrap(line - vic.rotationY), wall = pull ? 9 : room(S.hx, S.hz, S.dir, inside, 3.4);
        S.wall = wall;
        const kind = !pull && wall < 1.25 ? 'muro' : fa.kind === 'muro' ? 'urto' : fa.kind;
        const R = react(kind, rel, (i, x) => kind === 'muro' || !x.down || wall > 1.9) || react(kind, rel, i => i !== 'vola'); if (!R) return null;
        S.react = R.id; S.sub = SUB[R.id]; S.subFlip = R.flip; S.turn = R.turn; S.vyaw = vic.rotationY; S.kind = kind;
        S.slide = kind === 'muro' ? Math.max(0, wall - 0.42) : Math.min(S.sub.slide * fa.push * clamp(0.6 + S.pace * 0.5, 0.7, 1.2), Math.max(0.15, wall - (S.sub.down ? 1.35 : 0.6)));
        S.def = { off: fa.c, vic: S.sub.c, late: S.sub.via - fa.via, cam: FREE_CAM[kind], via: fa.via };
        S.inside = inside;
        S.from = { ox: O.x, oz: O.z, oy: off.rotationY, vx: V.x, vz: V.z, vy: vic.rotationY };
        S.offEnd = end(fa.c); S.vicEnd = end(S.sub.c) - S.def.late;
        for (const s of [off, vic]) { s.clash = null; s.fall = null; s.stunTimer = 0; s.leanZ = 0; if (s.play) s.play.id = null; }
        S.contact = spotFree(S, fa.via);
        return S;
    }
    const PV = new THREE.Vector3();
    function spotFree(S, t) {
        const d = t - S.via, dx = -Math.sin(S.dir), dz = -Math.cos(S.dir), fall = !!S.sub.down, hold = S.kind === 'tieni' || S.kind === 'aggancio' || S.fa.kind === 'muro';
        let vx, vz, go = 0;
        if (d < 0) { vx = S.hx + S.fx * d; vz = S.hz + S.fz * d; }
        else {
            go = S.slide * (1 - Math.exp(-(S.kind === 'muro' ? 9 : 2.8) * d)) / (S.kind === 'muro' ? 1 : 0.985);
            const own = (1 - Math.exp(-2.4 * d)) / 2.4 * (S.kind === 'muro' ? 0.1 : hold ? 0.45 : S.kind === 'gambe' ? 0.5 : 0.3);      // lo slancio che aveva
            vx = S.hx + dx * go + S.fx * own; vz = S.hz + dz * go + S.fz * own;
        }
        if (S.inside) { PV.set(vx, 0, vz); S.inside(PV, S.kind === 'muro' ? 0.42 : fall && d > 0 ? 0.45 + 0.4 * ss(d / 0.6) : 0.45); vx = PV.x; vz = PV.z; }
        const turned = d <= 0 ? 0 : S.turn * ss(d / (fall ? 0.55 : 0.8)) * (fall || S.kind === 'muro' ? 1 : 0.6);
        // chi commette il fallo: arriva nel suo verso, poi resta attaccato (trattenuta, aggancio, sponda) o si ferma dietro
        const sn = Math.sin(S.yaw), cs = Math.cos(S.yaw); let ox, oz;
        if (d < 0) { const b = S.v * SPEED * S.pace * d; ox = S.hx - S.px - sn * b; oz = S.hz - S.pz - cs * b; }
        else {
            const stay = hold ? 1 - ss((d - 1.15) / 0.5) : 0, back = S.slide * 0.45 * (1 - Math.exp(-3.2 * d));
            const ax = S.hx - S.px + dx * back, az = S.hz - S.pz + dz * back;
            if (hold && d <= 1.15) { S.lx = vx - S.px; S.lz = vz - S.pz; }
            ox = hold ? (d <= 1.15 || S.lx == null ? vx - S.px : S.lx) : ax; oz = hold ? (d <= 1.15 || S.lz == null ? vz - S.pz : S.lz) : az;
            if (hold && !stay) { ox += sn * 0.25 * ss((d - 1.65) / 0.6); oz += cs * 0.25 * ss((d - 1.65) / 0.6); }
        }
        if (S.inside) { PV.set(ox, 0, oz); S.inside(PV, 0.5); ox = PV.x; oz = PV.z; }
        return { ox, oz, vx, vz, vy: S.vyaw + turned };
    }
    function start(off, vic, id, inside) {
        if (!SCENES[id]) return startFree(off, vic, id, inside);
        const def = SCENES[id];
        if (!def || !able(off) || !able(vic)) return null;
        const O = off.mesh.position, V = vic.mesh.position, to = Math.atan2(-(V.x - O.x), -(V.z - O.z)), p = along(def.path, def.via), bear = Math.atan2(-p[0], -p[1]);
        const S = { id, def, off, vic, via: def.via, v: def.v, t: Math.max(0, def.via - LEAD), pace: clamp(off.velocity.length() / 5, 0.5, 1.1) };
        S.t0 = S.t;
        // dei due versi possibili quello che lo fa girare meno
        const yA = wrap(to - bear), yB = wrap(to + bear); S.flip = Math.abs(wrap(yB - off.rotationY)) < Math.abs(wrap(yA - off.rotationY)); S.yaw = S.flip ? yB : yA;
        // il contatto avviene poco più avanti di dove si trova adesso chi lo subisce
        const run = clamp((def.via - S.t) * 0.55, 0, 0.35), m = S.flip ? -1 : 1, sn = Math.sin(S.yaw), cs = Math.cos(S.yaw);
        const lim = Math.min(1, 6 / Math.max(6, vic.velocity.length()));
        S.at = new THREE.Vector3(V.x + vic.velocity.x * run * lim - (p[0] * m * cs + p[1] * sn), 0, V.z + vic.velocity.z * run * lim - (-p[0] * m * sn + p[1] * cs));
        if (inside) {                                              // tutta la scena, cadute comprese, resta dentro la pista
            const q = new THREE.Vector3(), times = [def.via, def.via + 0.5, def.via + 1, def.via + 2.5];
            for (let n = 0; n < 6; n++) for (const t of times) {
                const P = spot(S, t);
                for (const [x, z] of [[P.ox, P.oz], [P.vx, P.vz]]) { q.set(x, 0, z); inside(q, 1.35); S.at.x += q.x - x; S.at.z += q.z - z; }
            }
        }
        S.from = { ox: O.x, oz: O.z, oy: off.rotationY, vx: V.x, vz: V.z, vy: vic.rotationY };
        S.turnOff = N.spinta ? wrap(vic.rotationY - (S.yaw + p[2] * m)) : 0;                            // chi subisce resta voltato com'è
        S.offEnd = end(def.off); S.vicEnd = end(def.vic) - def.late + (def.rise ? end(def.rise[0]) : 0);
        for (const s of [off, vic]) { s.clash = null; s.fall = null; s.stunTimer = 0; s.leanZ = 0; if (s.play) s.play.id = null; }
        S.contact = spot(S, def.via);
        return S;
    }
    function put(s, x, z, yaw, clip, t, dt) {
        const P = s.mesh.position;
        if (dt > 0) s.velocity.set((x - P.x) / dt, 0, (z - P.z) / dt).clampLength(0, 9);
        P.set(x, 0, z); s.rotationY = wrap(yaw); s.prevRotY = s.rotationY; s.leanZ = 0; s.mesh.rotation.set(0, s.rotationY, 0);
        C.apply(s, clip, t); s._stickFrame = -1;
    }
    const flipTo = (on, c) => on ? C.mirror(c) : c;
    function update(S, dt, freeOff) {
        S.t += dt;
        const w = ss((S.t - S.t0) / Math.max(0.2, (S.via - S.t0) * 0.92)), P = S.free ? spotFree(S, S.t) : spot(S, S.t), F = S.from, mix = (a, b) => a + (b - a) * w, turn = (a, b) => a + wrap(b - a) * w;
        S.offOn = !freeOff && S.t < S.offEnd; S.vicOn = S.t < S.vicEnd;
        if (S.offOn) put(S.off, mix(F.ox, P.ox), mix(F.oz, P.oz), turn(F.oy, S.yaw), flipTo(S.flip, S.def.off), S.t, dt);
        if (S.vicOn) {
            const e = end(S.def.vic) - S.def.late, up = S.def.rise && S.t > e;
            // la rialzata comune parte specchiata: la stecca resta nella stessa mano
            const clip = up ? (S.flip ? S.def.rise[0] : C.mirror(S.def.rise[0])) : flipTo(S.free ? S.subFlip : S.flip, S.def.vic);
            put(S.vic, mix(F.vx, P.vx), mix(F.vz, P.vz), turn(F.vy, P.vy + (S.turnOff || 0)), clip, up ? S.t - e : Math.max(0, S.t + S.def.late), dt);
        } else if (!S.vicFree) { S.vicFree = true; S.vic.velocity.set(0, 0, 0); }
    }
    function camera(S, inside, others) {
        const [yaw, pitch, dist] = S.def.cam, m = S.flip ? -1 : 1, c = S.contact, mid = new THREE.Vector3((c.ox + c.vx) / 2, 0, (c.oz + c.vz) / 2);
        let best = null, low = Infinity; const q = new THREE.Vector3(), cam = new THREE.Vector3();
        for (let i = -9; i <= 9; i++) {
            const a = S.yaw + yaw * m + i * 0.17; cam.set(mid.x - Math.sin(a) * dist, 0, mid.z - Math.cos(a) * dist); q.copy(cam); if (inside) inside(q, 0.5);
            let cost = Math.abs(i) * 0.3 + q.distanceTo(cam) * 9;
            for (const o of others) {                              // [x, z, raggio]
                const dx = mid.x - q.x, dz = mid.z - q.z, L = Math.hypot(dx, dz), k = clamp(((o[0] - q.x) * dx + (o[1] - q.z) * dz) / (L * L), 0, 0.85);
                cost += Math.max(0, o[2] - Math.hypot(q.x + dx * k - o[0], q.z + dz * k - o[1])) * 7;
            }
            if (cost < low) { low = cost; best = q.clone(); }
        }
        best.y = 0.95 + Math.sin(pitch) * dist;
        return { pos: best, mid };
    }
    const exit = (s, id, t) => { C.apply(s, D[id], t); s._stickFrame = -1; return D[id].yaw ? at(D[id].yaw, t * D[id].fps) : 0; };
    const at = (a, x) => { x = clamp(x, 0, a.length - 1.001); const i = Math.floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };
    window.HIL_FOULS = { pick, start, update, camera, exit, able, end: id => end(D[id]), scenes: SCENES, side, react, room, free: FA, subs: SUB };
})();
