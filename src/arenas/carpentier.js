// Palazzetto "carpentier": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, makeStadiumSeatGeometry, ...).
(function () {
    // =====================================================================
    // HALLE GEORGES CARPENTIER (Parigi, 13e), casa della nazionale francese. Copertura piana sorretta da grandi travi
    // reticolari nere trasversali, intradosso grigio a greche coi lucernari, file di fari LED appesi sotto le travi,
    // condotte d'aria argentate lungo i lati lunghi coi diffusori quadrati, casse grigie. Lato +x: tribuna principale
    // coi seggiolini rossi e il settore centrale in legno, sopra la lunga vetrata con le sagome nere degli atleti (fuori
    // si vedono la città e tre grattacieli) e la fascia scura fino al tetto; il maxischermo lo mette index.html. Lato -x:
    // tribuna telescopica rossa e blu sotto la parete scura con le uscite di sicurezza e la fila di bandiere. Testata -z:
    // tribuna telescopica rossa e blu; testata +z: parete scura con gli ingressi e i pannelli traslucidi sopra.
    // Al centro, l'americana sospesa con gli striscioni. Pista: lo stesso stilmat azzurro di Cittadella.
    // Pubblicità e striscioni generici. Texture in assets/textures/carpentier/ (tools/generate_carpentier_textures.py).
    // =====================================================================
    function buildCarpentierArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/carpentier/';
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });

        // gradinate
        const STEP_D = 0.8, STEP_H = 0.42;
        const FR = 22.5, ROWS_R = 12, FRONT_R = 1.2, TOP_R = 1.8;        // tribuna principale (+x, davanti le panchine)
        const FL = -21, ROWS_L = 10, FRONT_L = 0.9, TOP_L = 1.5;         // tribuna coi seggiolini in legno (-x)
        const FW = 39.5, ROWS_W = 7, FRONT_W = 0.9, TOP_W = 1.6;         // telescopiche grigio scuro sulle due testate
        const depthOf = k => 0.3 + k * STEP_D;
        const XR = FR + depthOf(ROWS_R) + TOP_R, XL = FL - depthOf(ROWS_L) - TOP_L;
        const ZS = FW + depthOf(ROWS_W) + TOP_W, ZW = -ZS;
        const H_R = FRONT_R + ROWS_R * STEP_H, H_L = FRONT_L + ROWS_L * STEP_H, H_W = FRONT_W + ROWS_W * STEP_H;
        const ROOF = 16.0, TR_TOP = 15.8, TR_BOT = 13.2;                // tetto piano, travi reticolari alte 2,6 m
        const GY0 = H_R + 0.6, GY1 = GY0 + 6.0;                          // vetrata sopra la tribuna principale
        const CX = (XL + XR) / 2, LX = XR - XL, CZ = (ZW + ZS) / 2, LZ = ZS - ZW;

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: 12.2 };      // la camera di gioco sta a 11,6 m: il tetto resta visibile

        const plane = (mat, w, h, x, y, z, ry, grp) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (grp || targetGroup).add(m);
            return m;
        };
        const box = (sx, sy, sz, x, y, z, mat, grp) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); (grp || targetGroup).add(m); return m; };
        const darkMat = new THREE.MeshStandardMaterial({ map: tex('dark_wall.jpg', 1, 1), roughness: 0.85 });
        const darkWall = (w, h) => { const m = darkMat.clone(); m.map = tex('dark_wall.jpg', w / 4, h / 4); return m; };

        // ---------- 1. pareti
        // +x: zoccolo scuro dietro la tribuna, vetrata trasparente con le sagome, fascia scura fino al tetto
        box(0.4, GY0, LZ, XR + 0.2, GY0 / 2, CZ, darkWall(LZ, GY0));
        box(0.4, ROOF - GY1, LZ, XR + 0.2, (ROOF + GY1) / 2, CZ, darkWall(LZ, ROOF - GY1));
        const glassMat = new THREE.MeshBasicMaterial({ map: loadFileTexture(T + 'glass_wall.png', { wrap: true, repeat: [LZ / 48, 1] }), color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide });
        glassMat.userData.sunWindow = true;           // finestra verso l'esterno: di giorno entra il sole (index.html)
        plane(glassMat, LZ, GY1 - GY0, XR + 0.05, (GY0 + GY1) / 2, CZ, -Math.PI / 2);
        // -x: parete scura piena
        box(0.4, ROOF, LZ, XL - 0.2, ROOF / 2, CZ, darkWall(LZ, ROOF));
        // testate: parete scura sopra le tribune, pannelli traslucidi bianchi (con le sagome) più su, fascia scura in alto
        const PZ0 = 7.0, PZ1 = 13.0;
        const panelMat = new THREE.MeshBasicMaterial({ map: loadFileTexture(T + 'glass_wall.png', { wrap: true, repeat: [LX / 48, 1] }), color: 0xf2f4f6, side: THREE.DoubleSide });
        panelMat.userData.sunWindow = true;
        const doorMat = std(0x55595f, 0.5, 0.4);
        [-1, 1].forEach(s => {
            const z = s * (ZS + 0.2);
            box(LX, PZ0, 0.4, CX, PZ0 / 2, z, darkWall(LX, PZ0));
            box(LX, ROOF - PZ1, 0.4, CX, (ROOF + PZ1) / 2, z, darkWall(LX, ROOF - PZ1));
            plane(panelMat, LX, PZ1 - PZ0, CX, (PZ0 + PZ1) / 2, s * (ZS + 0.05), s > 0 ? Math.PI : 0);
            // ingressi negli angoli, ai lati delle tribune di testata
            [-25, 27].forEach(x => {
                box(3.2, 2.6, 0.1, x, 1.3, s * (ZS - 0.05), doorMat);
                box(3.5, 0.15, 0.15, x, 2.7, s * (ZS - 0.1), std(0x8a8e94, 0.5, 0.5));
            });
        });

        // maxischermo nero appeso davanti alla vetrata (il tabellone col punteggio lo mette davanti index.html)
        box(0.3, 3.8, 6.6, XR - 0.25, 10.0, 0, std(0x0c0d0f, 0.4, 0.3));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry([[V(XR - 0.25, 11.9, -2.8), V(XR - 0.25, ROOF, -2.8), 0.02], [V(XR - 0.25, 11.9, 2.8), V(XR - 0.25, ROOF, 2.8), 0.02]]), std(0x1a1b1e, 0.6, 0.3)));

        // ---------- 2. copertura piana: intradosso grigio a greche coi lucernari, travi reticolari nere
        const roofMat = new THREE.MeshStandardMaterial({ map: tex('roof_under.jpg', LX / 4, LZ / 4), roughness: 0.8, metalness: 0.25, side: THREE.DoubleSide });
        const deck = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), roofMat);
        deck.rotation.x = Math.PI / 2; deck.position.set(CX, ROOF, CZ);
        ceilGroup.add(deck);
        const TZ = [];
        for (let z = ZW + 4; z < ZS - 2; z += 8) TZ.push(z);               // una trave ogni 8 m
        const skyMat = new THREE.MeshBasicMaterial({ color: 0xe8eef4, side: THREE.DoubleSide });
        skyMat.userData.sunWindow = true;
        for (let k = 0; k < TZ.length - 1; k++) [-8, 9].forEach(x => {
            const s = plane(skyMat, 3.0, 5.0, x, ROOF - 0.03, (TZ[k] + TZ[k + 1]) / 2, 0, ceilGroup);
            s.rotation.x = Math.PI / 2;
        });
        const black = std(0x141518, 0.6, 0.45);
        const tr = [];
        const DX = lowQ ? 4.8 : 2.4;
        TZ.forEach(z => {
            tr.push([V(XL, TR_TOP, z), V(XR, TR_TOP, z), 0.28], [V(XL + 1, TR_BOT, z), V(XR - 1, TR_BOT, z), 0.28]);
            let up = true;
            for (let x = XL + 1; x < XR - 1 - 0.01; x += DX) {
                const x2 = Math.min(x + DX, XR - 1);
                tr.push([V(x, TR_BOT, z), V(x, TR_TOP, z), 0.1]);
                tr.push(up ? [V(x, TR_BOT, z), V(x2, TR_TOP, z), 0.09] : [V(x, TR_TOP, z), V(x2, TR_BOT, z), 0.09]);
                up = !up;
            }
            tr.push([V(XR - 1, TR_BOT, z), V(XR, TR_TOP, z), 0.12], [V(XL + 1, TR_BOT, z), V(XL, TR_TOP, z), 0.12]);
        });
        // arcarecci longitudinali sotto il tetto
        for (let x = XL + 2; x < XR - 1; x += 4) tr.push([V(x, TR_TOP + 0.08, ZW), V(x, TR_TOP + 0.08, ZS), 0.08]);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(tr), black));

        // ---------- 3. fari LED appesi sotto le travi (sopra la pista) e condotte argentate coi diffusori
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        const lamps = [];
        TZ.forEach(z => { if (Math.abs(z) < 40) for (let x = -15; x <= 15; x += lowQ ? 6 : 3) lamps.push(V(x, TR_BOT - 0.55, z)); });
        const housing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.22, 0.5), std(0x2a2c30, 0.5, 0.5), lamps.length);
        const lens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.42).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfafcff, side: THREE.DoubleSide }), lamps.length);
        const hang = [];
        lamps.forEach((p, k) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(k, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.115, p.z); lens.setMatrixAt(k, tmpM);
            hang.push([V(p.x, p.y + 0.1, p.z), V(p.x, TR_BOT, p.z), 0.012]);
            if (!lowQ && k % 2 === 0) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf4f8ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(1.8, 1.8, 1);
                spr.position.set(p.x, p.y - 0.35, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);
        const silver = std(0xc4c8cc, 0.3, 0.85);
        const DUCT_Y = 12.9;
        [XL + 5, XR - 5].forEach(x => {
            const d = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, LZ - 6, lowQ ? 10 : 20), silver);
            d.rotation.x = Math.PI / 2; d.position.set(x, DUCT_Y, CZ);
            ceilGroup.add(d);
            for (let z = ZW + 6; z < ZS - 4; z += 6) {
                box(0.8, 0.45, 0.8, x, DUCT_Y - 0.7, z, silver, ceilGroup);
                box(0.66, 0.02, 0.66, x, DUCT_Y - 0.93, z, std(0x55585c, 0.6, 0.3), ceilGroup);
            }
            for (let z = ZW + 3; z < ZS - 2; z += 8) hang.push([V(x, DUCT_Y + 0.55, z), V(x, ROOF, z), 0.02]);
        });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(hang), std(0x1a1b1e, 0.6, 0.3)));

        // ---------- 4. americana sospesa al centro: telaio rettangolare con gli striscioni sui quattro lati
        //            (sopra la camera di gioco, a 11,6 m) e le casse grigie agli angoli
        const RIG_Y = 13.7, RX = 4.6, RZ = 10.5;
        const rig = [];
        const corners = [[-RX, -RZ], [RX, -RZ], [RX, RZ], [-RX, RZ]];
        corners.forEach(([x0, z0], i) => {
            const [x1, z1] = corners[(i + 1) % 4];
            [-0.3, 0.3].forEach(dy => rig.push([V(x0, RIG_Y + dy, z0), V(x1, RIG_Y + dy, z1), 0.05]));
            const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.6);
            for (let k = 0; k < n; k++) {
                const t0 = k / n, t1 = (k + 0.5) / n;
                rig.push([V(x0 + (x1 - x0) * t0, RIG_Y - 0.3, z0 + (z1 - z0) * t0), V(x0 + (x1 - x0) * t1, RIG_Y + 0.3, z0 + (z1 - z0) * t1), 0.025]);
            }
            rig.push([V(x0, RIG_Y + 0.3, z0), V(x0, ROOF, z0), 0.015]);
        });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(rig), std(0x8d9196, 0.4, 0.7)));
        const bMats = {};
        const bMat = f => bMats[f] || (bMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15, roughness: 0.85 }); })());
        // striscione stampato su un lato solo: dietro telo scuro (visto da dietro non si legge al contrario)
        const backMat = std(0x1a1b1f, 0.9);
        const banner = (f, w, h, x, y, z, ry) => {
            plane(bMat(f), w, h, x, y, z, ry, ceilGroup);
            plane(backMat, w, h, x - Math.sin(ry) * 0.03, y, z - Math.cos(ry) * 0.03, ry + Math.PI, ceilGroup);
        };
        const BH = 1.3, BW = BH * 2048 / 360, BY = RIG_Y - 0.35 - BH / 2;
        banner('banner_bleus.jpg', Math.min(BW, 2 * RZ - 1), BH, RX + 0.08, BY, 0, Math.PI / 2);     // verso +x
        banner('banner_halle.jpg', Math.min(BW, 2 * RZ - 1), BH, -RX - 0.08, BY, 0, -Math.PI / 2);   // verso -x
        banner('banner_paris.jpg', 2 * RX - 0.6, (2 * RX - 0.6) * 360 / 2048, 0, RIG_Y - 0.35 - (2 * RX - 0.6) * 180 / 2048, RZ + 0.08, 0);
        banner('banner_paris.jpg', 2 * RX - 0.6, (2 * RX - 0.6) * 360 / 2048, 0, RIG_Y - 0.35 - (2 * RX - 0.6) * 180 / 2048, -RZ - 0.08, Math.PI);
        const spk = std(0x8a8d91, 0.55, 0.4);
        corners.forEach(([x, z]) => {
            const b = box(0.6, 1.3, 0.6, x * 1.12, RIG_Y - 0.45, z * 1.05, spk, ceilGroup);
            b.rotation.y = Math.atan2(x, z);
        });

        // ---------- 5. gradinate coi seggiolini
        const seatGeo = makeStadiumSeatGeometry({ seatH: 0.42, width: 0.44, facing: '+x' });
        const seatLists = {};
        const seatCol = { red: 0xb51d2a, brown: 0x4a2a22, wood: 0xd6b48a, grey: 0x2e3137 };
        const railArr = [];
        const fanSpots = [];
        const stand = st => {
            const P = (u, y, v) => { const [x, z] = st.map(u, v); return V(x, y, z); };
            const boxUV = (u0, u1, y0, y1, v0, v1, mat) => {
                const a = st.map(u0, v0), b = st.map(u1, v1);
                box(Math.abs(b[0] - a[0]), y1 - y0, Math.abs(b[1] - a[1]), (a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2, mat);
            };
            boxUV(0, 0.3, 0, st.front, st.v0, st.v1, st.mat);
            for (let k = 1; k <= st.rows; k++) {
                const u0 = depthOf(k - 1), u1 = depthOf(k), h = st.front + k * STEP_H;
                boxUV(u0, u1, 0, h, st.v0, st.v1, st.mat);
                for (let v = st.v0 + 0.35; v < st.v1 - 0.25; v += 0.5) {
                    if (st.aisles.some(a => Math.abs(v - a) < 0.7)) continue;
                    const block = st.aisles.filter(a => a < v).length;
                    const c = st.color(k, block, v);
                    (seatLists[c] || (seatLists[c] = [])).push({ p: P(u1 - 0.4, h, v), rot: st.face });
                    fanSpots.push({ p: P(u1 - 0.42, h, v), face: st.face, v });
                }
            }
            const top = depthOf(st.rows), H = st.front + st.rows * STEP_H;
            boxUV(top, top + st.topD, 0, H, st.v0, st.v1, st.mat);
            // ringhiera sul fronte, in cima e lungo le scale
            railArr.push([P(0.15, st.front + 1.0, st.v0), P(0.15, st.front + 1.0, st.v1), 0.04]);
            for (let v = st.v0; v <= st.v1 + 0.01; v += 2) railArr.push([P(0.15, st.front, v), P(0.15, st.front + 1.0, v), 0.03]);
            railArr.push([P(top + 0.2, H + 1.0, st.v0), P(top + 0.2, H + 1.0, st.v1), 0.04]);
            st.aisles.forEach(a => railArr.push([P(0.3, st.front + 1.0, a), P(top, H + 1.0, a), 0.03]));
        };
        const concMat = new THREE.MeshStandardMaterial({ map: tex('floor_grey.jpg', 1, 1), roughness: 0.9 });
        const teleMat = std(0x2b2d33, 0.7, 0.2);               // telescopiche: struttura scura
        // sotto la vetrata: seggiolini rossi, il settore centrale marrone scuro (come nelle foto)
        stand({ map: (u, v) => [FR + u, v], face: Math.PI, rows: ROWS_R, front: FRONT_R, topD: TOP_R, v0: -30, v1: 30, mat: teleMat,
            aisles: [-18, -6, 6, 18], color: (k, b) => (b === 2 ? 'brown' : 'red') });
        // lato opposto: seggiolini in legno chiaro
        stand({ map: (u, v) => [FL - u, v], face: 0, rows: ROWS_L, front: FRONT_L, topD: TOP_L, v0: -34, v1: 34, mat: concMat,
            aisles: [-22, -11, 0, 11, 22], color: () => 'wood' });
        // testate: telescopiche ripide coi seggiolini grigio scuro
        [-1, 1].forEach(s => stand({ map: (u, v) => [v, s * (FW + u)], face: s > 0 ? Math.PI / 2 : -Math.PI / 2, rows: ROWS_W, front: FRONT_W, topD: TOP_W,
            v0: -17, v1: 17, mat: teleMat, aisles: [-8, 8], color: () => 'grey' }));
        const rq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), yAx = V(0, 1, 0);
        Object.keys(seatLists).forEach(c => {
            const list = seatLists[c];
            const im = new THREE.InstancedMesh(seatGeo, std(seatCol[c], c === 'wood' ? 0.6 : 0.45), list.length);
            list.forEach((s, i) => { rq.setFromAxisAngle(yAx, s.rot); tmpM.compose(s.p, rq, one); im.setMatrixAt(i, tmpM); });
            im.instanceMatrix.needsUpdate = true;
            targetGroup.add(im);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(railArr), std(0x9ca1a7, 0.4, 0.7)));

        // ---------- 6. cartelli: uscite di sicurezza verdi, ingresso, fila di bandiere sulla parete -x
        const sMats = {};
        const sMat = f => sMats[f] || (sMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshBasicMaterial({ map: t }); })());
        [-30, -10, 10, 30].forEach(z => plane(sMat('sign_exit.jpg'), 1.2, 0.38, XL + 0.02, H_L + 2.6, z, Math.PI / 2));
        [-1, 1].forEach(s => [-25, 27].forEach(x => plane(sMat('sign_exit.jpg'), 1.2, 0.38, x, 3.3, s * (ZS - 0.03), s > 0 ? Math.PI : 0)));
        plane(bMat('sign_entry.jpg'), 6, 1.5, 0, H_W + 1.6, ZS - 0.03, Math.PI);
        const flagTex = loadFileTexture(T + 'flags_atlas.jpg');
        const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: flagTex, emissiveIntensity: 0.12 });
        const FWD = 2.4, FHT = 1.6, NF = 12;
        for (let i = 0; i < NF; i++) {
            const g = new THREE.PlaneGeometry(FWD, FHT);
            const uv = g.attributes.uv;
            for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / NF);
            const m = new THREE.Mesh(g, flagMat);
            m.position.set(XL + 0.25, 11.2, -((NF - 1) / 2) * 5 + i * 5);
            m.rotation.y = Math.PI / 2;
            targetGroup.add(m);
        }
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry([[V(XL + 0.3, 12.05, -30), V(XL + 0.3, 12.05, 30), 0.03]]), std(0x2a2c30, 0.5, 0.5)));

        // ---------- 7. pavimento di servizio
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), std(0x6f7276, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, CZ);
        targetGroup.add(apron);

        // ---------- 8. fuori dalla vetrata: la città bassa, il cielo e tre grattacieli
        // userData.arenaOutside: il giorno generico (index.html) non li conta nell'ingombro del palazzetto
        const outside = new THREE.Group();
        targetGroup.add(outside);
        const mark = m => { m.userData.arenaOutside = true; outside.add(m); return m; };
        const texDay = loadFileTexture(T + 'tower_day.jpg'), texNight = loadFileTexture(T + 'tower_night.jpg');
        const skyDay = loadFileTexture(T + 'sky_day.jpg'), skyNight = loadFileTexture(T + 'sky_night.jpg');
        const towerMat = new THREE.MeshBasicMaterial({ map: texDay, color: 0xffffff });
        const towerTop = new THREE.MeshBasicMaterial({ color: 0x8a8c90 });
        const skyBack = new THREE.MeshBasicMaterial({ map: skyDay, color: 0xffffff, fog: false });
        const groundM = new THREE.MeshBasicMaterial({ color: 0x7a7c80 });
        const ground = mark(new THREE.Mesh(new THREE.PlaneGeometry(180, 420), groundM));
        ground.rotation.x = -Math.PI / 2; ground.position.set(XR + 90, -0.05, 0);
        const back = mark(new THREE.Mesh(new THREE.PlaneGeometry(520, 130), skyBack));
        back.rotation.y = -Math.PI / 2; back.position.set(XR + 170, 55, 0);
        // torri residenziali anni '70 come quelle del 13e: lastre alte ~100 m
        [[XR + 55, -38, 26, 18, 104], [XR + 82, 6, 22, 22, 96], [XR + 60, 52, 26, 18, 100]].forEach(([x, z, w, d, h]) => {
            const g = new THREE.BoxGeometry(d, h, w);
            const t = mark(new THREE.Mesh(g, [towerMat, towerMat, towerTop, towerTop, towerMat, towerMat]));
            t.position.set(x, h / 2, z);
            // piano tecnico in cima
            const c = mark(new THREE.Mesh(new THREE.BoxGeometry(d * 0.5, 4, w * 0.4), towerTop));
            c.position.set(x, h + 2, z);
        });

        // di sera: fuori buio con le finestre accese, vetrata e lucernari scuri
        registerArenaNightHook(isNight => {
            towerMat.map = isNight ? texNight : texDay; towerMat.needsUpdate = true;
            skyBack.map = isNight ? skyNight : skyDay; skyBack.needsUpdate = true;
            towerTop.color.setHex(isNight ? 0x15171c : 0x8a8c90);
            groundM.color.setHex(isNight ? 0x101216 : 0x7a7c80);
            glassMat.color.setHex(isNight ? 0x9aa4b0 : 0xffffff);
            [[panelMat, 0xf2f4f6], [skyMat, 0xe8eef4]].forEach(([m, c]) => {
                m.color.setHex(c);
                if (isNight) m.color.multiplyScalar(0.12).lerp(new THREE.Color(0x0b1424), 0.4);
            });
        });

        // ---------- 9. pubblico davanti ai seggiolini, rivolto alla pista
        const outfits = [0x1b2a5e, 0xf8fafc, 0xe4252e, 0x141416, 0x0055a4, 0x4b5563, 0x1b2a5e, 0xf8fafc, 0x6b7280];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xe0b49a, 0.6), hairM = std(0x3a2a1c, 0.8);
        const fan = (x, y, z, face) => {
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
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); s.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(s, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = (face || 0) + (Math.random() - 0.5) * 0.4;      // 0 = guarda +x
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        fanSpots.forEach(({ p, face, v }) => {
            const mid = 1 - Math.min(1, Math.abs(v) / 40);
            if (Math.random() < keep * (0.14 + 0.24 * mid)) fan(p.x, p.y, p.z, face);
        });
    }

    registerArenaBuilder('carpentier', buildCarpentierArchitecture);
})();
