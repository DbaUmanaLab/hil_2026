// Palazzetto "edera_trieste" (Palasport Pikelc): architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, arenaSwayItems, CIT_TEX, crowdMembers, ...).
(function () {
    // =====================================================================
    // PALASPORT PIKELC — TRIESTE, rifatto dalle foto e dal video di una partita. Sala a sette campate con le capriate a fuso in
    // acciaio grigio e i lucernari a strisce. Lato del tavolo: finestre a nastro dal telaio verde, galleria bianca con le due scale
    // sopra i cronometristi, teli blu del Polet, saette in tubo. Di fronte la vetrata sugli alberi, i gradoni chiari con le
    // ringhiere arancioni, il ballatoio della regia sopra il passaggio e il soppalco d'angolo. Balaustre trasparenti su quel lato
    // e nelle sue curve, crema altrove. Testate: manifesti del pattinaggio (-z), telo crema (+z), un tabellone per parte, reti scure.
    // Pezzi: src/graphics/Pikelc3DModel.js (tools/generate_pikelc3d.py). Texture: assets/textures/edera_trieste/
    // (tools/generate_edera_trieste_textures.py).
    // =====================================================================
    function buildEderaTriesteArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/edera_trieste/';
        // misure come nel generatore: XE parete ufficiale (panchine, cronometristi), XW vetrata dietro la tribuna
        const XW = -29.0, XE = 23.5, HL = 39.5, EAVE = 7.0, RIDGE = 14.2, BAYS = 7, BAY = 2 * HL / BAYS, EBAY = (XE - XW) / 4;
        const CX = (XW + XE) / 2, LX = XE - XW, HALF = LX / 2, BLUE_H = 6.5, SILL = 4.5, WIN_T = 6.4, GLASS0 = 2.25;
        const inward = x => Math.max(0, Math.min(x - XW, XE - x)), roofY = x => EAVE + (RIDGE - EAVE) * inward(x) / HALF;
        // corrente basso delle capriate: la telecamera resta sotto; quella dall'alto invece sta sopra il tetto, che si nasconde
        const chordY = x => { const d = inward(x); return d < 5.1 ? roofY(x) - 0.65 : 8.0 + (d - 5.1) * 0.1745; };
        arenaCameraRoof = x => cameraMode === 'top' ? 20 : chordY(x) - 0.35;
        const tmpM = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.5, metalness: 0.3 });
        const greySteel = new THREE.MeshStandardMaterial({ color: 0xa3aaae, roughness: 0.5, metalness: 0.2 });
        const plane = (mat, w, h, x, y, z, rotY) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rotY; targetGroup.add(m); return m; };
        const P = {}, put = (piece, m) => (P[piece] || (P[piece] = [])).push(m);
        const at = (x, y, z, ry = 0, sx = 1, sy = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V(sx, sy, 1));
        // punto di una parete; la x del pezzo va verso +z a est, verso -z a ovest, verso +x a nord, verso -x a sud
        const east = (z, y = 0) => at(XE, y, z, -Math.PI / 2), west = (z, y = 0) => at(XW, y, z, Math.PI / 2);
        const north = (x, y = 0, sy = 1) => at(x, y, -HL, 0, 1, sy), south = (x, y = 0, sy = 1) => at(x, y, HL, Math.PI, 1, sy);
        const bayZ = i => -HL + (i + 0.5) * BAY, colZ = i => -HL + i * BAY;

        // ---------- 1. pareti: intonaco azzurro in basso, pannelli grigio crema in alto sulle testate
        const wallMat = HIL_WALLS.plaster(0xafcae4), creamMat = HIL_WALLS.plaster(0xd3d0c6);
        const RUN = (p, x0, z0, x1, z1, o) => HIL_WALLS.run(targetGroup, p, Object.assign({ x0, z0, x1, z1 }, o));
        RUN('pa_zoccolo', XE, HL, XE, -HL); RUN('pa_zoccolo', XE, -HL, XW, -HL); RUN('pa_zoccolo', XW, HL, XE, HL);
        plane(wallMat, 2 * HL, SILL, XE, SILL / 2, 0, -Math.PI / 2);
        plane(creamMat, 2 * HL, EAVE + 0.1 - WIN_T, XE, (WIN_T + EAVE + 0.1) / 2, 0, -Math.PI / 2);
        plane(wallMat, 2 * HL, GLASS0, XW, GLASS0 / 2, 0, Math.PI / 2);
        plane(creamMat, 2 * HL, EAVE + 0.1 - 6.5, XW, (6.5 + EAVE + 0.1) / 2, 0, Math.PI / 2);
        const gable = new THREE.Shape();
        gable.moveTo(XW, BLUE_H); gable.lineTo(XE, BLUE_H); gable.lineTo(XE, EAVE); gable.lineTo(CX, RIDGE); gable.lineTo(XW, EAVE);
        const girts = [];
        [-1, 1].forEach(dir => {
            plane(wallMat, LX, BLUE_H, CX, BLUE_H / 2, dir * HL, dir > 0 ? Math.PI : 0);
            const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), creamMat); g.position.z = dir * HL; targetGroup.add(g);
            [3.9, 6.55, 8.9, 11.2].forEach(y => { const d = Math.max(0.2, (y - EAVE + 0.4) / (RIDGE - EAVE) * HALF); girts.push([V(XW + d, y, dir * (HL - 0.07)), V(XE - d, y, dir * (HL - 0.07)), y < 4 ? 0.05 : 0.13]); });
        });
        // vetro vero (trasparente): fuori si vedono gli alberi in 3D (sezione 1b)
        const glassWinMat = new THREE.MeshBasicMaterial({ color: 0xd6e8f4, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
        glassWinMat.userData.sunWindow = true;       // finestra verso l'esterno: di giorno ci entra il sole (index.html)
        plane(glassWinMat, 2 * HL, WIN_T - SILL, XE, (SILL + WIN_T) / 2, 0, -Math.PI / 2).renderOrder = 3;
        plane(glassWinMat, 2 * HL, 6.5 - GLASS0, XW, (6.5 + GLASS0) / 2, 0, Math.PI / 2).renderOrder = 3;

        // ---------- 1b. fuori dalle vetrate: prato, alberi in 3D e il fondale della collina
        // userData.arenaOutside: il giorno generico (index.html) non li conta nell'ingombro del palazzetto.
        // Dietro la tribuna (-x) il bosco è fitto e vicino al vetro; oltre le finestre alte (+x) più rado.
        const outside = new THREE.Group();
        targetGroup.add(outside);
        const oStd = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
        const grassM = oStd(0x5f7d45);
        const backM = new THREE.MeshBasicMaterial({ map: loadFileTexture('assets/textures/zlin/outside.jpg'), fog: false });
        const mark = m => { m.userData.arenaOutside = true; outside.add(m); return m; };
        const rnd = (() => { let a = 7331; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
        const sides = [{ s: -1, x: XW, n: lowQ ? 18 : 46, d0: 2.5 }, { s: 1, x: XE, n: lowQ ? 8 : 22, d0: 5 }];
        const out = HIL_OUTDOOR.scene(outside, { outside: true });      // alberi e casa: modelli di src/graphics/Outdoor3D.js
        // dietro la vetrata grande, verso la testata -z: casa a due piani col tetto in coppi e il comignolo,
        // e accanto un capannone basso col tetto in lamiera verde (come nella foto dalla pista)
        const plasterM = oStd(0xe6d9bf), sheetM = oStd(0x6fa392);
        const HX = XW - 13, HZ = -16, HW = 10, HD = 13;      // casa: centro, larghezza (x), profondità (z)
        const box = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat); m.position.set(x, y, z); return mark(m); };
        out.building('villetta', { x: HX, z: HZ, ry: Math.PI / 2, w: HD, d: HW, h: 6.8, wall: 0xe6d9bf });
        // capannone col tetto in lamiera verde, a una falda che scende verso il palazzetto
        const SX = XW - 12, SZ = -1, SW = 14, SD = 14, SH = 4.2;
        box(plasterM, SW, SH, SD, SX, SH / 2, SZ);
        const shRoof = box(sheetM, SW + 1.4, 0.15, SD + 1.0, SX, SH + 1.0, SZ);
        shRoof.rotation.z = -Math.atan2(2.0, SW);
        const keepOut = [[HX - HW / 2, HX + HW / 2, HZ - HD / 2, HZ + HD / 2], [SX - SW / 2, SX + SW / 2, SZ - SD / 2, SZ + SD / 2]];
        const blocked = (x, z, m) => keepOut.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
        sides.forEach(({ s, x: wx, n, d0 }) => {
            const g = mark(new THREE.Mesh(new THREE.PlaneGeometry(60, 2 * HL + 90), grassM));
            g.rotation.x = -Math.PI / 2; g.position.set(wx + s * 30, -0.03, 0);
            const b = mark(new THREE.Mesh(new THREE.PlaneGeometry(2 * HL + 110, 34), backM));
            b.rotation.y = -s * Math.PI / 2; b.position.set(wx + s * 58, 12, 0);
            for (let i = 0; i < n; i++) {
                // prima fila a pochi metri dal vetro, poi più radi e più lontani
                const kind = ['tiglio', 'pino', 'betulla', 'tiglio', 'abete'][Math.floor(rnd() * 5)], k = 0.75 + rnd() * 0.4;
                const reach = 4.2 * k;                  // ingombro della chioma
                let x, z, tries = 0;
                do { x = wx + s * (Math.max(d0, reach) + Math.pow(rnd(), 1.6) * 34); z = -HL - 15 + rnd() * (2 * HL + 30); } while (blocked(x, z, reach) && ++tries < 8);
                if (blocked(x, z, reach)) continue;
                out.tree(kind, x, z, k, rnd() * 6.3);
            }
        });
        out.done();
        // di sera fuori è buio: prato, alberi e fondale quasi neri
        const outCols = [grassM, backM, plasterM, sheetM].map(m => [m, m.color.getHex()]);
        registerArenaNightHook(isNight => {
            out.night(isNight);
            outCols.forEach(([m, c]) => { m.color.setHex(c); if (isNight) m.color.multiplyScalar(m === backM ? 0.1 : 0.16).lerp(new THREE.Color(0x0b1424), 0.25); });
        });

        // ---------- 2. telaio: pilastri, finestre di ogni campata, saette
        for (let i = 0; i <= BAYS; i++) { const z = colZ(i) + (i === 0 ? 0.2 : i === BAYS ? -0.2 : 0); put('pk_pilastro', east(z)); put('pk_pilastro', west(z)); }
        for (let i = 0; i < BAYS; i++) { put('pk_nastro', east(bayZ(i), SILL)); put('pk_vetrata', west(bayZ(i), GLASS0)); }
        [1, 2, 3].forEach(k => { const x = XW + k * EBAY, h = (roofY(x) - 0.3) / EAVE; put('pk_pilastro', north(x, 0, h)); put('pk_pilastro', south(x, 0, h)); });
        put('pk_controvento', east(bayZ(1))); put('pk_controvento_s', east(bayZ(5)));
        put('pk_controvento_s', west(bayZ(1))); put('pk_controvento', west(bayZ(5)));

        // ---------- 3. lato del tavolo: galleria, teli, porte
        put('pk_galleria', east(0)); put('pk_canala', east(colZ(3) - 0.05, 2.95));
        put('pk_anta', east(23.6)); put('pk_anta', east(-26.4));
        put('pk_cartellone', east(-33.4)); put('pk_cartellone', east(36.2));
        HIL_DOORS.add(targetGroup, { x: XE - 0.01, z: 31.2, ry: -Math.PI / 2, color: 0x2f5b45, frame: 0x2f5b45 });
        const bMats = {};
        const bMat = path => bMats[path] || (bMats[path] = (() => { const t = loadFileTexture(path); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16, roughness: 0.85, side: THREE.DoubleSide }); })());
        const onE = (f, w, h, z, y, d) => plane(bMat(T + f), w, h, XE - d, y, z, -Math.PI / 2);
        onE('galleria.jpg', 10.6, 1.08, 0, 3.47, 2.09);
        [-1, 1].forEach(s => { onE('telo_polet_a.jpg', 4.3, 2.5, s * 13.1, 3.16, 0.5); onE('telo_polet_b.jpg', 4.3, 1.93, s * 19.9, 3.42, 0.5); });
        [['italia', -17.75], ['slovenia', -16.05]].forEach(([f, z]) => {             // appese al pilastro, davanti alle finestre
            const pivot = new THREE.Group();
            pivot.position.set(XE - 0.55, 6.75, z);
            const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.5), bMat('assets/textures/forli/flags/' + f + '.jpg'));
            fl.rotation.set(0, (f === 'italia' ? -1 : 1) * Math.PI / 2, 0); fl.rotateZ(-Math.PI / 2);            // in verticale; la slovena si vede dal retro, come nelle foto
            fl.position.y = -1.18;
            pivot.add(fl);
            targetGroup.add(pivot);
            arenaSwayItems.push({ obj: pivot, amp: 0.02, speed: 0.5 + Math.random() * 0.3, phase: Math.random() * 6 });
        });

        // ---------- 4. testate
        put('pk_porta', north(17.4)); put('pk_mensola_s', north(XE - 1.95)); put('pk_porta', north(-20.6)); put('pk_mensola', north(XW + 1.95)); put('pk_traliccio', north(-2.6, 2.45));
        put('pk_porta', south(17.4)); put('pk_mensola', south(XE - 1.95)); put('pk_porta', south(-10.6)); put('pk_cabina', south(-19.4)); put('pk_televisore', south(-20.2, 4.75));
        const PW = 1.36, PH = 2.81, pos = [], nor = [], uv = [], idx = [];
        const poster = (x, y, z, s, i) => { const k = pos.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { pos.push(x + s * a * PW / 2, y + b * PH / 2, z); nor.push(0, 0, s); uv.push((i + (a + 1) / 2) / 13, (b + 1) / 2); }); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
        for (let i = 0; i < 13; i++) poster(-11.9 + i * (PW + 0.07), 5.2, -HL + 0.52, 1, i);
        poster(-23.7, 2.5, HL - 0.1, -1, 9);
        const pg = new THREE.BufferGeometry();
        pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx);
        targetGroup.add(new THREE.Mesh(pg, bMat(T + 'manifesti.jpg')));
        plane(bMat(T + 'telo_sb.jpg'), 8.5, 5.98, 3.8, 4.2, HL - 0.55, Math.PI);
        plane(bMat(T + 'cartello.jpg'), 1.5, 1.12, -6.0, 2.3, HL - 0.06, Math.PI);

        // ---------- 5. copertura a due falde: pannelli chiari, lucernari a strisce, capriate, arcarecci, travi lungo la sala, fari
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xe6e9e9, emissive: 0xd6dbde, emissiveIntensity: 0.24, roughness: 0.85, side: THREE.DoubleSide });
        const skyMat = new THREE.MeshBasicMaterial({ color: 0xf2f8ff, side: THREE.DoubleSide });
        registerArenaNightHook(night => { skyMat.color.setHex(night ? 0x2a3038 : 0xf2f8ff); roofMat.emissiveIntensity = night ? 0.1 : 0.24; });
        const quads = (list, mat) => {
            const p = [], ix = [];
            list.forEach(q => { const k = p.length / 3; q.forEach(v => p.push(...v)); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); });
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
            ceilGroup.add(new THREE.Mesh(g, mat));
        };
        quads([[[XW, EAVE, -HL], [CX, RIDGE, -HL], [CX, RIDGE, HL], [XW, EAVE, HL]], [[CX, RIDGE, -HL], [XE, EAVE, -HL], [XE, EAVE, HL], [CX, RIDGE, HL]]], roofMat);
        const strips = [], joints = [];
        [-1, 1].forEach(s => {
            const X = d => s < 0 ? XW + d : XE - d;
            for (let i = 0; i < BAYS; i++) {
                const z = bayZ(i) + 1.9, a = X(13.8), b = X(25.0);
                strips.push([[a, roofY(a) - 0.03, z - 0.55], [b, roofY(b) - 0.03, z - 0.55], [b, roofY(b) - 0.03, z + 0.55], [a, roofY(a) - 0.03, z + 0.55]]);
                put('pk_arcarecci', s < 0 ? west(bayZ(i)) : east(bayZ(i)));
                if (i) put('pk_capriata', s < 0 ? west(colZ(i)) : east(colZ(i)));
                [8.6, 18.4].forEach(d => put('pk_reticolare', at(X(d), roofY(X(d)) - 0.34, bayZ(i), Math.PI / 2)));
            }
            for (let z = -HL + 1.13; z < HL; z += 1.129) joints.push([[X(0.05), EAVE + 0.005, z - 0.012], [CX, RIDGE - 0.012, z - 0.012], [CX, RIDGE - 0.012, z + 0.012], [X(0.05), EAVE + 0.005, z + 0.012]]);
        });
        quads(strips, skyMat);
        if (!lowQ) quads(joints, new THREE.MeshStandardMaterial({ color: 0x8f9597, roughness: 0.9, side: THREE.DoubleSide }));
        // schermo spento appeso davanti alla galleria
        put('pk_maxischermo', at(18.9, 6.55, 0, -Math.PI / 2));
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffdf2 }), spots = [];
        for (let i = 1; i < BAYS * 2; i++) [9.2, 18.0].forEach(d => [XW + d, XE - d].forEach(x => spots.push([x, (i % 2 ? roofY(x) - 1.05 : chordY(x) - 0.32), -HL + i * BAY / 2, i % 2 === 0])));
        const housing = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.42, 0.4, 14), darkMat, spots.length);
        const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.38, 16).rotateX(Math.PI / 2), lampMat, spots.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        spots.forEach(([x, y, z, glow], i) => {
            tmpM.makeTranslation(x, y, z); housing.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(x, y - 0.21, z); lens.setMatrixAt(i, tmpM);
            if (lowQ || !glow) return;
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfffbe8, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
            spr.scale.set(2.4, 2.0, 1);
            spr.position.set(x, y - 0.35, z);
            ceilGroup.add(spr);
        });
        housing.instanceMatrix.needsUpdate = true;
        lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);
        // il tetto si nasconde quando una camera lo supera (sotto le capriate si arriva a 11,4 m)
        arenaCeilingHide = { group: ceilGroup, y: 12.3 };

        // ---------- 6. reti scure dietro le porte: appese a festoni, più larghe in basso verso l'angolo delle panchine
        const netMat = new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { repeat: [1 / 0.12, 1 / 0.12] }), color: 0x15181b, transparent: true, alphaTest: 0.01, side: THREE.DoubleSide, depthWrite: false, opacity: 1 });
        const hang = [];
        [-1, 1].forEach(dir => {
            const NX = 66, NY = 8, p = [], t = [], ix = [], z = dir * 36.75;
            for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
                const u = i / NX, v = j / NY, f = (u * 11) % 1, top = 7.15 - 0.42 * Math.sin(Math.PI * f);
                const x = -18 + u * (35.5 + 4.6 * Math.pow(1 - v, 1.3)), y = 1.18 + (top - 1.18) * v;
                p.push(x, y, z + dir * (0.10 * Math.sin(u * 40) * (1 - v * 0.6) + 0.9 * Math.pow(Math.max(0, (x - 17) / 5), 2))); t.push(x, y);
            }
            for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * (NX + 1) + i; ix.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
            const n = new THREE.Mesh(g, netMat);
            n.renderOrder = 4;
            targetGroup.add(n);
            for (let i = 0; i <= 11; i++) { const x = -18 + i / 11 * 35.5; hang.push([V(x, 7.15, z), V(x, roofY(x) - 0.2, z), 0.014]); }
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(girts.concat(hang)), greySteel));

        // ---------- 7. tribuna: gradoni chiari a settori, corsie in grigliato, ringhiere arancioni, ballatoio e soppalco
        const concrete = HIL_SURFACES.material('concrete', 0xb4b5b4);
        const rows = [{ x: -21.6, y: 0.45 }, { x: -22.85, y: 0.9 }, { x: -24.1, y: 1.35 }, { x: -25.35, y: 1.8 }, { x: -26.6, y: 2.25 }];
        const SECT = [[-28.6, -3.4], [3.4, 22.6]], AISLES = [-23.2, -16.0, -8.8, 8.8, 17.2];
        const seats = [];                            // tratti con le panche, fra una corsia e l'altra
        SECT.forEach(([Z0, Z1]) => {
            const LEN = Z1 - Z0, ZC = (Z0 + Z1) / 2;
            rows.forEach(rw => { const st = new THREE.Mesh(HIL_SURFACES.geo(1.25, rw.y, LEN, concrete), concrete); st.position.set(rw.x, rw.y / 2, ZC); st.receiveShadow = preset.shadows; targetGroup.add(st); });
            const walk = new THREE.Mesh(HIL_SURFACES.geo(1.78, 2.25, LEN, concrete), concrete); walk.position.set(-28.11, 1.125, ZC); targetGroup.add(walk);
            const cuts = AISLES.filter(z => z > Z0 && z < Z1);
            [Z0, ...cuts.map(z => z + 0.6)].forEach((a, i) => seats.push([a, i < cuts.length ? cuts[i] - 0.6 : Z1]));
            cuts.forEach(z => put('pk_scalini', west(z)));
            const n = Math.round(LEN / 2.4);
            for (let i = 0; i < n; i++) put('pk_ringhiera', at(-27.35, 2.25, Z0 + (i + 0.5) * LEN / n, Math.PI / 2, LEN / n / 2.4));
            [Z0, Z1].forEach(z => put('pk_fianco', west(z + (z === Z0 ? 0.06 : -0.06))));
        });
        seats.forEach(([a, b]) => { const n = Math.max(1, Math.round((b - a) / 2.4)), w = (b - a) / n; rows.forEach(rw => { for (let i = 0; i < n; i++) put('pk_panca', at(rw.x + 0.05, rw.y, a + (i + 0.5) * w, Math.PI / 2, w / 2.4)); }); });
        put('pk_regia', west(0)); put('pk_loggia', west(31.45));

        // ---------- 8. pezzi modellati in Blender
        const ROOF = new Set(['pk_capriata', 'pk_arcarecci', 'pk_reticolare', 'pk_maxischermo']), BIG = new Set(['pk_galleria', 'pk_regia', 'pk_loggia', 'pk_capriata', 'pk_arcarecci']);
        const both = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.06, side: THREE.DoubleSide });
        const clear = window.HIL_ARENA_MATS.plexiglass();
        Object.keys(P).forEach(k => HIL_FITTINGS.place(ROOF.has(k) ? ceilGroup : targetGroup, k, P[k], { cell: k === 'pk_panca' ? 9 : 12, near: BIG.has(k) ? 30 : k === 'pk_panca' ? 14 : 20, cast: k === 'pk_galleria' || k === 'pk_regia', mats: { m: both, a: clear } }));

        // spettatori seduti, rivolti verso la pista (+x), con qualche bambino
        const outfits = [0x111114, 0xd7262e, 0xf8fafc, 0x374151, 0x1d7a3a, 0x7c3aed, 0x1e3a8a, 0xb45309];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xc99178, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
        const fan = (x, y, z) => {
            const root = new THREE.Group();
            const mat = jm[Math.floor(Math.random() * jm.length)];
            [-0.11, 0.11].forEach(lz => {
                const th = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 7), pantsM); th.rotation.z = Math.PI / 2; th.position.set(0.14, 0.36, lz);
                const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.38, 7), pantsM); cf.position.set(0.3, 0.19, lz);
                root.add(th, cf);
            });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(-0.04, 0.38, 0);
            root.add(bodyPivot);
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.55, 10), mat); torso.position.y = 0.27; bodyPivot.add(torso);
            const headGroup = new THREE.Group(); headGroup.position.y = 0.69;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
            const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.x = -0.015;
            headGroup.add(head, hair); bodyPivot.add(headGroup);
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = Math.atan2(z, 30) * 0.3;
            const childLift = maybeMakeCrowdChild(root, headGroup, true);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: false });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        rows.forEach(rw => seats.forEach(([a, b]) => { for (let z = a + 0.45; z <= b - 0.4; z += 0.85) HIL_STANDS.offer(keep * 0.45, fan, rw.x + 0.02, rw.y, z + (Math.random() - 0.5) * 0.2); }));

        // ---------- 9. pavimento di servizio attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * HL), HIL_WALLS.floor(0xb9b6a8, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);
    }

    registerArenaBuilder('edera_trieste', buildEderaTriesteArchitecture);
})();
