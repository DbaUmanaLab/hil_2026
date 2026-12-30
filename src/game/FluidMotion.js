// --- src/game/FluidMotion.js ---
// Movimento con il peso del corpo (window.HIL_FLUID), dallo studio di videos/nhl.mp4: niente parte o si ferma in un fotogramma.
//   heading(s, diff, max, dt)   verso del corpo: di quanto girare adesso. La rotazione accelera e rallenta, invece di essere tutta o niente
//   lean(s, v, yawRate, dt)     inclinazione in curva, dalla forza che la curva chiede davvero
//   look(s, want, dt)           testa: parte prima del corpo nella svolta e segue il disco senza scatti
//   root(s, dt) / hide()        posizione e verso che si vedono: gli urti e le correzioni si sciolgono invece di spostare di colpo.
//                               hide() rimette quelli veri prima dei conti del frame dopo
//   flow(st, key, q, dt, w)     raccordo a inerzia di un'articolazione; flowV per posizioni e altezze
//   camera(c, k, v, w, dt)      punto della telecamera che accelera e frena
// Raccordo a inerzia: la posa scritta dal gioco si segue alla lettera finché è continua (la falcata non si impasta). Quando salta a un
// altro gesto, la differenza di posa e di velocità diventa uno scarto che si scioglie da solo: l'arto lanciato prosegue e poi entra
// nel gesto nuovo. Acceso per tutti; ?fluido=0 / ?fluido=1 nell'indirizzo lo spegne e riaccende (resta memorizzato), come HIL_FLUID.on.
(function () {
    if (typeof THREE === 'undefined') return;
    let on = true;
    try {
        const m = /[?&]fluido=([01])/.exec(location.search);
        if (m) localStorage.setItem('hil_movimento', m[1]);
        on = localStorage.getItem('hil_movimento') !== '0';
    } catch (e) { /* senza memoria del browser resta com'è */ }

    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3();
    // molla critica verso zero, esatta per qualsiasi dt. x: scarto, v: sua velocità (vettori)
    const tmp = V(), tmp2 = V();
    function settle(x, v, w, dt) {
        const e = Math.exp(-w * dt); tmp.copy(v).addScaledVector(x, w);
        tmp2.copy(x).addScaledVector(tmp, dt).multiplyScalar(e);
        v.addScaledVector(tmp, -w * dt).multiplyScalar(e); x.copy(tmp2);
    }
    // molla critica verso un bersaglio, numeri. o: { x, v }
    function spring(o, to, w, dt) {
        const d = o.x - to, m = o.v + w * d, e = Math.exp(-w * dt);
        o.x = to + (d + m * dt) * e; o.v = (o.v - w * m * dt) * e; return o.x;
    }

    // ---------- verso, inclinazione, testa
    const TURN_ACC = 62, TURN_GAIN = 13;                                  // rad/s²; 1/s
    function heading(s, diff, max, dt) {
        const f = window.HIL_POSE ? window.HIL_POSE.frame : 0;
        if (s.flFrame == null || f - s.flFrame > 2) s.flTurn = 0;
        s.flFrame = f;
        // si comincia a frenare la rotazione in tempo per fermarsi sul verso voluto
        const a = Math.abs(diff), want = Math.sign(diff) * Math.min(max, TURN_GAIN * a, Math.sqrt(1.5 * TURN_ACC * a));
        s.flTurn += clamp((want - s.flTurn) * (1 - Math.exp(-20 * dt)), -TURN_ACC * dt, TURN_ACC * dt);
        s.flWant = diff;
        return s.flTurn * dt;
    }
    function lean(s, speed, yawRate, dt) {
        const o = s.flLean || (s.flLean = { x: s.leanZ || 0, v: 0 }); if (Math.abs(o.x - (s.leanZ || 0)) > 0.02) { o.x = s.leanZ || 0; o.v = 0; }
        const pull = clamp(yawRate, -8, 8) * speed;                         // m/s² verso l'interno
        return s.leanZ = spring(o, 0.4 * Math.tanh(pull * 0.028), 8.5, dt);
    }
    function look(s, puck, dt) {
        const o = s.flHead || (s.flHead = { x: s.headYaw || 0, v: 0 }), f = window.HIL_POSE ? window.HIL_POSE.frame : 0;
        const turn = s.flFrame === f ? clamp(s.flWant || 0, -1, 1) * 0.55 : 0;      // si guarda dove si sta per andare
        return s.headYaw = spring(o, clamp(puck * (1 - 0.5 * Math.min(1, Math.abs(turn))) + turn, -1.05, 1.05), 11, dt);
    }

    // ---------- raccordi a inerzia
    const JUMP = 150, JUMP_V = 26, SAME = 1e-7;                           // oltre questa accelerazione (rad/s², m/s²) la posa è saltata
    const qa = Q(), qb = Q(), r = V(), w1 = V(), est = V(), ax = V();
    const toVec = (q, out) => { const k = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z); if (n < 1e-9) return out.set(0, 0, 0); const a = 2 * Math.atan2(n, q.w * k); return out.set(q.x, q.y, q.z).multiplyScalar(k * a / n); };
    const fromVec = (v, out) => { const a = v.length(); return a < 1e-9 ? out.identity() : out.setFromAxisAngle(ax.copy(v).divideScalar(a), a); };
    function velocityOf(s, w, jump, dt) {                                  // velocità del bersaglio; true se la posa ha appena cambiato gesto
        const cut = w.distanceTo(s.tw) > Math.max(1.2 * jump / JUMP, jump * dt);
        est.copy(cut && !s.cut ? s.tw : w);                               // nel fotogramma del salto la velocità nuova non si conosce ancora
        const jumped = cut || s.cut; s.cut = cut && !s.cut; return jumped;
    }
    function flow(st, key, q, dt, w) {
        const s = st[key];
        if (!s) { st[key] = { t: q.clone(), o: q.clone(), tw: V(), ow: V(), x: V(), xv: V(), cut: false }; return; }
        if (1 - Math.abs(q.dot(s.o)) < SAME * SAME * 100) qa.copy(s.t); else qa.copy(q);        // nessuno l'ha riscritta: il bersaglio è quello di prima
        toVec(qb.copy(s.t).invert().premultiply(qa), w1).divideScalar(dt);
        const jumped = velocityOf(s, w1, JUMP, dt);
        if (jumped) {
            fromVec(r.copy(est).multiplyScalar(-dt), qb).multiply(qa);     // dov'era il bersaglio un attimo fa, se fosse sempre stato questo
            toVec(qb.invert().premultiply(s.o), s.x); s.xv.copy(s.ow).sub(est);
        }
        settle(s.x, s.xv, w, dt);
        s.t.copy(qa); s.tw.copy(est);
        q.copy(fromVec(s.x, qb).multiply(qa)).normalize();
        toVec(qb.copy(s.o).invert().premultiply(q), s.ow).divideScalar(dt); s.o.copy(q);
    }
    // k: assi su cui agire ('y', 'xyz')
    const P = V();
    function flowV(st, key, p, dt, w, far) {
        const s = st[key];
        if (!s) { st[key] = { t: p.clone(), o: p.clone(), tw: V(), ow: V(), x: V(), xv: V(), cut: false }; return; }
        if (p.distanceTo(s.o) < SAME) P.copy(s.t); else P.copy(p);
        if (far && P.distanceTo(s.o) > far) { s.t.copy(P); s.o.copy(P); s.x.set(0, 0, 0); s.xv.set(0, 0, 0); s.tw.set(0, 0, 0); s.ow.set(0, 0, 0); s.cut = true; p.copy(P); return; }
        w1.copy(P).sub(s.t).divideScalar(dt);
        if (velocityOf(s, w1, JUMP_V, dt)) { s.x.copy(s.o).sub(P).addScaledVector(est, dt); s.xv.copy(s.ow).sub(est); }
        settle(s.x, s.xv, w, dt);
        s.t.copy(P); s.tw.copy(est); p.copy(P).add(s.x); s.ow.copy(p).sub(s.o).divideScalar(dt); s.o.copy(p);
    }

    // ---------- posizione e verso che si vedono
    let shown = [];
    const at = V(), yq = Q(), UP = new THREE.Vector3(0, 1, 0);
    function root(s, st, dt) {
        const m = s.mesh, x = m.position.x, z = m.position.z, y = m.rotation.y;
        flowV(st, 'rootP', at.set(x, 0, z), dt, 13, 1.2);
        flow(st, 'rootY', yq.setFromAxisAngle(UP, y), dt, window.HIL_POSE && s.clipFast === window.HIL_POSE.frame ? 30 : 15);
        m.position.x = at.x; m.position.z = at.z; m.rotation.y = y + wrap(2 * Math.atan2(yq.y, yq.w) - y);
        s.flBehind = Math.abs(wrap(m.rotation.y - y));                  // quanto il corpo che si vede è indietro rispetto a quello vero
        shown.push([s, x, z, y, m.position.x, m.position.z, m.rotation.y]);
    }
    function hide() {
        for (const [s, x, z, y, X, Z, Y] of shown) { const m = s.mesh; if (m.position.x === X && m.position.z === Z) { m.position.x = x; m.position.z = z; } if (m.rotation.y === Y) m.rotation.y = y; }
        shown = [];
    }

    // ---------- telecamera
    function camera(c, key, v, w, dt) {
        const s = c[key] || (c[key] = { p: v.clone(), v: V() });
        const e = Math.exp(-w * dt); tmp.copy(s.p).sub(v); tmp2.copy(s.v).addScaledVector(tmp, w);
        s.p.copy(tmp).addScaledVector(tmp2, dt).multiplyScalar(e).add(v); s.v.addScaledVector(tmp2, -w * dt).multiplyScalar(e);
        return s.p;
    }
    window.HIL_FLUID = { get on() { return on; }, set on(v) { on = !!v; shown = []; }, heading, lean, look, flow, flowV, root, hide, camera, spring };
})();
