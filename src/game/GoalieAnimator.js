// --- src/game/GoalieAnimator.js ---
// Mosse del portiere ricavate dal video (src/game/MotionClipsData.js), scelte dall'azione in corso. Solo aspetto: dove sta il
// portiere, quando va in farfalla (s.butterfly) e che cosa para lo decide come prima updateSkaters (index.html).
//   update(s, dt, i)  dopo la posa normale. i: { danger 0..1, side: disco a destra del portiere (m), depth: disco davanti alla
//                     linea di porta (m), dist, incoming, lateral: dove passerà il tiro, a destra del portiere (m), close: avversario
//                     col disco sotto porta, out: sguardo verso il centro pista (rad), swing: colpo di bastone 0..1 }
// Il video mostra la parata di gambale e il palo solo dal lato del bastone: dall'altro lato resta la farfalla.
(function () {
    const D = window.HIL_VIDEO_MOVES, C = window.HIL_CLIPS;
    if (!D || !D.goalie || !C || typeof THREE === 'undefined') return;
    const G = D.goalie, F0 = G.f0, at = f => (f - F0) / G.fps;
    // [da, a, velocità, che cosa succede alla fine]: 'hold' resta sull'ultima posa, 'sway' oscilla piano, altrimenti si esce
    // ogni mossa è un gesto a sé: il raccordo d'ingresso riparte anche passando da una parte all'altra dello stesso video
    const move = (a, b, rate, end) => Object.assign(Object.create(G), { a: at(a), b: at(b), rate, end });
    const MOVES = {
        rest: move(262, 278, 0.35, 'sway'),             // disco lontano: in piedi, rilassato
        ready: move(160, 180, 0.6, 'sway'),             // disco in zona: attesa bassa
        drop: move(18, 28, 1.5, 'hold'),                // farfalla
        pad: move(114, 128, 1.6, 'hold'),               // gambale steso dal lato del bastone
        paddle: move(190, 212, 1.6, 'hold'),            // paletta a terra, gambale in piedi
        post: move(60, 74, 1.4, 'hold'),                // chiuso sul palo dal lato del bastone
        push: move(80, 112, 1.6),                       // spinta dal palo al centro
        up: move(226, 246, 1.5)                         // rialzata
    };
    const LOW = new Set(['drop', 'pad', 'paddle']);
    const q = new THREE.Quaternion(), h = new THREE.Quaternion(), e = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0);
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

    function choose(s, g, i) {
        const now = g.id, down = (s.butterfly || 0) > 0.35;
        const post = i.side > (now === 'post' ? 0.8 : 1.2) && i.depth < (now === 'post' ? 2 : 1.4) && i.dist < 7;
        if (down) {
            if (LOW.has(now) && (g.t < 0.5 || now !== 'drop')) return now;      // una mossa a terra non si cambia a metà
            if (i.close && i.dist < 2.6) return 'paddle';
            if (i.incoming && i.lateral > 0.3) return 'pad';
            return now === 'post' && post ? 'post' : 'drop';
        }
        if (LOW.has(now)) return g.t < 0.35 ? now : 'up';
        if ((now === 'up' || now === 'push') && !g.done) return now;
        if (post) return 'post';
        if (now === 'post') return g.t < 0.4 ? now : 'push';
        if (i.danger > (now === 'ready' ? 0.35 : 0.5)) return 'ready';
        if (i.danger <= (now === 'rest' ? 0.08 : 0)) return 'rest';
        return null;                                                        // posa d'attesa di sempre
    }

    function update(s, dt, i) {
        const g = s.goalieAnim || (s.goalieAnim = { id: null, t: 0, yaw: 0 }), frame = window.HIL_POSE.frame;
        if (g.frame !== frame - 1) { g.id = null; g.yaw = 0; }              // ripresa dopo un ingaggio, un replay...
        g.frame = frame;
        const id = choose(s, g, i);
        if (id !== g.id) { g.id = id; g.t = 0; g.done = false; }
        // sul palo il corpo guarda il centro pista: la torsione verso il disco è già nel gesto
        const yaw = id === 'post' || id === 'push' ? wrap(i.out - s.rotationY) : 0;
        g.yaw += (yaw - g.yaw) * (1 - Math.exp(-9 * dt));
        if (Math.abs(g.yaw) < 0.002 && !yaw) g.yaw = 0;
        s.mesh.rotation.y = s.rotationY + g.yaw;
        s.stickAz = null;
        if (!id) return null;
        const m = MOVES[id], len = m.b - m.a; g.t += dt;
        let t = g.t * m.rate;
        if (m.end === 'sway') t = len * (0.5 - 0.5 * Math.cos(Math.PI * t / len)); else if (t >= len) { t = len; g.done = true; }
        C.apply(s, m, m.a + t);
        // la testa segue il disco, l'inclinazione resta quella del gesto
        q.copy(s.hipGroup.quaternion).multiply(s.bodyPivot.quaternion);
        const torso = e.setFromQuaternion(q, 'YXZ').y;
        h.copy(q).multiply(s.headGroup.quaternion); e.setFromQuaternion(h, 'YXZ');
        e.y = torso + clamp(wrap((s.headYaw || 0) - g.yaw - torso), -1.2, 1.2);
        s.headGroup.quaternion.copy(q.invert()).multiply(h.setFromEuler(e));
        if (i.swing > 0) {                                                  // respinta: il braccio del bastone si allunga
            s.rightArmPivot.quaternion.premultiply(q.setFromAxisAngle(X, i.swing * 0.6));
            s.rightElbowPivot.quaternion.slerp(h.identity(), i.swing * 0.6);
        }
        updateSkaterStickPose(s);
        return id;
    }
    window.HIL_GOALIE_ANIM = { update, MOVES };
})();
