// Palazzetto "milano": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, arenaSwayItems, CIT_TEX, ...).
(function () {
    // =====================================================================
    // QUANTA CLUB ARENA (MILANO) — pallone pressostatico con testate a cupola,
    // lampade appese a cavi a festone, tribuna rialzata alle spalle delle panchine,
    // gradinata bassa sul lato opposto con gli stendardi degli scudetti HCM.
    // Texture in assets/textures/milano/ (tools/generate_milano_textures.py).
    // =====================================================================
    function buildQuantaClubArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/milano/';
        const CX = 0, A = 31, B = 15, HL = 37, C = 7.5;
        const tmpM = new THREE.Matrix4();
        const domeY = x => B * Math.sqrt(Math.max(0, 1 - ((x - CX) / A) ** 2));
        const capZ = (x, y) => HL + C * Math.sqrt(Math.max(0, 1 - ((x - CX) / A) ** 2 - (y / B) ** 2));

        const membraneMat = new THREE.MeshStandardMaterial({
            map: loadFileTexture(T + 'membrane.jpg', { wrap: true }),
            normalMap: loadFileTexture(T + 'membrane_n.jpg', { wrap: true }),
            normalScale: new THREE.Vector2(0.5, 0.5),
            color: 0xcdd2d8, emissive: 0xbfc5ce, emissiveMap: loadFileTexture(T + 'membrane.jpg', { wrap: true }), emissiveIntensity: 0.22,
            roughness: 0.92, side: THREE.DoubleSide
        });
        const cableMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6, metalness: 0.4 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.7, metalness: 0.3 });

        // ---------- 1. volta del pallone (tratto rettilineo)
        // i cavi stringono il telo, che fra l'uno e l'altro si gonfia; saldature e grinze: src/graphics/Roof3D.js
        const CABLE = 9.25, PINCH = 0.32, capMat = membraneMat.clone();
        HIL_ROOF.fabric(membraneMat, { scale: [8, 7.4], bay: CABLE, pan: CABLE / 4, force: 0.75 });
        HIL_ROOF.fabric(capMat, { scale: [62, 20], pan: 62 / 24 });
        const nTh = lowQ ? 36 : 64, nZ = lowQ ? 16 : 64;
        const pos = [], uv = [], idx = [];
        for (let j = 0; j <= nZ; j++) {
            const z = -HL + 2 * HL * j / nZ;
            for (let i = 0; i <= nTh; i++) {
                const th = Math.PI * i / nTh;
                const puff = PINCH * (Math.sqrt(Math.abs(Math.sin(Math.PI * (z + HL) / CABLE))) - 1);
                pos.push(CX + (A + puff) * Math.cos(th), (B + puff) * Math.sin(th), z);
                uv.push((z + HL) / 8, i / nTh * 10);
            }
        }
        for (let j = 0; j < nZ; j++) for (let i = 0; i < nTh; i++) {
            const a = j * (nTh + 1) + i, b = a + nTh + 1;
            idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
        const vault = new THREE.BufferGeometry();
        vault.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        vault.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        vault.setIndex(idx);
        vault.computeVertexNormals();
        targetGroup.add(new THREE.Mesh(vault, membraneMat));

        // ---------- 2. testate a cupola (mezzi ellissoidi)
        [-1, 1].forEach(dir => {
            const cap = new THREE.Mesh(new THREE.SphereGeometry(1, lowQ ? 24 : 40, lowQ ? 10 : 18, dir > 0 ? 0 : Math.PI, Math.PI, 0, Math.PI / 2), capMat);
            cap.scale.set(A - PINCH, B - PINCH, C);
            cap.position.set(CX, 0, dir * HL);
            targetGroup.add(cap);
        });

        // ---------- 3. cavi di rinforzo sul telo (archi trasversali)
        if (!lowQ) {
            for (let z = -HL; z <= HL; z += 9.25) {
                const pts = [];
                for (let i = 0; i <= 32; i++) { const th = Math.PI * i / 32; pts.push(new THREE.Vector3(CX + (A - PINCH - 0.05) * Math.cos(th), (B - PINCH - 0.05) * Math.sin(th), z)); }
                targetGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.035, 5, false), cableMat));
            }
        }

        // ---------- 4. lampade appese a cavi a festone
        const lampXs = [-18, -9, 0, 9, 18];
        const lampZs = [];
        for (let z = -28.875; z <= 28.9; z += 8.25) lampZs.push(z);
        const lampCount = lampXs.length * lampZs.length;
        const housings = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 0.26, 12), darkMat, lampCount);
        const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff6dc }), lampCount);
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        let li = 0;
        lampXs.forEach(x => {
            const hang = domeY(x) - 1.3;
            // cavo che scende a festone tra una lampada e l'altra
            const pts = [];
            for (let z = -HL; z <= HL + 0.01; z += 0.75) {
                const near = lampZs.reduce((b, lz) => Math.abs(lz - z) < Math.abs(b - z) ? lz : b, lampZs[0]);
                const k = Math.min(1, Math.abs(z - near) / 4.1);
                pts.push(new THREE.Vector3(x, hang + 0.15 - Math.sin(k * Math.PI) * 0.9 + (z < lampZs[0] || z > lampZs[lampZs.length - 1] ? 1.6 * Math.min(1, Math.abs(z - near) / 4) : 0), z));
            }
            targetGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.025, 4, false), cableMat));
            lampZs.forEach(z => {
                tmpM.makeTranslation(x, hang, z); housings.setMatrixAt(li, tmpM);
                tmpM.makeTranslation(x, hang - 0.12, z); bulbs.setMatrixAt(li, tmpM);
                if (!lowQ) {
                    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1d0, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
                    spr.scale.set(2.8, 2.8, 1);
                    spr.position.set(x, hang - 0.25, z);
                    targetGroup.add(spr);
                }
                li++;
            });
        });
        housings.instanceMatrix.needsUpdate = true;
        bulbs.instanceMatrix.needsUpdate = true;
        targetGroup.add(housings, bulbs);

        // ---------- 5. tribuna rialzata sul lato lungo opposto alle panchine (lato -x), dietro il tavolo cronometristi
        const concreteMat = HIL_SURFACES.material('concrete', 0x8d8f93);
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.7 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.3 });
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const TRIB_Z0 = -16.5, TRIB_Z1 = 16.5, TRIB_LEN = TRIB_Z1 - TRIB_Z0;
        const rowsX = [-22.4, -23.55, -24.7, -25.85, -27.0];
        rowsX.forEach((rx, r) => {
            const ry = 1.55 + r * 0.55;
            const step = new THREE.Mesh(HIL_SURFACES.geo(1.15, ry, TRIB_LEN, concreteMat), concreteMat);
            step.position.set(rx, ry / 2, 0);
            step.receiveShadow = preset.shadows;
            targetGroup.add(step);
        });
        HIL_TERRACE.bench(targetGroup, rowsX.map((rx, r) => ({ at: rx - 0.15, y: 1.55 + r * 0.55, top: 0.38, v0: TRIB_Z0 + 0.2, v1: TRIB_Z1 - 0.2, mat: seatMat })));
        HIL_TERRACE.steps(targetGroup, { front: -21.825, y: 1.55, d: 1.15, rise: 0.55, n: 5, v0: TRIB_Z0, v1: TRIB_Z1 });
        const tRail = [[V(-21.85, 2.6, TRIB_Z0), V(-21.85, 2.6, TRIB_Z1), 0.06]];
        for (let z = TRIB_Z0; z <= TRIB_Z1 + 0.01; z += 2.2) tRail.push([V(-21.85, 1.55, z), V(-21.85, 2.6, z), 0.05]);
        HIL_TERRACE.rail(targetGroup, tRail, railMat);
        // scale laterali
        [TRIB_Z0 - 0.9, TRIB_Z1 + 0.9].forEach(z => {
            for (let r = 0; r < 5; r++) {
                const st = new THREE.Mesh(HIL_SURFACES.geo(1.15, 1.55 + r * 0.55, 1.6, concreteMat), concreteMat);
                st.position.set(rowsX[r], (1.55 + r * 0.55) / 2, z);
                targetGroup.add(st);
            }
        });

        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        const fanStyles = [0xc8102e, 0xf8fafc, 0x14235a, 0x1f2937, 0xc8102e, 0x2563eb];
        const pantsMatF = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handMatF = new THREE.MeshStandardMaterial({ color: 0xe6b9a2, roughness: 0.6 });
        const hairMatF = new THREE.MeshStandardMaterial({ color: 0x1c1410, roughness: 0.8 });
        const jacketMats = fanStyles.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const addFan = (fx, fy, fz, rotY) => {
                const fan = new THREE.Group();
                [-0.11, 0.11].forEach(lz => {
                    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.36, 7), pantsMatF);
                    thigh.rotation.z = Math.PI / 2; thigh.position.set(0.14, 0.36, lz);
                    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.38, 7), pantsMatF);
                    calf.position.set(0.3, 0.19, lz);
                    fan.add(thigh, calf);
                });
                const bodyPivot = new THREE.Group();
                bodyPivot.position.set(-0.04, 0.38, 0);
                fan.add(bodyPivot);
                const jm = jacketMats[Math.floor(Math.random() * jacketMats.length)];
                const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.54, 10), jm);
                torso.position.y = 0.27;
                bodyPivot.add(torso);
                const headGroup = new THREE.Group();
                headGroup.position.y = 0.68;
                const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), getCrowdHeadPlaceholderMaterial());
                const hair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMatF);
                hair.position.x = -0.015;
                headGroup.add(head, hair);
                bodyPivot.add(headGroup);
                const mkArm = sz => {
                    const ap = new THREE.Group();
                    ap.position.set(0, 0.48, sz);
                    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 7), jm);
                    sl.position.y = -0.21;
                    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.05, 7, 7), handMatF);
                    hd.position.y = -0.44;
                    ap.add(sl, hd);
                    bodyPivot.add(ap);
                    return ap;
                };
                const leftArmPivot = mkArm(-0.24), rightArmPivot = mkArm(0.24);
                fan.position.set(fx, fy, fz);
                fan.rotation.y = rotY;
                const childLift = maybeMakeCrowdChild(fan, headGroup, true);
                targetGroup.add(fan);
                crowdMembers.push({ mesh: fan, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: fy + childLift, phase: Math.random() * Math.PI * 2, standing: false });
        };
        rowsX.forEach((rx, r) => {
            const ry = 1.55 + r * 0.55;
            for (let z = TRIB_Z0 + 0.6; z <= TRIB_Z1 - 0.6; z += 0.95) {
                HIL_STANDS.offer(keep, addFan, rx - 0.12, ry, z + (Math.random() - 0.5) * 0.25, -Math.atan2(z, 22) * 0.3);   // guardano la pista (+x)
            }
        });

        // ---------- 5b. curva dietro la porta nord, dalla foto: gradinata di tubi e assi dal retro della porta all'angolo delle
        // panchine, container col tabellone sul tetto nell'angolo opposto (pezzi di tools/generate_milano3d.py)
        const at = (x, y, z, ry = 0, sx = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, 1, 1));
        const CURVA_X0 = -11.2, BAYS = 11, BAY = 2.4, CURVA_X1 = CURVA_X0 + BAYS * BAY, CURVA_Z = -37.0, RISE = 0.34, TREAD = 0.86, ROWS = 6, BACK_Z = CURVA_Z - ROWS * TREAD, TOP_Y = RISE * ROWS;
        HIL_FITTINGS.place(targetGroup, 'mi_gradinata', Array.from({ length: BAYS }, (_, i) => at(CURVA_X0 + (i + 0.5) * BAY, 0, CURVA_Z)), { cell: 8, near: 17, cast: true });
        HIL_FITTINGS.place(targetGroup, 'mi_cavalletto', [at(CURVA_X1, 0, CURVA_Z)], { near: 17, cast: true });
        HIL_FITTINGS.place(targetGroup, 'mi_fianco', [at(CURVA_X0 - 0.04, 0, CURVA_Z), at(CURVA_X1 + 0.04, 0, CURVA_Z)], { cell: 8, near: 17, cast: true });
        const teli = [[-7.5, -5.1], [0.7, 3.1], [9.6, 14.2]];        // in cima nessuno siede davanti agli striscioni
        for (let r = 0; r < ROWS; r++) for (let x = CURVA_X0 + 0.5; x <= CURVA_X1 - 0.4; x += 0.9) {
            if (r >= ROWS - 2 && teli.some(([a, b], i) => x > a && x < b && (i === 2 || r === ROWS - 1))) continue;
            HIL_STANDS.offer(keep * 0.7, addFan, x + (Math.random() - 0.5) * 0.2, RISE * (r + 1) + 0.03, CURVA_Z - r * TREAD - 0.66, -Math.PI / 2 + Math.atan2(x, 30) * 0.4);   // guardano la pista (+z)
        }
        // container, casse acustiche ai lati del tabellone e ingresso ad arco alle sue spalle
        const BOX_X = -15.3, BOX_Z = -38.9;
        HIL_FITTINGS.place(targetGroup, 'mi_container', [at(BOX_X, 0, BOX_Z)], { near: 20, cast: true });
        HIL_FITTINGS.place(targetGroup, 'mi_cassa', [at(-19.72, 2.86, BOX_Z + 0.75, -0.12), at(-12.62, 2.69, BOX_Z + 0.75, 0.15)], { near: 14 });

        // ---------- 6. stendardi degli scudetti HCM sopra la gradinata opposta (lato -x)
        const atlas = loadFileTexture(T + 'pennants.png');
        const penMat = new THREE.MeshStandardMaterial({ map: atlas, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, roughness: 0.85, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.2 });
        const N_ATLAS = 16;
        const penCable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 52, 4), cableMat);
        penCable.rotation.x = Math.PI / 2;
        penCable.position.set(22.3, 5.6, 0);
        targetGroup.add(penCable);
        let pi = 0;
        for (let z = -25; z <= 25.01; z += 1.62, pi++) {
            const g = new THREE.PlaneGeometry(0.82, 2.05);
            const cell = pi % N_ATLAS, uvA = g.attributes.uv;
            for (let k = 0; k < uvA.count; k++) uvA.setX(k, (cell + uvA.getX(k)) / N_ATLAS);
            const pivot = new THREE.Group();
            pivot.position.set(22.3, 5.55, z);
            const pen = new THREE.Mesh(g, penMat);
            pen.rotation.y = -Math.PI / 2;
            pen.position.y = -1.03;
            pivot.add(pen);
            targetGroup.add(pivot);
            arenaSwayItems.push({ obj: pivot, amp: 0.03, speed: 0.7 + Math.random() * 0.4, phase: Math.random() * 6 });
        }

        // ---------- 7. striscioni, aperture ad arco e bandiere
        const bannerMats = {};
        const bMat = file => {
            if (!bannerMats[file]) {
                const tex = loadFileTexture(T + file);
                bannerMats[file] = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.2, roughness: 0.85, side: THREE.DoubleSide });
            }
            return bannerMats[file];
        };
        const um1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.75), bMat('umberto.jpg'));
        um1.position.set(-4.6, 6.75, -(Math.min(capZ(-11.6, 7.6), capZ(2.4, 7.6)) - 0.3));
        um1.rotation.z = -0.02;
        targetGroup.add(um1);
        // teli legati alla ringhiera in cima alla gradinata, nell'ordine della foto
        [['flag_rossonera.jpg', -9.7, 1.9, 1.1, 0.04], ['banner_giocatore.jpg', -6.3, 2.1, 1.25, -0.02], ['flag_bluerossa.jpg', -2.6, 1.7, 1.15], ['flag_italia.jpg', 1.9, 2.0, 1.25, 0.01], ['flag_blurossa.jpg', 6.6, 3.0, 1.3], ['banner_michela.jpg', 11.9, 4.0, 1.3, -0.015]].forEach(([f, x, w, h, tilt]) => {
            const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bMat(f));
            fl.position.set(x, TOP_Y + 1.28 - h / 2, BACK_Z + 0.07);
            fl.rotation.z = tilt || 0;
            targetGroup.add(fl);
        });
        // bandiera blu a punta all'angolo della gradinata
        const blu = new THREE.Shape(); blu.moveTo(0, 0); blu.lineTo(0.95, 0); blu.lineTo(0.62, 0.9); blu.lineTo(0.08, 2.0); blu.lineTo(0, 0);
        const bluFlag = new THREE.Mesh(new THREE.ShapeGeometry(blu), new THREE.MeshStandardMaterial({ color: 0x2746a8, roughness: 0.9, side: THREE.DoubleSide }));
        bluFlag.position.set(CURVA_X0 - 0.3, TOP_Y - 0.1, BACK_Z + 0.5);
        targetGroup.add(bluFlag);
        const cv = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.25), bMat('curva.jpg'));
        cv.position.set(-12.5, 2.9, Math.min(capZ(-17.5, 3.55), capZ(-7.5, 3.55)) - 0.3);
        cv.rotation.y = Math.PI;
        targetGroup.add(cv);
        [['banner_lauretana.jpg', -28], ['banner_joma.jpg', 28]].forEach(([f, z]) => {
            const b = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), bMat(f));
            b.position.set(22.3, 4.0, z);
            b.rotation.y = -Math.PI / 2;
            targetGroup.add(b);
        });
        // due aperture ad arco nella testata sud (ingressi), con luce di emergenza
        const archShape = new THREE.Shape();
        archShape.moveTo(-1.5, 0); archShape.lineTo(-1.5, 1.8); archShape.absarc(0, 1.8, 1.5, Math.PI, 0, true); archShape.lineTo(1.5, 0); archShape.lineTo(-1.5, 0);
        const archGeo = new THREE.ShapeGeometry(archShape, 16);
        const archMat = new THREE.MeshBasicMaterial({ color: 0x2c2f34 });
        [-11, 11].forEach(x => {
            const z = capZ(x, 1.6) - 0.12;
            const arch = new THREE.Mesh(archGeo, archMat);
            arch.position.set(x, 0, z);
            arch.rotation.y = Math.PI;
            targetGroup.add(arch);
            HIL_DOORS.add(targetGroup, { x, z: z - 0.01, ry: Math.PI, w: 2.4, sign: false });
        });
        // e una nella testata della curva, a sinistra del container
        const archN = new THREE.Mesh(archGeo, archMat), archZ = -(Math.min(capZ(-22.9, 1.8), capZ(-21.3, 3.3)) - 0.25);
        archN.position.set(-21.3, 0, archZ);
        targetGroup.add(archN);
        HIL_DOORS.add(targetGroup, { x: -21.3, z: archZ + 0.01, ry: 0, w: 2.4, sign: false });
        // bandiere agli angoli della tribuna
        const hangFlag = (file, x, y, z, rotY) => {
            const pivot = new THREE.Group();
            pivot.position.set(x, y, z);
            const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), bMat(file));
            fm.position.y = -0.8;
            fm.rotation.y = rotY;
            pivot.add(fm);
            targetGroup.add(pivot);
            arenaSwayItems.push({ obj: pivot, amp: 0.04, speed: 0.8, phase: Math.random() * 6 });
        };
        hangFlag('flag_italia.jpg', -26.6, 6.4, -12, Math.PI / 2);
        hangFlag('flag_hcm.jpg', -26.6, 6.4, -2, Math.PI / 2);
        hangFlag('flag_hcm.jpg', -26.6, 6.4, 14, Math.PI / 2);
        hangFlag('flag_italia.jpg', 22.22, 5.4, 30.5, -Math.PI / 2);

        // ---------- 8. reti di protezione dietro le porte (lasciando libero il tabellone)
        const netTex = loadFileTexture(CIT_TEX + 'netting.png', { repeat: [12.5 / 0.12, 3.5 / 0.12] });
        const netMatProt = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, opacity: 0.55 });
        [-11.75, 11.75].forEach(nx => {
            const net = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 3.5), netMatProt);
            net.position.set(nx, 4.2, 36.32);
            targetGroup.add(net);
        });
        // curva: una rete sola davanti alla gradinata, dal container al palo nell'angolo, appesa a funicelle bianche che scendono
        // dal telo; fra l'una e l'altra il bordo cade a festone e al palo la rete si raccoglie in un fascio
        const NR = 7.95, NC = [rinkWidth / 2 - cornerRadius, -rinkLength / 2 + cornerRadius], NX0 = -11.9, NSTR = NC[0] - NX0, NARC = NR * 0.86, NLEN = NSTR + NARC, HOOK = 2.45;
        const netAt = u => u < NSTR ? [NX0 + u, NC[1] - NR] : [NC[0] + NR * Math.sin((u - NSTR) / NR), NC[1] - NR * Math.cos((u - NSTR) / NR)];
        const hooks = []; for (let u = 0.1; u < NLEN - 0.6; u += HOOK) hooks.push(u); hooks.push(NLEN);
        const hookY = i => 4.55 + 0.16 * Math.sin(i * 2.3);
        const netTop = u => { let i = 0; while (i < hooks.length - 2 && hooks[i + 1] < u) i++; const k = Math.min(1, Math.max(0, (u - hooks[i]) / (hooks[i + 1] - hooks[i]))); return hookY(i) * (1 - k) + hookY(i + 1) * k - (0.34 + 0.12 * Math.sin(i * 4.1)) * Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2)); };
        const nN = lowQ ? 70 : 170, nV = lowQ ? 3 : 8, nPos = [], nUv = [], nIdx = [];
        for (let i = 0; i <= nN; i++) {
            const u = NLEN * i / nN, [x, z] = netAt(u), top = netTop(u), nx = u < NSTR ? 0 : Math.sin((u - NSTR) / NR), nz = u < NSTR ? -1 : -Math.cos((u - NSTR) / NR);
            for (let j = 0; j <= nV; j++) { const y = 1.15 + (top - 1.15) * j / nV, b = 0.09 * Math.sin(u * 1.35) * Math.sin(Math.PI * j / nV) + 0.03 * Math.sin(u * 5.1 + j); nPos.push(x + nx * b, y, z + nz * b); nUv.push(u / 12.5, y / 3.5); }
        }
        for (let i = 0; i < nN; i++) for (let j = 0; j < nV; j++) { const a = i * (nV + 1) + j, b = a + nV + 1; nIdx.push(a, b, a + 1, b, b + 1, a + 1); }
        const nGeo = new THREE.BufferGeometry();
        nGeo.setAttribute('position', new THREE.Float32BufferAttribute(nPos, 3)); nGeo.setAttribute('uv', new THREE.Float32BufferAttribute(nUv, 2)); nGeo.setIndex(nIdx); nGeo.computeVertexNormals();
        // maglia chiara, più un velo leggero: da lontano le maglie non si distinguono ma la rete si vede, come nella foto
        [new THREE.MeshBasicMaterial({ map: netTex, color: 0xd9cdb2, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.6 }), new THREE.MeshStandardMaterial({ color: 0xcfc4ab, roughness: 1, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.17 })].forEach((m, i) => {
            const n = new THREE.Mesh(nGeo, m); n.userData.cloth = false; n.renderOrder = 2 + i; targetGroup.add(n);
        });
        const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.9 }), rope = (pts, r, mat, n) => targetGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 4, false), mat));
        rope(Array.from({ length: nN + 1 }, (_, i) => { const u = NLEN * i / nN, [x, z] = netAt(u); return V(x, netTop(u), z); }), 0.014, ropeMat, nN);
        hooks.forEach((u, i) => { const [x, z] = netAt(u), q = (i % 3 - 1) * 0.9, tx = x + q, tz = z + 1.6; rope([V(x, hookY(i), z), V(tx, domeY(tx) - 0.3, tz)], 0.011, ropeMat, 1); });
        // cavo nero a festoni sul telo, sotto lo striscione
        const fest = []; for (let x = -26.35; x <= 26.36; x += 0.25) { const k = ((x + 26.35) % 3.1) / 3.1, y = 5.55 - 0.42 * Math.sin(Math.PI * k); fest.push(V(x, y, -(capZ(x, y) - 0.34))); }
        rope(fest, 0.026, cableMat, fest.length * 2);
        const [px, pz] = netAt(NLEN), out = Math.atan2(px - NC[0], pz - NC[1]), P_ = (piece, r) => HIL_FITTINGS.place(targetGroup, piece, [at(NC[0] + Math.sin(out) * r, 0, NC[1] + Math.cos(out) * r, out + Math.PI)], { near: 16, cast: true });
        P_('mi_palo', NR + 0.42); P_('mi_rete', NR);

        // ---------- 9. pavimento di servizio tra balaustre e tribune (gomma scura)
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(2 * A, 2 * (HL + C)), HIL_WALLS.floor(0x3d4148, 0.95));
        apron.rotation.x = -Math.PI / 2;
        apron.position.set(CX, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 10. Rino, la mascotte: in piedi a bordo pista dietro la balaustra, lato tribuna
        buildRinoMascot(targetGroup, preset);
    }

    // =====================================================================
    // RINO — la mascotte dell'HC Milano: modello di Tripo dalle foto (src/game/people3d/mascot_1.js, colori fissi).
    // I dati si caricano solo qui, col palazzetto. Guarda verso la pista (+x).
    // Si registra in arenaMascot: index.html lo inquadra all'inizio di ogni partita.
    // =====================================================================
    function buildRinoMascot(targetGroup, preset) {
        const API = window.HIL_PEOPLE3D;
        if (!API) return;
        if (API.data('mascot_1')) { placeRino(targetGroup, preset); return; }
        const tag = document.createElement('script');
        tag.src = 'src/game/people3d/mascot_1.js';
        tag.onload = () => {
            let top = targetGroup;
            while (top.parent) top = top.parent;
            if (top === scene) placeRino(targetGroup, preset);      // intanto si può aver cambiato palazzetto
        };
        tag.onerror = () => console.warn('[milano] mascotte non caricata');
        document.head.appendChild(tag);
    }
    function placeRino(targetGroup, preset) {
        const p = window.HIL_PEOPLE3D.create({ model: 'mascot_1', lod: 'hi' }), P = p.pivots, D = p.data, rino = p.root;
        const rest = j => D.rest[D.joints.indexOf(j)], thigh = -rest('kneeL')[1], shin = -rest('skateL')[1];
        Object.values(p.meshes).forEach(m => { m.castShadow = m.receiveShadow = !!preset.shadows; });
        // a bordo pista, tra la balaustra e la tribuna, all'altezza della linea blu
        rino.rotation.y = -Math.PI / 2;                        // davanti è -z
        rino.position.set(-19.7, 0, 11.5);
        if (window.HIL_CONTACT) window.HIL_CONTACT.person(rino, false);
        targetGroup.add(rino);
        const headGroup = new THREE.Object3D();                // centro della testa: lo inquadra index.html
        headGroup.position.set(0, 0.2, 0);
        P.head.add(headGroup);

        const at = new THREE.Vector3(), mix = (a, b, k) => a + (b - a) * k;
        // gambe piegate di bend (radianti alla coscia), pattini a terra e piatti
        const legs = (bend, open) => {
            const drop = (thigh + shin) * (1 - Math.cos(bend) * Math.cos(open));
            [['L', -1], ['R', 1]].forEach(([s, g]) => {
                P['leg' + s].rotation.set(bend, 0, g * open);
                P['knee' + s].rotation.set(-2 * bend, 0, 0);
                P['skate' + s].rotation.set(bend, 0, -g * open);
                P['leg' + s].position.y = rest('leg' + s)[1] - drop;
            });
            P.hip.position.y = rest('hip')[1] - drop;
        };
        let lod = 'hi', waveBlend = 0;
        arenaMascot = {
            name: 'Rino',
            clubId: 'milano',
            mesh: rino,
            headGroup,
            waving: false,
            update(t, dt) {
                const d = camera.position.distanceTo(rino.getWorldPosition(at)), want = d < (lod === 'hi' ? 13 : 11) ? 'hi' : 'lo';
                if (want !== lod && p.setLod(want) !== false) lod = want;
                waveBlend += ((this.waving ? 1 : 0) - waveBlend) * Math.min(1, dt * 6);
                const k = waveBlend, idle = Math.sin(t * 1.6), w = Math.sin(t * 7), hop = Math.abs(Math.sin(t * 3.5));
                rino.rotation.y = -Math.PI / 2 - 0.75 * k;     // saluta girato verso l'obiettivo, che gli sta di fianco
                legs(mix(0.06 + idle * 0.01, 0.10 + hop * 0.12, k), 0.05);
                P.body.rotation.set(mix(0.01 + idle * 0.012, 0.02, k), 0, w * 0.03 * k);
                P.head.rotation.set(0.02 * k, Math.sin(t * 0.8) * 0.25 * (1 - k) + 0.12 * k, w * 0.05 * k);
                // a riposo braccia lungo i fianchi; quando saluta il destro va su e sventola
                P.armR.rotation.set(0.02 * (1 - k), 0, mix(0.2 + idle * 0.015, 2.15 + w * 0.1, k));
                P.elbowR.rotation.set(0.25 * (1 - k), 0, (0.35 + w * 0.3) * k);
                P.armL.rotation.set(mix(0.02, 0.15, k), 0, -mix(0.2 + idle * 0.015, 0.45, k));
                P.elbowL.rotation.set(mix(0.25, 0.5, k), 0, 0);
            }
        };
        arenaMascot.update(0, 0);
    }

    registerArenaBuilder('milano', buildQuantaClubArchitecture);
})();
