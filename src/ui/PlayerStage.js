// --- src/ui/PlayerStage.js ---
// Il giocatore 3D della presentazione della partita (src/ui/MatchIntro.js) e lo sfondo con i fari nei colori della squadra.
//
//   const st = HIL_PLAYER_STAGE.create({ canvas, anchor, makePlayer(side) });
//      anchor: riquadro della pagina in cui sta il giocatore (testa in alto, pattini in basso): lo decide solo il CSS
//      makePlayer(side): giocatore con i campi di createSkater (mesh, bodyPivot, stickGroup...), a riposo
//      preset: la qualità grafica in uso (getActiveQualityPreset): modello pieno o semplificato, risoluzione, bordi,
//      ombre e riflessi del giocatore sono quelli che ha in partita da vicino
//   await st.show('home' | 'guest', { light, light2 });  st.turn(px);  st.resize();  st.dispose();
//   due giocatori insieme: create({ canvas, anchors: { home, guest }, makePlayer });  await st.showPair({ home, guest });  st.turnSide(side, px);
//   HIL_PLAYER_STAGE.palette(primary, secondary) -> { base, light, light2, ink };  paint(canvas, palette)
(function () {
    'use strict';
    // ---------------------------------------------------------------- colori
    const rgb = h => { const n = parseInt(String(h || '#1e293b').replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const css = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
    const lum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const sat = c => Math.max(...c) - Math.min(...c);
    // luce: il colore acceso della squadra; fondo: l'altro colore, scurito. Così il giallo su blu resta giallo su blu e
    // non diventa verde oliva come succede scurendo il giallo.
    function palette(primary, secondary) {
        let a = rgb(primary), b = rgb(secondary);
        if (sat(a) < 40 && sat(b) >= 40) [a, b] = [b, a];                            // squadre nere: la luce la dà l'altro colore
        if (sat(a) < 40 && lum(a) < 60) a = [150, 160, 176];
        let light = a; for (let i = 0; i < 8 && lum(light) < 62; i++) light = mix(light, [120, 150, 255], 0.09).map(v => v * 1.12);
        const own = lum(a) < 125 ? a : b, k = 34 / Math.max(34, lum(own));
        const base = mix(own.map(v => v * k), [9, 10, 16], 0.42);
        const light2 = sat(b) >= 40 && lum(b) > 70 ? b : mix(light, [255, 255, 255], 0.35);
        // per scritte e barre sul pannello scuro: più chiaro ma sempre acceso (il rosso non diventa rosa)
        const top = Math.max(...light), low = Math.min(...light), vivid = light.map(v => 255 * (v - low * 0.6) / Math.max(1, top - low * 0.6));
        let ink = lum(light) < 110 ? vivid : light; for (let i = 0; i < 12 && lum(ink) < 118; i++) ink = mix(ink, [255, 255, 255], 0.08);
        return { base: css(base), light: css(light), light2: css(light2), ink: css(ink) };
    }
    // fumo e fasci di luce, calcolati una volta per squadra in piccolo e ingranditi (sono sfumati comunque)
    const N = 64, NOISE = new Float32Array(N * N); { let s = 7; for (let i = 0; i < N * N; i++) { s = (s * 16807) % 2147483647; NOISE[i] = s / 2147483647; } }
    function noise(x, y) {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (i, j) => NOISE[((j % N + N) % N) * N + (i % N + N) % N];
        const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
        return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
    }
    const smoke = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 5) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;
    // fari: posizione (0..1, sopra il bordo), punto verso cui guardano, larghezza, forza, colore (0 squadra, 1 secondo)
    const LAMPS = [[0.05, -0.06, 0.30, 1, 0.085, 0.75, 0], [0.30, -0.10, 0.10, 1, 0.07, 0.5, 0], [0.47, -0.08, 0.66, 1, 0.06, 0.5, 1], [0.66, -0.10, 0.84, 1, 0.085, 0.8, 0], [0.97, -0.06, 0.72, 1, 0.10, 0.95, 0], [0.86, -0.09, 1.02, 1, 0.05, 0.45, 1]];
    function paint(canvas, P) {
        const w = canvas.width = 384, h = canvas.height = 216, g = canvas.getContext('2d'), im = g.createImageData(w, h), d = im.data, asp = w / h;
        const B = rgb(P.base), L = [rgb(P.light), rgb(P.light2)];
        const lamps = LAMPS.map(([x, y, tx, ty, wd, k, c]) => { const dx = (tx - x) * asp, dy = ty - y, l = Math.hypot(dx, dy); return { x: x * asp, y, dx: dx / l, dy: dy / l, wd, k, c: L[c] }; });
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const x = i / w * asp, y = j / h, s = smoke(x * 3.2, y * 3.6 + 2), fog = Math.max(0, s - 0.3) * 1.7;
            let r = B[0] * (0.55 + s * 0.8), G = B[1] * (0.55 + s * 0.8), b = B[2] * (0.55 + s * 0.8);
            for (const q of lamps) {
                const px = x - q.x, py = y - q.y, along = px * q.dx + py * q.dy; if (along <= 0) continue;
                const off = Math.abs(px * q.dy - py * q.dx) / (0.012 + along * q.wd * 1.9), beam = Math.exp(-off * off * 1.6) * Math.exp(-along * 1.35) * q.k * (0.45 + fog);
                const glow = Math.exp(-(px * px + py * py) * 90) * q.k, v = beam * 0.95 + glow * 0.9, hot = glow * 110 + beam * beam * 45;
                r += q.c[0] * v + hot; G += q.c[1] * v + hot; b += q.c[2] * v + hot;
            }
            // foschia in basso, attorno al giocatore
            const ex = (x / asp - 0.78) / 0.34, ey = (y - 0.72) / 0.42, halo = Math.exp(-(ex * ex + ey * ey)) * (0.10 + fog * 0.34);
            r += L[0][0] * halo; G += L[0][1] * halo; b += L[0][2] * halo;
            const m = (r + G + b) / 3, vig = 1 - 0.35 * Math.max(0, y - 0.55) / 0.45, o = (j * w + i) * 4, n = (NOISE[(i * 7 + j * 13) % (N * N)] - 0.5) * 3;
            const tone = v => 255 * (1 - Math.exp(-Math.max(0, m + (v - m) * 1.22) * vig / 175)) + n;
            d[o] = tone(r); d[o + 1] = tone(G); d[o + 2] = tone(b); d[o + 3] = 255;
        }
        g.putImageData(im, 0, 0);
    }

    // ---------------------------------------------------------------- giocatore
    const TALL = 2.12, FAR = 7.4, FACING = Math.PI - 0.34;          // altezza inquadrata, distanza, tre quarti verso il pannello
    const CLIPS = { home: ['fianco', 'scioglie'], guest: ['appoggio', 'traverso'] };
    const PARTS = ['hipGroup', 'bodyPivot', 'headGroup', 'leftLegPivot', 'leftKneePivot', 'leftSkate', 'rightLegPivot', 'rightKneePivot', 'rightSkate', 'leftArmPivot', 'leftElbowPivot', 'rightArmPivot', 'rightElbowPivot', 'stickGroup'];
    function create(o) {
        const q = new THREE.Quaternion();
        const Q = Object.assign({ id: 'high', pixelRatio: 2, antialias: true, shadows: true, shadowMapSize: 2048, useEnvMap: true }, o.preset), cv = o.canvas;
        // colore lineare (Alta e Ultra) o classico (Bassa e Media): vedi src/graphics/three-compat.js, che ritocca anche le luci
        const plain = window.HIL_LINEAR === false, tune = window.HIL_LINEAR && window.HIL_LINEAR_TUNE, direct = plain ? 1 : tune ? 1 / tune.direct : 1, soft = plain ? 2.7 : tune ? 1 / tune.ambient : 1;
        const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: Q.antialias, preserveDrawingBuffer: !!o.keep });
        if (window.HIL_OUTPUT_COLORSPACE) renderer.outputColorSpace = window.HIL_OUTPUT_COLORSPACE;
        renderer.toneMapping = Q.id === 'low' && !window.HIL_LINEAR ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = plain ? 1.3 : 1.12;
        renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
        const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 0.5, 30);
        // riflessi su casco, visiera e pattini: solo dove li ha anche la partita (wantsEnvMap di index.html)
        let env = null;
        if (Q.useEnvMap || window.HIL_LINEAR) {
            const room = new THREE.Scene(), box = new THREE.BoxGeometry(), panel = (x, y, z, w, h, d, c) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c) })); m.position.set(x, y, z); m.scale.set(w, h, d); room.add(m); return m; };
            panel(0, 0, 0, 20, 10, 20, [0.05, 0.055, 0.07]).material.side = THREE.BackSide;
            panel(-3, 4.6, 3, 5, 0.1, 1.2, [9, 9, 9]); panel(4, 4.6, 2, 3, 0.1, 1.2, [6, 6, 6]); panel(-8, 1.5, 1, 0.1, 5, 1.6, [3, 3, 3]); panel(8, 1.5, -2, 0.1, 5, 1.6, [3, 3, 3]);
            const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(room, 0.03); scene.environment = env.texture; scene.environmentIntensity = 0.55; pm.dispose(); room.traverse(m => { if (m.material) m.material.dispose(); }); box.dispose();
        }
        const sun = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k * direct); l.position.set(x, y, z); scene.add(l); return l; };
        scene.add(new THREE.HemisphereLight(0xeaf0ff, 0x30343c, 0.55 * soft));
        const key = sun(0xfff4e6, 2.5, -2.4, 7, 4.2), rimL = sun(0xffffff, 3.2, -4.2, 3.4, -4), rimR = sun(0xffffff, 4.2, 4.4, 3.2, -3.4);
        if (o.bareHead && Q.id === 'low') sun(0xfff1e4, 0.85, 0.6, 2.4, 6);              // con la grafica Bassa il viso senza casco resta scuro: luce davanti
        key.castShadow = Q.shadows; key.shadow.mapSize.set(Q.shadowMapSize, Q.shadowMapSize); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
        Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.2, bottom: -1.6, near: 1, far: 14 });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
        // alone scuro sotto i pattini: li tiene a terra anche dove l'ombra non arriva
        const spot = document.createElement('canvas'); spot.width = spot.height = 128;
        { const g = spot.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(0.5, 'rgba(0,0,0,.35)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
        const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(spot), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; scene.add(blob);

        const cams = o.anchors && { home: camera.clone(), guest: camera.clone() };
        const men = {}; let cur = null, pair = null, spin = 0, spinTo = 0, last = 0, stop = false, turnNo = 0;
        function man(side) {
            if (men[side]) return men[side];
            const s = o.makePlayer(side); if (!s) return null;
            scene.add(s.mesh); s.mesh.visible = false; s.mesh.rotation.order = 'YXZ';
            if (s.contactShadow) s.contactShadow.visible = false;                    // qui la macchia sotto i pattini è blob
            if (s.body3D && s.body3D.setLod) s.body3D.setLod(Q.id === 'low' ? 'lo' : 'hi');      // come PEOPLE_LOD.bodies di index.html
            return (men[side] = { s, ids: CLIPS[side.split('|')[0]], n: 0, t: 0 });
        }
        function pose(m, dt) {
            const L = window.HIL_LINEUP_MOVES, s = m.s; if (!L || !window.HIL_CLIPS || s.isGoalie) return;
            const c = L[m.ids[m.n]]; m.t += dt * 0.9;
            // alla fine del giro si passa al movimento dopo, con un raccordo lento dalla posa in cui era
            if (m.t > (c.n - 1) / c.fps * (m.n === 0 ? 2 : 1)) { m.n = (m.n + 1) % m.ids.length; m.t = 0; m.from = m.pose; m.mix = 0; }
            s.leanZ = 0; s.mesh.rotation.z = 0;
            window.HIL_CLIPS.apply(s, L[m.ids[m.n]], m.t); s._stickFrame = -1;
            const parts = PARTS.map(n => s[n]).filter(Boolean);
            if (m.from) {
                m.mix = Math.min(1, m.mix + dt / 1.1); const k = m.mix * m.mix * (3 - 2 * m.mix);
                parts.forEach((p, i) => { p.quaternion.copy(q.copy(m.from[i].q).slerp(p.quaternion, k)); p.position.lerpVectors(m.from[i].p, p.position, k); });
                if (m.mix === 1) m.from = null;
            }
            m.pose = parts.map(p => ({ q: p.quaternion.clone(), p: p.position.clone() }));
            if (window.HIL_GROUND) window.HIL_GROUND.ground(s, 1);
        }
        function resize() {
            const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
            const pr = Math.min(window.devicePixelRatio || 1, Q.pixelRatio); renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
            if (o.anchors) for (const side in o.anchors) aim(cams[side], o.anchors[side], w, h); else aim(camera, o.anchor, w, h);
        }
        // inquadra il giocatore nel suo riquadro della pagina
        function aim(camera, anchor, w, h) {
            const r = anchor.getBoundingClientRect(), c = cv.getBoundingClientRect(), z = c.width / w || 1;
            const top = (r.top - c.top) / z, bottom = (r.bottom - c.top) / z, mid = ((r.left + r.right) / 2 - c.left) / z;
            const seen = TALL * h / Math.max(40, bottom - top), y = (bottom / h - 0.5) * seen;
            camera.fov = 2 * Math.atan(seen / 2 / FAR) * 180 / Math.PI; camera.aspect = w / h;
            camera.position.set(0, y + 0.42, FAR); camera.lookAt(0, y, 0);
            camera.setViewOffset(w, h, w / 2 - mid, 0, w, h); camera.updateProjectionMatrix();
        }
        function frame(now) {
            if (stop) return; requestAnimationFrame(frame);
            const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
            step(dt);
        }
        function step(dt) {
            if (pair) { stepPair(dt); return; }
            if (!cur) return;
            spin += (spinTo - spin) * (1 - Math.exp(-9 * dt));
            pose(cur, dt); cur.s.mesh.rotation.y = FACING + spin;
            renderer.render(scene, camera);
        }
        // uno per volta nello stesso disegno, ognuno con le luci della sua squadra
        function stepPair(dt) {
            renderer.autoClear = false; renderer.clear();
            pair.forEach(p => {
                p.spin += (p.spinTo - p.spin) * (1 - Math.exp(-9 * dt)); pose(p.m, dt);
                pair.forEach(k => { k.m.s.mesh.visible = k === p; });
                p.m.s.mesh.rotation.y = Math.PI + (p.side === 'home' ? 0.26 : -0.26) + p.spin;      // di tre quarti, uno verso l'altro
                tint(p.P); renderer.clearDepth(); renderer.render(scene, cams[p.side]);
            });
        }
        const tint = P => { rimL.color.set(P.light).lerp(new THREE.Color(1, 1, 1), 0.35); rimR.color.set(P.light2).lerp(new THREE.Color(1, 1, 1), 0.35); };
        // immagini della divisa e del volto arrivate? prima il giocatore sarebbe nero
        function loaded(root) {
            let ok = true;
            root.traverse(m => { [].concat(m.material || []).forEach(k => { const i = k.map && k.map.image; if (k.map && !(i && (i.complete !== false) && i.width)) ok = false; }); });
            return ok;
        }
        const wait = ms => new Promise(r => setTimeout(r, ms));
        // prepara il giocatore senza bloccare la pagina (la prima volta la scheda grafica compila i suoi programmi) e poi
        // lo mette in scena; risponde true quando si può mostrare, false se intanto è stato chiesto altro
        async function show(side, P) {
            const my = ++turnNo, m = man(side); cur = null; if (!m) return false;
            for (const k in men) men[k].s.mesh.visible = men[k] === m;
            tint(P); resize(); pose(m, 0);
            if (!await ready([m], () => stop || my !== turnNo)) return false;
            cur = m; spinTo = 0; spin = 0.9;                         // entra girandosi verso chi guarda
            step(0.016); return true;
        }
        // P: { home, guest }, le tavolozze delle due squadre; stesse risposte di show()
        async function showPair(P) {
            const my = ++turnNo, list = ['home', 'guest'].map(side => ({ side, m: man(side), P: P[side], spin: side === 'home' ? -0.7 : 0.7, spinTo: 0 }));
            if (list.some(p => !p.m)) return false;
            resize(); list.forEach(p => { p.m.s.mesh.visible = true; pose(p.m, 0); });
            if (!await ready(list.map(p => p.m), () => stop || my !== turnNo)) return false;
            pair = list; step(0.016); return true;
        }
        async function ready(list, late) {
            const t = performance.now();
            try { await Promise.race([renderer.compileAsync(scene, camera), wait(8000)]); } catch (e) { /* si compila al primo disegno */ }
            while (!late() && !list.every(m => loaded(m.s.mesh)) && performance.now() - t < 8000) await wait(40);
            // le immagini grandi si decodificano da parte e si caricano una per fotogramma, invece che tutte al primo disegno
            const maps = new Set(); list.forEach(m => m.s.mesh.traverse(n => [].concat(n.material || []).forEach(k => { if (k.map) maps.add(k.map); })));
            for (const x of maps) {
                if (late()) return false;
                try { if (x.image && x.image.decode) await x.image.decode(); if (!late()) renderer.initTexture(x); } catch (e) { /* si carica al primo disegno */ }
                await wait(0);
            }
            return !late();
        }
        requestAnimationFrame(frame);
        return { show, showPair, turnSide: (side, px) => { const p = pair && pair.find(k => k.side === side); if (p) p.spinTo += px * 0.011; }, resize, step, turn: px => { spinTo += px * 0.011; }, get man() { return cur; }, renderer, scene, camera,
            dispose() {
                stop = true; cur = pair = null;
                // geometrie, materiali e immagini sono in comune con la partita: si libera solo ciò che è di questa scena
                for (const k in men) men[k].s.mesh.traverse(m => { if (m.skeleton) m.skeleton.dispose(); });
                if (env) env.dispose(); if (key.shadow.map) key.shadow.map.dispose();
                floor.geometry.dispose(); floor.material.dispose(); blob.geometry.dispose(); blob.material.map.dispose(); blob.material.dispose();
                renderer.dispose(); renderer.forceContextLoss();
            } };
    }
    window.HIL_PLAYER_STAGE = { create, palette, paint };
})();
