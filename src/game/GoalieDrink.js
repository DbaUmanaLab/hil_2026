// =====================================================================
// IL PORTIERE BEVE: scena dopo un gol subito (index.html, 'goal_goalie'). La mano sinistra spinge la maschera sopra la
// testa, la destra porta la borraccia (modello di Tripo, src/game/Gadgets3D.js) alla bocca e poi la riabbassa.
// La borraccia sta nel pugno e si muove con la mano.
//
//   const d = HIL_GOALIE_DRINK.start(gk, { primary, logo });      // null se il corpo o la borraccia non ci sono
//   d.update(secondi)   dopo la posa d'attesa, a ogni fotogramma;   d.stop()   rimette tutto com'era
//
// Le pose si cercano una volta sola, nel sistema del busto (il portiere è uno, cambia solo la scala): dove deve stare il
// pugno, dove deve puntare la borraccia, polso poco piegato e gomito basso. In mezzo si passa da una all'altra.
// =====================================================================
(function () {
    if (typeof THREE === 'undefined') return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const DURATION = 4.6;
    const MOUTH = V(0.004, 0.096, -0.135), TILT = 0.3;                  // bocca nel perno della testa; testa all'indietro mentre beve
    const MASK = { up: 0.15, back: 0.13, turn: 0.95 };              // maschera appoggiata sopra la testa
    const THUMB = V(0.557, 0, -0.83).normalize();                   // asse del pugno destro, verso il pollice: lì esce il beccuccio
    const LOW = 0.05, SPOUT = 0.145 + LOW;                          // la tiene verso il fondo: si vedono tappo e beccuccio; dal pugno alla punta
    const DRINK = V(-0.55, -0.36, 0.75).normalize();                 // verso del beccuccio mentre beve: fondo alto, davanti e a destra
    const TRAP = V(-0.02, -0.15, -0.05);                            // centro del guantone nel perno del polso sinistro

    const e = new THREE.Euler(), qa = Q(), qe = Q(), qh = Q(), p = V(), el = V(), ax = V();
    const turn = (q, x, y, z) => q.setFromEuler(e.set(x, y, z));
    // k: [braccio x, y, z, gomito x, y, polso x, y, z]
    function chain(rig, k) { turn(qa, k[0], k[1], k[2]); turn(qe, k[3], k[4], 0); turn(qh, k[5], k[6], k[7]).premultiply(rig.wrist); }
    function cost(rig, k, goal) {
        chain(rig, k);
        el.copy(rig.elbow).applyQuaternion(qa).add(rig.shoulder);
        const all = qa.clone().multiply(qe);
        p.copy(rig.hand).applyQuaternion(all).add(el);
        all.multiply(qh);
        p.add(ax.copy(rig.grip).applyQuaternion(all));
        let c = 600 * p.distanceToSquared(goal.at);
        if (goal.dir) c += 3 * (1 - ax.copy(THUMB).applyQuaternion(all).dot(goal.dir));
        c += 0.12 * (k[5] * k[5] + k[6] * k[6] + k[7] * k[7]) + 0.05 * k[4] * k[4] + 0.02 * k[1] * k[1];
        c += 12 * Math.pow(Math.max(0, el.y - rig.shoulder.y + 0.04), 2) + 20 * Math.pow(Math.max(0, 0.24 - rig.side * el.x), 2);     // gomito basso e fuori dal busto
        c += 20 * (Math.pow(Math.max(0, 0.1 - k[3]), 2) + Math.pow(Math.max(0, k[3] - 2.3), 2));
        return c;
    }
    function solve(rig, goal) {
        let best = null, bc = Infinity;
        for (const s of [[0.6, 0, 0.3, 1.2, 0], [1.1, 0.3, 0.2, 1.8, 0.4], [0.3, -0.4, 0.5, 1.9, -0.4]]) {
            const k = [s[0], s[1] * rig.side, s[2] * rig.side, s[3], s[4] * rig.side, 0, 0, 0]; let c = cost(rig, k, goal);
            for (let step = 0.35; step > 0.002; step *= 0.72) for (let r = 0; r < 6; r++) for (let i = 0; i < 8; i++) for (const d of [step, -step]) {
                k[i] += d; const n = cost(rig, k, goal); if (n < c) c = n; else k[i] -= d;
            }
            if (c < bc) { bc = c; best = k; }
        }
        chain(rig, best);
        return { arm: qa.clone(), elbow: qe.clone(), hand: qh.clone(), cost: bc };
    }

    let poses = null;
    function build(R, L, head) {
        const mouth = MOUTH.clone().applyAxisAngle(V(1, 0, 0), TILT).add(head), at = (x, y, z) => V(x, y, z).add(head);
        return {
            side: solve(R, { at: at(0.27, -0.34, -0.36), dir: V(-0.15, 0.96, -0.22).normalize() }),
            drink: solve(R, { at: mouth.addScaledVector(DRINK, -SPOUT), dir: DRINK }),
            chin: solve(L, { at: at(-0.09, 0.02, -0.27) }),
            push: solve(L, { at: at(-0.13, 0.24, -0.24) })
        };
    }

    function start(gk, o = {}) {
        const G = window.HIL_GADGETS3D, body = gk.body3D, H = body && body.hands, K = window.HIL_GOALIE3D;
        if (!H || !H.L || !K || !G || !G.kinds.includes('bottle')) return null;
        const bottle = G.create('bottle', { primary: o.primary, logo: o.logo, lod: 'hi', shadow: true });
        const arms = { L: [gk.leftArmPivot, gk.leftElbowPivot, H.L], R: [gk.rightArmPivot, gk.rightElbowPivot, H.R] };
        const wrists = { L: H.L.quaternion.clone(), R: H.R.quaternion.clone() }, mask = gk.helmetObj, saved = { pos: mask.position.clone(), rot: mask.rotation.clone(), head: gk.headGroup.rotation.clone() };
        const rig = (s, grip) => ({ side: s === 'L' ? -1 : 1, shoulder: arms[s][0].position, elbow: arms[s][1].position, hand: arms[s][2].position, wrist: wrists[s], grip });
        poses = poses || build(rig('R', K.grip), rig('L', TRAP), gk.headGroup.position);
        bottle.position.copy(K.grip).addScaledVector(THUMB, LOW); bottle.quaternion.setFromUnitVectors(V(0, 1, 0), THUMB);
        H.R.add(bottle);
        const blend = (s, pose, k) => {
            if (k <= 0) return;
            const [a, b, h] = arms[s]; a.quaternion.slerp(pose.arm, k); b.quaternion.slerp(pose.elbow, k); h.quaternion.slerp(pose.hand, k);
        };
        function update(t) {
            H.L.quaternion.copy(wrists.L); H.R.quaternion.copy(wrists.R);
            const up = ease(t, 0.45, 1.0), sip = ease(t, 1.05, 1.7) * (1 - ease(t, 3.75, 4.4)), left = 1 - ease(t, 1.05, 1.6);
            blend('L', poses.chin, ease(t, 0, 0.45) * left); blend('L', poses.push, up * left);
            blend('R', poses.side, 1); blend('R', poses.drink, sip);
            mask.position.set(saved.pos.x, saved.pos.y + MASK.up * up, saved.pos.z + MASK.back * up);
            mask.rotation.set(saved.rot.x + MASK.turn * up, saved.rot.y, saved.rot.z);
            gk.headGroup.rotation.set(TILT * sip, 0, 0);
        }
        function stop() {
            H.R.remove(bottle); H.L.quaternion.copy(wrists.L); H.R.quaternion.copy(wrists.R);
            mask.position.copy(saved.pos); mask.rotation.copy(saved.rot); gk.headGroup.rotation.copy(saved.head);
        }
        return { update, stop, bottle };
    }
    window.HIL_GOALIE_DRINK = { start, DURATION, get poses() { return poses; } };
})();
