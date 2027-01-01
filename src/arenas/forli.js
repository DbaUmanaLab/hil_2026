// Palazzetto "forli": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, arenaSwayItems, CIT_TEX, ...).
(function () {
    // =====================================================================
    // PATTINODROMO COMUNALE DI FORLÌ — capannone con telaio in acciaio verde, rifatto dalle foto: una campata ogni 4,7 m con
    // finestroni a otto vetri (sul lato del tavolo con le tende a rullo crema) o controventi a X, condotto dell'aria in lamiera
    // a punte di diamante sul lato del tavolo e doppio sulle testate, con la salita verso il tetto; i due tabelloni sovrapposti
    // sopra l'ingresso; di fronte la tribuna in legno, interrotta dal passaggio sotto il ballatoio blu con la scala.
    // Pezzi: src/graphics/Forli3DModel.js (tools/generate_forli3d.py). Texture: assets/textures/forli/ (tools/generate_forli_textures.py).
    // =====================================================================
    function buildForliArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/forli/';
        const XW = -27.6, XE = 24.5, HL = 40;   // XE: parete ufficiale (panchine e cronometristi), XW: dietro la tribuna
        const CXH = (XW + XE) / 2;
        const LOW_H = 4.62, CHORD = 11.7, ROOF = 13.7;
        const BAYS = 17, BAY = 2 * HL / BAYS, EBAYS = 11, EBAY = (XE - XW) / EBAYS;      // campate dei lati lunghi e delle testate
        arenaCameraRoof = () => CHORD - 0.8;        // la telecamera resta sotto le capriate
        const tmpM = new THREE.Matrix4();
        const greenSteel = new THREE.MeshStandardMaterial({ color: 0x1b4e37, roughness: 0.5, metalness: 0.35 });
        const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1c3a2c, roughness: 0.55, metalness: 0.35 });
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xfffbea });
        const texMat = (file, rx, ry, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ map: loadFileTexture(T + file, { repeat: [rx, ry] }), roughness: 0.85 }, extra));

        // ---------- 1. pareti: in basso intonaco bianco sul lato del tavolo e pannelli grigi altrove, sopra lamiera grigio chiaro
        const sides = [
            { len: 2 * HL, x: XW, z: 0, rot: Math.PI / 2 },
            { len: 2 * HL, x: XE, z: 0, rot: -Math.PI / 2, white: true },
            { len: XE - XW, x: CXH, z: -HL, rot: 0 },
            { len: XE - XW, x: CXH, z: HL, rot: Math.PI }
        ];
        const plane = (mat, w, h, x, y, z, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = rot; targetGroup.add(m); return m; };
        const whiteMat = HIL_WALLS.plaster(0xf0f0ec), greyMat = HIL_WALLS.plaster(0xb4b6b2), backMat = new THREE.MeshStandardMaterial({ color: 0x8b8d8a, roughness: 0.8 });
        const ductMat = HIL_WALLS.skin(new THREE.MeshStandardMaterial({ color: 0xc6ccd2, vertexColors: true, metalness: 0.3, roughness: 0.42, side: THREE.DoubleSide }), { wear: 0.5 });
        const panelMat = HIL_WALLS.skin(new THREE.MeshStandardMaterial({ color: 0xd2d1cb, vertexColors: true, metalness: 0.05, roughness: 0.65, side: THREE.DoubleSide }), { wear: 0.8, drip: 1 });
        sides.forEach(sd => {
            const n = new THREE.Vector3(Math.sin(sd.rot), 0, Math.cos(sd.rot));
            plane(sd.white ? whiteMat : greyMat, sd.len, LOW_H, sd.x, LOW_H / 2, sd.z, sd.rot).receiveShadow = preset.shadows;
            plane(backMat, sd.len, ROOF - LOW_H, sd.x, (LOW_H + ROOF) / 2, sd.z, sd.rot);
            const tx = Math.cos(sd.rot) * sd.len / 2, tz = -Math.sin(sd.rot) * sd.len / 2, at = d => ({ x0: sd.x + tx + n.x * d, z0: sd.z + tz + n.z * d, x1: sd.x - tx + n.x * d, z1: sd.z - tz + n.z * d });
            HIL_WALLS.run(targetGroup, 'pa_zoccolo', at(0));
            HIL_WALLS.run(targetGroup, 'pa_pannello', Object.assign(at(0.003), { y: LOW_H, rows: 2, dy: 4.55, sy: 0.875, mat: panelMat, near: 18 }));
        });

        // ---------- 2. telaio verde a campate: colonne, correnti, controventi e finestroni
        const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
        const at = (x, y, z, ry = 0, sx = 1, sy = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), V(sx, sy, 1));
        // punto di una parete: u metri da sinistra per chi la guarda dalla pista, d metri in fuori
        const east = (u, y, d = 0, sx, sy) => at(XE - d, y, -HL + u, -Math.PI / 2, sx, sy), west = (u, y, d = 0, sx, sy) => at(XW + d, y, HL - u, Math.PI / 2, sx, sy);
        const north = (u, y, d = 0, sx, sy) => at(XW + u, y, -HL + d, 0, sx, sy), south = (u, y, d = 0, sx, sy) => at(XE - u, y, HL - d, Math.PI, sx, sy);
        // f finestra, t tenda, l tenda da una parte, r tenda strappata, x controvento, s tabellone, . solo i correnti
        const WALLS = [
            { on: east, bay: BAY, plan: 'xltxttrsttltxtffx' },
            { on: west, bay: BAY, plan: 'xfffxfff.fffxfffx'.split('').reverse().join('') },
            { on: north, bay: EBAY, plan: 'xfffffff..x' },
            { on: south, bay: EBAY, plan: 'x..fffffffx' }
        ];
        const P = {}, put = (piece, m) => (P[piece] || (P[piece] = [])).push(m);
        const winMat = HIL_WINDOWS.pane({ top: '#b6d2ea', bottom: '#e6eee6', trees: '#8aa67e', glow: 0.7 }), SILL = 4.9, WIN = { f: 'fo_finestra', t: 'fo_tenda', l: 'fo_tenda_lato', r: 'fo_tenda_rotta' };
        WALLS.forEach(w => [...w.plan].forEach((k, i) => {
            const u = (i + 0.5) * w.bay, sx = w.bay / BAY;
            if (i) put('fo_pilastro', w.on(i * w.bay, 0));
            put('fo_correnti', w.on(u, 0, 0, sx));
            if (k === 'x' || k === 's') put('fo_croce', w.on(u, 0, 0, sx));
            if (!WIN[k]) return;
            put(WIN[k], w.on(u, SILL, 0.14));
            if (k !== 't') { const g = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 4.1), winMat); g.applyMatrix4(w.on(u, SILL + 2.1, 0.2)); targetGroup.add(g); }
        }));

        // ---------- 2b. condotto dell'aria: uno sul lato del tavolo (interrotto dal tabellone), due sovrapposti sulle testate
        const SB = 7, DUCT = 3.36;
        for (let i = 0; i < BAYS; i++) if (i !== SB) put(i % 2 ? 'fo_condotto_g' : 'fo_condotto', east((i + 0.5) * BAY, DUCT));
        [SB, SB + 1].forEach(i => put('fo_testa', east(i * BAY, DUCT)));
        [north, south].forEach(on => {
            const flip = on === south;
            for (let i = 0; i < EBAYS; i++) {
                const u = (i + 0.5) * EBAY, k = EBAY / BAY;
                put(i % 2 ? 'fo_condotto' : 'fo_condotto_g', on(u, DUCT, 0, k));
                if (flip ? i < EBAYS - 1 : i > 0) put(i % 4 === 2 ? 'fo_condotto_g' : 'fo_condotto', on(u, DUCT - 1.18, 0, k));
            }
            put('fo_testa', on(flip ? (EBAYS - 1) * EBAY : EBAY, DUCT - 1.18));
            put('fo_camino', on(flip ? 1.5 * EBAY : (EBAYS - 1.5) * EBAY, DUCT + 1.16));
        });

        // ---------- 2c. lato del tavolo: ingresso sotto il tabellone, tromba; finestre basse delle testate; ballatoio e reti raccolte
        const BX = 2.35;                              // centro del ballatoio (z), fra la bandiera e la finestra
        put('fo_ingresso', east((SB + 0.5) * BAY - 0.5, 0, 0.02));
        put('fo_tromba', east((SB + 0.5) * BAY + 0.1, 4.05));
        put('fo_ballatoio', west(HL - BX, 0));
        [[1.5, north], [3.5, north], [5.5, north], [7.5, north], [3.5, south], [5.5, south], [7.5, south], [9.5, south]].forEach(([k, on]) => {
            put('fo_bassa', on(k * EBAY, 0.72)); put('vetro_basso', on(k * EBAY, 1.3, 0.03));
        });
        [[-15.6, -35.5], [-15.6, 35.5]].forEach(([x, z]) => put('fo_rete', at(x, 0, z, x * z > 0 ? 0.6 : -0.6)));
        const blindGlow = new THREE.MeshStandardMaterial({ color: 0xf1e6c6, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xe9d9ae, emissiveIntensity: 0.3 });
        registerArenaNightHook(night => { blindGlow.emissiveIntensity = night ? 0.03 : 0.3; });
        const lowPane = new THREE.MeshStandardMaterial({ color: 0xdfe9ec, emissive: 0xe4eef0, emissiveIntensity: 0.45, roughness: 0.3 });
        registerArenaNightHook(night => { lowPane.emissiveIntensity = night ? 0.03 : 0.45; lowPane.color.setHex(night ? 0x2a3342 : 0xdfe9ec); });
        const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 1.1), lowPane, P.vetro_basso.length);
        P.vetro_basso.forEach((m, i) => panes.setMatrixAt(i, m));
        delete P.vetro_basso;
        targetGroup.add(panes);
        const inside = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xd6d6d6, side: THREE.DoubleSide }), both = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.08, side: THREE.DoubleSide });
        Object.keys(P).forEach(k => HIL_FITTINGS.place(targetGroup, k, P[k], { cell: 14, near: k === 'fo_ballatoio' ? 26 : 22, cast: k === 'fo_ballatoio', mats: { k: k.startsWith('fo_tenda') ? blindGlow : ductMat, e: inside, m: both } }));
        // sotto il condotto le colonne sono rivestite di grigio, con il profilo rosso (lato del tavolo)
        const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, DUCT, 0.62), new THREE.MeshStandardMaterial({ color: 0xaab0b5, roughness: 0.7 }), BAYS - 1), strips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 2.2, 0.09), new THREE.MeshStandardMaterial({ color: 0xb8432f, roughness: 0.6 }), BAYS - 1);
        for (let i = 1; i < BAYS; i++) { boxes.setMatrixAt(i - 1, at(XE - 0.25, DUCT / 2, -HL + i * BAY)); strips.setMatrixAt(i - 1, at(XE - 0.515, 1.1, -HL + i * BAY + 0.2)); }
        targetGroup.add(boxes, strips);

        // ---------- 3. copertura: capriate scure, arcarecci, lamiera
        const truss = [], nodes = [];              // coppie di angolari coi fazzoletti nei nodi (src/graphics/Roof3D.js)
        const NP = 26;
        for (let i = 0; i < NP; i++) {
            const x0 = XW + (XE - XW) * i / NP, x1 = XW + (XE - XW) * (i + 1) / NP;
            truss.push([V(x0, CHORD, 0), V(x1, CHORD, 0), 0.16], [V(x0, ROOF - 0.2, 0), V(x1, ROOF - 0.2, 0), 0.18], [V(x0, CHORD, 0), V(x0, ROOF - 0.2, 0), 0.08]);
            if (i) nodes.push([x0, CHORD + 0.02, 0, i % 2 ? 0.8 : 1.25], [x0, ROOF - 0.22, Math.PI, i % 2 ? 1.25 : 0.8]);
            truss.push(i % 2 === 0 ? [V(x0, CHORD, 0), V(x1, ROOF - 0.2, 0), 0.07] : [V(x0, ROOF - 0.2, 0), V(x1, CHORD, 0), 0.07]);
        }
        const trussZ = [];
        for (let i = 1; i < BAYS; i++) trussZ.push(-HL + i * BAY);
        HIL_ROOF.trusses(targetGroup, truss, nodes, trussZ, { mat: darkSteel, kind: 'ca_angolari', near: 26 });
        // canaline dei cavi e tubi antincendio appesi sotto le capriate
        HIL_ROOF.services(targetGroup, { y: CHORD - 0.06, z0: -HL + 1, z1: HL - 1, trays: [-12.5, 14.5], pipes: [-3.5, 5.5] });
        const purl = [];
        for (let x = XW + 3; x < XE; x += 4.3) purl.push([V(x, ROOF - 0.1, -HL), V(x, ROOF - 0.1, HL), 0.14]);
        // capriate di collegamento lungo la sala: nelle foto il reticolo verde va nei due sensi
        [-20.2, -10.9, -1.55, 7.8, 17.1].forEach(x => {
            purl.push([V(x, CHORD, -HL), V(x, CHORD, HL), 0.12]);
            for (let i = 0; i < BAYS * 2; i++) { const z = -HL + i * BAY / 2; purl.push(i % 2 ? [V(x, ROOF - 0.2, z), V(x, CHORD, z + BAY / 2), 0.07] : [V(x, CHORD, z), V(x, ROOF - 0.2, z + BAY / 2), 0.07]); }
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(purl), darkSteel));
        const deck = new THREE.Mesh(new THREE.PlaneGeometry(XE - XW, 2 * HL), new THREE.MeshStandardMaterial({
            map: loadFileTexture(VIC_TEX + 'ceiling_deck.jpg', { repeat: [XE - XW, 2 * HL] }), color: 0x66727c, roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }));
        deck.rotation.x = Math.PI / 2;
        deck.position.set(CXH, ROOF, 0);
        targetGroup.add(deck);

        // ---------- 4. fari tondi sotto le capriate
        const lampXs = [-17, -8, 1, 10, 19];
        const nL = lampXs.length * Math.ceil(trussZ.length / 2);
        const housings = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.42, 0.4, 14), darkSteel, nL);
        const discs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.38, 16).rotateX(Math.PI / 2), lightMat, nL);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        let li = 0;
        const lampZ = trussZ.filter((_, i) => i % 2 === 0);
        lampZ.forEach(z => lampXs.forEach(x => {
            tmpM.makeTranslation(x, CHORD - 0.3, z); housings.setMatrixAt(li, tmpM);
            tmpM.makeTranslation(x, CHORD - 0.51, z); discs.setMatrixAt(li, tmpM);
            if (!lowQ) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6dc, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.6, 2.6, 1);
                spr.position.set(x, CHORD - 0.7, z);
                targetGroup.add(spr);
            }
            li++;
        }));
        housings.instanceMatrix.needsUpdate = true;
        discs.instanceMatrix.needsUpdate = true;
        targetGroup.add(housings, discs);

        // ---------- 5. porte dai telai verdi e uscite di sicurezza
        const door = (x, z, ry) => HIL_DOORS.add(targetGroup, { x, z, ry, color: 0x2a5b41, frame: 0x2c6146 });
        door(XE - 0.05, -HL + 3.5 * BAY, -Math.PI / 2);
        door(XE - 0.05, -HL + 13.5 * BAY, -Math.PI / 2);
        door(XW + 0.05, -HL + 1.5 * BAY, Math.PI / 2);
        door(XW + 0.05, BX, Math.PI / 2);                // il passaggio sotto il ballatoio
        HIL_DOORS.add(targetGroup, { x: XW + 9.5 * EBAY, z: -HL + 0.05, ry: 0, h: 2.0, color: 0xd4d7d4, frame: 0xa9afb2, sign: false });
        HIL_DOORS.add(targetGroup, { x: XW + 6.5 * EBAY, z: HL - 0.05, ry: Math.PI, h: 2.0, color: 0xd4d7d4, frame: 0xa9afb2, sign: false });

        // ---------- 6. striscioni, stendardo "Rossi R. 69", bandiere
        const bMats = {};
        const bMat = f => bMats[f] || (bMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, transparent: f.endsWith('.png'), alphaTest: 0.05, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18, roughness: 0.85, side: THREE.DoubleSide }); })());
        const onT = (f, w, h, z, y, d = 0.06) => plane(bMat(f), w, h, XE - d, y, z, -Math.PI / 2);      // lato del tavolo
        const onS = (f, w, h, z, y, d = 0.06) => plane(bMat(f), w, h, XW + d, y, z, Math.PI / 2);       // lato tribuna
        const zt = i => -HL + i * BAY, D = 0.96;      // D: davanti al condotto
        // appesi sotto il condotto, sul muro bianco
        [['fisr100.jpg', 2.5, 0.75], ['libertas.jpg', 3.6, 0.9], ['coppa_u19.jpg', 3.9, 0.98], ['campionesse.jpg', 3.9, 0.98]].forEach(([f, w, h], i) => onT('banners/' + f, w, h, zt([1.5, 4.5, 11.5, 14.5][i]), 2.72));
        onT('banners/artistico.jpg', 7.6, 1.05, zt(9) + 0.3, 2.95, D + 0.02);
        onT('banners/scuola.jpg', 4.2, 1.05, zt(10.5) + 0.9, 2.95, D + 0.02);
        onT('banners/forli_banner.jpg', 4.2, 1.05, zt(6) - 0.6, 2.95, D + 0.02);
        onT('banners/roday.jpg', 2.6, 1.0, zt(13) - 0.2, 2.95, D + 0.02);
        const rossi = onT('banners/rossi69.png', 2.3, 5.35, zt(10), 6.1, D + 0.06);
        rossi.renderOrder = 2;
        // bacheche, stemma e fogli appesi
        [[2.5, 1], [5.5, 0], [6.5, 1], [8.5, 0], [9.5, 1], [12.5, 0], [15.5, 1]].forEach(([i, k]) => onT('banners/bacheca' + k + '.png', 3.7, 1.39, zt(i), 1.75));
        onT('banners/stemma.jpg', 1.0, 1.25, zt(8) - 0.75, 2.6, 0.1);
        [1.5, 3.4, 5.4, 11.5, 13.5, 15.4].forEach((i, k) => onS('banners/bacheca' + k % 2 + '.png', 3.7, 1.39, zt(i), 3.72));
        // testate: teli sul condotto e, in quella nord, la fila di bandiere sotto i finestroni
        plane(bMat('banners/adjutor.jpg'), 3.4, 1.1, XE - 5.5 * EBAY, 4.45, HL - D - 0.02, Math.PI);
        plane(bMat('banners/rizzoli.jpg'), 3.4, 1.0, XE - 5.5 * EBAY, 5.55, HL - D - 0.02, Math.PI);
        plane(bMat('banners/fisr100.jpg'), 2.2, 0.95, XE - 3.15 * EBAY, 2.95, HL - D - 0.02, Math.PI);
        plane(bMat('banners/roday.jpg'), 2.3, 0.95, XE - 3.66 * EBAY, 2.95, HL - D - 0.02, Math.PI);
        // bandiera della città sopra il ballatoio, teli sul suo parapetto
        onS('banners/citta.jpg', 3.5, 3.9, zt(8.5), 7.35, 0.42);
        onS('banners/ballatoio.jpg', 5.5, 1.0, BX, 4.78, 1.74);
        ['argentina', 'svizzera', 'slovenia', 'regnounito', 'europa', 'italia', 'francia', 'spagna', 'portogallo'].forEach((f, i) => {
            const pivot = new THREE.Group();
            pivot.position.set(XW + (2.5 + i * 0.68) * EBAY, 6.1, -HL + 0.62);
            const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.0), bMat('flags/' + f + '.jpg'));
            fl.position.y = -0.55;
            pivot.add(fl);
            targetGroup.add(pivot);
            arenaSwayItems.push({ obj: pivot, amp: 0.04, speed: 0.7 + Math.random() * 0.4, phase: Math.random() * 6 });
        });
        const wire = [V(XW + 0.3, 6.14, -HL + 0.62), V(XE - 0.3, 6.14, -HL + 0.62), 0.02];
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry([wire]), darkSteel));

        // ---------- 7. reti di protezione dietro le porte
        const netTex = loadFileTexture(CIT_TEX + 'netting.png', { repeat: [24 / 0.12, 4 / 0.12] });
        const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.5 });
        [-1, 1].forEach(dir => {
            const net = new THREE.Mesh(new THREE.PlaneGeometry(24, 4), netMat);
            net.position.set(0, 4.5, dir * 36.32);
            targetGroup.add(net);
        });

        // ---------- 8. tribuna rialzata di fronte alle panchine: passerella, ringhiera verde, panche in legno, pubblico
        const concrete = HIL_SURFACES.material('concrete', 0x9a9da2);
        const railMat = new THREE.MeshStandardMaterial({ color: 0x23704a, roughness: 0.45, metalness: 0.4 });
        const woodMat = new THREE.MeshStandardMaterial({ map: getPhotorealisticPBRMaps().woodDiffuse, color: 0xd8a35a, roughness: 0.6 });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.4 });
        // due settori: in mezzo il passaggio sotto il ballatoio e il piede della scala
        const SECT = [[-27, -7.0], [6.1, 27]], rows = [{ x: -24.2, y: 1.25 }, { x: -25.35, y: 1.65 }, { x: -26.5, y: 2.05 }];
        SECT.forEach(([Z0, Z1]) => {
            const LEN = Z1 - Z0, ZC = (Z0 + Z1) / 2, rails = [], NF = Math.floor(LEN / 2.4);
            const walk = new THREE.Mesh(HIL_SURFACES.geo(2.2, 0.9, LEN, concrete), concrete);
            walk.position.set(-22.5, 0.45, ZC);
            targetGroup.add(walk);
            [1.45, 1.95].forEach(y => rails.push([V(-21.5, y, Z0), V(-21.5, y, Z1), 0.07]));
            const np = Math.round(LEN / 2.25);
            for (let i = 0; i <= np; i++) rails.push([V(-21.5, 0.9, Z0 + LEN * i / np), V(-21.5, 1.95, Z0 + LEN * i / np), 0.07]);
            HIL_TERRACE.rail(targetGroup, rails, railMat);
            HIL_TERRACE.bench(targetGroup, rows.map(rw => ({ at: rw.x + 0.1, y: rw.y, top: 0.45, v0: Z0 + 0.2, v1: Z1 - 0.2, depth: 0.42, mat: woodMat, legs: false })));
            HIL_TERRACE.steps(targetGroup, { front: -23.625, y: 1.25, d: 1.15, rise: 0.4, n: 3, v0: Z0, v1: Z1 });
            rows.forEach(rw => {
                const st = new THREE.Mesh(HIL_SURFACES.geo(1.15, rw.y, LEN, concrete), concrete);
                st.position.set(rw.x, rw.y / 2, ZC);
                st.receiveShadow = preset.shadows;
                targetGroup.add(st);
                const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, LEN - 0.4), woodMat);
                back.position.set(rw.x - 0.18, rw.y + 0.66, ZC);
                targetGroup.add(back);
                const fr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), frameMat, NF);
                for (let i = 0; i < NF; i++) { tmpM.makeTranslation(rw.x + 0.1, rw.y + 0.21, Z0 + 1 + i * 2.4); fr.setMatrixAt(i, tmpM); }
                fr.instanceMatrix.needsUpdate = true;
                targetGroup.add(fr);
            });
        });
        // spettatori (seduti sulle panche e in piedi lungo la ringhiera), rivolti verso la pista (+x)
        const outfits = [0x16244f, 0xf8fafc, 0x3d8bd1, 0x374151, 0x16244f, 0xb91c1c];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xe6b9a2, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.8 });
        const fan = (x, y, z, standing) => {
            const root = new THREE.Group();
            const mat = jm[Math.floor(Math.random() * jm.length)];
            if (standing) {
                [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.82, 7), pantsM); lg.position.set(0, 0.41, lz); root.add(lg); });
            } else {
                [-0.11, 0.11].forEach(lz => {
                    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 7), pantsM); th.rotation.z = Math.PI / 2; th.position.set(0.14, 0.36, lz);
                    const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.38, 7), pantsM); cf.position.set(0.3, 0.19, lz);
                    root.add(th, cf);
                });
            }
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(standing ? 0 : -0.04, standing ? 0.82 : 0.38, 0);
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
            const childLift = maybeMakeCrowdChild(root, headGroup, !standing);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        SECT.forEach(([Z0, Z1]) => {
            rows.forEach(rw => { for (let z = Z0 + 0.7; z <= Z1 - 0.7; z += 0.95) HIL_STANDS.offer(keep * 0.8, fan, rw.x - 0.02, rw.y, z + (Math.random() - 0.5) * 0.2, false); });
            for (let z = Z0 + 1; z <= Z1 - 1; z += 1.6) HIL_STANDS.offer(keep * 0.35, fan, -22.0, 0.9, z, true);
        });
        for (let z = -6; z <= 5.2; z += 1.1) HIL_STANDS.offer(keep * 0.45, fan, -22.3, 0, z, true);            // in piedi nel passaggio
        for (let z = BX - 2.5; z <= BX + 2.5; z += 1.0) HIL_STANDS.offer(keep * 0.5, fan, XW + 1.15, 4.15, z, true);      // e sul ballatoio

        // ---------- 9. pavimento di servizio attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(XE - XW, 2 * HL), HIL_WALLS.floor(0xa39e95, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CXH, -0.01, 0);
        targetGroup.add(apron);
    }

    registerArenaBuilder('forli', buildForliArchitecture);
})();
