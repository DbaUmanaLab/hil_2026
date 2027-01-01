// --- src/game/PuckStick.js ---
// Il disco e la stecca, senza salti. La fisica tiene il disco poco davanti a chi lo porta; qui si decide dove si vede:
//   in possesso   sulla lama, qualunque gesto faccia il giocatore; arrivando da un passaggio rallenta e ci si appoggia
//   tiro e passaggio   il disco resta sulla lama finché la stecca non lo colpisce (circa un decimo di secondo), e parte da lì
//   disco perso, deviato, parato   si raccorda alla fisica in pochi fotogrammi
//   release(s, fire)   tiro o passaggio di s: fire({x, z}) dà velocità al disco nell'istante del colpo, dal punto indicato
//   update(dt)         una volta per frame prima delle interazioni (dt: tempo vero). Se intanto s perde il disco il colpo va a vuoto
//   strike(s, fire)    tiro o passaggio di un disco che non si ha ancora (ribattuta, al volo): il disco resta libero sulla sua strada e la
//                      stecca gli va incontro (il corpo si gira e affonda di un passo). Se all'istante del colpo non si toccano, niente tiro
//   meet(s, max)       tra quanti secondi la pala può incontrare il disco, o null
//   lag(s)             quanto manca (m) al disco in possesso per essere arrivato sulla pala: si tira quando c'è
//   pending(s)         s sta per colpire         show(puck, s, dt) dopo le pose / hide(puck) prima dei conti del frame dopo
// Script classico: legge a runtime puck, puckPhysics, currentPuckCarrier, carrierHoldTimer, gamePace, gameState.
(function () {
    if (typeof THREE === 'undefined') return;
    const HIT_DEFAULT = 0.1, HIT_MAX = 0.24;            // s: colpo se il gesto non ha un suo istante, e attesa massima
    const FLOOR_STRIKE = new Set(['schiaffo', 'prima', 'incorsa']);      // la stecca va incontro al disco: il disco l'aspetta a terra
    const SETTLE = 24, FREE = 26, SLIDE = 13, FAR = 3.2;            // 1/s: quanto in fretta si appoggia alla lama / raggiunge la fisica; m/s: scivolata; m: oltre, è un riposizionamento
    const T = new THREE.Vector3(), X = { x: 0, z: 0 }, V = { x: 0, z: 0 }, L = { x: 0, z: 0 };
    let who = null, off = { x: 0, z: 0 }, moved = false, alive = false, job = null, seen = 0;      // seen: distanza fra disco e pala nell'ultimo fotogramma mostrato

    // dove sta il disco sulla stecca di s (mondo); 0..1: quanto conta (stecca alzata: resta quello della fisica)
    function spot(s) {
        const p = s.play, ready = p && p.id && window.HIL_POSE && Math.abs(p.frame - window.HIL_POSE.frame) < 3;
        s.mesh.updateMatrixWorld(true);
        if (ready && p.c && p.c.blade && (p.id === 'carica' || (job && job.s === s && FLOOR_STRIKE.has(p.id)))) {
            s.mesh.localToWorld(T.fromArray(p.c.blade[Math.round(p.c.hit * p.c.fps)]));
            return 1;
        }
        if (ready && p.hitIn && p.f > p.hitIn && !pending(s)) return 0;      // accompagnamento di un tiro già partito: la stecca è in aria
        s.stickGroup.localToWorld(T.set(-0.02, -1.31, -0.09));
        return 1 - Math.min(1, Math.max(0, (T.y - 0.3) / 0.35));
    }
    // ---------- incontro fra pala e disco libero
    const BLADE = [0.32, 0, -1.27], TURN = 0.7, LUNGE = 0.36, TOUCH = 0.22, LOW = 0.45, W = { yaw: 0, x: 0, z: 0, far: 0, gap: 0 };
    // corpo e pala fra t secondi: di quanto girarsi (yaw) e spostarsi (x, z, mondo) per avere la pala sul disco. gap: quanto manca comunque
    function solve(s, t, spin) {                        // spin (rad/s): il giro che il corpo sta già facendo per conto suo
        const k = window.HIL_PACE || 1, v = puckPhysics.velocity, p = s.mesh.position, r = s.rotationY + (spin || 0) * t, pl = s.play, c = pl && pl.id && pl.hitIn && pl.c.blade ? pl.c : null;
        const B = c ? c.blade[Math.round(c.hit * c.fps)] : BLADE, dx = puck.position.x - p.x + (v.x - s.velocity.x) * k * t, dz = puck.position.z - p.z + (v.z - s.velocity.z) * k * t;
        const d = Math.atan2(-dx, -dz) - r - Math.atan2(-B[0], -B[2]), yaw = Math.max(-TURN, Math.min(TURN, Math.atan2(Math.sin(d), Math.cos(d)))), a = r + yaw, C = Math.cos(a), S = Math.sin(a);
        W.yaw = yaw; W.x = dx - (B[0] * C + B[2] * S); W.z = dz - (B[2] * C - B[0] * S); W.far = Math.hypot(W.x, W.z); W.gap = Math.max(0, W.far - LUNGE);
        const y = puck.position.y + v.y * k * t - 4.9 * k * k * t * t; W.low = y < LOW;
        return W;
    }
    function meet(s, max) {
        let best = null, low = Infinity;
        for (let t = HIT_DEFAULT; t <= max + 1e-6; t += 0.02) {
            if (puckReleaseCooldown > t * (window.HIL_PACE || 1)) continue;
            const w = solve(s, t); if (w.low && w.gap < TOUCH && w.far < low - 0.015) { low = w.far; best = t; }
        }
        return best;
    }
    function strike(s, fire) { job = { s, fire, t: 0, free: true }; carrierHoldTimer = Math.max(carrierHoldTimer, 0.35); return true; }
    const free = s => !!job && job.free && job.s === s;
    // fotogramma per fotogramma verso l'incontro; true se è il momento del colpo e la pala è davvero sul disco
    function reach(j, left, dt) {
        const s = j.s, d = j.r == null ? 0 : s.rotationY - j.r, spin = dt > 0 ? Math.max(-12, Math.min(12, Math.atan2(Math.sin(d), Math.cos(d)) / dt)) : 0; j.r = s.rotationY;
        const w = solve(s, Math.max(0, left), spin); if (s.play) s.play.reach = w.yaw;
        const go = Math.min(w.far, 7 * dt, left > dt ? w.far * dt / left : w.far) / (w.far || 1);
        s.mesh.position.x += w.x * go; s.mesh.position.z += w.z * go;
        return w.far * (1 - go) < TOUCH + 0.12 && puck.position.y < LOW + 0.2;
    }
    const lag = s => !alive || !s.stickGroup || !s.body3D ? 0 : who === s ? seen : 9;      // 9: appena preso, non è ancora sulla pala
    function release(s, fire) { job = { s, fire, t: 0 }; if (currentPuckCarrier === s) carrierHoldTimer = Math.max(carrierHoldTimer, 0.35); return true; }
    const pending = s => !!job && job.s === s;
    const inCage = (x, z) => Math.abs(x) < 1.95 && Math.abs(z) > goalOffsetZ - 0.05 && Math.abs(z) < goalOffsetZ + 1.35;
    const inside = (x, z) => Math.abs(x) < 1.82 && Math.abs(z) > goalOffsetZ && Math.abs(z) < goalOffsetZ + 1.25;
    function update(dt) {
        if (!job) return;
        const s = job.s;
        if (gameState !== 'playing' || currentPuckCarrier !== s || s.stunTimer > 0 || !s.onIce) { job = null; return; }
        job.t += dt; carrierHoldTimer = Math.max(carrierHoldTimer, 0.3);
        const p = s.play, own = p && p.id && p.hitIn ? p.f >= p.hitIn - dt * 0.5 : s.shF != null && s.shHit ? s.shF >= s.shHit - dt * 0.5 : job.t >= HIT_DEFAULT;
        // disco già in possesso: si colpisce solo se è davvero dove passa la pala 
        const touch = () => !s.isHuman || lag(s) < 0.85;
        const on = job.free ? reach(job, (p && p.id && p.hitIn ? p.hitIn - p.f : s.shF != null && s.shHit ? s.shHit - s.shF : HIT_DEFAULT - job.t), dt) : !own && job.t < HIT_MAX || touch();
        if (!own && job.t < HIT_MAX) return;
        if (job.t < 0.03) return;                       // il gesto comincia al prossimo aggiornamento dei giocatori
        if (!on) { job = null; currentPuckCarrier = null; carrierHoldTimer = 0; return; }       // il disco ha cambiato strada: non lo prende
        const j = job, P = puck.position, near = alive && Math.hypot(X.x - s.mesh.position.x, X.z - s.mesh.position.z) < 2.1 && !inCage(X.x, X.z);
        job = null;
        if (near) { P.x = X.x; P.z = X.z; }
        off.x = off.z = 0; who = null;
        currentPuckCarrier = null; carrierHoldTimer = 0;      // partito: non è più di nessuno
        j.fire({ x: P.x, z: P.z });
        if (near) { P.x = X.x; P.z = X.z; }             // il tiro parte dalla lama, non da un punto davanti al giocatore
        X.x = P.x; X.z = P.z;
    }
    // quanto può correre il disco mentre s sta per colpirlo: resta con la pala; se invece lo aspetta a terra (dal fianco, dopo averlo
    // protetto) ci arriva con calma, giusto in tempo per il colpo
    function rush(s, d, dt) {
        const p = s.play, max = SLIDE * 2.6;
        return p && p.hitIn && FLOOR_STRIKE.has(p.id) ? Math.min(max, Math.max(SLIDE, d / Math.max(dt, p.hitIn - p.f - 2 * dt))) : max;
    }
    function hide(p) { if (moved && p) { p.position.x -= off.x; p.position.z -= off.z; } moved = false; }
    function show(p, s, dt) {
        hide(p);
        const P = p.position, k = window.HIL_PACE || 1;
        if (!(dt > 0)) return;
        // subito dopo il rilascio, o col disco scappato via, non è più "in possesso" anche se il gioco lo ricorda ancora
        const held = s && !free(s) && s.stickGroup && s.body3D && puckReleaseCooldown <= 0 && Math.hypot(P.x - s.mesh.position.x, P.z - s.mesh.position.z) < 1.9 ? s : null;
        let tx = P.x, tz = P.z;
        if (held) { const w = spot(held); tx += (T.x - tx) * w; tz += (T.z - tz) * w; if (inCage(tx, tz)) { tx = P.x; tz = P.z; } }
        if (!alive || Math.hypot(X.x - tx, X.z - tz) > FAR) { X.x = tx; X.z = tz; V.x = V.z = 0; }
        else if (held) {
            // velocità della lama: dallo spostamento, tranne nel primo fotogramma di possesso
            const same = who === held, vx = same ? (tx - L.x) / dt : held.velocity.x * k, vz = same ? (tz - L.z) / dt : held.velocity.z * k;
            const e = Math.exp(-SETTLE * dt), step = (x, t, v, vt) => { const d = x - t + (same ? 0 : vt * dt), r = v - vt, m = (r + SETTLE * d) * dt; return [t + (d + m) * e, vt + (r - SETTLE * m) * e]; };
            const a = step(X.x + (same ? vx * dt : 0), tx, V.x, vx), b = step(X.z + (same ? vz * dt : 0), tz, V.z, vz);
            // il disco scivola sul pavimento: rispetto a chi lo porta non corre mai più di SLIDE, anche se la stecca gira di colpo
            const hx = held.velocity.x * k * dt, hz = held.velocity.z * k * dt, mx = a[0] - X.x - hx, mz = b[0] - X.z - hz, m = Math.hypot(mx, mz), top = pending(held) ? rush(held, Math.hypot(X.x - tx, X.z - tz), dt) : SLIDE, c = m > top * dt ? top * dt / m : 1;      // mentre colpisce il disco resta con la pala
            V.x = c < 1 ? (mx * c + hx) / dt : a[1]; V.z = c < 1 ? (mz * c + hz) / dt : b[1];
            X.x += mx * c + hx; X.z += mz * c + hz;
        } else {
            // disco libero: la distanza rimasta si chiude mentre il disco corre
            const e = Math.exp(-FREE * dt), vx = puckPhysics.velocity.x * k, vz = puckPhysics.velocity.z * k;
            let dx = X.x + vx * dt - tx, dz = X.z + vz * dt - tz; if (Math.hypot(dx, dz) < 0.02) dx = dz = 0;
            X.x = tx + dx * e; X.z = tz + dz * e; V.x = vx; V.z = vz;
        }
        // la lama passa attraverso la rete, il disco no: se non è davvero entrato si ferma contro il lato più vicino
        if (held && P.y < 1.4 && !inside(P.x, P.z) && inCage(X.x, X.z)) {
            const s = Math.sign(X.z), u = Math.abs(X.z) - goalOffsetZ, side = 1.96 - Math.abs(X.x), front = u + 0.06, back = 1.36 - u, m = Math.min(side, front, back);
            if (m === side) X.x = Math.sign(X.x || P.x || 1) * 1.96; else X.z = s * (goalOffsetZ + (m === front ? -0.06 : 1.36));
        }
        seen = held ? Math.hypot(X.x - tx, X.z - tz) : 0;
        alive = true; who = held; L.x = tx; L.z = tz;
        off.x = X.x - P.x; off.z = X.z - P.z; P.x = X.x; P.z = X.z; moved = true;
    }
    function reset() { job = null; alive = false; who = null; }
    window.HIL_PUCK = { release, strike, meet, lag, free, pending, update, show, hide, reset, cancel: s => { if (!s || pending(s)) job = null; } };
})();
