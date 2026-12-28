// --- src/game/FanMeet.js ---
// Il marcatore e un piccolo tifoso al vetro, dal video (src/game/FanMovesData.js, generato da tools/generate_fan_moves.py).
// Il bimbo e chi lo accompagna sono le persone modellate (src/game/People3D.js); il giocatore usa i gesti del video. Solo aspetto.
//   const g = HIL_FANMEET.create({ child: { colors, crest }, adult: { model, colors }, lod, floor })   gruppo da mettere in scena:
//             origine a terra sotto il vetro, +z verso la pista, -z verso gli spalti
//   g.start(id, s)      comincia la scena id (SCENES) con il giocatore s; SCENES[id].at = [x, z, giro] del giocatore nel gruppo
//   g.pose(t)           bimbo e adulto al secondo t
//   g.stick(t)          dopo i raccordi delle pose: la stecca regalata passa sopra il vetro e resta al bimbo
//   g.end()             il giocatore riprende la sua stecca
(function () {
    const M = window.HIL_FAN_MOVES, P3 = window.HIL_PEOPLE3D, C3 = window.HIL_CROWD3D;
    if (!M || !P3 || !C3 || !P3.data('bimbo_1') || typeof THREE === 'undefined') return;
    const STEP = 0.35, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    // chiavi: [secondo, { L, R: mano rispetto alle spalle, in lunghezze del braccio; WL, WR: mano in un punto del gruppo (il vetro);
    //          head [giro, su], lean, hop: saltelli, flat: palmo aperto in avanti }]
    const REST = { L: [-.45, -.75, -.25], R: [.45, -.75, -.25], head: [0, 0], lean: 0, hop: 0, flat: 0, roll: 0 };
    const CLAP = [.10, -.28, -.62], UP = [.42, .82, -.15], MOUTH = [.10, .13, -.40];
    const m = a => [-a[0], a[1], a[2]];
    const SCENES = {
        // t dei tocchi: fotogrammi 1071 e 1083 del video
        pugno: { move: 'pugno', cam: [1.75, .10, 3.3, -.22, 1.35, -.35], glass: 0, at: [0, .80, 0], child: [-.46, -.38], adult: [-1.12, -.62], keys: [
            [0, { R: [.40, .40, -.40], L: m([.35, -.45, -.45]), hop: .5, flat: 1, head: [-.35, .15] }], [.45, { R: [.62, .42, -.35] }], [.8, { R: [.38, .42, -.42] }], [1.2, { R: [.5, .05, -.5], hop: 0, flat: 0 }],
            [2.1, { WR: [-.40, 1.38, -.06], head: [-.30, .1] }], [2.3, { WR: [-.40, 1.36, -.20] }], [2.5, { WR: [-.40, 1.38, -.06] }], [2.9, { WR: [-.40, 1.38, -.14] }],
            [3.4, { R: UP, L: m(UP), hop: 1, head: [-.2, .25] }], [4.93, { hop: 1 }]] },
        chiacchiera: { move: 'chiacchiera', cam: [-.62, .08, 3.5, -.30, 1.35, -.15], glass: 0, at: [-.42, .60, -1.25], child: [.22, -.40], adult: [.86, -.62], keys: [
            [0, { WL: [.36, 1.22, -.08], R: MOUTH, head: [.55, .1], flat: .8 }], [1.0, { head: [.60, .15] }], [1.5, { L: m(MOUTH), R: MOUTH, lean: .12, flat: 0, head: [.45, -.05] }], [2.5, { lean: .05, head: [.60, .1] }],
            [3.0, { R: [.55, .42, -.35], L: m([.3, -.4, -.5]), lean: 0, flat: 1, head: [.55, .1] }], [3.3, { R: [.30, .46, -.42] }], [3.6, { R: [.60, .42, -.35], hop: .4 }], [3.9, { R: [.30, .46, -.42] }], [4.2, { R: [.60, .42, -.35] }], [4.5, { R: [.32, .46, -.42] }], [4.8, { R: [.5, .42, -.38] }]] },
        // bussate: fotogrammi 3802, 3812 e 3822
        scherza: { move: 'scherza', cam: [-.05, .08, 3.7, -.28, 1.35, .2], glass: 1, at: [0, .44, Math.PI], child: [.92, -.34], adult: [1.62, -.64], keys: [
            [0, { WL: [1.09, 1.30, -.06], WR: [.76, 1.30, -.06], flat: 1, head: [.35, .1], hop: .4 }], [.8, { hop: 1, head: [.45, .15] }], [1.7, { hop: 0, lean: .06 }], [2.8, { head: [.5, .12] }],
            [3.2, { WL: [1.09, 1.34, -.07], WR: [.70, 1.38, -.07], hop: 0, head: [.1, .05] }], [3.7, { hop: .8 }], [4.3, { WL: [1.09, 1.30, -.07], R: [.12, .20, -.90], flat: .2, hop: .3, head: [.4, .15] }], [5.63, { hop: .6 }]] },
        // la stecca passa di mano a mano: in aria da via per FLY secondi
        stecca: { move: 'stecca', cam: [2.15, .06, 5.4, -.1, 1.65, -.3], glass: 0, at: [0, .62, 0], child: [-.10, -.46], adult: [-.98, -.62], gift: 1, keys: [
            [0, { R: [.40, .35, -.45], L: m([.40, .35, -.45]), flat: 1, hop: .6, head: [0, .15] }], [1.2, { R: [.40, .60, -.40], L: m([.40, .60, -.40]), head: [0, .3] }], [2.6, { R: [.50, .84, -.22], L: m([.50, .84, -.22]), hop: 0, flat: .4, head: [0, .45] }],
            [3.35, { R: [.50, .82, -.20], L: m([.50, .82, -.20]), flat: 0 }], [3.6, { R: [.52, .74, -.24], L: m([.52, .74, -.24]) }], [4.3, { R: [.55, .86, -.18], L: m([.55, .86, -.18]), hop: 1, head: [0, .2] }], [5.4, { hop: 1 }]] }
    };
    // prima della partita: l'arbitro appoggiato alla balaustra e il bimbo che dorme in piedi contro la mamma
    SCENES.arbitro = { move: 'arbitro', cam: [.62, .05, 3.2, .52, 1.36, -.05], glass: 0, calm: 1, at: [0, .62, 1.9], child: [-.62, -.40], adult: [-.98, -.52], keys: [
        [0, { WL: [-.46, 1.17, -.16], WR: [-.78, 1.17, -.16], head: [.1, -.55], roll: .42, lean: .10 }], [2.0, { head: [.1, -.62], roll: .46, lean: .13 }], [4.0, { head: [.1, -.52], roll: .40, lean: .10 }], [6.1, { head: [.1, -.60], roll: .45, lean: .12 }]] };
    // telecamera di una scena: cam = giro attorno al giocatore (0: di fronte, positivo: alla sua sinistra), altezza, distanza, punto guardato
    // (nel sistema del giocatore, obiettivo di 30 gradi). Restituisce posizione e punto guardato nel gruppo; k 0..1: un lento avvicinamento
    function view(id, k, far) {
        const S = SCENES[id], [y0, pitch, d0, ...at] = S.cam, y = y0 + (k - .5) * .14, d = d0 * (far || 1) * (1.05 - .1 * k), c = Math.cos(pitch);
        const look = V(...at), pos = V(-Math.sin(y) * c, Math.sin(pitch), -Math.cos(y) * c).multiplyScalar(d).add(look);
        return [pos, look].map(p => p.applyAxisAngle(V(0, 1, 0), S.at[2]).add(V(S.at[0], 0, S.at[1])));
    }
    const FLY = 0.75, CROSS = 2.5;                               // la stecca passa sopra il vetro (alto 2,2 m)
    for (const k in SCENES) { SCENES[k].clip = M[SCENES[k].move]; SCENES[k].d = (SCENES[k].clip.n - 1) / SCENES[k].clip.fps; }

    // una chiave eredita dalla precedente; WL toglie L e viceversa
    function prepare(keys) {
        let c = Object.assign({}, REST); return keys.map(([t, o]) => {
            c = Object.assign({}, c, o); for (const s of 'LR') if (o['W' + s]) c[s] = null; else if (o[s]) c['W' + s] = null;
            return [t, c];
        });
    }
    for (const k in SCENES) SCENES[k].rows = prepare(SCENES[k].keys);

    function person(model, height, look, lod) {
        const p = P3.create(Object.assign({ model, lod: lod || 'hi' }, look)), g = new THREE.Group(), k = height / p.height, P = p.pivots;
        p.root.scale.setScalar(k); g.add(p.root); g.rotation.y = Math.PI;                    // guarda verso la pista
        const y = Object.keys(P).reduce((a, j) => Math.max(a, 0), 0) + 0, A = P.elbowL.position.length(), B = P.handL.position.length(), mid = P.armL.position.clone().add(P.armR.position).multiplyScalar(.5);
        return { p, g, P, A, B, mid, y, reachLen: A + B, hip: P.hip.position.clone() };
    }
    const tg = V(), tm = V(), pole = V(), inv = new THREE.Matrix4();
    function arms(q, k, group) {
        const P = q.P;
        for (const s of 'LR') {
            const W = k['W' + s], x = s === 'L' ? -1 : 1;
            if (W) { group.updateMatrixWorld(true); tg.fromArray(W).applyMatrix4(group.matrixWorld).applyMatrix4(inv.copy(P.body.matrixWorld).invert()); }
            else tg.fromArray(k[s]).multiplyScalar(q.reachLen).add(q.mid);
            C3.reach(P['arm' + s], P['elbow' + s], tg, pole.set(x * .8, -.7, .15), q.A, q.B);
            P['hand' + s].rotation.set(k.flat * 1.1, 0, 0);
        }
    }
    function mix(a, b, f) {
        const o = {}, L = (u, v) => u.map((x, i) => x + (v[i] - x) * f);
        for (const k of ['lean', 'hop', 'flat', 'roll']) o[k] = a[k] + (b[k] - a[k]) * f;
        o.head = L(a.head, b.head); return o;
    }

    function create(o) {
        o = o || {};
        const floor = o.floor == null ? .12 : o.floor, group = new THREE.Group(), kid = person('bimbo_1', 1.24, o.child, o.lod), big = person((o.adult && o.adult.model) || 'donna_1', (o.adult && o.adult.model) && !/donna/.test(o.adult.model) ? 1.75 : 1.64, o.adult, o.lod);
        group.add(kid.g, big.g);
        // il gradino su cui sale il bimbo, dietro la balaustra
        const step = new THREE.Mesh(new THREE.BoxGeometry(.7, STEP - floor, .42), new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: .8 })); step.position.y = floor + (STEP - floor) / 2; step.receiveShadow = step.castShadow = true; group.add(step);
        let S = SCENES.pugno, player = null, gift = null, from = null, seen = -1;
        const hand = [V(), V()], qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pa = V(), pb = V(), sc = V(), d = V(), e1 = V(), e2 = V(), e3 = V(), M4 = new THREE.Matrix4();
        const api = {
            group, kid, big, get scene() { return S; },
            start(id, s) {
                api.end(); S = SCENES[id]; player = s; from = null; seen = -1;
                kid.g.position.set(S.child[0], STEP, S.child[1]); big.g.position.set(S.adult[0], floor, S.adult[1]); step.position.x = S.child[0]; step.position.z = S.child[1] - .02;
                big.g.rotation.y = Math.PI + clamp((big.g.position.x - S.child[0]) * -.5, -.45, .45) * -1;
                api.pose(0);
            },
            pose(t) {
                const R = S.rows; let i = 0; while (i < R.length - 2 && t > R[i + 1][0]) i++;
                const [ta, a] = R[i], [tb, b] = R[i + 1], f = ss((t - ta) / (tb - ta)), k = mix(a, b, f), P = kid.P, beat = Math.abs(Math.sin(t * 8.5)), laugh = Math.sin(t * 17) * .012;
                kid.p.root.position.y = k.hop * beat * .09;
                P.hip.position.copy(kid.hip); P.body.rotation.set(-k.lean - laugh, 0, Math.sin(t * 2.1) * .03); P.head.rotation.set(k.head[1] * .8 + laugh * 2, k.head[0], k.roll + Math.sin(t * 1.7) * .05 * (S.calm ? .3 : 1));
                const bend = k.hop * (1 - beat) * .22; for (const s of 'LR') { P['leg' + s].rotation.x = bend; P['knee' + s].rotation.x = -bend * 1.9; }
                // le due mani: ogni chiave può essere sul vetro o rispetto al corpo, si fondono i punti nel gruppo
                kid.g.updateMatrixWorld(true); group.updateMatrixWorld(true);
                const G = inv.copy(group.matrixWorld).invert().multiply(P.body.matrixWorld).clone(), spot = (c, s) => c['W' + s] ? V(...c['W' + s]) : V(...c[s]).multiplyScalar(kid.reachLen).add(kid.mid).applyMatrix4(G);
                for (const s of 'LR') k['W' + s] = spot(a, s).lerp(spot(b, s), f).toArray();
                arms(kid, k, group);
                // chi lo accompagna applaude; quando arriva la stecca alza le braccia
                const c = Math.abs(Math.sin(t * 7.3)), u = S.gift ? ss((t - S.clip.via - FLY * .6) / .35) : 0, H = i => CLAP[i] + (UP[i] - CLAP[i]) * u, w = { L: [-(H(0) + c * .16 * (1 - u)), H(1), H(2)], R: [H(0) + c * .16 * (1 - u), H(1), H(2)], flat: .35 };
                big.P.body.rotation.set(-.05, 0, Math.sin(t * 1.9) * .03); big.P.head.rotation.set(.05, clamp((S.child[0] - S.adult[0]) * -.5, -.5, .5) * (1 - .5 * u), 0); big.p.root.position.y = u * c * .04;
                if (S.calm) { w.L = [-.62, -.30, -.52]; w.R = [.30, -.62, -.50 + Math.sin(t * 1.3) * .02]; big.P.head.rotation.set(-.12, -.35, .06); }      // lo tiene accanto a sé
                arms(big, w, group);
            },
            stick(t) {
                if (!S.gift || !player || !player.stickGroup) return;
                const sg = player.stickGroup;
                if (t < S.clip.via) { if (gift) gift.visible = false; sg.visible = true; from = null; return; }
                if (!from) {                                     // lasciata adesso: da qui è un oggetto della scena
                    player.mesh.updateMatrixWorld(true); group.updateMatrixWorld(true);
                    if (!gift || gift.userData.of !== sg) { if (gift) group.remove(gift); gift = sg.clone(true); gift.userData.of = sg; group.add(gift); }
                    M4.copy(group.matrixWorld).invert().multiply(sg.matrixWorld).decompose(pa, qa, sc); gift.scale.copy(sc); from = { p: pa.clone(), q: qa.clone() };
                }
                sg.visible = false; gift.visible = true;
                // dove la tiene il bimbo: distesa fra le due mani, la pala dalla parte della destra
                kid.g.updateMatrixWorld(true);
                ['L', 'R'].forEach((s, i) => { kid.P['hand' + s].getWorldPosition(hand[i]); group.worldToLocal(hand[i]); });
                d.subVectors(hand[1], hand[0]).normalize(); e2.copy(d).negate(); e3.set(0, .3, 1).addScaledVector(e2, -e2.dot(e3.set(0, .3, 1))).normalize(); e1.crossVectors(e2, e3);
                qb.setFromRotationMatrix(M4.makeBasis(e1, e2, e3)); pb.addVectors(hand[0], hand[1]).multiplyScalar(.5).addScaledVector(d, -.62 * sc.y); pb.y += .035;
                const k = clamp((t - S.clip.via) / FLY, 0, 1), over = Math.max(0, CROSS - Math.max(from.p.y, pb.y) + .15);
                gift.quaternion.copy(from.q).slerp(qb, ss(k * 1.15)); gift.position.copy(from.p).lerp(pb, k); gift.position.y += 4 * over * k * (1 - k);
            },
            end() { if (gift) gift.visible = false; if (player && player.stickGroup) player.stickGroup.visible = true; player = null; from = null; },
            dispose() { api.end(); group.removeFromParent(); kid.p.dispose(); big.p.dispose(); }
        };
        return api;
    }
    window.HIL_FANMEET = { SCENES, create, view };
})();
