// --- src/game/LaneBlock.js ---
// Scivolata e ginocchio a terra per murare tiri e passaggi, dalla finale vera (src/game/FinalMovesData.js: scivola, ginocchio).
// Il difensore vede il tiro o il passaggio in arrivo e si butta sulla linea con la stecca davanti: se il disco passa di lì lo ferma
// col corpo o lo devia con la lama; se ha sbagliato i tempi resta a terra un paio di secondi e l'attaccante lo salta.
//   update(dt)        una volta per frame di gioco, prima della fisica del disco: chi si butta, e il disco contro chi è a terra
//   Porta vuota (finale Asiago-Milano, 92:42 e 93:06): chi insegue si tuffa lungo disteso con la stecca davanti per togliere il disco.
//   step(s, dt, rdt)  muove e mette in posa chi si è buttato (dt: tempo di gioco, rdt: tempo vero). True finché dura
//   shot(s, x, z)     s sta tirando verso (x, z): chi è sulla linea può ancora buttarsi
//   user()            pulsante del contrasto senza nessuno a portata: scivolata del giocatore comandato
// Script classico: legge a runtime skaters, puck, puckPhysics, currentPuckCarrier, carrierHoldTimer, gamePace, matchConfig...
(function () {
    const F = window.HIL_FINAL_MOVES, K = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS, DIVE = (window.HIL_SCENE_MOVES || {}).tuffo_stecca, DIVE_AT = 0, FALL = (window.HIL_EDERA_MOVES || {}).gambe_su;
    if (!F || !F.scivola || !F.ginocchio || !K || !C || typeof THREE === 'undefined') return;
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const at = (c, f) => (f - c.f0) / c.sfps, end = c => (c.n - 1) / c.fps, P = s => s.mesh.position;
    const RISE = [332, 392], UP = 0.75, REST = 13, TEAM_REST = 5;                   // s: rialzata, attesa per lo stesso giocatore e per la squadra
    const EAGER = { easy: 0.55, normal: 1, hard: 1.35 };                             // quanto spesso ci si butta
    const count = { slide: 0, knee: 0, hit: 0, foul: 0 }, rest = { home: 0, guest: 0 };
    const A = new THREE.Vector3(), B = new THREE.Vector3(), H = new THREE.Vector3();
    const level = team => (team === getUserTeam() ? 'normal' : normDifficulty(matchConfig.difficulty));
    const ownZ = team => ownEnd(team) * goalOffsetZ;

    function can(s) {
        return s.onIce && !s.isGoalie && !s.isRef && s.body3D && !(s.stunTimer > 0) && !s.block && !(s.blockRest > 0) && s.lineChangeState === 'none' && currentPuckCarrier !== s;
    }
    // si butta: x, z è il punto da coprire, face il punto da guardare restando in ginocchio
    function go(s, kind, x, z, face) {
        const p = P(s), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, slide = kind !== 'ginocchio';
        const a = slide ? Math.atan2(-dx, -dz) : Math.atan2(-(face.x - p.x), -(face.z - p.z));
        const v = slide ? clamp(d * 2.6 + 1.5, 4, kind === 'tuffo' ? 9.5 : 8.5) : clamp(d * 3, 0, 4);
        s.block = { kind, t: 0, yaw: a, v, dx: dx / d, dz: dz / d, touched: false, rise: 0 };
        s.velocity.set(dx / d * v, 0, dz / d * v);
        s.stunTimer = 9; s.fall = null; s.clash = null; if (s.play) s.play.id = null; s.backing = false;
        s.blockRest = REST; rest[s.team] = TEAM_REST; count[slide ? 'slide' : 'knee']++;
        if (slide && window.gameAudio && gameAudio.playBodycheck && Math.random() < 0.5) gameAudio.playBodycheck();
        return true;
    }

    function step(s, dt, rdt) {
        const b = s.block; if (!b) return false;
        if (!(s.stunTimer > 0) || !s.onIce || gameState !== 'playing') { finish(s); return false; }
        s.stunTimer = 9; b.t += rdt;
        const c = b.kind === 'gambe_su' ? FALL : b.kind === 'scivola' ? F.scivola : b.kind === 'tuffo' ? DIVE : F.ginocchio, T = end(c) - (b.kind === 'tuffo' ? DIVE_AT : 0);
        s.rotationY = wrap(s.rotationY + clamp(wrap(b.yaw - s.rotationY), -14 * rdt, 14 * rdt));
        // striscia sul fianco e si ferma; in ginocchio frena prima
        s.velocity.multiplyScalar(Math.exp(-(b.kind === 'ginocchio' ? 3.4 : 1.9) * rdt));
        P(s).addScaledVector(s.velocity, dt);
        const reach = b.kind === 'ginocchio' ? 0.3 : 1.1, fx = -Math.sin(s.rotationY) * reach, fz = -Math.cos(s.rotationY) * reach;
        A.set(P(s).x + fx, 0, P(s).z + fz); constrainToCurvedRink(A, s.velocity, 0.45, 0.2); P(s).x = A.x - fx; P(s).z = A.z - fz;
        constrainToCurvedRink(P(s), s.velocity, 0.75, 0.2);
        P(s).y = 0; s.leanZ = 0; s.mesh.rotation.set(0, s.rotationY, 0);
        if (b.t < T) { C.apply(s, c, b.t + (b.kind === 'tuffo' ? DIVE_AT : 0)); if (b.kind !== 'scivola' && b.kind !== 'ginocchio' && b.t > 1.5) b.rise = 1; }
        else if (b.kind === 'scivola') {
            const u = (b.t - T) / UP;
            if (u >= 1) { finish(s); return false; }
            C.apply(s, K.rialzata, at(K.rialzata, RISE[0] + (RISE[1] - RISE[0]) * u)); b.rise = u;
        } else { finish(s); return false; }
        s._stickFrame = -1;
        if (b.t < 0.35) s.clipFast = window.HIL_POSE.frame;
        return true;
    }
    // perde l'equilibrio e cade di schiena dov'è, portato dalla sua velocità (src/game/EderaPlays.js)
    function fall(s) {
        if (!FALL || !go(s, 'gambe_su', P(s).x + s.velocity.x, P(s).z + s.velocity.z)) return false;
        const b = s.block, v = Math.min(5, b.v); b.yaw = s.rotationY; b.v = v; s.velocity.set(b.dx * v, 0, b.dz * v); s.blockRest = 4; rest[s.team] = 0; count.slide--;
        return true;
    }
    function finish(s) { s.block = null; s.stunTimer = 0; s.moT = 0; }

    // ---------- disco contro chi è a terra
    function seg(px, pz, a, b) {
        const x = b.x - a.x, z = b.z - a.z, l = x * x + z * z || 1e-6, t = clamp(((px - a.x) * x + (pz - a.z) * z) / l, 0, 1);
        return Math.hypot(px - a.x - x * t, pz - a.z - z * t);
    }
    function collide(s, dt) {
        const b = s.block, p = puck.position, V = puckPhysics.velocity;
        if (b.touched || b.t < 0.12 || b.rise > 0.3 || p.y > 1.1) return;
        const oc = carrierHoldTimer > 0 ? currentPuckCarrier : null;
        if (oc && (oc.team === s.team || oc.isGoalie)) return;
        s.mesh.updateMatrixWorld(true);
        s.stickGroup.localToWorld(A.set(-0.02, -1.31, -0.05)); s.rightHandAnchor.getWorldPosition(B); s.headGroup.getWorldPosition(H);
        const speed = Math.hypot(V.x, V.z), n = Math.max(1, Math.ceil(speed * dt / 0.2)), lying = b.kind !== 'ginocchio' && b.t > 0.4;
        let how = null;
        for (let i = 0; i <= n && !how; i++) {
            const k = i / n * dt, x = p.x + (oc ? 0 : V.x * k), z = p.z + (oc ? 0 : V.z * k);
            if (p.y < (lying ? 0.5 : 0.95) && seg(x, z, P(s), H) < 0.33) how = 'corpo';
            else if (p.y < 0.28 && A.y < 0.4 && seg(x, z, A, B) < 0.24) how = 'stecca';
            if (how) { p.x = x; p.z = z; }
        }
        if (!how) return;
        b.touched = true; count.hit++;
        // il disco torna verso l'esterno: addosso si smorza, sulla lama schizza via
        const g = ownZ(s.team), out = Math.sign(-g), side = Math.sign(p.x - P(s).x + (Math.random() - 0.5)) || 1, k = how === 'corpo' ? 0.16 : 0.3, v = clamp(speed * k, 2.5, 9);
        const w = 0.35 + Math.random() * 0.6;
        if (oc) { oc.lostPuckT = 0.5; if (window.HIL_PUCK) HIL_PUCK.cancel(oc); }
        currentPuckCarrier = null; carrierHoldTimer = 0; puckReleaseCooldown = Math.min(puckReleaseCooldown, 0.08); lastPassInfo = null;
        if (b.sweep) { V.set((Math.sign(p.x) || side) * (8 + Math.random() * 4), 0.6, out * (5 + Math.random() * 4)); if (window.gameAudio) gameAudio.playPuckHit(0.6); return; }      // spazzato via di lato
        V.set(side * v * w, how === 'corpo' ? 0.4 : 1 + Math.random() * 1.6, out * v * (1.1 - w * 0.6));
        if (window.gameAudio) gameAudio.playPuckHit(clamp(speed / 30, 0.3, 0.8));
        if (window.gameAudio && speed > 14 && gameAudio.playCrowdOoh) gameAudio.playCrowdOoh(0.3);
    }
    // la scivolata che non trova il disco può portare via le gambe
    function legs(s) {
        const b = s.block, c = carrierHoldTimer > 0 ? currentPuckCarrier : null;
        if (b.kind !== 'scivola' || b.legs || b.touched || b.t < 0.15 || b.t > 0.9 || !c || c.team === s.team || c.isGoalie || c.stunTimer > 0) return;
        const fx = -Math.sin(s.rotationY), fz = -Math.cos(s.rotationY);
        A.set(P(s).x + fx * 0.9, 0, P(s).z + fz * 0.9);
        if (seg(P(c).x, P(c).z, P(s), A) > 0.5) return;
        b.legs = true;
        if (Math.random() < 0.3) { count.foul++; callPenalty(s, 'Sgambetto', 'minor', c); }
        else c.velocity.multiplyScalar(0.55);
    }

    // ---------- quando conviene
    // distanza dalla linea a-b e punto più vicino, solo fra 12% e 85% del percorso
    function lane(s, a, b) {
        const x = b.x - a.x, z = b.z - a.z, l = x * x + z * z || 1e-6, t = ((P(s).x - a.x) * x + (P(s).z - a.z) * z) / l;
        return { t, x: a.x + x * t, z: a.z + z * t, d: Math.hypot(P(s).x - a.x - x * t, P(s).z - a.z - z * t), from: Math.hypot(P(s).x - a.x, P(s).z - a.z), len: Math.sqrt(l) };
    }
    function defenders(team) { return skaters.filter(s => s.team === team && !s.isHuman && can(s)); }
    function think(dt) {
        const c = carrierHoldTimer > 0 ? currentPuckCarrier : null;
        if (!c || c.isGoalie) return;
        const team = c.team === 'home' ? 'guest' : 'home';
        if (DIVE && emptyNet(team) && lastDitch(team, c, dt)) return;
        if (rest[team] > 0) return;
        const g = ownZ(team), pp = puck.position, dist = Math.hypot(pp.x, pp.z - g), out = (g - pp.z) * Math.sign(g);
        if (out < 2 || dist > 17) return;
        const eager = EAGER[level(team)], goal = { x: 0, z: g }, free = defenders(team);
        const vz = c.velocity.z * Math.sign(g), wind = c.isHuman && shotCharging ? 2.2 : HIL_PUCK.pending(c) ? 3 : 1;
        for (const s of free) {
            // tiro: davanti al tiratore, vicino alla linea verso la porta
            const L = lane(s, pp, goal);
            if (L.t > 0.1 && L.t < 0.8 && L.from > 1.5 && L.from < 6 && L.d < 1.9) {
                const danger = clamp((17 - dist) / 9, 0.15, 1) * clamp(1.4 - Math.abs(pp.x) / 9, 0.2, 1), near = free.length && lastMan(s, team, g) ? 0.35 : 1;
                if (Math.random() < 1 - Math.exp(-dt * 0.42 * eager * danger * wind * near * pEff(s, 'defense', 0.35))) {
                    const lead = Math.min(0.35, L.d * 0.2);
                    return L.d > 0.75 || (vz > 3 && Math.random() < 0.4) ? go(s, 'scivola', L.x + (L.x - P(s).x) * lead, L.z + (L.z - P(s).z) * lead) : go(s, 'ginocchio', L.x, L.z, pp);
                }
            }
            // due contro uno: il passaggio al compagno libero dall'altra parte
            for (const m of skaters) {
                if (m.team !== c.team || m === c || !m.onIce || m.isGoalie || m.stunTimer > 0) continue;
                const mp = P(m), md = Math.hypot(mp.x, mp.z - g);
                if (md > 11 || (mp.x - pp.x) * (mp.x - pp.x) < 9 || free.some(o => o !== s && Math.hypot(P(o).x - mp.x, P(o).z - mp.z) < 2.6)) continue;
                const M = lane(s, pp, mp);
                if (M.t < 0.2 || M.t > 0.8 || M.d < 0.5 || M.d > 2.8 || M.from < 1.4) continue;
                if (Math.random() < 1 - Math.exp(-dt * 0.5 * eager * pEff(s, 'defense', 0.35))) return go(s, 'scivola', M.x, M.z);
            }
        }
    }
    // porta vuota: chi è alle costole del portatore, o fra lui e la porta, si butta sul disco
    function lastDitch(team, c, dt) {
        const g = ownZ(team), pp = puck.position, far = Math.hypot(pp.x, pp.z - g); if (far > 19 || far < 2.5) return false;
        const gx = -pp.x / far, gz = (g - pp.z) / far, going = c.velocity.x * gx + c.velocity.z * gz; if (going < 1.5) return false;
        for (const s of defenders(team)) {
            const dx = pp.x - P(s).x, dz = pp.z - P(s).z, d = Math.hypot(dx, dz); if (d < 1.3 || d > 3.6) continue;
            const ahead = -(dx * gx + dz * gz);                                      // > 0: è già fra il disco e la porta
            if (ahead > 0 && d > 2.4) continue;                                      // ha ancora tempo per difendere in piedi
            if (Math.random() < 1 - Math.exp(-dt * 1.8 * EAGER[level(team)] * clamp((20 - far) / 8, 0.3, 1.3))) { count.dive = (count.dive || 0) + 1; return go(s, 'tuffo', pp.x + c.velocity.x * 0.34 + gx * 0.3, pp.z + c.velocity.z * 0.34 + gz * 0.3); }
        }
        return false;
    }
    const lastMan = (s, team, g) => !skaters.some(o => o !== s && o.team === team && o.onIce && !o.isGoalie && Math.abs(P(o).z - g) < Math.abs(P(s).z - g) + 1.5);

    // il tiro è partito dalla decisione: chi ha riflessi e sta sulla linea fa ancora in tempo a mettere giù ginocchio e stecca
    function shot(sh, x, z) {
        if (gameState !== 'playing' || !sh) return;
        const team = sh.team === 'home' ? 'guest' : 'home';
        if (DIVE && emptyNet(team)) for (const s of defenders(team)) {                // disco verso la porta vuota: l'ultimo tuffo
            const L = lane(s, puck.position, { x, z });
            if (L.t > 0.1 && L.t < 0.95 && L.from > 1.5 && L.d > 0.5 && L.d < 2.4 && Math.random() < 0.5 * EAGER[level(team)]) { count.dive = (count.dive || 0) + 1; return go(s, 'tuffo', L.x, L.z); }
        }
        if (rest[team] > 2.5) return;
        for (const s of defenders(team)) {
            const L = lane(s, puck.position, { x, z });
            if (L.t > 0.12 && L.t < 0.85 && L.from > 2.6 && L.from < 9 && L.d < 1.1 && Math.random() < 0.3 * EAGER[level(team)] * pEff(s, 'defense', 0.35)) return go(s, 'ginocchio', L.x, L.z, puck.position);
        }
    }
    function user() {
        const s = player, c = carrierHoldTimer > 0 ? currentPuckCarrier : null;
        if (!s || !c || c.team === s.team || c.isGoalie || !can(Object.assign({}, s, { blockRest: 0 }))) return false;
        const g = ownZ(s.team), pp = puck.position, p = P(s), d = Math.hypot(pp.x - p.x, pp.z - p.z);
        if (Math.abs(pp.z - g) > 18 || d < 2.8 || d > 7.5) return false;
        const L = lane(s, pp, { x: 0, z: g });
        if (L.t > 0.08 && L.t < 0.9 && L.d < 2.6) return L.d < 0.6 ? go(s, 'ginocchio', L.x, L.z, pp) : go(s, 'scivola', L.x, L.z);
        const fx = -Math.sin(s.rotationY), fz = -Math.cos(s.rotationY);
        if (((pp.x - p.x) * fx + (pp.z - p.z) * fz) / d < 0.4 || d > 4.5) return false;
        return go(s, 'scivola', pp.x + c.velocity.x * 0.25, pp.z + c.velocity.z * 0.25);
    }
    function update(dt) {
        if (gameState !== 'playing' || !(dt > 0)) return;
        const rdt = dt / (gamePace || 1);
        for (const t in rest) rest[t] = Math.max(0, rest[t] - rdt);
        for (const s of skaters) { if (s.blockRest > 0) s.blockRest -= rdt; if (s.block) { collide(s, dt); if (gameState === 'playing') legs(s); } }
        if (gameState === 'playing') think(rdt);
        if (gameState === 'playing' && window.HIL_EDERA_PLAYS) HIL_EDERA_PLAYS.update(rdt, { go, fall, defenders });
    }
    window.HIL_BLOCK = { update, step, shot, user, go, fall, count };
})();
