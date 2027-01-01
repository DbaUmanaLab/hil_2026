// Palazzetto "rethel": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, HIL_FITTINGS, ...).
(function () {
    // =====================================================================
    // GYMNASE ANDRÉ CHAUSSON — RETHEL (08), casa dei Diables Rethelois, rifatto dalle foto e dal video di una partita.
    // Tetto piano: travi diritte in lamellare molto alte, arcarecci in legno, lamiera grecata e due strisce di lucernario; sotto,
    // strisce radianti e canestri ripiegati. Lato panchine (+x): doghe orizzontali di pino, colonne tonde grigie, due soli finestroni
    // alti e stretti, finestra a nastro dietro i cartelloni bassi. Testata +z: parete d'arrampicata grigia col triangolo chiaro,
    // tabellone e pubblico sulla pedana. Testata -z: muro bianco, loggia ocra, porte vetrate. Lato tribuna (-x): corridoio,
    // parapetto zincato, seggiolini bianchi, riparo trasparente davanti al tavolo e postazione della diretta.
    // Pezzi: src/graphics/Rethel3DModel.js (tools/generate_rethel3d.py). Materiali cotti da Blender
    // (tools/generate_rethel_materials.py); pista, balaustre e cartelloni: tools/generate_rethel_textures.py.
    // =====================================================================
    function buildRethelArchitecture(targetGroup) {
        const preset = getActiveQualityPreset(), lowQ = preset.id === 'low', FIT = window.HIL_FITTINGS;
        const T = 'assets/textures/rethel/';
        // misure come nel generatore: SOT intradosso delle travi, HB la loro altezza, BAY il passo delle colonne
        const XW = -28.4, XE = 21.6, ZL = 42, BAY = 9.3, SOT = 10.5, HB = 1.95, DECK = SOT + HB, XC = (XW + XE) / 2, LX = XE - XW, LEN = 2 * ZL;
        const IN = -Math.PI / 2, OUT = Math.PI / 2;
        arenaCameraRoof = () => cameraMode === 'top' ? 20 : SOT - 0.35;
        const ceil = new THREE.Group(); targetGroup.add(ceil);
        arenaCeilingHide = { group: ceil, y: DECK };                             // nascosto solo nella vista dall'alto
        const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
        const axes = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => i * BAY), bays = axes.slice(0, 8).map(z => z + BAY / 2);
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : { wrap: true });
        const baked = (f, o = {}, rep) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(f + '.jpg', rep), normalMap: lowQ ? null : tex(f + '_n.jpg', rep), roughness: 0.8 }, o));
        const lit = (f, k = 0.1, o = {}) => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial(Object.assign({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k, roughness: 0.8, side: THREE.DoubleSide }, o)); };
        const flat = (w, h, mat, x, y, z, ry = 0, parent = targetGroup) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = !!preset.shadows; parent.add(m); return m; };
        const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat); m.position.set(x, y, z); m.receiveShadow = !!preset.shadows; targetGroup.add(m); return m; };
        const paint = (w, h, c, x, y, z, ry, parent) => { const m = HIL_SURFACES.material('plaster', c), p = flat(w, h, m, x, y, z, ry, parent); HIL_SURFACES.fit(p.geometry, w, h, 'plaster'); return p; };
        const MATS = { y: baked('lamellare', { vertexColors: true, roughness: 0.5, color: window.HIL_LINEAR ? new THREE.Color(0.92, 0.74, 0.58) : new THREE.Color(0.96, 0.84, 0.72) }),
            a: new THREE.MeshStandardMaterial({ color: 0xdfeaf0, transparent: true, opacity: 0.13, roughness: 0.06, metalness: 0.1, depthWrite: false }) };
        const put = (piece, list, o = {}) => FIT.place(o.group || targetGroup, piece, list, Object.assign({ cell: 19, near: 24, mats: MATS }, o));

        // ---------- 1. pavimento attorno alla pista, grigio nel corridoio della tribuna
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LEN), HIL_WALLS.floor(0x8f9498, 0.6));
        apron.rotation.x = -Math.PI / 2; apron.position.set(XC, -0.01, 0); targetGroup.add(apron);

        // ---------- 2. tetto: travi, lamiera e arcarecci, lucernari, strisce radianti, canestri ripiegati
        put('rt_trave', axes.map(z => at(XC, 0, z)), { group: ceil, cell: 200, near: 200 });
        put('rt_campata', [-BAY * 4.5].concat(bays, BAY * 4.5).map(z => at(XC, 0, z)), { group: ceil, near: 32 });
        const sky = new THREE.MeshBasicMaterial({ color: 0xeaf2fa, side: THREE.DoubleSide }); sky.userData.sunWindow = true;
        const sg = new THREE.PlaneGeometry(LX - 1, 1.5).rotateX(Math.PI / 2);
        [-0.5, 0.5].forEach(k => { const m = new THREE.Mesh(sg, sky); m.position.set(XC, DECK - 0.012, k * BAY); ceil.add(m); });
        put('rt_radiante', [-1, 1].flatMap(s => [-15.2, -2.6, 10].map(x => at(x, SOT - 0.55, s * BAY * 1.72))), { group: ceil });
        put('rt_canestro', [-13.2, 0.6, 13.2].map(z => at(18.6, SOT + 0.4, z, IN)).concat([-13.2, 13.2].map(z => at(-17.5, SOT + 0.4, z, OUT)), [at(-5.5, SOT + 0.4, -31, 0), at(-9.5, SOT + 0.4, 33.5, OUT)]), { group: ceil });

        // ---------- 3. lato panchine: doghe, colonne, finestroni, nastro basso e cartelloni
        const WOOD = 2.6, WT = 9.7, dm = baked('doghe', { roughness: 0.62, color: window.HIL_LINEAR ? new THREE.Color(0.86, 0.72, 0.56) : new THREE.Color(0.93, 0.84, 0.74) }, [LEN / 3, (WT - WOOD) / 1.2]);
        paint(LEN, 1.25, 0xb9b6ae, XE, 0.62, 0, IN);
        flat(LEN, WT - WOOD, dm, XE, (WT + WOOD) / 2, 0, IN);
        paint(LEN, DECK - WT + 0.2, 0xcfdbe2, XE, (DECK + WT + 0.2) / 2, 0, IN);
        const day = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f7ff, emissiveIntensity: 0.9, roughness: 1, side: THREE.DoubleSide }); day.userData.sunWindow = true;
        flat(LEN, 1.4, day, XE + 0.02, 1.92, 0, IN);
        put('rt_nastro', bays.map(z => at(XE - 0.04, 1.24, z, IN)));
        put('rt_colonna', axes.map(z => at(XE - 0.34, 0, z, IN)), { cell: 30 });
        [-1, 1].forEach(s => { const z = s * 16.95; put('rt_finestra', [at(XE - 0.03, WOOD + 0.15, z, IN)], { near: 34 }); flat(1.9, 6.5, day, XE - 0.02, WOOD + 3.45, z, IN); });
        // cartelloni: [casella, x o z, quota, larghezza, altezza]; la casella è l'ordine di AD in generate_rethel_textures.py
        const C = ['rethel', 'grandest', 'elite', 'club', 'pays', 'depart', 'rouge', 'ecole', 'gymnase', 'aisne', 'partenaire', 'sud', 'navy', 'bleu', 'benev', 'hockey'];
        const pos = [], uv = [], idx = [];
        const sign = (k, z, y, w, h, x) => {
            const i = C.indexOf(k), u = i % 4 / 4, v = 1 - Math.floor(i / 4) / 4 - 0.25, n = pos.length / 3;
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { pos.push(x, y + b * h / 2, z + a * w / 2); uv.push(u + (a + 1) / 8, v + (b + 1) / 8); });
            idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
        };
        const row = ['aisne', 'hockey', 'sud', 'partenaire', 'elite', 'bleu', 'navy', 'gymnase', 'depart', 'benev', 'club', 'rethel', 'ecole', 'grandest', 'pays', 'rouge'];
        bays.forEach((z, b) => [-3.1, -0.95, 1.2, 3.2].forEach((d, i) => { if ((b * 4 + i) % 7 !== 5) sign(row[(b * 5 + i * 3) % 16], z + d, 1.93, i === 3 ? 1.6 : 2.05, 1.2, XE - 0.16); }));
        [['rethel', -34.6, 5.2, 2.9, 1.7], ['sud', -30.6, 5.6, 2.4, 1.6], ['navy', -25.5, 4.7, 3.2, 1.8], ['bleu', -21.4, 5.6, 3.6, 2.0], ['sud', -12.3, 4.9, 3.5, 2.1], ['navy', 4.3, 5.7, 2.9, 2.0],
            ['rouge', 12.2, 6.4, 2.7, 1.6], ['hockey', 12.4, 4.4, 2.9, 1.6], ['depart', 21.0, 5.5, 2.9, 1.7], ['benev', 24.9, 5.9, 2.6, 1.5], ['partenaire', 31.6, 5.6, 2.8, 1.6]].forEach(([k, z, y, w, h]) => sign(k, z, y, w, h, XE - 0.05));
        const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); sgeo.setIndex(idx); sgeo.computeVertexNormals();
        const signs = new THREE.Mesh(sgeo, lit('cartelloni.jpg', 0.08)); targetGroup.add(signs);
        flat(6.9, 2.15, lit('telo_ardennes.jpg', 0.08), XE - 0.06, 4.35, -BAY / 2, IN);
        const black = new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.4 });
        box(0.16, 0.85, 2.3, black, XE - 0.1, 7.9, -BAY / 2);                       // tabellina dei tempi, spenta come nel video
        put('rt_fari', bays.map(z => at(XE - 0.9, 9.72, z, IN)), { group: ceil, near: 30 });
        put('rt_fari', bays.filter((_, i) => i % 2).map(z => at(-21, 9.72, z - BAY / 2, OUT)), { group: ceil, near: 30 });
        const glow = loadFileTexture(CIT_TEX + 'glow.png');
        if (!lowQ) bays.forEach(z => [-1.05, 0, 1.05].forEach(d => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xf6f7ff, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })); g.scale.set(1.5, 1.5, 1); g.position.set(XE - 1.15, 9.45, z + d); ceil.add(g); }));

        // ---------- 4. testata +z: intonaco crema, parete d'arrampicata, pedana, porta da pallamano (il tabellone lo posiziona index.html)
        paint(LX, DECK, 0xe9e2d0, XC, DECK / 2, ZL, Math.PI);
        const X0 = 7, X1 = -26, CB = 4.0, CT = 8.9, CW = X0 - X1, CX = (X0 + X1) / 2, cz = ZL - 0.14;
        const climb = (h, c) => baked('arrampicata', { color: c, emissive: c, emissiveMap: tex('arrampicata.jpg', [CW / 3, h / 3]), emissiveIntensity: 0.28, roughness: 0.9 }, [CW / 3, h / 3]);
        flat(CW, CT - CB, climb(CT - CB, 0xffffff), CX, (CT + CB) / 2, cz, Math.PI);
        flat(CW, CB, climb(CB, 0x8d8f95), CX, CB / 2, cz, Math.PI);
        [X0, X1].forEach(x => box(0.05, CT, 0.14, black, x, CT / 2, ZL - 0.07));
        const tri = new THREE.Shape(); tri.moveTo(-6.6, CB); tri.lineTo(6.6, CB); tri.lineTo(0, 8.3);
        const tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0xf0efe8, emissive: 0xf0efe8, emissiveIntensity: 0.12, roughness: 0.9 })); tm.position.set(-5.2, 0, cz - 0.01); tm.rotation.y = Math.PI; targetGroup.add(tm);
        put('rt_appigli', Array.from({ length: 11 }, (_, i) => at(X0 - 1.5 - 3 * i, 2.7, cz, Math.PI)), { near: 20 });
        const PED = [[40.9, 1.15], [40.05, 0.65]], dark = HIL_SURFACES.material('painted_wood', 0x3c4048);
        box(26, PED[0][1], 1.0, dark, -7, PED[0][1] / 2, ZL - 0.65); box(26, PED[1][1], 0.85, dark, -7, PED[1][1] / 2, ZL - 1.57);
        put('rt_pallamano', [at(11.2, 0, ZL - 1.35, Math.PI)], { near: 30 });
        put('rt_palo', [at(-1.6, 0, 38.2)]);
        put('rt_tenda', [at(16.6, 1.0, 40.3, Math.PI + 0.25), at(19.2, 1.0, 39.6, Math.PI + 0.5)], { near: 40 });
        put('rt_materasso', [at(19.6, 0, 37.6, IN)]);

        // ---------- 5. testata -z: muro bianco con porte e grata, loggia ocra, fascia bianca, porte vetrate nell'angolo
        const L0 = 3.3, L1 = 6.3, GW = 13.6;
        paint(LX, L0, 0xe8e7e2, XC, L0 / 2, -ZL);
        paint(LX, DECK - L1, 0xe3e8ea, XC, (DECK + L1) / 2, -ZL);
        paint(LX, L1 - L0, 0xc98a3c, XC, (L0 + L1) / 2, -ZL - 2.2);
        [XW, XE].forEach(x => paint(2.2, L1 - L0, 0xc98a3c, x, (L0 + L1) / 2, -ZL - 1.1, x > 0 ? IN : OUT));
        [[L0, -1, 0xb8b4aa], [L1, 1, 0xd9d6cc]].forEach(([y, s, c]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2.2), HIL_SURFACES.material('plaster', c)); m.rotation.x = s * Math.PI / 2; m.position.set(XC, y, -ZL - 1.1); targetGroup.add(m); });
        box(LX, 0.12, 0.1, black, XC, L1 + 0.06, -ZL + 0.06); box(LX, 0.07, 0.08, black, XC, 8.1, -ZL + 0.05);
        put('rt_porta', [at(-12.5, 0, -ZL, 0), at(9.5, 0, -ZL, 0)]);
        put('rt_grata', [at(-6.3, 1.2, -ZL, 0), at(-2.4, 1.2, -ZL, 0)]);
        flat(5.5, 3.3, new THREE.MeshStandardMaterial({ color: 0xe8b65c, emissive: 0xffc861, emissiveIntensity: 0.45, roughness: 0.9 }), GW + 3, 1.68, -ZL + 0.02);
        put('rt_vetrata', [at(GW + 3, 0, -ZL + 0.06, 0)]);
        put('rt_orologio', [at(4.5, 7.2, -ZL, 0)]);
        put('rt_tenda', [at(-16.2, 1.0, -39.2, 0.35), at(-18.6, 1.0, -38.3, 0.7)], { near: 40 });

        // ---------- 6. tribuna: muretto, passaggio col parapetto, gradoni coi seggiolini bianchi; corridoio dietro le balaustre
        paint(LEN, DECK, 0xdedacd, XW, DECK / 2, 0, OUT);
        const ZS = 27.5, SL = 2 * ZS, XF = -22.3, FRONT_H = 1.1, WALK = 1.25, TIERS = 5, STEP_D = 0.84, STEP_H = 0.4;
        const concrete = HIL_SURFACES.material('concrete', 0xaeaca6), XS = XF - WALK;
        box(WALK, FRONT_H, SL, concrete, XF - WALK / 2, FRONT_H / 2, 0);
        const seatPos = [], rows = [];
        for (let k = 0; k < TIERS; k++) {
            const h = FRONT_H + (k + 1) * STEP_H, xa = XS - k * STEP_D, d = k === TIERS - 1 ? xa - XW : STEP_D;
            box(d, h, SL, concrete, xa - d / 2, h / 2, 0); rows.push([xa, h]);
            for (let z = -ZS + 0.5; z < ZS - 0.4; z += 0.56) seatPos.push([xa - 0.56, h, z]);
        }
        HIL_TERRACE.steps(targetGroup, { front: XS, y: FRONT_H + STEP_H, d: STEP_D, rise: STEP_H, n: TIERS, v0: -ZS, v1: ZS });
        HIL_SEATS.add(targetGroup, seatPos, 0xf4f4f0, { seatH: 0.38, roughness: 0.45 });
        put('rt_ringhiera', Array.from({ length: 22 }, (_, i) => at(XF - 0.06, FRONT_H, -ZS + 1.25 + i * 2.5, OUT)), { near: 18 });
        put('rt_puntone', [-1, 1].flatMap(s => Array.from({ length: 9 }, (_, i) => at(-18.19, 0, s * (11.2 + i * 2), OUT))), { near: 18 });
        put('rt_gabbia', [at(-18.085, 1.14, 0, OUT)]);
        put('rt_regia', [at(-21.35, 0, 9.4, OUT)]);

        // ---------- 7. pubblico: in tribuna e sulla pedana sotto la parete d'arrampicata
        const outfits = [0xc8102e, 0x111114, 0x0b0b0f, 0xf8fafc, 0x374151, 0xc8102e, 0x7c2d12, 0x1d4ed8, 0x166534];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xc99178, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
        const fan = (x, y, z, faceAngle) => {
            const root = new THREE.Group();
            const mt = jm[Math.floor(Math.random() * jm.length)];
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM); lg.position.set(0, 0.41, lz); root.add(lg); });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(0, 0.82, 0);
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
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale(), jit = k => (Math.random() - 0.5) * k;   // pubblico in base all'importanza della partita (index.html)
        rows.forEach(([xa, h]) => { for (let z = -ZS + 0.6; z <= ZS - 0.6; z += 0.75) HIL_STANDS.offer(keep * 0.5, fan, xa - 0.17 + jit(0.1), h, z + jit(0.2), Math.atan2(z, 30) * 0.3); });
        PED.forEach(([z, h]) => { for (let x = -19; x <= 5; x += 0.8) HIL_STANDS.offer(keep * 0.42, fan, x + jit(0.25), h, z + jit(0.1), Math.PI / 2 + jit(0.3)); });

        // di sera i finestroni sono grigio scuro e i lucernari si spengono
        registerArenaNightHook(night => { day.color.setHex(night ? 0x39423f : 0xffffff); day.emissiveIntensity = night ? 0.03 : 0.9; sky.color.setHex(night ? 0x2a3036 : 0xeaf2fa); });
    }

    registerArenaBuilder('rethel', buildRethelArchitecture);
})();
