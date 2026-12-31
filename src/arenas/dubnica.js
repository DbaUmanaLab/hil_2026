// Palazzetto "dubnica": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // ZIMNÝ ŠTADIÓN DUBNICA NAD VÁHOM (Slovacchia), casa della nazionale slovacca. Vecchio impianto anni '70:
    // copertura a due falde in lamiera grecata scura su travi reticolari ad arco ogni 6 m, lanterna di luce lungo il
    // colmo coi ventilatori, lampade tonde. Gradinate in cemento sui due lati lunghi (panche blu, scale gialle a strisce
    // nere, ringhiere blu col corrimano giallo, ballatoio a metà con gli striscioni), in alto pareti in lamiera coi
    // pilastri e le croci di controvento blu. Testata ovest (-z): gradinata bassa, sopra l'enorme vetrata a griglia
    // irregolare di telai beige, il tabellone (lo mette index.html), le maglie ritirate viola e le bandiere slovacca ed
    // europea; negli angoli i locali bianchi col bufet. Testata est (+z): muro bianco con il portone blu, sopra la sala
    // VIP vetrata dal telaio blu e, più su, lo striscione della squadra. Reti nere tutt'attorno alla pista.
    // Pista: piastrelle azzurre come Cittadella con lo stemma generico al centro e le scritte sbiadite.
    // Pubblicità e striscioni generici. Texture in assets/textures/dubnica/ (tools/generate_dubnica_textures.py).
    // =====================================================================
    function buildDubnicaArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/dubnica/';
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (color, rough, metal) => new THREE.MeshStandardMaterial({ color, roughness: rough == null ? 0.7 : rough, metalness: metal || 0 });
        const tex = (f, rx, ry) => loadFileTexture(T + f, { wrap: true, repeat: [rx || 1, ry || 1] });

        // gradinate: fronte, file, ballatoio a metà
        const FRONT_H = 1.3, STEP_D = 0.8, STEP_H = 0.42, ROWS = 13, MID_K = 6, MID_D = 1.4, TOP_D = 2.2;
        const depthOf = k => 0.3 + k * STEP_D + (k > MID_K ? MID_D - STEP_D : 0);   // distanza dal fronte del bordo della fila k
        const STAND_D = depthOf(ROWS) + TOP_D, STAND_H = FRONT_H + ROWS * STEP_H;
        const FL = -21, FR = 22.5;                        // fronti delle gradinate lunghe (a +x c'è posto per le panchine)
        const XL = FL - STAND_D, XR = FR + STAND_D;
        const ZW = -47, ZS = 44;                          // testata ovest (vetrata) ed est (sala VIP)
        const Y_E = 12.6, Y_R = 15.4, LW = 4.2, Y_L = Y_R + 1.5;   // gronda, colmo, mezza larghezza e cima della lanterna
        const CX = (XL + XR) / 2, HS = (XR - XL) / 2, LX = XR - XL, CZ = (ZW + ZS) / 2, LZ = ZS - ZW;
        const roofY = x => Y_R - (Y_R - Y_E) * Math.abs(x - CX) / HS;

        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: 12.0 };      // la camera di gioco sta a 11,6 m: il tetto resta visibile

        const plane = (mat, w, h, x, y, z, ry, grp) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (grp || targetGroup).add(m);
            return m;
        };
        const quad = (a, b, c, d, mat, uS, vS, grp) => {
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], 3));
            g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, uS, 0, uS, vS, 0, vS], 2));
            g.setIndex([0, 1, 2, 0, 2, 3]);
            g.computeVertexNormals();
            const m = new THREE.Mesh(g, mat);
            (grp || targetGroup).add(m);
            return m;
        };

        // ---------- 1. pareti: lamiera grecata sui lati lunghi e sopra la sala VIP, vetrata a ovest
        const metalMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'metal_wall.jpg', { wrap: true, repeat: [0.25, 0.25] }), roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide });
        const wallLong = (x, ry) => quad(V(x, STAND_H, ZW), V(x, STAND_H, ZS), V(x, Y_E, ZS), V(x, Y_E, ZW), metalMat, 1, 1);
        [XL, XR].forEach(x => { const m = wallLong(x); m.geometry.attributes.uv.array.set([ZW, STAND_H, ZS, STAND_H, ZS, Y_E, ZW, Y_E]); });
        const gable = new THREE.Shape();
        gable.moveTo(XL, Y_E); gable.lineTo(XR, Y_E); gable.lineTo(CX + LW, roofY(CX + LW)); gable.lineTo(CX + LW, Y_L); gable.lineTo(CX - LW, Y_L); gable.lineTo(CX - LW, roofY(CX - LW)); gable.closePath();
        [ZW, ZS].forEach(z => { const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), metalMat); g.position.z = z; targetGroup.add(g); });
        // testata est: lamiera fino alla gronda (davanti ci sono la sala VIP e, ai lati, le gradinate)
        { const e = new THREE.Shape(); e.moveTo(XL, 0); e.lineTo(XR, 0); e.lineTo(XR, Y_E); e.lineTo(XL, Y_E); e.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(e), metalMat); m.position.z = ZS; targetGroup.add(m); }
        // vetrata ovest: da sopra la gradinata di testata fino alla gronda
        const END_ROWS = 8, END_FRONT = -39, END_D = 0.3 + END_ROWS * STEP_D, END_H = FRONT_H + END_ROWS * STEP_H;
        const winTex = loadFileTexture(T + 'window_wall.jpg', { wrap: true, repeat: [1, 1] });
        const winMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xffffff, side: THREE.DoubleSide });
        winMat.userData.sunWindow = true;
        const WIN_Y0 = END_H + 0.6;
        plane(winMat, LX - 1, Y_E - WIN_Y0, CX, (Y_E + WIN_Y0) / 2, ZW + 0.02, 0);
        // fascia in cemento sotto la vetrata e trave di gronda
        const concMat = new THREE.MeshStandardMaterial({ map: tex('concrete.jpg', 1, 1), roughness: 0.9 });
        const box = (sx, sy, sz, x, y, z, mat, grp) => { const m = new THREE.Mesh(HIL_SURFACES.geo(sx, sy, sz, mat), mat); m.position.set(x, y, z); (grp || targetGroup).add(m); return m; };
        box(LX, WIN_Y0, 0.4, CX, WIN_Y0 / 2, ZW - 0.2, concMat);
        box(LX, 0.7, 0.6, CX, Y_E - 0.1, ZW + 0.3, std(0x8e8a80, 0.85));

        // ---------- 2. copertura: lamiera grecata scura, lanterna di luce sul colmo, travi reticolari ad arco
        const roofMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'roof_under.jpg', { wrap: true }), roughness: 0.75, metalness: 0.3, side: THREE.DoubleSide });
        const sl = Math.hypot(HS - LW, roofY(CX + LW) - Y_E);
        quad(V(XL, Y_E, ZW), V(CX - LW, roofY(CX - LW), ZW), V(CX - LW, roofY(CX - LW), ZS), V(XL, Y_E, ZS), roofMat, sl / 4, LZ / 4, ceilGroup);
        quad(V(XR, Y_E, ZW), V(CX + LW, roofY(CX + LW), ZW), V(CX + LW, roofY(CX + LW), ZS), V(XR, Y_E, ZS), roofMat, sl / 4, LZ / 4, ceilGroup);
        quad(V(CX - LW, Y_L, ZW), V(CX + LW, Y_L, ZW), V(CX + LW, Y_L, ZS), V(CX - LW, Y_L, ZS), roofMat, 2 * LW / 4, LZ / 4, ceilGroup);
        // vetri della lanterna (di giorno entra la luce), coi ventilatori neri
        const lanMat = new THREE.MeshBasicMaterial({ color: 0xe6ebf0, side: THREE.DoubleSide });
        lanMat.userData.sunWindow = true;
        const LZ0 = ZW + 4, LZ1 = ZS - 6;
        [-1, 1].forEach(s => {
            const x = CX + s * LW, y0 = roofY(x);
            plane(lanMat, LZ1 - LZ0, Y_L - y0, x, (y0 + Y_L) / 2, (LZ0 + LZ1) / 2, Math.PI / 2, ceilGroup);
        });
        const fanSpots = [];
        for (let z = LZ0 + 3; z < LZ1 - 1; z += 4.5) [-1, 1].forEach(s => fanSpots.push(V(CX + s * (LW - 0.1), (roofY(CX + LW) + Y_L) / 2, z)));
        const fans = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.9, 0.9), std(0x1a1b1e, 0.6, 0.4), fanSpots.length);
        fanSpots.forEach((p, i) => { tmpM.makeTranslation(p.x, p.y, p.z); fans.setMatrixAt(i, tmpM); });
        fans.instanceMatrix.needsUpdate = true;
        ceilGroup.add(fans);
        const lanFrame = [];
        for (let z = LZ0; z <= LZ1 + 0.01; z += 1.5) [-1, 1].forEach(s => { const x = CX + s * (LW - 0.05); lanFrame.push([V(x, roofY(CX + LW), z), V(x, Y_L, z), 0.05]); });
        [-1, 1].forEach(s => { const x = CX + s * (LW - 0.05); lanFrame.push([V(x, (roofY(CX + LW) + Y_L) / 2, LZ0), V(x, (roofY(CX + LW) + Y_L) / 2, LZ1), 0.06]); });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(lanFrame), std(0x2c2e33, 0.5, 0.5)));
        // travi reticolari ad arco (corrente superiore lungo la falda, inferiore curvo), una ogni 6 m
        const steel = std(0x5d6066, 0.55, 0.6), blueSteel = std(0x23408e, 0.5, 0.4);
        const trusses = [];
        const yBot = x => roofY(x) - 0.5 - 1.5 * Math.cos(Math.PI * (x - CX) / LX);
        const TZ = [];
        for (let z = ZW + 4; z < ZS - 2; z += 6) TZ.push(z);
        const DX = lowQ ? 3 : 1.6;
        TZ.forEach(z => {
            let prev = null;
            for (let x = XL + 0.4; x <= XR - 0.4 + 0.01; x += DX) {
                const xt = Math.min(x, XR - 0.4);
                const top = V(xt, roofY(xt) - 0.15, z), bot = V(xt, yBot(xt), z);
                if (prev) { trusses.push([prev.top, top, 0.1], [prev.bot, bot, 0.1], [prev.bot, top, 0.045]); }
                trusses.push([top, bot, 0.04]);
                prev = { top, bot };
            }
        });
        // travi reticolari longitudinali che legano le capriate (due per falda)
        [-0.55, -0.25, 0.25, 0.55].forEach(f => {
            const x = CX + f * LX;
            trusses.push([V(x, roofY(x) - 0.15, ZW), V(x, roofY(x) - 0.15, ZS), 0.07], [V(x, yBot(x) + 0.3, ZW), V(x, yBot(x) + 0.3, ZS), 0.06]);
        });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(trusses), steel));
        // pilastri blu sulle pareti lunghe con le croci di controvento
        const cols = [];
        TZ.forEach(z => [XL + 0.25, XR - 0.25].forEach(x => cols.push([V(x, STAND_H, z), V(x, Y_E, z), 0.4])));
        for (let k = 0; k < TZ.length - 1; k += 2) [XL + 0.3, XR - 0.3].forEach(x => {
            cols.push([V(x, STAND_H + 0.3, TZ[k]), V(x, Y_E - 0.3, TZ[k + 1]), 0.12], [V(x, Y_E - 0.3, TZ[k]), V(x, STAND_H + 0.3, TZ[k + 1]), 0.12]);
        });
        [XL + 0.3, XR - 0.3].forEach(x => cols.push([V(x, Y_E - 0.25, ZW), V(x, Y_E - 0.25, ZS), 0.3]));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(cols), blueSteel));

        // ---------- 3. lampade tonde appese sotto le capriate
        const lamps = [];
        TZ.forEach(z => { for (let x = -16; x <= 18; x += lowQ ? 6.8 : 3.4) lamps.push(V(x, yBot(x) - 0.25, z)); });
        for (let k = 0; k < TZ.length - 1; k++) { const z = (TZ[k] + TZ[k + 1]) / 2; for (let x = -13; x <= 15; x += lowQ ? 14 : 7) lamps.push(V(x, yBot(x) + 0.1, z)); }
        const housing = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.38, 0.28, 14), std(0x9ea3a8, 0.4, 0.6), lamps.length);
        const lens = new THREE.InstancedMesh(new THREE.CircleGeometry(0.3, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), lamps.length);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        lamps.forEach((p, k) => {
            tmpM.makeTranslation(p.x, p.y, p.z); housing.setMatrixAt(k, tmpM);
            tmpM.makeTranslation(p.x, p.y - 0.15, p.z); lens.setMatrixAt(k, tmpM);
            if (!lowQ && k % 2 === 0) {
                const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff6e2, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
                spr.scale.set(2.0, 2.0, 1);
                spr.position.set(p.x, p.y - 0.4, p.z);
                ceilGroup.add(spr);
            }
        });
        housing.instanceMatrix.needsUpdate = true; lens.instanceMatrix.needsUpdate = true;
        ceilGroup.add(housing, lens);

        // ---------- 4. gradinate in cemento con le panche blu, scale gialle, ringhiere blu col corrimano giallo
        const blueBench = std(0x24468f, 0.55, 0.1);
        const stairMat = new THREE.MeshStandardMaterial({ map: tex('stair_yellow.jpg'), roughness: 0.7 });
        const railBlue = [], railYellow = [], benches = [], stairs = [], fanSpots2 = [];
        // st: { map(u, v) -> [x, z], along: 'z'|'x', v0, v1, rows, aisles, face }
        const stand = st => {
            const P = (u, y, v) => { const [x, z] = st.map(u, v); return V(x, y, z); };
            const boxUV = (u0, u1, y0, y1, v0, v1, mat) => {
                const a = st.map(u0, v0), b = st.map(u1, v1);
                box(Math.abs(b[0] - a[0]), y1 - y0, Math.abs(b[1] - a[1]), (a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2, mat);
            };
            const dep = st.depth || depthOf;
            boxUV(0, 0.3, 0, FRONT_H, st.v0, st.v1, concMat);       // muretto del fronte
            for (let k = 1; k <= st.rows; k++) {
                const u0 = dep(k - 1), u1 = dep(k), h = FRONT_H + k * STEP_H;
                boxUV(u0, u1, 0, h, st.v0, st.v1, concMat);
                if (st.mid && k === MID_K + 1) continue;          // ballatoio: niente panche
                // panche blu, interrotte dalle scale
                let v = st.v0 + 0.2;
                const cuts = st.aisles.slice().sort((a, b) => a - b).concat([st.v1 - 0.2 + 0.6]);
                cuts.forEach(a => {
                    const e = Math.min(a - 0.6, st.v1 - 0.2);
                    if (e - v > 0.6) {
                        benches.push({ a: st.map(u1 - 0.42, v), b: st.map(u1 - 0.04, e), y: h });
                        for (let w = v + 0.3; w < e - 0.2; w += 0.55) fanSpots2.push({ p: P(u1 - 0.6, h, w), face: st.face });
                    }
                    v = a + 0.6;
                });
            }
            const top = dep(st.rows), H = FRONT_H + st.rows * STEP_H;
            boxUV(top, top + (st.topD || TOP_D), 0, H, st.v0, st.v1, concMat);
            // scale gialle: mezzi gradini nelle corsie
            st.aisles.forEach(a => {
                for (let k = 1; k <= st.rows; k++) {
                    const u0 = dep(k - 1), h = FRONT_H + (k - 1) * STEP_H;
                    const [x, z] = st.map(u0 + STEP_D * 0.25 - 0.025, a);
                    stairs.push({ x, y: h + STEP_H / 4, z, rot: st.along === 'z' ? 0 : Math.PI / 2 });
                }
            });
            // ringhiera sul fronte (blu, corrimano giallo) e sul ballatoio
            const rail = (u, y) => {
                railYellow.push([P(u, y + 1.0, st.v0), P(u, y + 1.0, st.v1), 0.05]);
                railBlue.push([P(u, y + 0.5, st.v0), P(u, y + 0.5, st.v1), 0.03]);
                for (let v = st.v0; v <= st.v1 + 0.01; v += 1.8) railBlue.push([P(u, y, v), P(u, y + 1.0, v), 0.035]);
            };
            rail(0.15, FRONT_H);
            if (st.mid) rail(dep(MID_K) + 0.15, FRONT_H + MID_K * STEP_H + STEP_H);
            // corrimano lungo le scale
            st.aisles.forEach(a => railYellow.push([P(0.3, FRONT_H + 1.0, a + 0.62), P(top, H + 1.0, a + 0.62), 0.035]));
            return { P, top, H };
        };
        const LONG_AISLES = [-36, -24, -12, 0, 12, 24, 36];
        const sL = stand({ map: (u, v) => [FL - u, v], along: 'z', v0: ZW + 0.5, v1: ZS - 0.5, rows: ROWS, aisles: LONG_AISLES, face: 0, mid: true });
        const sR = stand({ map: (u, v) => [FR + u, v], along: 'z', v0: ZW + 0.5, v1: ZS - 0.5, rows: ROWS, aisles: LONG_AISLES, face: Math.PI, mid: true });
        const endDepth = k => 0.3 + k * STEP_D;
        stand({ map: (u, v) => [v, END_FRONT - u], along: 'x', v0: -17.5, v1: 17.5, rows: END_ROWS, aisles: [-9, 9], face: -Math.PI / 2, depth: endDepth, topD: END_FRONT - endDepth(END_ROWS) - ZW });
        // panche (un blocco blu per tratto di fila)
        const benchMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), blueBench, benches.length);
        benches.forEach((b, i) => {
            const sx = Math.abs(b.b[0] - b.a[0]), sz = Math.abs(b.b[1] - b.a[1]);
            tmpM.makeScale(sx, 0.4, sz).setPosition((b.a[0] + b.b[0]) / 2, b.y + 0.2, (b.a[1] + b.b[1]) / 2);
            benchMesh.setMatrixAt(i, tmpM);
        });
        benchMesh.instanceMatrix.needsUpdate = true;
        targetGroup.add(benchMesh);
        const stairMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(STEP_D / 2, STEP_H / 2, 1.2), stairMat, stairs.length);
        const rq = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
        stairs.forEach((s, i) => { rq.setFromAxisAngle(V(0, 1, 0), s.rot); tmpM.compose(V(s.x, s.y, s.z), rq, one); stairMesh.setMatrixAt(i, tmpM); });
        stairMesh.instanceMatrix.needsUpdate = true;
        targetGroup.add(stairMesh);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(railBlue), std(0x1f3f9a, 0.45, 0.4)));
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(railYellow), std(0xf2c418, 0.45, 0.3)));

        // striscioni sul ballatoio e sul fronte delle gradinate
        const fMats = {};
        const fMat = f => fMats[f] || (fMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12, roughness: 0.85, side: THREE.DoubleSide }); })());
        const panel = (f, w, h, x, y, z, ry) => plane(fMat(f), w, h, x, y, z, ry);
        const yMid = FRONT_H + MID_K * STEP_H + STEP_H + 0.5;
        const uMid = depthOf(MID_K) + 0.1;
        panel('banner_fans.jpg', 10, 1.25, FL - uMid + 0.05, yMid, -10, Math.PI / 2);
        panel('sign_vip.jpg', 6, 0.94, FL - uMid + 0.05, yMid, 14, Math.PI / 2);
        panel('banner_fans.jpg', 10, 1.25, FR + uMid - 0.05, yMid, 8, -Math.PI / 2);
        panel('sign_vip.jpg', 6, 0.94, FR + uMid - 0.05, yMid, -16, -Math.PI / 2);
        panel('banner_80.jpg', 6, 3, FR + depthOf(ROWS) + TOP_D - 0.1, STAND_H + 2.6, -4, -Math.PI / 2);

        // ---------- 5. testata ovest: maglie ritirate, bandiere, locali d'angolo col bufet
        const ZB = ZW + 0.5;
        [['retired_0.jpg', -7], ['retired_1.jpg', 9.5], ['retired_2.jpg', -11]].forEach(([f, x]) => panel(f, 1.7, 3.4, x, END_H + 2.6, ZB, 0));
        panel('flag_sk.jpg', 1.4, 2.1, 5.0, END_H + 2.4, ZB, 0);
        panel('flag_eu.jpg', 1.4, 2.1, 6.6, END_H + 2.4, ZB, 0);
        const poles = [[V(-7.9, END_H + 4.35, ZB), V(-6.1, END_H + 4.35, ZB), 0.03], [V(8.6, END_H + 4.35, ZB), V(10.4, END_H + 4.35, ZB), 0.03], [V(-11.9, END_H + 4.35, ZB), V(-10.1, END_H + 4.35, ZB), 0.03],
            [V(4.2, END_H + 3.5, ZB), V(7.4, END_H + 3.5, ZB), 0.03]];
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(poles), std(0x2a2c30, 0.5, 0.5)));
        const whiteWall = HIL_SURFACES.material('plaster', 0xe8e6e0);
        [[FL, -17.5], [17.5, FR]].forEach(([x0, x1]) => box(x1 - x0, END_H, END_FRONT - ZW, (x0 + x1) / 2, END_H / 2, (END_FRONT + ZW) / 2, whiteWall));
        HIL_DOORS.add(targetGroup, { x: (FL - 17.5) / 2, z: END_FRONT + 0.01, w: 1.1, h: 2.1, inside: true, sign: false });
        panel('sign_bufet.jpg', 2.8, 0.7, (FL - 17.5) / 2, 2.75, END_FRONT + 0.03, 0);
        HIL_DOORS.add(targetGroup, { x: (FR + 17.5) / 2, z: END_FRONT + 0.01, w: 1.1, h: 2.1, inside: true, sign: false });

        // ---------- 6. testata est: muro bianco col portone blu, sala VIP vetrata dal telaio blu, striscione della squadra
        const EZ = 39, VIP_Y0 = 3.2, VIP_Y1 = 6.4;
        box(FR - FL, VIP_Y0, 0.3, (FL + FR) / 2, VIP_Y0 / 2, EZ + 0.15, whiteWall);
        plane(std(0x23408e, 0.5, 0.3), 4.6, 3.0, 6, 1.5, EZ - 0.02, Math.PI);
        HIL_DOORS.add(targetGroup, { x: -12, z: EZ - 0.01, ry: Math.PI, w: 1.1, h: 2.1 });
        const vipGlass = new THREE.MeshBasicMaterial({ color: 0xb89a62 });
        plane(vipGlass, FR - FL - 0.4, VIP_Y1 - VIP_Y0 - 0.4, (FL + FR) / 2, (VIP_Y0 + VIP_Y1) / 2, EZ + 0.4, Math.PI);
        box(FR - FL, 0.4, ZS - EZ, (FL + FR) / 2, VIP_Y0 + 0.2, (EZ + ZS) / 2, std(0x23408e, 0.5, 0.3));
        box(FR - FL, 0.7, 0.3, (FL + FR) / 2, VIP_Y1 + 0.35, EZ + 0.35, std(0x2a4fb0, 0.5, 0.3));
        const vipF = [];
        for (let x = FL; x <= FR + 0.01; x += (FR - FL) / 18) vipF.push([V(x, VIP_Y0 + 0.4, EZ + 0.3), V(x, VIP_Y1, EZ + 0.3), 0.18]);
        vipF.push([V(FL, VIP_Y0 + 1.0, EZ + 0.28), V(FR, VIP_Y0 + 1.0, EZ + 0.28), 0.06]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(vipF), std(0x2a55c0, 0.45, 0.3)));
        // sopra: parete scura con lo striscione e i ventilatori
        box(FR - FL, Y_E - VIP_Y1 - 0.7, 0.3, (FL + FR) / 2, (Y_E + VIP_Y1 + 0.7) / 2, EZ + 2.5, std(0x1c1e23, 0.85));
        box(FR - FL, 0.3, 2.5, (FL + FR) / 2, VIP_Y1 + 0.85, EZ + 1.3, std(0x1c1e23, 0.85));
        panel('banner_team.jpg', 7.6, 2.4, 0, VIP_Y1 + 2.5, EZ + 2.3, Math.PI);
        [-9, 9].forEach(x => { const f = box(1.6, 1.6, 0.5, x, VIP_Y1 + 2.4, EZ + 2.2, std(0x2a2c30, 0.6, 0.4)); const r = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), std(0x111214, 0.5, 0.5)); r.position.set(x, VIP_Y1 + 2.4, EZ + 1.94); r.rotation.y = Math.PI; targetGroup.add(r); });

        // ---------- 7. reti nere appese tutt'attorno alla pista (sopra il vetro)
        const net = (w, h) => new THREE.MeshBasicMaterial({ map: loadFileTexture(CIT_TEX + 'netting.png', { repeat: [w / 0.1, h / 0.1] }), color: 0x0b0b0d, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.45 });
        const HW = rinkWidth / 2 + 0.2, HL = rinkLength / 2 + 0.2, N0 = 2.3, N1 = 9.6;
        [-HW, HW].forEach(x => plane(net(rinkLength - 2 * cornerRadius, N1 - N0), rinkLength - 2 * cornerRadius, N1 - N0, x, (N0 + N1) / 2, 0, Math.PI / 2));
        const cables = [];
        for (let z = -28; z <= 28; z += 7) [-HW, HW].forEach(x => cables.push([V(x, N1, z), V(x, yBot(x), z), 0.015]));
        [-HW, HW].forEach(x => cables.push([V(x, N1, -28), V(x, N1, 28), 0.02]));
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(cables), std(0x111214, 0.6, 0.3)));

        // ---------- 8. pavimento di servizio in cemento
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LZ), std(0x9fa09c, 0.85));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, CZ);
        targetGroup.add(apron);

        // di sera vetrata e lanterna diventano buie
        registerArenaNightHook(isNight => {
            [[winMat, 0xffffff], [lanMat, 0xe6ebf0]].forEach(([m, c]) => {
                m.color.setHex(c);
                if (isNight) m.color.multiplyScalar(0.08).lerp(new THREE.Color(0x0b1424), 0.4);
            });
        });

        // ---------- 9. pubblico sulle panche, rivolto alla pista
        const outfits = [0x24468f, 0xf8fafc, 0xee1c25, 0x141416, 0x24468f, 0x4b5563, 0xf2c418, 0x0b4ea2, 0x6b7280];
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
        // più gente nelle file basse e al centro, come nelle foto
        fanSpots2.forEach(({ p, face }) => {
            const mid = 1 - Math.min(1, Math.abs(face === -Math.PI / 2 ? p.x : p.z) / 40);
            HIL_STANDS.offer(keep * (0.12 + 0.22 * mid), fan, p.x, p.y, p.z, face);
        });
    }

    registerArenaBuilder('dubnica', buildDubnicaArchitecture);
})();
