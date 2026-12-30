// --- src/game/PuckStick.js ---
// Il disco e la stecca, senza salti. La fisica tiene il disco poco davanti a chi lo porta; qui si decide dove si vede:
//   in possesso   sulla lama, qualunque gesto faccia il giocatore; arrivando da un passaggio rallenta e ci si appoggia
//   tiro e passaggio   il disco resta sulla lama finché la stecca non lo colpisce (circa un decimo di secondo), e parte da lì
//   disco perso, deviato, parato   si raccorda alla fisica in pochi fotogrammi
//   release(s, fire)   tiro o passaggio di s: fire({x, z}) dà velocità al disco nell'istante del colpo, dal punto indicato
//   update(dt)         una volta per frame prima delle interazioni (dt: tempo vero). Se intanto s perde il disco il colpo va a vuoto
//   pending(s)         s sta per colpire         show(puck, s, dt) dopo le pose / hide(puck) prima dei conti del frame dopo
// Script classico: legge a runtime puck, puckPhysics, currentPuckCarrier, carrierHoldTimer, gamePace, gameState.
(function () {
    if (typeof THREE === 'undefined') return;
    const HIT_DEFAULT = 0.1, HIT_MAX = 0.24;            // s: colpo se il gesto non ha un suo istante, e attesa massima
    const FLOOR_STRIKE = new Set(['schiaffo', 'prima', 'incorsa']);      // la stecca va incontro al disco: il disco l'aspetta a terra
    const SETTLE = 24, FREE = 26, SLIDE = 13, FAR = 3.2;            // 1/s: quanto in fretta si appoggia alla lama / raggiunge la fisica; m/s: scivolata; m: oltre, è un riposizionamento
    const T = new THREE.Vector3(), X = { x: 0, z: 0 }, V = { x: 0, z: 0 }, L = { x: 0, z: 0 };
    let who = null, off = { x: 0, z: 0 }, moved = false, alive = false, job = null;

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
    function release(s, fire) { job = { s, fire, t: 0 }; if (currentPuckCarrier === s) carrierHoldTimer = Math.max(carrierHoldTimer, 0.35); return true; }
    const pending = s => !!job && job.s === s;
    const inCage = (x, z) => Math.abs(x) < 1.95 && Math.abs(z) > goalOffsetZ - 0.05 && Math.abs(z) < goalOffsetZ + 1.35;
    function update(dt) {
        if (!job) return;
        const s = job.s;
        if (gameState !== 'playing' || currentPuckCarrier !== s || s.stunTimer > 0 || !s.onIce) { job = null; return; }
        job.t += dt; carrierHoldTimer = Math.max(carrierHoldTimer, 0.3);
        const p = s.play, own = p && p.id && p.hitIn ? p.f >= p.hitIn - dt * 0.5 : s.shF != null && s.shHit ? s.shF >= s.shHit - dt * 0.5 : job.t >= HIT_DEFAULT;
        if (!own && job.t < HIT_MAX) return;
        if (job.t < 0.03) return;                       // il gesto comincia al prossimo aggiornamento dei giocatori
        const j = job, P = puck.position, near = alive && Math.hypot(X.x - s.mesh.position.x, X.z - s.mesh.position.z) < 2.1 && !inCage(X.x, X.z);
        job = null;
        if (near) { P.x = X.x; P.z = X.z; }
        off.x = off.z = 0; who = null;
        currentPuckCarrier = null; carrierHoldTimer = 0;      // partito: non è più di nessuno
        j.fire({ x: P.x, z: P.z });
        if (near) { P.x = X.x; P.z = X.z; }             // il tiro parte dalla lama, non da un punto davanti al giocatore
        X.x = P.x; X.z = P.z;
    }
    function hide(p) { if (moved && p) { p.position.x -= off.x; p.position.z -= off.z; } moved = false; }
    function show(p, s, dt) {
        hide(p);
        const P = p.position, k = window.HIL_PACE || 1;
        if (!(dt > 0)) return;
        // subito dopo il rilascio, o col disco scappato via, non è più "in possesso" anche se il gioco lo ricorda ancora
        const held = s && s.stickGroup && s.body3D && puckReleaseCooldown <= 0 && Math.hypot(P.x - s.mesh.position.x, P.z - s.mesh.position.z) < 1.9 ? s : null;
        let tx = P.x, tz = P.z;
        if (held) { const w = spot(held); tx += (T.x - tx) * w; tz += (T.z - tz) * w; if (inCage(tx, tz)) { tx = P.x; tz = P.z; } }
        if (!alive || Math.hypot(X.x - tx, X.z - tz) > FAR) { X.x = tx; X.z = tz; V.x = V.z = 0; }
        else if (held) {
            // velocità della lama: dallo spostamento, tranne nel primo fotogramma di possesso
            const same = who === held, vx = same ? (tx - L.x) / dt : held.velocity.x * k, vz = same ? (tz - L.z) / dt : held.velocity.z * k;
            const e = Math.exp(-SETTLE * dt), step = (x, t, v, vt) => { const d = x - t + (same ? 0 : vt * dt), r = v - vt, m = (r + SETTLE * d) * dt; return [t + (d + m) * e, vt + (r - SETTLE * m) * e]; };
            const a = step(X.x + (same ? vx * dt : 0), tx, V.x, vx), b = step(X.z + (same ? vz * dt : 0), tz, V.z, vz);
            // il disco scivola sul pavimento: rispetto a chi lo porta non corre mai più di SLIDE, anche se la stecca gira di colpo
            const hx = held.velocity.x * k * dt, hz = held.velocity.z * k * dt, mx = a[0] - X.x - hx, mz = b[0] - X.z - hz, m = Math.hypot(mx, mz), c = m > SLIDE * dt ? SLIDE * dt / m : 1;
            V.x = c < 1 ? (mx * c + hx) / dt : a[1]; V.z = c < 1 ? (mz * c + hz) / dt : b[1];
            X.x += mx * c + hx; X.z += mz * c + hz;
        } else {
            // disco libero: la distanza rimasta si chiude mentre il disco corre
            const e = Math.exp(-FREE * dt), vx = puckPhysics.velocity.x * k, vz = puckPhysics.velocity.z * k;
            let dx = X.x + vx * dt - tx, dz = X.z + vz * dt - tz; if (Math.hypot(dx, dz) < 0.02) dx = dz = 0;
            X.x = tx + dx * e; X.z = tz + dz * e; V.x = vx; V.z = vz;
        }
        alive = true; who = held; L.x = tx; L.z = tz;
        off.x = X.x - P.x; off.z = X.z - P.z; P.x = X.x; P.z = X.z; moved = true;
    }
    function reset() { job = null; alive = false; who = null; }
    window.HIL_PUCK = { release, pending, update, show, hide, reset, cancel: s => { if (!s || pending(s)) job = null; } };
})();
