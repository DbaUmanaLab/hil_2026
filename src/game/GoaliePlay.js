// --- src/game/GoaliePlay.js ---
// Il portiere col disco, dalla finale vera: se ha un avversario vicino lo blocca e fa fischiare, non rischia il disimpegno. Se intorno non ha nessuno lo ferma con la
// stecca, alza la testa e lo gioca: al compagno smarcato, al difensore che viene a prenderlo; se intanto arriva qualcuno ci si butta sopra.
//   need(g)             quanto gli serve il fischio, 0..1: nessuno vicino quasi mai, avversario addosso sempre
//   take(g, speed)      dopo una parata: vero se tiene il disco e lo gioca, falso se lo respinge come sempre
//   update(g, tip, dt)  una volta per frame finché ha il disco. Vero se se ne sta occupando lui
//   fetch(g)            disco libero che arriva (una liberazione da oltre metà pista) e avversari lontani: dove andargli incontro, o null
//   call()              pulsante del passaggio dell'utente: il suo portiere lo dà subito
// g.gkPlay: { t, phase: 'hold' | 'swing', ... } lo leggono updateSkaters e GoalieAnimator.js. Script classico.
(function () {
    const M = window.HIL_FINAL_MOVES && window.HIL_FINAL_MOVES.gkgioca;
    if (!M || typeof THREE === 'undefined') return;
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), P = s => s.mesh.position, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const RATE = 1.5, HIT = M.hit / RATE, LEN = (M.n - 1) / M.fps / RATE;
    const PRESSED = 3.6, ALONE = 4.2;                      // m (contando la corsa): sotto il primo lo blocca, sopra il secondo può tenerlo e giocarlo
    const count = { take: 0, pass: 0, leave: 0, rim: 0, cover: 0, fetch: 0 };
    const foes = g => skaters.filter(o => o.onIce && !o.isGoalie && o.team !== g.team);
    // avversario più vicino al disco, contando la corsa che ha già verso di lui
    function near(g) {
        let n = 99;
        for (const o of foes(g)) {
            const dx = puck.position.x - P(o).x, dz = puck.position.z - P(o).z, d = Math.hypot(dx, dz) || 1, to = (o.velocity.x * dx + o.velocity.z * dz) / d;
            n = Math.min(n, d - clamp(to, 0, 9) * 0.35);
        }
        return n;
    }
    function need(g) {
        const n = near(g), late = gameTime < 90 && (g.team === 'home' ? scoreHome - scoreGuest : scoreGuest - scoreHome) > 0;      // in vantaggio alla fine si prende il fischio
        return clamp(1 - (n - PRESSED) / 3, late ? 0.35 : 0.05, 1);
    }
    function take(g, speed) {
        if (gameState !== 'playing' || near(g) < ALONE || puck.position.y > 1.25) return false;
        const alone = near(g) > 7 && speed < 26;                                              // liberazione dall'altra metà, tutti lontani: non la sbaglia
        if (!alone && Math.random() > clamp(1.25 - speed / 42, 0.3, 0.97)) return false;                   // i tiri forti restano difficili da tenere
        g.gkPlay = { t: 0, phase: 'hold', think: 0.45 + Math.random() * 0.5, x: P(g).x };
        count.take++; hold(g);
        return true;
    }
    function hold(g) {
        currentPuckCarrier = g; carrierHoldTimer = 0.45; puckReleaseCooldown = 0; lastScoringSkater = g; lastPassInfo = null;
        puckPhysics.velocity.set(0, 0, 0);
    }
    const goalZ = g => ownEnd(g.team) * goalOffsetZ, outOf = g => -ownEnd(g.team);
    // compagno a cui darla: smarcato, con la linea libera; meglio di lato e non troppo lontano
    function mate(g) {
        const O = foes(g), z = goalZ(g), out = outOf(g); let best = null, bs = 0.12;
        for (const m of skaters) {
            if (m.team !== g.team || m === g || !m.onIce || m.isGoalie || m.stunTimer > 0 || m.lineChangeState !== 'none') continue;
            const d = flat(P(m), puck.position), own = (P(m).z - z) * out;
            if (d < 2.6 || d > 24 || own > 26) continue;
            const free = Math.min(12, ...O.map(o => flat(P(o), P(m)) - 0.3 * Math.max(0, (o.velocity.x * (P(m).x - P(o).x) + o.velocity.z * (P(m).z - P(o).z)) / (flat(P(o), P(m)) || 1))));
            if (free < 2.6 || aiLaneBlocked(puck.position, P(m), O, 1.25)) continue;
            const s = clamp((free - 2) / 6, 0, 1) - d * 0.018 + Math.min(0.2, Math.abs(P(m).x) * 0.02) + (m === player ? 0.15 : 0);
            if (s > bs) { bs = s; best = m; }
        }
        return best;
    }
    function swing(g, how, to) { const k = g.gkPlay; k.phase = 'swing'; k.f = 0; k.how = how; k.to = to; }
    function fire(g) {
        const k = g.gkPlay, V = puckPhysics.velocity, z = goalZ(g), out = outOf(g);
        if (k.how === 'pass') {
            const a = passAim(puck.position, k.to, 0.86, pSpread(g, 'passing', 0.05));
            V.set(a.dir.x * a.speed, 0.3, a.dir.z * a.speed); count.pass++;
            if (k.to.team === getUserTeam()) { setControlledPlayer(k.to); autoSwitchCooldown = 0.9; }
            if (window.gameAudio) gameAudio.playPass();
        } else if (k.how === 'leave') {                                         // lo lascia lì, di lato, per il compagno che arriva
            V.set(k.to * 3.4, 0, out * 0.9); count.leave++;
        } else {                                                                // lungo la balaustra, lontano da chi arriva
            const x = k.to * (rinkWidth / 2 - 1), dx = x - puck.position.x, dz = out * 6, l = Math.hypot(dx, dz);
            V.set(dx / l * 19, 1.2, dz / l * 19); count.rim++;
            if (window.gameAudio) gameAudio.playPuckHit(0.55);
        }
        currentPuckCarrier = null; carrierHoldTimer = 0; puckReleaseCooldown = 0.25; g.saveCooldown = 0.7; puckPrevPos.copy(puck.position);
    }
    function side(g) {
        let l = 0; for (const o of foes(g)) l -= Math.sign(P(o).x - P(g).x) * clamp(2 - flat(P(o), P(g)) * 0.12, 0, 2);
        return l >= 0 ? 1 : -1;
    }
    function decide(g, n) {
        const k = g.gkPlay, m = mate(g);
        if (m) return swing(g, 'pass', m);
        const helper = skaters.filter(s => s.team === g.team && s !== g && s.onIce && !s.isGoalie && !(s.stunTimer > 0)).sort((a, b) => flat(P(a), P(g)) - flat(P(b), P(g)))[0];
        if (helper && n > 7 && flat(P(helper), P(g)) < 7 && k.t > 0.8) return swing(g, 'leave', Math.sign(P(helper).x - P(g).x) || 1);
        if (k.t > 2.6) return swing(g, 'rim', side(g));
        k.think = k.t + 0.25;
    }
    function cover(g) { g.gkPlay = null; count.cover++; startGoalieFreeze(g); return true; }
    function update(g, tip, dt) {
        const k = g.gkPlay; if (!k) return false;
        if (gameState !== 'playing' || g.pulled || (k.phase === 'hold' && currentPuckCarrier !== g) || (k.phase === 'swing' && !k.gone && currentPuckCarrier !== g)) { g.gkPlay = null; return false; }
        const rdt = dt / (gamePace || 1); k.t += rdt;
        if (!k.gone) {
            hold(g);
            const z = goalZ(g), out = outOf(g), want = Math.max(0.35, (tip.z - z) * out), e = 1 - Math.exp(-14 * rdt);      // lo sistema davanti alla stecca
            puck.position.x += (tip.x - puck.position.x) * e; puck.position.z += (z + out * want - puck.position.z) * e;
            puck.position.y += (puckPhysics.height / 2 - puck.position.y) * e;
            if ((puck.position.z - z) * out < 0.3) puck.position.z = z + out * 0.3;
        }
        const n = near(g);
        if (k.phase === 'hold') {
            if (n < PRESSED) return cover(g);                                   // arriva un avversario: niente rischi, ci si butta sopra
            if (k.t >= k.think) decide(g, n);
        } else {
            if (!k.gone && !k.asked && n < 2.4) return cover(g);                // troppo tardi per giocarlo
            k.f += rdt;
            if (!k.gone && k.f >= HIT) { k.gone = true; fire(g); }
            if (k.f >= LEN) g.gkPlay = null;
        }
        return true;
    }
    function call() {
        const g = currentPuckCarrier, k = g && g.isGoalie && g.team === getUserTeam() && g.gkPlay;
        if (!k) return false;
        if (k.phase !== 'hold') return true;
        k.asked = true;                                                         // l'ha chiesto l'utente: lo gioca comunque
        const m = mate(g) || (player && player.onIce && player.stunTimer <= 0 && flat(P(player), P(g)) < 26 ? player : null);
        if (m) swing(g, 'pass', m); else swing(g, 'rim', side(g));
        return true;
    }
    // esce solo se ci arriva con un secondo di margine sul primo avversario, e se un compagno non ci arriva meglio
    // solo dischi lenti o partiti da oltre metà pista: su un tiro vero resta sull'angolo
    let from = null;
    function fetch(g) {
        if (currentPuckCarrier && carrierHoldTimer > 0) from = puck.position.z;
        else if (from === null || gameState !== 'playing') from = puck.position.z;
        if (gameState !== 'playing' || g.gkPlay || currentPuckCarrier && carrierHoldTimer > 0 || puck.position.y > 0.9 || near(g) < 6) return null;
        const p = puck.position, v = puckPhysics.velocity, z = goalZ(g), out = outOf(g), me = P(g), sp = Math.hypot(v.x, v.z);
        if ((p.z - z) * out > 26 || (p.z - z) * out < 0.2 || (sp > 3 && v.z * out > 1)) return null;
        if (sp > 9 && (from - z) * out < goalOffsetZ - 3) return null;
        const O = foes(g), M = skaters.filter(m => m.team === g.team && m !== g && m.onIce && !m.isGoalie && !(m.stunTimer > 0)), eta = (o, x, q) => Math.max(0, Math.hypot(P(o).x - x, P(o).z - q) - 1) / 9.5;
        for (let i = 0; i <= 26; i++) {
            const t = i * 0.08, k = (1 - Math.exp(-0.35 * t)) / 0.35, x = p.x + v.x * k, q = p.z + v.z * k, d = (q - z) * out;
            if (d < 0.5) break;
            if (d > 6 || Math.abs(x) > 6.5) continue;
            const mine = Math.max(0, Math.hypot(x - me.x, q - me.z) - 0.6) / 4.6;
            if (mine > t + 0.15) continue;
            if (O.some(o => eta(o, x, q) < Math.max(t, mine) + 0.9)) return null;
            if (d > 3 && M.some(m => eta(m, x, q) < mine)) return null;
            count.fetch++; return { x, z: q - out * 0.45 };
        }
        return null;
    }
    window.HIL_GOALIE_PLAY = { fetch, pressed: g => near(g) < PRESSED, need, take, update, call, near, count, RATE };
})();
