// Palazzetto "prague_rats": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, crowdMembers, mergeBeamGeometry, crowdAttendanceScale, cornerRadius, ...).
(function () {
    // =====================================================================
    // NIKOLAJKA STADION — PRAGA 5 (Smíchov), casa dell'IHC Prague Rats. Vecchio stadio del ghiaccio:
    //  - soffitto in lastre di cemento grigio a due falde, col lucernario vetrato lungo il colmo; travi trasversali
    //    bianche "a ventre": corrente superiore sotto il soffitto, corrente inferiore curvo che scende molto al centro,
    //    montanti a V fra i due; i fari appesi al corrente inferiore;
    //  - una sola tribuna in tubolare rosso, che corre lungo il lato del tavolo cronometristi e continua uguale come
    //    curva dietro la porta nord; dietro, le finestre: i grandi riquadri di vetrocemento sul lato e la fila di
    //    finestroni (in parte coperti dalla pellicola arancione) sulla testata; di giorno il sole entra da lì e dal
    //    lucernario (ARENA_SUN_OVERRIDES in index.html); due grossi puntoni inclinati scendono dal tetto dietro la curva;
    //  - sull'altro lato lungo, dietro le panchine, la facciata a due piani degli spogliatoi (porte verdi, croce rossa,
    //    insegna della club house, finestrelle al primo piano); davanti, fra le due panchine, la cabina vetrata e sopra
    //    la galleria coi cartelloni ("Pojď hrát hokej"...) e le finestre scure, con in cima il tabellone.
    // Pavimento liscio grigio chiaro con le righe rosse; balaustre bianche col piede giallo e i vetri (di serie).
    // Altezze: pareti 19 m, colmo 23 m, lucernario 25 m (più alto del vero, per avere il ventre delle travi senza
    // entrare nelle inquadrature): il corrente inferiore scende da 18,6 m agli appoggi a 16,4 m al centro, sopra le
    // telecamere (broadcast 11,6 m, dall'alto fino a 15 m).
    // Texture in assets/textures/prague_rats/ (tools/generate_prague_rats_textures.py).
    // =====================================================================
    function buildPragueRatsArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/prague_rats/';
        const XW = -28.5, XE = 27, ZN = -46, ZS = 42;
        const LEN = ZS - ZN, ZM = (ZN + ZS) / 2;
        const EAVE = 19, RIDGE = 23, LANT = 25, RX = 6, LX2 = 3;          // falde, colmo, lucernario
        const ceilY = x => (x < -RX ? EAVE + (x - XW) / (-RX - XW) * (RIDGE - EAVE) : x > RX ? EAVE + (XE - x) / (XE - RX) * (RIDGE - EAVE) : RIDGE);
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4(), dummy = new THREE.Object3D();
        const std = (c, r, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o || {}));
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : {});
        const flat = (w, h, mat, x, y, z, ry, parent) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (parent || targetGroup).add(m); return m;
        };
        const lit = (t, k) => new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k || 0.12, roughness: 0.8, side: THREE.DoubleSide });
        const winLit = (t, k) => { const m = lit(t, k); m.userData.sunWindow = true; return m; };
        const white = std(0xe8eaec, 0.45, { metalness: 0.3 });
        const steel = std(0xb4b8bc, 0.5, { metalness: 0.45 });
        const wallMat = (w, h) => new THREE.MeshStandardMaterial({ map: tex('wall_white.jpg', [w / 4, h / 4]), roughness: 0.9, side: THREE.DoubleSide });
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: EAVE - 0.5 };
        // falda lunga tutta la sala fra (x0, y0) e (x1, y1), con le UV in metri / scala
        const slab = (x0, y0, x1, y1, mat, scale, parent) => {
            const w = Math.hypot(x1 - x0, y1 - y0);
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, ZN, x1, y1, ZN, x1, y1, ZS, x0, y0, ZS], 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / scale, 0, w / scale, LEN / scale, 0, LEN / scale], 2));
            g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
            const m = new THREE.Mesh(g, mat); (parent || targetGroup).add(m); return m;
        };

        // ---------- 1. pavimento attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(XE - XW, LEN), std(0x8c8f92, 0.75));
        apron.rotation.x = -Math.PI / 2; apron.position.set((XW + XE) / 2, -0.01, ZM);
        targetGroup.add(apron);

        // ---------- 2. soffitto: due falde di lastre di cemento e il lucernario vetrato lungo il colmo
        const ceilMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'ceiling.jpg', { wrap: true }), roughness: 0.9, side: THREE.DoubleSide });
        slab(XW, EAVE, -RX, RIDGE, ceilMat, 6, ceilGroup);
        slab(RX, RIDGE, XE, EAVE, ceilMat, 6, ceilGroup);
        const skyMat = winLit(loadFileTexture(T + 'skylight.jpg', { wrap: true }), 0.6);
        slab(-RX, RIDGE, -LX2, LANT, skyMat, 6, ceilGroup);
        slab(LX2, LANT, RX, RIDGE, skyMat, 6, ceilGroup);
        slab(-LX2, LANT, LX2, LANT, skyMat, 6, ceilGroup);
        // telai bianchi del lucernario
        const lant = [];
        for (let z = ZN; z <= ZS + 0.01; z += 3) [-1, 1].forEach(s => lant.push([V(s * RX, RIDGE, z), V(s * LX2, LANT, z), 0.08], [V(s * LX2, LANT, z), V(0, LANT, z), 0.08]));
        [-RX, -LX2, LX2, RX].forEach(x => lant.push([V(x, Math.abs(x) === RX ? RIDGE : LANT, ZN), V(x, Math.abs(x) === RX ? RIDGE : LANT, ZS), 0.12]));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(lant), white));

        // ---------- 3. travi trasversali "a ventre": corrente inferiore curvo, montanti a V, fari appesi
        const XM = (XW + XE) / 2, HALF = (XE - XW) / 2;
        const topY = x => Math.min(ceilY(x), RIDGE) - 0.12;
        // corrente inferiore curvo: alto agli appoggi, scende di 2,2 m al centro (a 16,4 m, sopra le telecamere);
        // con le falde che salgono verso il colmo la trave è profonda ~6,5 m al centro: il "ventre" delle foto
        const botY = x => 16.4 + 2.2 * Math.pow((x - XM) / HALF, 2);
        const trussZ = [];
        for (let z = ZN + 4; z <= ZS - 3; z += 7) trussZ.push(z);
        const beams = [], SEG = lowQ ? 12 : 24;
        trussZ.forEach(z => {
            let pt = null, pb = null;
            for (let i = 0; i <= SEG; i++) {
                const x = XW + 0.3 + (i / SEG) * (XE - XW - 0.6);
                const t = V(x, topY(x), z), b = V(x, botY(x), z);
                if (pt) {
                    beams.push([pt, t, 0.14], [pb, b, 0.16]);
                    // montanti a V: dal corrente inferiore ai due punti vicini di quello superiore
                    if (i % 2 === 0 && !lowQ) beams.push([b, pt, 0.07]);
                    if (i % 2 === 1) beams.push([pb, t, 0.07]);
                }
                pt = t; pb = b;
            }
        });
        [-21, -13, 13, 20].forEach(x => beams.push([V(x, topY(x) - 0.05, ZN), V(x, topY(x) - 0.05, ZS), 0.1]));   // arcarecci
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(beams), white));
        const spots = [];
        trussZ.forEach(z => [-20, -13, -6.5, 6.5, 13, 20].forEach(x => spots.push([x, z])));
        const sBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.32, 0.45), std(0x18181b, 0.5, { metalness: 0.4 }), spots.length);
        const sFace = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.06, 0.42), new THREE.MeshBasicMaterial({ color: 0xfff6e2 }), spots.length);   // vetro acceso, visibile anche di sbieco
        spots.forEach(([x, z], i) => {
            const y = botY(x) - 0.3;
            tmpM.makeTranslation(x, y, z); sBody.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(x, y - 0.17, z); sFace.setMatrixAt(i, tmpM);
        });
        sBody.instanceMatrix.needsUpdate = true; sFace.instanceMatrix.needsUpdate = true;
        ceilGroup.add(sBody, sFace);
        if (!lowQ) {
            // alone di ogni faro: si vede acceso (di giorno lo spegne setupGenericDaylight)
            const glowM = new THREE.SpriteMaterial({ map: loadFileTexture(CIT_TEX + 'glow.png'), color: 0xfff4dc, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
            spots.forEach(([x, z]) => { const g = new THREE.Sprite(glowM); g.scale.set(3.6, 3.6, 1); g.position.set(x, botY(x) - 0.55, z); ceilGroup.add(g); });
        }

        // ---------- 4. pareti
        // testate col profilo del soffitto (falde e lucernario)
        const gable = new THREE.Shape();
        gable.moveTo(XW, 0); gable.lineTo(XE, 0); gable.lineTo(XE, EAVE); gable.lineTo(RX, RIDGE); gable.lineTo(LX2, LANT);
        gable.lineTo(-LX2, LANT); gable.lineTo(-RX, RIDGE); gable.lineTo(XW, EAVE); gable.lineTo(XW, 0);
        const gableGeo = new THREE.ShapeGeometry(gable);
        const gp = gableGeo.attributes.position, gu = gableGeo.attributes.uv;
        for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / 4, gp.getY(i) / 4);
        // sopra gli 11 m le pareti sono rivestite con le stesse lastre di cemento del soffitto: la sala si legge bassa
        // come quella vera (bianca fino a 11 m), anche se il tetto è più alto per lasciare libere le telecamere
        const WH = 11;
        const upperMat = w => new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'ceiling.jpg', { repeat: [w / 6, (EAVE - WH) / 6] }), roughness: 0.9, side: THREE.DoubleSide });
        const gableMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'ceiling.jpg', { wrap: true }), roughness: 0.9, side: THREE.DoubleSide });
        for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / 6, gp.getY(i) / 6);
        [ZN, ZS].forEach(z => {
            const g = new THREE.Mesh(gableGeo, gableMat); g.position.z = z; targetGroup.add(g);
            flat(XE - XW, WH, wallMat(XE - XW, WH), (XW + XE) / 2, WH / 2, z + (z < 0 ? 0.02 : -0.02), z < 0 ? 0 : Math.PI);
        });
        [[XW, Math.PI / 2], [XE, -Math.PI / 2]].forEach(([x, ry]) => flat(LEN, EAVE - WH, upperMat(LEN), x, (EAVE + WH) / 2, ZM, ry));
        // ovest (dietro la tribuna laterale): parete bianca con la fascia di vetrocemento
        flat(LEN, WH, wallMat(LEN, WH), XW, WH / 2, ZM, Math.PI / 2);
        // grandi riquadri di vetrocemento sopra la tribuna, separati da tratti di muro (finestre: ci entra il sole)
        const gbMat = winLit(tex('glassblock.jpg'), 0.2);                  // un riquadro intero per pannello
        for (let z = -36; z <= 26; z += 7.2) flat(6, 4.6, gbMat, XW + 0.03, 6.5, z + 3, Math.PI / 2);
        // nord (dietro la curva): fila di finestroni sopra la tribuna
        const nwMat = winLit(loadFileTexture(T + 'windows.jpg', { repeat: [(XE - XW - 4) / 12, 1] }), 0.5);
        flat(XE - XW - 4, 4.2, nwMat, (XW + XE) / 2, 7.4, ZN + 0.04, 0);
        // di sera fuori è buio: vetrocemento e finestroni non brillano più
        registerArenaNightHook(isNight => {
            [[gbMat, 0.2], [nwMat, 0.5]].forEach(([m, k]) => { m.emissiveIntensity = isNight ? 0.015 : k; m.color.setHex(isNight ? 0x46505e : 0xffffff); });
        });
        // sud: portone dei mezzi e striscione del club
        flat(6, 4.5, std(0x5a5e64, 0.7, { side: THREE.DoubleSide }), 12, 2.25, ZS - 0.04, Math.PI);
        flat(7.0, 4.0, lit(tex('banner_club.jpg'), 0.12), -4, 9.5, ZS - 0.06, Math.PI);
        // est (dietro le panchine): facciata a due piani degli spogliatoi, sopra parete bianca fino al soffitto
        flat(LEN, 8, new THREE.MeshStandardMaterial({ map: tex('facade.jpg', [LEN / 40, 1]), roughness: 0.85, side: THREE.DoubleSide }), XE, 4, ZM, -Math.PI / 2);
        flat(LEN, WH - 8, wallMat(LEN, WH - 8), XE, 8 + (WH - 8) / 2, ZM, -Math.PI / 2);
        // costruzione fra le due panchine (z -3,5..3,5): al piano terra la cabina vetrata a filo delle balaustre; sopra,
        // sporgente dalla facciata, la galleria con la fascia dei cartelloni e la fila di finestre scure; in cima il
        // tabellone (applyScoreboardLayout in index.html), le casse e il display rosso della temperatura
        const GX = 22.4, GY0 = 2.3, GY1 = 6.7, GZ = 14;
        const concreteG = std(0xb6b4ac, 0.85);
        const gal = new THREE.Mesh(new THREE.BoxGeometry(XE - GX, GY1 - GY0, 2 * GZ), concreteG);
        gal.position.set((GX + XE) / 2, (GY0 + GY1) / 2, 0);
        targetGroup.add(gal);
        flat(2 * GZ, GY1 - GY0, new THREE.MeshStandardMaterial({ map: tex('gallery_front.jpg'), roughness: 0.75 }), GX - 0.02, (GY0 + GY1) / 2, 0, -Math.PI / 2);
        const glassC = new THREE.MeshBasicMaterial({ color: 0xd8e4ec, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
        const darkC = std(0x2a2c30, 0.55, { metalness: 0.3 });
        const CX0 = 18.6, CX1 = 21.4, CZ0 = 3.2, CH = 2.4;
        flat(2 * CZ0, CH, glassC, CX0, CH / 2 + 0.05, 0, Math.PI / 2);                    // vetro verso la pista
        [-CZ0, CZ0].forEach(z => flat(CX1 - CX0, CH, glassC, (CX0 + CX1) / 2, CH / 2 + 0.05, z, 0));
        flat(2 * CZ0, CH, darkC, CX1, CH / 2 + 0.05, 0, -Math.PI / 2);                    // parete di fondo
        const cab = [[V(CX0, CH, -CZ0), V(CX0, CH, CZ0), 0.12], [V(CX0, 0, -CZ0), V(CX0, CH, -CZ0), 0.1], [V(CX0, 0, CZ0), V(CX0, CH, CZ0), 0.1]];
        for (let z = -CZ0 + 1.6; z < CZ0 - 0.5; z += 1.6) cab.push([V(CX0, 0.9, z), V(CX0, CH, z), 0.06]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(cab), darkC));
        const roofC = new THREE.Mesh(new THREE.BoxGeometry(CX1 - CX0 + 0.3, 0.14, 2 * CZ0 + 0.3), darkC);
        roofC.position.set((CX0 + CX1) / 2, CH + 0.12, 0); targetGroup.add(roofC);
        const desk = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 2 * CZ0 - 0.6), std(0x8a6a48, 0.6));
        desk.position.set(CX1 - 0.6, 0.45, 0); targetGroup.add(desk);
        [-5, 5].forEach(z => {                                                            // casse ai lati del tabellone
            const spk = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.6), std(0x141416, 0.5));
            spk.position.set(GX + 0.4, GY1 + 0.6, z); targetGroup.add(spk);
        });
        flat(1.7, 0.64, lit(tex('temp_led.jpg'), 0.9), GX - 0.03, GY1 + 0.55, -9.5, -Math.PI / 2);

        // ---------- 5. la tribuna: lato ovest e curva dietro la porta nord, lungo il bordo della pista
        const CR = typeof cornerRadius !== 'undefined' ? cornerRadius : 7.5;
        const HW = 18, HL = 36;                                              // metà pista
        const CX = -HW + CR, CZ = -HL + CR;                                  // centro dell'angolo nord-ovest
        const Z_A0 = 30, X_B1 = 19;                                          // dove finisce la tribuna sui due lati
        // punti lungo la fila a distanza o dal bordo: { x, z, th (direzione verso l'esterno), s (ascissa) , kind }
        function rowPath(o, step) {
            const out = [], r = CR + o;
            const lenA = Z_A0 - CZ, lenC = r * Math.PI / 2, lenB = X_B1 - CX, tot = lenA + lenC + lenB;
            const n = Math.max(2, Math.round(tot / step));
            for (let i = 0; i < n; i++) {
                const s = (i + 0.5) / n * tot;
                let x, z, th;
                if (s < lenA) { x = -HW - o; z = Z_A0 - s; th = Math.PI; }
                else if (s < lenA + lenC) { th = Math.PI + (s - lenA) / r; x = CX + r * Math.cos(th); z = CZ + r * Math.sin(th); }
                else { x = CX + (s - lenA - lenC); z = -HL - o; th = Math.PI * 1.5; }
                out.push({ x, z, th, s, kind: 'red', seg: tot / n });                 // curva identica al lato: è la stessa tribuna
            }
            return out;
        }
        const O0 = 4.3, D = 0.8, ROWS = lowQ ? 5 : 6, H0 = 0.9, RISE_ROW = 0.42;
        const treads = [];                                                    // [x, z, th, depth, h, len]
        const seats = [];                                                     // [x, y, z, th, kind]
        for (let k = 0; k < ROWS; k++) {
            const o = O0 + k * D, h = H0 + (k + 1) * RISE_ROW;
            rowPath(o + D / 2, 1.6).forEach(p => treads.push([p.x, p.z, p.th, D, h, p.seg + 0.06]));
            rowPath(o + D - 0.34, 0.55).forEach(p => { if (((p.s % 9) + 9) % 9 > 1.1) seats.push([p.x, h, p.z, p.th, p.kind]); });
        }
        // riempimento fra l'ultima fila e le pareti
        const oOut = O0 + ROWS * D, hTop = H0 + ROWS * RISE_ROW;
        rowPath(oOut, 1.2).forEach(p => {
            const c = Math.cos(p.th), sn = Math.sin(p.th);
            const t1 = c < -1e-3 ? (XW - p.x) / c : Infinity, t2 = sn < -1e-3 ? (ZN - p.z) / sn : Infinity;
            const dep = Math.min(t1, t2);
            if (dep > 0.05 && dep < 20) treads.push([p.x + c * dep / 2, p.z + sn * dep / 2, p.th, dep, hTop, p.seg + 0.06]);
        });
        const concrete = std(0x94969a, 0.9);
        const tIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), concrete, treads.length);
        treads.forEach(([x, z, th, dep, h, len], i) => {
            dummy.position.set(x, h / 2, z); dummy.rotation.set(0, -th, 0); dummy.scale.set(dep, h, len); dummy.updateMatrix();
            tIM.setMatrixAt(i, dummy.matrix);
        });
        tIM.instanceMatrix.needsUpdate = true;
        targetGroup.add(tIM);
        // ringhiera sul davanti: tubolare rosso sul lato, montanti scuri nella curva
        const redM = std(0xc0262c, 0.45, { metalness: 0.35 });
        const railsRed = [], railsDark = [];
        const front = rowPath(O0 - 0.05, 2.0);
        const hRail = H0 + RISE_ROW + 0.9;
        front.forEach((p, i) => {
            const list = p.kind === 'red' ? railsRed : railsDark;
            list.push([V(p.x, H0 + RISE_ROW, p.z), V(p.x, hRail, p.z), 0.035]);
            const q = front[i + 1];
            if (q) list.push([V(p.x, hRail, p.z), V(q.x, hRail, q.z), 0.045]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(railsRed), redM));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(railsDark), std(0x2a2c30, 0.5, { metalness: 0.4 })));
        // sedili in tubolare rosso, uguali sul lato e nella curva
        [['red', redM]].forEach(([kind, mat]) => {
            const list = seats.filter(s => s[4] === kind);
            const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.06, 0.42), mat, list.length);
            const bk = kind === 'dark' && !lowQ ? new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.38, 0.42), mat, list.length) : null;
            list.forEach(([x, y, z, th], i) => {
                dummy.position.set(x, y + 0.4, z); dummy.rotation.set(0, -th, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
                im.setMatrixAt(i, dummy.matrix);
                if (bk) {
                    dummy.position.set(x + Math.cos(th) * 0.2, y + 0.62, z + Math.sin(th) * 0.2); dummy.updateMatrix();
                    bk.setMatrixAt(i, dummy.matrix);
                }
            });
            im.instanceMatrix.needsUpdate = true; targetGroup.add(im);
            if (bk) { bk.instanceMatrix.needsUpdate = true; targetGroup.add(bk); }
        });

        // ---------- 6. puntoni inclinati in tubo d'acciaio dietro la curva, dal tetto alla tribuna
        const tz = trussZ[0];
        [[-22, -16], [16, 11]].forEach(([x0, x1]) => {
            const a = V(x0, hTop, ZN + 0.6), b = V(x1, botY(x1) + 0.4, tz);
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, a.distanceTo(b), lowQ ? 10 : 18), steel);
            tube.position.copy(a).lerp(b, 0.5);
            tube.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
            targetGroup.add(tube);
        });

        // ---------- 7. pubblico seduto
        const outfits = [0x1c1c20, 0xf2f2f2, 0x9ca3af, 0x1c1c20, 0x4b5563, 0xc0262c, 0x1e3a8a, 0xe5e7eb];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z, faceAngle) => {
            const root = new THREE.Group();
            const mt = jm[Math.floor(Math.random() * jm.length)];
            const legH = 0.42;
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, legH, 7), pantsM); lg.position.set(0.18, legH / 2, lz); root.add(lg); });
            const bodyPivot = new THREE.Group();
            bodyPivot.position.set(0, legH, 0);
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
            const childLift = maybeMakeCrowdChild(root, headGroup, true);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: false });
        };
        // affluenza della partita (index.html): a pari affluenza circa quanto Cittadella
        const keep = preset.crowdKeepRatio * crowdAttendanceScale() * 0.13;
        seats.forEach(([x, h, z, th]) => {
            const row = (h - H0) / RISE_ROW;
            if (Math.random() < keep * (1.15 - row * 0.1)) fan(x - Math.cos(th) * 0.04, h, z - Math.sin(th) * 0.04, Math.PI - th);
        });
    }

    registerArenaBuilder('prague_rats', buildPragueRatsArchitecture);
})();
