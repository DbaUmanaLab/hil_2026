// Palazzetto "montague": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, makeStadiumSeatGeometry, ...).
(function () {
    // =====================================================================
    // CAVENDISH FARMS WELLNESS CENTRE — MONTAGUE (Isola del Principe Edoardo, Canada), casa della nazionale canadese.
    // Capannone in acciaio a due falde (colmo lungo la pista): portali rastremati grigio chiaro ogni 6 m, arcarecci scuri,
    // intradosso grigio-azzurro, file fitte di lampade lineari e il grappolo nero degli altoparlanti al centro.
    // Lato panchine (+x): parete bianca a blocchi con le lesene, piena di cartelloni degli sponsor locali e, sotto,
    // la fila di targhe ovali nere. Lato pubblico (-x): corridoio a raso, muro bianco con le porte e l'uscita, ringhiera
    // blu, poi la tribuna rialzata di seggiolini blu divisa dalle scalette, le scale laterali, gli stendardi dei titoli
    // e l'orologio sulla parete di fondo. Testata nord: tabellone (lo mette index.html), striscione di benvenuto, porta
    // della macchina pulisci-pista; testata sud: sala con le vetrate, lo striscione bordeaux dei Marauders e le bandiere.
    // Pista: stilmat azzurro come Cittadella con le linee della foto (linea rossa a scaletta, cerchio blu, scritta ad arco).
    // Pubblicità e striscioni generici. Texture in assets/textures/montague/ (tools/generate_montague_textures.py).
    // =====================================================================
    function buildMontagueArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/montague/';
        const XL = -33, XR = 22.5, ZE = 42;               // pareti: dietro la tribuna (-x), lato panchine (+x), testate
        const Y_E = 11.4, Y_R = 15.0;                     // gronda e colmo (intradosso)
        const CX = (XL + XR) / 2, HS = (XR - XL) / 2, LX = XR - XL;
        const roofY = x => Y_R - (Y_R - Y_E) * Math.abs(x - CX) / HS;
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        // copertura: si nasconde solo con la camera sopra le lampade più basse (verso le pareti lunghe)
        arenaCeilingHide = { group: ceilGroup, y: 11.0 };

        // ---------- 1. pareti a blocchi bianchi, timpani in lamiera
        const blockMat = new THREE.MeshStandardMaterial({ map: tex('block_wall.jpg'), normalMap: lowQ ? null : tex('block_wall_n.jpg'), roughness: 0.85, side: THREE.DoubleSide });
        const plane = (mat, w, h, x, y, z, ry, uvW, uvH, grp) => {
            const g = new THREE.PlaneGeometry(w, h);
            if (uvW) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / uvW, uv.getY(i) * h / (uvH || uvW)); }
            const m = new THREE.Mesh(g, mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (grp || targetGroup).add(m);
            return m;
        };
        plane(blockMat, 2 * ZE, Y_E, XR, Y_E / 2, 0, -Math.PI / 2, 4);
        plane(blockMat, 2 * ZE, Y_E, XL, Y_E / 2, 0, Math.PI / 2, 4);
        [-ZE, ZE].forEach(z => plane(blockMat, LX, Y_E, CX, Y_E / 2, z, z < 0 ? 0 : Math.PI, 4));
        const metalMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'metal_wall.jpg', { wrap: true, repeat: [0.25, 0.25] }), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
        const gable = new THREE.Shape();
        gable.moveTo(XL, Y_E); gable.lineTo(XR, Y_E); gable.lineTo(CX, Y_R + 0.4); gable.closePath();
        [-ZE, ZE].forEach(z => { const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), metalMat); g.position.z = z; targetGroup.add(g); });
        // fascia grigia di lamiera sopra i blocchi delle pareti lunghe (sotto la gronda)
        const metalLong = new THREE.MeshStandardMaterial({ map: tex('metal_wall.jpg', 2 * ZE / 4, 0.4), roughness: 0.55, metalness: 0.3, side: THREE.DoubleSide });
        plane(metalLong, 2 * ZE, 1.6, XR - 0.02, Y_E - 0.8, 0, -Math.PI / 2);
        plane(metalLong, 2 * ZE, 1.6, XL + 0.02, Y_E - 0.8, 0, Math.PI / 2);

        // ---------- 2. copertura a due falde: intradosso, portali rastremati, arcarecci
        const roofMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'roof_under.jpg', { wrap: true }), roughness: 0.8, side: THREE.DoubleSide });
        const quad = (a, b, c, d, mat, uS, vS) => {              // a-b lungo la falda, a-d lungo z
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, uS, 0, uS, vS, 0, vS], 2));
            g.setIndex([0, 1, 2, 0, 2, 3]);
            g.computeVertexNormals();
            return new THREE.Mesh(g, mat);
        };
        const slope = Math.hypot(HS, Y_R - Y_E);
        ceilGroup.add(quad(V(XL, Y_E, -ZE), V(CX, Y_R, -ZE), V(CX, Y_R, ZE), V(XL, Y_E, ZE), roofMat, slope / 4, 2 * ZE / 4));
        ceilGroup.add(quad(V(XR, Y_E, -ZE), V(CX, Y_R, -ZE), V(CX, Y_R, ZE), V(XR, Y_E, ZE), roofMat, slope / 4, 2 * ZE / 4));
        const frameMat = std(0xc9ccd0, 0.45, 0.5), dark = std(0x30343a, 0.5, 0.5), black = std(0x141518, 0.5, 0.3);
        const FZ = [];
        for (let z = -ZE + 3; z <= ZE - 3 + 0.01; z += 6) FZ.push(z);
        const rafters = [], cols = [];
        FZ.forEach(z => {
            [[XL + 0.35, 1], [XR - 0.35, -1]].forEach(([xw, dir]) => {
                cols.push([V(xw, 0, z), V(xw, Y_E - 0.2, z), 0.5]);
                rafters.push([V(xw, Y_E - 0.35, z), V(CX, Y_R - 0.45, z), 0.42]);
                // rastremazione: la seconda ala, più bassa, si stacca dal pilastro e raggiunge la falda a 7 m
                const xk = xw + dir * 7;
                rafters.push([V(xw, Y_E - 1.5, z), V(xk, roofY(xk) - 0.4, z), 0.3]);
                for (let u = 1.5; u < 7; u += 1.8) { const x = xw + dir * u; rafters.push([V(x, roofY(x) - 0.3, z), V(x, Y_E - 1.5 + (roofY(xk) - 0.4 - Y_E + 1.5) * u / 7, z), 0.06]); }
            });
        });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(rafters), frameMat));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(cols), frameMat));
        const purlins = [];
        for (let x = XL + 2; x <= XR - 1.5; x += lowQ ? 5 : 2.5) purlins.push([V(x, roofY(x) - 0.12, -ZE), V(x, roofY(x) - 0.12, ZE), 0.1]);
        purlins.push([V(CX, Y_R - 0.2, -ZE), V(CX, Y_R - 0.2, ZE), 0.25]);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(purlins), dark));

        // ---------- 3. lampade lineari fitte e altoparlanti al centro
        const lamps = [];
        for (let x = XL + 3; x <= XR - 2; x += lowQ ? 5 : 3.4) for (let k = 0; k < FZ.length - 1; k++) [1.5, 4.5].forEach(dz => lamps.push(V(x, roofY(x) - 0.75, FZ[k] + dz)));
        const lampBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.08, 1.25), std(0xd8dadc, 0.4, 0.5), lamps.length);
        const lampLens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 1.15).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfbfdff, side: THREE.DoubleSide }), lamps.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lamps.forEach((p, k) => {
            tmpM.makeTranslation(p.x, p.y, p.z); lampBody.setMatrixAt(k, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.045, p.z); lampLens.setMatrixAt(k, tmpM);
            if (!lowQ && k % 3 === 0 && Math.abs(p.x) < 20) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf4f9ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(1.8, 1.8, 1);
                spr.position.set(p.x, p.y - 0.3, p.z);
                ceilGroup.add(spr);
            }
        });
        lampBody.instanceMatrix.needsUpdate = true; lampLens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(lampBody, lampLens);
        const hangers = lamps.filter((p, k) => k % 2 === 0).map(p => [V(p.x, p.y, p.z), V(p.x, roofY(p.x) - 0.12, p.z), 0.012]);
        if (!lowQ) ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(hangers), dark));
        // grappolo di altoparlanti neri appeso sopra il centro pista
        const spk = new THREE.Group();
        [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + Math.PI / 4; const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.6), black); b.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55); b.rotation.y = -a; b.rotation.z = 0.2; spk.add(b); });
        const spkTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), black); spkTop.position.y = 0.62; spk.add(spkTop);
        spk.position.set(0, roofY(0) - 2.6, 0);
        ceilGroup.add(spk);
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry([[V(-0.8, roofY(0) - 1.9, -0.8), V(-0.8, roofY(0) - 0.1, -0.8), 0.02], [V(0.8, roofY(0) - 1.9, 0.8), V(0.8, roofY(0) - 0.1, 0.8), 0.02]]), dark));

        // ---------- 4. lato panchine (+x): lesene bianche, cartelloni degli sponsor fitti, targhe ovali nere sotto
        const pil = [];
        FZ.forEach(z => pil.push([V(XR - 0.25, 0, z), V(XR - 0.25, Y_E - 1.6, z), 0.55]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(pil), std(0xf2f2ef, 0.8)));
        const fMats = {};
        const fMat = f => fMats[f] || (fMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, roughness: 0.8, side: THREE.DoubleSide }); })());
        const panel = (f, w, h, x, y, z, ry, u0, u1, grp) => {
            const g = new THREE.PlaneGeometry(w, h);
            if (u0 != null) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0)); }
            const m = new THREE.Mesh(g, fMat(f)); m.position.set(x, y, z); m.rotation.y = ry || 0; (grp || targetGroup).add(m); return m;
        };
        // ogni campata (fra due lesene) mostra metà di un pannello di cartelloni
        for (let k = 0; k < FZ.length - 1; k++) {
            const zc = (FZ[k] + FZ[k + 1]) / 2;
            if (Math.abs(zc) > ZE - 5) continue;
            panel(`ads_wall_${k % 3}.jpg`, 5.2, 5.2, XR - 0.06, 6.4, zc, -Math.PI / 2, (k % 2) * 0.5, (k % 2) * 0.5 + 0.5);
            [-1.35, 1.35].forEach((dz, j) => panel(`plaque_${(2 * k + j) % 4}.jpg`, 1.6, 0.8, XR - 0.06, 2.9, zc + dz, -Math.PI / 2));
        }

        // ---------- 5. lato pubblico (-x): corridoio, muro bianco con le porte, ringhiera blu, tribuna di seggiolini blu
        const SZ0 = -27, SZ1 = 27, SL = SZ1 - SZ0;
        const XW = -20.9, WALL_H = 2.6, STEP_D = 0.85, STEP_H = 0.42, ROWS = lowQ ? 7 : 10, WALK = 1.4;
        const concrete = std(0xbfc1c2, 0.9);
        const bulk = new THREE.Mesh(new THREE.BoxGeometry(0.3, WALL_H, SL), new THREE.MeshStandardMaterial({ map: tex('block_wall.jpg', 0.1, SL / 4), color: 0xffffff, roughness: 0.85 }));
        bulk.position.set(XW - 0.15, WALL_H / 2, 0);
        targetGroup.add(bulk);
        // passerella in cima al muro, poi le file
        const walk = new THREE.Mesh(new THREE.BoxGeometry(WALK, WALL_H, SL), concrete);
        walk.position.set(XW - 0.3 - WALK / 2, WALL_H / 2, 0);
        targetGroup.add(walk);
        const X0 = XW - 0.3 - WALK;
        const AISLES = [-9, 9];
        const seatSpots = [];
        for (let k = 1; k <= ROWS; k++) {
            const h = WALL_H + k * STEP_H, xa = X0 - (k - 1) * STEP_D;
            const step = new THREE.Mesh(new THREE.BoxGeometry(STEP_D, h, SL), concrete);
            step.position.set(xa - STEP_D / 2, h / 2, 0);
            targetGroup.add(step);
            for (let z = SZ0 + 0.45; z < SZ1 - 0.3; z += 0.5) if (!AISLES.some(a => Math.abs(z - a) < 0.75)) seatSpots.push(V(xa - 0.42, h, z));
        }
        const XB = X0 - ROWS * STEP_D, Y_TOP = WALL_H + ROWS * STEP_H;
        const top = new THREE.Mesh(new THREE.BoxGeometry(XB - XL, Y_TOP, 2 * ZE), concrete);
        top.position.set((XL + XB) / 2, Y_TOP / 2, 0);
        targetGroup.add(top);
        const seats = new THREE.InstancedMesh(makeStadiumSeatGeometry({ seatH: 0.42, width: 0.44, facing: '+x' }), std(0x1f3fb4, 0.45), seatSpots.length);
        seatSpots.forEach((p, i) => { tmpM.makeTranslation(p.x, p.y, p.z); seats.setMatrixAt(i, tmpM); });
        seats.instanceMatrix.needsUpdate = true;
        targetGroup.add(seats);
        // scalette nelle corsie: gradini intermedi grigio chiaro
        const midSteps = new THREE.InstancedMesh(new THREE.BoxGeometry(STEP_D / 2, STEP_H / 2, 1.2), std(0xd2d4d5, 0.9), ROWS * AISLES.length);
        let ms = 0;
        AISLES.forEach(a => { for (let k = 1; k <= ROWS; k++) { const xa = X0 - (k - 1) * STEP_D; tmpM.makeTranslation(xa + STEP_D * 0.25, WALL_H + (k - 1) * STEP_H + STEP_H / 4, a); midSteps.setMatrixAt(ms++, tmpM); } });
        midSteps.instanceMatrix.needsUpdate = true;
        targetGroup.add(midSteps);
        // ringhiere blu: sul muro, lungo le scalette, in cima alla tribuna, sulle scale laterali
        const blue = std(0x1d3fa8, 0.45, 0.4);
        const rail = [[V(XW - 0.15, WALL_H + 1.0, SZ0), V(XW - 0.15, WALL_H + 1.0, SZ1), 0.05], [V(XW - 0.15, WALL_H + 0.5, SZ0), V(XW - 0.15, WALL_H + 0.5, SZ1), 0.03]];
        for (let z = SZ0; z <= SZ1 + 0.01; z += 1.5) rail.push([V(XW - 0.15, WALL_H, z), V(XW - 0.15, WALL_H + 1.0, z), 0.035]);
        AISLES.forEach(a => {
            rail.push([V(X0, WALL_H + 1.0, a), V(XB + 0.3, Y_TOP + 1.0, a), 0.04]);
            for (let k = 1; k <= ROWS; k += 3) { const x = X0 - (k - 1) * STEP_D; rail.push([V(x, WALL_H + k * STEP_H, a), V(x, WALL_H + k * STEP_H + 1.0 - STEP_H, a), 0.03]); }
        });
        rail.push([V(XB - 0.2, Y_TOP + 1.0, -ZE + 1), V(XB - 0.2, Y_TOP + 1.0, ZE - 1), 0.04]);
        for (let z = -ZE + 1; z <= ZE - 1; z += 2) rail.push([V(XB - 0.2, Y_TOP, z), V(XB - 0.2, Y_TOP + 1.0, z), 0.03]);
        // scale laterali: salgono lungo z dal corridoio alla passerella, alle due estremità della tribuna
        const stair = [];
        const SX0 = XW - 1.9, SX1 = XW - 0.3, NST = 13, RISE = WALL_H / NST, RUN = 0.45;
        [-1, 1].forEach(s => {
            for (let i = 0; i < NST; i++) stair.push({ x: (SX0 + SX1) / 2, y: (i + 1) * RISE / 2, z: s * (SZ1 + (NST - i) * RUN - RUN / 2), h: (i + 1) * RISE });
            const zLow = s * (SZ1 + NST * RUN), zHigh = s * SZ1;
            rail.push([V(SX1, 1.0, zLow), V(SX1, WALL_H + 1.0, zHigh), 0.05], [V(SX0, 1.0, zLow), V(SX0, WALL_H + 1.0, zHigh), 0.05]);
            for (let u = 0; u <= 1.001; u += 0.25) { const z = zLow + (zHigh - zLow) * u, y = WALL_H * u; rail.push([V(SX1, y, z), V(SX1, y + 1.0, z), 0.03]); }
        });
        const stepMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(SX1 - SX0, 1, RUN), concrete, stair.length);
        stair.forEach((p, i) => { tmpM.makeScale(1, p.h, 1).setPosition(p.x, p.y, p.z); stepMesh.setMatrixAt(i, tmpM); });
        stepMesh.instanceMatrix.needsUpdate = true;
        targetGroup.add(stepMesh);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(rail), blue));
        // muri bianchi alle estremità del corridoio, sotto la passerella in cima (spazi di servizio)
        [-1, 1].forEach(s => {
            const zA = s * (SZ1 + NST * RUN + 0.2), zB = s * ZE;
            const m = new THREE.Mesh(new THREE.BoxGeometry(XW - 2.0 - XB, Y_TOP, Math.abs(zB - zA)), new THREE.MeshStandardMaterial({ map: tex('block_wall.jpg', 0.8, Y_TOP / 4), roughness: 0.85 }));
            m.position.set((XW - 2.0 + XB) / 2, Y_TOP / 2, (zA + zB) / 2);
            targetGroup.add(m);
        });
        // porte nel muro del corridoio e insegna di uscita
        const doorMat = std(0x8b9097, 0.45, 0.6);
        const exitMat = new THREE.MeshBasicMaterial({ color: 0x18c04a });
        [-17, 0, 17].forEach(z => {
            plane(doorMat, 1.8, 2.15, XW + 0.01, 1.075, z, Math.PI / 2);
            const ex = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.55), exitMat);
            ex.position.set(XW + 0.05, 2.35, z);
            targetGroup.add(ex);
        });
        // stendardi dei titoli e orologio sulla parete di fondo, sopra la tribuna
        [-21, -14, -7, 7, 14, 21].forEach((z, i) => panel(`pennant_${i % 4}.jpg`, 1.6, 3.2, XL + 0.08, Y_TOP + 2.6, z, Math.PI / 2));
        const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 28), std(0xf6f6f4, 0.5));
        clock.rotation.z = Math.PI / 2; clock.position.set(XL + 0.1, Y_TOP + 2.4, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 28), black);
        rim.rotation.y = Math.PI / 2; rim.position.set(XL + 0.15, Y_TOP + 2.4, 0);
        const hands = new THREE.Mesh(mergeBeamGeometry([[V(XL + 0.17, Y_TOP + 2.4, 0), V(XL + 0.17, Y_TOP + 2.78, 0), 0.04], [V(XL + 0.17, Y_TOP + 2.4, 0), V(XL + 0.17, Y_TOP + 2.25, 0.22), 0.04]]), black);
        targetGroup.add(clock, rim, hands);

        // ---------- 6. testate
        // nord (-z): striscione di benvenuto sotto il tabellone, porta della macchina pulisci-pista, cartelloni ai lati
        panel('banner_welcome.jpg', 11, 1.375, 0, 4.4, -ZE + 0.08, 0);
        const zam = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.4), std(0xf4f4f2, 0.5, 0.2));
        zam.position.set(12, 1.7, -ZE + 0.06);
        targetGroup.add(zam);
        const zamF = [];
        for (let y = 0.4; y < 3.4; y += 0.6) zamF.push([V(9.8, y, -ZE + 0.1), V(14.2, y, -ZE + 0.1), 0.03]);
        zamF.push([V(9.8, 0, -ZE + 0.1), V(9.8, 3.4, -ZE + 0.1), 0.1], [V(14.2, 0, -ZE + 0.1), V(14.2, 3.4, -ZE + 0.1), 0.1], [V(9.8, 3.4, -ZE + 0.1), V(14.2, 3.4, -ZE + 0.1), 0.12]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(zamF), std(0xa9aeb4, 0.4, 0.6)));
        panel('ads_wall_1.jpg', 6.2, 3.1, -12, 6.4, -ZE + 0.08, 0, 0, 0.5);
        panel('ads_wall_2.jpg', 6.2, 3.1, 12, 6.4, -ZE + 0.08, 0, 0.5, 1);
        // sud (+z): sala con le vetrate in alto, lo striscione bordeaux dei Marauders e le bandiere
        const LW0 = -15, LW1 = 9, LY0 = 3.4, LY1 = 6.0;
        const lounge = new THREE.Mesh(new THREE.PlaneGeometry(LW1 - LW0, LY1 - LY0), new THREE.MeshBasicMaterial({ color: 0xcfcbc0 }));
        lounge.position.set((LW0 + LW1) / 2, (LY0 + LY1) / 2, ZE - 0.05); lounge.rotation.y = Math.PI;
        targetGroup.add(lounge);
        const lmull = [[V(LW0, LY0, ZE - 0.1), V(LW1, LY0, ZE - 0.1), 0.12], [V(LW0, LY1, ZE - 0.1), V(LW1, LY1, ZE - 0.1), 0.12]];
        for (let x = LW0; x <= LW1 + 0.01; x += 2) lmull.push([V(x, LY0, ZE - 0.1), V(x, LY1, ZE - 0.1), 0.07]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(lmull), std(0x6b7178, 0.4, 0.6)));
        panel('banner_home.jpg', 12, 1.5, (LW0 + LW1) / 2, 7.1, ZE - 0.08, Math.PI);
        ['flag_canada', 'flag_usa', 'flag_pei', 'flag_ns'].forEach((f, i) => panel(f + '.jpg', 2.4, 1.2, (LW0 + LW1) / 2 + 4.5 - i * 3, 9.0, ZE - 0.1, Math.PI));
        const fpoles = [];
        [0, 1, 2, 3].forEach(i => { const x = (LW0 + LW1) / 2 + 4.5 - i * 3; fpoles.push([V(x - 1.3, 9.62, ZE - 0.15), V(x + 1.3, 9.62, ZE - 0.15), 0.035]); });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(fpoles), dark));
        plane(doorMat, 1.8, 2.15, 15, 1.075, ZE - 0.02, Math.PI);
        panel('ads_wall_0.jpg', 6.2, 3.1, 15, 5.0, ZE - 0.08, Math.PI, 0.5, 1);

        // ---------- 7. pavimento in cemento attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, 2 * ZE), std(0xa9aaa7, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 8. pubblico in tribuna (in piedi davanti ai seggiolini) e lungo la ringhiera, rivolto alla pista (+x)
        const outfits = [0xd52b1e, 0xf8fafc, 0x141416, 0xd52b1e, 0x1f3fb4, 0x6b2030, 0x4b5563, 0xf8fafc, 0x16a34a];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xd6a38a, 0.6), hairM = std(0x3a2a1c, 0.8);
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
        seatSpots.forEach(p => { if (Math.random() < keep * 0.33) fan(p.x + 0.3, p.y, p.z); });
        for (let z = SZ0 + 1; z <= SZ1 - 1; z += 0.9) if (Math.random() < keep * 0.12) fan(XW - 0.7, WALL_H, z);
        for (let z = -30; z <= 30; z += 1.2) if (Math.abs(z) > 6 && Math.random() < keep * 0.05) fan(-19.4, 0, z);
    }

    registerArenaBuilder('montague', buildMontagueArchitecture);
})();
