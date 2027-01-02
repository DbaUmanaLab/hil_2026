// =====================================================================
// CORPI MODELLATI IN GIOCO: monta giocatore, portiere e arbitro (Player3D, Goalie3D, Referee3D) sui perni usati da
// tutte le animazioni di index.html. Lo usa anche l'editor (editor/preview3d.js), così l'anteprima è quella del gioco.
//
//   const b = HIL_BODIES3D.skater({ jersey: 'assets/jerseys/bari.png', colors: { pants, glove, helmet, accent }, number, name,
//                                   isGoalie, isRef, female (arbitra), model: 1 | 2 | 3, helmet: 'visor' | 'cage', head: { face, facial, hair }, club, lod });
//   b.fields: mesh, hipGroup, bodyPivot, ... con gli stessi nomi di createSkater;  b.body: setLook, setLod, setWidth...
//   b.setStick(gruppo): la stecca da impugnare. null se mancano i dati o la divisa: si usa il corpo di riserva.
//
// Le mani: le pose del gioco muovono braccia "guida" (fields.leftArmPivot...), da cui si ricava la stecca come sempre.
// Le braccia vere sono a parte e a ogni disegno (skeleton.update) raggiungono la stecca con il pugno chiuso
// sull'asta; lontano dalla stecca copiano la guida.
// =====================================================================
(function () {
    const P3 = window.HIL_PLAYER3D;
    if (!P3 || typeof THREE === 'undefined') return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), HAND_Y = -0.35;

    // nome della divisa: quello dell'immagine della maglia
    const kitOf = src => String(src || '').split('?')[0].split('/').pop().replace(/\.png$/i, '');
    const typeOf = o => (o.isRef ? o.female && window.HIL_REFEREE3DW || window.HIL_REFEREE3D : o.isGoalie ? window.HIL_GOALIE3D : +o.model === 3 && window.HIL_PLAYER3DW || +o.model === 2 && window.HIL_PLAYER3D2 || P3);      // model 2: maniche arrotolate (Player3D2.js), 3: giocatrice (Player3DW.js)

    // ---------------------------------------------------------------- presa della stecca
    const SKATER_UP = P3.rest.elbow, X = V(), Y = V(), Z = V(), n = V(), u = V(), f = V(), pole = V(), e1 = V(), e2 = V(), W = V(), hx = V(), hy = V(), hz = V(), tmp = V(), ref = V();
    const M = new THREE.Matrix4(), inv = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), roll = new THREE.Quaternion(), YAXIS = V(0, 1, 0);
    // braccio da S al punto T dell'asta (verso a) nel sistema del busto; phi: giro del gomito attorno alla retta spalla-mano
    // rest: 0 = pugno orientato sull'asta, 1 = polso a riposo rispetto al gomito. slip: di quanto il polso si sposta ancora all'ultimo giro
    let slip = 0, gap = 0, side = 1, held = null;           // gap: angolo fra i due versi; side: da che parte si gira; held: verso da cui si parte
    function solve(S, T, a, want, phi, G, out, up, rest) {
        const UP = up || SKATER_UP;
        const F = -G[1], own = rest || 0; let miss = 0;
        W.copy(T);
        for (let i = 0; i < 6; i++) {
            n.subVectors(W, S); const len = n.length(), d = Math.min(len, (UP + F) * 0.997); n.divideScalar(len || 1); miss = len - d;
            e1.copy(want).addScaledVector(n, -want.dot(n)).normalize(); e2.crossVectors(n, e1);
            pole.copy(e1).multiplyScalar(Math.cos(phi)).addScaledVector(e2, Math.sin(phi));
            const ca = Math.min(1, (UP * UP + d * d - F * F) / (2 * UP * d)), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
            u.copy(n).multiplyScalar(ca).addScaledVector(pole, sa);
            f.copy(n).multiplyScalar(d).addScaledVector(u, -UP).divideScalar(F);
            Y.copy(f).negate(); Z.copy(own && held || a); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
            if (own) { ref.crossVectors(tmp.crossVectors(pole, n), Y).normalize(); 
                gap = Math.atan2(hx.crossVectors(Z, ref).dot(Y), Z.dot(ref)); if (gap * side < -1.6) gap += 2 * Math.PI * side;      // quasi opposti: si gira sempre dalla stessa parte
                Z.applyAxisAngle(Y, gap * own);
            }
            X.crossVectors(Y, Z);
            if (i === 5) break;
            hx.copy(W); W.multiplyScalar(0.4).addScaledVector(tmp.copy(T).addScaledVector(X, -G[0]).addScaledVector(Z, -G[2]), 0.6); slip = hx.distanceTo(W);
        }
        hy.copy(u).negate(); hz.copy(f).addScaledVector(u, -f.dot(u)).normalize().negate(); hx.crossVectors(hy, hz);
        const twist = Math.atan2(tmp.crossVectors(hx, X).dot(Y), hx.dot(X));
        if (out) {
            const far = Math.max(0, Math.min(1, (Math.abs(twist) - 2) / 1.1));          // oltre mezzo giro il segno si ribalta: lì il braccio non segue
            out.arm.setFromRotationMatrix(M.makeBasis(hx, hy, hz)).multiply(roll.setFromAxisAngle(YAXIS, twist * 0.35 * (1 - far * far * (3 - 2 * far))));
            out.elbow.copy(out.arm).invert().multiply(q2.setFromRotationMatrix(M.makeBasis(X, Y, Z)));
        }
        return Math.max(0, Math.abs(twist) - 0.9) + phi * phi * 0.3 + Math.max(0, miss) * 25;
    }
    // Braccio sulla stecca, da un disegno al successivo. Con l'avambraccio lungo l'asta il verso del pugno sposta il polso e il polso cambia
    // il verso: il calcolo non si assesta e la mano tremava. Quando succede si passa, piano, al polso a riposo (c.rest)
    function follow(c, S, T, a, want, G, up) {
        const first = c.phi == null, cost = k => solve(S, T, a, want, k, G, null, up, c.rest); side = c.side || 0; held = c.held;
        if (first) {
            let best = 9e9, phi = 0; c.rest = 0; c.held = held = null; c.loose = c.slips = 0; c.step = 0.06;
            for (let k = -1.2; k < 1.21; k += 0.12) { const v = cost(k); if (v < best) { best = v; phi = k; } }
            c.phi = phi;
        } else {
            const h = 0.05, m = c.step, v0 = cost(c.phi), v1 = cost(c.phi - h), v2 = cost(c.phi + h), bend = v1 - 2 * v0 + v2;
            const d = bend > 1e-6 ? 0.5 * h * (v1 - v2) / bend : v1 < v2 ? -m : m, k = Math.max(-1.4, Math.min(1.4, c.phi + Math.max(-m, Math.min(m, d))));
            if (cost(k) < v0 - 1e-4) { c.phi = k; c.step = Math.min(0.12, m * 1.4); } else c.step = Math.max(0.004, m * 0.5);      // si muove solo se migliora
        }
        solve(S, T, a, want, c.phi, G, null, up); c.slips = Math.max(0, Math.min(8, c.slips + (slip > 0.003 ? 1 + Math.min(4, slip * 250) : -0.5)));        // un istante solo, in un gesto rapido, non conta
        c.loose = c.slips >= 5 || (first && slip > 0.003) ? 90 : c.loose - 1;
        const goal = c.loose > 0 ? 1 : 0; c.rest = first ? goal : c.rest + Math.max(-0.05, Math.min(0.05, goal - c.rest));
        if (goal && c.rest === 0.05) c.held = held = c.last.clone(); else if (!goal) c.held = held = null;           // il verso di partenza è l'ultimo buono, non quello che trema
        if (!(c.rest > 0 && c.rest < 1)) c.side = 0; else if (!c.side) { side = 0; solve(S, T, a, want, c.phi, G, null, up, c.rest); c.side = side = gap < 0 ? -1 : 1; }
        solve(S, T, a, want, c.phi, G, c, up, c.rest); (c.last || (c.last = V())).copy(Z);
    }
    const PREF = { L: V(-0.8, -0.35, 0.5).normalize(), R: V(0.75, -0.6, 0.45).normalize() };
    function rigArms(P, guide, anchors, K) {
        const st = { L: { w: null, phi: null, arm: new THREE.Quaternion(), elbow: new THREE.Quaternion() }, R: { w: null, phi: null, arm: new THREE.Quaternion(), elbow: new THREE.Quaternion() } };
        const T = V(), a = V(), O = V(), want = V();
        return stick => {
            const held = stick && stick.parent && stick.visible;
            if (held) { inv.copy(P.body.matrixWorld).invert(); M.multiplyMatrices(inv, stick.matrixWorld); a.setFromMatrixColumn(M, 1).normalize(); O.setFromMatrixPosition(M); }
            for (const s of 'LR') {
                const A = P['arm' + s], E = P['elbow' + s], g = guide[s], c = st[s];
                A.position.copy(g.arm.position); A.quaternion.copy(g.arm.quaternion); E.quaternion.copy(g.elbow.quaternion);
                let on = false;
                if (held) {
                    T.setFromMatrixPosition(anchors[s].matrixWorld).applyMatrix4(inv);
                    const y = Math.max(-1.05, Math.min(0.14, tmp.subVectors(T, O).dot(a)));
                    tmp.copy(O).addScaledVector(a, y); on = tmp.distanceTo(T) < (s === 'R' && stick.userData.hold != null ? stick.userData.hold : 0.06); T.copy(tmp);
                }
                if (on) {
                    // il gomito resta vicino a quello della posa e gira quanto basta perché l'avambraccio non si torca troppo
                    want.set(0, -1, 0).applyQuaternion(g.arm.quaternion).multiplyScalar(0.8).add(PREF[s]).normalize();
                    follow(c, A.position, T, a, want, K.grip[s]);
                }
                c.w = c.w == null ? +on : Math.max(0, Math.min(1, c.w + (on ? 0.14 : -0.14)));
                if (!on && c.w === 0) c.phi = null;
                if (c.w > 0) { A.quaternion.slerp(c.arm, c.w); E.quaternion.slerp(c.elbow, c.w); }
                A.updateMatrixWorld(true);
            }
        };
    }

    // capelli: ciocche chiare e scure, altrimenti sembrano una cuffia
    function hairMaterial() {
        const m = new THREE.MeshStandardMaterial({ roughness: 0.85 });
        m.onBeforeCompile = sh => {
            sh.vertexShader = 'varying vec3 vHair;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHair = position;');
            sh.fragmentShader = `varying vec3 vHair;
float hairNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float hs = hairNoise(vec2(vHair.z * 420.0 + vHair.x * 60.0, vHair.y * 45.0)) * 0.6 + hairNoise(vec2(vHair.z * 160.0, vHair.x * 30.0 + vHair.y * 20.0)) * 0.4;
diffuseColor.rgb *= 0.55 + 0.9 * hs;`);
        };
        m.customProgramCacheKey = () => 'hilHair';
        return m;
    }

    // ---------------------------------------------------------------- montaggio
    function skater(o) {
        const K = typeOf(o), kit = o.kit || kitOf(o.jersey);
        if (!K || !K.hasKit(kit)) return null;
        const root = new THREE.Group(), P = K.createPivots(root), field = !o.isRef && !o.isGoalie;
        const guide = {}, anchors = {}, skate = window.HIL_PLAYER_KIT ? window.HIL_PLAYER_KIT.SKATE_K : 1.25;
        P.skateL.scale.setScalar(skate); P.skateR.scale.setScalar(skate);           // come createSkater: le strisce sul fondo ne tengono conto
        for (const s of 'LR') {
            let arm = P['arm' + s], elbow = P['elbow' + s];
            if (field) {
                arm = new THREE.Object3D(); arm.position.copy(P['arm' + s].position); P.body.add(arm);
                elbow = new THREE.Object3D(); elbow.position.copy(P['elbow' + s].position); arm.add(elbow);
            }
            guide[s] = { arm, elbow };
            const h = anchors[s] = new THREE.Object3D(); h.position.set(0, HAND_Y, -0.01); elbow.add(h);
        }
        const body = K.attach(root, P, { kit, colors: o.colors || {}, head: o.head || {}, number: o.number, name: o.name, helmet: o.helmet, club: o.club, logo: o.logo, lod: o.lod, looseHelmet: true });
        if (o.isGoalie) {
            // mano destra: il pugno del bloccatore; sinistra: il centro della tasca, con +X verso chi tira
            body.hands.R.add(anchors.R); anchors.R.position.copy(K.grip);
            body.hands.L.add(anchors.L); anchors.L.position.set(-0.02, -0.17, -0.11); anchors.L.rotation.y = Math.PI / 2;
            body.helmetObj.userData.maskDesign = (window.HIL_GOALIE_MASK && window.HIL_GOALIE_MASK.build({ clubId: o.club, name: o.name, logo: o.logo || null }).userData.maskDesign) || 'model';
        }
        // capelli: solo a capo scoperto (casco lanciato o tolto), altrimenti bucherebbero la calotta
        let hair = null, stick = null;
        const bare = () => body.helmetObj.parent !== P.head || !body.helmetObj.visible || body.helmetObj.rotation.x > 0.4;     // l'ultimo: maschera spinta indietro
        function hairUp() {
            const H = window.HIL_HEADS, h = body.look.head;
            if (!hair) { hair = new THREE.Mesh(undefined, hairMaterial()); hair.rotation.y = Math.PI / 2; hair.castShadow = true; P.head.add(hair); }
            if (hair.userData.look !== h) {
                hair.userData.look = h;
                const v = Math.max(0, H.findVariant(typeof h.face === 'number' ? H.variantInfo(h.face).id : h.face || '')), D = K.data.head, up = 0.88 + 0.10 + K.rest.head;
                hair.geometry = H.hairGeometry(v, D.scale); hair.material.color.set(h.hair == null ? '#2a1d14' : h.hair);
                hair.position.set(D.pos[0], D.pos[1] - up, D.pos[2]); hair.scale.setScalar(1.02);
            }
            hair.visible = true; hair.updateMatrixWorld(true);
        }
        const sync = field ? rigArms(P, guide, anchors, K) : null, update = body.skeleton.update;
        body.skeleton.update = function () {
            if (sync) sync(stick);
            if (bare() && window.HIL_HEADS) hairUp(); else if (hair) hair.visible = false;
            update.call(this);
        };
        return {
            body, kit,
            setStick(g) { stick = g; if (g && !g.parent) root.add(g); },
            // centro del pugno (mondo): dove sta un oggetto tenuto in mano
            fist(s, out) { return field ? P['elbow' + s].localToWorld(out.fromArray(K.grip[s])) : anchors[s].getWorldPosition(out); },
            fields: {
                mesh: root, hipGroup: P.hip, bodyPivot: P.body, headGroup: P.head, headMesh: null, helmetObj: body.helmetObj, torsoMesh: null, jerseyBones: null,
                leftLegPivot: P.legL, leftKneePivot: P.kneeL, leftSkate: P.skateL, rightLegPivot: P.legR, rightKneePivot: P.kneeR, rightSkate: P.skateR,
                leftArmPivot: guide.L.arm, leftElbowPivot: guide.L.elbow, leftHandAnchor: anchors.L,
                rightArmPivot: guide.R.arm, rightElbowPivot: guide.R.elbow, rightHandAnchor: anchors.R, modelTrapper: !!o.isGoalie
            }
        };
    }

    // farfalla del portiere: stinchi a terra verso i pali, gambali rivolti al tiratore. Rotazioni (x, z) di coscia e, in
    // Eulero, del ginocchio sinistro (destro: specchiato); lift(k): rialzo misurato che appoggia il punto più basso
    const thigh = [0.55, 0.12];
    q1.setFromEuler(new THREE.Euler(thigh[0], 0, -thigh[1])).invert().multiply(q2.setFromEuler(new THREE.Euler(-0.06, 0, -1.46)));
    const kn = new THREE.Euler().setFromQuaternion(q1), knee = [kn.x, kn.y, kn.z];

    const LIFT = [0.0245, 0.0405, 0.042, 0.024, 0.006];    // k = 0, 1/4, 1/2, 3/4, 1
    function goalieLift(k) { const x = Math.max(0, Math.min(1, k)) * 4, i = Math.min(3, Math.floor(x)); return LIFT[i] + (LIFT[i + 1] - LIFT[i]) * (x - i); }

    // dettaglio pieno entro near metri apparenti (come src/graphics/PeopleLod.js: il teleobiettivo avvicina)
    const at = V();
    function updateLod(list, camera, near) {
        const lens = Math.tan(camera.fov * Math.PI / 360) / Math.tan(28 * Math.PI / 180);
        let budget = 1;                                     // un cambio per fotogramma: la grafica della maglia grande si disegna allora
        for (const s of list) {
            const b = s && s.body3D;
            if (!b || !s.mesh.visible || !s.mesh.parent) continue;
            const d = s.mesh.getWorldPosition(at).distanceTo(camera.position) * lens, hi = near > 0 && d < near * (b.lod === 'hi' ? 1.12 : 1);
            if ((b.lod === 'hi') !== hi && budget-- > 0) b.setLod(hi ? 'hi' : 'lo');
        }
    }

    window.HIL_BODIES3D = { skater, kitOf, hasKit: (o) => { const K = typeOf(o); return !!K && K.hasKit(o.kit || kitOf(o.jersey)); }, butterfly: { thigh, knee }, goalieLift, updateLod, armOnStick: follow, CHEST: -0.206 };
})();
