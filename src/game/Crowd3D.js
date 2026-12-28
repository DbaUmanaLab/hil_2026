// =====================================================================
// PERSONE MODELLATE IN GIOCO: veste pubblico, cronometristi, staff e giocatori in riscaldamento con i corpi di
// People3D.js, mossi dai perni che le animazioni usano da sempre (busto, testa, braccia di un pezzo solo).
//
//   const b = HIL_CROWD3D.dress({ mesh, bodyPivot, headGroup, leftArmPivot, rightArmPivot },
//       { model: 'uomo_1', height: 1.74, front: '+x' | '-z', colors, crest, badge, child, type: [x, y, z] });
//   HIL_CROWD3D.warmup(...)                    // giocatore in riscaldamento, mani sulla stecca
//   HIL_CROWD3D.updateLod(liste, camera, near) // dettaglio secondo la distanza
//
// I perni vecchi restano come guida, senza mesh: a ogni disegno (skeleton.update, solo per chi è inquadrato) se ne
// ricava la posa vera, con gomiti e ginocchia. Le ossa stanno fuori dalla scena, nel sistema della persona
// (bindMode 'detached'): chi non si muove non costa niente. Gli oggetti aggiunti a un braccio guida seguono la mano;
// quelli con userData.worn (mano di gommapiuma, src/game/Gadgets3D.js) la infilano e ne prendono anche la direzione.
// =====================================================================
(function () {
    const API = window.HIL_PEOPLE3D;
    if (typeof THREE === 'undefined' || !API) return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), has = m => !!(API.data(m) && (m !== 'warmup' || window.HIL_PLAYER3D));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (v, a, b) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

    const t = V(), n = V(), u = V(), f = V(), x = V(), y = V(), z = V(), pole = V(), dir = V(), T = V(), W = V(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), q = new THREE.Quaternion();
    // braccio a due segmenti: polso in target (sistema del busto), gomito verso pl
    function reach(arm, elbow, target, pl, A, B) {
        t.subVectors(target, arm.position); const d = clamp(t.length(), Math.abs(A - B) + 0.01, (A + B) * 0.998);
        n.copy(t).normalize(); pole.copy(pl).addScaledVector(n, -pl.dot(n)).normalize();
        const ca = (A * A + d * d - B * B) / (2 * A * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        u.copy(n).multiplyScalar(ca).addScaledVector(pole, sa);
        f.copy(n).multiplyScalar(d).addScaledVector(u, -A);
        const e = Math.acos(clamp(f.dot(u) / f.length(), -1, 1));
        f.addScaledVector(u, -f.dot(u)).normalize();
        y.copy(u).negate(); z.copy(f).negate(); x.crossVectors(y, z);
        arm.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z)); elbow.rotation.set(e, 0, 0);
    }

    // corpo con le ossa fuori dalla scena, nel sistema della persona
    function build(o, front) {
        const p = API.create(o), rig = new THREE.Object3D(), D = p.data, rest = {};
        p.root.children.filter(c => !c.isMesh).forEach(c => rig.add(c));
        p.root.traverse(m => {
            if (!m.isMesh) return;
            m.bindMode = 'detached'; m.bindMatrixInverse.identity();
            m.boundingSphere = new THREE.Sphere(V(0, D.height * 0.5, -0.1), D.height * 0.72); m.frustumCulled = true;
            m.castShadow = !!o.shadow; m.receiveShadow = !!o.shadow;
        });
        D.joints.forEach((j, i) => { rest[j] = V(...D.rest[i]); });
        if (front === '+x') p.root.rotation.y = -Math.PI / 2;
        return { p, rig, rest, P: p.pivots, len: j => -rest[j].y };
    }
    // via le mesh di prima; quelle nella radice (gambe, utili a crowdSeatRig) si nascondono soltanto
    function strip(g) {
        g.mesh.children.forEach(c => { if (c.isMesh) c.visible = false; });
        g.bodyPivot.children.filter(c => c.isMesh).forEach(c => g.bodyPivot.remove(c));
        for (const h of [g.headGroup, g.leftArmPivot, g.rightArmPivot]) h.children.slice().forEach(c => h.remove(c));
    }

    function dress(g, o) {
        if (!has(o.model)) return null;
        const front = o.front || '+x', B = build(Object.assign({ lod: 'crowd' }, o), front), { p, rig, rest, P, len } = B, D = p.data, H1 = D.height / 1.8;
        strip(g); g.mesh.add(p.root);
        const conv = front === '+x' ? v => v.set(v.z, v.y, -v.x) : v => v, back = front === '+x' ? v => v.set(-v.z, v.y, v.x) : v => v;
        const turn = (from, to) => { front === '+x' ? to.set(from.z, from.y, -from.x, from.w) : to.copy(from); };
        const bp = g.bodyPivot, hg = g.headGroup, arms = { L: g.leftArmPivot, R: g.rightArmPivot }, grips = {}, worn = {};
        const y0 = bp.position.y, x0 = bp.position.x, seated = o.seated != null ? o.seated : y0 < 0.6;
        const legs0 = g.mesh.children.filter(c => c.isMesh && c !== p.root && Math.abs(c.rotation.z) < 0.3 && c.position.y < 0.6), footX = seated && legs0.length ? legs0[0].position.x : 0;
        const A = len('kneeL'), S = len('skateL'), ankle = rest.legL.y - A - S, UP = len('elbowL'), FO = len('handL'), side = { L: -1, R: 1 }, stance = Math.random() * 0.08 - 0.04;
        const at = V(), pl = V();

        function pose() {
            const k = o.height / D.height / (o.child ? g.mesh.scale.x : 1);
            p.root.scale.setScalar(k);
            // anche e gambe: seduto sul piano, in piedi, o a metà mentre si alza
            const stand = rest.legL.y * 0.994, rise = seated ? clamp((bp.position.y - y0) / Math.max(0.1, 0.82 - y0), 0, 1) : 1;
            const hipY = mix((y0 + 0.03) / k, stand, rise) + (seated ? 0 : (bp.position.y - y0) / k);
            at.set(bp.position.x - (seated ? 0 : x0), 0, seated ? 0 : bp.position.z); conv(at).divideScalar(k);
            P.hip.position.set(at.x, rest.hip.y + hipY - rest.legL.y, at.z);
            for (const s of 'LR') {
                const leg = P['leg' + s], r = rest['leg' + s], fwd = seated ? footX / k + at.z + (s === 'L' ? stance : -stance) * (1 - rise) : (s === 'L' ? stance : -stance), down = hipY - ankle;
                const d = clamp(Math.hypot(fwd, down), 0.1, (A + S) * 0.999), a = Math.atan2(fwd, down) + Math.acos(clamp((A * A + d * d - S * S) / (2 * A * d), -1, 1)), kn = Math.PI - Math.acos(clamp((A * A + S * S - d * d) / (2 * A * S), -1, 1));
                const out = side[s] * mix(0.09, 0.035, rise);
                leg.position.set(r.x + at.x, hipY, r.z + at.z); leg.rotation.set(a, 0, out); P['knee' + s].rotation.set(-kn, 0, 0); P['skate' + s].rotation.set(kn - a, 0, -out * 0.8);
            }
            turn(bp.quaternion, P.body.quaternion); turn(hg.quaternion, P.head.quaternion);
            if (o.type) P.body.quaternion.multiply(q.setFromAxisAngle(x.set(1, 0, 0), -0.12));
            rig.updateMatrixWorld(true);
            for (const s of 'LR') {
                const g1 = arms[s], arm = P['arm' + s], c = side[s], hand = P['hand' + s];
                dir.set(0, -1, 0).applyQuaternion(g1.quaternion); conv(dir);
                const ahead = Math.max(0, -dir.z), high = Math.max(0, dir.y), L = UP + FO, typing = o.type && dir.y < -0.6;
                const lap = seated && !grips[s] ? (1 - rise) * smooth(-dir.y, 0.7, 0.93) : 0;
                // la mano va dove punta il braccio guida; tesa quando pende, più vicina davanti al petto (applauso) o in alto
                T.copy(arm.position).addScaledVector(dir, L * (0.975 - ahead * (0.03 + 0.14 * smooth(-c * dir.x, 0, 0.22)) - 0.03 * high));
                T.x += c * 0.16 * H1 * high;
                if (dir.y < 0.5) T.x = c * Math.max(c * T.x, 0.04 * H1);
                if (lap) T.lerp(W.set(c * 0.1 * H1, 0.02 * H1, -0.35 * H1), lap);
                if (typing) {
                    T.set(o.type[0], o.type[1] + (g1.rotation.z - 0.6) * 0.16, o.type[2] * c); conv(T).divideScalar(k);
                    T.applyMatrix4(M2.copy(P.body.matrixWorld).invert());
                }
                pl.set(c * 0.9, mix(-0.7, -0.1, smooth(dir.y, -0.2, 0.6)), mix(0.45, -0.35, smooth(dir.y, 0, 0.7)));
                if (lap || typing) pl.set(c, -0.5, 0.5);
                reach(arm, P['elbow' + s], T, pl, UP, FO);
                if (worn[s] === undefined && g1.children.length) { worn[s] = null; g1.traverse(m => { if (m.userData.worn) worn[s] = m; }); if (worn[s]) hand.scale.setScalar(0.3); }     // la mano vera sta dentro la gommapiuma
                hand.rotation.set(0, worn[s] ? c * Math.PI / 2 : c * (typing ? 1.35 : lap * 1.2), 0);
            }
            rig.updateMatrixWorld(true);
            for (const s of 'LR') hold(s);
        }
        // oggetti nel braccio guida (bandierina, trombetta, mazza del tamburo): stanno in un gruppo che segue il palmo vero
        function hold(s) {
            const g1 = arms[s];
            if (!grips[s] && !g1.children.length) return;
            if (!grips[s]) { grips[s] = new THREE.Group(); }
            const G = grips[s];
            if (g1.children.length !== 1 || g1.children[0] !== G) { g1.children.filter(c => c !== G).forEach(c => G.add(c)); g1.add(G); }
            p.root.updateMatrix(); bp.updateMatrix(); g1.updateMatrix();
            if (worn[s]) {                                  // polso contro polso, palmo in avanti a braccio alzato
                M.multiplyMatrices(bp.matrix, g1.matrix).invert().multiply(p.root.matrix).multiply(P['hand' + s].matrixWorld).decompose(G.position, G.quaternion, G.scale);
                G.scale.setScalar(1);
                return;
            }
            P['hand' + s].getWorldPosition(at).add(t.set(side[s] * -0.02, -0.075 * H1, 0).applyQuaternion(P['hand' + s].getWorldQuaternion(q)));
            at.applyMatrix4(p.root.matrix).applyMatrix4(M.multiplyMatrices(bp.matrix, g1.matrix).invert());
            G.position.set(at.x, at.y + 0.46, at.z);
        }
        let key = null, next = 0;
        const sign = () => { const b = bp.quaternion, h = hg.quaternion, l = arms.L.quaternion, r = arms.R.quaternion; return bp.position.x * 3.1 + bp.position.y * 7.3 + b.x * 1.7 + b.y * 2.9 + b.z * 5.3 + h.x * 1.3 + h.y * 3.7 + h.z * 4.1 + l.x * 6.1 + l.y * 2.3 + l.z * 8.7 + r.x * 9.1 + r.y * 1.9 + r.z * 11.3 + g.mesh.scale.x + arms.L.children.length * 17 + arms.R.children.length * 19; };
        const update = p.skeleton.update;
        p.skeleton.update = function () {
            const now = performance.now(); if (now < next) return;
            const v = sign(); if (v === key) return;
            key = v; next = body.lod === 'crowd' ? now + 30 + Math.random() * 12 : 0;     // da lontano bastano ~25 pose al secondo
            pose(); update.call(this);
        };
        const body = control(p, o, D), setLod = body.setLod;
        body.setLod = function (l) {                        // bandiera e mano di gommapiuma seguono il dettaglio del corpo
            const was = this.lod; setLod.call(this, l);
            if (this.lod !== was && window.HIL_GADGETS3D) for (const s of 'LR') arms[s].traverse(m => { if (m.userData.gadget) window.HIL_GADGETS3D.setLod(m, this.lod); });
        };
        g.mesh.userData.person3D = body;
        pose(); update.call(p.skeleton);
        return body;
    }
    function control(p, o, D) {
        return {
            person: p, model: o.model, lod: o.lod || 'crowd', shadow: !!o.shadow,
            setLod(l) { if (l !== this.lod && p.setLod(l) !== false) this.lod = l; },
            setLook(look) { p.setLook(look); }
        };
    }

    // ---------------------------------------------------------------- gesti dai video sul corpo in felpa
    // il gesto si legge su un giocatore di gara senza corpo (stesse misure di quello del gioco): da lì angoli, stecca e punti
    // dell'asta dove stanno le mani
    const TURN = ['hip', 'body', 'head', 'legL', 'kneeL', 'skateL', 'legR', 'kneeR', 'skateR', 'armL', 'elbowL', 'armR', 'elbowR'];
    let ghost = null;
    function readClip(c, t, out) {
        if (!ghost) {
            const mesh = new THREE.Group(), G = window.HIL_PLAYER3D.createPivots(mesh), hand = e => { const h = new THREE.Object3D(); h.position.set(0, -0.35, -0.01); e.add(h); return h; };
            ghost = { G, s: { mesh, hipGroup: G.hip, bodyPivot: G.body, headGroup: G.head, leftLegPivot: G.legL, leftKneePivot: G.kneeL, leftSkate: G.skateL, rightLegPivot: G.legR, rightKneePivot: G.kneeR, rightSkate: G.skateR,
                leftArmPivot: G.armL, leftElbowPivot: G.elbowL, rightArmPivot: G.armR, rightElbowPivot: G.elbowR, leftHandAnchor: hand(G.elbowL), rightHandAnchor: hand(G.elbowR), stickGroup: new THREE.Group() } };
            mesh.add(ghost.s.stickGroup);
        }
        const { G, s } = ghost;
        window.HIL_CLIPS.apply(s, c, t); s.mesh.position.set(0, 0, 0); s.mesh.updateMatrixWorld(true);
        TURN.forEach(k => out.q[k].copy(G[k].quaternion));
        out.shift.set(G.hip.position.x, 0, G.hip.position.z); out.sp.copy(s.stickGroup.position); out.sq.copy(s.stickGroup.quaternion);
        M2.copy(s.stickGroup.matrixWorld).invert();
        out.gL = clamp(T.setFromMatrixPosition(s.leftHandAnchor.matrixWorld).applyMatrix4(M2).y, -1.05, 0.14);
        out.gR = clamp(T.setFromMatrixPosition(s.rightHandAnchor.matrixWorld).applyMatrix4(M2).y, -1.05, 0.14);
        return out;
    }
    const newPose = () => ({ q: Object.fromEntries(TURN.map(k => [k, new THREE.Quaternion()])), shift: V(), sp: V(), sq: new THREE.Quaternion(), gL: 0, gR: 0 });
    // out = da a verso b
    function mixPose(a, b, k, out) {
        TURN.forEach(j => out.q[j].copy(a.q[j]).slerp(b.q[j], k));
        out.shift.lerpVectors(a.shift, b.shift, k); out.sp.lerpVectors(a.sp, b.sp, k); out.sq.copy(a.sq).slerp(b.sq, k); out.gL = mix(a.gL, b.gL, k); out.gR = mix(a.gR, b.gR, k);
    }

    // ---------------------------------------------------------------- riscaldamento
    // g: mesh, bodyPivot, headGroup, leftArmPivot, rightArmPivot; tilt: gruppo della stecca (asta lungo -Y, lama in fondo)
    function warmup(g, tilt, o) {
        const B3 = window.HIL_BODIES3D;
        if (!has('warmup') || !B3 || !B3.armOnStick) return null;
        const B = build(Object.assign({ model: 'warmup', lod: 'lo', shadow: true }, o), '+x'), { p, rig, rest, P, len } = B, D = p.data, k = o.scale || 0.94;
        strip(g); g.mesh.add(p.root); p.root.scale.setScalar(k); p.root.position.y = -(o.lift || 0);
        const A = len('kneeL'), S = len('skateL'), UP = len('elbowL'), FO = len('handL'), S0 = S, grip = {}, st = {};
        for (const s of 'LR') { const G = D.grip[s]; grip[s] = [G[0], G[1] - FO, G[2]]; st[s] = { phi: null, arm: P['arm' + s].quaternion, elbow: P['elbow' + s].quaternion }; }
        // gambe piegate e un po' aperte, da hockey
        const pose = { L: [0.55, -0.15, 0.95], R: [0.42, 0.17, 0.85] }, reachY = ([a, b, c]) => (A * Math.cos(a) + S * Math.cos(a - c)) * Math.cos(b), drop = A + S - Math.max(reachY(pose.L), reachY(pose.R));
        for (const s of 'LR') { const [a, b, c] = pose[s]; P['leg' + s].position.y = rest['leg' + s].y - drop; P['leg' + s].rotation.set(a, 0, b); P['knee' + s].rotation.set(-c, 0, 0); P['skate' + s].rotation.set(c - a, 0, -b * 0.8); }
        P.hip.position.y = rest.hip.y - drop;
        // gesto dai video: stick è la stecca di gara, figlia di p.root (stesso sistema del gesto)
        let gesture = null;
        const pl0 = V(), WHEELS = [-0.17, -0.06, 0.1], HOLD = { L: V(-0.9, -0.45, 0.1).normalize(), R: V(0.75, -0.6, 0.45).normalize() };
        function syncClip() {
            const S = gesture.shown;
            TURN.forEach(k => P[k].quaternion.copy(S.q[k]));
            P.hip.position.copy(rest.hip).add(S.shift); for (const s of 'LR') P['leg' + s].position.copy(rest['leg' + s]).add(S.shift);
            rig.updateMatrixWorld(true);
            // il bacino scende finché le ruote più basse toccano terra
            let low = 9; for (const s of 'LR') for (const z of WHEELS) low = Math.min(low, T.set(0, -(rest['leg' + s].y - A - S0), z).applyMatrix4(P['skate' + s].matrixWorld).y);
            P.hip.position.y -= low; for (const s of 'LR') P['leg' + s].position.y -= low;
            rig.updateMatrixWorld(true);
            const st0 = gesture.stick; st0.position.copy(S.sp); st0.quaternion.copy(S.sq);
            // spalle più strette di quelle di gara: dove una mano non arriva, l'asta si inclina verso di lei attorno alla pala
            W.set(-0.02, -1.31, -0.09).applyQuaternion(st0.quaternion).add(st0.position);
            for (let i = 0; i < 8; i++) {
                const s = i % 2 ? 'L' : 'R'; T.set(0, S['g' + s], 0).applyQuaternion(st0.quaternion).add(st0.position);
                pl0.setFromMatrixPosition(P['arm' + s].matrixWorld).sub(T); const far = pl0.length() - (UP - grip[s][1]) * 0.95;
                if (far <= 0) continue;
                T.sub(W); const L = T.length(); a.crossVectors(T, pl0).normalize();
                q.setFromAxisAngle(a, far / L); st0.quaternion.premultiply(q); st0.position.sub(W).applyQuaternion(q).add(W);
            }
            st0.updateMatrix(); st0.updateMatrixWorld(true);
            M2.copy(P.body.matrixWorld).invert().multiply(st0.matrix); a.setFromMatrixColumn(M2, 1).normalize();
            for (const s of 'LR') {
                T.set(0, S['g' + s], 0).applyMatrix4(M2); want.copy(HOLD[s]);
                const c = st[s]; let best = 9e9, phi = 0; const lo = c.phi == null ? -1.2 : c.phi - 0.12, hi = c.phi == null ? 1.21 : c.phi + 0.121;
                for (let v = lo; v <= hi; v += 0.12) { const e = B3.armOnStick(P['arm' + s].position, T, a, want, v, grip[s], null, UP); if (e < best) { best = e; phi = v; } }
                c.phi = clamp(phi, -1.4, 1.4); B3.armOnStick(P['arm' + s].position, T, a, want, c.phi, grip[s], c, UP);
            }
            rig.updateMatrixWorld(true);
        }
        const a = V(), want = V(), PREF = { L: V(-0.9, -0.45, 0).normalize(), R: V(0.75, -0.6, 0.45).normalize() }, at = [0.02, -0.33];
        function sync() {
            const b = g.bodyPivot.quaternion, h = g.headGroup.quaternion;
            P.body.quaternion.set(b.z, b.y, -b.x, b.w).multiply(q.setFromAxisAngle(x.set(1, 0, 0), -0.16)); P.head.quaternion.set(h.z, h.y, -h.x, h.w).multiply(q.setFromAxisAngle(x, 0.08));
            if (gesture) return syncClip();
            rig.updateMatrixWorld(true); g.mesh.updateWorldMatrix(true, true);
            M2.multiplyMatrices(p.root.matrixWorld, P.body.matrixWorld).invert().multiply(tilt.matrixWorld);     // stecca nel sistema del busto
            a.setFromMatrixColumn(M2, 1).normalize();
            ['L', 'R'].forEach((s, i) => {
                T.set(0, at[i], 0).applyMatrix4(M2); want.copy(PREF[s]);
                const c = st[s]; let best = 9e9, phi = 0; const lo = c.phi == null ? -1.2 : c.phi - 0.12, hi = c.phi == null ? 1.21 : c.phi + 0.121;
                for (let v = lo; v <= hi; v += 0.12) { const e = B3.armOnStick(P['arm' + s].position, T, a, want, v, grip[s], null, UP); if (e < best) { best = e; phi = v; } }
                c.phi = clamp(phi, -1.4, 1.4); B3.armOnStick(P['arm' + s].position, T, a, want, c.phi, grip[s], c, UP);
            });
            rig.updateMatrixWorld(true);
        }
        const update = p.skeleton.update;
        p.skeleton.update = function () { sync(); update.call(this); };
        // la testa ha uno scheletro suo, sugli stessi perni: si aggiorna da sola dopo quello del corpo
        sync();
        const body = control(p, Object.assign({ model: 'warmup', lod: 'lo', shadow: true }, o), D);
        // body.gesture(stecca): da qui in poi il corpo segue i gesti dai video. pose(clip, t): secondo t del gesto; cut(d): dal
        // gesto mostrato ora al prossimo in d secondi; puck(clip, t, out): dov'è il disco sulla pala (mondo)
        body.gesture = stick => {
            p.root.add(stick); st.L.phi = st.R.phi = null;
            const now = newPose(), from = newPose(), to = newPose(); let k = 1, over = 1;
            gesture = {
                stick, shown: now,
                cut(d) { mixPose(now, now, 0, from); k = 0; over = d; },
                pose(c, t, dt) { readClip(c, t, to); k = Math.min(1, k + dt / over); mixPose(from, to, smooth(k, 0, 1), now); if (k >= 1) mixPose(to, to, 0, now); },
                puck(c, t, out) { const x = clamp(t * c.fps, 0, c.n - 1.001), i = Math.floor(x); g.mesh.updateWorldMatrix(true, true); return p.root.localToWorld(out.fromArray(c.blade[i]).lerp(W.fromArray(c.blade[i + 1]), x - i)); }
            };
            return gesture;
        };
        g.mesh.userData.person3D = body;
        return body;
    }

    // ---------------------------------------------------------------- aspetto dei tifosi
    const PANTS = [0x1e293b, 0x111827, 0x3b4658, 0x57534e, 0x26324a, 0x8a7a5c, 0x1f2937, 0x3b4a6b], SKIN = [0xc39380, 0xd3a48f, 0xcf9f88, 0xc9998a, 0xb07f68, 0xd8ab97, 0x8a5a43];
    const MEN = [['uomo_1', 0.31], ['uomo_2', 0.3], ['uomo_3', 0.22], ['uomo_anziano_1', 0.17]];
    function men(v) { for (const [m, w] of MEN) { if (v < w && has(m)) return m; v -= w; } return 'uomo_1'; }
    // base: colore che il palazzetto ha dato al busto; club: { primary, secondary, logo } se porta i colori della squadra
    function fanLook(o) {
        const r = o.random || Math.random, any = a => a[Math.floor(r() * a.length)], c = o.club, model = o.child ? 'bimbo_1' : o.cap != null && !o.female ? 'coach_1' : o.female ? 'donna_1' : men(r());
        const colors = { top: c ? c.primary : o.base, trim: c ? c.secondary : any([0xf1f5f9, 0x1f2937, 0x94a3b8, 0x334155]), pants: o.pants != null ? o.pants : any(PANTS), hair: o.hair, skin: o.skin != null ? o.skin : any(SKIN), cap: o.cap != null ? o.cap : undefined };
        if (model === 'uomo_anziano_1') { delete colors.hair; delete colors.skin; }       // i capelli bianchi e la carnagione restano i suoi
        return { model, child: !!o.child, height: o.child ? 1.16 + r() * 0.16 : o.female ? 1.58 + r() * 0.1 : 1.68 + r() * 0.12, colors, crest: c && c.logo ? c.logo : undefined };
    }

    // ---------------------------------------------------------------- dettaglio
    // near: metri apparenti entro cui serve 'lo'; a un terzo 'hi'. A rotazione, come src/graphics/PeopleLod.js
    let cursor = 0; const pos = V();
    function updateLod(list, camera, near, best) {
        const lens = Math.tan(camera.fov * Math.PI / 360) / Math.tan(28 * Math.PI / 180), N = list.length, m = Math.max(12, Math.ceil(N / 6));
        for (let i = 0; i < Math.min(N, m); i++) {
            const it = list[(cursor + i) % N], root = it && it.mesh, b = root && root.userData.person3D;
            if (!b || !root.visible || !root.parent) continue;
            const d = pos.setFromMatrixPosition(root.matrixWorld).distanceTo(camera.position) * lens, slack = l => (b.lod === l ? 1.1 : 1);
            b.setLod(best && d < near * 0.36 * slack('hi') ? 'hi' : d < near * (b.lod === 'crowd' ? 1 : 1.1) ? 'lo' : 'crowd');
        }
        cursor = N ? (cursor + m) % N : 0;
    }

    window.HIL_CROWD3D = { dress, warmup, fanLook, updateLod, has, reach };
})();
