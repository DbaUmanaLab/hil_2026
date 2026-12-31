// --- src/game/PlayAnimator.js ---
// Tiri, passaggi, conduzione, frenata con ripartenza, ingaggio e gesti dell'arbitro dai video (src/game/PlayMotionsData.js,
// generato da tools/generate_play_moves.py), scelti dallo stato del giocatore. Solo aspetto: disco, corsa e decisioni restano
// a index.html. Il gesto comincia poco prima del colpo e raggiunge il disco in circa un
// decimo di secondo: il disco parte in quell'istante (PuckStick.js), poi prosegue al ritmo vero. Il caricamento si vede tenendo premuto il tiro.
//   update(s, dt, i)  una volta per frame, prima della posa. i: { swing: rilascio appena avvenuto, charge 0..1, stop, held: ha il
//                     disco, back: il disco è tornato sulla pala, near: avversario più vicino (m), speed }. s.playNext descrive il rilascio: { kind: 'shot' | 'pass' |
//                     'faceoff', power, oneTimer, dist, won, x, z: direzione del disco }. Restituisce true se la posa è di una mossa
//   apply(s)          dopo la posa di gioco. I raccordi li fa src/game/PoseBlend.js
//   ready(s, dt, k)   centro all'ingaggio (k: velocità con cui si mette in posizione)
//   hold(s)           mentre protegge il disco: dov'è la pala { x, z } (mondo), perché il disco vero stia lì; altrimenti null.
//                     Mosse di protezione da src/game/CarryMovesData.js; accese per tutti; ?protezione=0 / 1 nell'indirizzo
//                     le spegne e riaccende (resta memorizzato), come HIL_PLAYS.shield
//   ref               arbitro: move, gesture, faceoff
(function () {
    const N = window.HIL_FINAL_MOVES || {}, D = window.HIL_PLAY_MOVES && Object.assign({}, window.HIL_PLAY_MOVES, N.secco && { secco: N.secco, largo: N.largo }), C = window.HIL_CLIPS;      // secco, largo: dalla finale
    if (!D || !C || typeof THREE === 'undefined') return;
    const G = window.HIL_CARRY_MOVES; if (G) Object.assign(D, G);
    let shield = !!G;
    try {
        const m = /[?&]protezione=([01])/.exec(location.search);
        if (m) localStorage.setItem('hil_protezione', m[1]);
        shield = !!G && localStorage.getItem('hil_protezione') !== '0';
    } catch (e) { /* senza memoria del browser resta com'è */ }
    const at = (c, f) => (f - c.f0) / c.sfps, end = c => (c.n - 1) / c.fps;
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    // [fotogramma da cui parte il gesto, secondi per arrivare al colpo]
    const HITS = { schiaffo: [15, 0.12], polso: [1190, 0.1], trascinato: [235, 0.1], finta: [180, 0.12], prima: [272, 0.1], incorsa: [309, 0.1], ingaggio: [84, 0.12], ingaggiodietro: [259, 0.12] };
    if (D.secco) Object.assign(HITS, { secco: [D.secco.f0 + 4, 0.1], largo: [D.largo.f0 + 11, 0.13] });
    const SLAP = 0.55, LOAD = [-24, 3];                    // da questa carica in su il tiro diventa uno schiaffo

    function pick(s, n, i) {
        if (n.kind === 'pass') return i.speed > 4.5 ? 'incorsa' : 'prima';
        if (n.kind === 'faceoff') return n.won ? 'ingaggiodietro' : 'ingaggio';
        if (n.oneTimer && !n.free && D.secco && n.dist > 7 && s.play.id !== 'carica' && Math.random() < 0.6) return 'secco';      // al volo dal punto, senza caricare
        if (n.oneTimer || n.power >= SLAP) return 'schiaffo';
        if (n.free) return i.speed > 5 ? 'trascinato' : 'polso';              // disco colpito al volo: un gesto che sa dov'è la pala
        if (n.power >= 0.4) return null;                   // via di mezzo: tiro di forza (src/game/ShotAnimator.js)
        if (n.dist < 6 && Math.random() < 0.35) return D.largo && Math.random() < 0.5 ? 'largo' : 'finta';
        return i.speed > 5 ? 'trascinato' : 'polso';
    }
    // ---------- protezione del disco: il corpo sta fra l'avversario e il disco
    const B = new THREE.Vector3(), SHIELD = new Set(['scudo', 'rovescio', 'unamano']), NEAR = 2.7, FARTHER = 3.5;
    function foeOf(s) {                                       // avversario più vicino: distanza, da che parte (positivo: sinistra), quanto si avvicina
        let o = null, d = 99;
        for (const k of skaters) if (k.team !== s.team && k.onIce && !k.isGoalie && !(k.stunTimer > 0)) { const q = Math.hypot(k.mesh.position.x - s.mesh.position.x, k.mesh.position.z - s.mesh.position.z); if (q < d) { d = q; o = k; } }
        if (!o) return null;
        const x = o.mesh.position.x - s.mesh.position.x, z = o.mesh.position.z - s.mesh.position.z;
        return { d, a: wrap(Math.atan2(-x, -z) - s.rotationY), close: ((s.velocity.x - o.velocity.x) * x + (s.velocity.z - o.velocity.z) * z) / (d || 1) };
    }
    // la pala di quella mossa resta dentro la pista
    function fits(s, id) {
        const b = D[id].blade[0]; s.mesh.updateMatrixWorld(true); s.mesh.localToWorld(B.fromArray(b)); const x = B.x, z = B.z;
        constrainToCurvedRink(B, null, 0.2, 0); return Math.hypot(B.x - x, B.z - z) < 0.02;
    }
    function carry(s, p, dt, i) {
        const was = p.id, mine = SHIELD.has(was), f = i.held ? foeOf(s) : null;
        p.deke = Math.max(0, (p.deke || 0) - dt); p.keep = Math.max(0, (p.keep || 0) - dt);
        if (was === 'cambio' || was === 'cambiodx') {
            p.t += dt;
            if (i.held && p.t < end(p.c)) return true;
            p.id = null; p.keep = 0;
        } else if (mine || was === 'palleggio') p.t += dt;
        if (!i.held || i.speed > 11 || (window.HIL_PUCK && window.HIL_PUCK.pending(s))) { if (mine || was === 'palleggio') p.id = null; return false; }
        const near = f && f.d < (mine ? FARTHER : NEAR);
        if (near) {
            p.calm = 0;
            if (Math.abs(f.a) < 0.6 && f.d < 3 && f.close > 2.5 && i.speed > 2.5 && !p.deke && fits(s, 'scudo') && fits(s, 'rovescio')) { p.deke = 3; start(s, p, f.a > 0 ? 'cambiodx' : 'cambio', 0); return true; }
            // cambia lato solo quando l'avversario è passato davvero dall'altra parte
            const sn = Math.sin(f.a), left = mine && Math.abs(sn) < 0.35 ? was === 'scudo' : sn > 0;
            let id = left ? 'scudo' : i.speed > (was === 'unamano' ? 3 : 3.6) ? 'unamano' : 'rovescio';
            if (!fits(s, id)) { id = 'unamano'; if (i.speed < 2 || !fits(s, id)) id = null; }
            if (id && id !== was && (!mine || !p.keep)) { start(s, p, id, 0); p.keep = 0.45; } else if (!id && mine) p.id = null;
            return !!p.id && p.id !== 'conduzione';
        }
        if (mine && !p.keep) p.id = null;
        // fermo o lento e nessuno addosso: palleggia
        p.calm = i.speed < 2.2 && (!f || f.d > 3) ? (p.calm || 0) + dt : 0;
        if (!p.id && p.calm > 0.35 && fits(s, 'palleggio')) start(s, p, 'palleggio', 0);
        else if (p.id === 'palleggio' && (i.speed > 3 || (f && f.d < 2.8))) p.id = null;
        return !!p.id && p.id !== 'conduzione';
    }
    const BACK = 24;                                         // fotogrammi: finita la mossa il disco torna davanti con la pala, non si perde
    const FRONT = 0.94, SLIDE = 0.2;                         // dove sta il disco senza protezione; metri per fotogramma: scorre, non salta
    function hold(s) {
        const p = s.play, f = window.HIL_POSE.frame;
        if (!shield || !p || !s.stickGroup || Math.abs((p.frame || 0) - f) > 2) { if (p) p.guard = p.spot = null; return null; }
        const swing = !!(p.hitIn && p.id);
        if (p.id && G[p.id]) { p.guard = f; p.away = false; } else if (p.guard == null || f - p.guard > BACK) { p.guard = p.spot = null; return null; }
        if (swing) p.away = true;                            // tiro o passaggio: il disco torna davanti, dove lo colpisce il gesto
        s.mesh.updateMatrixWorld(true); s.stickGroup.localToWorld(B.set(-0.02, -1.31, -0.09));
        // stecca alzata per un attimo (raccordo fra due gesti): il disco sta davanti
        const low = !p.away && B.y < 0.4; s.mesh.worldToLocal(B);
        const x = low ? B.x : 0, z = low ? B.z : -FRONT, q = p.spot || (p.spot = { x: 0, z: -FRONT, f });
        if (q.f !== f) { const d = Math.hypot(x - q.x, z - q.z), k = Math.min(1, SLIDE * Math.min(4, f - q.f) / (d || 1)); q.x += (x - q.x) * k; q.z += (z - q.z) * k; q.f = f; }
        if (p.away && Math.hypot(q.x, q.z + FRONT) < 0.03) { p.guard = p.spot = null; return null; }
        s.mesh.localToWorld(B.set(q.x, 0, q.z));
        return { x: B.x, z: B.z };
    }
    function start(s, p, id, from, hitIn) {
        p.id = id; p.c = D[id]; p.t = from; p.from = from; p.hitIn = hitIn || 0; p.f = 0; p.on = 0; p.aim = 0; p.dir = null; p.reach = null;
    }
    function update(s, dt, i) {
        if (!s.body3D || !s.stickGroup) return false;
        const p = s.play || (s.play = { id: null, yaw: 0 }), frame = window.HIL_POSE.frame;
        if (p.frame !== frame - 1) { p.id = null; p.yaw = 0; }          // ripresa dopo una pausa, un replay...
        p.frame = frame;
        p.idle = p.id ? 0 : (p.idle == null ? 9 : p.idle) + dt;              // secondi dall'ultima mossa
        const was = p.id, n = i.swing ? s.playNext : null;
        if (i.swing) s.playNext = null;
        if (i.stop) p.id = null;
        else if (i.swing) {
            const id = n && pick(s, n, i);
            if (id) {
                const loaded = p.id === 'carica' && id === 'schiaffo', H = HITS[id];
                start(s, p, id, loaded ? p.t : at(D[id], H[0]), loaded ? 0.15 : H[1]);
                if (n.x || n.z) p.dir = Math.atan2(-n.x, -n.z);
            } else p.id = null;
        } else if (i.charge >= SLAP) {
            if (p.id !== 'carica') { start(s, p, 'carica', at(D.schiaffo, LOAD[0])); p.c = D.schiaffo; }
            p.t = Math.min(at(p.c, LOAD[1]), p.t + dt * p.c.rate);
        } else if (p.id === 'carica' || i.charge > 0) p.id = null;
        else if (p.id === 'riparti') turnStep(s, p, dt);
        else if (shield && (!p.id || p.id === 'conduzione' || G[p.id]) && carry(s, p, dt, i)) { /* mossa di protezione */ }
        else if (!p.id && s.skateMode === 'stop' && Math.abs(s.revTurn || 0) > 2.3 && i.speed > 5.5 && !i.held) {      // inversione di corsa da lanciati
            start(s, p, 'riparti', at(D.riparti, 668)); p.r0 = s.rotationY; p.side = Math.sign(s.revTurn); p.tot = Math.abs(s.revTurn);
        } else if (p.id === 'conduzione') {
            p.t += dt;
            if (!i.held || i.speed < 1.2 || i.speed > 10) p.id = null;
            else if (i.near > 4 && (p.far = (p.far || 0) + dt) > 0.5) p.id = null; else if (i.near <= 4) p.far = 0;
        } else if (!p.id && i.held && !(window.HIL_PUCK && window.HIL_PUCK.pending(s)) && i.near < 3 && i.speed > 2 && i.speed < 9) start(s, p, 'conduzione', 0);
        if (!p.id) { if (was) s.moT = 0; p.yaw *= Math.exp(-10 * dt); return false; }     // moT: il raccordo con la pattinata riparte morbido
        p.on += dt;
        if (p.hitIn) {                                                    // colpo e accompagnamento
            const c = p.c; p.f += dt;
            p.t = p.f < p.hitIn ? p.from + (c.hit - p.from) * p.f / p.hitIn : c.hit + (p.f - p.hitIn) * c.rate;
            if (p.t >= end(c) || (i.back && p.f > p.hitIn + 0.3)) { p.id = null; s.moT = 0; return false; }
            // il corpo si volta verso dove va il disco, poi torna sulla corsa
            const turn = p.reach != null && p.f <= p.hitIn ? p.reach : p.dir == null ? 0 : clamp(wrap(p.dir - s.rotationY - (c.aim || 0)), -0.7, 0.7) * (1 - ss((p.f - p.hitIn - 0.1) / 0.45));
            p.yaw += (turn - p.yaw) * (1 - Math.exp(-(p.reach != null && p.f <= p.hitIn ? 40 : 22) * dt));
        } else p.yaw *= Math.exp(-10 * dt);
        return true;
    }
    // frenata e ripartenza: il gesto segue il giro vero del giocatore (più o meno veloce del video)
    function turnStep(s, p, dt) {
        const c = p.c, Y = c.yaw, done = clamp(wrap(s.rotationY - p.r0) * p.side < -0.5 ? 1 : wrap(s.rotationY - p.r0) * p.side / p.tot, 0, 1);
        const y = t => { const x = clamp(t * c.fps, 0, c.n - 1.001), i = Math.floor(x); return (Y[i] + (Y[i + 1] - Y[i]) * (x - i)) / Math.PI; };
        let t = p.t + dt; const max = p.t + 2.6 * dt;
        while (t < max && y(t) < done) t += dt * 0.2;
        p.t = t; p.off = (y(t) - done) * p.tot * p.side;
        if (p.t >= end(c) || (p.on > 0.35 && done < 0.1 && s.skateMode !== 'stop')) p.id = null;
    }

    // la stessa mossa con destra e sinistra scambiate
    const SWAP = { L: 'R', R: 'L' }, swap = k => /[LR]$/.test(k) ? k.slice(0, -1) + SWAP[k.slice(-1)] : k;
    const mq = a => a.map(q => [q[0], -q[1], -q[2], q[3]]), mp = a => a.map(v => [-v[0], v[1], v[2]]);
    function mirrored(c) {
        if (c.twin) return c.twin;
        const t = Object.assign({}, c, { tracks: {}, arms: {} });
        for (const k in c.tracks) { const T = c.tracks[k]; t.tracks[swap(k)] = { q: mq(T.q) }; if (T.p) t.tracks[swap(k)].p = mp(T.p); }
        for (const k in c.arms) t.arms[swap(k)] = mq(c.arms[k]);
        return c.twin = t;
    }
    const ARMS = ['leftArmPivot', 'leftElbowPivot', 'rightArmPivot', 'rightElbowPivot'], keep = ARMS.map(() => new THREE.Quaternion());
    function apply(s) {
        const p = s.play;
        if (!p || p.frame !== window.HIL_POSE.frame) return false;
        if (!p.id) { if (Math.abs(p.yaw) > 0.002) s.mesh.rotation.y += p.yaw; return false; }
        if (p.id === 'riparti' && p.side < 0) {
            // verso destra: gambe e busto specchiati, ma la stecca resta nelle mani di sempre
            const c = mirrored(p.c), st = c.stick;
            ARMS.forEach((k, i) => keep[i].copy(s[k].quaternion)); c.stick = null;
            C.apply(s, c, p.t); c.stick = st;
            ARMS.forEach((k, i) => s[k].quaternion.copy(keep[i]));
            updateSkaterStickPose(s);
        } else {
            C.apply(s, p.c, p.t);
            if (!p.hitIn && p.id !== 'carica' && p.id !== 'palleggio' && window.HIL_SKATE_ANIM) window.HIL_SKATE_ANIM.under(s);      // in curva le gambe incrociano anche portando il disco
            s._stickFrame = -1;                                           // la stecca è quella del gesto, non quella delle mani
        }
        s.clipFast = p.hitIn || p.id === 'riparti' ? window.HIL_POSE.frame : null;
        if (p.id === 'riparti') { s.mesh.rotation.y = s.rotationY + clamp(p.off || 0, -1.1, 1.1); s.mesh.rotation.z = 0; }
        else s.mesh.rotation.y = s.rotationY + p.yaw;
        return true;
    }
    function ready(s, dt, k) {
        if (!s || !s.body3D || !s.stickGroup) return;
        const c = D.centro, T = end(c), frame = window.HIL_POSE.frame;
        s.foT = s.foFrame === frame - 1 ? Math.min(T, s.foT + dt * k) : 0; s.foFrame = frame;
        C.apply(s, c, s.foT); s._stickFrame = -1;
    }
    const v = new THREE.Vector3(), w = new THREE.Vector3();

    // ---------- arbitro
    const q = new THREE.Quaternion(), h = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Quaternion();
    // la testa guarda verso yaw (rispetto al corpo), l'inclinazione resta quella del gesto
    function look(r, yaw, dt) {
        q.copy(r.hipGroup.quaternion).multiply(r.bodyPivot.quaternion);
        h.copy(q).multiply(r.headGroup.quaternion); e.setFromQuaternion(h, 'YXZ');
        const torso = v.set(0, 0, -1).applyQuaternion(q), t = Math.atan2(-torso.x, -torso.z);
        const want = clamp(wrap(yaw - t), -1.2, 1.2), have = r.lookY || 0;       // passando dietro le spalle la testa fa il giro davanti
        r.lookY = have + clamp(want - have, -5 * dt, 5 * dt); e.y = t + r.lookY;
        r.headGroup.quaternion.copy(q.invert()).multiply(h.setFromEuler(e));
    }
    const R = id => D['r_' + id];
    // gesto, o più gesti di fila: [[nome, fotogramma iniziale, finale]]. face: verso del corpo; twin: braccio dall'altra parte
    function gesture(r, list, o) {
        r.sign = Object.assign({ list: list.map(x => typeof x === 'string' ? [x] : x), i: 0, t: 0, hold: 0 }, o);
    }
    // braccio destro (o sinistro, specchiato) verso un punto: dei due versi possibili quello più vicino a come guarda già
    function point(r, x, z, id, o) {
        const a = Math.atan2(-(x - r.mesh.position.x), -(z - r.mesh.position.z)), A = a + 1.4, B = a - 1.4;
        const twin = Math.abs(wrap(B - r.rotationY)) < Math.abs(wrap(A - r.rotationY));
        gesture(r, [id], Object.assign({ face: twin ? B : A, twin }, o));
    }
    function sign(r, dt) {
        const g = r.sign; if (!g) return false;
        const L = g.list[g.i], c0 = R(L[0]), c = g.twin ? mirrored(c0) : c0, a = L[1] ? at(c0, L[1]) : 0, b = L[2] ? at(c0, L[2]) : end(c0);
        g.t += dt;
        C.apply(r, c, Math.min(b, a + g.t));
        if (g.face != null) { r.rotationY += clamp(wrap(g.face - r.rotationY), -7 * dt, 7 * dt); r.mesh.rotation.y = r.rotationY; }
        if (a + g.t >= b + (g.i === g.list.length - 1 ? g.hold : 0)) { if (++g.i >= g.list.length) r.sign = null; else g.t = 0; }
        return true;
    }
    // una volta per frame, con posizione e verso già scritti: gesto in corso, pattinata o posa ferma. at: punto che guarda
    function move(r, dt, x, z) {
        if (!r.body3D) return false;
        const m = r.gait || (r.gait = { t: 0, v: 0, on: false }), P = r.mesh.position, frame = window.HIL_POSE.frame;
        if (m.frame === frame - 1 && dt > 0) { const d = Math.hypot(P.x - m.x, P.z - m.z) / dt; m.v += ((d > 25 ? 0 : d) - m.v) * Math.min(1, dt * 8); } else { m.v = 0; m.on = false; r.sign = null; }
        m.frame = frame; m.x = P.x; m.z = P.z;
        if (sign(r, dt)) { m.on = false; return true; }
        m.on = m.v > (m.on ? 0.9 : 1.6);
        if (m.on) { m.t += dt * clamp(0.6 + m.v * 0.08, 0.6, 1.4); C.apply(r, R('pattinata'), m.t); }
        else {
            setSkaterHockeyReadyPose(r, 0, 0);
            r.leftSkate.rotation.set(0, 0, 0); r.rightSkate.rotation.set(0, 0, 0); r.headGroup.quaternion.copy(one);
        }
        if (x != null) look(r, wrap(Math.atan2(-(x - P.x), -(z - P.z)) - r.rotationY), dt);
        return true;
    }
    // ingaggio: chi lascia il disco si china e lo tiene in mano finché dropped è falso. Scrive in out dov'è il disco (mondo)
    function faceoff(r, dt, dropped, out) {
        const c = R('ingaggio'), g = r.drop && r.drop.frame === window.HIL_POSE.frame - 1 ? r.drop : (r.drop = { t: 0, f: -1 });
        g.frame = window.HIL_POSE.frame; if (r.gait) r.gait.frame = null;
        const hold = at(c, 690), let_ = at(c, 706);
        if (!dropped) g.t = Math.min(hold, g.t + dt); else { g.t = Math.max(g.t, at(c, 684)) + dt * 1.8; if (g.f < 0 && g.t >= let_ - 0.12) g.f = 0; }
        C.apply(r, c, g.t);
        if (g.f < 0) { r.rightHandAnchor.getWorldPosition(g.p || (g.p = new THREE.Vector3())); g.p.y = Math.max(0.05, g.p.y - 0.06); out.copy(g.p); }
        else { g.f += dt; const k = Math.min(1, g.f / Math.sqrt(2 * g.p.y / 9.81)); out.set(g.p.x + (out.x - g.p.x) * k, Math.max(0.0127, g.p.y - 4.905 * g.f * g.f), g.p.z + (out.z - g.p.z) * k); }
        return out;
    }
    // chinato con le mani sulle ginocchia, in attesa
    function crouch(r, dt) {
        const c = R('chinato'), g = r.wait && r.wait.frame === window.HIL_POSE.frame - 1 ? r.wait : (r.wait = { t: at(c, 56) });
        g.frame = window.HIL_POSE.frame; if (r.gait) r.gait.frame = null;
        g.t = Math.min(at(c, 92), g.t + dt * 0.8); C.apply(r, c, g.t);
    }
    window.HIL_PLAYS = { get shield() { return shield; }, set shield(v) { shield = !!v && !!G; }, hold, update, apply, ready, SLAP, ref: { move, gesture, point, faceoff, crouch } };
})();
