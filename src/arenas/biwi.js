// Palazzetto "biwi": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // FORUM BIWI (Rossemaison, Giura), casa della nazionale svizzera. Capannone tutto in legno: archi in legno lamellare
    // chiaro ogni 6 m coi travetti e il soffitto a doghe, pilastri e controventi in legno. Lato +x (panchine): finestre
    // basse sul prato, fascia di pannelli pubblicitari gialli, policarbonato bianco in alto, tabellone al centro (lo
    // mette index.html). Lato -x: parete a perline rossicce con le porte e il tavolo degli ufficiali; sopra, la galleria
    // coi gradoni in legno dietro il parapetto di vetro e, più su, le vetrate del ristorante. Testate: pilastri coi
    // controventi a Y, pannelli pubblicitari, pareti bianche; su +z il secondo tabellone. Dal soffitto pendono i cubi in
    // legno, le bandiere, i fari rettangolari a coppie e le casse. Pavimento: parquet col campo blu.
    // Pubblicità e scritte generiche. Texture in assets/textures/biwi/ (tools/generate_biwi_textures.py).
    // =====================================================================
    function buildBiwiArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/biwi/';
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });
        const texMat = (f, rx, ry, extra) => new THREE.MeshStandardMaterial(Object.assign({ map: tex(f, rx, ry), roughness: 0.75 }, extra || {}));

        // pianta e alzato
        const XR = 23.5;                                  // parete delle finestre (lato panchine)
        const XW = -20.5, G_Y = 3.0;                      // parete a perline sotto la galleria e quota della galleria
        const ROWS = 6, STEP_D = 0.75, STEP_H = 0.42, WALK = 1.2;
        const XT = XW - 0.3 - WALK - ROWS * STEP_D;       // fine dei gradoni
        const Y_T = G_Y + ROWS * STEP_H;                  // quota in cima ai gradoni
        const XL = XT - 1.4;                              // parete di fondo della galleria (vetrate del ristorante)
        const ZW = -41, ZS = 41;
        const CX = (XL + XR) / 2, HS = (XR - XL) / 2, LX = XR - XL, LZ = ZS - ZW;
        const Y_E = 10.4, Y_C = 14.4, BEAM_D = 0.9, JOIST = 0.35;
        const yb = x => Y_E + (Y_C - Y_E) * (1 - Math.pow((x - CX) / HS, 2));   // intradosso degli archi
        const yt = x => yb(x) + BEAM_D;                                          // estradosso
        const yd = x => yt(x) + JOIST;                                           // soffitto a doghe

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: 12.0 };      // la camera di gioco sta a 11,6 m: il soffitto resta visibile

        const plane = (mat, w, h, x, y, z, ry, grp) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (grp || targetGroup).add(m);
            return m;
        };
        const box = (sx, sy, sz, x, y, z, mat, grp) => { const m = new THREE.Mesh(HIL_SURFACES.geo(sx, sy, sz, mat), mat); m.position.set(x, y, z); (grp || targetGroup).add(m); return m; };
        const white = HIL_SURFACES.material('plaster', 0xeeeeea);
        const glulam = window.HIL_ARENA_MATS.wood(texMat('glulam.jpg', 1, 1, { roughness: 0.6 }));

        // ---------- 1. lato +x: zoccolo, finestre basse, pannelli pubblicitari, policarbonato
        const winLow = new THREE.MeshBasicMaterial({ map: tex('window_low.jpg', LZ / 6, 1), color: 0xffffff });
        winLow.userData.sunWindow = true;
        const poly = new THREE.MeshBasicMaterial({ map: tex('polycarb.jpg', LZ / 6, 1), color: 0xf4f4f2 });
        poly.userData.sunWindow = true;
        const W0 = 0.8, W1 = 2.5, A0 = 2.7, A1 = 5.9, P0 = 6.1, P1 = 9.4;
        box(0.3, W0, LZ, XR + 0.15, W0 / 2, 0, white);
        plane(winLow, LZ, W1 - W0, XR, (W0 + W1) / 2, 0, -Math.PI / 2);
        box(0.3, A0 - W1, LZ, XR + 0.15, (W1 + A0) / 2, 0, white);
        plane(texMat('ad_side.jpg', LZ / 12, 1, { roughness: 0.8 }), LZ, A1 - A0, XR - 0.02, (A0 + A1) / 2, 0, -Math.PI / 2);
        box(0.3, A1 - A0, LZ, XR + 0.15, (A0 + A1) / 2, 0, white);
        box(0.25, P0 - A1, LZ, XR - 0.05, (A1 + P0) / 2, 0, glulam);
        plane(poly, LZ, P1 - P0, XR, (P0 + P1) / 2, 0, -Math.PI / 2);
        box(0.3, Y_E + 0.6 - P1, LZ, XR + 0.15, (P1 + Y_E + 0.6) / 2, 0, white);
        // cornice gialla del tabellone (il tabellone lo mette index.html davanti)
        box(0.12, 2.9, 4.6, XR - 0.12, 7.0, 0, texMat('ad_end_a.jpg', 0.05, 0.05, { color: 0xe8c474 }));

        // ---------- 2. lato -x: parete a perline, galleria coi gradoni, vetrate del ristorante
        const slats = texMat('slats.jpg', LZ / 2, G_Y / 2, { roughness: 0.7 });
        box(0.3, G_Y - 0.25, LZ, XW - 0.15, (G_Y - 0.25) / 2, 0, slats);         // fin sotto il solaio della galleria
        box(XW - 0.3 - XL, G_Y - 0.02, LZ, (XW - 0.3 + XL) / 2, G_Y / 2 - 0.01, 0, HIL_SURFACES.material('concrete', 0x8a8680));       // pieno sotto la galleria
        // aperture nella parete: porte blu e grigie, finestre dei locali (tavolo ufficiali al centro lo fa index.html)
        [[-24, 0x2f5fb0], [-16.5, 0xd8d4cc], [16.5, 0xd8d4cc], [24, 0x2f5fb0]].forEach(([z, color]) => HIL_DOORS.add(targetGroup, { x: XW + 0.01, z, ry: Math.PI / 2, w: 1.1, color, inside: true, sign: false }));
        const roomMat = new THREE.MeshBasicMaterial({ color: 0x9a8a72 });
        [-30, -12, 12, 30].forEach(z => {
            plane(roomMat, 3.4, 1.4, XW + 0.01, 1.7, z, Math.PI / 2);
            box(0.1, 0.12, 3.6, XW + 0.05, 1.0, z, glulam); box(0.1, 0.12, 3.6, XW + 0.05, 2.45, z, glulam);
        });
        // galleria: passerella, gradoni in legno, parapetto di vetro col corrimano
        const deck = texMat('bench_wood.jpg', 4, 1, { roughness: 0.65 });
        box(0.3 + WALK, 0.25, LZ, XW - (0.3 + WALK) / 2, G_Y - 0.125, 0, deck);
        const stepMat = texMat('bench_wood.jpg', 6, 1, { roughness: 0.65 });
        const fanSpots = [];
        for (let k = 1; k <= ROWS; k++) {
            const x0 = XW - 0.3 - WALK - (k - 1) * STEP_D, h = G_Y + k * STEP_H;
            box(STEP_D, k * STEP_H, LZ, x0 - STEP_D / 2, G_Y + k * STEP_H / 2, 0, stepMat);
            for (let z = ZW + 1.5; z < ZS - 1.5; z += 0.55) if (Math.abs(z - (-20)) > 0.8 && Math.abs(z - 20) > 0.8) fanSpots.push(V(x0 - 0.45, h, z));
        }
        box(XT - XL, Y_T - G_Y, LZ, (XT + XL) / 2, (G_Y + Y_T) / 2, 0, deck);
        const glassMat = window.HIL_ARENA_MATS.plexiglass();
        plane(glassMat, LZ, 1.05, XW - 0.12, G_Y + 0.53, 0, Math.PI / 2);
        const rails = [[V(XW - 0.12, G_Y + 1.07, ZW), V(XW - 0.12, G_Y + 1.07, ZS), 0.04]];
        for (let z = ZW; z <= ZS + 0.01; z += 1.6) rails.push([V(XW - 0.12, G_Y, z), V(XW - 0.12, G_Y + 1.05, z), 0.02]);
        [-20, 20].forEach(z => rails.push([V(XW - 0.3 - WALK, G_Y + 1.0, z + 0.7), V(XT, Y_T + 1.0, z + 0.7), 0.025]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(rails), std(0xb8bcc0, 0.35, 0.8)));
        // in alto: fascia in legno e vetrate del ristorante (coi tavoli e le sedie dietro), fino alla gronda
        box(0.3, 1.1, LZ, XL - 0.15, Y_T + 0.55, 0, glulam);
        const upWin = new THREE.MeshBasicMaterial({ map: tex('upper_windows.jpg', LZ / 12, 1), color: 0xffffff });
        upWin.userData.sunWindow = true;
        plane(upWin, LZ, 2.6, XL, Y_T + 1.1 + 1.3, 0, Math.PI / 2);
        box(0.3, Y_E + 0.6 - (Y_T + 3.7), LZ, XL - 0.15, (Y_T + 3.7 + Y_E + 0.6) / 2, 0, white);
        // tavolini alti gialli del bar in cima alla galleria
        const tableM = std(0xe8cf62, 0.5, 0.1);
        [-36, -33, 33, 36].forEach(z => {
            box(0.08, 1.05, 0.08, XL + 0.7, Y_T + 0.53, z, tableM);
            const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16), tableM); top.position.set(XL + 0.7, Y_T + 1.07, z); targetGroup.add(top);
        });

        // ---------- 3. testate: pareti bianche, pannelli pubblicitari fra i pilastri, tabellone su +z
        const gableMat = HIL_SURFACES.material('plaster', 0xeeeeea); gableMat.side = THREE.DoubleSide;
        const EB = 2.4;                                    // base bianca alta (dietro le balaustre)
        [ZW, ZS].forEach((z, i) => {
            const s = i ? -1 : 1;                          // verso l'interno
            // timpano bianco che segue il soffitto
            const g = new THREE.Shape();
            g.moveTo(XL, 0); g.lineTo(XR, 0);
            for (let k = 0; k <= 24; k++) { const x = XR - (k / 24) * LX; g.lineTo(x, yd(x) + 0.05); }
            g.closePath();
            const m = new THREE.Mesh(HIL_SURFACES.project(new THREE.ShapeGeometry(g), 'plaster'), gableMat);       // doppia faccia: vale per tutte e due le testate
            m.position.z = z;
            targetGroup.add(m);
            // pannelli pubblicitari in tre campate per testata, alternati alle pareti bianche
            [[-15, 'ad_end_a.jpg'], [-5, 'ad_end_b.jpg'], [5, 'ad_end_a.jpg'], [15, 'ad_end_b.jpg']].forEach(([x, f], k) => {
                if (i && k === 3) return;                  // su +z quella campata ha il tabellone
                plane(texMat(f, 2, 1, { roughness: 0.8 }), 9.0, 4.8, x, EB + 2.6, z + s * 0.03, i ? Math.PI : 0);
            });
            // pilastri in legno coi controventi a Y in cima
            const cols = [];
            [-20, -10, 0, 10, 20].forEach(x => {
                cols.push([V(x, 0, z + s * 0.2), V(x, yb(x) - 1.2, z + s * 0.2), 0.32]);
                cols.push([V(x, yb(x) - 1.6, z + s * 0.2), V(x - 1.6, yb(x - 1.6) - 0.05, z + s * 0.2), 0.18]);
                cols.push([V(x, yb(x) - 1.6, z + s * 0.2), V(x + 1.6, yb(x + 1.6) - 0.05, z + s * 0.2), 0.18]);
            });
            cols.push([V(XL, 8.6, z + s * 0.2), V(XR, 8.6, z + s * 0.2), 0.2]);          // trave orizzontale sopra i pannelli
            targetGroup.add(new THREE.Mesh(mergeBeamGeometry(cols), glulam));
        });
        // tabellone di testata (+z, campata destra): cornice gialla col display
        HIL_SCOREBOARD3D.photo(targetGroup, plane(new THREE.MeshBasicMaterial({ map: loadFileTexture(T + 'scoreboard_end.jpg'), color: 0xdedede }), 3.6, 3.0, 15, EB + 2.6, ZS - 0.05, Math.PI), 'foto_biwi');
        // uscite di sicurezza
        [[-18, ZW + 0.04, 0], [18, ZW + 0.04, 0], [-18, ZS - 0.04, Math.PI], [18, ZS - 0.04, Math.PI]].forEach(([x, z, ry]) => HIL_DOORS.add(targetGroup, { x, z, ry }));

        // ---------- 4. copertura: archi in legno lamellare ogni 6 m, travetti, soffitto a doghe
        const TZ = [];
        for (let z = ZW + 2; z <= ZS - 2 + 0.01; z += 6) TZ.push(z);
        const NSEG = lowQ ? 14 : 28;
        const archGeo = (() => {
            // trave curva (sezione 0,26 x BEAM_D) da XL a XR: quattro facce con le lamelle sui fianchi
            const pos = [], idx = [], uv = [], hw = 0.13, U = window.HIL_ARENA_MATS.beamUv;
            const at = k => XL + (k / NSEG) * LX, L = [0];
            for (let k = 1; k <= NSEG; k++) L.push(L[k - 1] + Math.hypot(at(k) - at(k - 1), yb(at(k)) - yb(at(k - 1))));
            [[yb, -hw, yt, -hw, 1], [yt, -hw, yt, hw, 0], [yt, hw, yb, hw, 1], [yb, hw, yb, -hw, 0]].forEach(([fa, za, fb, zb, side]) => {
                const o = pos.length / 3;
                for (let k = 0; k <= NSEG; k++) {
                    const x = at(k), up = side && fa === yt ? 1 : 0;
                    pos.push(x, fa(x), za, x, fb(x), zb);
                    uv.push(...U(L[k], up, side), ...U(L[k], 1 - up, side));
                }
                for (let k = 0; k < NSEG; k++) { const a = o + k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
            });
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx);
            g.computeVertexNormals();
            return g;
        })();
        const beamMat = window.HIL_ARENA_MATS.beam();
        beamMat.color.setRGB(1.12, 1.28, 1.6);              // legno più chiaro di quello di Cittadella
        const arches = new THREE.InstancedMesh(archGeo, beamMat, TZ.length);
        // giunti bullonati a un terzo e due terzi dell'arco (tools/generate_structures3d.py)
        const joints = [];
        TZ.forEach(z => [1 / 3, 2 / 3].forEach(f => {
            const x = XL + f * LX, s = (yb(x + 0.1) - yb(x - 0.1)) / 0.2, l = Math.hypot(1, s), n = V(-s / l, 1 / l, 0), t = V(1 / l, s / l, 0);
            joints.push(new THREE.Matrix4().makeBasis(t, n, V(0, 0, 1)).setPosition(x + n.x * 0.595, yb(x) + BEAM_D / 2 + n.y * 0.595, z));
        }));
        window.HIL_FITTINGS.place(ceilGroup, 'piastra', joints, { cell: 14, near: 10 });
        TZ.forEach((z, i) => { tmpM.makeTranslation(0, 0, z); arches.setMatrixAt(i, tmpM); });
        arches.instanceMatrix.needsUpdate = true;
        ceilGroup.add(arches);
        // travetti lungo z appoggiati sugli archi, ogni 1,2 m
        const joists = [];
        for (let x = XL + 0.6; x < XR - 0.3; x += lowQ ? 2.4 : 1.2) joists.push(x);
        const jm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, JOIST, LZ), window.HIL_ARENA_MATS.wood(new THREE.MeshStandardMaterial({ map: tex('glulam.jpg', 1, 8), roughness: 0.6 })), joists.length);
        joists.forEach((x, i) => { tmpM.makeTranslation(x, yt(x) + JOIST / 2, 0); jm.setMatrixAt(i, tmpM); });
        jm.instanceMatrix.needsUpdate = true;
        ceilGroup.add(jm);
        // soffitto a doghe (superficie curva a strisce)
        {
            const pos = [], uv = [], idx = [];
            for (let k = 0; k <= NSEG; k++) {
                const x = XL + (k / NSEG) * LX;
                pos.push(x, yd(x), ZW, x, yd(x), ZS);
                uv.push(k / NSEG * LX / 2, 0, k / NSEG * LX / 2, LZ / 2);
            }
            for (let k = 0; k < NSEG; k++) { const a = 2 * k; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
            g.setIndex(idx); g.computeVertexNormals();
            ceilGroup.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex('ceiling.jpg', 1, 1), roughness: 0.7, side: THREE.DoubleSide })));
        }
        // pilastri in legno sui lati lunghi sotto ogni arco, con le saette
        const posts = [];
        TZ.forEach(z => {
            posts.push([V(XR - 0.25, 0, z), V(XR - 0.25, yb(XR - 0.3), z), 0.42]);
            posts.push([V(XR - 0.25, Y_E - 2.2, z), V(XR - 2.4, yb(XR - 2.4), z), 0.2]);
            posts.push([V(XL + 0.25, Y_T, z), V(XL + 0.25, yb(XL + 0.3), z), 0.42]);
            posts.push([V(XL + 0.25, Y_E - 2.2, z), V(XL + 2.4, yb(XL + 2.4), z), 0.2]);
        });
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(posts), glulam));

        // ---------- 5. dal soffitto: cubi in legno, bandiere, fari a coppie, casse, cavi
        const cubeMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'cube_face.jpg'), roughness: 0.75 });
        // fra un arco e l'altro, alti (sopra la camera di gioco): il fondo sta a ~13,3 m
        const CUBE = 2.0, CUBE_H = 1.7;
        [[-2, -24], [-2, -12], [-2, 12], [-2, 24]].forEach(([x, z]) => {
            box(CUBE, CUBE_H, CUBE, x, yd(x) - 0.4 - CUBE_H / 2, z, cubeMat, ceilGroup);
        });
        const flagTex = loadFileTexture(T + 'flags_vert.jpg');
        const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.85, side: THREE.DoubleSide });
        const NF = 8, FW = 1.0, FH = 1.5;
        [[-11, -30], [-11, -18], [-11, -6], [-11, 6], [-11, 18], [-11, 30], [8, -18], [8, 18]].forEach(([x, z], i) => {
            const g = new THREE.PlaneGeometry(FW, FH);
            const uv = g.attributes.uv;
            for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / NF);
            const m = new THREE.Mesh(g, flagMat);
            m.position.set(x, yb(x) - 0.25 - FH / 2, z);
            m.rotation.y = Math.PI / 2;
            ceilGroup.add(m);
        });
        // fari rettangolari a coppie appesi ai cavi fra gli archi
        const LAMP_Y = 12.45;
        const lamps = [];
        for (let k = 0; k < TZ.length - 1; k += 2) {
            const z = (TZ[k] + TZ[k + 1]) / 2;
            [-13, -4, 5, 14].forEach(x => [-0.4, 0.4].forEach(dx => lamps.push(V(x + dx, LAMP_Y, z))));
        }
        const housing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.14, 0.45), std(0x2a2c30, 0.5, 0.5), lamps.length);
        const lens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.52, 0.38).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf6f8ff, side: THREE.DoubleSide }), lamps.length);
        const hang = [];
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lamps.forEach((p, i) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.075, p.z); lens.setMatrixAt(i, tmpM);
            if (i % 2 === 0) hang.push([V(p.x + 0.4, p.y + 0.3, p.z), V(p.x + 0.4, yb(p.x + 0.4) + 0.05, p.z), 0.012], [V(p.x - 0.1, p.y + 0.08, p.z), V(p.x + 0.9, p.y + 0.08, p.z), 0.025]);
            if (!lowQ && i % 4 === 0) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf4f8ff, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(1.8, 1.8, 1);
                spr.position.set(p.x + 0.4, p.y - 0.3, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);
        // cavi lunghi lungo la sala e casse nere appese agli archi
        [-16, -7, 2, 11].forEach(x => hang.push([V(x, yb(x) - 0.6, ZW + 1), V(x, yb(x) - 0.6, ZS - 1), 0.015]));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(hang), std(0x141416, 0.6, 0.3)));
        const spk = std(0x18181a, 0.5, 0.3);
        TZ.forEach((z, k) => { if (k % 2) [-18, 16].forEach(x => { const b = box(0.45, 0.65, 0.4, x, yb(x) - 0.45, z + 0.35, spk, ceilGroup); b.rotation.x = 0.25; }); });

        // ---------- 6. pavimento di servizio attorno alla pista
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), new THREE.MeshStandardMaterial({ map: tex('floor_grey.jpg', LX / 4, LZ / 4), roughness: 0.85 }));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);

        // di sera finestre e policarbonato diventano scuri, le vetrate del ristorante restano accese
        registerArenaNightHook(isNight => {
            [[winLow, 0xffffff, 0.08], [poly, 0xf4f4f2, 0.1], [upWin, 0xffffff, 0.75]].forEach(([m, c, k]) => {
                m.color.setHex(c);
                if (isNight) m.color.multiplyScalar(k).lerp(new THREE.Color(m === upWin ? 0xffe2b0 : 0x0b1424), m === upWin ? 0.2 : 0.4);
            });
        });

        // ---------- 7. pubblico sui gradoni della galleria, rivolto alla pista
        const outfits = [0xd52b1e, 0xf8fafc, 0xd52b1e, 0x141416, 0xf28c28, 0x4b5563, 0x1e3a8a, 0xf8fafc, 0x6b7280];
        const jmats = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xe0b49a, 0.6), hairM = std(0x3a2a1c, 0.8);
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
            const mid = 1 - Math.min(1, Math.abs(p.z) / 40);
            if (Math.random() < keep * (0.3 + 0.35 * mid)) fan(p.x, p.y, p.z, 0);
        });
        // qualcuno in piedi al parapetto della galleria
        for (let z = ZW + 3; z < ZS - 3; z += 1.1) if (Math.random() < keep * 0.35) fan(XW - 0.7, G_Y, z + (Math.random() - 0.5) * 0.4, 0);
    }

    registerArenaBuilder('biwi', buildBiwiArchitecture);
})();
