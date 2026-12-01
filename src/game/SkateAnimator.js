// --- src/game/SkateAnimator.js ---
// Gambe dei giocatori di movimento in pattinata con THREE.AnimationMixer: quattro clip generate dalle pose
// procedurali di index.html (skatingLegs) e fuse con pesi dinamici (setEffectiveWeight):
//   glide  pattini paralleli, ginocchia piegate (da fermi e in scivolata senza spinta)
//   fwd    pattinata in avanti (ciclo di spinte alternate), velocità del ciclo proporzionale alla corsa
//   back   pattinata all'indietro a "C" (gambe che si aprono e rientrano, busto più dritto)
//   stop   hockey stop (pattini di traverso, ginocchia molto piegate)
// I pesi vengono dal prodotto scalare fra la direzione in cui guarda il giocatore e la sua velocità
// (avanti / indietro / di traverso), dall'accelerazione lungo il moto (spinta o scivolata) e dalla frenata.
// Il mixer muove solo bacino, gambe e pattini: braccia, bastone, busto e il gesto del tiro restano lo strato
// sopra (setSkaterHockeyReadyPose in index.html), come un livello superiore dell'animazione.
// Le clip sono condivise (tracce per nome dei nodi: hilHip, hilLegL, ...), un mixer per giocatore.
(function () {
    if (typeof THREE === 'undefined') return;
    const NODES = [['hipGroup', 'hilHip'], ['leftLegPivot', 'hilLegL'], ['leftKneePivot', 'hilKneeL'], ['rightLegPivot', 'hilLegR'],
        ['rightKneePivot', 'hilKneeR'], ['leftSkate', 'hilSkateL'], ['rightSkate', 'hilSkateR']];
    const POS_NODES = ['hipGroup', 'leftLegPivot', 'rightLegPivot'];
    let clips = null;

    // manichino con gli stessi nodi del giocatore, per campionare le pose
    function dummy() {
        const d = { leanZ: 0, legBaseY: 0.85 };
        NODES.forEach(([k]) => { d[k] = new THREE.Object3D(); });
        d.hipGroup.position.set(0, 0.88, 0);
        d.leftLegPivot.position.set(-0.128, 0.85, 0);
        d.rightLegPivot.position.set(0.128, 0.85, 0);
        return d;
    }
    function sample(d) {
        const out = {};
        NODES.forEach(([k]) => { out[k] = { q: d[k].quaternion.clone(), p: d[k].position.clone() }; });
        return out;
    }
    function clipFrom(name, frames, duration) {
        const times = frames.map((_, i) => duration * i / (frames.length - 1));
        const tracks = [];
        NODES.forEach(([k, node]) => {
            const qv = [];
            frames.forEach(f => qv.push(f[k].q.x, f[k].q.y, f[k].q.z, f[k].q.w));
            tracks.push(new THREE.QuaternionKeyframeTrack(node + '.quaternion', times, qv));
            if (POS_NODES.includes(k)) {
                const pv = [];
                frames.forEach(f => pv.push(f[k].p.x, f[k].p.y, f[k].p.z));
                tracks.push(new THREE.VectorKeyframeTrack(node + '.position', times, pv));
            }
        });
        return new THREE.AnimationClip(name, duration, tracks);
    }
    // pattinata all'indietro a "C": la gamba esce di lato con la punta in dentro e rientra; ginocchia più piegate
    function backLegs(d, phi) {
        const s = Math.sin(phi);
        const pL = Math.max(0, s), pR = Math.max(0, -s);
        const base = 0.98, thigh = 0.46;
        const lx = thigh + 0.08 * pL - 0.04 * pR, lz = -0.06 - 0.5 * pL, lk = -(base - 0.18 * pL);
        const rx = thigh + 0.08 * pR - 0.04 * pL, rz = 0.06 + 0.5 * pR, rk = -(base - 0.18 * pR);
        d.leftLegPivot.rotation.set(lx, 0, lz);
        d.leftKneePivot.rotation.set(lk, 0, 0);
        d.rightLegPivot.rotation.set(rx, 0, rz);
        d.rightKneePivot.rotation.set(rk, 0, 0);
        d.leftSkate.rotation.set(-(lx + lk), -0.45 * pL, -lz * 0.55);      // tallone in fuori: la "C"
        d.rightSkate.rotation.set(-(rx + rk), 0.45 * pR, -rz * 0.55);
        const U = 0.35, L = 0.37, SD = 0.171;            // misure del modello (LEG_UPPER, LEG_LOWER, SKATE_DEPTH di index.html)
        const depth = (a, k, z) => (U * Math.cos(a) + L * Math.cos(a + k)) * Math.cos(z) + SD * Math.cos(z * 0.45);
        const drop = Math.max(0, U + L + SD - Math.max(depth(lx, lk, lz), depth(rx, rk, rz)));
        d.leftLegPivot.position.y = d.rightLegPivot.position.y = 0.85 - drop;
        d.hipGroup.position.y = 0.88 - drop;
    }
    function buildClips() {
        if (clips) return clips;
        if (typeof skatingLegs !== 'function') return null;
        const d = dummy();
        const one = (fn) => { fn(); const f = sample(d); return [f, f]; };
        const N = 24;
        const fwd = [], back = [];
        for (let i = 0; i <= N; i++) {
            const phi = (i / N) * Math.PI * 2;
            skatingLegs(d, 0.62 * Math.sin(phi), { knee: 0.8, thigh: 0.37 });
            fwd.push(sample(d));
            backLegs(d, phi);
            back.push(sample(d));
        }
        clips = {
            glide: clipFrom('glide', one(() => skatingLegs(d, 0, { knee: 0.8, thigh: 0.37 })), 1),
            fwd: clipFrom('fwd', fwd, 1),
            back: clipFrom('back', back, 1),
            stop: clipFrom('stop', one(() => skatingLegs(d, 0, { knee: 1.22, thigh: 0.51, brake: 1 })), 1)
        };
        return clips;
    }

    function attach(s) {
        if (s.skateMixer || s.isGoalie || s.isRef) return s.skateMixer || null;
        const c = buildClips();
        if (!c) return null;
        NODES.forEach(([k, node]) => { if (s[k]) s[k].name = node; });
        if (!s.leftSkate || !s.rightSkate) return null;
        const mixer = new THREE.AnimationMixer(s.mesh);
        const actions = {};
        Object.keys(c).forEach(k => {
            const a = mixer.clipAction(c[k]);
            a.setEffectiveWeight(k === 'glide' ? 1 : 0);
            a.play();
            actions[k] = a;
        });
        s.skateMixer = mixer;
        s.skateActions = actions;
        s.skateW = { glide: 1, fwd: 0, back: 0, stop: 0 };
        return mixer;
    }

    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // Aggiorna i pesi e il mixer. info: { speed, accSm, brake }. Restituisce il "passo" per le braccia
    // (stesso ritmo delle gambe): sin(fase della pattinata) per l'ampiezza della spinta.
    function update(s, dt, info) {
        if (!s.skateMixer && !attach(s)) return null;
        const A = s.skateActions, W = s.skateW;
        const v = s.velocity, speed = info.speed;
        // avanti / indietro / di traverso: prodotto scalare fra lo sguardo e la velocità
        const fx = -Math.sin(s.rotationY), fz = -Math.cos(s.rotationY);
        const fwdDot = speed > 0.25 ? (fx * v.x + fz * v.z) / speed : 1;
        const moving = smooth(0.35, 1.6, speed);
        const push = Math.max(0, Math.min(1, 0.45 + (info.accSm || 0) / 10));        // spinta (accelera) o scivolata
        const sideways = speed > 3 ? smooth(0.45, 0.05, Math.abs(fwdDot)) : 0;           // velocità di traverso: frenata
        const stopT = Math.max(info.brake || 0, s.skateMode === 'stop' ? 0.9 : 0, sideways);
        const backT = moving * smooth(-0.15, -0.55, fwdDot) * (1 - stopT);
        const fwdT = moving * (1 - backT) * (1 - stopT) * (0.35 + 0.65 * push);
        const glideT = Math.max(0, 1 - stopT - backT - fwdT);
        const k = Math.min(1, dt * 9);
        W.glide += (glideT - W.glide) * k; W.fwd += (fwdT - W.fwd) * k; W.back += (backT - W.back) * k; W.stop += (stopT - W.stop) * Math.min(1, dt * 14);
        const sum = W.glide + W.fwd + W.back + W.stop || 1;
        Object.keys(A).forEach(n => A[n].setEffectiveWeight(W[n] / sum));
        // ritmo del ciclo proporzionale alla velocità (come prima: 4,2 + 0,72 v rad/s), più lento scivolando
        A.fwd.timeScale = (4.2 + speed * 0.72) * (0.72 + 0.28 * push) / (Math.PI * 2);
        A.back.timeScale = (2.6 + speed * 0.9) / (Math.PI * 2);
        s.skateMixer.update(dt);
        const ph = (A.fwd.time / A.fwd.getClip().duration) * Math.PI * 2;
        return Math.sin(ph) * Math.min(0.65, speed * 0.055) * (0.5 + 0.5 * push) * (W.fwd / sum);
    }

    window.HIL_SKATE_ANIM = { attach, update };
})();
