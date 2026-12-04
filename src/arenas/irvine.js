// Palazzetto "irvine": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, HIL_PEOPLE, ...).
(function () {
    // =====================================================================
    // THE RINKS - IRVINE INLINE — IRVINE (California), casa della nazionale USA. Un unico grande capannone che
    // copre due piste affiancate: copertura alta e quasi piana con l'intradosso bianco, le travi reticolari in
    // acciaio grigio fitte e le grandi travi principali nere, retti in mezzo dai pilastri rossi del corridoio
    // centrale; lampade tonde, striscioni dei giocatori appesi alle travi, tabelloni appesi sopra le piste.
    // Lato pubblico (-x): gradinata in alluminio, poi il corridoio in cemento con i pilastri rossi, un'altra
    // gradinata e la seconda pista (balaustre, vetro, reti, porte e qualche giocatore che si allena). In fondo al
    // corridoio il drappo antracite appeso sopra l'edificio dei servizi (porte, sportello) e il negozio con la vetrina,
    // il bar col tendone arancione, i tavoli da picnic e le lucine. Reti nere attorno alle piste,
    // vetro solo verso il corridoio. Pannelli traslucidi in alto sulle pareti lunghe: di giorno entra la luce.
    // Texture in assets/textures/irvine/ (tools/generate_irvine_textures.py); foto in assets/arenas/irvine*.jpg.
    // =====================================================================
    function buildIrvineArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/irvine/';
        const XL = -86, XR = 23, ZE = 47;           // pareti: oltre la seconda pista (-x), lato panchine (+x), testate
        const Y_ROOF = 13.8, Y_JB = 12.6, Y_JT = 13.6;   // intradosso, corrente basso e alto delle travi reticolari
        const CX = (XL + XR) / 2, LX = XR - XL;
        const R2 = -62;                             // centro della seconda pista
        const CON0 = -26, CON1 = -36, CONX = (CON0 + CON1) / 2;   // corridoio centrale fra le due gradinate
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        // copertura alta: si nasconde solo con la camera sopra le travi (le inquadrature arrivano a ~11,5 m)
        arenaCeilingHide = { group: ceilGroup, y: Y_JB - 0.1 };

        // ---------- 1. pareti in lamiera, pannelli traslucidi in alto (da qui entra la luce del giorno)
        const metalMat = new THREE.MeshStandardMaterial({ map: tex('metal_wall.jpg'), roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide });
        const plane = (mat, w, h, x, y, z, ry, uvW, uvH) => {
            const g = new THREE.PlaneGeometry(w, h);
            if (uvW) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / uvW, uv.getY(i) * h / (uvH || h)); }
            const m = new THREE.Mesh(g, mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            targetGroup.add(m);
            return m;
        };
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xe9eef2, side: THREE.DoubleSide });
        lightMat.userData.sunWindow = true;
        [[XL, Math.PI / 2], [XR, -Math.PI / 2]].forEach(([x, ry]) => {
            plane(metalMat, 2 * ZE, 8.6, x, 4.3, 0, ry, 3, 3);
            plane(lightMat, 2 * ZE, 2.6, x, 9.9, 0, ry);
            plane(metalMat, 2 * ZE, Y_ROOF - 11.2 + 0.1, x, (11.2 + Y_ROOF + 0.1) / 2, 0, ry, 3, 3);
        });
        plane(metalMat, LX, Y_ROOF + 0.1, CX, (Y_ROOF + 0.1) / 2, ZE, Math.PI, 3, 3);
        // testata opposta al bar (come nella foto): in basso grandi aperture luminose verso fuori fra i pilastri neri,
        // sopra lamiera grigio chiaro a nervature orizzontali, trave nera di gronda; tabellone e striscioni li mette più avanti
        const Y_OPEN = 4.6;
        const openMat = new THREE.MeshBasicMaterial({ color: 0xeef2f4, side: THREE.DoubleSide });
        openMat.userData.sunWindow = true;
        plane(openMat, LX, Y_OPEN, CX, Y_OPEN / 2, -ZE, 0);
        const metalHMat = new THREE.MeshStandardMaterial({ map: tex('metal_wall_h.jpg'), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
        plane(metalHMat, LX, Y_ROOF + 0.1 - Y_OPEN, CX, (Y_ROOF + 0.1 + Y_OPEN) / 2, -ZE, 0, 3, 3);

        // ---------- 2. copertura: intradosso bianco, travi principali nere, reticolari grigie fitte, pilastri rossi
        const ceil = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * ZE).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex('roof_under.jpg', LX / 4, 2 * ZE / 4), roughness: 0.8, side: THREE.DoubleSide }));
        ceil.position.set(CX, Y_ROOF, 0);
        ceilGroup.add(ceil);
        const black = std(0x18191c, 0.5, 0.4), grey = std(0xb8bcc0, 0.45, 0.6), red = std(0xd23a1e, 0.45, 0.3);
        const GZ = [];                                            // travi principali lungo x, ogni 16 m
        for (let z = -ZE + 7; z <= ZE - 6; z += 16) GZ.push(z);
        const girders = GZ.map(z => [V(XL, Y_JB - 0.4, z), V(XR, Y_JB - 0.4, z), 0.9]);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(girders), black));
        // reticolari (correnti e diagonali) lungo z fra una trave principale e l'altra
        const joists = [];
        const SP = lowQ ? 4.5 : 2.6, DG = lowQ ? 3.2 : 1.6;
        for (let x = XL + 1.5; x <= XR - 1; x += SP) {
            for (let k = 0; k < GZ.length - 1; k++) {
                const z0 = GZ[k], z1 = GZ[k + 1];
                joists.push([V(x, Y_JT, z0), V(x, Y_JT, z1), 0.07], [V(x, Y_JB, z0), V(x, Y_JB, z1), 0.07]);
                for (let z = z0, up = true; z < z1 - 0.01; z += DG, up = !up) joists.push([V(x, up ? Y_JB : Y_JT, z), V(x, up ? Y_JT : Y_JB, Math.min(z1, z + DG)), 0.035]);
            }
        }
        // campate di testata: fino alle pareti
        [[-ZE, GZ[0]], [GZ[GZ.length - 1], ZE]].forEach(([z0, z1]) => { for (let x = XL + 1.5; x <= XR - 1; x += SP) joists.push([V(x, Y_JT, z0), V(x, Y_JT, z1), 0.07]); });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(joists), grey));
        // pilastri rossi a metà del corridoio e pilastri neri lungo le pareti
        const redCols = GZ.map(z => [V(CONX, 0, z), V(CONX, Y_JB - 0.4, z), 0.5]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(redCols), red));
        const wallCols = [];
        GZ.forEach(z => [XL + 0.3, XR - 0.3].forEach(x => wallCols.push([V(x, 0, z), V(x, Y_JB, z), 0.45])));
        const ZW = -ZE + 0.35;
        for (let x = 18; x > XL + 1; x -= 12) wallCols.push([V(x, 0, ZW), V(x, Y_JB, ZW), 0.45]);
        wallCols.push([V(XL, Y_OPEN, ZW), V(XR, Y_OPEN, ZW), 0.35], [V(XL, Y_JB - 0.4, ZW), V(XR, Y_JB - 0.4, ZW), 0.7]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(wallCols), black));
        const openMull = [];
        for (let x = 21; x > XL + 1; x -= 3) if ((x - 18) % 12 !== 0) openMull.push([V(x, 0, -ZE + 0.08), V(x, Y_OPEN, -ZE + 0.08), 0.07]);
        openMull.push([V(XL, 2.4, -ZE + 0.08), V(XR, 2.4, -ZE + 0.08), 0.05]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(openMull), std(0x2a2c30, 0.5, 0.5)));

        // ---------- 3. lampade tonde sotto le reticolari, striscioni appesi alle travi principali
        const lampSpots = [];
        for (let z = -ZE + 4; z <= ZE - 4; z += 6) for (let x = XL + 5; x <= XR - 4; x += 7) lampSpots.push(V(x, Y_JB - 0.3, z));
        const housing = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.4, 0.2, 14), std(0xd5d8dc, 0.4, 0.5), lampSpots.length);
        const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfffdf6 }), lampSpots.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lampSpots.forEach((p, k) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(k, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.11, p.z); lens.setMatrixAt(k, tmpM);
            if (!lowQ && k % 3 === 0 && p.x > CON1) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf6fbff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.2, 2.2, 1);
                spr.position.set(p.x, p.y - 0.4, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);
        const bMats = {};
        const bMat = f => bMats[f] || (bMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.14, roughness: 0.85, side: THREE.DoubleSide }); })());
        const hang = (grp, f, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bMat(f)); m.position.set(x, y, z); m.rotation.y = ry || 0; grp.add(m); };
        // coppie di striscioni appese alla trave sopra il corridoio (come nella foto, ai lati del pilastro rosso)
        GZ.forEach((z, i) => [-1.4, 1.4].forEach((dx, j) => hang(ceilGroup, `banner_player_${(i + j) % 3}.jpg`, 2.2, 4.4, CONX + dx, Y_JB - 3.2, z, Math.PI / 2)));
        hang(targetGroup, 'banner_usa.jpg', 6.4, 2.4, XR - 0.12, 6.0, 0, -Math.PI / 2);
        [-13, -6, 8, 15].forEach((x, i) => hang(targetGroup, `banner_player_${(i + 1) % 3}.jpg`, 2.2, 4.4, x, 6.2, ZE - 0.1, Math.PI));
        [[0, 0], [12, 2]].forEach(([x, k]) => hang(targetGroup, `banner_player_${k}.jpg`, 3.1, 6.2, x, 6.9, -ZE + 0.5, 0));
        const bRods = [[V(-1.7, 10.05, -ZE + 0.5), V(1.7, 10.05, -ZE + 0.5), 0.05], [V(10.3, 10.05, -ZE + 0.5), V(13.7, 10.05, -ZE + 0.5), 0.05]];
        [-1.4, 1.4, 10.6, 13.4].forEach(x => bRods.push([V(x, 10.05, -ZE + 0.5), V(x, Y_JB - 0.4, -ZE + 0.5), 0.015]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(bRods), black));

        // ---------- 4. reti nere appese alla copertura attorno alle due piste (verso il corridoio partono dal vetro)
        const net = (w, h) => new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { repeat: [w / 0.1, h / 0.1] }), color: 0x0b0b0d, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.7 });
        const HW = rinkWidth / 2 + 0.15, HL = rinkLength / 2 + 0.15, NET_TOP = Y_JB - 0.6;
        const netWall = (x0, side, yLow) => {                     // side: lato lungo; reti lungo z e sulle testate
            const h = NET_TOP - yLow;
            const n = new THREE.Mesh(new THREE.PlaneGeometry(rinkLength - 4, h), net(rinkLength - 4, h));
            n.position.set(x0, yLow + h / 2, 0); n.rotation.y = Math.PI / 2;
            targetGroup.add(n);
        };
        netWall(-HW, 1, 2.35); netWall(HW, 1, 1.15);
        [-1, 1].forEach(s => {
            const h = NET_TOP - 1.15;
            [0, R2].forEach(cx => { const n = new THREE.Mesh(new THREE.PlaneGeometry(rinkWidth, h), net(rinkWidth, h)); n.position.set(cx, 1.15 + h / 2, s * HL); targetGroup.add(n); });
        });
        netWall(R2 + HW, 1, 2.35); netWall(R2 - HW, 1, 1.15);
        const cables = [];
        for (let z = -32; z <= 32; z += 8) [-HW, HW, R2 + HW, R2 - HW].forEach(x => cables.push([V(x, NET_TOP, z), V(x, Y_JB, z), 0.02]));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(cables), black));
        // tabelloni appesi sopra la seconda pista (quello della nostra lo mette index.html)
        const sbBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 0.5), std(0x111114, 0.5, 0.3));
        sbBox.position.set(R2 + 6, 7.2, -30);
        const sbFace = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.9), new THREE.MeshBasicMaterial({ color: 0x2a0d06 }));
        sbFace.position.set(R2 + 6, 7.2, -29.74);
        targetGroup.add(sbBox, sbFace);

        // ---------- 5. vetro sopra le balaustre verso il corridoio (nostra pista e seconda pista)
        const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xe6f2fa, transparent: true, opacity: 0.16, roughness: 0.06, clearcoat: 0.8, depthWrite: false, side: THREE.DoubleSide });
        const posts = [];
        [-rinkWidth / 2 - 0.08, R2 + rinkWidth / 2 + 0.08].forEach(GX => {
            const glass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.2, 54), glassMat);
            glass.position.set(GX, 1.15 + 0.6, 0);
            targetGroup.add(glass);
            for (let z = -27; z <= 27.01; z += 1.8) posts.push([V(GX, 1.15, z), V(GX, 2.35, z), 0.04]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(posts), std(0xe8eaec, 0.4, 0.5)));

        // ---------- 6. seconda pista: pavimento, balaustre con le pubblicità, porte, qualche giocatore
        const floor2 = new THREE.Mesh(new THREE.PlaneGeometry(rinkWidth, rinkLength), new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'rink_color.jpg'), roughness: 0.55 }));
        floor2.rotation.x = -Math.PI / 2;
        floor2.position.set(R2, 0.01, 0);
        targetGroup.add(floor2);
        const boardMat = (f, len) => { const t = loadFileTexture(T + f, { wrap: true, repeat: [len / 18.5, 1] }); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); };
        const board = (len, x, z, ry, f) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.08), [std(0xf0f0ee, 0.6), std(0xf0f0ee, 0.6), std(0x7a1c2c, 0.5), std(0xf0f0ee, 0.6), boardMat(f, len), boardMat(f, len)]);
            m.position.set(x, 0.575, z); m.rotation.y = ry;
            targetGroup.add(m);
        };
        board(rinkLength, R2 + rinkWidth / 2, 0, Math.PI / 2, 'boards_center.jpg');
        board(rinkLength, R2 - rinkWidth / 2, 0, Math.PI / 2, 'boards_a.jpg');
        [-1, 1].forEach(s => board(rinkWidth, R2, s * rinkLength / 2, 0, 'boards_b.jpg'));
        const goals = [];
        [-1, 1].forEach(s => {
            const z = s * 31, d = s * 1.1;
            goals.push([V(R2 - 1.8, 0, z), V(R2 - 1.8, 1.22, z), 0.05], [V(R2 + 1.8, 0, z), V(R2 + 1.8, 1.22, z), 0.05], [V(R2 - 1.8, 1.22, z), V(R2 + 1.8, 1.22, z), 0.05]);
            goals.push([V(R2 - 1.8, 1.22, z), V(R2 - 1.5, 0.3, z + d), 0.04], [V(R2 + 1.8, 1.22, z), V(R2 + 1.5, 0.3, z + d), 0.04], [V(R2 - 1.5, 0.05, z + d), V(R2 + 1.5, 0.05, z + d), 0.04]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(goals), std(0xc81e2e, 0.5, 0.3)));
        if (window.HIL_PEOPLE && window.HIL_PEOPLE.makePerson && !lowQ) {
            const kits = [[0xf8fafc, 0x111827], [0x1d4ed8, 0x111827], [0xea580c, 0x111827]];
            for (let i = 0; i < 7; i++) {
                const k = kits[i % kits.length];
                const p = window.HIL_PEOPLE.makePerson({ female: false, top: k[0], shortSleeves: false, shorts: k[1], socks: k[0], skates: true, stick: true, gloves: 0x111114, skin: 0xd6a38a });
                p.mesh.position.set(R2 + (Math.random() - 0.5) * 26, p.lift || 0, (Math.random() - 0.5) * 50);
                p.mesh.rotation.y = Math.random() * Math.PI * 2;
                if (p.bodyPivot) p.bodyPivot.rotation.z = -0.2;
                targetGroup.add(p.mesh);
            }
        }

        // ---------- 7. gradinate in alluminio: verso la nostra pista (+x) e verso la seconda (-x)
        const alu = std(0xc6ccd2, 0.35, 0.75), aluDark = std(0x8d949b, 0.5, 0.6);
        const ROWS = lowQ ? 5 : 6, RD = 0.72, RH = 0.36, BZ0 = -24, BZ1 = 24, BL = BZ1 - BZ0;
        const benchSpots = [], frame = [];
        // dir = +1: la gradinata sale verso -x e guarda +x (la nostra pista); -1 il contrario
        [[-21.4, 1], [R2 + rinkWidth / 2 + 3.4, -1]].forEach(([B0, dir]) => {
            for (let r = 0; r < ROWS; r++) {
                const x = B0 - dir * r * RD, y = 0.45 + r * RH;
                const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, BL), alu);
                seat.position.set(x - dir * 0.2, y + 0.42, 0);
                const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, BL), aluDark);
                foot.position.set(x + dir * 0.15, y, 0);
                targetGroup.add(seat, foot);
                if (dir > 0) benchSpots.push({ x, y });
            }
            for (let z = BZ0; z <= BZ1 + 0.01; z += 3) {
                frame.push([V(B0 + dir * 0.3, 0, z), V(B0 - dir * ROWS * RD, 0.45 + ROWS * RH, z), 0.07]);
                for (let r = 0; r < ROWS; r++) frame.push([V(B0 - dir * r * RD, 0, z), V(B0 - dir * r * RD, 0.45 + r * RH + 0.42, z), 0.05]);
            }
            const xb = B0 - dir * ROWS * RD;
            frame.push([V(xb, 0.45 + ROWS * RH + 1.0, BZ0), V(xb, 0.45 + ROWS * RH + 1.0, BZ1), 0.04]);
            [BZ0, BZ1].forEach(z => frame.push([V(B0 + dir * 0.3, 1.0, z), V(xb, 0.45 + ROWS * RH + 1.0, z), 0.04]));
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(frame), aluDark));
        // pavimento in cemento di tutto il capannone (corridoio compreso)
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * ZE), std(0xa8a9a6, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);
        // bidoni della raccolta (blu) e del secco (grigi) lungo il corridoio
        const bins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.25, 0.85, 12), std(0x1d4ed8, 0.6), 4);
        [[-25.2, -26], [-25.2, 26], [-35.5, -26], [-35.5, 26]].forEach(([x, z], i) => { tmpM.makeTranslation(x, 0.425, z); bins.setMatrixAt(i, tmpM); });
        bins.instanceMatrix.needsUpdate = true;
        targetGroup.add(bins);

        // ---------- 8. in fondo al corridoio (come nella foto): basso edificio bianco con le porte e lo sportello,
        // il negozio con la vetrina, sopra il grande drappo appeso alla copertura coi faretti sotto, il bar col tendone
        // arancione davanti al negozio, i tavoli da picnic e le lucine
        const FZ = ZE - 3.0;                                      // fronte dell'edificio di servizio e del negozio
        const BX = CONX - 2.8, BZ = FZ - 2.7;                     // bar: davanti al negozio, accanto all'ultimo pilastro rosso
        const counterMat = std(0x111214, 0.5, 0.2), topMat = std(0x3a3d42, 0.4, 0.4);
        const counter = (w, d, x, z) => {
            const c = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, d), counterMat); c.position.set(x, 0.525, z);
            const t = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.05, d + 0.1), topMat); t.position.set(x, 1.075, z);
            targetGroup.add(c, t);
        };
        counter(4.2, 0.7, BX, BZ - 1.6);                         // bancone a L
        counter(0.7, 2.6, BX + 1.75, BZ - 0.3);
        const kioskPosts = [];
        [[-2.1, -2.1], [2.1, -2.1], [-2.1, 1.6], [2.1, 1.6]].forEach(([dx, dz]) => kioskPosts.push([V(BX + dx, 0, BZ + dz), V(BX + dx, 2.7, BZ + dz), 0.06]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(kioskPosts), std(0x9aa0a6, 0.4, 0.6)));
        const awning = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.0, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0xf07a1c, roughness: 0.75, side: THREE.DoubleSide }));
        awning.rotation.y = Math.PI / 4;
        awning.scale.set(1, 1, 0.86);
        awning.position.set(BX, 3.2, BZ - 0.25);
        const valance = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 4.1), new THREE.MeshStandardMaterial({ color: 0xe86a12, roughness: 0.75 }));
        valance.position.set(BX, 2.55, BZ - 0.25);
        targetGroup.add(awning, valance);
        const stools = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 0.75, 10), std(0x2a2c30, 0.5, 0.4), 4);
        [-1.4, -0.4, 0.6].forEach((dx, i) => { tmpM.makeTranslation(BX + dx, 0.375, BZ - 2.5); stools.setMatrixAt(i, tmpM); });
        tmpM.makeTranslation(BX + 2.6, 0.375, BZ - 0.2); stools.setMatrixAt(3, tmpM);
        stools.instanceMatrix.needsUpdate = true;
        targetGroup.add(stools);

        // edificio di servizio (bianco) e negozio, profondi fino alla testata
        const white = std(0xeeeeea, 0.8);
        const SV0 = CON0 + 2.0, SV1 = CON1 - 1.0;                 // servizi: da x -24 a -37
        const SH0 = SV1, SH1 = CON1 - 11;                         // negozio: da -37 a -47
        const block = (x0, x1, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x0 - x1, h, ZE - FZ), white); m.position.set((x0 + x1) / 2, h / 2, (FZ + ZE) / 2); targetGroup.add(m); };
        block(SV0, SV1, 4.0);
        block(SH0, SH1, 4.0);
        const onFront = (mat, w, h, x, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, FZ - 0.02); m.rotation.y = Math.PI; targetGroup.add(m); return m; };
        const doorDark = std(0x1b1c1f, 0.6, 0.2), doorSteel = std(0xaeb3b8, 0.35, 0.8);
        onFront(doorDark, 1.0, 2.15, SV0 - 2.6, 1.075);           // porta scura
        onFront(doorSteel, 1.0, 2.15, SV0 - 5.6, 1.075);          // porta in acciaio
        onFront(doorDark, 1.0, 2.15, SV0 - 8.4, 1.075);           // porta scura
        // sportello di servizio con la mensola, l'interno illuminato (tono sotto la soglia delle "lampade": acceso anche di giorno)
        const warm = new THREE.MeshBasicMaterial({ color: 0xf0d8b0 });
        onFront(warm, 1.7, 1.05, SV0 - 11.2, 1.85);
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.35), std(0xb8bcc0, 0.4, 0.6));
        ledge.position.set(SV0 - 11.2, 1.3, FZ - 0.18);
        targetGroup.add(ledge);
        // vetrina del negozio e fascia rossa
        const shopW = SH0 - SH1, shopCX = (SH0 + SH1) / 2;
        onFront(warm, shopW - 0.8, 2.8, shopCX, 1.5);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(shopW, 0.3, 0.05), std(0xb3202c, 0.6));
        stripe.position.set(shopCX, 3.75, FZ - 0.04);
        targetGroup.add(stripe);
        const mull = [];
        for (let x = SH1 + 0.4; x <= SH0 - 0.4 + 0.01; x += 1.6) mull.push([V(x, 0.1, FZ - 0.05), V(x, 2.95, FZ - 0.05), 0.05]);
        mull.push([V(SH1 + 0.4, 2.95, FZ - 0.05), V(SH0 - 0.4, 2.95, FZ - 0.05), 0.06]);
        // telai di porte e sportello
        [[SV0 - 2.6], [SV0 - 5.6], [SV0 - 8.4]].forEach(([x]) => mull.push([V(x - 0.52, 0, FZ - 0.04), V(x - 0.52, 2.2, FZ - 0.04), 0.04], [V(x + 0.52, 0, FZ - 0.04), V(x + 0.52, 2.2, FZ - 0.04), 0.04], [V(x - 0.52, 2.2, FZ - 0.04), V(x + 0.52, 2.2, FZ - 0.04), 0.04]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(mull), std(0x9aa0a6, 0.4, 0.6)));

        // il grande drappo appeso alla copertura sopra l'edificio, con le pieghe
        const DX0 = -HW + 0.3, DX1 = SH1 - 1.2;                   // dal bordo della nostra pista fino oltre il negozio
        const DW = DX0 - DX1, DH = Y_JB - 0.4 - 4.5, DX = (DX0 + DX1) / 2;
        const dg = new THREE.PlaneGeometry(DW, DH, lowQ ? 28 : 90, 4);
        const dp = dg.attributes.position;
        for (let i = 0; i < dp.count; i++) {
            const x = dp.getX(i), y = dp.getY(i);
            const loose = 0.35 + 0.65 * (0.5 - y / DH);           // più gonfio in basso, teso in alto
            dp.setZ(i, (Math.sin(x * 1.9) * 0.12 + Math.sin(x * 0.7 + 1.1) * 0.08) * loose);
            if (y < -DH / 2 + 0.01) dp.setY(i, y + Math.sin(x * 0.5) * 0.12);   // orlo inferiore appena ondulato
        }
        dg.computeVertexNormals();
        const drapeTex = loadFileTexture(T + 'drape.jpg');
        const drape = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ map: drapeTex, roughness: 0.92, side: THREE.DoubleSide }));
        drape.position.set(DX, 4.5 + DH / 2, FZ + 0.4);
        drape.rotation.y = Math.PI;
        targetGroup.add(drape);
        // bastone in alto e faretti sotto l'orlo, puntati sull'edificio
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry([[V(DX - DW / 2, Y_JB - 0.35, FZ + 0.4), V(DX + DW / 2, Y_JB - 0.35, FZ + 0.4), 0.08]]), black));
        const spots = [];
        for (let x = SH1 + 1.5; x <= SV0 - 0.5; x += 3) spots.push(V(x, 4.38, FZ - 0.05));
        const cans = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 10), std(0x1b1c1f, 0.5, 0.4), spots.length);
        spots.forEach((p, i) => { tmpM.makeTranslation(p.x, p.y, p.z); cans.setMatrixAt(i, tmpM); });
        cans.instanceMatrix.needsUpdate = true;
        targetGroup.add(cans);
        if (!lowQ) spots.forEach(p => {
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1d6, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
            spr.scale.set(1.6, 1.6, 1);
            spr.position.set(p.x, p.y - 0.35, p.z - 0.2);
            targetGroup.add(spr);
        });

        // varco verso il parcheggio fra la nostra pista e l'edificio (sotto il drappo): fuori, cancello a sbarre
        const gapMat = new THREE.MeshBasicMaterial({ color: 0xdfe6ea, side: THREE.DoubleSide });
        gapMat.userData.sunWindow = true;
        const gapW = DX0 - SV0;
        const gap = new THREE.Mesh(new THREE.PlaneGeometry(gapW, 4.5), gapMat);
        gap.position.set((DX0 + SV0) / 2, 2.25, ZE - 0.06); gap.rotation.y = Math.PI;
        targetGroup.add(gap);
        const gate = [[V(DX0, 0.05, ZE - 0.3), V(SV0, 0.05, ZE - 0.3), 0.04], [V(DX0, 2.1, ZE - 0.3), V(SV0, 2.1, ZE - 0.3), 0.04]];
        for (let x = SV0 + 0.15; x < DX0; x += 0.15) gate.push([V(x, 0.05, ZE - 0.3), V(x, 2.1, ZE - 0.3), 0.012]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(gate), std(0x2a2c30, 0.5, 0.5)));

        // di sera le aperture verso fuori diventano buie
        registerArenaNightHook(isNight => {
            [[lightMat, 0xe9eef2], [openMat, 0xeef2f4], [gapMat, 0xdfe6ea]].forEach(([m, c]) => {
                m.color.setHex(c);
                if (isNight) m.color.multiplyScalar(0.07).lerp(new THREE.Color(0x0b1424), 0.45);
            });
        });

        // tavoli da picnic in cemento con le panche
        const conc = std(0xc9c6bf, 0.85);
        const picnic = [];
        [[CONX + 2.6, FZ - 5.4, 0.1], [CONX + 3.0, FZ - 10.2, -0.15], [CONX - 3.6, FZ - 9.4, 0.2]].forEach(([x, z, r]) => {
            const t = new THREE.Group();
            const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), conc); top.position.y = 0.76;
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.72, 0.5), std(0x2a2c30, 0.6, 0.3)); leg.position.y = 0.36;
            t.add(top, leg);
            [-0.75, 0.75].forEach(dz => { const s = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.32), conc); s.position.set(0, 0.45, dz); const sl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.2), std(0x2a2c30, 0.6, 0.3)); sl.position.set(0, 0.21, dz); t.add(s, sl); });
            t.position.set(x, 0, z); t.rotation.y = r;
            targetGroup.add(t);
            picnic.push(t);
        });

        // lucine: lungo il bordo dell'edificio, verso l'ultimo pilastro rosso e verso il bar
        const bulbs = [];
        const festoon = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const u = i / n; bulbs.push(V(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag, a.z + (b.z - a.z) * u)); } };
        for (let x = SV0; x > SH1 + 1; x -= 2.6) festoon(V(x, 4.0, FZ - 0.08), V(Math.max(SH1 + 0.3, x - 2.6), 4.0, FZ - 0.08), 0.28, 9);
        festoon(V(CONX + 1.5, 4.0, FZ - 0.1), V(CONX, 4.4, GZ[GZ.length - 1]), 0.5, 14);
        festoon(V(SH0 - 1, 4.0, FZ - 0.1), V(BX + 2.1, 2.8, BZ + 1.6), 0.35, 10);
        festoon(V(SV0, 4.0, FZ - 0.08), V(DX0, 4.3, FZ + 0.2), 0.45, 16);     // attraverso il varco, fino alla pista
        festoon(V(SV0, 4.0, FZ + 1.5), V(DX0, 4.2, ZE - 0.6), 0.4, 14);
        const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), bulbs.length);
        bulbs.forEach((p, i) => { tmpM.makeTranslation(p.x, p.y, p.z); bulbMesh.setMatrixAt(i, tmpM); });
        bulbMesh.instanceMatrix.needsUpdate = true;
        targetGroup.add(bulbMesh);

        // ---------- 9. pubblico: sulla gradinata della nostra pista, lungo il vetro, al bar
        const outfits = [0x1c2554, 0xf8fafc, 0xc8102e, 0x141416, 0x6b7280, 0x1c2554, 0xf2c418, 0x0ea5e9];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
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
            const arm = sz => { const ap = new THREE.Group(); ap.position.set(0, 0.48, sz); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), mat); sl.position.y = -0.21; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handM); hd.position.y = -0.44; ap.add(sl, hd); bodyPivot.add(ap); return ap; };
            const leftArmPivot = arm(-0.24), rightArmPivot = arm(0.24);
            root.position.set(x, y, z);
            root.rotation.y = (face || 0) + (Math.random() - 0.5) * 0.4;      // 0 = guarda la pista (+x)
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        benchSpots.forEach(({ x, y }) => { for (let z = BZ0 + 0.6; z <= BZ1 - 0.6; z += 0.75) if (Math.random() < keep * 0.32) fan(x + 0.12, y, z + (Math.random() - 0.5) * 0.2); });
        for (let z = -30; z <= 30; z += 1.1) if (Math.abs(z) > 9 && Math.random() < keep * 0.06) fan(-19.6, 0, z);
        // qualcuno al bancone del bar e a passeggio nel corridoio
        [[BX - 1.2, BZ - 2.4, Math.PI / 2], [BX + 0.2, BZ - 2.5, Math.PI / 2], [BX + 2.6, BZ + 0.6, Math.PI]].forEach(([x, z, f]) => fan(x, 0, z, f));
        for (let i = 0; i < 6; i++) if (Math.random() < 0.3 + keep * 0.4) fan(CONX + (Math.random() - 0.5) * 6, 0, -30 + Math.random() * 60, Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    }

    registerArenaBuilder('irvine', buildIrvineArchitecture);
})();
