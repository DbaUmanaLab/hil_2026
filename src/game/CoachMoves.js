// --- src/game/CoachMoves.js ---
// Allenatori e attrezzisti in panchina, corpo intero (window.HIL_COACH). Gesti, tempi e abitudini vengono dalla partita vera
// (videos/game.mp4: 14:26 prima dell'inizio, 18:52 dopo il gol subito, 35:05 e 69:49 i due time-out).
//   update(st, dt, ctx)       ogni fotogramma, da updateBenchStaff (index.html). true se ha mosso lui il corpo. ctx: { intro, scored }
//   act(st, id, o)            gesto comandato dalla regia: o = { x, z, yaw, look: Vector3 | 'pista' | 'giu' | null, now, seed }
//   free(st)                  la regia ha finito: torna al suo posto e decide da solo
//   release(st)               restituisce il corpo ai perni di prima (foto dei campioni, inquadrature che lo muovono da sé)
//   head(st, out)             posizione della testa nella pista
// Ogni gesto dice dove stanno le mani (riferite a busto, testa, persona o pista), quanto è piegato il busto e dove va lo sguardo:
// gomiti, ginocchia e passi si ricavano da lì, così le mani toccano davvero mento, fianchi e balaustra.
(function () {
    if (typeof THREE === 'undefined') return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), FLOOR = 0.12, RINK = Math.PI / 2, BENCH = -Math.PI / 2;
    // rumore morbido fra -1 e 1, diverso per ogni persona
    const wob = (t, s) => (Math.sin(t * 0.83 + s) + Math.sin(t * 1.37 + s * 2.3) + Math.sin(t * 0.41 + s * 4.1)) / 3;
    // valori che scattano ogni tanto e restano lì, come i gesti di chi parla: battuta n del discorso
    const rnd = (n, s) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

    // ---------------------------------------------------------------- gesti
    // braccio: [riferimento, x, y, z, gomito verso [x, y, z], mano [x, y, z]]. x positivo = verso l'esterno; misure per un corpo di 1,80.
    // riferimenti: 'b' busto (origine alla vita), 'h' testa (origine alla base del cranio), 'r' persona (origine a terra), 'w' balaustra
    const HANG = ['b', 0.255, -0.03, -0.045, [0.35, 0, 1], [0, 0.25, 0]];
    const POCKET = ['b', 0.185, 0.04, -0.105, [1, 0, 0.75], [0.1, 0.9, 0.55], 1];      // ultimo valore: mano dentro, non si vede
    const HIP = ['b', 0.205, 0.075, 0.0, [1, 0.1, 0.35], [0.9, 0.5, 0.9]];
    const BACK = ['b', 0.035, 0.0, 0.165, [1, 0, 0.6], [0, 0, 0.5]];
    const talk = (u, s, side) => {           // mani che accompagnano le parole: una battuta ogni 0,7-1,1 s
        const p = u / 0.9 + side * 0.35, n = Math.floor(p), k = ss(0, 0.55, p - n), at = i => { const a = rnd(i, s + side); return a < 0.4 ? [0.2, 0.2, -0.3] : a < 0.65 ? [0.24, 0.31, -0.34] : a < 0.85 ? [0.13, 0.25, -0.38] : [0.27, 0.15, -0.26]; };
        const a = at(n - 1), b = at(n), hit = Math.sin(Math.min(1, (p - n) / 0.7) * Math.PI) * 0.035;
        return ['b', a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - hit, a[2] + (b[2] - a[2]) * k, [0.7, -0.6, 0.5], [0.2, side > 0 ? 0.9 : 0.6, 0.1]];
    };
    const G = {
        // attese
        sciolte: () => ({ L: HANG, R: HANG }),
        tasca: () => ({ L: POCKET, R: POCKET, lean: 0.02, hy: 0 }),
        fianchi: () => ({ L: HIP, R: HIP, lean: -0.02 }),
        fianco: () => ({ L: HIP, R: HANG, side: 0.03 }),
        dietro: () => ({ L: BACK, R: ['b', 0.03, 0.035, 0.19, [1, 0, 0.6], [0, 0, 0.5]], lean: -0.03 }),
        conserte: () => ({ L: ['b', -0.075, 0.225, -0.15, [0.8, -0.6, 0.15], [-0.3, 0, 0.1], 1], R: ['b', -0.015, 0.265, -0.205, [0.8, -0.6, 0.15], [0.35, 0.1, 0.1]], lean: -0.03 }),
        // una mano sul mento, il gomito nell'altra
        mento: (u, s) => ({ L: ['b', -0.05, 0.19, -0.185, [0.8, -0.6, 0.2], [-0.35, 0.3, 0.1]], R: ['h', 0.055, -0.085 + 0.006 * wob(u * 2, s), -0.135, [0.3, -1, -0.05], [-0.05, 1.1, 0.15]], lean: 0.05, hp: -0.05 }),
        bocca: (u, s) => ({ L: HIP, R: ['h', 0.055, -0.055, -0.15, [0.35, -1, -0.05], [-0.05, 1.1, 0.15]], lean: 0.04, hp: -0.06 }),
        // si gratta il collo, si passa la mano sulla fronte
        collo: (u) => ({ L: HANG, R: ['h', 0.165, 0.0 + 0.016 * Math.sin(u * 13) * ss(0.5, 0.7, u) * (1 - ss(1.7, 1.9, u)), 0.0, [0.9, -0.9, -0.35], [0.1, 0.2, 0.15]], hr: 0.12, hp: -0.12, d: 2.6 }),
        fronte: (u) => ({ L: HIP, R: ['h', 0.15, 0.07 + 0.05 * ss(0.9, 1.7, u), -0.15 + 0.04 * ss(0.9, 1.7, u), [0.9, -0.9, -0.1], [0.1, 0.3, -0.1]], hp: -0.32 + 0.2 * ss(1.2, 2, u), lean: 0.05, d: 2.4 }),
        // braccio teso verso un punto della pista, tenuto un paio di secondi (69:52); poi scandisce col gomito piegato (69:57)
        indica_dx: (u) => ({ L: HIP, R: ['b', 0.3, 0.53 + 0.02 * Math.sin(u * 5), -0.44, [0.6, -1, 0.2], [0, 0.1, 0]], twist: -0.18, lean: 0.06, d: 2.5 }),
        indica_sx: (u) => ({ R: HIP, L: ['b', 0.3, 0.53 + 0.02 * Math.sin(u * 5), -0.44, [0.6, -1, 0.2], [0, 0.1, 0]], twist: 0.18, lean: 0.06, d: 2.5 }),
        scandisce: (u) => { const w = Math.sin(u * 9.5) * ss(0.3, 0.6, u); return { L: HANG, R: ['b', 0.27, 0.44 + 0.045 * w, -0.27 - 0.035 * w, [0.8, -1, 0.1], [0.15 * w, 0.3, 0]], lean: 0.08, hp: 0.02, d: 2.3 }; },
        // appoggiato alla balaustra: guarda giù, poi alza gli occhi (35:05)
        balaustra: (u, s) => ({ L: ['w', 0.33, 0.015, 0.0, [1, 0.3, 0.7], [0.75, 0.2, 0]], R: ['w', 0.33, 0.015, 0.0, [1, 0.3, 0.7], [0.75, 0.2, 0]], lean: 0.5, hp: 0.3, front: 1, hipX: 0.03 * wob(u * 0.7, s) }),
        spiega: (u, s) => ({ L: ['w', 0.34, 0.015, 0.0, [1, 0.3, 0.7], [0.75, 0.2, 0]], R: ['w', 0.02 + 0.12 * Math.sin(u * 1.9) + 0.05 * Math.sin(u * 4.3), 0.07 + 0.03 * Math.sin(u * 3.1), -0.03 + 0.06 * Math.sin(u * 2.7), [1, 0.1, 0.4], [0.3, 0.5, 0]], lean: 0.62, hp: -0.12 + 0.5 * ss(0.2, 0.7, Math.sin(u * 0.9 + s)), front: 1 }),
        // parla in piedi, oppure chinato su un giocatore seduto (18:52, 35:20)
        parla: (u, s) => ({ L: talk(u, s, -1), R: talk(u, s, 1), lean: 0.1 + 0.03 * wob(u * 2, s), hp: 0.06 * Math.sin(u * 3.4) * ss(-0.2, 0.6, Math.sin(u * 0.9 + s)) }),
        parla_una: (u, s) => ({ L: HIP, R: talk(u, s, 1), lean: 0.08, hp: 0.06 * Math.sin(u * 3.1) * ss(-0.2, 0.6, Math.sin(u * 0.8 + s)) }),
        china: (u, s) => ({ L: ['r', 0.13, 0.53, -0.3, [1, 0.2, 0.5], [0.3, 0, 0]], R: talk(u, s, 1), lean: 0.62 + 0.04 * wob(u * 1.4, s), bend: 0.1, hp: 0.34 + 0.05 * Math.sin(u * 3.3) * ss(-0.2, 0.6, Math.sin(u * 0.9 + s)) }),
        // mano sulla spalla del giocatore (il punto lo dà la regia con o.hand)
        spalla: (u, s) => ({ L: talk(u, s, -1), R: ['p', 0, 0, 0, [1, -0.3, 0.3], [0.5, 0, 0]], lean: 0.5, bend: 0.06, hp: 0.28 + 0.05 * Math.sin(u * 3.3) * ss(-0.2, 0.6, Math.sin(u * 0.9 + s)) }),
        // dopo i gol: pochi applausi lenti o un pugno breve; la delusione è girarsi e guardare giù
        applaude: (u) => { const o = Math.abs(Math.sin(u * 5.6)) * (1 - ss(3.0, 3.4, u)), h = c => ['b', 0.03 + 0.085 * o, 0.27 - c * 0.02, -0.31, [1, -0.6, 0.3], [0.25, c > 0 ? 1.1 : 0.9, 0.15]]; return { L: h(-1), R: h(1), lean: 0.04, d: 3.6 }; },
        pugno: (u) => { const k = ss(0.1, 0.35, u) - 0.75 * ss(0.4, 0.62, u) + 0.6 * ss(0.75, 0.95, u) - 0.85 * ss(1.0, 1.3, u); return { L: HANG, R: ['b', 0.25, 0.2 + 0.24 * k, -0.27, [0.8, -1, 0.3], [0, 0.6, 0]], lean: 0.05 + 0.07 * (1 - k), d: 1.7 }; },
        deluso: (u) => ({ L: HIP, R: HIP, hp: -0.42 * ss(0.3, 1, u) + 0.4 * ss(2.8, 3.6, u), hy: 0.16 * Math.sin((u - 1) * 4.6) * (ss(1, 1.3, u) - ss(2.2, 2.7, u)), lean: 0.06, d: 4 })
    };
    const DUR = { collo: 2.6, fronte: 2.4, indica_dx: 2.5, indica_sx: 2.5, scandisce: 2.3, applaude: 3.6, pugno: 1.7, deluso: 4 };

    // ---------------------------------------------------------------- corpo
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), t0 = V(), n = V(), u = V(), f = V(), x = V(), y = V(), z = V(), pole = V(), T = V(), Mb = new THREE.Matrix4(), Mh = new THREE.Matrix4(), one = V(1, 1, 1);
    // due segmenti A e B dal perno al punto: knee piega all'indietro invece che in avanti
    function reach(bone, mid, target, pl, A, B, knee) {
        t0.subVectors(target, bone.position); const d = clamp(t0.length(), Math.abs(A - B) + 0.01, (A + B) * 0.999);
        if (t0.lengthSq() < 1e-8) t0.set(0, -1, 0);
        n.copy(t0).normalize(); pole.copy(pl).addScaledVector(n, -pl.dot(n)); if (pole.lengthSq() < 1e-6) pole.set(1, 0, 0); pole.normalize();
        const ca = (A * A + d * d - B * B) / (2 * A * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        u.copy(n).multiplyScalar(ca).addScaledVector(pole, sa); f.copy(n).multiplyScalar(d).addScaledVector(u, -A);
        const a = Math.acos(clamp(f.dot(u) / f.length(), -1, 1)); f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 1e-10) f.copy(pole).negate(); f.normalize();
        y.copy(u).negate(); z.copy(f).multiplyScalar(knee ? 1 : -1); x.crossVectors(y, z);
        bone.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); mid.rotation.set(knee ? -a : a, 0, 0);
    }
    function rigOf(st) {
        if (st._cr !== undefined) return st._cr;
        const body = st.mesh && st.mesh.userData.person3D, p = body && body.person; if (!p) return (st._cr = null);
        const P = p.pivots, D = p.data, rest = {}; D.joints.forEach((j, i) => { rest[j] = V(...D.rest[i]); });
        let top = P.hip; while (top.parent) top = top.parent;
        const len = j => -rest[j].y, orig = p.skeleton.update;
        const R = {
            p, P, rest, top, orig, on: false, dirty: false, H: D.height / 1.8, UP: len('elbowL'), FO: len('handL'), A: len('kneeL'), S: len('skateL'),
            home: { x: st.mesh.position.x, z: st.mesh.position.z }, seed: Math.random() * 40, t: Math.random() * 60, u: 0, w: 1, wd: 0.8, id: null, from: null, cur: null,
            pos: { x: st.mesh.position.x, z: st.mesh.position.z }, vel: { x: 0, z: 0 }, yaw: st.mesh.rotation.y, yv: 0, goal: null, gy: 0, gp: 0, gyv: 0, gpv: 0, ty: 0, tp: 0, feet: null, brain: null, cue: null, hipY: 0
        };
        p.skeleton.update = function () {
            if (!R.on) return orig.call(this);
            if (!R.dirty) return; R.dirty = false; top.updateMatrixWorld(true); THREE.Skeleton.prototype.update.call(this);
        };
        return (st._cr = R);
    }
    const KEYS = 9 + 9 + 9 + 2;      // busto e testa, braccio sinistro, braccio destro, mani nascoste
    // gesto -> numeri, tutto nel sistema del busto: così due gesti qualunque si mescolano senza strappi
    function solve(st, R, id, uu, o, out) {
        const g = G[id](uu, o.seed != null ? o.seed : R.seed), H = R.H, k = R.p.root.scale.x, lean = g.lean || 0;
        out[0] = lean; out[1] = g.side || 0; out[2] = g.twist || 0; out[3] = g.hp || 0; out[4] = g.hy || 0; out[5] = g.hr || 0; out[6] = g.bend || 0; out[7] = (g.hipX || 0) * H; out[8] = (lean > 0.2 ? lean * 0.2 : 0) * H;
        const hipY = R.hipY || R.rest.hip.y;
        // busto e testa di questo gesto, per portarci dentro i punti che stanno fuori dal busto
        e.set(-lean * 0.45, 0, 0); q.setFromEuler(e); T.copy(R.rest.body).applyQuaternion(q).add(V(out[7], hipY, out[8]));
        e.set(-lean, out[2], out[1]); Mb.compose(T, q2.setFromEuler(e), one);
        e.set(out[3] + R.gp + lean * 0.55, out[4] + R.gy * 0.7, out[5]); Mh.compose(R.rest.head, q.setFromEuler(e), one);
        [['L', -1, 9], ['R', 1, 18]].forEach(([s, c, i]) => {
            const a = g[s], ref = a[0];
            if (ref === 'w') { T.set(18.06, window.HIL_BOARDS ? HIL_BOARDS.HEIGHT + 0.045 + a[2] : 1.1, R.pos.z - c * a[1] * 1); T.x += a[3]; worldToPerson(R, k, T); T.applyMatrix4(m.copy(Mb).invert()); }
            else if (ref === 'p') { T.copy(o.hand || V(R.pos.x, 1.2, R.pos.z)); worldToPerson(R, k, T); T.applyMatrix4(m.copy(Mb).invert()); }
            else {
                T.set(c * a[1], a[2], a[3]).multiplyScalar(H);
                if (ref === 'h') T.applyMatrix4(Mh); else if (ref === 'r') T.applyMatrix4(m.copy(Mb).invert());
            }
            out[i] = T.x; out[i + 1] = T.y; out[i + 2] = T.z; out[i + 3] = a[4][0] * c; out[i + 4] = a[4][1]; out[i + 5] = a[4][2];
            out[c < 0 ? 27 : 28] = a[6] || 0; out[i + 6] = a[5][0]; out[i + 7] = a[5][1] * -c; out[i + 8] = a[5][2] * -c;
        });
        return out;
    }
    function worldToPerson(R, k, v) { const dx = v.x - R.pos.x, dz = v.z - R.pos.z, c = Math.cos(R.yaw), s = Math.sin(R.yaw); v.set((dx * c - dz * s) / k, (v.y - FLOOR) / k, (dx * s + dz * c) / k); return v; }
    const place = (R, lx, lz) => { const c = Math.cos(R.yaw), s = Math.sin(R.yaw); return { x: R.pos.x + lx * c + lz * s, z: R.pos.z - lx * s + lz * c }; };

    function start(R, id, now) {
        if (R.id === id && !now) return;
        if (R.cur && !now) { R.from = R.cur.slice(); R.w = 0; const far = [9, 18].some(i => Math.abs(R.cur[i + 2]) > 0.3); R.wd = far ? 0.75 : 0.9; } else { R.from = null; R.w = 1; }
        R.id = id; R.u = 0;
    }
    function write(st, R, dt, o) {
        const P = R.P, H = R.H, k = R.p.root.scale.x, B = solve(st, R, R.id, R.u, o, R.buf || (R.buf = new Array(KEYS).fill(0))), C = R.cur || (R.cur = new Array(KEYS).fill(0));
        if (R.from) {
            R.w = Math.min(1, R.w + dt / R.wd);
            const F = R.from, hd = ss(0, 0.7, R.w), bd = ss(0, 0.9, R.w), aw = [ss(0.04, 0.94, R.w), ss(0.1, 1, R.w)];
            for (let i = 0; i < KEYS; i++) C[i] = F[i] + (B[i] - F[i]) * (i < 3 || i > 5 && i < 9 ? bd : i < 6 ? hd : aw[i < 18 || i === 27 ? 0 : 1]);
            // la mano non attraversa il corpo: passa larga di fianco, o un poco più avanti
            [[9, -1, aw[0]], [18, 1, aw[1]]].forEach(([i, c, w]) => {
                const h = Math.sin(w * Math.PI), across = F[i + 2] * B[i + 2] < 0 && Math.max(F[i + 2], B[i + 2]) > 0.05, d = Math.hypot(F[i] - B[i], F[i + 1] - B[i + 1], F[i + 2] - B[i + 2]);
                if (across) C[i] += c * 0.2 * H * h; else C[i + 2] -= Math.min(0.07, d * 0.18) * H * h;
            });
            if (R.w >= 1) R.from = null;
        } else for (let i = 0; i < KEYS; i++) C[i] = B[i];

        const T0 = R.t, br = Math.sin(T0 * 1.55 + R.seed) * 0.009, sway = wob(T0 * 0.55, R.seed) * 0.022 * H, walk = clamp(Math.hypot(R.vel.x, R.vel.z) / 0.8, 0, 1);
        // piedi piantati: quando il corpo si sposta o si gira fanno un passo, uno alla volta
        const F = R.feet || (R.feet = ['L', 'R'].map((s, i) => { const w = place(R, (i ? 1 : -1) * 0.135, 0); return { x: w.x, z: w.z, yaw: R.yaw, s: 1 }; }));
        F.forEach((ft, i) => {
            const c = i ? 1 : -1, w = place(R, c * (0.135 + 0.02 * C[0]), i ? -0.03 : 0.03), tx = w.x + R.vel.x * 0.24, tz = w.z + R.vel.z * 0.24, other = F[1 - i];
            if (ft.s < 1) {
                ft.s = Math.min(1, ft.s + dt / (walk > 0.2 ? 0.36 : 0.42)); const g = ss(0, 1, ft.s);
                ft.x = ft.fx + (tx - ft.fx) * g; ft.z = ft.fz + (tz - ft.fz) * g; ft.yaw = ft.fy + wrap(R.yaw - c * 0.14 - ft.fy) * g;
            } else if (other.s >= 1 || other.s > 0.85 && walk > 0.2) {
                const far = Math.hypot(tx - ft.x, tz - ft.z), mine = far + Math.abs(wrap(R.yaw - c * 0.14 - ft.yaw)) * 0.2, his = R.last === i ? 0.03 : 0;
                if (mine > 0.115 + his) { ft.s = 0; ft.fx = ft.x; ft.fz = ft.z; ft.fy = ft.yaw; R.last = i; }
            }
        });
        // bacino: alto quanto permettono le gambe con i piedi dove sono
        const L = (R.A + R.S) * 0.992, ankle = R.rest.legL.y - R.A - R.S, loc = F.map(ft => { const v = V(ft.x, FLOOR, ft.z); worldToPerson(R, k, v); v.y = ankle + (ft.s < 1 ? Math.sin(ft.s * Math.PI) * (0.035 + 0.05 * walk) * H : 0); return v; });
        const hx = C[7] + sway + (loc[0].x + loc[1].x) * 0.25 * walk, hz = C[8]; let hy = R.rest.legL.y * 0.996;
        loc.forEach((v, i) => { const c = i ? 1 : -1, dx = v.x - (R.rest.legR.x * c + hx), dz = v.z - (R.rest.legL.z + hz); hy = Math.min(hy, ankle + Math.sqrt(Math.max(0.04, L * L - dx * dx - dz * dz))); });
        hy -= C[6] * H; const legY = hy; R.legY = R.legY ? R.legY + (legY - R.legY) * Math.min(1, dt * 14) : legY;
        R.hipY = R.legY + R.rest.hip.y - R.rest.legL.y;
        P.hip.position.set(hx, R.hipY, hz); P.hip.rotation.set(-C[0] * 0.45, 0, -sway * 1.2);
        // spalle e testa girano verso quello che guarda: la testa subito, il busto un poco
        P.body.rotation.set(-C[0] * 0.55 + br, C[2] + R.gy * 0.3 + 0.03 * wob(T0 * 0.6, R.seed + 7), C[1] + sway * 1.6);
        P.head.rotation.set(C[3] + R.gp + C[0] * 0.55 - br, C[4] + R.gy * 0.7 + 0.03 * wob(T0 * 0.9, R.seed + 3), C[5] + 0.025 * wob(T0 * 0.7, R.seed + 11));
        ['L', 'R'].forEach((s, i) => {
            const c = i ? 1 : -1, leg = P['leg' + s], j = i ? 18 : 9, g = R.rest['leg' + s];
            leg.position.set(g.x + hx, R.legY, g.z + hz); T.copy(loc[i]);
            const fy = wrap(F[i].yaw - R.yaw); reach(leg, P['knee' + s], T, V(-Math.sin(fy), 0, -Math.cos(fy)), R.A, R.S, true);
            q.copy(leg.quaternion).multiply(P['knee' + s].quaternion).invert(); e.set(F[i].s < 1 ? -0.35 * Math.sin(F[i].s * Math.PI) * walk : 0, fy, 0); P['skate' + s].quaternion.copy(q.multiply(q2.setFromEuler(e)));
            // braccia: camminando dondolano se sono sciolte
            const swing = R.id === 'sciolte' ? walk * 0.13 * Math.sin((F[0].s < 1 ? F[0].s : F[1].s < 1 ? 1 + F[1].s : 0) * Math.PI) * (F[0].s < 1 ? c : -c) : 0;
            T.set(C[j], C[j + 1], C[j + 2] + swing); t0.set(C[j + 3], C[j + 4], C[j + 5]);
            reach(P['arm' + s], P['elbow' + s], T, t0.clone(), R.UP, R.FO, false); P['hand' + s].rotation.set(C[j + 6], C[j + 7], C[j + 8]); P['hand' + s].scale.setScalar(1 - 0.92 * ss(0.62, 1, C[27 + i]));
        });
        R.dirty = true;
    }

    // ---------------------------------------------------------------- spostamenti e sguardo
    function move(st, R, dt, target) {
        const dx = target.x - R.pos.x, dz = target.z - R.pos.z, d = Math.hypot(dx, dz), vmax = target.fast ? 1.5 : 0.85, want = d < 0.02 ? 0 : Math.min(vmax, d * 2.6), k = 1 - Math.exp(-dt * 5);
        R.vel.x += ((d ? dx / d * want : 0) - R.vel.x) * k; R.vel.z += ((d ? dz / d * want : 0) - R.vel.z) * k; R.pos.x += R.vel.x * dt; R.pos.z += R.vel.z * dt;
        // cammina girato verso dove va, poi si volta
        const yw = d > 0.55 ? Math.atan2(-dx, -dz) : target.yaw, dy = wrap(yw - R.yaw); R.yv += (dy * 26 - R.yv * 9) * Math.min(dt, 0.04); R.yv = clamp(R.yv, -3.6, 3.6); R.yaw = wrap(R.yaw + R.yv * Math.min(dt, 0.04));
        st.mesh.position.set(R.pos.x, FLOOR, R.pos.z); st.mesh.rotation.set(0, R.yaw, 0);
        return d;
    }
    const hv = V();
    function gaze(st, R, dt, look, snap) {
        let gy = 0, gp = 0;
        if (look === 'giu') gp = -0.5;
        else if (look && look.isVector3) {
            const dx = look.x - R.pos.x, dz = look.z - R.pos.z, d = Math.max(0.35, Math.hypot(dx, dz)), h = head(st, hv);
            gy = clamp(wrap(Math.atan2(-dx, -dz) - R.yaw), -1.15, 1.15); gp = clamp(Math.atan2(look.y - h.y - 0.08, d), -0.6, 0.35);
        }
        if (snap) { R.gy = gy; R.gp = gp; R.gyv = R.gpv = 0; return; }
        // l'occhio scatta, poi si ferma: il bersaglio cambia solo quando si è spostato abbastanza
        if (Math.abs(gy - (R.ty || 0)) > 0.13 || Math.abs(gp - (R.tp || 0)) > 0.08) { R.ty = gy; R.tp = gp; }
        const h = Math.min(dt, 0.033); R.gyv += ((R.ty - R.gy) * 60 - R.gyv * 14) * h; R.gpv += ((R.tp - R.gp) * 60 - R.gpv * 14) * h; R.gy += R.gyv * h; R.gp += R.gpv * h;
    }
    function head(st, out) {
        const R = st._cr, k = R ? R.p.root.scale.x : 1, C = R && R.cur; out = out || V(); if (!R || !C) return out.set(st.mesh.position.x, 1.72, st.mesh.position.z);
        const h = R.P.hip, L = C[0]; T.copy(R.rest.head).applyEuler(e.set(-L * 0.55, R.P.body.rotation.y, C[1])).add(R.rest.body).applyEuler(e.set(-L * 0.45, 0, 0)).add(h.position).multiplyScalar(k); T.y += 0.1;
        const c = Math.cos(R.yaw), s = Math.sin(R.yaw); return out.set(R.pos.x + T.x * c + T.z * s, FLOOR + T.y, R.pos.z - T.x * s + T.z * c);
    }

    // ---------------------------------------------------------------- cosa fa da solo
    const pickOf = (list, not) => { const l = list.filter(v => v !== not); return l[Math.floor(Math.random() * l.length)]; };
    const RANGE = { home: [4.6, 14.2], guest: [-14.4, -4.7] };
    const LEAN_X = 18.62, STAND_X = 18.92;
    function seated(team) { return typeof skaters === 'undefined' ? [] : skaters.filter(s => s.team === team && !s.isGoalie && !s.onIce && !s.penaltyBox && !s.waitInBox && !s.expelled && (s.lineChangeState || 'none') === 'none' && s.mesh.position.x > 19.6); }
    const faceOf = s => V(s.mesh.position.x - 0.12, 1.22, s.mesh.position.z);
    const busy = team => typeof skaters !== 'undefined' && skaters.some(s => s.team === team && (s.lineChangeState || 'none') !== 'none');
    // un compito alla volta: { id, until, at: {x, z, yaw}, look }
    function plan(st, R, ctx) {
        const b = R.brain || (R.brain = { base: null, calm: 0 }), t = R.t, coach = st.staffRole === 'coach', home = { x: R.home.x, z: R.home.z + (b.dz || 0), yaw: RINK }, last = b.id;
        const set = (id, d, at, look) => { b.id = id; b.until = t + (DUR[id] || d); b.at = at || b.at || home; b.look = look === undefined ? 'pista' : look; b.seed = Math.random() * 40; };
        // gol: chi segna applaude o stringe il pugno una volta, chi lo subisce resta fermo, poi va a parlare a qualcuno
        if (ctx.scored !== b.scored) {
            b.scored = ctx.scored;
            if (ctx.scored) { b.queue = ctx.scored === st.team ? [Math.random() < 0.55 ? 'pugno' : 'applaude', 'applaude', 'fianchi'] : ['deluso', Math.random() < 0.5 ? 'fronte' : 'fianchi', coach || Math.random() < 0.4 ? 'giocatore' : 'conserte']; b.until = t + (ctx.scored === st.team ? 0.25 : 0.5) * Math.random(); }
        }
        if (b.at && t < b.until) return b;
        let next = b.queue && b.queue.length ? b.queue.shift() : null;
        if (!next) {
            const lose = ctx.diff < 0, r = Math.random();
            if (b.gest) { b.gest = false; next = b.base; }                                      // dopo un gesto torna alla posa di prima
            else if (ctx.intro) next = r < 0.6 ? pickOf(['dietro', 'tasca', 'conserte', 'fianchi'], last) : r < 0.75 ? 'mento' : r < 0.85 ? 'collo' : r < 0.93 ? 'giu' : 'giocatore';
            else if (ctx.still) next = r < 0.34 && coach ? 'giocatore' : r < 0.5 ? pickOf(['fronte', 'collo'], last) : pickOf(['fianchi', 'conserte', 'tasca', 'mento'], last);
            else if (coach && ctx.deep && r < 0.45) next = pickOf(['balaustra', 'indica_dx', 'indica_sx', 'scandisce', 'parla_una'], last);
            else if (r < 0.62) next = pickOf(lose ? ['fianchi', 'conserte', 'mento', 'bocca', 'fianchi'] : ['conserte', 'tasca', 'fianchi', 'dietro', 'mento'], last);
            else if (r < 0.76) next = coach ? 'balaustra' : 'tasca';
            else if (r < 0.88) next = coach ? pickOf(['indica_dx', 'indica_sx', 'scandisce', lose ? 'fronte' : 'collo'], last) : pickOf(['collo', 'mento'], last);
            else next = 'giocatore';
        }
        if (next === 'giocatore') {
            const list = busy(st.team) ? [] : seated(st.team).filter(s => Math.abs(s.mesh.position.z - R.home.z) < 4.6 && !taken(st, s));
            if (list.length) { const s = pickOf(list), p = beside(st.team, s); set(Math.random() < 0.6 ? 'china' : 'parla', 4 + Math.random() * 2.5, p, s); b.dz = 0; b.base = null; return b; }
            next = 'conserte';
        }
        if (next === 'giu') { set(b.base || 'dietro', 2.5 + Math.random() * 2, home, 'giu'); return b; }
        if (next === 'balaustra') { set('balaustra', 5 + Math.random() * 6, { x: LEAN_X, z: home.z, yaw: RINK }); return b; }
        if (DUR[next]) { b.gest = !!b.base; set(next, 0, home, next === 'fronte' || next === 'collo' ? null : 'pista'); return b; }
        // posa lunga; ogni tanto fa due passi lungo la panchina
        if (Math.random() < 0.4) { const r = RANGE[st.team], half = coach ? 1.5 : 0.8; b.dz = clamp(R.home.z + (Math.random() * 2 - 1) * half, r[0], r[1]) - R.home.z; home.z = R.home.z + b.dz; }
        b.base = next || 'fianchi'; set(b.base, 6 + Math.random() * 8, home); return b;
    }
    // davanti al giocatore seduto, un passo di lato per non stargli addosso
    function beside(team, s) { const r = RANGE[team], z = s.mesh.position.z, side = z + 0.42 > r[1] ? -1 : 1, x = 19.02, zz = z + side * 0.42; return { x, z: zz, yaw: Math.atan2(-(s.mesh.position.x - x), -(z - zz)) }; }
    const taken = (st, s) => benchStaff.some(o => o !== st && o._cr && (o._cr.brain && o._cr.brain.look === s || Math.abs(o._cr.pos.z - s.mesh.position.z) < 0.9));

    const rinkEye = V();
    function lookPoint(st, R, look) {
        if (!look || look === 'giu' || look.isVector3) return look;
        if (look.mesh) return faceOf(look);
        if (look === 'pista' && typeof puck !== 'undefined' && puck) { rinkEye.copy(puck.position); rinkEye.y = 0.6; return rinkEye; }
        return null;
    }
    function update(st, dt, ctx) {
        const R = rigOf(st); if (!R) return false;
        dt = Math.min(dt || 0.016, 0.1);
        if (!R.on) { R.on = true; R.feet = null; R.cur = null; R.from = null; R.id = null; R.legY = 0; R.brain = null; R.pos.x = R.home.x; R.pos.z = R.home.z; R.vel.x = R.vel.z = R.yv = 0; R.yaw = RINK; }
        R.t += dt; R.u += dt;
        const c = R.cue, b = c || plan(st, R, ctx), id = b.id;
        if (b.now) { b.now = false; R.pos.x = b.at.x; R.pos.z = b.at.z; R.yaw = b.at.yaw; R.vel.x = R.vel.z = R.yv = 0; R.feet = null; R.legY = 0; start(R, id, true); R.u = b.u || 0; R.snap = true; }
        const far = move(st, R, dt, b.at);
        // finché cammina tiene le braccia sciolte; il gesto comincia quando è arrivato
        const arrived = far < 0.3; if (!arrived && !c && b.until) b.until += dt;
        const use = arrived || id === R.id ? id : 'sciolte'; if (use !== R.id) { start(R, use, !R.cur); }
        const look = lookPoint(st, R, arrived ? b.look : b.look && b.look.mesh ? b.look : null);
        gaze(st, R, dt, look, R.snap); if (R.snap) { R.ty = R.gy; R.tp = R.gp; R.snap = false; }
        write(st, R, dt, b); return true;
    }
    function act(st, id, o) {
        const R = rigOf(st); if (!R || !G[id]) return false; o = o || {};
        const p = R.cue ? R.cue.at : { x: R.pos.x, z: R.pos.z, yaw: R.yaw };
        R.cue = { id, at: { x: o.x != null ? o.x : p.x, z: o.z != null ? o.z : p.z, yaw: o.yaw != null ? o.yaw : p.yaw }, look: o.look === undefined ? 'pista' : o.look, now: !!o.now, u: o.u || 0, seed: o.seed, hand: o.hand };
        if (o.now) { R.on = true; update(st, 0.0001, {}); }
        return true;
    }
    function free(st, home) {               // home: con uno stacco di regia è già di nuovo al suo posto
        const R = st._cr; if (!R) return; R.cue = null; if (home) { R.on = false; R.id = null; return; }
        if (R.brain) { R.brain.until = 0; R.brain.queue = null; R.brain.gest = false; } }
    // torna al posto di partenza e lascia il corpo ai perni vecchi
    function release(st) {
        const R = st._cr; if (!R || !R.on) return; R.on = false; R.cue = null;
        const P = R.P; Object.keys(R.rest).forEach(j => { P[j].position.copy(R.rest[j]); P[j].rotation.set(0, 0, 0); P[j].scale.setScalar(1); });
        st.mesh.position.set(R.home.x, FLOOR, R.home.z); st.mesh.rotation.set(0, RINK, 0);
        st.bodyPivot.rotation.x += st.bodyPivot.rotation.x > 0 ? -2e-4 : 2e-4; R.orig.call(R.p.skeleton);      // perni mossi di un niente: la posa si ricalcola
    }
    window.HIL_COACH = { update, act, free, release, head, beside, seated, faceOf, gestures: G, RINK, BENCH, LEAN_X, STAND_X, FLOOR };
})();
