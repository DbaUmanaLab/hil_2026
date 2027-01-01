// --- src/game/BodyCheck.js ---
// Contrasti a due (window.HIL_CHECK): chi carica va addosso all'altro e tutto succede quando i corpi si toccano, non quando si preme.
//   start(s, v, o)      s parte verso v. o.hit(dir) all'istante del contatto (dir: verso della spinta); o.miss() se l'altro si è scansato
//   blow(s, v, o)       il colpo: stordimento, spinta e caduta giuste per direzione e forza. o: { force, speed, stun, push }
//   update(dt)          una volta per frame, prima delle interazioni (dt: tempo di gioco)
//   pair(a, b)          i due si stanno scontrando: non si respingono come due che si sfiorano
//   radius(v)           quanto può avvicinarsi alla sponda chi è stato colpito
//   pose(v, f, dt)      clip e istante della caduta (src/game/ContactAnimator.js)
// Acceso per tutti; ?contrasti=0 / ?contrasti=1 nell'indirizzo lo spegne e riaccende (resta memorizzato), come HIL_CHECK.on.
(function () {
    const F = window.HIL_FOUL_MOVES, K = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS;
    if (!F || !K || !C || typeof THREE === 'undefined') return;
    let on = true;
    try {
        const m = /[?&]contrasti=([01])/.exec(location.search);
        if (m) localStorage.setItem('hil_contrasti', m[1]);
        on = localStorage.getItem('hil_contrasti') !== '0';
    } catch (e) { /* senza memoria del browser resta com'è */ }
    const TOUCH = 0.66, CLOSE = 0.42, KEEP = 0.7;           // m: distanza dei corpi al contatto; s: tempo massimo per arrivarci; s: poi non si attraversano
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), end = c => (c.n - 1) / c.fps;
    // from: istante del contatto nel gesto; to: verso della spinta rispetto al corpo; down: secondi per arrivare a terra
    const FALLS = {
        avanti: { c: F.cade_avanti, from: 0.6, to: 0, down: 0.75 }, indietro: { c: F.cade_indietro, from: 0.6, to: 2.95, down: 0.8 },
        ruotando: { c: F.cade_ruotando, from: 0.53, to: 3.0, down: 0.8 }, sbalzato: { c: F.sbalzato, from: 1, to: -2.5, down: 0.9 }
    };
    // reazioni in ogni direzione (src/game/FoulAltMovesData.js): chi è colpito alle spalle o di fianco non si gira verso chi lo colpisce
    const X = window.HIL_FOULS && window.HIL_FOULS.react && window.HIL_FOUL_ALT ? window.HIL_FOULS : null;
    if (X) for (const id in X.subs) { const q = X.subs[id]; FALLS[id] = { c: q.c, from: q.via, to: q.to, down: q.down || 0 }; }
    let runs = [], holds = [];
    const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const free = s => s && s.onIce && !(s.stunTimer > 0) && !s.block;

    function start(s, v, o) {
        if (runs.some(r => r.s === s)) return false;
        runs.push({ s, v, o, t: 0 });
        if (window.HIL_CLASH) window.HIL_CLASH.check(s, v, CLOSE);
        return true;
    }
    function blow(s, v, o) {
        const S = s.mesh.position, P = v.mesh.position, dx = P.x - S.x, dz = P.z - S.z, L = Math.hypot(dx, dz) || 1;
        // si spinge nel verso della corsa, corretto da dove sta l'altro
        const sp = Math.hypot(s.velocity.x, s.velocity.z) || 1; let x = dx / L + 0.8 * s.velocity.x / sp, z = dz / L + 0.8 * s.velocity.z / sp; const n = Math.hypot(x, z) || 1; x /= n; z /= n;
        const closing = clamp(o.speed - (v.velocity.x * x + v.velocity.z * z) * 0.6, 0, 14), power = o.force * (0.6 + 0.055 * closing);
        const pace = window.HIL_PACE || 1, light = power < 0.72 || o.stun < 0.9, yaw = Math.atan2(-x, -z), rel = wrap(yaw - v.rotationY), a = Math.abs(rel);
        const mid = !light && a > 2.1 && power < 0.95;                    // sbilanciato all'indietro, ma resta in piedi
        const total = mid ? 1.7 * pace : light ? 0.8 * pace : Math.max(o.stun, 2.1 * pace);
        let kind = null;
        if (!light) {
            if (a < 0.95) kind = 'avanti';
            else if (a > 2.1) kind = power < 0.95 ? 'sbalzato' : Math.random() < 0.6 ? 'indietro' : 'ruotando';
            else kind = Math.random() < 0.5 ? 'ruotando' : null;
        }
        if (X) {
            const w = light ? null : board(P, 1.1), near = w && w.x * x + w.z * z > 0.35;
            const q = X.react(near ? 'muro' : light ? 'lieve' : 'urto', rel, (id, r) => near || light || mid ? !r.down : !!r.down || a > 2.1);
            if (q) kind = q.id;
        }
        v.fall = null; v.clash = null; if (v.play) v.play.id = null;
        v.stunTimer = total;
        const push = o.push * (light ? 0.5 : 1) * clamp(power, 0.7, 1.3);
        v.velocity.set(x * push + v.velocity.x * 0.35, 0, z * push + v.velocity.z * 0.35);
        v.blow = { kind, light, x, z, yaw, power, t: 0, wall: null };
        // l'urto frena anche chi lo dà: resta lo slancio di lato, quasi niente in avanti
        const along = s.velocity.x * x + s.velocity.z * z, left = along * clamp(0.5 - 0.2 / Math.max(o.force, 0.4), 0.05, 0.4);
        s.velocity.x += x * (left - along); s.velocity.z += z * (left - along);
        holds.push({ s, v, t: 0 });
        return { light, power, x, z };
    }
    const n3 = new THREE.Vector3();
    // normale verso la sponda e distanza dal legno, o null se è lontana
    function board(p, reach) {
        const r = Math.hypot(p.x, p.z) || 1;
        for (const [x, z] of [[Math.sign(p.x), 0], [0, Math.sign(p.z)], [p.x / r, p.z / r]]) {
            n3.set(p.x + x * reach, 0, p.z + z * reach); const ax = n3.x, az = n3.z;
            constrainToCurvedRink(n3, null, 0, 0);
            const nx = ax - n3.x, nz = az - n3.z, d = Math.hypot(nx, nz);
            if (d > 1e-3) return { x: nx / d, z: nz / d, gap: Math.max(0, reach - d) };
        }
        return null;
    }
    function update(dt) {
        const real = dt / (window.HIL_PACE || 1);
        if (gameState !== 'playing') { runs = []; }
        runs = runs.filter(r => {
            const { s, v } = r; r.t += real;
            if (!free(s) || !free(v)) { if (s.clash) s.clash.eta = null; return false; }
            const S = s.mesh.position, P = v.mesh.position, d = flat(S, P), left = Math.max(real, CLOSE * 0.6 - r.t);
            if (d <= TOUCH + 0.12) { if (s.clash) { s.clash.t = Math.max(s.clash.t, 0.1); s.clash.eta = null; } r.o.hit(); return false; }
            if (r.t > CLOSE || d > 2.9) { if (s.clash) s.clash.eta = null; if (r.o.miss) r.o.miss(); return false; }
            // gli va incontro: la strada che manca, divisa per il tempo che resta
            const x = (P.x - S.x) / d, z = (P.z - S.z) / d, need = clamp((d - TOUCH) / left, 0, 11), go = Math.min(need * real, d - TOUCH);
            const have = s.velocity.x * x + s.velocity.z * z, side = 0.75;
            s.velocity.x = (s.velocity.x - x * have) * side + x * Math.max(have, 3); s.velocity.z = (s.velocity.z - z * have) * side + z * Math.max(have, 3);
            S.x += x * go; S.z += z * go;
            const turn = wrap(Math.atan2(-x, -z) - s.rotationY); s.rotationY += clamp(turn, -7 * real, 7 * real);
            if (s.clash) s.clash.eta = clamp((d - TOUCH) / Math.max(4, need + Math.max(have, 0)), real, CLOSE);
            return true;
        });
        holds = holds.filter(h => {
            h.t += real; if (h.t > KEEP || !(h.v.stunTimer > 0) || h.s.stunTimer > 0) return false;
            const S = h.s.mesh.position, P = h.v.mesh.position, x = S.x - P.x, z = S.z - P.z, d = Math.hypot(x, z) || 1e-3, min = TOUCH * (1 - 0.25 * h.t / KEEP);
            if (d < min) {
                const k = (min - d) / d, vn = (h.s.velocity.x * x + h.s.velocity.z * z) / d; S.x += x * k; S.z += z * k;
                if (vn < 0) { h.s.velocity.x -= vn * x / d; h.s.velocity.z -= vn * z / d; }
                constrainToCurvedRink(S, null, 0.45, 0);
            }
            return true;
        });
    }
    // chi è stato colpito, dopo lo spostamento e prima della posa
    function slide(v, dt) {
        const b = v.blow; if (!b) return;
        b.t += dt / (window.HIL_PACE || 1);
        if (!b.wall && b.t < 0.6) {
            const w = board(v.mesh.position, 0.62), sp = b.last || 0;
            if (w && w.gap < 0.5 && w.x * b.x + w.z * b.z > 0.35 && sp > 1.6) {
                b.wall = { x: w.x, z: w.z, t: 0, k: clamp(sp / 8, 0.35, 1) };
                const vn = v.velocity.x * w.x + v.velocity.z * w.z;
                v.velocity.x = (v.velocity.x - w.x * vn) * 0.35; v.velocity.z = (v.velocity.z - w.z * vn) * 0.35;
                v.stunTimer += 0.22 * (window.HIL_PACE || 1); if (v.fall) { v.fall.total += 0.22; v.fall.left += 0.22; }
                if (window.gameAudio && gameAudio.playBoardHit) gameAudio.playBoardHit(0.5 + 0.5 * b.wall.k);
            }
        }
        if (b.wall) b.wall.t += dt / (window.HIL_PACE || 1);
        b.last = Math.hypot(v.velocity.x, v.velocity.z);
    }
    function radius(v) {
        const b = v.blow; if (!b) return 0.75;
        return b.light ? 0.45 : b.wall ? 0.42 + 0.33 * clamp((b.wall.t - 0.3) / 0.5, 0, 1) : b.t < 0.6 ? 0.42 : 0.75;
    }
    const drag = v => v.blow && v.blow.t < 0.7 && !v.blow.wall ? 0.945 : 0.9;       // per fotogramma: colpito forte scivola via
    // la caduta: di quanto girarsi all'inizio, poi gesto e istante
    function begin(v, f) {
        const b = v.blow, k = b && b.kind && FALLS[b.kind];
        if (!k) return false;
        const A = wrap(b.yaw - k.to - v.rotationY), B = wrap(b.yaw + k.to - v.rotationY);
        f.k = k; f.flip = Math.abs(B) < Math.abs(A); f.turn = (f.flip ? B : A) * (k.down ? 1 : 0.5);          // in piedi si gira poco
        return true;
    }
    function pose(v, f) {
        const k = f.k, W = v.blow && v.blow.wall, hold = W ? Math.min(W.t, 0.22) * 0.8 : 0, t = Math.max(0, f.t - hold), T = f.total - hold, all = end(k.c) - k.from;
        if (!k.down) return [f.flip ? C.mirror(k.c) : k.c, Math.min(end(k.c), k.from + t * clamp(all / Math.max(0.3, T), 1, 1.5))];
        // cade al ritmo del video; il tempo che resta è per rialzarsi, più svelto se deve
        const u = t < k.down ? t : k.down + (all - k.down) * clamp((t - k.down) / Math.max(0.2, T - k.down), 0, 1);
        return [f.flip ? C.mirror(k.c) : k.c, k.from + u];
    }
    const pair = (a, b) => runs.some(r => (r.s === a && r.v === b) || (r.s === b && r.v === a));
    window.HIL_CHECK = { get on() { return on; }, set on(v) { on = !!v; runs = []; holds = []; }, start, blow, update, pair, slide, drag, radius, begin, pose, busy: s => runs.some(r => r.s === s), FALLS };
})();
