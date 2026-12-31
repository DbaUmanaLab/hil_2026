// Palazzetto "samb": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, crowdMembers, mergeBeamGeometry, setupOutdoorNight, ...).
(function () {
    // =====================================================================
    // PATTINODROMO "FLAVIO PANFILI" — SAN BENEDETTO DEL TRONTO (AP), casa dei Pattinatori Sambenedettesi.
    // Impianto ALL'APERTO (in ARENA_FILE_TEX ha outdoor: true): campo in resina azzurro acqua dentro l'anello
    // della pista di velocità in resina rosa-mattone con le corsie bianche, e i due catini azzurri alle curve.
    // Balaustre trasparenti col telaio in tubo scuro, striscioni sulle balaustre di fondo, grandi reti para-palla
    // dietro le porte, ringhiera attorno alla pista e attorno al campo; quattro torri faro a traliccio con la scala
    // a gabbia. Lato est: il prefabbricato basso color crema coi finestroni e le lampade sotto la gronda, coi due
    // gazebo bianchi a pagoda; lato ovest: le tribune in alluminio. Autobloccanti con l'erba nelle fughe, alberi
    // alti, palme e pini attorno. Di sera (setupOutdoorNight): cielo stellato, finestre e fari accesi.
    // Texture in assets/textures/samb/ (tools/generate_samb_textures.py).
    // =====================================================================
    function buildSambArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/samb/';
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
        const std = (color, rough = 0.8, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra || {}));
        const box = (mat, w, h, d, x, y, z, ry = 0) => {
            const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat);
            m.position.set(x, y, z); m.rotation.y = ry; targetGroup.add(m); return m;
        };
        const beams = (list, mat) => targetGroup.add(new THREE.Mesh(mat.userData.surface ? HIL_SURFACES.project(mergeBeamGeometry(list), mat.userData.surface) : mergeBeamGeometry(list), mat));
        const rnd = (a, b) => a + Math.random() * (b - a);

        // ---------- 1. cielo di fine estate sull'Adriatico
        const skyC = document.createElement('canvas');
        skyC.width = 4; skyC.height = 512;
        const sg = skyC.getContext('2d');
        const grad = sg.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0.0, '#3170c4'); grad.addColorStop(0.32, '#68a2dc'); grad.addColorStop(0.47, '#bcd8ee');
        grad.addColorStop(0.5, '#eaf0f2'); grad.addColorStop(0.53, '#d4d0c6'); grad.addColorStop(1.0, '#c0baae');
        sg.fillStyle = grad; sg.fillRect(0, 0, 4, 512);
        const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 16), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
        sky.position.y = -10; sky.renderOrder = -10;
        targetGroup.add(sky);
        const night = { daySky: sky, facades: [], floods: [], lamps: [], dim: [], cone: { radius: 0.45, opacity: 0.55 } };   // torri alte e vicine al campo: coni più stretti

        // ---------- 2. terreno: prato, autobloccanti, anello della pista di velocità e catini azzurri
        const ground = new THREE.Mesh(new THREE.CircleGeometry(270, 48), new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'grass.jpg', { repeat: [120, 120] }), roughness: 1 }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05;
        targetGroup.add(ground);
        night.dim.push(ground.material);
        const pav = new THREE.Mesh(new THREE.PlaneGeometry(96, 150), new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'pavers.jpg', { repeat: [48, 75] }), roughness: 0.95 }));
        pav.rotation.x = -Math.PI / 2; pav.position.set(2, -0.04, 0);
        targetGroup.add(pav);
        night.dim.push(pav.material);
        // stadio = rettangolo con due semicerchi (mezza larghezza a, mezzo rettilineo ls); nel piano x-z
        const LS = 36, A_IN = 22, A_OUT = 28;
        const stadium = (a, ls, path) => {
            const s = path || new THREE.Shape();
            s.moveTo(a, -ls); s.lineTo(a, ls); s.absarc(0, ls, a, 0, Math.PI, false); s.lineTo(-a, -ls); s.absarc(0, -ls, a, Math.PI, Math.PI * 2, false);
            return s;
        };
        const flatShape = (shape, mat, y, uvScale) => {
            const g = new THREE.ShapeGeometry(shape, 24);
            const p = g.attributes.position, uv = g.attributes.uv;
            for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvScale, p.getY(i) / uvScale);
            const m = new THREE.Mesh(g, mat);
            m.rotation.x = -Math.PI / 2; m.position.y = y;
            targetGroup.add(m);
            return m;
        };
        const ring = stadium(A_OUT, LS);
        ring.holes.push(stadium(A_IN, LS, new THREE.Path()));
        flatShape(ring, new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'track.jpg', { wrap: true }), roughness: 0.8 }), -0.025, 4);
        flatShape(stadium(A_IN, LS), new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'field_blue.jpg', { wrap: true }), roughness: 0.7 }), -0.02, 4);
        // corsie bianche della pista di velocità
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xe8e4de });
        [23.5, 25, 26.5].forEach(a => { const s = stadium(a + 0.05, LS); s.holes.push(stadium(a - 0.05, LS, new THREE.Path())); flatShape(s, lineMat, -0.015, 4); });
        // punti lungo il bordo di uno stadio (per ringhiere e recinzioni)
        const stadiumPts = (a, step) => {
            const pts = [];
            for (let z = -LS; z < LS; z += step) pts.push(V(a, 0, z));
            for (let t = 0; t < Math.PI; t += step / a) pts.push(V(a * Math.cos(t), 0, LS + a * Math.sin(t)));
            for (let z = LS; z > -LS; z -= step) pts.push(V(-a, 0, z));
            for (let t = Math.PI; t < Math.PI * 2; t += step / a) pts.push(V(a * Math.cos(t), 0, -LS + a * Math.sin(t)));
            pts.push(pts[0].clone());
            return pts;
        };
        const railing = (pts, h, mat, gapFn) => {
            const list = [];
            pts.forEach((p, i) => {
                if (i === 0 || (gapFn && gapFn(p))) return;
                const a = pts[i - 1];
                list.push([V(a.x, h, a.z), V(p.x, h, p.z), 0.05], [V(a.x, h * 0.5, a.z), V(p.x, h * 0.5, p.z), 0.035], [V(p.x, 0, p.z), V(p.x, h, p.z), 0.05]);
            });
            HIL_TERRACE.rail(targetGroup, list, mat);
        };
        railing(stadiumPts(A_OUT + 0.2, 2.5), 1.1, std(0xdadcde, 0.4, { metalness: 0.5 }));              // attorno alla pista
        railing(stadiumPts(A_IN - 0.1, 2.5), 1.0, std(0x9a9ea2, 0.4, { metalness: 0.5 }), p => p.x > 19 && Math.abs(p.z) < 17);   // attorno al campo (aperta dietro le panchine)

        // ---------- 3. balaustre del campo: telaio in tubo scuro sul pannello trasparente, striscioni di fondo
        const R = cornerRadius + 0.04, hx = rinkWidth / 2 - cornerRadius, hz = rinkLength / 2 - cornerRadius;
        const perim = [];
        const addArc = (cx, cz, a0) => { for (let i = 0; i <= 10; i++) { const a = a0 + (Math.PI / 2) * i / 10; perim.push(V(cx + Math.cos(a) * R, 0, cz + Math.sin(a) * R)); } };
        addArc(hx, hz, 0); addArc(-hx, hz, Math.PI / 2); addArc(-hx, -hz, Math.PI); addArc(hx, -hz, Math.PI * 1.5);
        perim.push(perim[0].clone());
        const curve = new THREE.CatmullRomCurve3(perim, false, 'catmullrom', 0.05);
        const open = p => (p.x > rinkWidth / 2 - 0.5 && Math.abs(p.z) > 3.4 && Math.abs(p.z) < 15.6) || (p.x < -rinkWidth / 2 + 0.5 && Math.abs(p.z) < 7.6);
        const TOP = 1.15, frame = [];
        const nSeg = Math.round(curve.getLength() / 0.5);
        let prev = curve.getPointAt(0);
        for (let i = 1; i <= nSeg; i++) {
            const p = curve.getPointAt(i / nSeg);
            if (!open(p) && !open(prev)) {
                frame.push([V(prev.x, TOP, prev.z), V(p.x, TOP, p.z), 0.06], [V(prev.x, 0.62, prev.z), V(p.x, 0.62, p.z), 0.04], [V(prev.x, 0.06, prev.z), V(p.x, 0.06, p.z), 0.06]);
                if (i % 4 === 0) frame.push([V(p.x, 0, p.z), V(p.x, TOP, p.z), 0.06]);
            }
            prev = p;
        }
        beams(frame, std(0x34363a, 0.45, { metalness: 0.6 }));
        const bannerMats = ['banner_club.jpg', 'banner_city.jpg', 'banner_palme.jpg', 'banner_hockey.jpg'].map(f => new THREE.MeshStandardMaterial({ map: loadFileTexture(T + f), roughness: 0.7, side: THREE.DoubleSide }));
        [-1, 1].forEach(s => [-8.5, 0, 8.5].forEach((x, i) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.95), bannerMats[(i + (s > 0 ? 1 : 0)) % bannerMats.length]);
            m.position.set(x, 0.6, s * (rinkLength / 2 + 0.06)); m.rotation.y = s > 0 ? Math.PI : 0;
            targetGroup.add(m);
        }));

        // ---------- 4. reti para-palla dietro le porte, sui pali, con le ali inclinate
        const netTex = loadFileTexture('assets/textures/kraken_camaiore/net_white.png', { wrap: true });
        const netMat = new THREE.MeshBasicMaterial({ map: netTex, color: 0xcfd2cc, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, depthWrite: false, opacity: 0.6 });
        const NH = 6.2;
        const netPanel = (x0, z0, x1, z1, y0, y1) => {
            const len = Math.hypot(x1 - x0, z1 - z0), h = y1 - y0;
            const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.12, uv.getY(i) * h / 0.12);
            const m = new THREE.Mesh(g, netMat);
            m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
            targetGroup.add(m);
        };
        const poleMat = std(0x8a8e92, 0.4, { metalness: 0.6 });
        [-1, 1].forEach(s => {
            const z = s * (rinkLength / 2 + 0.7);
            netPanel(-15, z, 15, z, TOP, NH);
            netPanel(-15, z, -19, z - s * 3.5, TOP, NH - 1.2);
            netPanel(15, z, 19, z - s * 3.5, TOP, NH - 1.2);
            const pl = [[V(-15, NH, z), V(15, NH, z), 0.03], [V(-15, NH, z), V(-19, NH - 1.2, z - s * 3.5), 0.03], [V(15, NH, z), V(19, NH - 1.2, z - s * 3.5), 0.03]];
            [-15, -7.5, 0, 7.5, 15].forEach(x => pl.push([V(x, 0, z), V(x, NH + 0.2, z), 0.09]));
            [-19, 19].forEach(x => pl.push([V(x, 0, z - s * 3.5), V(x, NH - 1.0, z - s * 3.5), 0.08]));
            beams(pl, poleMat);
        });

        // ---------- 5. torri faro a traliccio con la scala a gabbia e i proiettori
        const latMat = std(0xc0c4c8, 0.4, { metalness: 0.7 });
        const headMat = std(0x2a2c30, 0.5, { metalness: 0.4 });
        const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
        [[-20, -45], [20, -45], [-20, 45], [20, 45]].forEach(([x, z]) => {
            const H = 18, w = 0.7, lat = [];
            const legs = [[-w, -w], [w, -w], [w, w], [-w, w]];
            legs.forEach(([dx, dz]) => lat.push([V(x + dx * 0.6, 0, z + dz * 0.6), V(x + dx * 0.35, H, z + dz * 0.35), 0.07]));
            for (let y = 0; y < H; y += 1.5) {
                const k0 = 0.6 - 0.25 * y / H, k1 = 0.6 - 0.25 * (y + 1.5) / H;
                for (let i = 0; i < 4; i++) {
                    const a = legs[i], b = legs[(i + 1) % 4];
                    lat.push([V(x + a[0] * k0, y, z + a[1] * k0), V(x + b[0] * k1, y + 1.5, z + b[1] * k1), 0.03]);
                    lat.push([V(x + a[0] * k1, y + 1.5, z + a[1] * k1), V(x + b[0] * k1, y + 1.5, z + b[1] * k1), 0.03]);
                }
            }
            // ballatoio in cima e scala a gabbia sul lato esterno
            const out = Math.sign(x) * 0.9;
            for (let y = 2.5; y < H - 1; y += 1.2) lat.push([V(x + out - 0.3, y, z - 0.35), V(x + out + 0.3, y, z - 0.35), 0.025], [V(x + out - 0.3, y, z + 0.35), V(x + out + 0.3, y, z + 0.35), 0.025]);
            lat.push([V(x - 1.3, H, z - 1.3), V(x + 1.3, H, z - 1.3), 0.06], [V(x - 1.3, H, z + 1.3), V(x + 1.3, H, z + 1.3), 0.06], [V(x - 1.3, H, z - 1.3), V(x - 1.3, H, z + 1.3), 0.06], [V(x + 1.3, H, z - 1.3), V(x + 1.3, H, z + 1.3), 0.06]);
            beams(lat, latMat);
            // proiettori puntati verso il campo
            const aim = V(x * 0.15, 0, z * 0.45);
            [-0.8, 0, 0.8].forEach(dx => {
                const g = new THREE.Group();
                g.position.set(x + dx, H + 0.6, z - Math.sign(z) * 1.0);
                g.lookAt(aim);
                const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.25), headMat);
                const l = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.42), lensMat);
                l.position.z = 0.13;
                g.add(b, l);
                targetGroup.add(g);
                g.updateMatrixWorld(true);
                night.floods.push({ pos: l.getWorldPosition(new THREE.Vector3()), aim });
            });
        });

        // ---------- 6. prefabbricato color crema (est) coi finestroni, la gronda con le lampade e i gazebo a pagoda
        const BX = A_OUT + 5.5, BZ0 = -24, BZ1 = 22, BH = 3.4, BD = 7;
        const facTex = loadFileTexture(T + 'building.jpg', { repeat: [(BZ1 - BZ0) / 40, 1] });
        const facMat = new THREE.MeshStandardMaterial({ map: facTex, roughness: 0.85 });
        night.facades.push({ mat: facMat, lights: loadFileTexture(T + 'building_lights.jpg', { repeat: [(BZ1 - BZ0) / 40, 1] }) });
        const plain = std(0xe2d6b8, 0.85);
        const bld = new THREE.Mesh(new THREE.BoxGeometry(BD, BH, BZ1 - BZ0), [plain, facMat, plain, plain, plain, plain]);
        bld.position.set(BX + BD / 2, BH / 2, (BZ0 + BZ1) / 2);
        targetGroup.add(bld);
        box(std(0xd8d8d4, 0.8), BD + 1.6, 0.25, BZ1 - BZ0 + 0.6, BX + BD / 2 - 0.8, BH + 0.12, (BZ0 + BZ1) / 2);   // tetto con la gronda
        for (let z = BZ0 + 3; z < BZ1 - 1; z += 6) {
            box(std(0xf0f0ec, 0.5), 0.5, 0.12, 0.25, BX - 0.9, BH - 0.06, z);
            night.lamps.push(V(BX - 0.9, BH - 0.2, z));
        }
        const tentMat = std(0xf4f4f2, 0.7, { side: THREE.DoubleSide });
        [BZ0 - 3.2, BZ0 - 7.6].forEach(z => {
            const g = new THREE.Group();
            g.position.set(BX + 1.2, 0, z);
            const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 2.2, 4, 1, true), tentMat);
            roof.rotation.y = Math.PI / 4; roof.position.y = 3.6; g.add(roof);
            const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.35, 4, 1, true), tentMat);
            skirt.rotation.y = Math.PI / 4; skirt.position.y = 2.35; g.add(skirt);
            [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]].forEach(([x, zz]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), poleMat); l.position.set(x, 1.25, zz); g.add(l); });
            targetGroup.add(g);
        });

        // ---------- 7. tribune in alluminio (ovest), due blocchi con la ringhiera dietro
        const alu = HIL_SURFACES.material('metal', 0xffffff);
        const TX = -(A_OUT + 2.0), ROWS = 5, STEP_D = 0.75, STEP_H = 0.42;
        const rowsAt = [];
        [[-25, -4], [4, 25]].forEach(([z0, z1]) => {
            const rail = [], legs = [];
            for (let k = 0; k < ROWS; k++) {
                const xf = TX - k * STEP_D, h = 0.45 + k * STEP_H;
                box(alu, STEP_D, 0.06, z1 - z0, xf - STEP_D / 2, h, (z0 + z1) / 2);                   // gradino
                box(alu, 0.04, STEP_H, z1 - z0, xf, h - STEP_H / 2, (z0 + z1) / 2);                  // alzata
                rowsAt.push([xf, h, z0, z1]);
            }
            const xb = TX - ROWS * STEP_D, hb = 0.45 + (ROWS - 1) * STEP_H;
            for (let z = z0; z <= z1 + 0.01; z += 2) { legs.push([V(xb, 0, z), V(xb, hb, z), 0.05], [V(TX, 0, z), V(TX, 0.45, z), 0.05]); rail.push([V(xb, hb, z), V(xb, hb + 1.1, z), 0.05]); }
            rail.push([V(xb, hb + 1.1, z0), V(xb, hb + 1.1, z1), 0.05], [V(xb, hb + 0.55, z0), V(xb, hb + 0.55, z1), 0.035]);
            [z0, z1].forEach(z => rail.push([V(TX, 0.45 + 1.0, z), V(xb, hb + 1.1, z), 0.04]));
            beams(legs, alu);
            HIL_TERRACE.rail(targetGroup, rail, alu);
        });

        // ---------- 8. alberi alti (latifoglie, pini) e palme tutto attorno; lampioni del parco
        const treePos = [];
        for (let i = 0; i < (lowQ ? 10 : 18); i++) treePos.push([rnd(44, 60), rnd(-60, 60)]);       // dietro il prefabbricato
        for (let i = 0; i < (lowQ ? 6 : 10); i++) treePos.push([rnd(-30, 30), rnd(68, 78)]);
        for (let i = 0; i < (lowQ ? 6 : 10); i++) treePos.push([rnd(-30, 30), rnd(-78, -68)]);
        const BL = 6;
        const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.5, 4, 7), std(0x5a4c3e, 0.95), treePos.length);
        const blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 1), std(0x56602e, 0.95, { flatShading: true }), treePos.length * BL);
        let bi = 0;
        treePos.forEach(([x, z], i) => {
            const s = rnd(1.0, 1.6);
            q.setFromEuler(new THREE.Euler(0, rnd(0, 6.3), 0));
            tmpM.compose(V(x, 2 * s, z), q, sc.set(s, s, s)); trunks.setMatrixAt(i, tmpM);
            for (let k = 0; k < BL; k++) {
                const a = k / BL * Math.PI * 2 + rnd(0, 1), bs = s * rnd(0.9, 1.3);
                tmpM.compose(V(x + Math.cos(a) * 2.2 * s, (5.2 + rnd(-0.4, 2.0)) * s, z + Math.sin(a) * 2.2 * s), q, sc.set(bs * 1.2, bs * 0.9, bs * 1.2));
                blobs.setMatrixAt(bi++, tmpM);
            }
        });
        trunks.instanceMatrix.needsUpdate = true; blobs.instanceMatrix.needsUpdate = true;
        targetGroup.add(trunks, blobs);
        night.dim.push(trunks.material, blobs.material);
        // palme lungo il viale dietro le tribune (ovest) e qualcuna a sud
        const palmPos = [];
        for (let z = -60; z <= 60; z += 9) palmPos.push([-44 + rnd(-1.5, 1.5), z + rnd(-2, 2)]);
        [[-20, 62], [20, -66], [-14, -64]].forEach(p => palmPos.push(p));
        const palmTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 1, 8), std(0x7a6650, 0.95), palmPos.length);
        const FR = 9;
        const frond = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 4.2, 4, 1).rotateX(Math.PI / 2).translate(0, 0, 2.1), std(0x3e5a2e, 0.9, { flatShading: true }), palmPos.length * FR);
        let fi = 0;
        palmPos.forEach(([x, z], i) => {
            const h = rnd(7, 10);
            tmpM.compose(V(x, h / 2, z), q.identity(), sc.set(1, h, 1)); palmTrunk.setMatrixAt(i, tmpM);
            for (let k = 0; k < FR; k++) {
                const a = k / FR * Math.PI * 2 + rnd(0, 0.5);
                q.setFromEuler(new THREE.Euler(0.55 + rnd(-0.1, 0.2), a, 0, 'YXZ'));
                tmpM.compose(V(x, h, z), q, sc.set(1, 0.25, 1)); frond.setMatrixAt(fi++, tmpM);
            }
        });
        palmTrunk.instanceMatrix.needsUpdate = true; frond.instanceMatrix.needsUpdate = true;
        targetGroup.add(palmTrunk, frond);
        night.dim.push(palmTrunk.material, frond.material);
        // lampioni del parco
        const galv = std(0xbcc1c5, 0.35, { metalness: 0.75 });
        [[-38, -40], [-38, 0], [-38, 40], [46, -40], [46, 36], [0, 70], [0, -70]].forEach(([x, z]) => {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 5, 8), galv);
            pole.position.set(x, 2.5, z); targetGroup.add(pole);
            const globe = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf6efe0 }));
            globe.position.set(x, 5.1, z); targetGroup.add(globe);
            night.lamps.push(V(x, 5.1, z));
        });

        // ---------- 9. pubblico: seduto in tribuna e in piedi alla ringhiera davanti al prefabbricato
        const outfits = [0xd22630, 0x1b2a5c, 0xf8fafc, 0x141416, 0x2563eb, 0xe5e7eb, 0xfacc15, 0x6b7280];
        const jm = outfits.map(c => std(c, 0.65));
        const pantsM = std(0x1e293b, 0.8), handM = std(0xc99178, 0.6), hairM = std(0x2a1d14, 0.8);
        const fan = (x, y, z, faceAngle, sitting) => {
            const root = new THREE.Group();
            const mt = jm[Math.floor(Math.random() * jm.length)];
            const legH = sitting ? 0.42 : 0.82;
            [-0.11, 0.11].forEach(lz => { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, legH, 7), pantsM); lg.position.set(sitting ? 0.18 : 0, legH / 2, lz); root.add(lg); });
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
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: !sitting });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        rowsAt.forEach(([xf, h, z0, z1], k) => {
            const kk = k % ROWS;
            for (let z = z0 + 0.5; z <= z1 - 0.5; z += 0.6) HIL_STANDS.offer(keep * (0.5 - kk * 0.06), fan, xf - 0.25, h, z, 0, true);
        });
        for (let z = -22; z <= 20; z += 0.8) HIL_STANDS.offer(keep * 0.25, fan, A_OUT + 0.9 + Math.random() * 0.6, 0, z, Math.PI, false);

        // ---------- 10. sostegni del tabellone, dietro la rete nord
        beams([[V(-1.8, 0, -40.75), V(-1.8, 5.6, -40.75), 0.07], [V(1.8, 0, -40.75), V(1.8, 5.6, -40.75), 0.07]], galv);

        // ---------- 11. di sera: cielo stellato, finestre del prefabbricato, torri faro e lampioni accesi
        setupOutdoorNight(targetGroup, night);
    }

    registerArenaBuilder('samb', buildSambArchitecture);
})();
