// --- src/game/PoseBlend.js ---
// Raccordi fra le pose dei giocatori (e degli arbitri).
// Le pose sono scritte da codice, frame per frame, direttamente sulle articolazioni (busto, gambe,
// ginocchia, braccia, gomiti) da molte funzioni diverse: pattinata, panchina, esultanze, cerimonie...
// Quando si passa da una all'altra il corpo "scattava" in un frame. Qui, una volta per frame e dopo
// tutti gli aggiornamenti, ogni articolazione viene portata dalla posa del frame precedente verso quella
// appena scritta con una molla esponenziale: i cambi grandi (seduto → in piedi, inizio di un'esultanza,
// frenata) si fondono in ~0,3 s, i movimenti piccoli e ciclici (falcata, respiro) restano reattivi.
// La stecca: se segue le mani (updateSkaterStickPose nel frame) si ricalcola sulle mani fuse,
// altrimenti (esultanze che la impugnano a modo loro) si fonde posizione e rotazione.
(function () {
    const JOINTS = ['bodyPivot', 'leftLegPivot', 'leftKneePivot', 'rightLegPivot', 'rightKneePivot',
        'leftArmPivot', 'leftElbowPivot', 'rightArmPivot', 'rightElbowPivot', 'leftSkate', 'rightSkate'];
    const AXES = ['x', 'y', 'z'];
    const LEGS = new Set(['leftLegPivot', 'leftKneePivot', 'rightLegPivot', 'rightKneePivot', 'leftSkate', 'rightSkate']);
    let frame = 0;
    const q0 = typeof THREE === 'undefined' ? null : new THREE.Quaternion(), e0 = q0 && new THREE.Euler();

    // quanto può girare al massimo un'articolazione (rad/s): oltre, si vedrebbe uno scatto
    const FASTEST = 30, HEAD = 9;
    const capped = (k, angle, max) => angle * k > max ? max / angle : k;

    const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // velocità della molla (1/s) in base alla distanza dal bersaglio: più lontano = raccordo più morbido
    const rateFor = d => 26 - 17 * smoothstep(0.12, 1.1, d);
    const follow = (cur, tgt, dt, scale) => {
        const d = tgt - cur;
        return cur + d * (1 - Math.exp(-rateFor(Math.abs(d) * (scale || 1)) * dt));
    };

    // spostamenti che scrive solo la pattinata (src/game/SkateAnimator.js): fuori da lì tornano al valore di riposo
    const sideways = s => [[s.hipGroup, 'x', 0], [s.hipGroup, 'z', 0], [s.leftLegPivot, 'x', -0.128], [s.leftLegPivot, 'z', 0], [s.rightLegPivot, 'x', 0.128], [s.rightLegPivot, 'z', 0]];

    function snapshot(s, st) {
        st.j = {};
        JOINTS.forEach(n => { const o = s[n]; if (o) st.j[n] = [o.rotation.x, o.rotation.y, o.rotation.z]; });
        st.hip = s.hipGroup ? s.hipGroup.position.y : 0;
        st.legL = s.leftLegPivot ? s.leftLegPivot.position.y : 0;
        st.legR = s.rightLegPivot ? s.rightLegPivot.position.y : 0;
        st.side = sideways(s).map(([o, k]) => o ? o.position[k] : 0);
        st.hq = s.hipGroup ? s.hipGroup.quaternion.clone() : null;
        st.my = s.mesh.position.y;
        st.mrx = s.mesh.rotation.x;
        if (s.stickGroup) { st.sp = s.stickGroup.position.clone(); st.sq = s.stickGroup.quaternion.clone(); }
    }

    // --- raccordi morbidi (api.smooth): la stecca che cambia impugnatura ruota attorno alla mano destra invece di scattare,
    // e il corpo delle esultanze resta appoggiato a terra anche mentre entra ed esce dalla posa (src/game/PoseContact.js)
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    const hand = q0 && V(), grip = q0 && V(), tip = q0 && V(), ax = q0 && V(), up = q0 && V(), was = q0 && V(), axis = q0 && V(), q1 = q0 && Q(), q2 = q0 && Q();
    const BLADE = q0 && new THREE.Vector3(0, -1.3, -0.1);
    const holder = s => (s.stickHand === 'L' && s.clipFrame === frame && s._stickFrame !== frame ? s.leftHandAnchor : s.rightHandAnchor);      // chi tiene la stecca
    function handAt(s) { s.mesh.updateMatrixWorld(true); return s.mesh.worldToLocal(holder(s).getWorldPosition(hand)); }
    // punto dell'asta tenuto dalla mano destra, nel sistema della stecca
    const gripOf = (s, out) => out.copy(hand).sub(s.stickGroup.position).applyQuaternion(q1.copy(s.stickGroup.quaternion).invert());
    function blendStick(s, st, dt, follows, updateStick, rawGrip) {
        const sg = s.stickGroup, mode = follows ? 'mani' : s.stickMode || 'libera';
        if (follows) updateStick(s);
        handAt(s);
        if (follows) gripOf(s, grip); else { grip.copy(rawGrip); }
        if (st.mode !== undefined && st.mode !== mode && st.shownQ) {
            st.dq = q2.copy(sg.quaternion).invert().premultiply(st.shownQ).clone(); if (st.dq.w < 0) st.dq.set(-st.dq.x, -st.dq.y, -st.dq.z, -st.dq.w);
            st.dg = (holder(s) === s.leftHandAnchor && st.shownL || st.shownG).clone().sub(grip); st.mt = 0;
            st.md = (0.22 + 0.14 * 2 * Math.acos(Math.min(1, st.dq.w))) * (s.clipFast === frame ? 0.4 : 1);
            if (s.clipFast === frame && s.play && s.play.hitIn) st.md = Math.min(st.md, s.play.hitIn * 0.8);      // la stecca dev'essere arrivata quando colpisce
        }
        st.mode = mode;
        let moved = !follows;
        if (st.dq) {
            st.mt += dt;
            const k = 1 - smoothstep(0, st.md, st.mt);
            if (k <= 0) st.dq = null;
            else { sg.quaternion.premultiply(q2.identity().slerp(st.dq, k)); grip.addScaledVector(st.dg, k); moved = true; }
        }
        // le mani si incrociano o si avvicinano (panchina, inchino): la stecca non gira più in fretta di un gesto vero
        if (st.shownQ && st.mode !== undefined) {
            const a = st.shownQ.angleTo(sg.quaternion), max = (s.clipFrame === frame && s.clipId.quick ? 32 : 11) * dt;           // quick: tiri e passaggi
            if (a > max) { sg.quaternion.copy(q2.copy(st.shownQ).slerp(sg.quaternion, max / a)); moved = true; }
        }
        if (moved || s.contactFrame === frame) {              // la pala non attraversa il pavimento
            s.mesh.getWorldQuaternion(q1).invert(); up.set(0, 1, 0).applyQuaternion(q1);
            tip.copy(BLADE).sub(grip).applyQuaternion(sg.quaternion);
            const len = tip.length(), floor = 0.03 - holder(s).getWorldPosition(ax).y, y = tip.dot(up);
            if (y < floor && Math.abs(floor) < len) {
                ax.copy(tip).addScaledVector(up, -y);
                if (ax.lengthSq() < 1e-4) ax.set(0, 0, -1).addScaledVector(up, up.z);
                if (st.shownQ) {                              // stecca quasi verticale: la pala gira attorno alla mano, non salta dall'altra parte
                    was.copy(BLADE).sub(grip).applyQuaternion(st.shownQ); was.addScaledVector(up, -was.dot(up)); ax.normalize();
                    const far = was.lengthSq() > 0.01 ? was.normalize().angleTo(ax) : 0, max = (s.clipFrame === frame && s.clipId.quick ? 32 : 14) * dt;
                    if (far > max) ax.copy(was.applyAxisAngle(up, max * (axis.crossVectors(was, ax).dot(up) < 0 ? -1 : 1)));
                }
                ax.normalize().multiplyScalar(Math.sqrt(len * len - floor * floor)).addScaledVector(up, floor).normalize();
                sg.quaternion.premultiply(q2.setFromUnitVectors(tip.normalize(), ax)); moved = true;
            }
        }
        if (moved) sg.position.copy(hand).sub(tip.copy(grip).applyQuaternion(sg.quaternion));
        st.shownQ = (st.shownQ || Q()).copy(sg.quaternion);
        for (const [k, a] of [['shownG', s.rightHandAnchor], ['shownL', s.leftHandAnchor]]) st[k] = (st[k] || V()).copy(s.mesh.worldToLocal(a.getWorldPosition(ax))).sub(sg.position).applyQuaternion(q1.copy(sg.quaternion).invert());
    }
    // peso dell'appoggio a terra: pieno nell'esultanza e nel mezzo secondo dopo, poi si scioglie
    function contact(s, st, dt) {
        st.lift = s.contactLift = 0;
        const C = window.HIL_GROUND;
        if (!C || !api.smooth || s.contactFrame == null) return;
        st.out = s.contactFrame === frame ? 0 : (st.out == null ? 9 : st.out + dt);
        const w = 1 - smoothstep(0.5, 0.85, st.out);
        if (w <= 0) { s.contactFrame = null; return; }
        st.lift = s.contactLift = -C.ground(s, w); st.liftY = s.mesh.position.y;
    }

    function blendSkater(s, dt, updateStick) {
        if (!s || !s.mesh || !s.bodyPivot) return;
        const st = s._pb || (s._pb = {});
        // primo frame, o dopo un salto (replay, pausa, oggetto rimesso in scena), o gesto rapido che non va
        // smussato (tiro: s.poseSnap nel frame): si parte dalla posa attuale
        if (st.lift && s.mesh.position.y === st.liftY) s.mesh.position.y -= st.lift;      // la posa non ha riscritto l'altezza
        if (window.HIL_FLUID && window.HIL_FLUID.on) { fluid(s, st, dt, updateStick); return; }
        if (st.frame == null || frame - st.frame > 2 || !s.mesh.visible || s.poseSnap === frame) {
            // gesto breve (contrasto, colpo di stecca) sopra un'altra mossa: rapido, ma senza salti
            if (api.smooth && s.poseSnap === frame && st.frame === frame - 1 && st.j && !s.isGoalie) {
                JOINTS.forEach(n => {
                    const o = s[n], p = st.j[n]; if (!o || !p) return;
                    q0.setFromEuler(e0.set(p[0], p[1], p[2], o.rotation.order));
                    const far = q0.angleTo(o.quaternion); if (far > FASTEST * dt) o.quaternion.copy(q0.slerp(o.quaternion, FASTEST * dt / far));
                });
                if (s._stickFrame === frame && updateStick && !(s.shW > 0)) updateStick(s);
            }
            snapshot(s, st); st.frame = frame; st.dq = null; contact(s, st, dt);
            st.mode = undefined;
            if (api.smooth && s.headGroup) st.hdLast = (st.hdLast || Q()).copy(s.headGroup.quaternion);      // la testa riparte da qui, non da prima del tiro
            if (api.smooth && s.stickGroup && s.rightHandAnchor && s.poseSnap === frame) {       // tiro: il raccordo dopo parte da qui
                handAt(s); st.shownG = gripOf(s, st.shownG || V());
                const sg = s.stickGroup, far = st.shownQ ? st.shownQ.angleTo(sg.quaternion) : 0, max = 24 * dt;     // colpo di polso, non uno scatto
                if (far > max) { sg.quaternion.copy(q2.copy(st.shownQ).slerp(sg.quaternion, max / far)); sg.position.copy(hand).sub(tip.copy(st.shownG).applyQuaternion(sg.quaternion)); }
                st.shownQ = (st.shownQ || Q()).copy(s.stickGroup.quaternion); st.mode = 'mani';
            }
            return;
        }
        st.frame = frame;
        const own = api.smooth && s.stickGroup && s.rightHandAnchor, follows = s._stickFrame === frame && !!updateStick;
        if (own && !follows) { handAt(s); gripOf(s, st.raw || (st.raw = V())); }
        // pattinata dal video: il ciclo è già continuo e veloce, smussarlo lo impasterebbe. Dopo il raccordo iniziale si segue da vicino
        const mo = s.skateMixer && s.moFrame === frame ? smoothstep(0, 0.45, s.moT || 0) : -1;
        // gesto da un video (src/game/MotionClips.js): come sopra, e per un po' dopo che è finito
        const clip = api.smooth && s.clipFrame === frame, was = api.smooth && s.clipFrame != null && frame - s.clipFrame < 60;
        const fast = clip && s.clipFast === frame;                 // colpo in partita: niente ritardo, il disco è già partito
        const tight = n => clip ? (fast ? 38 * smoothstep(-0.05, 0.08, s.clipT) : 90 * smoothstep(0.1, 0.6, s.clipT)) : mo <= 0 ? 0 : 240 * mo * (LEGS.has(n) ? s.moLeg : s.moUp);
        JOINTS.forEach(n => {
            const o = s[n];
            if (!o) return;
            const p = st.j[n] || (st.j[n] = [o.rotation.x, o.rotation.y, o.rotation.z]);
            if (mo >= 0 || was) {
                q0.setFromEuler(e0.set(p[0], p[1], p[2], o.rotation.order));
                const far = q0.angleTo(o.quaternion);
                q0.slerp(o.quaternion, capped(1 - Math.exp(-(rateFor(far) + tight(n)) * dt), far, FASTEST * dt));
                o.quaternion.copy(q0);
                p[0] = o.rotation.x; p[1] = o.rotation.y; p[2] = o.rotation.z;
                return;
            }
            AXES.forEach((ax, i) => { p[i] = follow(p[i], o.rotation[ax], dt); o.rotation[ax] = p[i]; });
        });
        // altezze (in metri: pesate ×4 per scegliere la morbidezza) e rotazione del corpo intero (scivolata di pancia)
        const lt = clip ? tight() : mo <= 0 ? 0 : 240 * mo * s.moLeg;
        const near = (cur, tgt) => mo > 0 || clip ? cur + (tgt - cur) * (1 - Math.exp(-(rateFor(Math.abs(tgt - cur) * 4) + lt) * dt)) : follow(cur, tgt, dt, 4);
        if (s.hipGroup) { st.hip = near(st.hip, s.hipGroup.position.y); s.hipGroup.position.y = st.hip; }
        if (s.leftLegPivot) { st.legL = near(st.legL, s.leftLegPivot.position.y); s.leftLegPivot.position.y = st.legL; }
        if (s.rightLegPivot) { st.legR = near(st.legR, s.rightLegPivot.position.y); s.rightLegPivot.position.y = st.legR; }
        if ((s.skateMixer || was) && s.hipGroup) {
            sideways(s).forEach(([o, k, rest], i) => { st.side[i] = near(st.side[i], mo >= 0 || clip ? o.position[k] : rest); o.position[k] = st.side[i]; });
            if (mo < 0 && !clip) q0.identity(); else q0.copy(s.hipGroup.quaternion);
            st.hq.slerp(q0, 1 - Math.exp(-(26 + lt) * dt)); s.hipGroup.quaternion.copy(st.hq);
            // testa: finita la pattinata, l'inclinazione rimasta si scioglie (se nel frattempo non la muove un'altra posa)
            const h = s.headGroup && s.headGroup.rotation;
            if (was && h) {
                const H = s.headGroup.quaternion, shown = st.hdq || (st.hdq = (st.hdLast || H).clone());
                if (!clip && st.hdOut && st.hdOut.angleTo(H) < 1e-6) H.identity();      // nessuno l'ha riscritta: torna dritta
                shown.slerp(H, capped(1 - Math.exp(-(12 + (clip ? tight() : 0)) * dt), shown.angleTo(H), HEAD * dt)); H.copy(shown); st.hdOut = (st.hdOut || Q()).copy(H);
            } else st.hdq = null;
            if (was) st.head = null;
            else if (h && mo >= 0) st.head = [h.x, h.z];
            else if (h && st.head) {
                if (Math.abs(h.x - st.head[0]) > 1e-6 || Math.abs(h.z - st.head[1]) > 1e-6) st.head = null;
                else { st.head = st.head.map(v => Math.abs(v) < 0.002 ? 0 : v * Math.exp(-9 * dt)); h.x = st.head[0]; h.z = st.head[1]; if (!st.head[0] && !st.head[1]) st.head = null; }
            }
        }
        if (api.smooth && s.headGroup) st.hdLast = (st.hdLast || Q()).copy(s.headGroup.quaternion);
        st.my = follow(st.my, s.mesh.position.y, dt, 4); s.mesh.position.y = st.my;
        st.mrx = follow(st.mrx, s.mesh.rotation.x, dt); s.mesh.rotation.x = st.mrx;

        contact(s, st, dt);
        if (own) blendStick(s, st, dt, follows, updateStick, st.raw);
        else if (s.stickGroup) {
            if (s._stickFrame === frame && updateStick) {
                updateStick(s);                              // stecca sulle mani appena fuse
            } else if (st.sp && st.sq) {
                const tq = s.stickGroup.quaternion, tp = s.stickGroup.position;
                const ang = 2 * Math.acos(Math.min(1, Math.abs(st.sq.dot(tq))));
                const k = 1 - Math.exp(-rateFor(Math.max(ang, st.sp.distanceTo(tp) * 4)) * dt);
                st.sq.slerp(tq, k);
                st.sp.lerp(tp, k);
                tq.copy(st.sq);
                tp.copy(st.sp);
            }
            st.sp = (st.sp || s.stickGroup.position.clone()).copy(s.stickGroup.position);
            st.sq = (st.sq || s.stickGroup.quaternion.clone()).copy(s.stickGroup.quaternion);
        }
    }

    // raccordi a inerzia (src/game/FluidMotion.js). Ogni parte del corpo ha la sua prontezza: le gambe reggono il peso, le braccia
    // e la testa arrivano dopo. Nei colpi (tiro, contrasto) si entra in fretta, perché il disco non aspetta
    const QUICK = 36, PACE = { bodyPivot: 11, leftArmPivot: 12, leftElbowPivot: 14, rightArmPivot: 12, rightElbowPivot: 14 }, LEG = 14, yv = q0 && V();
    function fluid(s, st, dt, updateStick) {
        const F = window.HIL_FLUID, clip = s.clipFrame === frame, snap = s.poseSnap === frame, skating = s.skateMixer && s.moFrame === frame && !clip;
        if (st.frame == null || frame - st.frame > 2 || !s.mesh.visible || !st.fl) {
            st.fl = {}; st.shownQ = null; st.mode = undefined; st.dq = null; snapshot(s, st);
        }
        const fl = st.fl, hit = snap || (clip && s.clipFast === frame), own = s.stickGroup && s.rightHandAnchor;
        // appena finito un colpo la prontezza torna a quella di sempre un po' alla volta
        fl.k = hit ? 1 : Math.max(0, (fl.k || 0) - dt / 0.25);
        const pace = n => { const w = PACE[n] || LEG; return w + ((s.play && s.play.reach != null ? 55 : QUICK) - w) * (hit ? 1 : fl.k * fl.k * 0.5); };
        st.frame = frame;
        const swung = snap && s.shW > 0, follows = s._stickFrame === frame && !!updateStick && !swung;      // tiro di forza: la stecca è quella del gesto
        if (own && !follows) { handAt(s); gripOf(s, st.raw || (st.raw = V())); if (swung) s.stickMode = 'tiro'; }
        F.root(s, fl, dt);
        JOINTS.forEach(n => { if (s[n]) F.flow(fl, n, s[n].quaternion, dt, pace(n)); });
        if (s.hipGroup) {
            if ((s.skateMixer || s.clipFrame != null) && !skating && !clip) { sideways(s).forEach(([o, k, rest]) => { o.position[k] = rest; }); s.hipGroup.quaternion.identity(); }
            F.flow(fl, 'hip', s.hipGroup.quaternion, dt, pace('hip')); F.flowV(fl, 'hipP', s.hipGroup.position, dt, pace('hip'));
        }
        if (s.leftLegPivot) F.flowV(fl, 'legLP', s.leftLegPivot.position, dt, pace('hip'));
        if (s.rightLegPivot) F.flowV(fl, 'legRP', s.rightLegPivot.position, dt, pace('hip'));
        if (s.headGroup) {
            const h = s.headGroup.quaternion;
            if (fl.clip && !clip && fl.head && Math.abs(fl.head.o.dot(h)) > 1 - 1e-10) h.identity();        // finito il gesto nessuno la muove: torna dritta
            F.flow(fl, 'head', h, dt, hit ? 18 : 10);
        }
        fl.clip = clip || (fl.clip && !(s.headGroup && fl.head && fl.head.x.lengthSq() < 1e-6));
        yv.set(s.mesh.rotation.x, s.mesh.position.y, s.mesh.rotation.z); F.flowV(fl, 'body', yv, dt, 13);
        s.mesh.rotation.x = yv.x; s.mesh.position.y = yv.y; s.mesh.rotation.z = yv.z;
        if (skating && s.body3D && window.HIL_SKATE_ANIM) window.HIL_SKATE_ANIM.ground(s);      // ruote a terra anche a metà di un raccordo
        contact(s, st, dt);
        if (own) blendStick(s, st, dt, follows, updateStick, st.raw);
        else if (s.stickGroup && s._stickFrame === frame && updateStick) updateStick(s);
    }

    const api = window.HIL_POSE = {
        smooth: true,                                    // stecca senza scatti, corpo appoggiato a terra nelle esultanze
        get frame() { return frame; },
        tick() { frame++; },
        // segna che la stecca di s, in questo frame, segue le mani
        stickFollowsHands(s) { s._stickFrame = frame; },
        blendAll(list, dt, updateStick) {
            if (!dt) return;
            list.forEach(s => blendSkater(s, dt, updateStick));
        },
        // la prossima posa si applica senza raccordo (teletrasporti, cambi di scena)
        reset(s) { if (s && s._pb) s._pb.frame = s._pb.shownQ = s._pb.hdq = s._pb.fl = null; }
    };
})();
