// Palazzetto "zlin": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, crowdMembers, mergeBeamGeometry, crowdAttendanceScale, ...).
(function () {
    // =====================================================================
    // PSG ARÉNA — ZLÍN (Repubblica Ceca), casa dell'IHC Devils Zlín. Palazzetto del ghiaccio:
    //  - copertura a due falde leggermente curve, a punta sul colmo, su grandi travi in legno lamellare (una ogni 6 m) col soffitto in perline
    //    di legno; sotto, due passerelle reticolari scure lungo la sala coi fari tondi a LED e i condotti dell'aria
    //    argentati;
    //  - lato panchine: la parete gialla degli spogliatoi con le porte DOMÁCÍ / HOSTÉ dietro le rispettive panchine
    //    e sopra la galleria coi seggiolini gialli e blu, l'unica tribuna sui lati lunghi; lato opposto: solo il
    //    corridoio rialzato con la ringhiera, dove si guarda in piedi;
    //  - testata nord: la grande vetrata a punta, trasparente, coi telai blu: fuori gli alberi della collina, un
    //    edificio basso e il prato (di sera al buio); davanti la curva, metà gialla e metà blu; testata sud: parete bianca
    //    col tabellone e lo striscione del club; pareti bianche con la fila di finestre in alto.
    // Pavimento a piastrelle azzurre con la riga centrale rossa larga; balaustre bianche col piede giallo e i vetri.
    // Altezze: pareti 13 m, colmo 18 m; passerelle (fondo a 14 m) a x = ±11 e condotti a x = ±17: fuori dalle
    // telecamere (broadcast a 11,6 m fino a |x| = 10, dall'alto fino a 15 m entro |x| = 6).
    // Texture in assets/textures/zlin/ (tools/generate_zlin_textures.py).
    // =====================================================================
    function buildZlinArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/zlin/';
        const XW = -30, XE = 30, ZN = -44, ZS = 42;
        const LX = XE - XW, LEN = ZS - ZN, ZM = (ZN + ZS) / 2;
        const EAVE = 13, RISE = 5;
        // due falde leggermente curve (convesse) che si incontrano a punta al colmo, come il profilo della vetrata
        const roofY = x => EAVE + RISE * (1 - Math.pow(Math.min(1, Math.abs(x) / (LX / 2)), 1.3));
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4(), dummy = new THREE.Object3D();
        const std = (c, r, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o || {}));
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : {});
        const flat = (w, h, mat, x, y, z, ry, parent) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (parent || targetGroup).add(m); return m;
        };
        const box = (w, h, d, mat, x, y, z, parent) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            m.position.set(x, y, z); (parent || targetGroup).add(m); return m;
        };
        const lit = (t, k) => new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k || 0.12, roughness: 0.8, side: THREE.DoubleSide });
        const winLit = (t, k) => { const m = lit(t, k); m.userData.sunWindow = true; return m; };
        const white = (w, h) => new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.9, side: THREE.DoubleSide });
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: EAVE - 0.5 };

        // ---------- 1. pavimento attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LEN), std(0x8e9296, 0.75));
        apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.01, ZM);
        targetGroup.add(apron);

        // ---------- 2. copertura: soffitto in perline sull'arco, travi curve in lamellare, passerelle, condotti, fari
        const N = lowQ ? 16 : 30, pos = [], uv = [], idx = [];
        for (let i = 0; i <= N; i++) {
            const x = XW + (i / N) * LX, y = roofY(x) + 0.05;
            pos.push(x, y, ZN, x, y, ZS);
            uv.push(i / N * LX / 4, 0, i / N * LX / 4, LEN / 4);
            if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
        }
        const roofGeo = new THREE.BufferGeometry();
        roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        roofGeo.setIndex(idx); roofGeo.computeVertexNormals();
        ceilGroup.add(new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'planks.jpg', { wrap: true }), roughness: 0.75, side: THREE.DoubleSide })));
        // travi curve in legno lamellare (sezione 0,5 m), ogni 6 m, dalle pareti al colmo
        const glulam = [];
        const SEG = lowQ ? 10 : 20;
        for (let z = ZN + 3; z <= ZS - 2.9; z += 6) {
            let prev = null;
            for (let i = 0; i <= SEG; i++) {
                const x = XW + (i / SEG) * LX, p = V(x, roofY(x) - 0.32, z);
                if (prev) glulam.push([prev, p, 0.55]);
                prev = p;
            }
        }
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(glulam), window.HIL_ARENA_MATS.wood(new THREE.MeshStandardMaterial({ color: 0xc88442, roughness: 0.6 }))));
        // passerelle reticolari scure lungo la sala (a x = ±11), appese al tetto
        const BX = 11, BY0 = 14.0, BY1 = 15.0, BW = 0.8;
        const bridges = [];
        [-BX, BX].forEach(x => {
            [-BW / 2, BW / 2].forEach(dx => [BY0, BY1].forEach(y => bridges.push([V(x + dx, y, ZN + 2), V(x + dx, y, ZS - 2), 0.08])));
            for (let z = ZN + 2, k = 0; z <= ZS - 2.01; z += 2, k++) {
                [-BW / 2, BW / 2].forEach(dx => {
                    bridges.push([V(x + dx, BY0, z), V(x + dx, BY1, z), 0.05]);
                    if (!lowQ) bridges.push([V(x + dx, k % 2 ? BY0 : BY1, z), V(x + dx, k % 2 ? BY1 : BY0, z + 2), 0.04]);
                });
                bridges.push([V(x - BW / 2, BY0, z), V(x + BW / 2, BY0, z), 0.04]);
                if (k % 3 === 0) bridges.push([V(x, BY1, z), V(x, roofY(x) - 0.2, z), 0.03]);   // tiranti al tetto
            }
        });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(bridges), std(0x1e2a44, 0.5, { metalness: 0.5 })));
        // fari tondi a LED sotto le passerelle e lungo le travi verso le pareti
        const lamps = [];
        [-BX, BX].forEach(x => { for (let z = ZN + 4; z <= ZS - 4; z += lowQ ? 4 : 3) lamps.push([x, BY0 - 0.25, z]); });
        for (let z = ZN + 3; z <= ZS - 2.9; z += 6) [-21, 21].forEach(x => lamps.push([x, roofY(x) - 0.75, z]));
        const lBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.3, 0.22, 14), std(0x2a2c30, 0.45, { metalness: 0.5 }), lamps.length);
        const lFace = new THREE.InstancedMesh(new THREE.CircleGeometry(0.24, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfffbf0, side: THREE.DoubleSide }), lamps.length);
        lamps.forEach(([x, y, z], i) => {
            tmpM.makeTranslation(x, y, z); lBody.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(x, y - 0.115, z); lFace.setMatrixAt(i, tmpM);
        });
        lBody.instanceMatrix.needsUpdate = true; lFace.instanceMatrix.needsUpdate = true;
        ceilGroup.add(lBody, lFace);
        if (!lowQ) {
            // alone di ogni faro: si vede acceso (di giorno lo spegne setupGenericDaylight)
            const glowM = new THREE.SpriteMaterial({ map: loadFileTexture(CIT_TEX + 'glow.png'), color: 0xfff6e6, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
            lamps.forEach(([x, y, z]) => { const g = new THREE.Sprite(glowM); g.scale.set(2.8, 2.8, 1); g.position.set(x, y - 0.2, z); ceilGroup.add(g); });
        }
        // condotti dell'aria argentati spiralati lungo la sala
        const ductTex = loadFileTexture(T + 'duct.jpg', { repeat: [LEN / 2, 1] });
        const ductMat = new THREE.MeshStandardMaterial({ map: ductTex, roughness: 0.35, metalness: 0.6 });
        [-17, 17].forEach(x => {
            const d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, LEN - 4, lowQ ? 12 : 20, 1, true), ductMat);
            d.rotation.x = Math.PI / 2; d.position.set(x, roofY(x) - 1.3, ZM);
            ceilGroup.add(d);
        });

        // ---------- 3. pareti e testate
        const gable = new THREE.Shape();
        gable.moveTo(XW, 0); gable.lineTo(XE, 0); gable.lineTo(XE, EAVE);
        for (let i = 1; i <= 24; i++) { const x = XE - (i / 24) * LX; gable.lineTo(x, roofY(x)); }
        gable.lineTo(XW, 0);
        const gableGeo = new THREE.ShapeGeometry(gable);
        const gp = gableGeo.attributes.position, gu = gableGeo.attributes.uv;
        for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / 6, gp.getY(i) / 6);
        // nord: la grande vetrata trasparente (da qui entra il sole), coi telai blu a riquadri di 3 m
        const glassN = new THREE.MeshBasicMaterial({ color: 0xd6e8f4, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
        glassN.userData.sunWindow = true;
        const gN = new THREE.Mesh(gableGeo, glassN); gN.position.z = ZN; gN.renderOrder = 3; targetGroup.add(gN);
        const mull = [];
        for (let x = XW; x <= XE + 0.01; x += 3) mull.push([V(x, 0, ZN + 0.05), V(x, roofY(x), ZN + 0.05), x % 15 === 0 ? 0.22 : 0.12]);
        for (let y = 3; y < EAVE + RISE; y += 3) {
            // traverse fino al profilo del tetto: |x| dove roofY(x) = y
            const t = y >= EAVE ? Math.pow(Math.max(0, 1 - (y - EAVE) / RISE), 1 / 1.3) * (LX / 2) : LX / 2;
            if (t > 0.5) mull.push([V(-t, y, ZN + 0.05), V(t, y, ZN + 0.05), 0.1]);
        }
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(mull), std(0x24468c, 0.5, { metalness: 0.4 })));
        // fuori: prato, un edificio basso bianco, alberi in 3D davanti al fondale della collina boscosa
        const outside = new THREE.Group();
        targetGroup.add(outside);
        const grassM = std(0x56743f, 0.95), bushM = std(0x3c6a3a, 0.85), trunkM = std(0x5a4632, 0.9);
        const backM = new THREE.MeshBasicMaterial({ map: tex('outside.jpg'), fog: false });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 70), grassM);
        ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.03, ZN - 35); outside.add(ground);
        const back = new THREE.Mesh(new THREE.PlaneGeometry(240, 54), backM);
        back.position.set(0, 20, ZN - 68); outside.add(back);
        const bld = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 9), std(0xe4e4de, 0.85));
        bld.position.set(-16, 2.75, ZN - 34); outside.add(bld);                    // oltre i 75 m: fuori dal guscio d'ombra del giorno
        const NT = lowQ ? 14 : 34, rngT = (() => { let a = 4242; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
        const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bushM, NT);
        const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 1, 6), trunkM, NT);
        // solo gli alberi piazzati: un'istanza lasciata vuota resterebbe nell'origine, cioè a centro pista
        let nt = 0;
        for (let i = 0; i < NT; i++) {
            const x = -70 + rngT() * 140, z = ZN - 8 - rngT() * 50, h = 8 + rngT() * 12, r = 3 + rngT() * 3;
            if (Math.abs(x + 16) < 10 && Math.abs(z - (ZN - 34)) < 7) continue;      // non dentro l'edificio
            dummy.position.set(x, h * 0.35, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, h * 0.7, 1); dummy.updateMatrix(); trunks.setMatrixAt(nt, dummy.matrix);
            dummy.position.set(x, h * 0.7, z); dummy.scale.set(r, h * 0.45, r); dummy.updateMatrix(); crowns.setMatrixAt(nt, dummy.matrix);
            nt++;
        }
        crowns.count = trunks.count = nt;
        crowns.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
        outside.add(crowns, trunks);
        // di sera fuori è buio: fondale e alberi quasi neri (i fari del palazzetto non arrivano là fuori)
        const outCols = [[backM, backM.color.getHex()], [grassM, grassM.color.getHex()], [bushM, bushM.color.getHex()], [trunkM, trunkM.color.getHex()], [bld.material, bld.material.color.getHex()]];
        registerArenaNightHook(isNight => {
            outCols.forEach(([m, c]) => { m.color.setHex(c); if (isNight) m.color.multiplyScalar(m === backM ? 0.1 : 0.16).lerp(new THREE.Color(0x0b1424), 0.25); });
        });
        // sud: parete bianca, finestre in alto, striscione del club (il tabellone lo mette applyScoreboardLayout)
        const gS = new THREE.Mesh(gableGeo, white()); gS.position.z = ZS; targetGroup.add(gS);
        const winMat = winLit(loadFileTexture(T + 'windows.jpg', { repeat: [LEN / 8, 1] }), 0.4);
        flat(36, 2.6, winLit(loadFileTexture(T + 'windows.jpg', { repeat: [36 / 8, 1] }), 0.4), 0, 11.0, ZS - 0.04, Math.PI);
        flat(7.0, 4.0, lit(tex('banner_club.jpg'), 0.12), 15, 6.0, ZS - 0.06, Math.PI);
        // lati lunghi: pareti bianche con la fila di finestre sugli alberi
        [[XW, Math.PI / 2], [XE, -Math.PI / 2]].forEach(([x, ry]) => {
            flat(LEN, EAVE, white(), x, EAVE / 2, ZM, ry);
            flat(LEN - 6, 2.6, winMat, x - Math.sign(x) * 0.04, 10.6, ZM, ry);
        });

        // ---------- 4. tribune (gradoni pieni, seggiolini con lo schienale, pubblico)
        const treads = [];                                   // [cx, cz, sx, h, sz]
        const seats = [];                                    // [x, y, z, faceRy, colorKey]
        // stand rettilineo: axis 'x' (lati lunghi, sign = lato) o 'z' (testata nord, sign = -1)
        const stand = ({ axis, sign, front, from, to, base, rows, D = 0.8, rise = 0.42, wall, color }) => {
            for (let k = 0; k <= rows; k++) {
                const last = k === rows;
                const a0 = front + k * D, dep = last ? Math.max(0, wall - a0) : D;
                if (dep <= 0.02) continue;
                const h = base + (last ? rows : k + 1) * rise;
                const ca = sign * (a0 + dep / 2), cb = (from + to) / 2, len = to - from;
                treads.push(axis === 'x' ? [ca, cb, dep, h, len] : [cb, ca, len, h, dep]);
                if (last) continue;
                for (let b = from + 0.4; b <= to - 0.4; b += 0.55) {
                    if (((b - from) % 9) < 1.0) continue;                     // scale ogni 9 m
                    const a = sign * (a0 + D - 0.36);
                    if (axis === 'x') seats.push([a, h, b, sign < 0 ? 0 : Math.PI, color(b)]);
                    else seats.push([b, h, a, -Math.PI / 2, color(b)]);
                }
            }
        };
        // lato del tavolo cronometristi (-X): niente tribuna, solo il corridoio rialzato (vedi sotto)
        // lato panchine (+X): sopra la parete degli spogliatoi la galleria, gialla a nord e blu a sud
        const GAL_X = 22.6, GAL_Y = 4.2;
        stand({ axis: 'x', sign: 1, front: GAL_X + 0.6, from: -32, to: 32, base: GAL_Y, rows: lowQ ? 4 : 5, wall: XE, color: z => (z < 0 ? 'yellow' : 'blue') });
        // testata nord: tribunetta gialla davanti alla vetrata
        stand({ axis: 'z', sign: -1, front: 39.6, from: -20, to: 20, base: 0.9, rows: lowQ ? 4 : 5, wall: -ZN - 0.4, color: x => (x < 0 ? 'yellow' : 'blue') });
        const concrete = std(0x9a9c9e, 0.9);
        const tIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), concrete, treads.length);
        treads.forEach(([cx, cz, sx, h, sz], i) => {
            dummy.position.set(cx, h / 2, cz); dummy.rotation.set(0, 0, 0); dummy.scale.set(sx, h, sz); dummy.updateMatrix();
            tIM.setMatrixAt(i, dummy.matrix);
        });
        tIM.instanceMatrix.needsUpdate = true;
        targetGroup.add(tIM);
        const seatMats = { blue: std(0x1f3f9e, 0.45), yellow: std(0xf0c020, 0.45) };
        Object.entries(seatMats).forEach(([key, mat]) => {
            const list = seats.filter(s => s[4] === key);
            if (!list.length) return;
            const sIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.06, 0.44), mat, list.length);
            const bIM = lowQ ? null : new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.4, 0.44), mat, list.length);
            list.forEach(([x, y, z, ry], i) => {
                dummy.position.set(x, y + 0.42, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                sIM.setMatrixAt(i, dummy.matrix);
                if (bIM) { dummy.translateX(-0.2); dummy.position.y += 0.22; dummy.updateMatrix(); bIM.setMatrixAt(i, dummy.matrix); }
            });
            sIM.instanceMatrix.needsUpdate = true; targetGroup.add(sIM);
            if (bIM) { bIM.instanceMatrix.needsUpdate = true; targetGroup.add(bIM); }
        });
        // corridoio rialzato sul lato -X: piano a 2,4 m dal vetro alla parete, fronte bianco, ringhiera col vetro
        const CORR_X = 22.3, CORR_Y = 2.4;
        box(-XW - CORR_X, 0.25, 68, std(0x9a9c9e, 0.85), -(CORR_X - XW) / 2, CORR_Y - 0.125, 0);
        flat(68, CORR_Y, new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.85, side: THREE.DoubleSide }), -CORR_X, CORR_Y / 2, 0, Math.PI / 2);
        // parete gialla degli spogliatoi sotto la galleria, con le porte dietro le panchine (casa a +z, ospiti a -z)
        flat(64, GAL_Y, new THREE.MeshStandardMaterial({ map: tex('wall_yellow.jpg', [64 / 8, 1]), roughness: 0.85 }), GAL_X, GAL_Y / 2, 0, -Math.PI / 2);
        flat(1.6, 2.2, new THREE.MeshStandardMaterial({ map: tex('door_home.jpg'), roughness: 0.6 }), GAL_X - 0.03, 1.1, 9.5, -Math.PI / 2);
        flat(1.6, 2.2, new THREE.MeshStandardMaterial({ map: tex('door_away.jpg'), roughness: 0.6 }), GAL_X - 0.03, 1.1, -9.5, -Math.PI / 2);
        [-24, 24].forEach(z => flat(1.4, 2.2, std(0x8a8d92, 0.6), GAL_X - 0.03, 1.1, z, -Math.PI / 2));
        box(XE - GAL_X, 0.3, 64, concrete, (GAL_X + XE) / 2, GAL_Y - 0.15, 0);         // solaio della galleria
        // ringhiere scure col vetro davanti alle tribune
        const rails = [];
        const glassM = new THREE.MeshBasicMaterial({ color: 0xdbe7ef, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
        [[-CORR_X, CORR_Y, -34, 34, 'x'], [GAL_X + 0.55, GAL_Y + 0.42, -32, 32, 'x'], [-39.55, 0.9 + 0.42, -20, 20, 'z']].forEach(([a, y, b0, b1, axis]) => {
            const P = (b, yy) => (axis === 'x' ? V(a, yy, b) : V(b, yy, a));
            rails.push([P(b0, y + 1.0), P(b1, y + 1.0), 0.05]);
            for (let b = b0; b <= b1 + 0.01; b += 2) rails.push([P(b, y), P(b, y + 1.0), 0.035]);
            const g = flat(b1 - b0, 0.9, glassM, axis === 'x' ? a : (b0 + b1) / 2, y + 0.5, axis === 'x' ? (b0 + b1) / 2 : a, axis === 'x' ? Math.PI / 2 : 0);
            g.renderOrder = 2;
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(rails), std(0x1e2a44, 0.5, { metalness: 0.5 })));

        // ---------- 5. pubblico seduto
        const outfits = [0x1d2f7a, 0xf2c21b, 0xf2f2f2, 0x141416, 0x4b5563, 0x1d2f7a, 0x9ca3af, 0xc0262c];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        // standing: in piedi (corridoio rialzato), altrimenti seduto sul seggiolino
        const fan = (x, y, z, faceAngle, standing = false) => {
            const root = new THREE.Group();
            const mt = jm[Math.floor(Math.random() * jm.length)];
            const legH = standing ? 0.82 : 0.42;
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, legH, 7), pantsM); lg.position.set(standing ? 0 : 0.18, legH / 2, lz); root.add(lg); });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(0, legH, 0);
            root.add(bodyPivot);
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), mt); torso.position.y = 0.27; bodyPivot.add(torso);
            const headGroup = new THREE.Group(); headGroup.position.y = 0.69;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
            const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.x = -0.015;
            headGroup.add(head, hair); bodyPivot.add(headGroup);
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mt); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = faceAngle + (Math.random() - 0.5) * 0.3;
            const childLift = maybeMakeCrowdChild(root, headGroup, !standing);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing });
        };
        // affluenza della partita (index.html): a pari affluenza circa quanto Cittadella
        const keep = preset.crowdKeepRatio * crowdAttendanceScale() * 0.12;
        // sul corridoio rialzato la gente guarda in piedi, appoggiata alla ringhiera
        for (let z = -32; z <= 32; z += 0.9) if (Math.random() < keep * 2.2) fan(-CORR_X - 0.45 - Math.random() * 0.3, CORR_Y, z, (Math.random() - 0.5) * 0.4, true);
        seats.forEach(([x, h, z, ry]) => {
            if (Math.random() < keep) {
                const f = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));      // avanti del seggiolino (verso la pista)
                fan(x + f.x * 0.04, h, z + f.z * 0.04, ry);
            }
        });
    }

    registerArenaBuilder('zlin', buildZlinArchitecture);
})();
