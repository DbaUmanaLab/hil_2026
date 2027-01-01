// Palazzetto "villeneuve": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, HIL_FITTINGS, ...).
(function () {
    // =====================================================================
    // GYMNASE FERNAND SCHWARTZ — VILLENEUVE-LA-GARENNE (92), rifatto dalle foto. Travi centinate in lamellare, arcarecci in legno e
    // isolante blu; su tutti e due i lati lunghi i finestroni dai profili gialli sopra la fascia pubblicitaria, con i proiettori a
    // grappoli sui pilastri. Lato panchine (+x): portico in cemento sotto la fascia, con i neon e le porte gialle, e la parete vetrata
    // dietro le panchine. Di fronte (-x) la parete in blocchi tortora a ridosso della pista. Testata +z: bandiere, teli del club e
    // tabellone. Testata -z: il pubblico in piedi dietro le balaustre trasparenti, con la rete che sale fino alle travi.
    // Pezzi: src/graphics/Villeneuve3DModel.js (tools/generate_villeneuve3d.py). Materiali cotti da Blender
    // (tools/generate_villeneuve_materials.py); teli, balaustre e pista: tools/generate_villeneuve_textures.py.
    // =====================================================================
    function buildVilleneuveArchitecture(targetGroup) {
        const preset = getActiveQualityPreset(), lowQ = preset.id === 'low', FIT = window.HIL_FITTINGS;
        const T = 'assets/textures/villeneuve/';
        // misure come nel generatore: XE filo della fascia e dei finestroni (panchine), XR fondo del portico, XW parete di fronte
        const XW = -22.0, XE = 22.2, XR = 26.2, BAY = 8.01, BAYS = 10, ZS = 38.6, ZN = ZS - BAYS * BAY, XC = (XW + XE) / 2, HALF = (XE - XW) / 2;
        const FAS = 4.05, WIN = 4.98, TOP = 9.5, HB = 1.15, LEN = ZS - ZN, CZ = (ZS + ZN) / 2, IN = -Math.PI / 2, OUT = Math.PI / 2;
        const yb = x => TOP + 2.7 * (1 - Math.pow((x - XC) / HALF, 2));          // intradosso delle travi
        arenaCameraRoof = x => cameraMode === 'top' ? 20 : yb(Math.max(XW, Math.min(XE, x))) - 0.35;
        const ceil = new THREE.Group(); targetGroup.add(ceil);
        arenaCeilingHide = { group: ceil, y: 12.3 };                             // nascosto solo nella vista dall'alto
        const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
        const bays = Array.from({ length: BAYS }, (_, i) => ZN + (i + 0.5) * BAY), axes = Array.from({ length: BAYS - 1 }, (_, i) => ZN + (i + 1) * BAY);
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : { wrap: true });
        const baked = (f, o = {}, rep) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(f + '.jpg', rep), normalMap: lowQ ? null : tex(f + '_n.jpg', rep), roughness: 0.85 }, o));
        const lit = (f, k = 0.14, o = {}) => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial(Object.assign({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k, roughness: 0.85, side: THREE.DoubleSide }, o)); };
        const flat = (w, h, mat, x, y, z, ry = 0, parent = targetGroup) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = !!preset.shadows; parent.add(m); return m; };
        const wood = baked('lamellare', { vertexColors: true, roughness: 0.55, color: window.HIL_LINEAR ? new THREE.Color(1.15, 1.12, 1.06) : new THREE.Color(1, 0.96, 0.9) });
        const MATS = { y: wood, r: baked('isolante', { vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex('isolante.jpg'), emissiveIntensity: 0.22 }), a: new THREE.MeshStandardMaterial({ color: 0xdfeaf0, transparent: true, opacity: 0.12, roughness: 0.06, metalness: 0.1, depthWrite: false }) };
        const put = (piece, list, o = {}) => FIT.place(o.group || targetGroup, piece, list, Object.assign({ cell: 17, near: 24, mats: MATS }, o));

        // ---------- 1. pavimento azzurro attorno alla pista, anche sotto il portico
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(XR - XW, LEN), HIL_WALLS.floor(0x5f93b4, 0.6));
        apron.rotation.x = -Math.PI / 2; apron.position.set((XR + XW) / 2, -0.01, CZ); targetGroup.add(apron);

        // ---------- 2. tetto
        put('vl_trave', axes.map(z => at(XC, 0, z)), { group: ceil, cell: 200, near: 200 });
        put('vl_campata', bays.map(z => at(XC, 0, z)), { group: ceil, near: 34 });
        put('vl_sospeso', [-20, 20].map(z => at(XC, yb(XC) - 0.1, z, z > 0 ? Math.PI : 0)), { group: ceil, near: 30 });

        // ---------- 3. lati lunghi: blocchi, fascia, finestroni fra i pilastri, proiettori
        const block = (w, h) => baked('blocchi', { roughness: 0.92 }, [w / 3, h / 1.6]), pan = (w, h) => baked('pannelli', { side: THREE.DoubleSide }, [w / 3, h / 3]);
        flat(LEN, FAS, block(LEN, FAS), XW, FAS / 2, CZ, OUT);
        flat(LEN, FAS, block(LEN, FAS), XR, FAS / 2, CZ, IN);
        const sky = lit('fuori.jpg', 0.5, { roughness: 1 }); sky.userData.sunWindow = true;
        const ads = lit('ads_strip.jpg', 0.1); ads.map.wrapS = THREE.RepeatWrapping;
        const band = new THREE.PlaneGeometry(LEN, 0.75); band.attributes.uv.array.forEach((v, i, a) => { if (!(i % 2)) a[i] = v * LEN / 20; });
        const glow = loadFileTexture(CIT_TEX + 'glow.png');
        [[XW, OUT, 1], [XE, IN, -1]].forEach(([x, ry, n]) => {
            put('vl_finestra', bays.map(z => at(x, WIN, z, ry)));
            bays.forEach((z, i) => flat(7.5, 4.4, sky, x - n * 0.32, WIN + 2.17, z, ry));
            put('vl_pilastro', axes.map(z => at(x, 4.85, z, ry)));
            put('vl_proiettori', axes.map(z => at(x + n * 0.2, 8.75, z, ry)), { near: 30 });
            if (!lowQ) axes.forEach(z => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff6e2, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); g.scale.set(4.2, 2.6, 1); g.position.set(x + n * 1.25, 8.72, z); ceil.add(g); });
            put('vl_fascia', bays.map(z => at(x, FAS, z, ry)));
            put('vl_croce', [bays[2], bays[7]].map(z => at(x, WIN, z, ry)));
            put('vl_clima', [bays[1], bays[5], bays[8]].map(z => at(x, 5.02, z + 1.6 * n, ry)), { near: 20 });
            const a = new THREE.Mesh(band, ads); a.position.set(x + n * 0.06, FAS + 0.375, CZ); a.rotation.y = ry; targetGroup.add(a);
            flat(LEN, 1.5, pan(LEN, 1.5), x - n * 0.05, 10.05, CZ, ry);          // dal finestrone al tetto
            flat(LEN, 0.3, pan(LEN, 0.3), x - n * 0.01, 4.85, CZ, ry);
        });
        flat(LEN, 0.1, MATS.y, XE, FAS - 0.01, CZ, IN);
        put('vl_ventaglio', [-28, 28].map(z => at(XE - 0.1, 5.1, z, IN)), { near: 24 });
        put('vl_canestro', [-20.5, -4, 12].map(z => at(XW + 0.1, 4.95, z, OUT)), { near: 24 });
        put('vl_porta', [-9.5, 16.5].map(z => at(XW, 0, z, OUT)));

        // ---------- 4. portico dietro le panchine
        const slab = new THREE.Mesh(new THREE.PlaneGeometry(XR - XE, LEN), HIL_SURFACES.material('concrete', 0xb4b0a8)); slab.rotation.x = Math.PI / 2; slab.position.set((XR + XE) / 2, FAS, CZ); targetGroup.add(slab);
        put('vl_colonna', axes.map(z => at(XE + 0.05, 0, z)));
        put('vl_neon', bays.flatMap(z => [-2, 2].map(d => at(XE + 1.9, FAS, z + d, OUT))), { near: 18 });
        const hall = new THREE.MeshStandardMaterial({ color: 0xf1ede0, emissive: 0xfff0d0, emissiveIntensity: 0.12, roughness: 0.9 });
        [[-25, 3.2, 1.9], [-6.5, 2.4, 1.3], [12, 3.0, 1.9], [27, 2.4, 1.6]].forEach(([z, w, h]) => flat(w, h, hall, XR - 0.03, 0.9 + h / 2, z, IN));      // pannelli chiari e bacheche
        put('vl_porta', [-31, -16, -1, 8, 20, 33].map(z => at(XR, 0, z, IN)));
        const GX = 20.95, panes = []; for (let z = -16; z < 16; z += 2) panes.push(z + 1);
        put('vl_vetrata', panes.map(z => at(GX, 0, z, IN)), { near: 18 });

        // ---------- 5. testate: lastre beige coi montanti bianchi e i controventi, sotto la fascia i blocchi
        const shape = new THREE.Shape(); shape.moveTo(XW, FAS); shape.lineTo(XE, FAS);
        for (let i = 32; i >= 0; i--) { const x = XW + (XE - XW) * i / 32; shape.lineTo(x, yb(x) + HB + 0.1); }
        const endGeo = new THREE.ShapeGeometry(shape), endMat = pan(3, 3), bandE = new THREE.PlaneGeometry(XE - XW, 0.75);
        endMat.map.repeat.set(1 / 3, 1 / 3); if (endMat.normalMap) endMat.normalMap.repeat.set(1 / 3, 1 / 3);
        bandE.attributes.uv.array.forEach((v, i, a) => { if (!(i % 2)) a[i] = v * (XE - XW) / 20; });
        [[ZN, 0, 1], [ZS, Math.PI, -1]].forEach(([z, ry, n]) => {
            const e = new THREE.Mesh(endGeo, endMat); e.position.z = z; e.receiveShadow = !!preset.shadows; targetGroup.add(e);
            put('vl_testata', [at(XC, 0, z, ry)], { near: 60 });
            flat(XR - XW, FAS, block(XR - XW, FAS), (XR + XW) / 2, FAS / 2, z, ry);
            const a = new THREE.Mesh(bandE, ads); a.position.set(XC, FAS + 0.375, z + n * 0.06); a.rotation.y = ry; targetGroup.add(a);
        });
        // testata del tabellone (lo posiziona index.html): vista dalla pista, da sinistra bandiera francese, teli, tabellone, bandiera ceca
        const zF = ZS - 0.34, hang = (f, w, h, x, y, k) => flat(w, h, lit(f, k), x, y, zF, Math.PI);
        hang('flag_france.jpg', 1.9, 4.5, 9.6, 7.9); hang('banner_white.jpg', 2.1, 4.5, 6.6, 7.95); hang('telo_fdb.jpg', 9.4, 5.2, 0.1, 8.0, 0.1);
        hang('banner_white.jpg', 2.1, 4.5, -6.4, 7.95); hang('flag_czech.jpg', 1.9, 4.5, -13.2, 7.7);
        put('vl_canestro', [at(XC, 3.3, ZS - 0.02, Math.PI)], { near: 24 });
        // stendardi fra i finestroni
        [1, 4, 7].forEach(i => flat(1.3, 3.7, lit('banner_club.jpg'), XW + 0.42, 7.1, axes[i], OUT));
        flat(1.7, 3.6, lit('flag_canada.jpg'), XW + 0.42, 7.2, axes[8] - 2.0, OUT);

        // ---------- 6. testata del pubblico: due gradini, telo azzurro del club, rete dal vetro alle travi
        const concrete = HIL_SURFACES.material('concrete', 0xa3a39f), ROWS = [[-37.35, 0], [-38.75, 0.32], [-40.1, 0.64]];
        ROWS.slice(1).forEach(([z, h]) => { const d = z + 0.65 - ZN, s = new THREE.Mesh(HIL_SURFACES.geo(36, h, d, concrete), concrete); s.position.set(0, h / 2, ZN + d / 2); s.receiveShadow = !!preset.shadows; targetGroup.add(s); });
        for (let i = -2; i <= 2; i++) flat(7.2, 0.85, lit('telo_tribuna.jpg'), i * 7.9, 3.5, ZN + 0.06);
        const net = (w, h, op) => new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { repeat: [w / 0.14, h / 0.14] }), transparent: true, alphaTest: 0.04, opacity: op, side: THREE.DoubleSide, depthWrite: false, color: 0xd8dad8 });
        const NH = 7.3; flat(36, NH, net(36, NH, 0.34), 0, 2.45 + NH / 2, -36.35, 0, ceil);
        put('vl_cavo', [-2, -1, 0, 1, 2].map(i => at(i * 7.3, 2.62, -36.35)).concat([-2, -1, 0, 1, 2].map(i => at(i * 7.3, 9.82, -36.35))), { group: ceil });
        flat(32, 6.6, net(32, 6.6, 0.24), GX, 2.4 + 3.3, 0, IN, ceil);

        // ---------- 7. pubblico: in piedi dietro i vetri della testata e sotto il portico
        const outfits = [0x38b6e8, 0x182a50, 0x0b0b0f, 0xf8fafc, 0x374151, 0x38b6e8, 0x7c2d12, 0x1d4ed8];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xc99178, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
        const fan = (x, y, z, faceAngle) => {
            const root = new THREE.Group();
            const mat = jm[Math.floor(Math.random() * jm.length)];
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM); lg.position.set(0, 0.41, lz); root.add(lg); });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(0, 0.82, 0);
            root.add(bodyPivot);
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), mat); torso.position.y = 0.27; bodyPivot.add(torso);
            const headGroup = new THREE.Group(); headGroup.position.y = 0.69;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
            const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.x = -0.015;
            headGroup.add(head, hair); bodyPivot.add(headGroup);
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = faceAngle + (Math.random() - 0.5) * 0.3;
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale(), jit = k => (Math.random() - 0.5) * k;   // pubblico in base all'importanza della partita (index.html)
        ROWS.forEach(([z, h]) => { for (let x = -15.5; x <= 15.5; x += 0.72) HIL_STANDS.offer(keep * 0.62, fan, x + jit(0.2), h, z + jit(0.25), -Math.PI / 2 + Math.atan2(x, 30) * 0.5); });
        for (let z = -30; z <= 30; z += 0.95) HIL_STANDS.offer(keep * 0.34, fan, 22.9 + Math.random() * 1.1, 0, z + jit(0.3), Math.PI);

        // di sera i finestroni sono neri, con appena il riflesso della sala
        registerArenaNightHook(night => { sky.color.setHex(night ? 0x10141c : 0xffffff); sky.emissiveIntensity = night ? 0.02 : 0.55; });
    }

    registerArenaBuilder('villeneuve', buildVilleneuveArchitecture);
})();
