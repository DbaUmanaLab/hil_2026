// --- src/game/SkateAnimator.js ---
// Gambe dei giocatori di movimento in pattinata con THREE.AnimationMixer: quattro clip generate dalle pose
// procedurali di index.html (skatingLegs) e fuse con pesi dinamici (setEffectiveWeight):
//   glide  pattini paralleli, ginocchia piegate (da fermi e in scivolata senza spinta)
//   fwd    pattinata in avanti (ciclo di spinte alternate), velocità del ciclo proporzionale alla corsa: ricavata da un
//          video vero (src/game/SkateMotion.js); senza quei dati, la vecchia posa procedurale
//   back   pattinata all'indietro a "C" (gambe che si aprono e rientrano, busto più dritto)
//   stop   hockey stop (pattini di traverso, ginocchia molto piegate)
// I pesi vengono dal prodotto scalare fra la direzione in cui guarda il giocatore e la sua velocità
// (avanti / indietro / di traverso), dall'accelerazione lungo il moto (spinta o scivolata) e dalla frenata.
// Il mixer muove solo bacino, gambe e pattini: braccia, bastone, busto e il gesto del tiro restano lo strato
// sopra (setSkaterHockeyReadyPose in index.html), come un livello superiore dell'animazione.
// Con i dati del video anche busto, testa, braccia e stecca seguono la falcata (upper, head, stickDir), con peso s.moUp:
// zero nel tiro, in frenata, all'indietro e da fermi. La stecca si tiene a due mani o a una (s.skateStyle, scelta del
// giocatore nell'editor); chi la porta a una mano ci rimette la seconda col disco, nel tiro e da lento.
// Sopra questa base si fondono cinque andature prese dalle partite vere (src/game/MatchMovesData.js, tools/generate_match_moves.py):
//   scatto      busto basso e spinta lunga, accelerando o lanciati      incrocio  passo incrociato in curva (specchiato a destra): parte
//               appena si gira, va col suo ritmo e finisce sempre il passo; la gamba esterna scavalca bene l'altra (stepOver)
//   planata     piedi sfalsati quando ci si lascia andare                largo     difensore senza disco: basso, stecca avanti a una mano
//   attesaalta  fermi e lontani dal disco: dritti, stecca appoggiata
// Quelle che spingono seguono la fase della falcata, così passando dall'una all'altra le gambe non si incrociano.
// Le clip sono condivise (tracce per nome dei nodi: hilHip, hilLegL, ...), un mixer per giocatore.
(function () {
    if (typeof THREE === 'undefined') return;
    const NODES = [['hipGroup', 'hilHip'], ['leftLegPivot', 'hilLegL'], ['leftKneePivot', 'hilKneeL'], ['rightLegPivot', 'hilLegR'],
        ['rightKneePivot', 'hilKneeR'], ['leftSkate', 'hilSkateL'], ['rightSkate', 'hilSkateR']];
    const POS_NODES = ['hipGroup', 'leftLegPivot', 'rightLegPivot'];
    const M = window.HIL_SKATE_MOTION || null;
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
    // ---------- pattinata dal video: fotogrammi del ciclo e parte alta del corpo
    const LOWER = { hipGroup: 'hip', leftLegPivot: 'legL', leftKneePivot: 'kneeL', leftSkate: 'skateL', rightLegPivot: 'legR', rightKneePivot: 'kneeR', rightSkate: 'skateR' };
    const ARMS = { leftArmPivot: 'armL', leftElbowPivot: 'elbowL', rightArmPivot: 'armR', rightElbowPivot: 'elbowR' };
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    const qa = Q(), qb = Q(), qc = Q(), qd = Q(), va = V(), vb = V(), vc = V(), vd = V(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), E = new THREE.Euler();
    function motionFrame(i) {
        const out = {};
        for (const k in LOWER) { const T = M.tracks[LOWER[k]]; out[k] = { q: Q().fromArray(T.q[i]).normalize(), p: T.p ? V().fromArray(T.p[i]) : V() }; }
        return out;
    }
    // valore di una traccia alla fase f (0..1); cyc < 1: si smorza verso la posa media del ciclo (in scivolata)
    const means = new Map();
    function mean(track) {
        let m = means.get(track);
        if (!m) {
            m = track[0].map(() => 0);
            track.forEach(v => { const sg = v.length === 4 && v.reduce((a, x, i) => a + x * track[0][i], 0) < 0 ? -1 : 1; v.forEach((x, i) => { m[i] += sg * x / track.length; }); });
            means.set(track, m);
        }
        return m;
    }
    function quatAt(out, track, f, cyc) {
        const x = f * M.n, i = Math.floor(x) % M.n;
        out.fromArray(track[i]).slerp(qd.fromArray(track[(i + 1) % M.n]), x - Math.floor(x));
        return (cyc < 1 ? out.slerp(qd.fromArray(mean(track)), 1 - cyc) : out).normalize();
    }
    function vecAt(out, track, f, cyc) {
        const x = f * M.n, i = Math.floor(x) % M.n;
        out.fromArray(track[i]).lerp(vd.fromArray(track[(i + 1) % M.n]), x - Math.floor(x));
        return cyc < 1 ? out.lerp(vd.fromArray(mean(track)), 1 - cyc) : out;
    }
    // ---------- andature dalle partite vere, fuse sopra la falcata
    // both: quante mani sulla stecca. Nei video dove la stecca sta nella destra il gesto è specchiato: qui la mano alta è la sinistra
    const GAITS = [['planata', 2, 0.45], ['scatto', 2, 0], ['incrocio', 2, 0], ['largo', 1, 0], ['attesaalta', 1, 1]];
    const LEGS = ['legL', 'kneeL', 'legR', 'kneeR'], AHEAD = new THREE.Vector3();
    let gaits = null;
    function frameOf(c, f) { return ((f % 1) + 1) % 1 * (c.n - 1); }
    function clipQuat(out, a, x) { const i = Math.min(a.length - 2, Math.floor(x)); return out.fromArray(a[i]).slerp(qd.fromArray(a[i + 1]), x - i).normalize(); }
    function clipVec(out, a, x) { const i = Math.min(a.length - 2, Math.floor(x)); return out.fromArray(a[i]).lerp(vd.fromArray(a[i + 1]), x - i); }
    // di quanto spostare la clip perché le sue gambe siano al punto della falcata in cui sono quelle di base
    function phaseShift(c) {
        let best = 0, low = Infinity;
        for (let d = 0; d < 32; d++) {
            let e = 0;
            for (let i = 0; i < 16; i++) for (const k of LEGS) e += quatAt(qa, M.tracks[k].q, i / 16, 1).angleTo(clipQuat(qb, c.tracks[k].q, frameOf(c, i / 16 + d / 32))) ** 2;
            if (e < low) { low = e; best = d / 32; }
        }
        return best;
    }
    // punto del ciclo in cui i piedi sono più incrociati
    function crossPhase(c) {
        const T = c.tracks, x = (S, f) => { clipVec(va, T['leg' + S].p, f); clipQuat(qa, T['leg' + S].q, f); vb.set(0, -THIGH, 0).applyQuaternion(qa).add(va); return vb.add(vc.set(0, -SHIN, 0).applyQuaternion(qa.multiply(clipQuat(qb, T['knee' + S].q, f)))).x; };
        let best = 0, top = -Infinity;
        for (let i = 0; i < 48; i++) { const f = frameOf(c, i / 48), d = x('L', f) - x('R', f); if (d > top) { top = d; best = i / 48; } }
        return best;
    }
    // ---------- passo incrociato: decide quando parte e a che punto è
    const STEP_RATE = 1.75, LEAD = 0.3, AFTER = 0.3;                // passi al secondo; quanto ciclo prima e dopo l'incrocio
    function crossStep(s, o, dt, able, v, g) {
        const quick = s.moFast, slow = s.moTurn, side = Math.abs(quick) > Math.abs(slow) ? quick : slow, right = side < 0;
        const turning = Math.abs(quick) > 1.5 || Math.abs(slow) > 0.95;
        if (!o.run && turning && able > 0.5 && v > 3.5 && o.w < 0.12) { o.run = true; o.right = right; o.ph = -LEAD; }
        if (o.run) {
            o.ph += dt * STEP_RATE * (0.85 + 0.15 * smooth(5, 12, v));
            const opposite = o.right !== right && Math.abs(quick) > 1.2, on = turning && !opposite;
            if (opposite || able < 0.3 || v < 2.5) o.run = false;       // gira dall'altra parte, frena, tira
            else if (o.ph >= AFTER) { if (on) { if (o.ph >= 1 - LEAD) o.ph -= 1; } else o.run = false; }     // passo finito
        } else o.ph += dt * STEP_RATE;
        o.w += ((o.run ? able : 0) - o.w) * Math.min(1, dt * (o.run ? 15 : 9)); if (!o.run && o.w < 0.01) o.w = 0;
        return o.ph + (o.right && g.twin ? g.twinPeak : g.peak);
    }
    // la gamba esterna passa davanti e atterra oltre l'altra, quella interna spinge sotto il corpo verso l'esterno
    const OVER = new THREE.Euler();
    function stepOver(s, o, w) {
        const d = ((o.ph % 1) + 1.5) % 1 - 0.5, e = Math.cos(Math.PI * Math.min(1, Math.abs(d) / 0.34) / 2) ** 2 * w, open = Math.max(0, -Math.cos(2 * Math.PI * d)) * w, m = o.right ? -1 : 1;
        const put = ([l, k, f], x, z) => {
            const L = s[l].quaternion, K = s[k].quaternion, F = s[f].quaternion;
            qc.copy(L).multiply(K).multiply(F);                         // verso del pattino: resta piatto, inclinato solo sul filo
            L.premultiply(qa.setFromEuler(OVER.set(x, 0, z)));
            F.copy(qa.copy(L).multiply(K).invert().multiply(qb.setFromEuler(OVER.set(0, 0, z * 0.5))).multiply(qc));
        };
        const [inner, outer] = o.right ? [SIDES[1], SIDES[0]] : SIDES;    // curva a sinistra: interna la sinistra
        put(outer, 0.34 * e, m * (-0.44 * e + 0.22 * open));
        put(inner, -0.34 * e, m * (0.3 * e - 0.12 * open));
    }
    // le gambe del passo incrociato sotto un'altra mossa (conduzione, protezione del disco)
    function under(s) {
        const o = s.moGait && s.moGait.incrocio;
        if (!o || !(o.w > 0.01) || !s.body3D) return false;
        for (const k in LOWER) if (k !== 'hipGroup') s[k].quaternion.slerp(clipQuat(qa, o.c.tracks[LOWER[k]].q, o.x), o.w);
        stepOver(s, o, o.w); ground(s); return true;
    }
    function loadGaits() {
        const D = window.HIL_MATCH_MOVES, C = window.HIL_CLIPS;
        if (gaits || !M || !D || !C) return gaits;
        gaits = {};
        for (const [id, hands, own] of GAITS) {
            if (!D[id]) continue;
            const c = D[id].hand === 'R' ? C.mirror(D[id]) : D[id], twin = id === 'incrocio' ? C.mirror(D[id]) : null;
            gaits[id] = { id, c, twin, one: hands === 1, own, len: (c.n - 1) / c.fps, shift: own ? 0 : phaseShift(c), peak: twin ? crossPhase(c) : 0, twinPeak: twin ? crossPhase(twin) : 0 };
        }
        return gaits;
    }
    // quanto pesa ogni andatura adesso; info come in update
    function chooseGaits(s, dt, info, ph) {
        const G = s.body3D ? loadGaits() : null, L = s.moGait || (s.moGait = {});
        if (!G) return;
        const yaw = s.rotationY, d = s.moYaw == null ? 0 : Math.atan2(Math.sin(yaw - s.moYaw), Math.cos(yaw - s.moYaw)); s.moYaw = yaw;
        s.moTurn = (s.moTurn || 0) + (Math.max(-6, Math.min(6, d / Math.max(dt, 1e-3))) - (s.moTurn || 0)) * Math.min(1, dt * 6);
        s.moFast = (s.moFast || 0) + (Math.max(-8, Math.min(8, d / Math.max(dt, 1e-3))) - (s.moFast || 0)) * Math.min(1, dt * 16);
        const W = s.skateW, sum = W.glide + W.fwd + W.back + W.stop || 1, v = info.speed, acc = info.accSm || 0, fwd = W.fwd / sum, go = (W.fwd + W.glide) / sum;
        const free = info.busy ? 0 : 1, live = api.gaits ? free : 0;
        const able = live * smooth(0.2, 0.6, go) * smooth(2.5, 4.5, v), cross = L.incrocio ? L.incrocio.w : 0, guard = (1 - cross) * live * (info.guard ? 1 : 0) * smooth(0.3, 1.2, v) * smooth(9, 6.5, v) * (1 - W.stop / sum);
        const want = {
            scatto: (1 - guard) * live * fwd * Math.max(smooth(3, 9, acc), smooth(8, 11.5, v) * smooth(-3, 0, acc)) * (info.puck ? 0.55 : 1),
            planata: live * W.glide / sum * smooth(2, 4, v),
            largo: guard,
            attesaalta: live * (info.away ? 1 : 0) * smooth(0.7, 0.25, v)
        };
        for (const id in G) {
            const g = G[id], o = L[id] || (L[id] = { w: 0, t: Math.random() * g.len, ph: 0 }), w = want[id] || 0;
            o.g = g;
            if (id === 'incrocio') { const f = crossStep(s, o, dt, able, v, g); o.c = o.right && g.twin ? g.twin : g.c; o.x = frameOf(o.c, f); }
            else {
                o.w += (w - o.w) * Math.min(1, dt * (info.busy ? 18 : id === 'attesaalta' ? (w > o.w ? 2.2 : 6) : 5));
                if (o.w < 0.003 && !w) o.w = 0;
                o.c = g.c; o.t += dt * (g.own || 1);
                o.x = frameOf(o.c, g.own ? o.t / g.len : ph / (Math.PI * 2) + g.shift);
            }
            // all'indietro le gambe restano quelle della "C": del difensore si prendono busto, braccia e stecca
            o.legs = o.w * (id === 'largo' ? go : 1);
            o.arms = o.right ? 0 : o.w;
        }
    }
    const eachGait = (s, k, fn) => { const L = s.moGait; if (L) for (const [id] of GAITS) { const o = L[id]; if (o && o[k] > 0.002) fn(o, o[k]); } };
    function lowerGaits(s) {
        eachGait(s, 'legs', (o, w) => {
            for (const k in LOWER) { const T = o.c.tracks[LOWER[k]]; s[k].quaternion.slerp(clipQuat(qa, T.q, o.x), w); if (T.p) s[k].position.lerp(clipVec(va, T.p, o.x), w); }
            if (o.g.id === 'incrocio') stepOver(s, o, w);
        });
    }
    // busto e braccia: dalla posa già scritta verso quella del video, con peso s.moUp (busto) e s.moArm (braccia e stecca:
    // lo stesso, o sempre pieno con lowStick, che tiene la pala a terra anche da fermi, in frenata e all'indietro)
    function upper(s) {
        const w = s.moUp || 0, wa = s.moArm == null ? w : s.moArm;
        if (!M || Math.max(w, wa) < 0.001) return;
        const f = s.moPhase, c = s.moCyc, one = s.moOne || 0;
        quatAt(qa, M.tracks.body.q, f, c);
        eachGait(s, 'w', (o, k) => qa.slerp(clipQuat(qb, o.c.tracks.body.q, o.x), k));
        s.bodyPivot.quaternion.slerp(qa, w);
        for (const k in ARMS) {
            quatAt(qa, M.arms.two[ARMS[k]], f, c);
            if (one > 0) qa.slerp(quatAt(qb, M.arms.one[ARMS[k]], f, c), one);
            eachGait(s, 'arms', (o, g) => qa.slerp(clipQuat(qb, o.c.arms[ARMS[k]], o.x), o.g.one ? g : g * (1 - one)));
            s[k].quaternion.slerp(qa, wa);
        }
    }
    // fermi fuori dall'azione (ingaggio, gioco interrotto): braccia e stecca della pattinata, in posa media, pala a terra
    function rest(s) {
        if (!M || !api.lowStick || !window.HIL_POSE) return;
        s.moGait = null; s.moUp = 0; s.moArm = 1; s.moOne = 0; s.moCyc = 0; s.moPhase = 0; s.moRest = window.HIL_POSE.frame;
        upper(s);
    }
    // testa: dritta sul busto piegato, girata di yaw verso il disco
    function head(s, yaw) {
        if (!s.headGroup) return;
        const w = M ? s.moUp || 0 : 0;
        qb.setFromEuler(E.set(0, yaw, 0, 'YXZ'));
        if (w > 0.001) {
            qa.copy(s.hipGroup.quaternion).multiply(s.bodyPivot.quaternion).invert().multiply(qc.setFromEuler(E.set(-0.17, yaw, 0, 'YXZ')));
            qb.slerp(qa, w);
        }
        s.headGroup.quaternion.copy(qb);
    }
    // direzione della stecca dalla mano alta (top, nel sistema del giocatore): la pala tocca terra anche in curva, dove
    // il giocatore è inclinato. dir arriva con la direzione fra le due mani ed esce fusa con quella del video
    const REACH = 1.142;
    function stickDir(s, top, dir) {
        const w = s.moArm == null ? s.moUp || 0 : s.moArm;
        // quanto lontano dall'asta la mano bassa la afferra ancora (src/game/Bodies3D.js): a una mano resta libera
        s.stickGroup.userData.hold = !M || w < 0.001 ? undefined : Math.max(s.moOne, s.moFree || 0) > 0.5 ? 0.06 * (1 - w) : 0.06 + 0.1 * w;
        if (!M || w < 0.001) return dir;
        vecAt(va, M.arms.two.dir, s.moPhase, s.moCyc);
        if (s.moOne > 0) va.lerp(vecAt(vb, M.arms.one.dir, s.moPhase, s.moCyc), s.moOne);
        eachGait(s, 'arms', (o, g) => va.lerp(AHEAD.copy(DOWN).applyQuaternion(clipQuat(qa, o.c.stick.q, o.x)), o.g.one ? g : g * (1 - s.moOne)));
        vb.copy(UP).applyQuaternion(qa.copy(s.mesh.quaternion).invert());                    // verticale vera
        const h = Math.max(0.05, Math.min(1.1, top.dot(vb) + (s.contactLift || 0) - 0.03));
        va.addScaledVector(vb, -va.dot(vb)).normalize().multiplyScalar(Math.sqrt(REACH * REACH - h * h) / REACH).addScaledVector(vb, -h / REACH);
        return dir.lerp(va, w).normalize();
    }
    // Pattini a terra. In curva (o frenando) il giocatore è inclinato attorno al centro: il pattino che affonderebbe si
    // rialza piegando di più quel ginocchio, come fa davvero la gamba interna; poi il corpo scende finché il più basso
    // tocca. Serve anche fondendo pose diverse, che lascerebbero le ruote alzate di qualche centimetro.
    const THIGH = 0.35, SHIN = 0.2825, up3 = V(), hipToAnkle = V(), want = V();
    const SIDES = [['leftLegPivot', 'leftKneePivot', 'leftSkate'], ['rightLegPivot', 'rightKneePivot', 'rightSkate']];
    // altezza vera del punto più basso delle ruote; lascia hipToAnkle e qc = rotazione del pattino
    function wheels(leg, knee, skate) {
        qa.copy(leg.quaternion); hipToAnkle.set(0, -THIGH, 0).applyQuaternion(qa);
        qa.multiply(knee.quaternion); hipToAnkle.add(va.set(0, -SHIN, 0).applyQuaternion(qa));
        qc.copy(qa.multiply(skate.quaternion));
        return up3.dot(hipToAnkle) + up3.dot(leg.position) + Math.min(up3.dot(va.set(0, -0.2135, -0.1).applyQuaternion(qc)), up3.dot(va.set(0, -0.2135, 0.1).applyQuaternion(qc)));
    }
    function ground(s) {
        const r = s.mesh.rotation.z;
        up3.set(Math.sin(r), Math.cos(r), 0);
        let low = Infinity;
        for (const [l, k, f] of SIDES) {
            const leg = s[l], knee = s[k], skate = s[f];
            let y = wheels(leg, knee, skate);
            if (y < -0.002 && Math.abs(r) > 0.01) {
                want.copy(hipToAnkle).addScaledVector(up3, -y);
                const flex = d => Math.acos(Math.max(-1, Math.min(1, (d * d - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN))));
                knee.quaternion.multiply(qb.setFromAxisAngle(va.set(1, 0, 0), flex(hipToAnkle.length()) - flex(want.length())));
                hipToAnkle.set(0, -SHIN, 0).applyQuaternion(knee.quaternion); hipToAnkle.y -= THIGH;
                hipToAnkle.applyQuaternion(leg.quaternion).normalize();
                leg.quaternion.premultiply(qb.setFromUnitVectors(hipToAnkle, want.normalize()));
                skate.quaternion.copy(qb.copy(leg.quaternion).multiply(knee.quaternion).invert().multiply(qc));
                y = wheels(leg, knee, skate);
            }
            low = Math.min(low, y);
        }
        low /= up3.y;
        s.leftLegPivot.position.y -= low; s.rightLegPivot.position.y -= low; s.hipGroup.position.y -= low;
    }
    // posa intera a una fase del ciclo (anteprima dell'editor)
    function pose(s, phase, one) {
        if (!M) return;
        s.moGait = null; s.moPhase = ((phase % 1) + 1) % 1; s.moCyc = 1; s.moUp = s.moArm = 1; s.moOne = one ? 1 : 0;
        for (const k in LOWER) { const T = M.tracks[LOWER[k]]; quatAt(s[k].quaternion, T.q, s.moPhase, 1); if (T.p) vecAt(s[k].position, T.p, s.moPhase, 1); }
        ground(s); upper(s); head(s, 0);
        if (!s.stickGroup) return;
        s.mesh.updateMatrixWorld(true);
        const top = s.mesh.worldToLocal(s.leftHandAnchor.getWorldPosition(V())), d = stickDir(s, top, V().set(0, -1, 0));
        s.stickGroup.quaternion.setFromUnitVectors(DOWN, d);
        s.stickGroup.position.copy(top).addScaledVector(d, -0.12);
    }

    function buildClips() {
        if (clips) return clips;
        if (typeof skatingLegs !== 'function') return null;
        const d = dummy();
        const one = (fn) => { fn(); const f = sample(d); return [f, f]; };
        const N = M ? M.n : 24;
        const fwd = [], back = [];
        for (let i = 0; i <= N; i++) {
            const phi = (i / N) * Math.PI * 2;
            if (M) fwd.push(motionFrame(i % M.n));
            else { skatingLegs(d, 0.62 * Math.sin(phi), { knee: 0.8, thigh: 0.37 }); fwd.push(sample(d)); }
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
    // il mixer riscrive un nodo solo se il suo valore cambia, ma fra un frame e l'altro lo ritoccano anche i raccordi e le
    // altre pose: prima di ogni passo si rimettono i valori lasciati dal mixer
    function raw(s, save) {
        const R = s.moRaw || (s.moRaw = NODES.map(() => ({ q: Q(), p: V(), ok: false })));
        NODES.forEach(([k], i) => {
            const o = s[k], r = R[i], pos = POS_NODES.includes(k);
            if (save) { r.q.copy(o.quaternion); if (pos) r.p.copy(o.position); r.ok = true; } else if (r.ok) { o.quaternion.copy(r.q); if (pos) o.position.copy(r.p); }
        });
    }
    // Aggiorna i pesi e il mixer. info: { speed, accSm, brake, ahead: si muove dove guarda, puck: ha il disco, busy: tiro
    // o altro gesto delle braccia, guard: difensore senza disco, away: fermo e lontano dall'azione }. Restituisce il "passo" per le braccia
    // (stesso ritmo delle gambe): sin(fase della pattinata) per l'ampiezza della spinta.
    function update(s, dt, info) {
        if (!s.skateMixer && !attach(s)) return null;
        const A = s.skateActions, W = s.skateW;
        const v = s.velocity, speed = info.speed;
        // avanti / indietro / di traverso: prodotto scalare fra lo sguardo e la velocità
        const fx = -Math.sin(s.rotationY), fz = -Math.cos(s.rotationY);
        const fwdDot = speed > 0.25 && !info.ahead ? (fx * v.x + fz * v.z) / Math.max(1e-3, Math.hypot(v.x, v.z)) : 1;
        const moving = smooth(0.35, 1.6, speed);
        const push = Math.max(0, Math.min(1, 0.45 + (info.accSm || 0) / 10));        // spinta (accelera) o scivolata
        const sideways = speed > 3 ? smooth(0.45, 0.05, Math.abs(fwdDot)) : 0;           // velocità di traverso: frenata
        const stopT = Math.max(info.brake || 0, s.skateMode === 'stop' ? 0.9 : 0, sideways);
        const backT = moving * smooth(-0.15, -0.55, fwdDot) * (1 - stopT);
        // dal video: a velocità costante si spinge già con la falcata piena, rallentando si scivola; da lenti passi più corti
        const ample = M ? smooth(0, 0.42, push) * (0.45 + 0.55 * smooth(1.2, 4.5, speed)) : 0.35 + 0.65 * push;
        const fwdT = moving * (1 - backT) * (1 - stopT) * ample;
        const glideT = Math.max(0, 1 - stopT - backT - fwdT);
        const k = Math.min(1, dt * 9);
        W.glide += (glideT - W.glide) * k; W.fwd += (fwdT - W.fwd) * k; W.back += (backT - W.back) * k; W.stop += (stopT - W.stop) * Math.min(1, dt * 14);
        const sum = W.glide + W.fwd + W.back + W.stop || 1;
        Object.keys(A).forEach(n => A[n].setEffectiveWeight(W[n] / sum));
        // ritmo del ciclo proporzionale alla velocità (come prima: 4,2 + 0,72 v rad/s), più lento scivolando
        A.fwd.timeScale = (4.2 + speed * 0.72) * (0.72 + 0.28 * push) / (Math.PI * 2);
        A.back.timeScale = (2.6 + speed * 0.9) / (Math.PI * 2);
        if (M) A.fwd.timeScale = Math.min(2, A.fwd.timeScale);                       // non più di due falcate complete al secondo
        const run = s.moGait && s.moGait.scatto ? s.moGait.scatto.w : 0;
        A.fwd.timeScale *= 1 - 0.25 * run;                                           // nello scatto la spinta è più lunga e la falcata più lenta
        raw(s, false);
        s.skateMixer.update(dt);
        raw(s, true);
        const ph = (A.fwd.time / A.fwd.getClip().duration) * Math.PI * 2;
        if (M) {
            const skating = (W.fwd + W.glide) / sum, frame = window.HIL_POSE ? window.HIL_POSE.frame : 0;
            if (s.moFrame == null || frame - s.moFrame > 2) { s.moGait = null; s.moYaw = null; s.moTurn = s.moFast = 0; }
            chooseGaits(s, dt, info, ph);
            const L = s.moGait || {}, own = Math.max(L.largo ? L.largo.w : 0, L.attesaalta ? L.attesaalta.w : 0);
            s.moFree = own;                                                          // la mano bassa lascia la stecca
            const up = info.busy ? 0 : Math.max(own, skating * smooth(1.2, 3.2, speed));
            const one = s.skateStyle === 'one' && !info.puck && !info.busy && speed > 3.2 ? 1 : 0;
            const fresh = s.moFrame == null || frame - s.moFrame > 2;
            if (fresh) { s.moUp = 0; s.moArm = s.moRest != null && frame - s.moRest <= 2 ? 1 : 0; s.moOne = 0; s.moT = 0; }
            s.moUp += (up - s.moUp) * Math.min(1, dt * (info.busy ? 24 : 7));
            s.moArm += ((info.busy ? 0 : api.lowStick ? 1 : up) - s.moArm) * Math.min(1, dt * (info.busy ? 24 : 7));
            s.moOne += (one - s.moOne) * Math.min(1, dt * (one ? 5 : 11));
            s.moT += dt; s.moFrame = frame; s.moLeg = W.fwd / sum;
            s.moPhase = ph / (Math.PI * 2) % 1; s.moCyc = W.fwd / Math.max(1e-4, W.fwd + W.glide);
            if (s.body3D) { lowerGaits(s); ground(s); }
        }
        return Math.sin(ph) * Math.min(0.65, speed * 0.055) * (0.5 + 0.5 * push) * (W.fwd / sum);
    }

    const api = window.HIL_SKATE_ANIM = { attach, update, pose, upper, head, rest, stickDir, ground, under, motion: M, lowStick: true, gaits: true };
})();
