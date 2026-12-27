// Palazzetto "time42": architettura caricata on demand da index.html (loadArenaModule).
// Script classico: usa THREE e gli helper globali definiti in index.html
// (loadFileTexture, getActiveQualityPreset, CIT_TEX, crowdMembers, mergeBeamGeometry, ...).
(function () {
    // =====================================================================
    // 2SKATE ARENA — BERGAMO (Time 4.2). Capannone moderno con travi curve in legno lamellare chiaro
    // che attraversano la sala, soffitto in pannelli OSB con riquadri fonoassorbenti grigi, lampade
    // tonde a sospensione e faretti. Sui lati lunghi vetrate continue (vetro trasparente) dai telai neri con gli alberi
    // in 3D fuori, colonne tonde bianche, puntoni inclinati in legno, condotte dell'aria in acciaio.
    // Testate in pannelli grigi con le porte, lo striscione TIME 4.2 e quello della Copa Mass;
    // rete bianca sopra la balaustra di fondo con gli striscioni delle scuole. Pavimento in cemento
    // lucidato, balaustre bianche con la fascia gialla, corridoio del pubblico con il corrimano blu.
    // Texture in assets/textures/time42/ (tools/generate_time42_textures.py).
    // =====================================================================
    function buildTime42Architecture(targetGroup) {
        const preset = getActiveQualityPreset();
        const lowQ = preset.id === 'low';
        const T = 'assets/textures/time42/';
        const XW = 25, ZE = 41;                 // pareti laterali a x = ±XW, testate a z = ±ZE
        // intradosso delle travi all'imposta e in chiave: la pista del gioco è ~1,8 volte quella vera,
        // quindi anche la sala è scalata (e resta sopra le telecamere del tour, che salgono a ~11 m)
        const Y0 = 10, Y1 = 14;
        const BAY = 6.5, NB = 13;               // travi a z = -39 ... +39
        const yC = x => Y0 + (Y1 - Y0) * (1 - (x / XW) ** 2);   // quota del soffitto
        const slope = x => -2 * (Y1 - Y0) * x / (XW * XW);
        const tmpM = new THREE.Matrix4();
        const V = (x, y, z) => new THREE.Vector3(x, y, z);
        const beamZ = k => -BAY * (NB - 1) / 2 + k * BAY;

        const woodMat = window.HIL_ARENA_MATS.wood(new THREE.MeshStandardMaterial({
            map: loadFileTexture(CIT_TEX + 'glulam.jpg', { wrap: true }),
            normalMap: loadFileTexture(CIT_TEX + 'glulam_n.jpg', { wrap: true }),
            normalScale: new THREE.Vector2(0.5, 0.5), color: 0xf6e2c2, roughness: 0.6
        }));
        const osbTex = loadFileTexture(T + 'osb.jpg', { wrap: true });
        const osbMat = new THREE.MeshStandardMaterial({ map: osbTex, color: 0xffffff, emissive: 0x6a4a28, emissiveMap: osbTex, emissiveIntensity: 0.35, roughness: 0.85, side: THREE.DoubleSide });
        const acMat = new THREE.MeshStandardMaterial({ map: loadFileTexture(T + 'acoustic.jpg'), emissive: 0x9a9a96, emissiveIntensity: 0.3, roughness: 0.95, side: THREE.DoubleSide });
        const wallTex = loadFileTexture(T + 'wall_grey.jpg', { wrap: true });
        const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, side: THREE.DoubleSide });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.6 });
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xc4c8cc, roughness: 0.3, metalness: 0.7 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.5, metalness: 0.3 });
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const glowTex = loadFileTexture(CIT_TEX + 'glow.png');
        const glow = (p, s, o) => {
            if (lowQ) return;
            const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfffaf0, transparent: true, opacity: o || 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
            spr.scale.set(s, s, 1);
            spr.position.copy(p);
            ceilGroup.add(spr);
        };

        // soffitto (pannelli, lampade): nascosto se una telecamera sale sopra il tetto
        const ceilGroup = new THREE.Group();
        targetGroup.add(ceilGroup);
        arenaCeilingHide = { group: ceilGroup, y: Y1 - 0.6 };

        // ---------- 1. soffitto curvo in pannelli OSB
        const NX = lowQ ? 24 : 48;
        const cPos = [], cUv = [], cIdx = [];
        [-ZE, ZE].forEach(z => {
            for (let i = 0; i <= NX; i++) {
                const x = -XW + 2 * XW * i / NX;
                cPos.push(x, yC(x) + 0.5, z);
                cUv.push(x / 2.4, z / 2.4);
            }
        });
        for (let i = 0; i < NX; i++) cIdx.push(i, i + 1, NX + 1 + i, i + 1, NX + 2 + i, NX + 1 + i);
        const ceilGeo = new THREE.BufferGeometry();
        ceilGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
        ceilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
        ceilGeo.setIndex(cIdx);
        ceilGeo.computeVertexNormals();
        ceilGroup.add(new THREE.Mesh(ceilGeo, osbMat));

        // ---------- 2. riquadri fonoassorbenti grigi, una fila per campata
        const panX = [-17, -8.5, 0, 8.5, 17];
        const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(5.6, 0.05, 3.8), acMat, panX.length * (NB - 1));
        const q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1);
        let pi = 0;
        for (let k = 0; k < NB - 1; k++) {
            const z = beamZ(k) + BAY / 2;
            panX.forEach(x => {
                q.setFromEuler(e.set(0, 0, Math.atan(slope(x))));
                tmpM.compose(V(x, yC(x) + 0.44, z), q, one);
                panels.setMatrixAt(pi++, tmpM);
            });
        }
        panels.instanceMatrix.needsUpdate = true;
        ceilGroup.add(panels);

        // ---------- 3. travi curve in legno lamellare (sezione alta e stretta) e colonne/puntoni
        const beamPts = [];
        for (let i = 0; i <= 32; i++) { const x = -XW + 2 * XW * i / 32; beamPts.push(V(x, yC(x), 0)); }
        const beamShape = new THREE.Shape();
        // x della sezione = normale della curva (in verticale), y = lungo z (binormale)
        beamShape.moveTo(-0.5, -0.18); beamShape.lineTo(0.5, -0.18); beamShape.lineTo(0.5, 0.18); beamShape.lineTo(-0.5, 0.18); beamShape.lineTo(-0.5, -0.18);
        const beamGeo = new THREE.ExtrudeGeometry(beamShape, { steps: lowQ ? 24 : 48, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3(beamPts) });
        const beams = new THREE.InstancedMesh(beamGeo, woodMat, NB);
        for (let k = 0; k < NB; k++) { tmpM.makeTranslation(0, 0, beamZ(k)); beams.setMatrixAt(k, tmpM); }
        beams.instanceMatrix.needsUpdate = true;
        targetGroup.add(beams);
        // colonne tonde bianche sotto le travi, puntoni inclinati in legno verso l'interno
        const colGeo = new THREE.CylinderGeometry(0.3, 0.3, Y0, 16);
        const cols = new THREE.InstancedMesh(colGeo, whiteMat, NB * 2);
        const struts = [];
        let ci = 0;
        for (let k = 0; k < NB; k++) {
            const z = beamZ(k);
            [-1, 1].forEach(s => {
                tmpM.makeTranslation(s * (XW - 1.0), Y0 / 2, z);
                cols.setMatrixAt(ci++, tmpM);
                struts.push([V(s * (XW - 1.2), 0.6, z), V(s * (XW - 4.6), yC(XW - 4.6) - 0.5, z), 0.3]);
            });
        }
        cols.instanceMatrix.needsUpdate = true;
        targetGroup.add(cols);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(struts), woodMat));

        // ---------- 4. lampade tonde a sospensione e faretti a incasso
        const pendX = [-10, 0, 10], spotX = [-17, -4.5, 4.5, 17];
        const nPend = pendX.length * (NB - 1), nSpot = spotX.length * NB;
        const pendBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20), darkMat, nPend);
        const pendFace = new THREE.InstancedMesh(new THREE.CircleGeometry(0.36, 20).rotateX(Math.PI / 2), lightMat, nPend);
        const spotFace = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 12).rotateX(Math.PI / 2), lightMat, nSpot);
        const rods = [];
        let li = 0;
        for (let k = 0; k < NB - 1; k++) {
            const z = beamZ(k) + BAY / 2 + 1.8;
            pendX.forEach(x => {
                const y = yC(x) - 1.0;
                tmpM.makeTranslation(x, y, z); pendBody.setMatrixAt(li, tmpM);
                tmpM.makeTranslation(x, y - 0.05, z); pendFace.setMatrixAt(li, tmpM);
                rods.push([V(x, y, z), V(x, yC(x) + 0.45, z), 0.02]);
                if (k % 2 === 0) glow(V(x, y - 0.25, z), 2.4, 0.55);
                li++;
            });
        }
        let si = 0;
        for (let k = 0; k < NB; k++) {
            const z = beamZ(k) + BAY / 2;
            spotX.forEach(x => {
                tmpM.makeTranslation(x, yC(x) + 0.4, z - 1.9);
                spotFace.setMatrixAt(si++, k < NB - 1 ? tmpM : tmpM.makeScale(0, 0, 0));
            });
        }
        [pendBody, pendFace, spotFace].forEach(m => { m.instanceMatrix.needsUpdate = true; ceilGroup.add(m); });
        ceilGroup.add(new THREE.Mesh(mergeBeamGeometry(rods), darkMat));

        // ---------- 5. vetrate continue sui lati lunghi (vetro vero, trasparente, coi telai neri), parete grigia sopra
        const glassMat = new THREE.MeshBasicMaterial({ color: 0xd6e8f4, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
        glassMat.userData.sunWindow = true;          // finestra verso l'esterno: di giorno ci entra il sole (index.html)
        const WH = 7.5;
        const frames = [];
        [-1, 1].forEach(s => {
            const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * ZE, WH), glassMat);
            w.position.set(s * XW, 0.3 + WH / 2, 0);
            w.rotation.y = -s * Math.PI / 2;
            w.renderOrder = 3;
            targetGroup.add(w);
            // telai neri: montanti ogni 1,5 m (più grossi ogni 3 m) e tre traversi
            const fx = s * (XW - 0.06);
            for (let z = -ZE, i = 0; z <= ZE + 0.01; z += 1.5, i++) frames.push([V(fx, 0.3, z), V(fx, 0.3 + WH, z), i % 2 ? 0.05 : 0.09]);
            [0.3, 0.3 + WH * 0.32, 0.3 + WH * 0.64, 0.3 + WH].forEach(y => frames.push([V(fx, y, -ZE), V(fx, y, ZE), 0.07]));
            const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 2 * ZE), wallMat);
            plinth.position.set(s * XW, 0.15, 0);
            targetGroup.add(plinth);
            const upper = new THREE.Mesh(new THREE.PlaneGeometry(2 * ZE, Y0 + 0.6 - (0.3 + WH)), wallMat);
            upper.position.set(s * XW, (0.3 + WH + Y0 + 0.6) / 2, 0);
            upper.rotation.y = -s * Math.PI / 2;
            targetGroup.add(upper);
            // condotta dell'aria in acciaio lungo il lato, con i climatizzatori sulle colonne
            const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2 * ZE - 2, lowQ ? 10 : 20), steelMat);
            duct.rotation.x = Math.PI / 2;
            duct.position.set(s * (XW - 2.2), 8.2, 0);
            targetGroup.add(duct);
            for (let k = 1; k < NB - 1; k += 3) {
                const ac = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 1.1), whiteMat);
                ac.position.set(s * (XW - 1.5), 6.0, beamZ(k));
                targetGroup.add(ac);
            }
        });

        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(frames), darkMat));

        // ---------- 5b. fuori dalle vetrate: prato, alberi in 3D e il fondale della collina (quello di Zlín)
        // gli oggetti esterni hanno userData.arenaOutside: il giorno generico (index.html) non li conta
        // nell'ingombro del palazzetto, così il guscio d'ombra resta sulle pareti e gli alberi prendono il sole
        const outside = new THREE.Group();
        targetGroup.add(outside);
        const oStd = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
        const grassM = oStd(0x5f7d45), crownM = oStd(0x3d6b3a), crown2M = oStd(0x547c3e), trunkM = oStd(0x5a4632);
        const backM = new THREE.MeshBasicMaterial({ map: loadFileTexture('assets/textures/zlin/outside.jpg'), fog: false });
        const mark = m => { m.userData.arenaOutside = true; outside.add(m); return m; };
        const rnd = (() => { let a = 4242; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
        const NT = lowQ ? 16 : 40;
        // chioma bitorzoluta: icosaedro coi vertici spostati a caso (stessa forma per tutti, varia la scala)
        const crownGeo = new THREE.IcosahedronGeometry(1, lowQ ? 1 : 2);
        { const cp = crownGeo.attributes.position, vv = new THREE.Vector3(), seen = new Map();
          for (let i = 0; i < cp.count; i++) {
              vv.fromBufferAttribute(cp, i);
              const key = vv.toArray().map(c => c.toFixed(3)).join();          // stesso spostamento sui vertici doppi
              if (!seen.has(key)) seen.set(key, 0.82 + rnd() * 0.32);
              vv.multiplyScalar(seen.get(key)); cp.setXYZ(i, vv.x, vv.y, vv.z);
          }
          crownGeo.computeVertexNormals(); }
        const crowns = [crownM, crown2M].map(m => new THREE.InstancedMesh(crownGeo, m, 4 * NT));   // due verdi, due chiome per albero
        const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 1, 6), trunkM, 2 * NT);
        const dm = new THREE.Object3D();
        let nc = [0, 0], nt = 0;
        [-1, 1].forEach(s => {
            const g = mark(new THREE.Mesh(new THREE.PlaneGeometry(60, 2 * ZE + 90), grassM));
            g.rotation.x = -Math.PI / 2; g.position.set(s * (XW + 30), -0.03, 0);
            const b = mark(new THREE.Mesh(new THREE.PlaneGeometry(2 * ZE + 110, 34), backM));
            b.rotation.y = -s * Math.PI / 2; b.position.set(s * (XW + 58), 12, 0);
            for (let i = 0; i < NT; i++) {
                // prima fila a pochi metri dal vetro, poi più radi e più lontani
                const d = 4 + Math.pow(rnd(), 1.6) * 34, x = s * (XW + d), z = -ZE - 20 + rnd() * (2 * ZE + 40);
                const h = 7 + rnd() * 8, r = 2.2 + rnd() * 2.6, k = rnd() < 0.5 ? 0 : 1;
                dm.rotation.set(0, 0, 0);
                dm.position.set(x, h * 0.3, z); dm.scale.set(1, h * 0.6, 1); dm.updateMatrix(); trunks.setMatrixAt(nt++, dm.matrix);
                dm.position.set(x, h * 0.66, z); dm.scale.set(r, h * 0.42, r); dm.updateMatrix(); crowns[k].setMatrixAt(nc[k]++, dm.matrix);
                // seconda chioma più piccola, spostata di lato e un po' più in alto: sagome meno regolari
                const ang = rnd() * Math.PI * 2;
                dm.position.set(x + Math.cos(ang) * r * 0.55, h * 0.74, z + Math.sin(ang) * r * 0.55); dm.rotation.set(0, ang, 0); dm.scale.set(r * 0.7, h * 0.3, r * 0.7); dm.updateMatrix(); crowns[k].setMatrixAt(nc[k]++, dm.matrix);
            }
        });
        // solo le istanze piazzate: una lasciata vuota resterebbe nell'origine, cioè a centro pista
        crowns.forEach((m, k) => { m.count = nc[k]; m.instanceMatrix.needsUpdate = true; mark(m); });
        trunks.count = nt; trunks.instanceMatrix.needsUpdate = true; mark(trunks);
        // di sera fuori è buio: prato, alberi e fondale quasi neri
        const outCols = [grassM, crownM, crown2M, trunkM, backM].map(m => [m, m.color.getHex()]);
        registerArenaNightHook(isNight => {
            outCols.forEach(([m, c]) => { m.color.setHex(c); if (isNight) m.color.multiplyScalar(m === backM ? 0.1 : 0.16).lerp(new THREE.Color(0x0b1424), 0.25); });
        });

        // ---------- 6. testate in pannelli grigi con porte e striscioni
        const endShape = new THREE.Shape();
        endShape.moveTo(-XW, 0); endShape.lineTo(XW, 0);
        for (let i = 0; i <= 32; i++) { const x = XW - 2 * XW * i / 32; endShape.lineTo(x, yC(x) + 0.5); }
        const endGeo = new THREE.ShapeGeometry(endShape, 16);
        const ep = endGeo.attributes.position, eu = endGeo.attributes.uv;
        for (let i = 0; i < ep.count; i++) eu.setXY(i, ep.getX(i) / 6, ep.getY(i) / 6);
        const doorMat = new THREE.MeshStandardMaterial({ color: 0xd8dadc, roughness: 0.5, metalness: 0.2 });
        const bMats = {};
        const bMat = f => bMats[f] || (bMats[f] = (() => { const t = loadFileTexture(T + f); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16, roughness: 0.85, side: THREE.DoubleSide }); })());
        const hang = (f, w, h, x, y, z, rotY) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bMat(f)); m.position.set(x, y, z); m.rotation.y = rotY || 0; targetGroup.add(m); };
        [-1, 1].forEach(dir => {
            const wall = new THREE.Mesh(endGeo, wallMat);
            wall.position.z = dir * ZE;
            targetGroup.add(wall);
            [-15, -6, 6, 15].forEach(x => {
                const d = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.3, 0.08), doorMat);
                d.position.set(x, 1.15, dir * (ZE - 0.05));
                targetGroup.add(d);
            });
        });
        hang('banner_time42.jpg', 8.0, 3.2, -6, 4.4, -ZE + 0.12);
        hang('banner_copamass.jpg', 2.6, 3.25, 7.5, 4.4, -ZE + 0.12);
        hang('banner_copamass.jpg', 2.4, 3.0, -XW + 0.12, 9.0, 10, Math.PI / 2);

        // ---------- 7. rete bianca sopra la balaustra di fondo con gli striscioni delle scuole
        const netTex = loadFileTexture(T + 'net_white.png', { repeat: [36 / 0.1, 3.4 / 0.1] });
        const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide, depthWrite: false, opacity: 0.8 });
        const NZ = rinkLength / 2 + 0.25;
        const net = new THREE.Mesh(new THREE.PlaneGeometry(rinkWidth - 2 * cornerRadius + 4, 3.4), netMat);
        net.position.set(0, 1.15 + 1.7, NZ);
        targetGroup.add(net);
        const netBar = [[V(-12.5, 4.55, NZ), V(12.5, 4.55, NZ), 0.06]];
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(netBar), steelMat));
        hang('banner_scuola.jpg', 2.8, 1.4, -5.5, 2.6, NZ + 0.05, Math.PI);
        hang('banner_movimento.jpg', 2.8, 1.4, -2.2, 2.6, NZ + 0.05, Math.PI);

        // ---------- 8. corridoio del pubblico (lato -x): corrimano blu sulla balaustra, gradone con panca
        const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4fb8, roughness: 0.4, metalness: 0.3 });
        const railX = -rinkWidth / 2 - 0.13;
        const zr = rinkLength / 2 - cornerRadius;
        // interrotto davanti alle porte delle panche puniti (z = ±5)
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry([[-zr, -5.7], [-4.3, 4.3], [5.7, zr]].map(([a, b]) => [V(railX, 1.24, a), V(railX, 1.24, b), 0.08])), blueMat));
        const posts = [];
        for (let z = -zr; z <= zr + 0.01; z += 2.5) if (Math.abs(Math.abs(z) - 5) > 0.8) posts.push([V(railX, 1.1, z), V(railX, 1.24, z), 0.06]);
        targetGroup.add(new THREE.Mesh(mergeBeamGeometry(posts), steelMat));
        const concMat = new THREE.MeshStandardMaterial({ color: 0xc9cbcc, roughness: 0.8 });
        const benchWood = new THREE.MeshStandardMaterial({ map: loadFileTexture(CIT_TEX + 'glulam.jpg', { wrap: true }), color: 0xd9a868, roughness: 0.6 });
        [[-24, -5], [5, 24]].forEach(([z0, z1]) => {
            const step = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, z1 - z0), concMat);
            step.position.set(-22.6, 0.225, (z0 + z1) / 2);
            targetGroup.add(step);
            const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, z1 - z0 - 0.6), benchWood);
            seat.position.set(-22.4, 0.48, (z0 + z1) / 2);
            targetGroup.add(seat);
        });

        // ---------- 9. pavimento di servizio in cemento lucidato
        const apron = new THREE.Mesh(new THREE.PlaneGeometry(2 * XW, 2 * ZE), new THREE.MeshStandardMaterial({ color: 0xb2b4b6, roughness: 0.3, metalness: 0.05 }));
        apron.rotation.x = -Math.PI / 2;
        apron.position.y = -0.01;
        targetGroup.add(apron);

        // ---------- 10. pubblico in piedi lungo il corridoio (genitori, compagni di squadra)
        const outfits = [0x141416, 0xf6c400, 0x38bad6, 0xf8fafc, 0x141416, 0x92c23a, 0x4b5563, 0xac60a6];
        const jm = outfits.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
        const pantsM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        const handM = new THREE.MeshStandardMaterial({ color: 0xc99178, roughness: 0.6 });
        const hairM = new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.8 });
        const fan = (x, y, z) => {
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
            root.rotation.y = (Math.random() - 0.5) * 0.4;      // 0 = guarda verso la pista (+x)
            const childLift = maybeMakeCrowdChild(root, headGroup, false);
            targetGroup.add(root);
            crowdMembers.push({ mesh: root, bodyPivot, headGroup, leftArmPivot, rightArmPivot, baseY: y + childLift, phase: Math.random() * Math.PI * 2, standing: true });
        };
        const keep = preset.crowdKeepRatio * crowdAttendanceScale();   // pubblico in base all'importanza della partita (index.html)
        for (let z = -26; z <= 26; z += 0.75) {
            if (Math.abs(z) < 7.6) continue;   // tavolo cronometristi e panche puniti                     // tavolo cronometristi
            if (Math.random() < keep * 0.4) fan(-19.6 + (Math.random() - 0.5) * 0.3, 0, z + (Math.random() - 0.5) * 0.2);
            if (Math.random() < keep * 0.22) fan(-22.6 + (Math.random() - 0.5) * 0.2, 0.45, z);
        }
    }

    registerArenaBuilder('time42', buildTime42Architecture);
})();
