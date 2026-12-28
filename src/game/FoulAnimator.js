// --- src/game/FoulAnimator.js ---
// I falli dal video (src/game/FoulMovesData.js, generato da tools/generate_foul_moves.py): chi li commette e chi li subisce si
// muovono insieme, col contatto nel punto giusto. Solo aspetto: tipo di fallo, fischio e penalità li decide index.html.
//   pick(type)                          gesto adatto a un tipo di fallo, o null
//   start(off, vic, id, inside)         prepara la scena; inside(v, raggio) riporta un punto dentro la pista
//   update(scene, dt, freeOff)          un passo: posizioni e pose dei due. freeOff: chi ha commesso il fallo ora lo muove qualcun altro
//   camera(scene)                       inquadratura del replay: { pos, look } attorno al contatto, dentro la pista e senza nessuno davanti
//   exit(s, id, t)                      gesti verso la panca puniti; end(id): durata
(function () {
    const D = window.HIL_FOUL_MOVES, K = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS;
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
    // più gesti per lo stesso fallo: [gesto, peso]
    const OF = { 'Sgambetto': [['sgambetto', 1]], 'Bastone alto': [['bastone_alto', 1]], 'Gomitata': [['gomitata', 1]], 'Eccesso di durezza': [['pugni', 1]], 'Trattenuta': [['trattiene', 1]], 'Carica': [['travolge', 3], ['spallata', 2]], 'Ostruzione': [['spallata', 1]] };
    function pick(type) {
        const L = (OF[type] || []).filter(x => SCENES[x[0]]); let r = Math.random() * L.reduce((a, x) => a + x[1], 0);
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
    function start(off, vic, id, inside) {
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
        S.flipped = c => S.flip ? C.mirror(c) : c;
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
    function update(S, dt, freeOff) {
        S.t += dt;
        const w = ss((S.t - S.t0) / Math.max(0.2, (S.via - S.t0) * 0.92)), P = spot(S, S.t), F = S.from, mix = (a, b) => a + (b - a) * w, turn = (a, b) => a + wrap(b - a) * w;
        S.offOn = !freeOff && S.t < S.offEnd; S.vicOn = S.t < S.vicEnd;
        if (S.offOn) put(S.off, mix(F.ox, P.ox), mix(F.oz, P.oz), turn(F.oy, S.yaw), S.flipped(S.def.off), S.t, dt);
        if (S.vicOn) {
            const e = end(S.def.vic) - S.def.late, up = S.def.rise && S.t > e;
            // la rialzata comune parte specchiata: la stecca resta nella stessa mano
            const clip = up ? (S.flip ? S.def.rise[0] : C.mirror(S.def.rise[0])) : S.flipped(S.def.vic);
            put(S.vic, mix(F.vx, P.vx), mix(F.vz, P.vz), turn(F.vy, P.vy), clip, up ? S.t - e : Math.max(0, S.t + S.def.late), dt);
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
    window.HIL_FOULS = { pick, start, update, camera, exit, able, end: id => end(D[id]), scenes: SCENES };
})();
