// --- src/game/PauseLife.js ---
// A gioco fermo nessuno resta immobile (dalla finale di Coppa Italia, videos/game.mp4): davanti alla porta ci si spinge petto contro
// petto, un difensore batte la stecca sui gambali del portiere, chi è a terra viene aiutato, gli altri rallentano girando piano,
// si parlano, si sistemano la visiera, controllano la pala, guardano il tabellone o vanno verso la panchina.
//   begin(why, ctx)     'freeze' (presa del portiere: ctx.g) o 'foul' (ctx.off, ctx.vic): assegna a ognuno che cosa fare
//   update(dt, except)  muove chi è in pista, portieri esclusi. except: chi è già mosso da un'altra scena
//   ref(r, dt)          true se l'arbitro sta prendendo il disco dal portiere
//   shot(f)             inquadratura dopo il primo piano del portiere: { cam(t) -> [occhio, punto], dur } oppure null
//   stand(dt, skip)     inquadrature di regia prima dell'ingaggio: chi aspetta sul posto non è una statua
// Solo gesti e posizioni a gioco fermo: l'ingaggio rimette tutti ai loro posti.
(function () {
    const AF = window.HIL_GOAL_AFTER, F = window.HIL_FINAL_MOVES; if (!AF || !F) return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), yawTo = (p, q) => Math.atan2(-(q.x - p.x), -(q.z - p.z));
    const mix = l => l.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(k => k[1]);
    const IDLE = ['pala', 'visiera', 'alza_naso', 'riposo', 'attesa', 'piegato', 'mani_giu'];
    const busy = s => s.penaltyBox || s.waitInBox || s.expelled || !s.body3D;
    const men = () => skaters.filter(s => s.onIce && !s.isGoalie && !busy(s));
    let P = null;                                       // { why, who: Map(giocatore -> parte), pair, solo, ref }

    // una parte: passi in fila. { id, dur, go: punto da raggiungere, v: andatura, at: chi o che cosa guarda, flip }
    const role = (s, steps, wait) => ({ s, steps, i: 0, t: -(wait || 0), clip: rnd(0, 1.5) });
    function begin(why, ctx) {
        const who = new Map(), all = men(), used = new Set(), g = ctx.g || null;
        P = { why, who, g, off: ctx.off || null, vic: ctx.vic || null, t: 0, ref: null, pair: null, solo: null, side: 1 };
        const give = (s, steps, wait) => { used.add(s); const r = role(s, steps, wait); who.set(s, r); return r; };
        const idle = mix(IDLE), next = () => { const k = idle.shift(); idle.push(k); return k; };
        const C = g ? g.mesh.position : ctx.off ? ctx.off.mesh.position : V(0, 0, 0), own = g ? g.team : null;
        const free = (team, r) => all.filter(s => !used.has(s) && (!team || s.team === team) && flat(s.mesh.position, C) < r && !(s.stunTimer > 0)).sort((a, b) => flat(a.mesh.position, C) - flat(b.mesh.position, C));
        if (g) {
            // la scena sta da una parte del portiere, la telecamera del primo piano dall'altra (side: verso x della scena)
            const left = own === 'home' ? -1 : 1, near = free(null, 6)[0]; P.side = ctx.consegna ? left : near ? Math.sign(near.mesh.position.x - C.x) || 1 : 1;
            const out = -Math.sign(C.z), foes = own === 'home' ? 'guest' : 'home', a = free(foes, 8)[0], d = free(own, 8)[0];
            // davanti alla porta: chi difende va a muso duro da chi ha disturbato il portiere
            if (a && d && Math.random() < 0.55) {
                const M = V(C.x + P.side * (rnd(1.8, 2.3) + (ctx.consegna ? 0.9 : 0)), 0, C.z + out * rnd(1.5, 2.3)), k = Math.random() < 0.5;
                const u = V(rnd(-0.4, 0.4), 0, out).normalize(), A = M.clone().addScaledVector(u, 0.47), B = M.clone().addScaledVector(u, -0.47), push = Math.random() < 0.5;
                give(a, [{ id: push ? 'fatto_spinto' : 'petto', go: A, v: 3.4, at: d, dur: push ? 2.2 : 3.6 }, { id: 'mani_giu', dur: 2.4 }, { walk: true, to: 'bench' }]);
                give(d, [{ id: 'petto', go: B, v: 3.8, at: a, dur: push ? 1.7 : 3.6 }, { id: k ? 'discute' : 'protesta', at: a, dur: 3 }, { walk: true }]);
                P.pair = { a, d, M };
            }
            // un compagno va dal portiere e gli batte la stecca sui gambali
            const p = free(own, 9)[0];
            if (p && !ctx.consegna && Math.random() < (P.pair ? 0.3 : 0.7)) {
                give(p, [{ id: 'gambali', go: V(C.x + P.side * 0.92, 0, C.z + out * 0.85), v: 3, at: g, dur: 3 }, { walk: true }], rnd(0.1, 0.5));
            }
            // chi ha tirato si dispera
            const sh = typeof lastScoringSkater !== 'undefined' && lastScoringSkater;
            if (sh && all.includes(sh) && !used.has(sh) && sh.team !== own && Math.random() < 0.6) give(sh, [{ id: 'incredulo', dur: 2.6, at: g }, { walk: true, to: 'bench' }]);
        } else if (ctx.off && ctx.vic) {
            // fallo: un compagno di chi l'ha subito va a chiedere conto, un altro protesta con l'arbitro
            const m = free(ctx.vic.team, 9)[0], o = free(ctx.off.team, 12).find(s => s !== ctx.off), ref = referees.slice().sort((a, b) => flat(a.mesh.position, C) - flat(b.mesh.position, C))[0];
            if (m && m !== ctx.vic && Math.random() < 0.6) give(m, [{ id: 'protesta', go: C.clone().lerp(m.mesh.position, 1.5 / Math.max(1.6, flat(C, m.mesh.position))).setY(0), v: 3.4, at: ctx.off, dur: 4 }, { walk: true }], 0.3);
            if (o && ref && Math.random() < 0.6) give(o, [{ id: Math.random() < 0.5 ? 'mani_giu' : 'discute', at: ref, dur: 3.2 }, { walk: true }], 0.2);
        }
        // due compagni si parlano mentre vanno verso l'ingaggio
        mix(['home', 'guest']).forEach(team => {
            const L = all.filter(s => s.team === team && !used.has(s)); if (L.length < 2 || Math.random() > 0.65) return;
            const [a, b] = L.sort((x, y) => flat(x.mesh.position, L[0].mesh.position) - flat(y.mesh.position, L[0].mesh.position));
            if (flat(a.mesh.position, b.mesh.position) > 15) return;
            const M = a.mesh.position.clone().lerp(b.mesh.position, 0.5).setY(0), u = b.mesh.position.clone().sub(a.mesh.position).setY(0).normalize();
            give(a, [{ id: 'discute', go: M.clone().addScaledVector(u, -0.62), v: 2.8, at: b, dur: 4.5 }, { walk: true }]);
            give(b, [{ id: next(), go: M.clone().addScaledVector(u, 0.62), v: 2.8, at: a, dur: 2.6 }, { id: 'discute', at: a, dur: 3 }], 0.2);
            P.talk = { a, b };
        });
        // gli altri: rallentano, si sistemano, guardano, vanno alla panchina
        all.filter(s => !used.has(s)).forEach((s, i) => {
            const r = give(s, i % 3 === 2 ? [{ walk: true, to: 'bench' }] : [{ id: next(), dur: rnd(2.4, 3.6) }, { walk: true }, { id: next(), dur: 3 }], rnd(0, 0.5));
            if (i % 3 !== 2 && !P.solo) P.solo = r.s;
        });
        if (!P.solo) P.solo = all.find(s => !(P.pair && (P.pair.a === s || P.pair.d === s))) || null;
        if (g && ctx.consegna) takePuck(g);
        return P;
    }

    // ---------------------------------------------------------------- movimento
    const turn = (s, yaw, rate, dt) => { const d = wrap(yaw - s.rotationY); s.rotationY += Math.sign(d) * Math.min(Math.abs(d), rate * dt); };
    function glideTo(s, x, z, vmax, dt) {
        const p = s.mesh.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), v = Math.min(vmax, 0.35 + d * 1.7), k = 1 - Math.exp(-4 * dt);
        s.velocity.x += (dx / (d || 1) * v - s.velocity.x) * k; s.velocity.z += (dz / (d || 1) * v - s.velocity.z) * k;
        turn(s, Math.atan2(-dx, -dz), 4.2, dt); return d;
    }
    function apart(s, dt) {
        const p = s.mesh.position;
        skaters.concat(referees).forEach(o => {
            if (o === s || !(o.onIce || o.isGoalie && !o.pulled || referees.includes(o)) || o.penaltyBox) return;
            const x = p.x - o.mesh.position.x, z = p.z - o.mesh.position.z, d = Math.hypot(x, z), min = P && P.pair && [P.pair.a, P.pair.d].includes(s) && [P.pair.a, P.pair.d].includes(o) ? 0.88 : 0.98;
            if (d > 0.01 && d < min) { const k = Math.min(min - d, 2.5 * dt) / d; p.x += x * k; p.z += z * k; }
        });
    }
    // fuori dalla linea fra il portiere e la telecamera del suo primo piano
    function clearLens(s, dt) {
        if (!P.g || P.t > 4) return;
        const g = P.g.mesh.position, out = -Math.sign(g.z), p = s.mesh.position, cx = -P.side * 0.9, cz = out * 3.2, L = Math.hypot(cx, cz), x = p.x - g.x, z = p.z - g.z, k = Math.max(0.4, Math.min(L, (x * cx + z * cz) / L)), d = Math.hypot(x - cx / L * k, z - cz / L * k);
        if (d < 1.05) { p.x += P.side * Math.min(1.05 - d, 3.2 * dt); if (Math.abs(x) < 0.7 && Math.abs(z) < 0.8) p.z += out * dt; }
    }
    function act(r, dt) {
        const s = r.s, p = s.mesh.position, st = r.steps[Math.min(r.i, r.steps.length - 1)]; r.t += dt; r.clip += dt;
        const speed = Math.hypot(s.velocity.x, s.velocity.z);
        let id = null, t = r.clip, flip = false;
        if (r.t < 0 || speed > 3.4 && !st.go) {                    // ancora lanciato: si lascia andare, girando un poco
            if (!r.bend) r.bend = rnd(-0.5, 0.5);
            const a = r.bend * dt, x = s.velocity.x * Math.cos(a) + s.velocity.z * Math.sin(a), z = -s.velocity.x * Math.sin(a) + s.velocity.z * Math.cos(a); s.velocity.x = x; s.velocity.z = z;
            s.velocity.multiplyScalar(Math.exp(-1.5 * dt)); if (speed > 0.8) turn(s, Math.atan2(-s.velocity.x, -s.velocity.z), 3, dt);
            if (r.t >= 0) r.t = Math.max(0, r.t - dt);
        } else if (st.walk) {
            if (!st.p) {                                            // meta: la panchina o un punto più verso il centro della pista
                const bz = s.team === 'home' ? 7 : -7; st.p = st.to === 'bench' ? V(rinkWidth / 2 - 1.6, 0, bz + rnd(-3, 3)) : V(p.x * 0.6 + rnd(-3, 3), 0, p.z * 0.62 + rnd(-2, 2)); st.v = rnd(1.3, 2.2); st.id = st.to === 'bench' ? 'panca_alta' : any(['lento', 'panca_alta']);
            }
            const d = glideTo(s, st.p.x, st.p.z, st.v, dt); id = st.id;
            if (d < 0.6) { r.i = Math.min(r.i + 1, r.steps.length - 1); if (r.steps[r.i] === st) r.steps.push({ id: any(IDLE), dur: 3 }), r.i++; r.t = 0; r.clip = 0; }
        } else {
            const face = st.at && (st.at.mesh ? st.at.mesh.position : st.at);
            if (st.go && !st.there && r.t < 2.6) {
                const d = glideTo(s, st.go.x, st.go.z, st.v || 2.6, dt); id = 'lento';
                if (d < 1.1 && face) turn(s, yawTo(p, face), 9, dt);
                if (d < 0.14) { st.there = true; r.t = 0; r.clip = 0; }
            } else {
                if (st.go && !st.there) { st.there = true; r.t = 0; r.clip = 0; }
                s.velocity.multiplyScalar(Math.exp(-(st.go ? 8 : 1.3) * dt)); id = st.id; flip = st.flip;
                if (face) turn(s, yawTo(p, face), 3.4, dt);
                if (!st.new) { st.new = true; r.clip = 0; t = 0; }
                if (r.t > st.dur) { r.i++; if (r.i >= r.steps.length) r.steps.push({ walk: true }); r.t = 0; r.clip = 0; }
            }
        }
        p.addScaledVector(s.velocity, dt); p.y = 0; apart(s, dt); clearLens(s, dt);
        constrainToCurvedRink(p, s.velocity, 0.72, 0.2); if (typeof collideSkaterWithGoals === 'function') collideSkaterWithGoals(s, dt, false);
        s.mesh.rotation.set(0, s.rotationY, 0); s.leanZ = 0;
        if (id) AF.play(s, id, t, flip); else poseSkating(s, speed, dt, 0);
    }
    function update(dt, except) {
        if (!P) begin('freeze', {});
        P.t += dt;
        men().forEach(s => {
            if (s === except || except && except.has && except.has(s)) return;
            if (s.stunTimer > 0) {                                  // finisce di cadere e si rialza
                s.stunTimer = Math.max(0, s.stunTimer - dt); s.velocity.multiplyScalar(Math.exp(-2 * dt)); s.mesh.position.addScaledVector(s.velocity, dt); constrainToCurvedRink(s.mesh.position, s.velocity, 0.72, 0.35); poseStunned(s, dt); return;
            }
            if (!P.who.has(s)) P.who.set(s, role(s, [{ id: any(IDLE), dur: 3 }, { walk: true }]));
            act(P.who.get(s), dt);
        });
    }

    // ---------------------------------------------------------------- l'arbitro prende il disco dal portiere
    function takePuck(g) {
        const yaw = g.team === 'home' ? 0 : Math.PI, f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), l = V(-Math.cos(yaw), 0, Math.sin(yaw));      // davanti e a sinistra del portiere
        const r = referees.filter(k => k.body3D).sort((a, b) => flat(a.mesh.position, g.mesh.position) - flat(b.mesh.position, g.mesh.position))[0]; if (!r) return;
        P.ref = { r, at: g.mesh.position.clone().addScaledVector(l, 1.02).addScaledVector(f, 0.62).setY(0), g };
    }
    function ref(r, dt) {
        if (!P || !P.ref || P.ref.r !== r || typeof goalieFreeze === 'undefined' || !goalieFreeze || goalieFreeze.g !== P.ref.g) return false;
        const f = goalieFreeze, A = P.ref, c = F.aprende, t = Math.max(0, f.t - GOALIE_FREEZE_LEAD) * (f.clip.rate || 1), d = flat(r.mesh.position, A.at);
        if (d > 0.1 && t < f.clip.disco - 1.1) {
            const v = Math.min(6.5, 0.4 + d * 2.6), dx = A.at.x - r.mesh.position.x, dz = A.at.z - r.mesh.position.z; r.sign = null;
            r.velocity.set(dx / d * v, 0, dz / d * v); r.mesh.position.addScaledVector(r.velocity, dt); turn(r, d > 1.4 ? Math.atan2(-dx, -dz) : yawTo(r.mesh.position, A.g.mesh.position), 7, dt); r.mesh.rotation.y = r.rotationY;
            if (d > 1) { window.HIL_PLAYS.ref.move(r, dt, A.g.mesh.position.x, A.g.mesh.position.z); return true; }
        } else { r.velocity.set(0, 0, 0); r.mesh.position.set(A.at.x, 0, A.at.z); turn(r, yawTo(A.at, A.g.mesh.position), 6, dt); r.mesh.rotation.y = r.rotationY; }
        AF.play(r, 'aprende', Math.max(0, 1.2 + (t - f.clip.disco))); return true;      // la mano arriva quando il portiere porge
    }

    // ---------------------------------------------------------------- inquadrature
    // da che parte riprendere: l'angolo con meno gente in mezzo, dentro la pista
    function angle(p, want, D, skip) {
        const folk = skaters.filter(s => (s.onIce || s.isGoalie && !s.pulled) && !skip.includes(s)).concat(referees.filter(r => !skip.includes(r))); let best = want, low = 1e9;
        for (let i = 0; i < 24; i++) {
            const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12, dx = -Math.sin(a), dz = -Math.cos(a), cam = V(p.x + dx * D, 0, p.z + dz * D), in_ = cam.clone(); constrainToCurvedRink(in_, null, 0.5, 0);
            let c = Math.ceil(i / 2) * 0.3 + in_.distanceTo(cam) * 9;
            folk.forEach(o => { const x = o.mesh.position.x - p.x, z = o.mesh.position.z - p.z, k = Math.max(0, Math.min(D, x * dx + z * dz)); c += Math.max(0, 1 - Math.hypot(dx * k - x, dz * k - z)) * 7; });
            [-1, 1].forEach(e => { const z = e * (goalOffsetZ + 0.5) - p.z, x = -p.x, k = Math.max(0, Math.min(D, x * dx + z * dz)); c += Math.max(0, 1.9 - Math.hypot(dx * k - x, dz * k - z)) * 8; });
            if (c < low) { low = c; best = a; }
        }
        return best;
    }
    let lastShot = null;
    function shot(f) {
        if (!P) return null;
        const G = Math.sign(f.g.mesh.position.z), kinds = [];
        if (P.pair && P.t < 3.2) kinds.push('coppia', 'coppia');
        if (P.solo) kinds.push('uno'); if (P.talk) kinds.push('due'); kinds.push('rete');
        const kind = any(kinds.filter(k => k !== lastShot).length ? kinds.filter(k => k !== lastShot) : kinds); lastShot = kind;
        const track = (list, D, h, y, want) => {
            const c = () => list.reduce((a, s) => a.add(s.mesh.position), V(0, 0, 0)).multiplyScalar(1 / list.length), a0 = angle(c(), want, D, list); let q = null;
            const TV = window.HIL_TV;
            if (TV && Math.random() < 0.6) { const cam = TV.tele({ at: () => c().setY(y), size: k => (list.length > 1 ? 2.3 : 1.9) - 0.3 * k, skip: list, face: () => want }); return t => cam(Math.min(1, t / 2.8)); }      // dalla tribuna, col teleobiettivo
            return t => { const p = c(); q = q ? q.lerp(p, 0.08) : p; const a = a0 + t * 0.045, d = D - t * 0.12, e = V(q.x - Math.sin(a) * d, h, q.z - Math.cos(a) * d); constrainToCurvedRink(e, null, 0.4, 0); return [e, V(q.x, y, q.z)]; };
        };
        if (kind === 'coppia') return { kind, dur: 2.8, cam: track([P.pair.a, P.pair.d], 3.3, 1.6, 1.25, yawTo(P.pair.a.mesh.position, P.pair.d.mesh.position) + Math.PI / 2) };
        if (kind === 'due') return { kind, dur: 2.8, cam: track([P.talk.a, P.talk.b], 3.6, 1.65, 1.2, yawTo(P.talk.a.mesh.position, P.talk.b.mesh.position) + Math.PI / 2) };
        if (kind === 'uno') return { kind, dur: 2.8, cam: track([P.solo], 2.7, 1.55, 1.35, P.solo.rotationY + 0.5) };
        // la telecamera dietro la rete
        if (window.HIL_TV) { const cam = HIL_TV.net(G); return { kind, dur: 2.8, cam: t => cam(Math.min(1, t / 2.8)) }; }
        return { kind, dur: 2.8, cam: t => [V(0.5 - t * 0.25, 1.75, G * (goalOffsetZ + 3.3)), V(0, 0.75, G * (goalOffsetZ - 5))] };
    }

    // ---------------------------------------------------------------- in attesa dell'ingaggio, durante la regia
    let W = new Map(), wf = -9;
    function stand(dt, skip) {
        const fr = window.HIL_POSE ? window.HIL_POSE.frame : 0; if (fr - wf > 5) W = new Map(); wf = fr;
        men().forEach(s => {
            if (skip && skip.includes(s)) return;
            let w = W.get(s); if (!w) W.set(s, w = { id: any(IDLE), t: rnd(0, 2), end: rnd(3, 6) });
            w.t += dt; if (w.t > w.end) { w.id = any(IDLE.filter(k => k !== w.id)); w.t = 0; w.end = rnd(3, 5); }
            AF.play(s, w.id, w.t);
        });
    }
    window.HIL_LIFE = { begin, update, ref, shot, stand, get plan() { return P; }, end() { P = null; } };
})();
