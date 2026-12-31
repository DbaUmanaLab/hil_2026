// Palazzetto "beroun": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, crowdMembers, mergeBeamGeometry, crowdAttendanceScale, ...).
(function () {
    // =====================================================================
    // ZIMNÍ STADION BEROUN (Repubblica Ceca), casa dell'IHC Berounští Medvědi. Ex stadio del ghiaccio: grande
    // copertura ad arco ribassato sulle travi reticolari color ocra (una ogni 6 m), con gli arcarecci lungo la sala
    // e il sottotetto in lamiera grecata blu scuro; decine di plafoniere LED in file sotto le travi. Ai due lati
    // lunghi le tribune a gradoni con le panche di legno, a settori marroni e verdi separati dalle scale, sopra il
    // corridoio col muretto; in alto, sulle pareti, le finestre a nastro. Testate con il blocco degli uffici chiaro
    // e le sue finestre, l'insegna rossa a LED e gli striscioni del club e della lega. Pavimento a piastrelle
    // modulari grigie con la zona centrale azzurra; balaustre bianche col piede giallo e i vetri (quelli di serie).
    // Altezze: pareti 11 m, colmo dell'arco 20 m: sopra la pista travi e plafoniere stanno oltre i 17 m, sopra le
    // telecamere broadcast (11,6 m) e dall'alto (fino a 15 m).
    // Texture in assets/textures/beroun/ (tools/generate_beroun_textures.py).
    // =====================================================================
    function buildBerounArchitecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/beroun/';
        const XW = -33, XE = 33, ZL = 44;
        const LX = XE - XW, LEN = 2 * ZL;
        const EAVE = 11, RISE = 9;                    // colmo a 20 m: travi e plafoniere sopra le telecamere (top: fino a 15 m)
        const R = ((LX / 2) * (LX / 2) + RISE * RISE) / (2 * RISE), YC = EAVE + RISE - R;
        const roofY = x => YC + Math.sqrt(R * R - x * x);                  // intradosso dell'arco
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const tmpM = new THREE.Matrix4();
        const std = (c, r, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o || {}));
        const tex = (f, rep) => loadFileTexture(T + f, rep ? { repeat: rep } : {});
        const flat = (w, h, mat, x, y, z, ry, parent) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
            m.position.set(x, y, z); m.rotation.y = ry || 0;
            (parent || targetGroup).add(m); return m;
        };
        const box = (w, h, d, mat, x, y, z, parent) => {
            const m = new THREE.Mesh(HIL_SURFACES.geo(w, h, d, mat), mat);
            m.position.set(x, y, z); (parent || targetGroup).add(m); return m;
        };
        const lit = (t, k) => new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k || 0.12, roughness: 0.8, side: THREE.DoubleSide });
        const winLit = (t, k) => { const m = lit(t, k); m.userData.sunWindow = true; return m; };   // il sole entra di qui
        const ochre = std(0xc8962a, 0.55, { metalness: 0.35 });
        const darkWall = w => new THREE.MeshStandardMaterial({ map: tex('wall_dark.jpg', [w / 4, EAVE / 4]), roughness: 0.85, side: THREE.DoubleSide });
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: EAVE + RISE - 0.6 };

        // ---------- 1. pavimento attorno alla pista (cemento grigio dell'ex stadio del ghiaccio)
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(LX, LEN), HIL_WALLS.floor(0x85888c, 0.7));
        apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.01, 0);
        targetGroup.add(apron);

        // ---------- 2. pareti lunghe: pannelli scuri e finestre a nastro in alto
        const winMat = winLit(loadFileTexture(T + 'windows.jpg', { repeat: [LEN / 8, 1] }), 0.55);
        [[XE, -Math.PI / 2], [XW, Math.PI / 2]].forEach(([x, ry]) => {
            flat(LEN, EAVE, darkWall(LEN), x, EAVE / 2, 0, ry);
            flat(LEN - 4, 2.2, winMat, x - Math.sign(x) * 0.03, 8.4, 0, ry);
        });

        // ---------- 3. testate: profilo dell'arco, blocco degli uffici, insegna LED, striscioni
        const gable = new THREE.Shape();
        gable.moveTo(XW, 0); gable.lineTo(XE, 0); gable.lineTo(XE, EAVE);
        for (let i = 1; i <= 24; i++) { const x = XE - (i / 24) * LX; gable.lineTo(x, roofY(x)); }
        gable.lineTo(XW, 0);
        const gableGeo = new THREE.ShapeGeometry(gable);
        const gp = gableGeo.attributes.position, gu = gableGeo.attributes.uv;
        for (let i = 0; i < gp.count; i++) gu.setXY(i, gp.getX(i) / 4, gp.getY(i) / 4);
        const gableMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'wall_dark.jpg', { wrap: true }), roughness: 0.85, side: THREE.DoubleSide });
        const officeMat = new THREE.MeshStandardMaterial({ map: tex('office.jpg'), roughness: 0.8 });
        [-ZL, ZL].forEach(z => {
            const g = new THREE.Mesh(gableGeo, gableMat); g.position.z = z; targetGroup.add(g);
            const dz = z < 0 ? 0.05 : -0.05, ry = z < 0 ? 0 : Math.PI;
            box(24, 8, 1.2, officeMat, 0, 4, z + dz * 12);                                 // blocco degli uffici
            box(24.4, 0.3, 1.6, std(0x9a968c, 0.7), 0, 8.15, z + dz * 12);
            flat(50, 1.6, winMat, 0, EAVE + 0.4, z + dz * 1.5, ry);                        // finestre alte della testata (dentro l'arco)
        });
        flat(4.4, 1.1, lit(tex('led_sign.jpg'), 0.9), 8.5, 9.0, -ZL + 0.12, 0);
        flat(7.0, 4.0, lit(tex('banner_club.jpg'), 0.12), 0, 13.6, ZL - 0.12, Math.PI);
        flat(3.4, 2.4, lit(tex('banner_league.jpg'), 0.12), 14, 14.2, -ZL + 4, 0);

        // ---------- 4. copertura: arco in lamiera blu scuro, travi reticolari ocra, arcarecci, plafoniere LED
        const N = lowQ ? 16 : 32, pos = [], uv = [], idx = [];
        for (let i = 0; i <= N; i++) {
            const x = XW + (i / N) * LX, y = roofY(x) + 0.05;
            pos.push(x, y, -ZL, x, y, ZL);
            uv.push(i / N * LX / 4, 0, i / N * LX / 4, LEN / 4);
            if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
        }
        const roofGeo = new THREE.BufferGeometry();
        roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        roofGeo.setIndex(idx); roofGeo.computeVertexNormals();
        ceilGroup.add(new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'roof.jpg', { wrap: true }), roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide })));
        const beams = [];
        const DEPTH = 1.4, SEG = lowQ ? 12 : 22;
        for (let z = -ZL + 2; z <= ZL - 2 + 0.01; z += 6) {
            let pu = null, pl = null;
            for (let i = 0; i <= SEG; i++) {
                const x = XW + 0.6 + (i / SEG) * (LX - 1.2);
                const u = V(x, roofY(x) - 0.12, z), l = V(x, roofY(x) - DEPTH, z);
                if (pu) { beams.push([pu, u, 0.2], [pl, l, 0.2]); if (!lowQ) beams.push([i % 2 ? pu : pl, i % 2 ? l : u, 0.09]); }
                pu = u; pl = l;
            }
            [XW + 0.6, XE - 0.6].forEach(x => beams.push([V(x, 5.6, z), V(x, roofY(x) - 0.1, z), 0.35]));   // piedritti sopra le tribune
        }
        [-24, -12, 0, 12, 24].forEach(x => beams.push([V(x, roofY(x) - 0.25, -ZL), V(x, roofY(x) - 0.25, ZL), 0.16]));   // arcarecci
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(beams), ochre));
        // plafoniere LED rettangolari in file sotto le travi (come nelle foto)
        const lamps = [];
        for (let z = -ZL + 5; z <= ZL - 5 + 0.01; z += lowQ ? 7 : 5.5) [-20, -13.5, -6.75, 0, 6.75, 13.5, 20].forEach(x => lamps.push([x, z]));
        const lampBody = std(0x2a2c30, 0.5, { metalness: 0.4 });
        const lampFace = new THREE.MeshBasicMaterial({ color: 0xfffaf0 });
        const pBody = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.1, 0.42), lampBody, lamps.length);
        const pFace = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 0.34).rotateX(Math.PI / 2), lampFace, lamps.length);
        lamps.forEach(([x, z], i) => {
            const y = roofY(x) - DEPTH - 0.35;
            tmpM.makeTranslation(x, y, z); pBody.setMatrixAt(i, tmpM);
            tmpM.makeTranslation(x, y - 0.06, z); pFace.setMatrixAt(i, tmpM);
        });
        pBody.instanceMatrix.needsUpdate = true; pFace.instanceMatrix.needsUpdate = true;
        ceilGroup.add(pBody, pFace);

        // ---------- 5. tribune ai due lati lunghi: corridoio col muretto, gradoni, panche di legno marroni e verdi
        const X0 = 22.5, WALK = 1.2, WALK_H = 1.2, ROWS = lowQ ? 7 : 10, D = 0.8, RISE_ROW = 0.42;
        const ZS = 30, SECT = 10, STAIR = 1.2;
        const concrete = HIL_SURFACES.material('concrete', 0x8e9094);
        const frontMat = new THREE.MeshStandardMaterial({ map: tex('stand_front.jpg', [2 * ZS / 4, 1]), roughness: 0.9 });
        const woodBrown = HIL_SURFACES.material('painted_wood', 0x8c4f26), woodGreen = HIL_SURFACES.material('painted_wood', 0x2f5a3c);
        const plankSpots = { brown: [], green: [] };
        const seats = [];                                                     // [x, yTop, z, side]
        const rails = [];
        [-1, 1].forEach(s => {
            const xa = s * (X0 + WALK / 2);
            box(WALK, WALK_H, 2 * ZS, concrete, xa, WALK_H / 2, 0);                         // corridoio
            const fw = flat(2 * ZS, WALK_H, frontMat, s * (X0 - 0.01), WALK_H / 2, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2);
            fw.material.side = THREE.DoubleSide;
            rails.push([V(s * (X0 + 0.05), WALK_H + 1.0, -ZS), V(s * (X0 + 0.05), WALK_H + 1.0, ZS), 0.05]);
            for (let z = -ZS; z <= ZS + 0.01; z += 2.5) rails.push([V(s * (X0 + 0.05), WALK_H, z), V(s * (X0 + 0.05), WALK_H + 1.0, z), 0.04]);
            for (let k = 0; k < ROWS; k++) {
                const xf = X0 + WALK + k * D, h = WALK_H + (k + 1) * RISE_ROW;
                box(D, h, 2 * ZS, concrete, s * (xf + D / 2), h / 2, 0);
                for (let z0 = -ZS; z0 < ZS - 0.01; z0 += SECT) {
                    const sect = Math.round((z0 + ZS) / SECT);
                    const kind = (sect + (s > 0 ? 1 : 0)) % 2 ? 'green' : 'brown';
                    plankSpots[kind].push([s * (xf + D - 0.3), h + 0.38, z0 + STAIR / 2 + (SECT - STAIR) / 2, SECT - STAIR]);
                    for (let z = z0 + STAIR + 0.3; z < z0 + SECT - 0.3; z += 0.62) seats.push([s * (xf + D - 0.42), h, z, s]);
                }
            }
            const xBack = X0 + WALK + ROWS * D, hTop = WALK_H + ROWS * RISE_ROW;
            HIL_TERRACE.steps(targetGroup, { face: s < 0 ? 0 : Math.PI, front: s * (X0 + WALK), y: WALK_H + RISE_ROW, d: D, rise: RISE_ROW, n: ROWS, v0: -ZS, v1: ZS });
            if (xBack < XE) box(XE - xBack, hTop, 2 * ZS, concrete, s * (xBack + XE) / 2, hTop / 2, 0);
        });
        HIL_TERRACE.rail(targetGroup, rails, std(0x1c1c20, 0.5, { metalness: 0.5 }));
        [['brown', woodBrown], ['green', woodGreen]].forEach(([k, mat]) => {
            const list = plankSpots[k];
            HIL_TERRACE.bench(targetGroup, list.map(([x, y, z, len]) => ({ at: x, y: y - 0.38, top: 0.42, v0: z - len / 2, v1: z + len / 2, depth: 0.42, mat })));
        });

        // ---------- 6. pubblico seduto sulle panche (poco: le partite di inline hokej non riempiono l'ex stadio)
        const outfits = [0xd9262e, 0x1c2a5e, 0xf8fafc, 0x141416, 0x4b5563, 0xd9262e, 0x9ca3af, 0x1e3a8a];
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
        // affluenza della partita (index.html); tanti posti a sedere: a pari affluenza circa quanto Cittadella
        const keep = preset.crowdKeepRatio * crowdAttendanceScale() * 0.17;
        seats.forEach(([x, h, z, s]) => {
            // più gente nelle file basse e al centro
            const k = keep * (1 - Math.abs(z) / 45) * (1 - (Math.abs(x) - X0) / 14);
            HIL_STANDS.offer(k, fan, x, h, z, s < 0 ? 0 : Math.PI);
        });
    }

    registerArenaBuilder('beroun', buildBerounArchitecture);
})();
