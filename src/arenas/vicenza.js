// Palazzetto "vicenza": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, arenaSwayItems, CIT_TEX, ...).
(function () {
    // =====================================================================
    // PALAFERRARIN DI VICENZA — capannone con pareti in blocchi verniciati,
    // pilastri, fascia finestrata, copertura a pannelli chiari su travi color crema,
    // proiettori LED, tabellone a parete, stendardi e transenne gialle.
    // Texture in assets/textures/vicenza/ (tools/generate_vicenza_textures.py).
    // =====================================================================
    function buildPalaFerrarinArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = VIC_TEX;
        const XW = -27.0, XE = 24.5, HL = 41;               // pareti lunghe (tribuna / panchine) e testate
        const CXH = (XW + XE) / 2, HALF = (XE - XW) / 2;
        const WIN_Y0 = 7.5, WIN_Y1 = 9.5, DECK_BASE = 14.2, DECK_RISE = 1.4, BOTTOM_CHORD = 12.3;
        const deckY = x => DECK_BASE + DECK_RISE * (1 - ((x - CXH) / HALF) ** 2);
        const tmpM = new THREE.Matrix4();

        // ---------- materiali
        const darkSteel = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.5, roughness: 0.45 });
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        // blocchi 40 x 20 cm: l'immagine copre 4 x 2 m (tools/generate_structure_textures.py)
        const wallMatFor = (len, h, color) => new THREE.MeshStandardMaterial({
            map: loadFileTexture(T + 'wall_block.jpg', { repeat: [len / 4, h / 2] }),
            normalMap: loadFileTexture(T + 'wall_block_n.jpg', { repeat: [len / 4, h / 2] }),
            roughness: 0.9, color: color || 0xffffff, vertexColors: !color
        });
        const winMat = new THREE.MeshStandardMaterial({
            map: loadFileTexture(T + 'windows.jpg'), emissive: 0xffffff, emissiveMap: loadFileTexture(T + 'windows.jpg'),
            emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.3
        });
        winMat.userData.dayMap = loadFileTexture(T + 'windows_day.jpg');
        winMat.userData.sunWindow = true;           // finestra verso l'esterno: di giorno ci entra il sole (index.html)

        // ---------- 0. pavimento di servizio sotto tutto il capannone (fra balaustre, panchine, tribuna e pareti): cemento
        // verniciato grigio, appena sotto la pista. Senza, fuori dalle balaustre si vedeva il vuoto
        const serviceFloor = new THREE.Mesh(
            new THREE.PlaneGeometry(XE - XW + 1, 2 * HL + 1),       // un poco oltre le pareti: niente fessura alla base
            HIL_WALLS.floor(0x74797e, 0.78)
        );
        serviceFloor.rotation.x = -Math.PI / 2;
        serviceFloor.position.set(CXH, -0.015, 0);
        serviceFloor.receiveShadow = preset.shadows;
        targetGroup.add(serviceFloor);

        // ---------- 1. pareti: blocchi bianchi, fascia finestrata, fascia alta più scura
        function wallPlane(mat, w, h, x, y, z, rotY) {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z);
            m.rotation.y = rotY;
            targetGroup.add(m);
            return m;
        }
        const sides = [
            { len: 2 * HL, x: XW, z: 0, rot: Math.PI / 2 },      // lato tribuna (guarda +x)
            { len: 2 * HL, x: XE, z: 0, rot: -Math.PI / 2 },     // lato panchine (guarda -x)
            { len: XE - XW, x: CXH, z: -HL, rot: 0 },            // testata nord
            { len: XE - XW, x: CXH, z: HL, rot: Math.PI }        // testata sud
        ];
        // parete bassa: in fondo la polvere del pavimento scurisce i blocchi
        function soiledPlane(len, h) {
            const g = new THREE.PlaneGeometry(len, h, 1, 3), P = g.attributes.position, U = g.attributes.uv, c = [], at = [h, 0.6, 0.16, 0], shade = [1, 1, 0.9, 0.7];
            for (let i = 0; i < P.count; i++) {
                const k = Math.floor(i / 2);
                P.setY(i, at[k] - h / 2); U.setY(i, at[k] / h);
                c.push(shade[k], shade[k] ** 1.15, shade[k] ** 1.4);
            }
            g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
            return g;
        }
        const FIT = window.HIL_FITTINGS, WIN_W = 5.3, frames = [], up = new THREE.Vector3(0, 1, 0);
        sides.forEach((sd, si) => {
            const lower = new THREE.Mesh(soiledPlane(sd.len, WIN_Y0), wallMatFor(sd.len, WIN_Y0));
            lower.position.set(sd.x, WIN_Y0 / 2, sd.z);
            lower.rotation.y = sd.rot;
            lower.receiveShadow = preset.shadows;
            targetGroup.add(lower);
            const upperH = DECK_BASE + DECK_RISE - WIN_Y1 + 0.2;
            wallPlane(wallMatFor(sd.len, upperH, 0x8f8a83), sd.len, upperH, sd.x, WIN_Y1 + upperH / 2, sd.z, sd.rot);
            // finestre modellate (tools/generate_structures3d.py), una per campata fra i pilastri; quelle in fondo sono più strette
            const cuts = si < 2 ? [-HL] : [XW], long = si < 2;
            if (long) for (let z = -36; z <= 36; z += 6) cuts.push(z); else for (let x = -21; x <= 21; x += 6) cuts.push(x);
            cuts.push(long ? HL : XE);
            const q = new THREE.Quaternion().setFromAxisAngle(up, sd.rot), out = new THREE.Vector3(0, 0, -0.19).applyQuaternion(q), panes = [];
            for (let i = 0; i + 1 < cuts.length; i++) {
                const a = cuts[i] + (i ? 0.35 : 0), b = cuts[i + 1] - (i + 2 < cuts.length ? 0.35 : 0), k = (b - a) / WIN_W, c = (a + b) / 2;
                const p = new THREE.Vector3(long ? sd.x : c, WIN_Y0, long ? c : sd.z), s = new THREE.Vector3(k, 1, 1);
                frames.push(new THREE.Matrix4().compose(p, q, s));
                panes.push(new THREE.Matrix4().compose(p.clone().add(out).setY((WIN_Y0 + WIN_Y1) / 2), q, s));
            }
            const glass = new THREE.InstancedMesh(new THREE.PlaneGeometry(WIN_W, WIN_Y1 - WIN_Y0), winMat, panes.length);
            panes.forEach((m, i) => glass.setMatrixAt(i, m));
            glass.instanceMatrix.needsUpdate = true;
            targetGroup.add(glass);
        });
        const sash = new THREE.MeshStandardMaterial({ color: 0x8fa3b2, transparent: true, opacity: 0.22, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false });
        FIT.place(targetGroup, 'finestra', frames, { cell: 13, near: 17, mats: { v: sash } });

        // pilastri ogni 6 m: calcestruzzo liscio verniciato, spigoli smussati
        const pillars = [];
        for (let z = -36; z <= 36; z += 6) { pillars.push([XW + 0.35, z]); pillars.push([XE - 0.35, z]); }
        for (let x = -21; x <= 21; x += 6) { pillars.push([x, -HL + 0.4]); pillars.push([x, HL - 0.4]); }
        const outline = new THREE.Shape(), PX = 0.35, PZ = 0.4, CH = 0.03;
        [[-PX + CH, -PZ], [PX - CH, -PZ], [PX, -PZ + CH], [PX, PZ - CH], [PX - CH, PZ], [-PX + CH, PZ], [-PX, PZ - CH], [-PX, -PZ + CH]].forEach(([x, y], i) => i ? outline.lineTo(x, y) : outline.moveTo(x, y));
        const pillarGeo = window.HIL_SURFACES.project(new THREE.ExtrudeGeometry(outline, { depth: BOTTOM_CHORD, bevelEnabled: false }).rotateX(-Math.PI / 2), 'plaster');
        const pillarMesh = new THREE.InstancedMesh(pillarGeo, window.HIL_SURFACES.material('plaster', 0xd9d6cb), pillars.length);
        pillars.forEach(([x, z], i) => { tmpM.makeTranslation(x, 0, z); pillarMesh.setMatrixAt(i, tmpM); });
        pillarMesh.instanceMatrix.needsUpdate = true;
        pillarMesh.receiveShadow = preset.shadows;
        targetGroup.add(pillarMesh);

        // ---------- 2. copertura come nella foto: pannelli chiari e caldi, attraversati per tutta la lunghezza dagli
        // arcarecci più scuri a distanza regolare (una campata = una ripetizione dell'immagine)
        const LIN = window.HIL_LINEAR, BAYS = 26, NEAR = !lowQ;
        const paint = (c, linear, rough, metal = 0.1) => new THREE.MeshStandardMaterial({ color: LIN ? linear : c, metalness: metal, roughness: rough });
        const cream = paint(0xf6ecda, 0xe8dab6, 0.55, 0), purlinMat = paint(0x7c7066, 0x82766a, 0.7, 0), zinc = paint(0xd3d9de, 0xc9d0d6, 0.5, 0.1);
        const bayX = i => XW + (XE - XW) * i / BAYS;
        const dPos = [], dUv = [], dIdx = [];
        for (let j = 0; j <= 1; j++) for (let i = 0; i <= BAYS; i++) {
            const z = j ? HL : -HL;
            dPos.push(bayX(i), deckY(bayX(i)), z);
            dUv.push(i, z / 4);
        }
        for (let i = 0; i < BAYS; i++) dIdx.push(i, i + BAYS + 1, i + 1, i + 1, i + BAYS + 1, i + BAYS + 2);
        const deckGeo = new THREE.BufferGeometry();
        deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
        deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
        deckGeo.setIndex(dIdx);
        deckGeo.computeVertexNormals();
        targetGroup.add(new THREE.Mesh(deckGeo, new THREE.MeshStandardMaterial({
            map: loadFileTexture(T + 'ceiling_deck.jpg', { wrap: true }),
            normalMap: loadFileTexture(T + 'ceiling_deck_n.jpg', { wrap: true }),
            // il tetto prende poca luce dal basso: un filo di chiarore proprio, come nella foto coi fari accesi
            emissive: 0xffffff, emissiveMap: loadFileTexture(T + 'ceiling_deck.jpg', { wrap: true }), emissiveIntensity: LIN ? 0.05 : 0.2, color: LIN ? 0xf0e4c2 : 0xffffff,
            roughness: 0.75, metalness: 0, side: THREE.DoubleSide
        })));
        const PUR = 0.2, purlins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, PUR, 2 * HL), purlinMat, BAYS + 1);
        for (let i = 0; i <= BAYS; i++) { tmpM.makeTranslation(bayX(i), deckY(bayX(i)) - PUR / 2, 0); purlins.setMatrixAt(i, tmpM); }
        purlins.instanceMatrix.needsUpdate = true;
        targetGroup.add(purlins);

        // ---------- 3. travi reticolari color crema, una per pilastro: sezione a triangolo, due correnti in alto e uno
        // doppio in basso, uniti dalle aste a V; aste e corrente basso sono coppie di profili coi calastrelli
        const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
        const beams = [], nodes = [], NP = 16, SPREAD = 0.72, PAIR = 0.09, topAt = x => deckY(x) - PUR - 0.07;
        const twin = (p, q, t, gap, plates) => {               // due profili affiancati, distanti `gap` lungo la pista o lungo la trave
            const off = gap.clone().multiplyScalar(0.5);
            const s = t * (t < 0.05 ? 1.35 : 1.15);
            beams.push([p.clone().add(off), q.clone().add(off), s], [q.clone().sub(off), p.clone().sub(off), s]);
            for (let k = 1; k <= plates; k++) { const c = p.clone().lerp(q, k / (plates + 1)); beams.push([c.clone().add(off), c.clone().sub(off), t * 0.95]); }
        };
        for (let i = 0; i < NP; i++) {
            const x0 = XW + (XE - XW) * i / NP, x1 = XW + (XE - XW) * (i + 1) / NP, xm = (x0 + x1) / 2;
            twin(V(x0, BOTTOM_CHORD), V(x1, BOTTOM_CHORD), 0.085, V(0, 0, 0.2), NEAR ? 2 : 0);
            [-SPREAD, SPREAD].forEach(z => {
                beams.push([V(x0, topAt(x0), z), V(x1, topAt(x1), z), 0.12, 'ca_scatolare']);
                nodes.push([xm, BOTTOM_CHORD + 0.10, 0, 0.9, Math.sign(z) * 0.06]);
                if (i) nodes.push([x0, topAt(x0) - 0.09, Math.PI, 0.9, z]);
                [x0, x1].forEach(xt => {
                    const lo = V(xm, BOTTOM_CHORD + 0.03, Math.sign(z) * 0.08), hi = V(xt + (xm - xt) * 0.08, topAt(xt), z);
                    if (NEAR) twin(lo, hi, 0.038, V(PAIR, 0, 0), 4); else beams.push([lo, hi, 0.07]);
                });
            });
            beams.push([V(x0, topAt(x0), -SPREAD), V(x0, topAt(x0), SPREAD), 0.06]);
        }
        const trussZ = [];
        for (let z = -36; z <= 36; z += 6) trussZ.push(z);
        HIL_ROOF.trusses(targetGroup, beams, nodes, trussZ, { mat: cream, kind: 'ca_angolare', near: 24 });
        HIL_ROOF.services(targetGroup, { y: BOTTOM_CHORD - 0.05, z0: -38, z1: 38, trays: [-10.5, 9.5], pipes: [-1.5, 3.5] });

        // ---------- 4. fari: tre per ogni capo di trave, contro le pareti lunghe, inclinati verso la pista
        const lampCount = trussZ.length * 6;
        const housings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.14, 0.62), darkSteel, lampCount);
        const lensGeo = new THREE.PlaneGeometry(0.42, 0.54);
        lensGeo.rotateX(Math.PI / 2);
        const lenses = new THREE.InstancedMesh(lensGeo, lightMat, lampCount);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png'), arm = [], LY = BOTTOM_CHORD - 0.42;
        let li = 0;
        [-1, 1].forEach(side => trussZ.forEach(z => {
            const x = side < 0 ? XW + 2.7 : XE - 2.7, tilt = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -side * 0.42);
            arm.push([V(x, LY + 0.22, z - 1.1), V(x, LY + 0.22, z + 1.1), 0.06], [V(x, LY + 0.22, z), V(x, BOTTOM_CHORD, z), 0.06]);
            [-0.8, 0, 0.8].forEach(dz => {
                const c = V(x, LY, z + dz), down = V(0, -0.09, 0).applyQuaternion(tilt), one = V(1, 1, 1);
                housings.setMatrixAt(li, tmpM.compose(c, tilt, one));
                lenses.setMatrixAt(li, tmpM.compose(c.clone().add(down), tilt, one));
                if (!lowQ) {
                    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf4f8ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
                    spr.scale.set(2, 2, 1);
                    spr.position.copy(c).addScaledVector(down, 2.2);
                    targetGroup.add(spr);
                }
                li++;
            });
        }));
        housings.instanceMatrix.needsUpdate = true;
        lenses.instanceMatrix.needsUpdate = true;
        targetGroup.add(housings, lenses, new THREE.Mesh(mergeBeamGeometry(arm), cream));

        // apparecchi neri tondi appesi alle travi
        [[-7, -12], [6, -12], [-7, 12], [6, 12]].forEach(([x, z]) => {
            const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.55, 16), darkSteel);
            drum.position.set(x, BOTTOM_CHORD - 0.7, z);
            const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), darkSteel);
            rod.position.set(x, BOTTOM_CHORD - 0.2, z);
            targetGroup.add(drum, rod);
        });
        // condotto dell'aria rettangolare in lamiera zincata, sopra le finestre e tutt'attorno, con le flange dei giunti
        const ductY = 11.35, DW = 0.9, DH = 0.9, dx0 = XW + 1.35, dx1 = XE - 1.35, dz1 = HL - 1.35;
        const run = (x0, z0, x1, z1) => {
            // tratti da 1,5 m con le flange, griglie di mandata verso la pista, tiranti fino alle travi (src/graphics/Roof3D.js)
            const u = Math.hypot(x1 - x0, z1 - z0), ex = (x1 - x0) / u * DW / 2, ez = (z1 - z0) / u * DW / 2, nx = -ez * 2 / DW, nz = ex * 2 / DW;
            HIL_ROOF.duct(targetGroup, { piece: 'co_rett', x0: x0 + ex, z0: z0 + ez, x1: x1 - ex, z1: z1 - ez, y: ductY, r: 1, mat: zinc });
            HIL_FITTINGS.place(targetGroup, 'co_angolo', [tmpM.clone().makeTranslation(x0, ductY, z0)], { near: 13, mats: { k: HIL_ROOF.tint(zinc) } });
            const grid = [], rods = [], ry = Math.atan2(nx, nz), m = Math.round(u / 6);
            for (let i = 0; i < m; i++) {
                const t = (i + 0.5) / m, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
                grid.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x + nx * (DW / 2 + 0.025), ductY, z + nz * (DW / 2 + 0.025)));
                [-0.5, 0.5].forEach(s => rods.push(new THREE.Matrix4().makeScale(1, BOTTOM_CHORD - ductY + DH / 2, 1).setPosition(x + nx * s, ductY - DH / 2, z + nz * s)));
            }
            HIL_FITTINGS.place(targetGroup, 'co_bocchetta', grid, { cell: 14, near: 16, mats: { k: HIL_ROOF.tint(zinc) } });
            HIL_FITTINGS.place(targetGroup, 'co_tirante', rods, { cell: 14, near: 16 });
        };
        run(dx0, dz1, dx0, -dz1); run(dx1, -dz1, dx1, dz1); run(dx0, -dz1, dx1, -dz1); run(dx1, dz1, dx0, dz1);
        // lampade di servizio a disco, spente, una per campata sotto il condotto
        const discs = [];
        for (let z = -33; z <= 33; z += 6) discs.push([dx0 + 0.85, z], [dx1 - 0.85, z]);
        const disc = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.36, 0.2, 18), cream, discs.length);
        discs.forEach(([x, z], i) => { tmpM.makeTranslation(x, ductY - 0.3, z); disc.setMatrixAt(i, tmpM); });
        disc.instanceMatrix.needsUpdate = true;
        targetGroup.add(disc);
        // fascia scura fra le finestre e il tetto
        const lintel = [[0.12, 0.34, 2 * HL, XW + 0.07, WIN_Y1 + 0.17, 0], [0.12, 0.34, 2 * HL, XE - 0.07, WIN_Y1 + 0.17, 0],
            [XE - XW, 0.34, 0.12, CXH, WIN_Y1 + 0.17, -HL + 0.07], [XE - XW, 0.34, 0.12, CXH, WIN_Y1 + 0.17, HL - 0.07]];
        targetGroup.add(new THREE.Mesh(HIL_SURFACES.boxes(lintel, 'metal'), paint(0x3a4250, 0x333b49, 0.6)));

        // ---------- 5. porte, tabellone, stendardi e striscioni
        const addDoor = (x, z, ry, w = 2.5) => HIL_DOORS.add(targetGroup, { x, z, ry, w });
        addDoor(XE - 0.05, 3, -Math.PI / 2);
        addDoor(XE - 0.05, 27, -Math.PI / 2, 1.6);
        addDoor(-18, -HL + 0.05, 0, 1.6);
        addDoor(12, HL - 0.05, Math.PI, 1.6);

        const bannerMats = {};
        function bMat(file) {
            if (!bannerMats[file]) {
                const tex = loadFileTexture(T + file);
                bannerMats[file] = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.18, roughness: 0.85 });
            }
            return bannerMats[file];
        }
        // lato panchine (+x), visto dalla tribuna
        const onEast = (file, w, h, z, y) => wallPlane(bMat(file), w, h, XE - 0.06, y, z, -Math.PI / 2);
        onEast('banners/lifestyle.jpg', 4.3, 1.07, -27, 4.6);
        onEast('banners/bcc.jpg', 4.3, 1.07, -20.5, 5.9);
        onEast('banners/emo.jpg', 4.3, 1.07, -15, 4.4);
        onEast('banners/alma.jpg', 4.3, 1.07, -12.5, 6.0);
        HIL_SCOREBOARD3D.photo(targetGroup, onEast('scoreboard.jpg', 3.9, 2.44, -3, 5.0), 'foto_vicenza');      // fra due pilastri (z -6 e 0)
        [[-7.2, 5.7], [-7.2, 4.4], [1.2, 5.7], [1.2, 4.4]].forEach(([z, y]) => onEast('banners/mc_square.jpg', 1.1, 1.1, z, y));
        onEast('banners/history.jpg', 5.8, 2.9, 7.5, 5.2);
        onEast('banners/mc.jpg', 4.3, 1.07, 14.5, 4.4);
        onEast('banners/coppa.jpg', 1.7, 3.4, 19.5, 5.4);
        onEast('banners/devil.jpg', 3.6, 3.6, 23.5, 5.3);
        onEast('banners/promopost.jpg', 4.3, 1.07, 33, 4.6);
        // testate
        const onNorth = (file, w, h, x, y) => wallPlane(bMat(file), w, h, x, y, -HL + 0.06, 0);
        const onSouth = (file, w, h, x, y) => wallPlane(bMat(file), w, h, x, y, HL - 0.06, Math.PI);
        onNorth('banners/wildcats.jpg', 4.3, 1.07, -15, 4.6);
        onNorth('banners/mc.jpg', 4.3, 1.07, -9.5, 4.6);
        onNorth('banners/quadro.jpg', 5.6, 1.0, 10.5, 5.4);
        onNorth('banners/tecnoforniture.jpg', 4.3, 1.07, 10.5, 4.0);
        onSouth('banners/verdecasa.jpg', 4.3, 1.07, 12, 4.6);
        onSouth('banners/mc.jpg', 4.3, 1.07, -12, 4.6);
        onSouth('banners/alma.jpg', 4.3, 1.07, -18.5, 5.8);
        // lato tribuna (-x), sopra le gradinate
        const onWest = (file, w, h, z, y) => wallPlane(bMat(file), w, h, XW + 0.06, y, z, Math.PI / 2);
        onWest('banners/mc.jpg', 4.3, 1.07, -14, 5.6);
        onWest('banners/bcc.jpg', 4.3, 1.07, 0, 5.6);
        onWest('banners/emo.jpg', 4.3, 1.07, 14, 5.6);

        // ---------- 6. reti di protezione dietro le porte (lasciando libero il tabellone)
        const netTex = loadFileTexture(CIT_TEX + 'netting.png', { repeat: [12.5 / 0.12, 3 / 0.12] });
        const netMatProt = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.5 });
        [-1, 1].forEach(dir => [-11.75, 11.75].forEach(nx => {
            const net = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 3.0), netMatProt);
            net.position.set(nx, 4.0, dir * 36.32);
            targetGroup.add(net);
        }));

        // ---------- 7. transenne gialle davanti alla tribuna (interrotte al tavolo cronometristi e alle panche dei puniti)
        const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf0bd16, roughness: 0.45, metalness: 0.3 });
        [-1, 1].forEach(s => HIL_TERRACE.fence(targetGroup, -19.62, s * 8.05, -19.62, s * 26.45, fenceMat));
        const railMat = new THREE.MeshStandardMaterial({ color: 0x24703c, metalness: 0.4, roughness: 0.4 });
        [-1, 1].forEach(s => {
            const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 18.3, 8), railMat);
            rail.rotation.x = Math.PI / 2;
            rail.position.set(-19.62, 1.18, s * 17.2);
            targetGroup.add(rail);
        });
    }

    registerArenaBuilder('vicenza', buildPalaFerrarinArchitecture);
})();
