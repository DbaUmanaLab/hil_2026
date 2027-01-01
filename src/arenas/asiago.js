// Palazzetto "asiago": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, arenaSwayItems, CIT_TEX, ...).
(function () {
    // =====================================================================
    // ARENA DI ASIAGO (Asiago Vipers) — soffitto basso in cemento bianco con travi
    // trasversali e fari rettangolari, pista azzurra a piastrelle con linee rosse,
    // balaustre bianche con la fascia CECCATO AUTOMOBILI e battiscopa giallo,
    // parete lunga con gli stendardi dei trofei arancioneri, di fronte la parete in legno con le panchine e sopra il bar,
    // dietro una porta il pubblico in piedi fra il vetro e la balaustra, sopra le vetrate verso il cielo,
    // rete fino al soffitto con gli striscioni dei tifosi, tabellone tra le fasce rosse.
    // Texture in assets/textures/asiago/ (tools/generate_asiago_textures.py).
    // =====================================================================
    function buildAsiagoVipersArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/asiago/';
        const XW = -21.6, XE = 22.4, ZN = 41.0, ZG = 38.0, ZS = -38.6, CEIL = 5.2;
        const CX = (XW + XE) / 2, LX = XE - XW, LZ = ZN - ZS, CZ = (ZS + ZN) / 2;      // come nelle foto: guardando le vetrate della galleria (+z) il legno è a sinistra
        const tmpM = new THREE.Matrix4();
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const texMat = (file, rx, ry, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: loadFileTexture(T + file, { repeat: [rx, ry] }), roughness: 0.9 }, extra));
        const plane = (mat, w, h, x, y, z, rot, parent = targetGroup) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rot; parent.add(m); return m; };
        const box = (mat, w, h, d, x, y, z, parent = targetGroup) => { const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat); m.position.set(x, y, z); parent.add(m); return m; };
        const greenFrame = new THREE.MeshStandardMaterial({ color: 0x1f6b3e, roughness: 0.5, metalness: 0.3 });
        const greyMetal = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.45, metalness: 0.6 });
        const redPaint = new THREE.MeshStandardMaterial({ color: 0xd42a2e, roughness: 0.7 });

        // ---------- 1. pareti bianche
        const wallMat = (len, h) => texMat('wall_white.jpg', len / 2, h / 2);
        // le pareti salgono oltre il soffitto: dalle telecamere alte (soffitto nascosto) l'impianto resta chiuso
        const WH = 16;
        plane(wallMat(LZ, WH), LZ, WH, XW, WH / 2, CZ, Math.PI / 2).receiveShadow = preset.shadows;
        plane(wallMat(LX, WH), LX, WH, CX, WH / 2, ZS, 0);
        // fondo della galleria: intonaco con lo zoccolo di legno e le porte (il pubblico sta di qua dal vetro, vedi sotto)
        box(HIL_SURFACES.material('plaster', 0xd9cfba), LX, 2.7, 0.06, CX, 1.35, ZN);
        box(HIL_SURFACES.material('bench_wood', 0x8a5a34), LX, 0.95, 0.05, CX, 0.875, ZN - 0.05);
        [-14, -4.5, 5.5, 15].forEach(x => HIL_DOORS.add(targetGroup, { x, z: ZN - 0.09, y: 0.4, ry: Math.PI, color: 0x1f6b3e, frame: 0x9aa1a8 }));

        // ---------- 2. parete lunga (-x): corrimano e stendardi dei trofei
        [[CZ - LZ / 2 + 1, 31.9], [36.5, CZ + LZ / 2 - 1]].forEach(([a, b]) => { if (b > a) box(greyMetal, 0.08, 0.08, b - a, XW + 0.12, 2.25, (a + b) / 2); });      // non davanti al portone
        box(greyMetal, 0.06, 0.06, 62, XW + 0.16, 4.58, -1);
        const pennants = 16;
        for (let i = 0; i < pennants; i++) {
            const z = -30 + i * (60 / (pennants - 1));
            const t = loadFileTexture(T + 'banners/pennant_' + String(i).padStart(2, '0') + '.png');
            const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.1, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, side: THREE.DoubleSide });
            const pivot = new THREE.Group();
            pivot.position.set(XW + 0.22, 4.55, z);
            const p = plane(mat, 0.86, 2.36, 0, -1.18, 0, Math.PI / 2, pivot);
            p.userData.cloth = { hook: true };
            p.renderOrder = 2;
            targetGroup.add(pivot);
            arenaSwayItems.push({ obj: pivot, amp: 0.012, speed: 0.5 + Math.random() * 0.3, phase: Math.random() * 6 });
        }
        // portone sezionale da garage accanto alla galleria del pubblico
        HIL_TERRACE.gate(targetGroup, { x: XW + 0.03, z: 34.2, ry: Math.PI / 2, w: 3.6, h: 3.4, mat: new THREE.MeshStandardMaterial({ color: 0xb9bdc0, roughness: 0.5, metalness: 0.3 }) });
        // fasce rosse verticali sulla testata (-z) che incorniciano il tabellone
        [-5.4, 5.4].forEach(x => box(redPaint, 0.75, CEIL, 0.04, x, CEIL / 2, ZS + 0.03));
        box(redPaint, LX, 0.5, 0.04, CX, 2.0, ZS + 0.03);
        const vw = loadFileTexture(T + 'banners/vipers_wall.jpg');
        plane(new THREE.MeshStandardMaterial({ map: vw, emissive: 0xffffff, emissiveMap: vw, emissiveIntensity: 0.15, roughness: 0.85 }), 3.3, 2.2, -12.5, 3.45, ZS + 0.06, 0);
        const fv = loadFileTexture(T + 'banners/fan_vipers.png');
        plane(new THREE.MeshStandardMaterial({ map: fv, transparent: true, alphaTest: 0.1, roughness: 0.9, side: THREE.DoubleSide }), 4.2, 1.23, 12.5, 3.45, ZS + 0.06, 0);

        // ---------- 3. lato panchine (+x), dalle foto: parete in perline con le finestrelle e le panchine di legno, in mezzo il tavolo
        // dei cronometristi; sopra, dietro la trave e la vetrata, il bar. Verso la galleria compensato e doghe con l'insegna, verso
        // l'altra testata il blocco in legno e poi il muro bianco. Modelli: src/graphics/Asiago3DModel.js (tools/generate_asiago3d.py),
        // legni cotti dai materiali di Blender (tools/generate_asiago_materials.py)
        const FIT = window.HIL_FITTINGS, green = new THREE.MeshStandardMaterial({ color: 0x1f6b3e, roughness: 0.45, metalness: 0.25, vertexColors: true });
        const trims = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
        const at = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
        const WX = 20.9, WC = 22.0, BAR = 17.5, FLOOR = 2.94, GLASS_X = WX - 2.25, BE = 27.2, M = 3.5, IN = -Math.PI / 2;
        const timber = f => new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'legno_' + f + '.jpg', { wrap: true }), normalMap: lowQ ? null : loadFileTexture(T + 'legno_' + f + '_n.jpg', { wrap: true }), vertexColors: true, roughness: 0.62, color: window.HIL_LINEAR ? new THREE.Color(1.3, 1.36, 1.42) : new THREE.Color(1.12, 0.98, 0.84) });
        const clearGlass = new THREE.MeshStandardMaterial({ color: 0xdfeaf0, transparent: true, opacity: 0.10, roughness: 0.06, metalness: 0.1, depthWrite: false });
        const darkGlass = new THREE.MeshStandardMaterial({ color: 0x2b322e, transparent: true, opacity: 0.5, roughness: 0.12, metalness: 0.2, depthWrite: false });
        const MATS = { w: timber('perline'), z: timber('doghe'), q: timber('compensato'), y: timber('trave'), m: trims, a: clearGlass, v: darkGlass };
        const put = (piece, list, o = {}) => FIT.place(o.group || targetGroup, piece, list, Object.assign({ cell: 14, near: 20, mats: MATS }, o));
        // interni illuminati per conto loro: corridoio degli spogliatoi e bar, di sera più caldi e più forti
        const lit = [], glow = (m, k) => { m = m.clone(); m.emissive.setHex(0xffd6a0); m.emissiveMap = m.map; lit.push([m, k]); return m; };
        const hallMats = Object.assign({}, MATS, { w: glow(MATS.w, 1.2) }), barMats = Object.assign({}, MATS, { z: glow(MATS.z, 1), y: glow(MATS.y, 1) });
        const LITG = Object.assign({}, MATS, { v: Object.assign(darkGlass.clone(), { opacity: 0.16 }) });
        registerArenaNightHook(isNight => lit.forEach(([m, k]) => { m.emissiveIntensity = k * (isNight ? 0.42 : 0.16); }));
        const wall = (z, x = WX, y = 0) => at(x, y, z, IN), row = (z0, n) => Array.from({ length: n }, (_, i) => z0 + (i + 0.5) * M);
        const flat = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
        const sign = (file, w, h, x, y, z, png) => plane(new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'banners/' + file), transparent: !!png, alphaTest: png ? 0.35 : 0, roughness: 0.8 }), w, h, x, y, z, IN);
        // sotto: parete dietro le panchine, rientrata dietro il tavolo; porte degli spogliatoi alle due estremità interne
        const DOORS = [-15.75, 15.75];
        const low = [...row(-BAR, 4), ...row(M, 4)];
        put('as_parete', low.filter(z => !DOORS.includes(z)).map(z => wall(z)).concat([-M / 2, M / 2].map(z => wall(z, WC))), { mats: LITG });
        put('as_parete_p', [wall(DOORS[0])]); put('as_parete_ps', [wall(DOORS[1])]);
        sign('porta_3.png', 0.9, 2.0, WX - 0.028, 1.03, DOORS[0] - 1.0, true);
        sign('porta_1.png', 0.9, 2.0, WX - 0.028, 1.03, DOORS[1] + 1.0, true);
        put('as_fianco', [at(WX, 0, -M, IN), at(WX, 0, M, IN)]);
        put('as_corridoio', low.map(z => wall(z)).concat([-M / 2, M / 2].map(z => wall(z, WC))), { mats: hallMats });
        put('as_panca', [-1, 1].flatMap(s => [-3.9, 0, 3.9].map(d => wall(s * 9.5 + d, WX - 0.56))));
        put('as_tubo', [-15.5, -M, M, 15.5].map(z => at(18.085, 1.06, z, 0)));
        // sopra: il bar
        const bays = row(-BAR, 10);
        put('as_soppalco', bays.map(z => wall(z)));
        const bar = new THREE.Group(), BZ = 2 * BAR, BX = (GLASS_X + BE) / 2, BW = BE - GLASS_X;
        targetGroup.add(bar);
        const barFloor = new THREE.Mesh(HIL_SURFACES.box(BW, 0.02, BZ, 'bench_wood'), glow(HIL_SURFACES.material('bench_wood', 0xb98a5c), 0.8)); barFloor.position.set(BX, FLOOR + 0.01, 0); bar.add(barFloor);
        const roof = new THREE.Mesh(new THREE.PlaneGeometry(BW + 0.3, BZ), glow(new THREE.MeshStandardMaterial({ color: 0xdcd6c8, roughness: 0.9, side: THREE.DoubleSide }), 0.75)); roof.rotation.x = Math.PI / 2; roof.position.set(BX, CEIL - 0.03, 0); bar.add(roof);
        put('as_doghe_alte', bays.map(z => wall(z, BE, FLOOR - 2.5)), { group: bar, near: 14, mats: barMats });
        [-1, 1].forEach(s => plane(glow(flat(0xe6dfd0), 0.75), BW, CEIL - FLOOR, BX, (CEIL + FLOOR) / 2, s * (BAR - 0.02), s > 0 ? Math.PI : 0, bar));
        plane(glow(flat(0xe6dfd0), 0.75), BZ, CEIL - FLOOR, BE + 0.08, (CEIL + FLOOR) / 2, 0, IN, bar);
        put('as_scaffale', [-3.2, 3.2].map(z => wall(z, BE - 0.25, FLOOR)), { group: bar, near: 11, mats: barMats });
        put('as_banco', [-3.2, 3.2].map(z => wall(z, BE - 1.7, FLOOR)), { group: bar, near: 14, mats: barMats });
        put('as_sgabello', [-5.4, -4.3, -2.6, 1.1, 2.4, 4.4, 5.5].map(z => at(BE - 2.45, FLOOR, z, z)), { group: bar, near: 11 });
        const tables = [-14.8, -11.6, -8.2, -5.0, 5.2, 8.6, 11.8, 15.0], chairs = [];
        tables.forEach((z, i) => { [0.4, 2.3, 3.9].slice(0, 2 + i % 2).forEach((a, k) => chairs.push(at(20.6 + Math.sin(a + i) * 0.72, FLOOR, z + Math.cos(a + i) * 0.72, a + i))); });
        put('as_tavolo', tables.map(z => at(20.6, FLOOR, z, z)), { group: bar, near: 14 });
        put('as_sedia', chairs, { group: bar, near: 14 });
        put('as_treppiede', [at(19.3, FLOOR, -1.4, IN)], { group: bar, near: 14 });
        put('as_lampada', tables.map(z => at(20.6, CEIL - 0.05, z, 0)).concat([-4.8, -1.6, 1.6, 4.8].map(z => at(BE - 1.7, CEIL - 0.05, z, 0))), { group: bar, near: 16 });
        sign('titoli.jpg', 4.2, 1.4, GLASS_X - 0.07, 3.72, -12.25);
        // verso la galleria: perline e compensato, poi le doghe con l'insegna e la porta verde
        const ply = row(BAR, 4), slats = [BAR + 4.5 * M, BAR + 5.5 * M];
        put('as_parete', ply.map(z => wall(z))); put('as_compensato', ply.map(z => wall(z)));
        put('as_doghe', slats.map(z => wall(z)));
        put('as_porta', [wall(32.4, WX - 0.03)]);
        sign('vipers_point.png', 2.9, 1.45, WX - 0.04, 3.55, 35.2, true);
        // verso l'altra testata: blocco in legno, risvolto, muro bianco con la porta grigia e la fascia rossa
        const BLK = -(BAR + 0.5 + 2 * M), block = row(BLK, 2);
        put('as_parete', block.map(z => wall(z))); put('as_doghe_alte', block.map(z => wall(z)));
        plane(flat(0x2a2521), 0.5, CEIL, WX, CEIL / 2, -BAR - 0.25, IN);
        plane(wallMat(XE - WX, CEIL), XE - WX, CEIL, (XE + WX) / 2, CEIL / 2, BLK, Math.PI);
        plane(wallMat(BLK - ZS, CEIL), BLK - ZS, CEIL, XE, CEIL / 2, (ZS + BLK) / 2, IN).receiveShadow = preset.shadows;
        box(redPaint, 0.04, 0.5, BLK - ZS, XE - 0.03, 2.0, (ZS + BLK) / 2);
        put('as_porta_g', [wall(-30.5, XE - 0.06)]);
        // il buio dietro le finestre senza corridoio e sopra le pareti di legno
        const dark = new THREE.MeshStandardMaterial({ color: 0x38332d, roughness: 1 });
        [[ZG - BAR, (ZG + BAR) / 2], [2 * M, BLK + M]].forEach(([len, z]) => plane(dark, len, CEIL, WX + 0.5, CEIL / 2, z, IN));
        put('as_colonna', [-1, 1].map(s => at(GLASS_X + 0.1, 0, s * (BAR + 0.24), 0)));
        // sopra il soffitto il muro continua: dalle telecamere alte l'impianto resta chiuso
        plane(wallMat(LZ, WH - CEIL), LZ, WH - CEIL, XE, (WH + CEIL) / 2, CZ, IN);
        // non fa parte della sala per la luce del giorno (index.html)
        bar.traverse(m => { if (m.isMesh) m.userData.arenaOutside = true; });

        // ---------- 4. testata della galleria (+z): muretto + vetro, il pubblico davanti, vetrate verso il cielo sopra, rete fino al soffitto
        const gallery = new THREE.Mesh(HIL_SURFACES.box(LX, 0.4, ZN - ZG, 'concrete'), HIL_SURFACES.material('concrete', 0x6b6460));
        gallery.position.set(CX, 0.2, (ZG + ZN) / 2);
        targetGroup.add(gallery);
        box(HIL_SURFACES.material('plaster', 0xe8e8e4), LX, 0.3, ZN - ZG, CX, 2.85, (ZG + ZN) / 2);   // solaio del piano superiore
        plane(wallMat(LX, 1.1), LX, 1.1, CX, 0.55, ZG, Math.PI);
        const glassMatG = new THREE.MeshStandardMaterial({ color: 0xdfeff7, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false });
        plane(glassMatG, LX, 1.6, CX, 1.9, ZG, Math.PI);
        const ZR = 36.42;                                    // rete alta: subito dietro la balaustra, davanti al pubblico
        const posts = [];
        for (let x = XW + 1; x <= XE - 0.99; x += 1.6) posts.push([V(x, 1.1, ZG), V(x, 2.7, ZG), 0.06]);
        posts.push([V(XW, 2.7, ZG), V(XE, 2.7, ZG), 0.08], [V(XW, 1.1, ZG), V(XE, 1.1, ZG), 0.06]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(posts), greyMetal));
        // sopra la galleria: il muro con le cinque vetrate verdi verso il cielo, l'unico punto da cui di giorno entra il sole
        const SKYX = [-13.5, -6.75, 0, 6.75, 13.5], upper = new THREE.Shape([[XW, 2.7], [XE, 2.7], [XE, WH], [XW, WH]].map(p => new THREE.Vector2(...p)));
        SKYX.forEach(x => upper.holes.push(new THREE.Path([[x - 3.1, 2.955], [x - 3.1, 4.805], [x + 3.1, 4.805], [x + 3.1, 2.955]].map(p => new THREE.Vector2(...p)))));
        const upperWall = new THREE.Mesh(new THREE.ShapeGeometry(upper), texMat('wall_white.jpg', 0.5, 0.5, { side: THREE.DoubleSide }));
        upperWall.position.z = ZG + 0.02;
        targetGroup.add(upperWall);
        FIT.place(targetGroup, 'as_bar', SKYX.map(x => at(x, 2.955, ZG + 0.02, Math.PI)), { cell: 14, near: 24, mats: { k: green, m: trims } });
        const skyPane = HIL_WINDOWS.pane({ top: '#7fb0e2', bottom: '#d6e7f5', glow: 0.6 });
        SKYX.forEach(x => plane(skyPane, 6.1, 1.8, x, 3.88, ZG + 0.06, Math.PI));
        const netTex = loadFileTexture(CIT_TEX + 'netting.png', { repeat: [LX / 0.12, (CEIL - 1.2) / 0.12] });
        const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.55 });
        const bigNet = new THREE.Mesh(new THREE.PlaneGeometry(LX - 1, CEIL - 1.2), netMat);
        bigNet.position.set(CX, 1.2 + (CEIL - 1.2) / 2, ZR - 0.02);
        targetGroup.add(bigNet);
        // striscioni dei tifosi legati alla rete
        const fanMat = f => { const t = loadFileTexture(T + 'banners/' + f); return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.1, roughness: 0.95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.1, side: THREE.DoubleSide }); };
        const zio = plane(fanMat('fan_zio.png'), 3.5, 2.2, -6.6, 3.75, ZR - 0.09, Math.PI);
        zio.rotation.z = 0.02;
        // rete standard dietro la porta opposta
        const netTex2 = loadFileTexture(CIT_TEX + 'netting.png', { repeat: [24 / 0.12, 2.6 / 0.12] });
        const net2 = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.6), new THREE.MeshBasicMaterial({ map: netTex2, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.5 }));
        net2.position.set(0, 3.6, -36.32);
        targetGroup.add(net2);

        // pubblico in piedi fra il vetro e la balaustra, dietro la porta, rivolto verso la pista (-z); la seconda fila sta su una pedana
        const outfits = [0xf26b11, 0x111114, 0xf8fafc, 0x374151, 0xf26b11, 0x1e3a8a, 0x7c2d12];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xe6b9a2, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
        const fan = (x, y, z, ry = Math.PI / 2, parent = targetGroup) => {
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
            root.rotation.y = ry + (Math.random() - 0.5) * 0.4;
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            parent.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        box(HIL_SURFACES.material('concrete', 0x77716a), 37, 0.28, 0.75, CX, 0.14, ZG - 0.42);
        [[36.88, 0, 0.8], [ZG - 0.42, 0.28, 0.9]].forEach(([z, y, k], row) => {
            for (let x = -17.8 + row * 0.35; x <= 18.2; x += 0.7) if (Math.random() < keep * k) fan(x + (Math.random() - 0.5) * 0.08, y, z + (Math.random() - 0.5) * 0.08);
        });

        // al bar: chi guarda la partita in piedi alla vetrata, con qualche vuoto
        for (let z = -16.6; z <= 16.7; z += 0.85) if (Math.abs(z + 1.4) > 0.8 && Math.random() < keep * 0.6) fan(19.35 + Math.random() * 0.25, FLOOR, z + (Math.random() - 0.5) * 0.3, Math.PI);

        // ---------- 5. soffitto basso: lastra, travi trasversali, fari rettangolari e faretti incassati
        // (si nasconde quando la telecamera sale sopra il soffitto, come nelle riprese dall'alto)
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        const slab = plane(texMat('ceiling.jpg', LX / 4, LZ / 4, { side: THREE.DoubleSide, color: 0xc4e2f0 }), LX, LZ, CX, CEIL, CZ, 0, ceilGroup);
        slab.rotation.x = Math.PI / 2;
        const beamZ = [];
        for (let z = ZS + 1.6; z < ZN - 0.5; z += 2.6) beamZ.push(z);
        const beams = new THREE.InstancedMesh(new THREE.BoxGeometry(LX, 0.5, 0.34), new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'ceiling.jpg', { repeat: [LX / 4, 1] }), color: 0xd2eaf5, roughness: 0.9 }), beamZ.length);
        beamZ.forEach((z, i) => { tmpM.makeTranslation(CX, CEIL - 0.25, z); beams.setMatrixAt(i, tmpM); });
        beams.instanceMatrix.needsUpdate = true;
        ceilGroup.add(beams);
        const lampX = [-13.5, -4.5, 4.5, 13.5];
        const lamps = [];
        beamZ.forEach((z, i) => { if (i % 2 === 0) lampX.forEach((x, k) => lamps.push([x + ((i / 2) % 2 ? 2.2 : 0) * (k % 2 ? -1 : 1), z])); });
        const housing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.16, 0.55), new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.4, metalness: 0.6 }), lamps.length);
        const lens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 0.45).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfffdf0, side: THREE.DoubleSide }), lamps.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lamps.forEach(([x, z], i) => {
            tmpM.makeTranslation(x, CEIL - 0.42, z + 1.3); housing.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(x, CEIL - 0.505, z + 1.3); lens.setMatrixAt(i, tmpM);
            if (!lowQ) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfffbe8, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.2, 1.6, 1);
                spr.position.set(x, CEIL - 0.62, z + 1.3);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true;
        lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);
        const hangers = [];
        lamps.forEach(([x, z]) => { hangers.push([V(x - 0.35, CEIL, z + 1.3), V(x - 0.35, CEIL - 0.36, z + 1.3), 0.03], [V(x + 0.35, CEIL, z + 1.3), V(x + 0.35, CEIL - 0.36, z + 1.3), 0.03]); });
        lampX.forEach(x => hangers.push([V(x, CEIL - 0.04, ZS + 1), V(x, CEIL - 0.04, ZN - 1), 0.05]));   // canaline dei cavi
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(hangers), greyMetal));
        const downs = [];
        beamZ.forEach((z, i) => { if (i % 2 === 1) [-16, -8, 0, 8, 16].forEach(x => downs.push([x, z + 1.3])); });
        const downMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), downs.length);
        downs.forEach(([x, z], i) => { tmpM.makeTranslation(x, CEIL - 0.01, z); downMesh.setMatrixAt(i, tmpM); });
        downMesh.instanceMatrix.needsUpdate = true;
        ceilGroup.add(downMesh);
        put('as_acciaio', Array.from({ length: 15 }, (_, i) => at(GLASS_X - 0.28, 0, ZG - 2.6 - i * 5, IN)), { group: ceilGroup });     // trave bianca coi tubi lungo il lato del bar
        arenaCeilingHide = { group: ceilGroup, y: CEIL - 0.4 };

        // ---------- 6. pavimento di servizio attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), new THREE.MeshStandardMaterial({ color: 0x8d9196, roughness: 0.85 }));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, CZ);
        targetGroup.add(apron);
    }

    registerArenaBuilder('asiago', buildAsiagoVipersArchitecture);
})();
