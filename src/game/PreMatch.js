// --- src/game/PreMatch.js ---
// Scene del pre-partita dai video (gesti di src/game/MatchMovesData.js, tools/generate_match_moves.py): chi sta dove, quale gesto fa e
// da dove si guarda. Quando cominciano e che cosa scrivono a schermo lo decide index.html.
//   refs    seconda presentazione degli arbitri, ripresa anche dal casco:  start(coppia), update(t, camera), end()
//   goalie  il portiere si scalda prima della partita:                     start(portieri), pose(portiere, t), view(portiere, t)
//   net     un arbitro controlla la rete, visto da dietro la porta:        start(arbitri, lato, metri), update(t, dt, camera), end()
//   shake   seconda stretta di mano, una squadra ferma e l'altra che passa: start(ferma, passa), update(t, camera)
(function () {
    const M = window.HIL_MATCH_MOVES, C = window.HIL_CLIPS, W = window.HIL_WIN_MOVES, P = window.HIL_WIN_PARTY;
    if (!M || !C || typeof THREE === 'undefined') return;
    const mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const reset = s => { if (window.HIL_POSE) window.HIL_POSE.reset(s); };
    function put(s, clip, t, x, z, yaw, vx = 0, vz = 0) {
        s.mesh.position.set(x, 0, z); s.rotationY = s.prevRotY = Math.atan2(Math.sin(yaw), Math.cos(yaw)); s.leanZ = 0; s.mesh.rotation.set(0, s.rotationY, 0); s.velocity.set(vx, 0, vz);
        C.apply(s, clip, Math.max(0, t)); s._stickFrame = -1;
    }
    const remember = list => list.map(s => ({ s, p: s.mesh.position.clone(), r: s.rotationY, m: s.mesh.rotation.clone() }));
    const restore = list => list.forEach(({ s, p, r, m }) => { s.mesh.position.copy(p); s.rotationY = s.prevRotY = r; s.mesh.rotation.copy(m); s.velocity.set(0, 0, 0); if (s.headGroup) s.headGroup.visible = true; if (s.stickGroup) s.stickGroup.visible = true; reset(s); });

    // ---------------------------------------------------------------- arbitri
    // la scena sta davanti alle squadre schierate: X lungo la larghezza della pista, si guarda verso la porta
    const O = { x: -4, z: -13 }, T = [0, 2.6, 4.3, 7.7, 9.3, 13.4];
    let refs = null;
    function refsAt(t) {
        const pose = (clip, ct, x, z, yaw, v = 0) => ({ clip, t: ct, x, z, yaw, v });
        if (t < T[1]) return [pose('aparla', t + 0.9, 0, 0, 0), pose('aparla', t, 0, -1.05, Math.PI)];
        if (t < T[2]) return [pose('apatto', t - T[1], 0, 0, 0), pose('aparla', t + 0.4, 0, -0.95, Math.PI)];
        if (t < T[3]) { const u = t - T[2], d = 4.6 * (u - 0.35 * (1 - Math.exp(-u / 0.35))); return [pose('apattina', u, d, -0.05 * d, -Math.PI / 2 * ss(-0.35, 0.35, u), 4), pose('aparla', t, 0, -0.95, Math.PI)]; }
        if (t < T[4]) { const u = t - T[3]; return [pose('aferma', u, 6 + 1.6 * u, 4, 0.9, 1.6), pose('aarriva', t, 1 - 0.5 * u, -3.5, -1.2)]; }
        const u = t - T[4], left = u < 1.7 ? 3.6 * (Math.sqrt((1.7 - u) ** 2 + 0.06) - 0.245) : 0;
        return [pose('aparla', 1.4, 0, 0, 0), u < 1.6 ? pose('aarriva', u, 0.1, -0.98 - left, Math.PI) : pose('aintesa', u - 1.6, 0.1, -0.98 - left, Math.PI)];
    }
    // cinque inquadrature; helmet: l'obiettivo è sul casco del primo arbitro, la sua testa non si disegna
    const SHOTS = [
        t => ({ pos: [0.10 + 0.02 * Math.sin(t * 2.1), 1.72 + 0.012 * Math.sin(t * 3.7), -0.12], look: [-0.02 + 0.10 * Math.sin(t * 1.3), 1.50 + 0.04 * Math.sin(t * 1.9), -1.05], fov: 72, roll: 0.07 + 0.04 * Math.sin(t * 1.1), helmet: 1 }),
        t => ({ pos: [8, 3.6, 7.5], look: [0, 1.12, -0.5], fov: 13 - 0.5 * (t - T[1]) }),
        t => { const u = t - T[2], [a] = refsAt(t), [b] = refsAt(Math.max(T[2], t - 0.22)); return { pos: [7.5, 3.4, 11.5], look: [mix(b.x, a.x, 0.85), 1.0, a.z], fov: mix(13, 11, ss(0, 2, u)) }; },
        t => { const u = t - T[3], [a] = refsAt(t); return { pos: [a.x - 0.05, 1.74 + 0.015 * Math.sin(t * 8), a.z - 0.06], look: [a.x - 3 + 0.5 * u, 1.45, a.z - 3.2], fov: 78, roll: -0.10 + 0.05 * u, helmet: 1 }; },
        t => { const [, b] = refsAt(t), u = t - T[4]; return { pos: [0, 1.70 + 0.01 * Math.sin(t * 3), -0.12], look: [mix(0, b.x, 0.7) + 0.03 * Math.sin(t * 1.7), mix(1.30, 1.56, ss(0.4, 1.7, u)), b.z], fov: mix(62, 56, ss(0, 2, u)), roll: 0.03 * Math.sin(t * 1.4), helmet: 1 }; }
    ];
    const refApi = {
        d: T[5], second: T[4], whistle: T[2] + 1.05,         // da quando si presenta il secondo; quando il primo fischia
        able: list => list.length > 1 && list.slice(0, 2).every(r => r.body3D),
        start(list) { refs = { list: list.slice(0, 2), back: remember(list.slice(0, 2)), shot: -1 }; },
        update(t, camera) {
            let i = 0; while (i < 4 && t >= T[i + 1]) i++;
            const now = refsAt(t), cut = i !== refs.shot; refs.shot = i;
            now.forEach((p, k) => { const s = refs.list[k]; if (cut) reset(s); put(s, M[p.clip], p.t, O.x + p.x, O.z + p.z, p.yaw, -Math.sin(p.yaw) * p.v, -Math.cos(p.yaw) * p.v); });
            const v = SHOTS[i](t); refs.list[0].headGroup.visible = !v.helmet;
            camera.position.set(O.x + v.pos[0], v.pos[1], O.z + v.pos[2]); camera.lookAt(O.x + v.look[0], v.look[1], O.z + v.look[2]); if (v.roll) camera.rotateZ(v.roll);
            // dal casco: quello che resta della sua testa e del collo è a meno di un palmo dall'obiettivo
            if (refs.near == null) refs.near = camera.near;
            refs.camera = camera; camera.near = v.helmet ? (i === 3 ? 0.2 : 0.3) : refs.near; camera.fov = v.fov; camera.updateProjectionMatrix();
            return { focus: [O.x + now[v.helmet ? 1 : 0].x, 1.4, O.z + now[v.helmet ? 1 : 0].z], cut, sharp: !v.helmet };
        },
        end() { if (refs) { restore(refs.back); if (refs.camera) { refs.camera.near = refs.near; refs.camera.updateProjectionMatrix(); } } refs = null; }
    };

    // ---------------------------------------------------------------- portiere che si scalda
    const OUT = 5.2;                                        // metri davanti alla sua porta: dietro si vede la rete
    let warm = null;
    const warmApi = {
        d: 10.4, front: 5.9,
        able: s => !!(s && s.body3D && s.isGoalie),
        start(list, goalZ) {
            warm = { back: remember(list), list: list.map((s, i) => { const side = Math.sign(s.mesh.position.z) || (s.team === 'home' ? 1 : -1); return { s, x: 0, z: side * (goalZ - OUT), yaw: side > 0 ? 0 : Math.PI, off: i * 3.7 }; }) };
            list.forEach(s => { s.butterfly = 0; reset(s); });
        },
        get on() { return !!warm; },
        // t: secondi della scena per il portiere inquadrato; gli altri ripetono il giro per conto loro
        pose(star, t, clock) {
            if (!warm) return;
            warm.list.forEach(w => put(w.s, M.gkscalda, w.s === star ? t : (clock + w.off) % warmApi.d, w.x, w.z, w.yaw));
        },
        // da dietro, come nel video, poi di fronte mentre molleggia a gambe divaricate
        view(star, t) {
            const w = warm.list.find(o => o.s === star), late = t >= 5.9, u = t - 5.9, sn = w.yaw ? -1 : 1;
            const p = late ? [2.1 - 0.30 * u, 0.80 + 0.03 * u, -3.7 + 0.10 * u] : [0.25 * Math.sin(t * 0.5), 1.75 + 0.02 * Math.sin(t * 2.3), 3.3 - 0.10 * t], l = late ? [0, 0.66, -0.1] : [-0.05, 0.72, -0.4];
            const at = a => new THREE.Vector3(w.x + a[0] * sn, a[1], w.z + a[2] * sn);
            return { pos: at(p), look: at(l), fov: late ? 40 : 46, z: w.z };
        },
        end() { if (warm) restore(warm.back); warm = null; }
    };

    // ---------------------------------------------------------------- seconda stretta di mano
    const FREE = new Set(['passa', 'stringe', 'stringebraccio', 'mezzoabbraccio']);      // chi passa ha le mani libere
    let hs = null;
    const shakeApi = {
        d: 7.9,
        able: rows => !!(W && P && rows && [rows.home, rows.guest].every(r => r.filter(s => !s.isGoalie && s.body3D).length > 1)),
        start(line, pass) {
            const skate = r => r.filter(s => !s.isGoalie && s.body3D);
            hs = { line: skate(line), pass: skate(pass), rest: line.concat(pass).filter(s => s.isGoalie || !s.body3D), cut: -1 };
            hs.plan = P.handshake({ line: hs.line.length, pass: hs.pass.length }); hs.mid = (hs.line.length - 1) / 2 * hs.plan.gap;
            hs.line.concat(hs.pass, hs.rest).forEach(reset);
        },
        update(t, camera) {
            const h = hs, one = (s, p) => { put(s, W[p.clip], p.t, p.x - h.mid, p.z, p.yaw); if (s.stickGroup) s.stickGroup.visible = !FREE.has(p.clip); };
            h.line.forEach((s, j) => one(s, h.plan.line(j, t))); h.pass.forEach((s, i) => one(s, h.plan.pass(i, t)));
            // i portieri aspettano in fondo alla propria fila
            h.rest.forEach((s, i) => { s.mesh.position.set((s.isGoalie && i ? 1 : -1) * (h.mid + 2.6), 0, i ? -0.5 : 0.5); s.rotationY = i ? Math.PI : 0; s.mesh.rotation.set(0, s.rotationY, 0); setSkaterHockeyReadyPose(s, 0, 0); });
            // tutta la fila, poi dal fondo, in mezzo alle due squadre: si vedono i visi e le mani (chi passa si allontana)
            const late = t >= 4.2, u = late ? (t - 4.2) / 3.7 : t / 4.2, cut = late !== h.late; h.late = late;
            if (late) { camera.position.set(-h.mid - 1.75 + 0.35 * u, 1.66, -0.12 + 0.10 * u); camera.lookAt(-h.mid + 1.2, 1.18, 0.02); camera.fov = 46; }
            else { camera.position.set(-4.9 + 0.7 * u, 2.25 - 0.1 * u, 3.7 - 0.5 * u); camera.lookAt(-0.1, 1.05, -0.05); camera.fov = 40; }
            camera.updateProjectionMatrix();
            return { cut, focus: late ? [0, 1.25, 0] : [-0.8, 1.2, 0] };
        },
        end() { if (hs) hs.line.concat(hs.pass).forEach(s => { if (s.stickGroup) s.stickGroup.visible = true; }); hs = null; }
    };

    // ---------------------------------------------------------------- controllo della rete
    // dalla finale vera (9:02): dietro la porta la camera fissa guarda un arbitro chinarsi su un palo, passare dietro e controllare la rete
    let nc = null;
    const WALK = [[3, 2.05, 0.05], [3.7, 2.1, 1.25], [5, 0.35, 1.95]];         // t, di lato, oltre la linea di porta
    const netApi = {
        d: 9.4,
        able: list => !!(window.HIL_GOAL_AFTER && window.HIL_PLAYS && window.HIL_PLAYS.ref && list.length > 1 && list.slice(0, 2).every(r => r.body3D)),
        start(list, side, goalZ) {
            nc = { list: list.slice(0, 2), back: remember(list.slice(0, 2)), vis: list.slice(0, 2).map(r => r.mesh.visible), s: side, z: goalZ, flip: Math.random() < 0.5 ? -1 : 1, was: null };
            nc.list.forEach(r => { r.mesh.visible = true; reset(r); });
        },
        update(t, dt, camera) {
            const n = nc, s = n.s, f = n.flip, [a, b] = n.list, X = x => x * f * s, Z = d => s * (n.z + d), A = window.HIL_GOAL_AFTER;
            const at = (r, x, d, tx, td, id, u) => { r.velocity.set(0, 0, 0); r.leanZ = 0; r.mesh.position.set(X(x), 0, Z(d)); r.rotationY = Math.atan2(-(X(tx) - X(x)), -(Z(td) - Z(d))); r.mesh.rotation.set(0, r.rotationY, 0); A.play(r, id, u); };
            if (t < WALK[0][0]) at(a, 2.05, 0.05, 1.5, 0.4, 'piegato', t + 0.6);
            else if (t < WALK[2][0]) {
                const i = t < WALK[1][0] ? 0 : 1, p = WALK[i], q = WALK[i + 1], k = (t - p[0]) / (q[0] - p[0]), x = X(mix(p[1], q[1], k)), z = Z(mix(p[2], q[2], k)), dx = X(q[1]) - X(p[1]), dz = Z(q[2]) - Z(p[2]), T = q[0] - p[0];
                if (!n.was) { reset(a); n.was = 1; }
                a.mesh.position.set(x, 0, z); a.velocity.set(dx / T, 0, dz / T); let e = Math.atan2(-dx, -dz) - a.rotationY; e = Math.atan2(Math.sin(e), Math.cos(e)); a.rotationY += Math.max(-6 * dt, Math.min(6 * dt, e)); a.mesh.rotation.set(0, a.rotationY, 0);
                window.HIL_PLAYS.ref.move(a, dt, x + dx, z + dz);
            } else if (t < 7.9) at(a, 0.35, 1.95, 0.1, 0.9, 'piegato', t - WALK[2][0]);
            else at(a, 0.35, 1.95, 1.6, -2, 'afianchi', t - 7.9);
            at(b, -2.15, -0.35, -0.6, 0.5, 'afianchi', t);
            const k = t / netApi.d;
            camera.position.set(X(-0.5 + 0.3 * k), 1.95, Z(4.45)); camera.lookAt(X(0.15), 0.75, Z(-1.5)); camera.fov = 60; camera.updateProjectionMatrix();
            return { focus: [a.mesh.position.x, 1, a.mesh.position.z] };
        },
        end() { if (!nc) return; nc.list.forEach((r, i) => { reset(r); r.mesh.visible = nc.vis[i]; }); restore(nc.back); nc.list.forEach(r => setSkaterHockeyReadyPose(r, 0, 0)); nc = null; }
    };
    window.HIL_PREMATCH = { refs: refApi, goalie: warmApi, shake: shakeApi, net: netApi };
})();
