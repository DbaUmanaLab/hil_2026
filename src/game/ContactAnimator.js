// --- src/game/ContactAnimator.js ---
// Cariche, cadute e corpo a corpo dal video (src/game/ContactMovesData.js, generato da tools/generate_contact_moves.py).
// Solo aspetto: chi viene colpito, quanto resta a terra (s.stunTimer) e le spinte li decide index.html.
//   check(s, victim)      s ha caricato victim: gesto della spalla, dal lato in cui sta l'altro
//   tumble(s, victim)     come check, ma nello slancio cade anche lui: resta a terra (s.stunTimer) e si rialza
//   stun(s, dt)           una volta per frame finché s.stunTimer > 0 (posizione già scritta): caduta, a terra, rialzata.
//                         dt: secondi veri; lo stordimento scorre col tempo di gioco (window.HIL_PACE, index.html).
//                         Il gesto dura quanto lo stordimento; se è breve il giocatore barcolla soltanto
//   clear(s)              non è più a terra
//   rub(a, b, dt)         due avversari si stanno spingendo in questo frame
//   update(s, dt, i)      prima della posa. i: { swing: tiro o passaggio appena partito, held: ha il disco, speed }. True se la posa è di un gesto
//   apply(s, dt)          dopo la posa di gioco. I raccordi li fa src/game/PoseBlend.js
(function () {
    const D = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS;
    if (!D || !C || typeof THREE === 'undefined') return;
    const at = (c, f) => (f - c.f0) / c.sfps, end = c => (c.n - 1) / c.fps, frame = () => window.HIL_POSE.frame;
    const pace = () => window.HIL_PACE || 1;
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const able = s => !!(s && s.body3D && s.stickGroup && !s.isGoalie);
    const side = (c, flip) => flip ? C.mirror(c) : c;
    const toward = (s, o) => wrap(Math.atan2(-(o.mesh.position.x - s.mesh.position.x), -(o.mesh.position.z - s.mesh.position.z)) - s.rotationY);     // positivo: a sinistra

    // ---------- chi carica
    const HIT = 236, FROM = 224, REACH = 0.1;                       // fotogrammi: contatto, partenza del gesto; secondi per arrivarci
    function check(s, victim, eta) {                                 // eta: tra quanti secondi si toccano (src/game/BodyCheck.js lo aggiorna)
        if (!able(s)) return false;
        const a = victim ? toward(s, victim) : 0.3, flip = a < 0;
        s.clash = { id: 'carica', flip, t: 0, yaw: 0, eta, want: clamp(a + (flip ? 0.4 : -0.4), -0.6, 0.6) };
        return true;
    }
    function tumble(s, victim) {
        if (!check(s, victim)) return false;
        const c = D.caricacade, total = 2.2;
        s.clash = null; s.stunTimer = total;
        s.fall = { kind: 'tumble', t: 0, total: total / pace(), left: total / pace(), flip: toward(s, victim) < 0, turn: 0, c };
        return true;
    }

    // ---------- chi cade
    const DOWN = [236, 300], RISE = [332, 392];
    function stun(s, dt) {
        if (!able(s)) return false;
        let f = s.fall;
        const left = s.stunTimer / pace();
        if (!f || left > f.left + 0.05) {                    // colpo nuovo
            const v = s.velocity, push = Math.hypot(v.x, v.z) > 0.5 ? wrap(Math.atan2(-v.x, -v.z) - s.rotationY) : 0.3;
            f = s.fall = { kind: 'fall', t: 0, total: left + dt, left: 0, flip: push < 0, turn: push };
            f.rise = clamp(f.total * 0.45, 0.45, 1); f.short = f.total < 0.9;
            if (s.blow && window.HIL_CHECK && window.HIL_CHECK.begin(s, f)) f.kind = 'duo';
            s.clash = null; if (s.play) s.play.id = null;
        }
        f.left = left; f.t += dt;
        // cade nel verso della spinta: il corpo ci gira mentre perde l'equilibrio
        const step = clamp(f.turn, -9 * dt, 9 * dt); f.turn -= step; s.rotationY = wrap(s.rotationY + step);
        let c, t;
        if (f.kind === 'tumble') { c = side(f.c, f.flip); const a = at(f.c, 232), b = at(f.c, 396); t = a + (b - a) * Math.min(1, f.t / f.total); }
        else if (f.kind === 'duo') [c, t] = window.HIL_CHECK.pose(s, f);
        else if (f.short) { c = side(D.caduta, f.flip); t = at(D.caduta, 236 + 14 * Math.sin(Math.PI * Math.min(1, f.t / f.total))); }
        else {
            const down = f.total - f.rise;
            if (f.t < down) { const a = at(D.caduta, DOWN[0]); c = side(D.caduta, f.flip); t = a + f.t * clamp(at(D.caduta, DOWN[1] - DOWN[0] + D.caduta.f0) / down, 1, 2.2); }
            else { c = side(D.rialzata, !f.flip); t = at(D.rialzata, RISE[0] + (RISE[1] - RISE[0]) * Math.min(1, (f.t - down) / f.rise)); }     // la stecca resta nella stessa mano
        }
        s.mesh.rotation.set(0, s.rotationY, 0); s.leanZ = 0;
        C.apply(s, c, t); s._stickFrame = -1;
        if (f.t < 0.4) s.clipFast = frame();
        return true;
    }
    function clear(s) { if (s.fall) s.fall = null; if (s.blow) s.blow = null; }

    // ---------- spalla contro spalla
    function rub(a, b, dt) {
        if (a.team === b.team || !able(a) || !able(b)) return;
        for (const [s, o] of [[a, b], [b, a]]) {
            const r = s.rubbed && s.rubbed.o === o && frame() - s.rubbed.frame <= 3 ? s.rubbed : (s.rubbed = { o, t: 0 });
            r.t += dt; r.frame = frame();
        }
    }
    function update(s, dt, i) {
        if (!able(s)) return false;
        s.rubRest = Math.max(0, (s.rubRest || 0) - dt);
        let k = s.clash;
        if (k && i.swing) k = s.clash = null;                        // un tiro ha la precedenza
        if (k && k.id === 'corpo') {
            const o = k.o, far = Math.hypot(o.mesh.position.x - s.mesh.position.x, o.mesh.position.z - s.mesh.position.z);
            if (i.held || far > 1.45 || o.stunTimer > 0 || !o.onIce || k.t > 1.5) { k = s.clash = null; s.rubRest = 6; }
        }
        if (!k) {
            const r = s.rubbed;
            if (r && frame() - r.frame <= 2 && r.t > 0.2 && !s.rubRest && !i.held && !i.swing && i.speed > 1.2 && !(s.play && s.play.id)) {
                const a = toward(s, r.o);
                if (Math.abs(Math.sin(a)) > 0.7) k = s.clash = { id: 'corpo', flip: a < 0, t: 0, yaw: 0, want: 0, o: r.o };       // solo se sta di fianco
            }
        }
        if (!k) return false;
        k.t += k.eta != null && k.t < REACH ? Math.min(dt, (REACH - k.t) * dt / Math.max(k.eta, dt)) : dt;
        const c = D[k.id];
        if (k.id === 'carica') {
            const a = at(c, FROM), h = at(c, HIT); k.at = k.t < REACH ? a + (h - a) * k.t / REACH : h + k.t - REACH;
            if (k.at >= end(c)) { s.clash = null; s.moT = 0; return false; }
            const w = k.want * (1 - ss((k.t - 0.25) / 0.4)); k.yaw += (w - k.yaw) * (1 - Math.exp(-22 * dt));
        } else k.at = at(c, 38) + k.t;
        return true;
    }
    function apply(s) {
        const k = s.clash;
        if (!k || k.at == null) return false;
        C.apply(s, side(D[k.id], k.flip), k.at); s._stickFrame = -1;
        if (k.id === 'carica' && k.t < 0.3) s.clipFast = frame();
        s.mesh.rotation.y = s.rotationY + k.yaw; s.mesh.rotation.z = 0; s.leanZ = 0;
        return true;
    }
    window.HIL_CLASH = { check, tumble, stun, clear, rub, update, apply };
})();
