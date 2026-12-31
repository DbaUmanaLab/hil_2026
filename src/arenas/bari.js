// Palazzetto "bari": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // PALESTRA BELLAVISTA — BARI, casa dell'Ortosan Hockey Bari (A.S.D. Rollin' Skate Bari). Capannone con le
    // pareti in pannelli verticali color crema sopra la fascia bassa in blocchi rosso mattone con le porte blu;
    // ai due lati lunghi la copertura è una volta a quarto di cerchio in policarbonato nervato traslucido sugli
    // archi in acciaio, al centro il soffitto piano a pannelli bianchi; due grossi condotti dell'aria spiralati
    // corrono lungo la sala alla base delle volte, coi diffusori tondi, e i fari sono montati sotto. Testate con la
    // fila di finestre in alto; a nord il grande striscione blu "1... 2... 3... VIA!", a sud la bandiera bianca del
    // club col gallo. Grandi teloni di plastica bianca drappeggiati sopra le balaustre, striscione nero del club sul
    // lato delle panchine, tribunetta bassa a gradoni sul lato opposto. Pavimento a piastrelle chiare consumate
    // con le righe viola; balaustre bianche con alcuni pannelli di compensato, niente vetro.
    // Altezze: pareti fino a 11 m, volte fino al soffitto piano a 15 m (sopra la telecamera broadcast, 11,6 m).
    // Texture in assets/textures/bari/ (tools/generate_bari_textures.py).
    // =====================================================================
    function buildBariArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/bari/';
        const XW = -24.5, XE = 22.5, ZL = 40.5, XR = (XW + XE) / 2;
        const LX = XE - XW, LEN = 2 * ZL;
        const WALL = 11.0, VR = 4.0, CEIL = WALL + VR, RED_H = 2.8;
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (c, r, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o || {}));
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : {});
        const flat = (w, h, mat, x, y, z, ry, parent) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (parent || targetGroup).add(m); return m;
        };
        const box = (w, h, d, mat, x, y, z, parent) => {
            const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat);
            m.position.set(x, y, z); (parent || targetGroup).add(m); return m;
        };
        const lit = (t, k) => new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k || 0.12, roughness: 0.8, side: THREE.DoubleSide });
        const winLit = (t, k) => { const m = lit(t, k); m.userData.sunWindow = true; return m; };   // il sole entra di qui
        const steel = std(0x9aa0a6, 0.4, { metalness: 0.6 });
        const darkMat = std(0x26282c, 0.6, { metalness: 0.3 });
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: CEIL - 0.6 };

        // ---------- 1. pavimento attorno alla pista (stesse piastrelle, un po' più scure)
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LEN), HIL_WALLS.floor(0xc9c4b2, 0.6));
        apron.rotation.x = -Math.PI / 2; apron.position.set(XR, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 2. pareti lunghe: fascia rossa con le porte blu, pannelli crema, fari
        const panelMat = (w, h) => new THREE.MeshStandardMaterial({ map: tex('wall_panels.jpg', [w / 4, h / 4]), roughness: 0.75, side: THREE.DoubleSide });
        const redMat = w => new THREE.MeshStandardMaterial({ map: tex('wall_red.jpg', [w / 4, RED_H / 2]), roughness: 0.9, side: THREE.DoubleSide });
        [[XE, -Math.PI / 2, -1], [XW, Math.PI / 2, 1]].forEach(([x, ry, s]) => {
            flat(LEN, RED_H, redMat(LEN), x, RED_H / 2, 0, ry);
            flat(LEN, WALL - RED_H, panelMat(LEN, WALL - RED_H), x, (WALL + RED_H) / 2, 0, ry);
            box(0.12, 0.12, LEN, HIL_SURFACES.material('plaster', 0x8a3a2c), x + s * 0.06, RED_H, 0);           // bordo della fascia rossa
            (s < 0 ? [-30, -6, 18, 34] : [-30, 18, 34]).forEach(z => HIL_DOORS.add(targetGroup, { x: x + s * 0.02, z, ry, w: 2.0, color: 0x2b6aa8 }));
        });
        // ---------- 3. testate: profilo con le volte, finestre alte, striscione VIA! (nord), bandiera del club (sud)
        const gable = new THREE.Shape();
        gable.moveTo(XW, 0); gable.lineTo(XE, 0); gable.lineTo(XE, WALL);
        gable.absarc(XE - VR, WALL, VR, 0, Math.PI / 2, false);
        gable.lineTo(XW + VR, CEIL);
        gable.absarc(XW + VR, WALL, VR, Math.PI / 2, Math.PI, false);
        gable.lineTo(XW, 0);
        const gableGeo = new THREE.ShapeGeometry(gable, 12);
        const gp = gableGeo.attributes.position, gu = gableGeo.attributes.uv;
        for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / 4, gp.getY(i) / 4);
        const gableMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'wall_panels.jpg', { wrap: true }), roughness: 0.75, side: THREE.DoubleSide });
        const winMat = winLit(tex('windows.jpg'), 0.5);
        [-ZL, ZL].forEach(z => {
            const g = new THREE.Mesh(gableGeo, gableMat); g.position.z = z; targetGroup.add(g);
            const dz = z < 0 ? 0.04 : -0.04, ry = z < 0 ? 0 : Math.PI;
            flat(LX, RED_H, redMat(LX), XR, RED_H / 2, z + dz, ry);
            flat(LX - 2 * VR - 2, 2.0, winMat, XR, WALL + 2.1, z + dz * 1.5, ry);        // fila di finestre in alto
            [XR - 14, XR - 3, XR + 9].forEach(x => HIL_DOORS.add(targetGroup, { x, z: z + dz * 1.5, ry, w: 2.0, color: 0x2b6aa8 }));
        });
        flat(11.2, 7.7, lit(tex('banner_via.jpg'), 0.16), XR, 6.9, -ZL + 0.1, 0);
        flat(4.4, 3.5, lit(tex('flag_club.jpg'), 0.12), XR, 9.6, ZL - 0.1, Math.PI);

        // ---------- 4. copertura: volte laterali in policarbonato sugli archi, soffitto piano, condotti, fari
        const vaultMat = winLit(loadFileTexture(T + 'vault.jpg', { wrap: true }), 0.45);
        const vault = (cx, sgn) => {                                        // quarto di cerchio da (parete, WALL) a (cx, CEIL)
            const N = lowQ ? 8 : 14, pos = [], uv = [], idx = [];
            const arcLen = VR * Math.PI / 2;
            for (let i = 0; i <= N; i++) {
                const a = (i / N) * Math.PI / 2;
                const x = cx + sgn * VR * Math.cos(a), y = WALL + VR * Math.sin(a);
                pos.push(x, y, -ZL, x, y, ZL);
                uv.push(0, (i / N) * arcLen / 4, LEN / 4, (i / N) * arcLen / 4);
                if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
            }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx); g.computeVertexNormals();
            ceilGroup.add(new THREE.Mesh(g, vaultMat));
            // archi in acciaio ogni 4 m
            const ribs = [];
            for (let z = -ZL; z <= ZL + 0.01; z += 4) {
                let prev = null;
                for (let i = 0; i <= 8; i++) {
                    const a = (i / 8) * Math.PI / 2, p = V(cx + sgn * (VR - 0.12) * Math.cos(a), WALL + (VR - 0.12) * Math.sin(a), z);
                    if (prev) ribs.push([prev, p, 0.16]);
                    prev = p;
                }
            }
            ribs.push([V(cx + sgn * VR, WALL, -ZL), V(cx + sgn * VR, WALL, ZL), 0.25]);      // cordolo in cima alla parete
            ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(ribs), steel));
        };
        vault(XE - VR, 1);
        vault(XW + VR, -1);
        const ceil = new THREE.Mesh(new THREE.PlaneGeometry(LX - 2 * VR, LEN), new THREE.MeshStandardMaterial({ map: tex('ceiling.jpg', [(LX - 2 * VR) / 4, LEN / 4]), roughness: 0.8, side: THREE.DoubleSide }));
        ceil.rotation.x = Math.PI / 2; ceil.position.set(XR, CEIL, 0);
        ceilGroup.add(ceil);
        const beams = [];
        for (let z = -ZL; z <= ZL + 0.01; z += 4) beams.push([V(XW + VR, CEIL - 0.15, z), V(XE - VR, CEIL - 0.15, z), 0.22]);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(beams), std(0xd8d8d6, 0.6, { metalness: 0.2 })));
        // condotti dell'aria spiralati alla base delle volte, coi diffusori tondi
        const ductTex = loadFileTexture(T + 'duct.jpg', { wrap: true });
        const ductMat = new THREE.MeshStandardMaterial({ map: ductTex, roughness: 0.35, metalness: 0.6 });
        const dt = ductTex.clone(); dt.needsUpdate = true; dt.repeat.set(LEN / 2, 1);
        const ductLong = new THREE.MeshStandardMaterial({ map: dt, roughness: 0.35, metalness: 0.6 });
        [XW + 3.0, XE - 3.0].forEach(x => {
            const d = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, LEN, lowQ ? 12 : 20, 1, true), ductLong);
            d.rotation.x = Math.PI / 2; d.position.set(x, WALL - 0.4, 0);
            ceilGroup.add(d);
            for (let z = -ZL + 6; z < ZL - 4; z += 8) {
                const dif = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 14), ductMat);
                dif.position.set(x, WALL - 1.15, z); ceilGroup.add(dif);
                box(0.5, 0.06, 0.5, darkMat, x, WALL - 1.42, z, ceilGroup);
            }
        });
        // fari alogeni sotto le volte, rivolti verso la pista, e plafoniere sul soffitto piano
        const lampBody = std(0x2a2c30, 0.5, { metalness: 0.4 });
        const lampFace = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        const floods = [];
        [[XE - 1.2, -1], [XW + 1.2, 1]].forEach(([x, s]) => { for (let z = -ZL + 8; z < ZL - 6; z += 10) floods.push([x, WALL - 1.6, z, s]); });
        floods.forEach(([x, y, z, s]) => {
            const g = new THREE.Group();
            g.position.set(x, y, z); g.rotation.z = s * 0.6;
            const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.7), lampBody);
            const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), lampFace);
            f.rotation.y = s * Math.PI / 2; f.position.x = s * 0.12;
            g.add(b, f); ceilGroup.add(g);
            if (!lowQ) { const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6e6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); spr.scale.set(2.2, 2.2, 1); spr.position.set(x + s * 0.3, y, z); ceilGroup.add(spr); }
        });
        const panels = [];
        for (let z = -ZL + 6; z < ZL - 4; z += 8) [XR - 7, XR + 7].forEach(x => panels.push([x, z]));
        const pBody = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.12, 0.6), lampBody, panels.length);
        const pFace = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 0.5).rotateX(Math.PI / 2), lampFace, panels.length);
        panels.forEach(([x, z], i) => { tmpM.makeTranslation(x, CEIL - 0.3, z); pBody.setMatrixAt(i, tmpM); tmpM.makeTranslation(x, CEIL - 0.37, z); pFace.setMatrixAt(i, tmpM); });
        pBody.instanceMatrix.needsUpdate = true; pFace.instanceMatrix.needsUpdate = true;
        ceilGroup.add(pBody, pFace);

        // ---------- 5. teloni di plastica bianca drappeggiati dalla parete sopra le balaustre
        const tarpMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'tarp.jpg', { wrap: true }), roughness: 0.55, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
        const tarp = (xw, s, z0, z1) => {
            const NZ = Math.round((z1 - z0) / 0.5), NA = 8, pos = [], uv = [], idx = [];
            for (let i = 0; i <= NZ; i++) {
                const z = z0 + (z1 - z0) * i / NZ;
                const wave = Math.sin(i * 0.9) * 0.25 + Math.sin(i * 0.37) * 0.35;
                for (let j = 0; j <= NA; j++) {
                    const t = j / NA;
                    const x = xw + s * (0.1 + t * (3.2 + wave)), y = 6.4 - t * 3.1 + Math.sin(t * Math.PI) * (0.5 + wave * 0.4) - (t > 0.9 ? (t - 0.9) * 6 : 0);
                    pos.push(x, y, z); uv.push(i * 0.5 / 4, t);
                    if (i < NZ && j < NA) { const k = i * (NA + 1) + j; idx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2); }
                }
            }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx); g.computeVertexNormals();
            targetGroup.add(new THREE.Mesh(g, tarpMat));
        };
        tarp(XW, 1, -ZL + 0.5, -17);
        tarp(XE, -1, -ZL + 0.5, -24);

        // ---------- 6. striscione nero del club (lato panchine) e tribunetta bassa a gradoni (lato opposto)
        flat(7.0, 4.0, lit(tex('banner_club.jpg'), 0.12), XE - 0.06, 5.2, -14, -Math.PI / 2);
        const ZT = 14, Z0 = 2, STEP_D = 0.8, STEP_H = 0.4, ROWS = 3, X0 = -rinkWidth / 2 - 3.2;
        const concrete = HIL_SURFACES.material('concrete', 0xb4aea4), redFront = HIL_SURFACES.material('plaster', 0x8a3a2c);
        const rowsAt = [];
        for (let k = 0; k < ROWS; k++) {
            const xf = X0 - k * STEP_D, h = 0.6 + k * STEP_H;
            box(STEP_D, h, 2 * ZT, concrete, xf - STEP_D / 2, h / 2, Z0);
            const edge = flat(2 * ZT, 0.12, redFront, xf + 0.005, h - 0.06, Z0, Math.PI / 2);
            edge.geometry = HIL_SURFACES.project(edge.geometry, 'plaster');
            rowsAt.push([xf, h]);
        }
        const xBack = X0 - ROWS * STEP_D;
        if (xBack > XW) box(xBack - XW, 0.6 + ROWS * STEP_H, 2 * ZT, concrete, (xBack + XW) / 2, (0.6 + ROWS * STEP_H) / 2, Z0);
        const rails = [[V(X0 + 0.05, 1.6, Z0 - ZT), V(X0 + 0.05, 1.6, Z0 + ZT), 0.05]];
        for (let z = Z0 - ZT; z <= Z0 + ZT + 0.01; z += 2) rails.push([V(X0 + 0.05, 0.6, z), V(X0 + 0.05, 1.6, z), 0.04]);
        HIL_TERRACE.rail(targetGroup, rails, steel);
        HIL_TERRACE.steps(targetGroup, { front: X0, y: 0.6, d: STEP_D, rise: STEP_H, n: ROWS, v0: Z0 - ZT, v1: Z0 + ZT });

        // ---------- 7. pubblico: seduto sui gradoni e qualcuno in piedi alle testate
        const outfits = [0xd6242c, 0xf8fafc, 0x141416, 0x1e3a8a, 0x4b5563, 0xe5e7eb, 0xd6242c, 0x9ca3af];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z, faceAngle, sitting) => {
            const root = new THREE.Group();
            const mt = jm[Math.floor(Math.random() * jm.length)];
            const legH = sitting ? 0.42 : 0.82;
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, legH, 7), pantsM); lg.position.set(sitting ? 0.18 : 0, legH / 2, lz); root.add(lg); });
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
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: !sitting });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        rowsAt.forEach(([xf, h], k) => {
            for (let z = Z0 - ZT + 0.5; z <= Z0 + ZT - 0.5; z += 0.6) HIL_STANDS.offer(keep * (0.5 - k * 0.08), fan, xf - 0.2, h, z, 0, true);
        });
        for (let z = 20; z <= 36; z += 0.9) HIL_STANDS.offer(keep * 0.2, fan, -rinkWidth / 2 - 1.3 - Math.random(), 0, z, 0, false);
    }

    registerArenaBuilder('bari', buildBariArchitecture);
})();
