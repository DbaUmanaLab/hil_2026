// --- src/game/ShotAnimator.js ---
// Tiro di forza ricavato da un video (src/game/ShotMotion.js), appoggiato sopra la pattinata, che intanto continua.
//   carica    tenendo premuto il tiro la stecca va indietro sul fianco e ci resta
//   colpo     al rilascio il disco parte subito: la stecca lo raggiunge in un decimo di secondo (chi non aveva caricato parte da metà gesto)
//   seguito   accompagnamento e ritorno alla pattinata, al ritmo vero
// update(s, dt, { charge, fire, stop }) una volta per frame, apply(s) dopo la posa di gioco. s.shW: peso, s.shT: punto del gesto
(function () {
    const SH = window.HIL_SHOT_MOTION;
    if (!SH || typeof THREE === 'undefined') return;
    const NODE = { hip: 'hipGroup', body: 'bodyPivot', head: 'headGroup', legL: 'leftLegPivot', kneeL: 'leftKneePivot', skateL: 'leftSkate', legR: 'rightLegPivot', kneeR: 'rightKneePivot', skateR: 'rightSkate' };
    const ARM = { armL: 'leftArmPivot', elbowL: 'leftElbowPivot', armR: 'rightArmPivot', elbowR: 'rightElbowPivot' };
    const END = (SH.n - 1) / SH.fps, LOAD = 0.46, START = 0.5, HIT = 0.1;
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
    const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const at = t => { const x = Math.min(SH.n - 1.001, Math.max(0, t * SH.fps)), i = Math.floor(x); return [i, i + 1, x - i]; };
    const quat = (k, [i, j, f]) => qa.fromArray(k[i]).slerp(qb.fromArray(k[j]), f), vec = (k, [i, j, f]) => va.fromArray(k[i]).lerp(vb.fromArray(k[j]), f);

    function update(s, dt, o) {
        const now = window.HIL_POSE ? window.HIL_POSE.frame : 0;
        if (s.shFrame == null || now - s.shFrame > 5) { s.shW = 0; s.shF = null; }      // gioco interrotto a metà gesto
        s.shFrame = now;
        const w = s.shW || 0;
        if (o.fire) { s.shF = 0; s.shFrom = w > 0.3 ? Math.min(s.shT, LOAD) : START; s.shHit = HIT + 0.3 * Math.max(0, LOAD - s.shFrom); }
        else if (o.stop) s.shF = null;
        if (s.shF != null) {
            s.shF += dt;
            s.shT = s.shF < s.shHit ? s.shFrom + (SH.release - s.shFrom) * s.shF / s.shHit : SH.release + s.shF - s.shHit;
            const up = Math.min(1, w + dt / HIT), down = 1 - ss(END - 0.42, END, s.shT);
            s.shW = Math.min(up, down);
            if (s.shT >= END) { s.shF = null; s.shW = 0; }
        } else if (o.charge > 0) {
            if (w <= 0) s.shT = 0;
            s.shT = Math.min(LOAD, s.shT + dt * 1.1);
            s.shW = Math.min(1, w + dt / 0.2);
        } else s.shW = Math.max(0, w - dt / (o.stop ? 0.08 : 0.2));
        return s.shW;
    }
    function apply(s) {
        if (!(s.shW > 0) || !s.skateMixer || !s.stickGroup) return;
        const w = ss(0, 1, s.shW), t = at(s.shT);
        for (const k in NODE) { const T = SH.tracks[k], n = s[NODE[k]]; n.quaternion.slerp(quat(T.q, t), w); if (T.p) n.position.lerp(vec(T.p, t), w); }
        for (const k in ARM) s[ARM[k]].quaternion.slerp(quat(SH.arms[k], t), w);
        window.HIL_SKATE_ANIM.ground(s);
        s.stickGroup.position.lerp(vec(SH.stick.p, t), w); s.stickGroup.quaternion.slerp(quat(SH.stick.q, t), w);
        s.stickGroup.userData.hold = 0.14;
        window.HIL_POSE.stickFollowsHands(s); s.poseSnap = window.HIL_POSE.frame;
    }
    // Il disco tenuto resta davanti al giocatore per la fisica: mentre si carica si disegna sulla pala. show sposta il disco
    // dopo le pose, hide lo rimette al suo posto prima dei conti del frame dopo
    const off = new THREE.Vector3(), blade = new THREE.Vector3(); let shift = 0, moved = false;
    function hide(puck) { if (moved && puck) { puck.position.x -= off.x * shift; puck.position.z -= off.z * shift; } moved = false; }
    function show(puck, s, held, dt) {
        hide(puck);
        const play = s && held && window.HIL_PLAYS ? window.HIL_PLAYS.blade(s, blade) : 0;      // carica dello schiaffo, conduzione
        if (play > 0 || (s && s.shF == null && s.shW > 0 && held)) {
            if (!play) { s.mesh.updateMatrixWorld(true); s.stickGroup.localToWorld(blade.set(-0.02, -1.31, -0.09)); }
            blade.sub(puck.position); const from = shift;
            shift = play || ss(0, 1, s.shW);
            if (from > 0.02) { off.lerp(blade, 1 - Math.exp(-22 * dt)); shift = Math.min(shift, from + dt / 0.12); } else off.copy(blade);      // da un gesto all'altro il disco scorre
        } else shift = Math.max(0, shift - dt / 0.06);
        if (shift <= 0 || off.lengthSq() > 9) { shift = 0; return; }
        puck.position.x += off.x * shift; puck.position.z += off.z * shift; moved = true;
    }
    window.HIL_SHOT = { update, apply, show, hide, END, release: SH.release };
})();
