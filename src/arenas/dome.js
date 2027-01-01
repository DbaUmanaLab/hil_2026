// Palazzetto "dome": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // THE DOME (Swakopmund, Namibia), casa della nazionale namibiana. Grande tendostruttura col colmo parallelo alla
    // pista: gli archi reticolari in acciaio zincato (ogni 5 m, a sezione ellittica, controventati a croce) scavalcano la
    // pista per il lungo e scendono sulle pareti dietro le porte; sopra, il telo bianco traslucido che fa entrare tanta
    // luce; lungo il colmo la trave scura coi fari, dagli archi pendono i fari tondi.
    // Dietro la porta -z: la galleria in legno con le vetrate al piano terra, i cartelloni e lo striscione di benvenuto.
    // Dietro la porta +z: parete in telo con la fascia rossa e blu, le finestrelle e lo striscione dello sport giovanile.
    // Lato lungo -x: la gradinata in alluminio lungo la pista, dietro il campo blu con le reti e, in fondo alla tenda,
    // la palazzina a quattro piani. Lato lungo +x (panchine): la testata in telo con la serranda, il traliccio centrale,
    // il telo blu e il tabellone (lo mette index.html), il blocco con le lamelle, la TV, le targhe e le reti.
    // Pista a piastrelle grigio chiaro con le righe rosse.
    // Pubblicità e scritte generiche. Texture in assets/textures/dome/ (tools/generate_dome_textures.py).
    // =====================================================================
    function buildDomeArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/dome/';
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });
        const texMat = (f, rx, ry, extra) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(f, rx, ry), roughness: 0.8 }, extra || {}));

        // pianta e alzato: la tenda è un semiellisse (in sezione lungo z) appoggiato sulle pareti dietro le porte
        const ZN = -46, ZS = 46;                          // pareti in telo dietro le porte (imposta degli archi)
        const XW = -56, XE = 27;                          // testata della palazzina / testata con la serranda (dietro le panchine)
        const CZ = 0, HS = (ZS - ZN) / 2, LZ = ZS - ZN, LX = XE - XW, CXH = (XW + XE) / 2;
        const Y_E = 7.5, Y_C = 20.0, HH = Y_C - Y_E, DEP = 1.3;
        const yb = z => Y_E + HH * Math.sqrt(Math.max(0, 1 - Math.pow((z - CZ) / HS, 2)));   // corrente inferiore degli archi
        const arcPt = (t, off) => {                                                         // [z, y] dell'arco (t: 0 = +z, PI = -z)
            const c = Math.cos(t), s = Math.sin(t);
            const nz = c / HS, ny = s / HH, nl = Math.hypot(nz, ny);
            return [CZ + HS * c + off * nz / nl, Y_E + HH * s + off * ny / nl];
        };
        const ZG = -40.5, G_Y = 3.0;                     // fronte della galleria (dietro la porta -z) e quota del ballatoio

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: 12.2 };      // la camera di gioco sta a 11,6 m: la tenda resta visibile

        const plane = (mat, w, h, x, y, z, ry, grp) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (grp || targetGroup).add(m);
            return m;
        };
        const box = (sx, sy, sz, x, y, z, mat, grp) => { const m = new THREE.Mesh(HIL_SURFACES.geo(sx, sy, sz, mat), mat); m.position.set(x, y, z); (grp || targetGroup).add(m); return m; };
        const steel = std(0xc8ccd0, 0.5, 0.25);          // acciaio zincato
        const steelBeams = [];                           // reticolo delle pareti in un'unica mesh
        const roofBeams = [];                            // reticolo della copertura (nel gruppo del soffitto)
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');

        // pilastro reticolare verticale (due correnti e la diagonale a zig-zag), largo lungo x o lungo z
        const latticeColumn = (x, z, y0, y1, w, alongX, out) => {
            const dx = alongX ? w / 2 : 0, dz = alongX ? 0 : w / 2;
            out.push([V(x - dx, y0, z - dz), V(x - dx, y1, z - dz), 0.1], [V(x + dx, y0, z + dz), V(x + dx, y1, z + dz), 0.1]);
            const step = w * 1.6;
            for (let y = y0, k = 0; y < y1 - 0.01; y += step, k++) {
                const s = k % 2 ? 1 : -1;
                out.push([V(x + s * dx, y, z + s * dz), V(x - s * dx, Math.min(y1, y + step), z - s * dz), 0.04]);
            }
        };

        // ---------- 1. copertura: archi reticolari ellittici ogni 5 m lungo x, controventi a croce, telo bianco
        const AX = [];
        for (let x = XW; x <= XE + 0.01; x += 5) AX.push(x);
        if (AX[AX.length - 1] < XE - 0.5) AX.push(XE);
        const NS = lowQ ? 16 : 28;
        const inner = [], outer = [];
        for (let k = 0; k <= NS; k++) { const t = (k / NS) * Math.PI; inner.push(arcPt(t, 0)); outer.push(arcPt(t, DEP)); }
        AX.forEach((x, i) => {
            for (let k = 0; k < NS; k++) {
                roofBeams.push([V(x, inner[k][1], inner[k][0]), V(x, inner[k + 1][1], inner[k + 1][0]), 0.13]);
                roofBeams.push([V(x, outer[k][1], outer[k][0]), V(x, outer[k + 1][1], outer[k + 1][0]), 0.11]);
                const a = k % 2 ? inner[k] : outer[k], b = k % 2 ? outer[k + 1] : inner[k + 1];          // anima a zig-zag
                roofBeams.push([V(x, a[1], a[0]), V(x, b[1], b[0]), 0.05]);
            }
            if (i === AX.length - 1) return;
            const x2 = AX[i + 1];
            for (let k = 0; k <= NS; k++) {
                roofBeams.push([V(x, outer[k][1], outer[k][0]), V(x2, outer[k][1], outer[k][0]), 0.07]);     // arcarecci
                if (k < NS && !lowQ) {                                                                        // croci di controvento
                    roofBeams.push([V(x, outer[k][1], outer[k][0]), V(x2, outer[k + 1][1], outer[k + 1][0]), 0.04]);
                    roofBeams.push([V(x, outer[k + 1][1], outer[k + 1][0]), V(x2, outer[k][1], outer[k][0]), 0.04]);
                }
                if (k % 2 === 1 && k < NS) {                                                                  // diagonali a V viste da sotto
                    const m = [(inner[k][0] + inner[k + 1][0]) / 2, (inner[k][1] + inner[k + 1][1]) / 2];
                    roofBeams.push([V(x + 0.1, m[1], m[0]), V((x + x2) / 2, outer[k][1], outer[k][0]), 0.035]);
                    roofBeams.push([V(x2 - 0.1, m[1], m[0]), V((x + x2) / 2, outer[k][1], outer[k][0]), 0.035]);
                }
            }
        });
        // telo: superficie ellittica appena sopra il corrente superiore
        const memMat = new THREE.MeshBasicMaterial({ map: tex('membrane.jpg', 1, 1), color: 0xf4f4f0, side: THREE.DoubleSide });
        memMat.userData.sunWindow = true;
        {
            const pos = [], uv = [], idx = [];
            const NM = 44;
            let acc = 0, prev = null;
            for (let k = 0; k <= NM; k++) {
                const p = arcPt((k / NM) * Math.PI, DEP + 0.2);
                if (prev) acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
                prev = p;
                pos.push(XW, p[1], p[0], XE, p[1], p[0]);
                uv.push(0, acc / 5, LX / 5, acc / 5);
            }
            for (let k = 0; k < NM; k++) { const a = 2 * k; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx); g.computeVertexNormals();
            ceilGroup.add(new THREE.Mesh(g, memMat));
        }
        // trave scura lungo il colmo (parallela alla pista), coi fari incassati sotto
        const SPINE_Y = Y_C - 0.75;
        box(LX - 4, 1.0, 1.4, CXH, SPINE_Y, CZ, std(0x1e2a26, 0.6, 0.3), ceilGroup);
        const spineL = [];
        for (let x = XW + 4; x < XE - 3; x += 4) spineL.push(x);
        const spineLens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.9).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xeef2fa, side: THREE.DoubleSide }), spineL.length);
        spineL.forEach((x, i) => { tmpM.makeTranslation(x, SPINE_Y - 0.51, CZ); spineLens.setMatrixAt(i, tmpM); });
        spineLens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(spineLens);
        // fari tondi appesi agli archi, in quattro file parallele al colmo
        const lamps = [];
        AX.forEach((x, i) => {
            if (x < -30 || x > XE - 3) return;
            (i % 2 ? [-22, 8] : [-8, 22]).forEach(z => lamps.push(V(x, yb(z) - 1.1, z)));
        });
        const housing = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.42, 0.45, 14), std(0x9a9ea4, 0.4, 0.7), lamps.length);
        const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.38, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2f4fa, side: THREE.DoubleSide }), lamps.length);
        const hang = [];
        lamps.forEach((p, i) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.23, p.z); lens.setMatrixAt(i, tmpM);
            hang.push([V(p.x, p.y + 0.2, p.z), V(p.x, yb(p.z) + 0.05, p.z), 0.015]);
            if (!lowQ && i % 3 === 0) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf4f6ff, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.0, 2.0, 1);
                spr.position.set(p.x, p.y - 0.45, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens, new THREE.Mesh(mergeBeamGeometry(hang), std(0x18181a, 0.6, 0.3)));
        // tubi tondi, coi giunti a flangia imbullonati sui correnti (src/graphics/Roof3D.js)
        const roofSteel = HIL_ROOF.tint(steel), joints = [];
        ceilGroup.add(new THREE.Mesh(HIL_ROOF.members(roofBeams.filter(b => b[2] >= 0.1), 'ca_tubo', lowQ ? 'lo' : 'hi'), roofSteel),
            new THREE.Mesh(HIL_ROOF.members(roofBeams.filter(b => b[2] < 0.1), 'ca_tubo', 'lo'), roofSteel));
        if (!lowQ) AX.forEach(x => [[inner, 0.13], [outer, 0.11]].forEach(([L, t]) => {
            for (let k = 2; k < NS; k += 4) {
                const Z = V(0, L[k + 1][1] - L[k - 1][1], L[k + 1][0] - L[k - 1][0]).normalize(), Y = V(1, 0, 0).cross(Z);
                joints.push(new THREE.Matrix4().makeBasis(Z, Y, Z.clone().cross(Y)).scale(V(0.14, t * 1.25, t * 1.25)).setPosition(x, L[k][1], L[k][0]));
            }
        }));
        if (joints.length) HIL_FITTINGS.place(ceilGroup, 'ca_flangia', joints, { cell: 16, near: 14, mats: { k: roofSteel, m: HIL_ROOF.bolts() } });

        // ---------- 2. pareti in telo dietro le porte (imposta degli archi), coi pilastri reticolari sotto ogni arco
        const wallMat = texMat('wall_fabric.jpg', LX / 5, 1, { roughness: 0.9 });
        plane(wallMat, LX, 8, CXH, 4, ZN, 0);
        plane(wallMat, LX, 8, CXH, 4, ZS, Math.PI);
        AX.forEach(x => {
            latticeColumn(x, ZN + 0.35, 0, Y_E + 0.2, 0.6, false, steelBeams);
            latticeColumn(x, ZS - 0.35, 0, Y_E + 0.2, 0.6, false, steelBeams);
        });
        [2.2, 5.0].forEach(y => [ZN + 0.15, ZS - 0.15].forEach(z => steelBeams.push([V(XW, y, z), V(XE, y, z), 0.07])));
        // testate (timpani) in telo: in basso la parete con la fascia, sopra il telo che segue l'arco
        const gableGeo = (() => {
            const g = new THREE.Shape();
            g.moveTo(ZN, 8); g.lineTo(ZS, 8);
            for (let k = 0; k <= 32; k++) { const p = arcPt((k / 32) * Math.PI, DEP + 0.2); if (p[1] >= 8) g.lineTo(p[0], p[1]); }
            g.closePath();
            return new THREE.ShapeGeometry(g);
        })();
        const gableMat = new THREE.MeshBasicMaterial({ color: 0xe6e6e2, side: THREE.DoubleSide });
        gableMat.userData.sunWindow = true;
        [XE, XW].forEach(x => { const g = new THREE.Mesh(gableGeo, gableMat); g.position.x = x; g.rotation.y = -Math.PI / 2; targetGroup.add(g); });
        plane(texMat('wall_fabric.jpg', LZ / 5, 1, { roughness: 0.9 }), LZ, 8, XE, 4, CZ, -Math.PI / 2);
        const gCols = [];
        for (let z = ZN + 5; z < ZS - 1; z += 5) if (Math.abs(z) > 2) gCols.push(z);
        gCols.forEach(z => { latticeColumn(XE - 0.35, z, 0, yb(z) - 0.2, 0.55, false, steelBeams); latticeColumn(XW + 0.35, z, 0, yb(z) - 0.2, 0.55, false, steelBeams); });
        [4.4, 8.2].forEach(y => steelBeams.push([V(XE - 0.3, y, ZN), V(XE - 0.3, y, ZS), 0.08]));

        // ---------- 3. dietro la porta -z: galleria in legno sopra le vetrate del piano terra, cartelloni sopra
        const GX0 = -27, GX1 = 24, GL = GX1 - GX0, GXC = (GX0 + GX1) / 2;
        const shop = new THREE.MeshBasicMaterial({ map: tex('shopfront.jpg', GL / 8, 1), color: 0xd8d8d8 });
        shop.userData.sunWindow = true;
        plane(shop, GL, G_Y, GXC, G_Y / 2, ZG, 0);
        box(GL, 0.3, ZG - ZN, GXC, G_Y + 0.15, (ZG + ZN) / 2, HIL_SURFACES.material('concrete', 0xd6d6d2));               // solaio del ballatoio
        box(GL, G_Y, ZG - ZN - 0.2, GXC, G_Y / 2, (ZG + ZN) / 2 - 0.1, std(0x5a5c60, 0.9));      // locali dietro le vetrate
        const slatsM = texMat('balcony_slats.jpg', GL / 8, 1, { roughness: 0.7, side: THREE.DoubleSide });
        plane(slatsM, GL, 1.1, GXC, G_Y + 0.3 + 0.55, ZG + 0.02, 0);
        const gal = [[V(GX0, G_Y + 1.42, ZG + 0.05), V(GX1, G_Y + 1.42, ZG + 0.05), 0.08]];
        for (let x = GX0; x <= GX1 + 0.01; x += 5.1) gal.push([V(x, 0, ZG + 0.15), V(x, 9.6, ZG + 0.15), 0.16]);  // montanti fino ai cartelloni
        gal.push([V(GX0, 9.6, ZG + 0.15), V(GX1, 9.6, ZG + 0.15), 0.12], [V(GX0, 5.6, ZG + 0.15), V(GX1, 5.6, ZG + 0.15), 0.08]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(gal), std(0x8a8e92, 0.5, 0.6)));
        const bbTex = loadFileTexture(T + 'billboards.jpg');
        const bbMat = (i) => {
            const t = bbTex.clone(); t.needsUpdate = true;
            t.repeat.set(1 / 3, 1 / 2); t.offset.set((i % 3) / 3, i < 3 ? 0.5 : 0);
            return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
        };
        const welcome = texMat('banner_welcome.jpg', 1, 1, { roughness: 0.85 });
        [[-23, 0], [-16, 'w'], [-8, 2], [-1, 3], [7, 'w2'], [17.5, 4], [21.5, 5]].forEach(([x, k]) => {
            if (k === 'w') plane(welcome, 8, 4, x, 7.6, ZG + 0.25, 0);
            else if (k === 'w2') plane(texMat('banner_slogan.jpg', 1, 1), 11, 0.75, x, 9.0, ZG + 0.25, 0);
            else plane(bbMat(k), 3.8, 2.65, x, 7.5, ZG + 0.25, 0);
        });
        // orologio sul montante
        const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf2f2ee }));
        clock.position.set(3.2, 6.6, ZG + 0.3);
        targetGroup.add(clock);
        const handsM = std(0x111111, 0.5);
        box(0.04, 0.32, 0.02, 3.2, 6.72, ZG + 0.36, handsM).rotation.z = -0.5;
        box(0.04, 0.24, 0.02, 3.28, 6.6, ZG + 0.36, handsM).rotation.z = 1.2;

        // ---------- 4. dietro la porta +z: parete in telo con lo striscione dello sport giovanile e i cartelloni
        plane(texMat('banner_slogan.jpg', 1, 1), 22, 1.4, 0, 6.6, ZS - 0.06, Math.PI);
        plane(bbMat(0), 4.6, 3.2, -15, 3.6, ZS - 0.08, Math.PI);
        plane(bbMat(5), 4.6, 3.2, 14, 3.6, ZS - 0.08, Math.PI);

        // ---------- 5. lato lungo +x (panchine): testata con la serranda, traliccio, telo blu, lamelle, TV, targhe, reti
        latticeColumn(XE - 0.4, 0, 4.6, Y_C - 0.3, 1.3, false, steelBeams);              // traliccio centrale a scala
        for (let y = 4.6; y < Y_C - 0.5; y += 0.9) steelBeams.push([V(XE - 0.4, y, -0.65), V(XE - 0.4, y, 0.65), 0.05]);
        HIL_TERRACE.gate(targetGroup, { x: XE - 0.03, z: 0, ry: -Math.PI / 2, w: 4.4, h: 4.2, mat: std(0x9aa0a6, 0.5, 0.4) });
        box(0.5, 0.4, 5.0, XE - 0.3, 4.4, 0, std(0x3c3e42, 0.6, 0.4));
        plane(texMat('banner_dome.jpg', 1, 1, { roughness: 0.85 }), 3.4, 5.1, XE - 0.7, 10.7, 0, -Math.PI / 2);
        plane(texMat('banner_top.jpg', 1, 1, { roughness: 0.85 }), 16, 1.25, XE - 0.8, 14.2, 0, -Math.PI / 2);
        plane(bbMat(1), 4.6, 3.2, XE - 0.08, 6.0, 30, -Math.PI / 2);
        // blocco con le lamelle in lamiera
        const louvre = texMat('louvre.jpg', 5, 2, { roughness: 0.5, metalness: 0.5 });
        box(3.2, 6.4, 16, XE - 1.6, 3.2, -22, std(0x8c9094, 0.6, 0.4));
        plane(louvre, 16, 6.0, XE - 3.21, 3.2, -22, -Math.PI / 2);
        plane(new THREE.MeshBasicMaterial({ color: 0xe8f0f8 }), 0.9, 0.5, XE - 3.22, 2.6, -15.5, -Math.PI / 2);
        plane(std(0xa8302a, 0.5), 1.0, 2.1, XE - 3.22, 1.05, -28.5, -Math.PI / 2);
        // TV appesa al traliccio, rivolta verso la pista
        latticeColumn(XE - 3.5, -12.5, 0, 9.5, 0.7, false, steelBeams);
        box(0.12, 1.15, 2.0, XE - 3.6, 6.9, -10.6, std(0x111214, 0.4, 0.3));
        plane(new THREE.MeshBasicMaterial({ map: loadFileTexture(T + 'tv_screen.jpg'), color: 0xcfcfcf }), 1.9, 1.06, XE - 3.67, 6.9, -10.6, -Math.PI / 2);
        // targhe a scudo dei tornei, in fila
        const plq = loadFileTexture(T + 'plaques.png');
        for (let i = 0; i < 9; i++) {
            const t = plq.clone(); t.needsUpdate = true; t.repeat.set(1 / 6, 1); t.offset.set((i % 6) / 6, 0);
            plane(new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.6 }), 0.7, 0.88, XE - 0.06, 5.0, 4 + i * 1.1, -Math.PI / 2);
        }
        // reti appese sopra le panchine
        const netMat = new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { wrap: true, repeat: [8, 3] }), color: 0x2a2c30, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 });
        plane(netMat, 20, 4, XE - 3.3, 9.2, 16, -Math.PI / 2);
        // bandiere a vela rosse e blu
        const ffTex = loadFileTexture(T + 'feather_flags.png');
        const ffm = [0, 1, 2, 3].map(i => {
            const t = ffTex.clone(); t.needsUpdate = true; t.repeat.set(1 / 4, 1); t.offset.set(i / 4, 0);
            return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
        });
        const poles = [];
        const feather = (x, z, i, ry) => {
            plane(ffm[i], 0.9, 3.6, x, 2.0, z, ry);
            poles.push([V(x - Math.cos(ry) * 0.42, 0, z + Math.sin(ry) * 0.42), V(x - Math.cos(ry) * 0.42, 3.9, z + Math.sin(ry) * 0.42), 0.03]);
        };
        [20, 24, 28, 33].forEach((z, k) => feather(XE - 2.0, z, 1 - (k % 2), Math.PI / 2));
        [-31, 31].forEach((z, k) => feather(-21.0, z, k ? 0 : 2, Math.PI / 2));

        // ---------- 6. lato lungo -x: gradinata in alluminio lungo la pista, campo blu con le reti, palazzina in fondo
        const B_X = -20.6, B_Z0 = -27, B_Z1 = 27, B_ROWS = 8, B_D = 0.8, B_H = 0.42, BL = B_Z1 - B_Z0, BZC = (B_Z0 + B_Z1) / 2;
        const alu = HIL_SURFACES.material('metal', 0xffffff), frame = std(0x6e7276, 0.5, 0.6);
        const fanSpots = [];
        const bl = [], br = [];
        for (let k = 1; k <= B_ROWS; k++) {
            const x0 = B_X - (k - 1) * B_D, h = k * B_H;
            box(0.32, 0.05, BL, x0 - B_D + 0.2, h, BZC, alu);                      // seduta
            box(0.26, 0.04, BL, x0 - 0.2, h - B_H + 0.18, BZC, alu);               // pedana
            box(0.02, B_H - 0.06, BL, x0 - B_D + 0.36, h - B_H / 2, BZC, frame);   // alzata
            for (let z = B_Z0 + 0.4; z < B_Z1 - 0.3; z += 0.6) if (Math.abs(z) > 0.7) fanSpots.push(V(x0 - B_D + 0.2, h - B_H + 0.2, z));
        }
        const BX1 = B_X - B_ROWS * B_D;
        for (let z = B_Z0; z <= B_Z1 + 0.01; z += 2) {
            bl.push([V(B_X, 0, z), V(BX1, B_ROWS * B_H, z), 0.06]);
            bl.push([V(BX1, 0, z), V(BX1, B_ROWS * B_H, z), 0.05]);
            br.push([V(BX1, B_ROWS * B_H, z), V(BX1, B_ROWS * B_H + 1.0, z), 0.05]);
        }
        br.push([V(BX1, B_ROWS * B_H + 1.0, B_Z0), V(BX1, B_ROWS * B_H + 1.0, B_Z1), 0.045]);
        [B_Z0, B_Z1].forEach(z => br.push([V(B_X, 1.0, z), V(BX1, B_ROWS * B_H + 1.0, z), 0.04]));       // corrimano laterali
        targetGroup.add(new THREE.Mesh(HIL_SURFACES.project(mergeBeamGeometry(bl), 'metal'), alu));
        HIL_TERRACE.rail(targetGroup, br, alu);
        // campo blu (e quello da pallavolo salmone sul verde acqua) oltre la gradinata, con le reti alte
        const court = new THREE.Mesh(new THREE.PlaneGeometry(14, 28), new THREE.MeshStandardMaterial({ map: tex('court_blue.jpg', 2.8, 5.6), roughness: 0.8 }));
        court.rotation.x = -Math.PI / 2; court.position.set(-37, 0.015, 4); targetGroup.add(court);
        const teal = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), std(0x2aa59a, 0.8));
        teal.rotation.x = -Math.PI / 2; teal.position.set(-37, 0.015, -21); targetGroup.add(teal);
        const salmon = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), std(0xe2857a, 0.8));
        salmon.rotation.x = -Math.PI / 2; salmon.position.set(-37, 0.03, -21); targetGroup.add(salmon);
        const netWall = new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { wrap: true, repeat: [16, 4] }), color: 0x202226, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 });
        plane(netWall, 28, 7, -29.6, 3.5, 4, Math.PI / 2);
        const goalM = std(0xf2f2f2, 0.5, 0.2);
        [-9.5, 17.5].forEach(z => {
            [-1, 1].forEach(dx => box(0.08, 2.0, 0.08, -37 + dx, 1.0, z, goalM));
            box(2.08, 0.08, 0.08, -37, 2.0, z, goalM);
        });
        // palazzina a quattro piani sul fondo della tenda, in rilievo coi balconi (modello di src/graphics/Outdoor3D.js)
        const out = HIL_OUTDOOR.scene(targetGroup, { lit: true });
        out.building('palazzina', { x: XW - 1.2, z: CZ, ry: Math.PI / 2, wall: 0xe4e4e0, tint: 0xc9c9c4 });
        plane(texMat('wall_fabric.jpg', LZ / 5, 1, { roughness: 0.9 }), LZ, 8, XW + 0.02, 4, CZ, Math.PI / 2);   // telo ai lati della palazzina

        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(steelBeams), steel));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(poles), std(0xd8d8d8, 0.4, 0.6)));

        // ---------- 7. pavimento in cemento attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), new THREE.MeshStandardMaterial({ map: tex('floor_concrete.jpg', LX / 4, LZ / 4), roughness: 0.9 }));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CXH, -0.01, CZ);
        targetGroup.add(apron);

        // di sera il telo e le testate si spengono (blu scuro), restano accese le vetrate sotto la galleria
        registerArenaNightHook(isNight => {
            out.night(isNight);
            [[memMat, 0xf4f4f0, 0.1], [gableMat, 0xe6e6e2, 0.1], [shop, 0xd8d8d8, 0.7]].forEach(([m, c, k]) => {
                m.color.setHex(c);
                if (isNight) m.color.multiplyScalar(k).lerp(new THREE.Color(m === shop ? 0xffe2b0 : 0x0e1626), m === shop ? 0.2 : 0.45);
            });
        });

        // ---------- 8. pubblico: in gradinata (guarda +x) e in piedi lungo la galleria (guarda +z)
        const outfits = [0x1f4fbf, 0xf8fafc, 0x1f4fbf, 0x141416, 0xd31145, 0x009543, 0xffce00, 0x4b5563, 0xf8fafc, 0x6b7280];
        const jmats = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xd0a080, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z, face) => {
            const root = new THREE.Group();
            const mat = jmats[Math.floor(Math.random() * jmats.length)];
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
        fanSpots.forEach(p => {
            const mid = 1 - Math.min(1, Math.abs(p.z) / 30);
            HIL_STANDS.offer(keep * (0.35 + 0.3 * mid), fan, p.x, p.y, p.z, 0);
        });
        for (let x = GX0 + 2; x < GX1 - 2; x += 0.9) {
            HIL_STANDS.offer(keep * 0.5, fan, x + (Math.random() - 0.5) * 0.3, G_Y + 0.3, ZG - 0.6, -Math.PI / 2);
            HIL_STANDS.offer(keep * 0.2, fan, x + (Math.random() - 0.5) * 0.5, G_Y + 0.3, ZG - 1.6, -Math.PI / 2);
        }
    }

    registerArenaBuilder('dome', buildDomeArchitecture);
})();
