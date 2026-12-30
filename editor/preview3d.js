// =====================================================================
// Anteprima 3D del giocatore nell'editor (non fa parte del gioco).
// Usa le stesse teste del gioco (src/game/Heads.js: volto, pelle, barba, capelli) e le stesse regole di
// src/game/People.js per altezza e corporatura, così quello che si vede qui è quello che si vede in pista.
// Il corpo è quello modellato del gioco (src/game/Bodies3D.js) con la divisa vera, nome e numero compresi.
// =====================================================================
(function () {
    'use strict';
    THREE.ColorManagement.enabled = false;          // come il gioco (modalità classica): colori usati così come sono

    const HEAD_R = 0.128;                           // raggio della testa dei giocatori nel gioco
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const hex = v => (typeof v === 'number' ? v : parseInt(String(v || '#888888').replace('#', ''), 16));
    const H = () => window.HIL_HEADS;

    // stesse regole di People.applySkaterLook
    function bodyScale(height, weight) {
        const h = clamp((+height || 181) / 181, 0.86, 1.1);
        const bmi = (+weight || 80) / Math.pow((+height || 181) / 100, 2);
        const w = clamp(Math.sqrt(bmi / 24), 0.88, 1.15);
        return { h, w, wl: 1 + (w - 1) * 0.7 };
    }
    const FACIAL_OK = { none: 1, stubble: 1, beard: 1, mustache: 1, full: 1, long: 1, goatee: 1 };

    const mat = (color, rough = 0.6, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: hex(color), roughness: rough, metalness: 0 }, extra || {}));
    const css = v => '#' + hex(v).toString(16).padStart(6, '0');
    const V3 = THREE.Vector3;

    // ---------- bastone: i modelli del gioco (src/game/Helmets.js) con colori neutri
    let sticks = null;
    function buildStick(goalie) {
        const G = window.HIL_HELMETS, g = new THREE.Group(), kind = goalie ? 'goalieStick' : 'stick';
        if (!G || !G.has(kind)) return null;
        sticks = sticks || { shaft: mat(0x16181d, 0.35), paddle: mat(0xf4f5f7, 0.4), blade: mat(goalie ? 0x0c0c0e : 0xefefef, 0.6), knob: mat(0xf2f2f2, 0.9), tape: mat(0xf0f0f0, 0.95) };
        (goalie ? ['shaft', 'paddle', 'blade', 'knob', 'tape'] : ['shaft', 'blade', 'knob']).forEach(r => {
            const m = new THREE.Mesh(G.geometry(kind, r, 'hi'), sticks[r]);
            if (!goalie && r !== 'blade') m.scale.set(2.2, 1, 1.25);
            m.castShadow = true; g.add(m);
        });
        return g;
    }

    // ---------- pose di index.html: in piedi con le braccia lungo i fianchi, oppure l'attesa in gioco con il bastone
    function poseField(F, stick, ready) {
        const a = ready ? 0.37 : 0.05, k = ready ? 0.8 : 0.1, z = ready ? 0.05 : 0.06;
        const low = (x, y) => (0.35 * Math.cos(x) + 0.2825 * Math.cos(x - y)) * Math.cos(z) + 0.2135 * Math.cos(z * 0.45), drop = 0.846 - low(a, k);
        [['left', -1], ['right', 1]].forEach(([n, s]) => {
            F[n + 'LegPivot'].rotation.set(a, 0, s * z); F[n + 'KneePivot'].rotation.set(-k, 0, 0); F[n + 'Skate'].rotation.set(k - a, 0, -s * z * 0.55);
            F[n + 'LegPivot'].position.y = 0.85 - drop;
        });
        F.hipGroup.position.y = 0.88 - drop;
        if (!ready) {
            F.bodyPivot.rotation.set(-0.03, 0, 0);
            F.leftArmPivot.rotation.set(0.08, 0, -0.17); F.rightArmPivot.rotation.set(0.08, 0, 0.17);
            F.leftElbowPivot.rotation.x = F.rightElbowPivot.rotation.x = 0.28;
            return;
        }
        F.bodyPivot.rotation.set(-0.27, 0, 0);
        F.leftArmPivot.rotation.set(0.62, -0.28, 0.12); F.leftElbowPivot.rotation.set(0.48, 0, 0);
        F.rightArmPivot.rotation.set(0.42, 0.22, -0.14); F.rightElbowPivot.rotation.set(0.42, 0, 0);
        if (!stick) return;
        F.mesh.updateMatrixWorld(true);
        const top = F.mesh.worldToLocal(F.leftHandAnchor.getWorldPosition(new V3())), d = F.mesh.worldToLocal(F.rightHandAnchor.getWorldPosition(new V3())).sub(top).normalize();
        stick.quaternion.setFromUnitVectors(new V3(0, -1, 0), d);
        stick.position.copy(top).addScaledVector(d, -0.12);
    }
    function poseGoalie(F, stick, ready) {
        const thX = ready ? 0.62 : 0.04, knX = ready ? -1.02 : -0.08, thZ = ready ? 0.26 : 0.1, knZ = ready ? 0.18 : 0;
        const legY = 0.85 - (0.72 - Math.cos(thZ) * (0.35 * Math.cos(thX) + 0.37 * Math.cos(thX + knX) * Math.cos(knZ)));
        F.leftLegPivot.position.y = F.rightLegPivot.position.y = legY; F.hipGroup.position.y = legY + 0.03;
        F.leftLegPivot.rotation.set(thX, 0, -thZ); F.rightLegPivot.rotation.set(thX, 0, thZ);
        F.leftKneePivot.rotation.set(knX, 0, -knZ); F.rightKneePivot.rotation.set(knX, 0, knZ);
        F.bodyPivot.rotation.set(ready ? -0.2 : -0.04, 0, 0);
        if (ready) {
            F.leftArmPivot.rotation.set(0.35, -0.3, -0.75); F.leftElbowPivot.rotation.set(0.9, 0.5, 0);
            F.rightArmPivot.rotation.set(0.08, 0.15, 0.3); F.rightElbowPivot.rotation.set(0.55, 0, 0);
        } else {
            F.leftArmPivot.rotation.set(0.1, 0, -0.3); F.rightArmPivot.rotation.set(0.1, 0, 0.3);
            F.leftElbowPivot.rotation.x = F.rightElbowPivot.rotation.x = 0.35;
        }
        if (stick && ready) placeGoalieStick(F, stick);
    }
    function placeGoalieStick(F, sg) {                      // come placeModelGoalieStick
        F.mesh.updateMatrixWorld(true);
        const H = F.mesh.worldToLocal(F.rightHandAnchor.getWorldPosition(new V3()));
        const m = window.HIL_HELMETS.meta('goalieStick'), heel = new V3(...m.heel), toe = new V3(...m.toe), grip = new V3(0, -0.18, 0);
        const e1 = grip.clone().sub(heel), len = e1.length(); e1.normalize();
        const bl = new V3(...m.bladeDir).normalize(), cosB = bl.dot(e1), e2 = bl.clone().addScaledVector(e1, -cosB).normalize(), e3 = new V3().crossVectors(e1, e2);
        const tx = H.x * 0.45 - 0.1, ty = 0.01, dy = H.y - ty, dx = tx - H.x, P = new V3(tx, ty, H.z - Math.sqrt(Math.max(0.0025, len * len - dy * dy - dx * dx)));
        const s = H.clone().sub(P).normalize(), r = Math.hypot(s.x, s.z), a = Math.atan2(s.z, s.x), k = Math.acos(Math.max(-1, Math.min(1, cosB / Math.max(r, 1e-4))));
        const f = Math.cos(a + k) < Math.cos(a - k) ? a + k : a - k, f2 = new V3(Math.cos(f), 0, Math.sin(f)); f2.addScaledVector(s, -f2.dot(s)).normalize();
        sg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s, f2, new V3().crossVectors(s, f2)).multiply(new THREE.Matrix4().makeBasis(e1, e2, e3).transpose()));
        sg.position.copy(H).sub(grip.applyQuaternion(sg.quaternion));
        sg.position.y += 0.006 - (sg.position.y + Math.min(heel.applyQuaternion(sg.quaternion).y, toe.applyQuaternion(sg.quaternion).y));
    }

    // ---------- giocatore: il corpo del gioco (src/game/Bodies3D.js) con la divisa, il volto e la corporatura scelti
    function buildPlayer(p, team, kitKey, opts) {
        const isG = p.pos === 'G', kits = team.kits || {}, keys = Object.keys(kits), key = kits[kitKey] ? kitKey : keys[0], kit = kits[key] || {};
        const src = (team.jerseys || [])[keys.indexOf(key)], female = String(p.gender || '').toUpperCase() === 'F', sc = bodyScale(p.height, p.weight);
        const b = window.HIL_BODIES3D && window.HIL_BODIES3D.skater({
            jersey: src, isGoalie: isG, number: p.num, name: p.name, club: team.id, lod: 'hi', helmet: window.HIL_PLAYER3D.helmetFor(p), model: window.HIL_PLAYER3D.modelFor(p),
            colors: { pants: css(kit.pants), glove: css(kit.glove), helmet: css(kit.helmet), sock: css(kit.socks || kit.primary), accent: css(css(kit.primary) === '#ffffff' ? kit.pants : kit.primary), pantsStyle: kit.pantsStyle, pantsColors: kit.pantsColors },
            head: { face: H().variantInfo(Math.max(0, H().findVariant(p.face || ''))).id, facial: female || !FACIAL_OK[p.facialHair] ? 'none' : p.facialHair, hair: p.hairColor || '#2a1d14' }
        });
        if (!b) return null;
        const F = b.fields, outer = new THREE.Group(), skate = !isG && opts.pose === 'skate' && !!(window.HIL_SKATE_ANIM && window.HIL_SKATE_ANIM.motion), ready = skate || opts.pose === 'ready' || opts.pose === 'skate';
        F.mesh.rotation.y = Math.PI;                         // il gioco guarda verso -Z, qui la telecamera è a +Z
        outer.add(F.mesh);
        b.body.setWidth(sc.w);
        [F.leftArmPivot, F.rightArmPivot].forEach(a => { a.position.x *= 1 + (sc.w - 1) * 0.9; });
        b.body.helmetObj.visible = !!opts.helmet;
        const stick = ready ? buildStick(isG) : null;
        if (stick) b.setStick(stick);
        (isG ? poseGoalie : poseField)(F, stick, ready);
        outer.scale.setScalar(sc.h);
        outer.updateMatrixWorld(true);
        b.body.skeleton.update();
        // appoggio: il punto più basso a terra
        const g = b.body.meshes.gear, q = new V3(); let low = 9;
        for (let i = 0, n = g.geometry.attributes.position.count; i < n; i += 3) low = Math.min(low, g.getVertexPosition(i, q).applyMatrix4(g.matrixWorld).y);
        F.mesh.position.y -= low / sc.h;
        if (skate) {                                         // pattinata del gioco: la muove il ciclo di PlayerPreview
            F.stickGroup = stick; F.mesh.position.y = 0;
            window.HIL_SKATE_ANIM.pose(F, opts.phase || 0, p.skating === 'one');
        }
        outer.updateMatrixWorld(true);
        outer.userData = { headY: F.headGroup.getWorldPosition(q).y + 0.13 * sc.h, h: sc.h, body: b.body, skate: skate ? { F, one: p.skating === 'one' } : null };
        return outer;
    }

    // righello: altezza in cm accanto al giocatore
    function buildRuler() {
        const c = document.createElement('canvas');
        c.width = 128; c.height = 1024;
        const g = c.getContext('2d');
        const H_M = 2.2;
        g.fillStyle = 'rgba(255,255,255,0.0)';
        g.fillRect(0, 0, c.width, c.height);
        for (let cm = 0; cm <= 220; cm += 5) {
            const y = c.height - cm / 100 / H_M * c.height;
            const major = cm % 50 === 0, mid = cm % 10 === 0;
            g.fillStyle = major ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.45)';
            g.fillRect(0, y - (major ? 2 : 1), major ? 56 : mid ? 36 : 20, major ? 4 : 2);
            if (major && cm > 0) { g.font = 'bold 26px Arial'; g.fillText(cm + '', 62, y + 9); }
        }
        const t = new THREE.CanvasTexture(c);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, H_M), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
        m.position.set(-0.75, H_M / 2, 0);
        return m;
    }

    function PlayerPreview(container) {
        this.container = container;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        container.appendChild(renderer.domElement);
        this.renderer = renderer;
        const scene = new THREE.Scene();
        this.scene = scene;
        this.camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
        scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 2.2));
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(2.2, 4, 3.2);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
        Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5 });
        scene.add(key);
        const rim = new THREE.DirectionalLight(0x93c5fd, 1.6);
        rim.position.set(-3, 2.5, -3);
        scene.add(rim);
        const floor = new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.35, metalness: 0.1 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.52, 1.6, 64), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.002;
        scene.add(ring);
        this.ruler = buildRuler();
        scene.add(this.ruler);

        this.yaw = 0.35;
        this.view = 'body';
        this.helmet = true;
        this.pose = 'stand';
        this.spin = true;
        this.camT = { y: 1, dist: 5.4 };
        this.cam = { y: 1, dist: 5.4 };

        // trascinare per ruotare
        let drag = null;
        const el = renderer.domElement;
        el.style.touchAction = 'none';
        el.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw: this.yaw }; this.spin = false; this.yawT = null; if (this.onDrag) this.onDrag(); el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
        el.addEventListener('pointermove', e => { if (drag) this.yaw = drag.yaw + (e.clientX - drag.x) * 0.012; });
        const up = () => { drag = null; el.classList.remove('dragging'); };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('wheel', e => { e.preventDefault(); this.setView(e.deltaY < 0 ? 'face' : 'body'); }, { passive: false });

        const ro = new ResizeObserver(() => this.resize());
        ro.observe(container);
        this.resize();
        let last = performance.now();
        const loop = now => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (this.spin) this.yaw += dt * 0.45;
            const k = 1 - Math.exp(-dt * 6);
            if (this.yawT != null) this.yaw += Math.atan2(Math.sin(this.yawT - this.yaw), Math.cos(this.yawT - this.yaw)) * k;
            this.cam.y += (this.camT.y - this.cam.y) * k;
            this.cam.dist += (this.camT.dist - this.cam.dist) * k;
            if (this.player) this.player.rotation.y = this.yaw;
            const sk = this.player && this.player.userData.skate;
            if (sk) { this.phase = ((this.phase || 0) + dt / 0.68) % 1; window.HIL_SKATE_ANIM.pose(sk.F, this.phase, sk.one); }
            this.camera.position.set(0, this.cam.y + (this.view === 'face' ? 0.02 : 0.25), this.cam.dist);
            this.camera.lookAt(0, this.cam.y, 0);
            if (this.visible !== false) renderer.render(scene, this.camera);
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }
    PlayerPreview.prototype.resize = function () {
        const w = this.container.clientWidth || 300, h = this.container.clientHeight || 400;
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
    };
    PlayerPreview.prototype.setView = function (v) {
        this.view = v;
        this.aim();
        if (this.onViewChange) this.onViewChange(v);
    };
    // 'front' | 'back' | 'left' | 'spin'
    PlayerPreview.prototype.turn = function (v) {
        this.spin = v === 'spin';
        this.yawT = { front: 0, back: Math.PI, left: -Math.PI / 2 }[v];
        if (this.spin) this.yawT = null;
    };
    PlayerPreview.prototype.aim = function () {
        const u = this.player ? this.player.userData : { headY: 1.7, h: 1 };
        if (this.view === 'face') { this.camT.y = u.headY + 0.01; this.camT.dist = 1.15; }
        else { this.camT.y = 1.02; this.camT.dist = 5.6; }
    };
    PlayerPreview.prototype.update = function (player, team, kitKey) {
        if (this.player) {
            this.scene.remove(this.player);
            this.player.userData.body.dispose(true);             // geometrie e materiali restano in cache
        }
        if (!player) { this.player = null; return; }
        this.player = buildPlayer(player, team, kitKey, { helmet: this.helmet, pose: this.pose, phase: this.phase });
        if (!this.player) return;
        this.player.rotation.y = this.yaw;
        this.scene.add(this.player);
        this.aim();
    };

    // miniature dei volti (stessa testa del gioco, capelli castani, senza barba)
    let thumbR = null;
    // le texture delle teste arrivano in modo asincrono: si aspetta che siano tutte caricate
    function texturesReady() {
        if (!H()) return Promise.resolve();
        const mats = [];
        for (let i = 0; i < H().count; i++) mats.push(H().material(i, { facial: 'none', hair: 0x3a2818 }));
        const imgs = () => mats.map(m => m.map && m.map.image);
        return new Promise(resolve => {
            const t0 = performance.now();
            const check = () => {
                const all = imgs();
                if (all.every(im => im && im.complete && im.naturalWidth) || performance.now() - t0 > 15000) resolve();
                else setTimeout(check, 80);
            };
            check();
        });
    }
    async function faceThumbnails(size) {
        if (!H()) return [];
        await texturesReady();
        if (!thumbR) {
            thumbR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
            thumbR.outputColorSpace = THREE.LinearSRGBColorSpace;
        }
        thumbR.setSize(size, size);
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.4));
        const l = new THREE.DirectionalLight(0xffffff, 2.2);
        l.position.set(1, 1.5, 2);
        scene.add(l);
        const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
        cam.position.set(0, 0.01, 0.62);
        cam.lookAt(0, 0.005, 0);
        const out = [];
        for (let i = 0; i < H().count; i++) {
            const info = H().variantInfo(i);
            const g = new THREE.Group();
            g.rotation.y = -Math.PI / 2 + 0.35;
            const head = new THREE.Mesh(H().geometry(i, HEAD_R, 'hi'), H().material(i, { facial: 'none', hair: 0x3a2818 }));
            const cap = new THREE.Mesh(H().hairGeometry(i, HEAD_R), mat(0x3a2818, 0.85));
            cap.scale.setScalar(1.015);
            g.add(head, cap);
            scene.add(g);
            thumbR.render(scene, cam);
            out.push({ index: i, id: info.id, sex: info.sex, age: info.age, skin: info.skin, url: thumbR.domElement.toDataURL('image/png') });
            scene.remove(g);
        }
        return out;
    }

    // miniature degli allenatori: i corpi del gioco (src/game/People3D.js) coi colori e lo stemma della squadra, come in panchina
    const COACHES = ['coach_1', 'coach_2', 'coach_3', 'coach_4', 'coach_5', 'coach_6', 'coach_7', 'coach_woman_1'];
    let coachR = null;
    async function coachThumbnails(team, w, h) {
        const API = window.HIL_PEOPLE3D;
        if (!API) return [];
        const c = team.colors || {}, crest = '/assets/logos/' + (team.logo || team.id + '.png'), people = COACHES.filter(m => API.data(m)).map(m => {
            const p = API.create({ model: m, lod: 'hi', colors: API.staffColors(m, c.coachJacket || '#dc2626', c.staffJacket || '#09090b'), crest }), P = p.pivots;
            P.armL.rotation.set(0.02, 0, -0.17); P.armR.rotation.set(0.02, 0, 0.17); P.elbowL.rotation.x = P.elbowR.rotation.x = 0.25;
            return { m, p };
        });
        if (!coachR) {
            coachR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
            coachR.outputColorSpace = THREE.LinearSRGBColorSpace;
        }
        coachR.setSize(w, h);
        const scene = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 2.6), cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 20);
        l.position.set(-1.6, 3, -3); scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2), l);
        cam.position.set(-1.1, 1.35, -4.9); cam.lookAt(0, 0.98, 0);
        const shoot = () => people.map(({ m, p }) => { scene.add(p.root); coachR.render(scene, cam); scene.remove(p.root); return { id: m, url: coachR.domElement.toDataURL('image/png') }; });
        shoot();                                             // prepara i materiali: solo dopo si sa quali immagini servono
        const t0 = performance.now();
        while (performance.now() - t0 < 8000 && API.textures().some(t => !t.image)) await new Promise(r => setTimeout(r, 60));
        const out = shoot();
        people.forEach(({ p }) => p.dispose());
        return out;
    }

    // divisa addosso a un giocatore e, per ogni stile di pantaloni, le gambe con i colori scelti. looks: [{ id, colors }], il primo a figura intera
    let kitR = null;
    async function kitThumbnails(team, key, looks) {
        const API = window.HIL_PLAYER3D, keys = Object.keys(team.kits || {}), src = (team.jerseys || [])[keys.indexOf(key)], kit = window.HIL_BODIES3D && src && window.HIL_BODIES3D.kitOf(src);
        const q = (team.players || []).find(p => p.pos !== 'G' && window.HIL_PLAYER3D.modelFor(p) !== 3) || {};
        if (!API || !kit || !window.HIL_BODIES3D.hasKit({ kit })) return {};
        if (!kitR) { kitR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); kitR.outputColorSpace = THREE.LinearSRGBColorSpace; }
        const p = API.create({ kit, colors: looks[0].colors, number: q.num, name: q.name, helmet: 'visor', lod: 'hi', head: { face: H().variantInfo(Math.max(0, H().findVariant(q.face || ''))).id, facial: 'none', hair: q.hairColor || '#2a1d14' } }), P = p.pivots;
        P.armL.rotation.set(0.08, 0, -0.2); P.armR.rotation.set(0.08, 0, 0.2); P.elbowL.rotation.x = P.elbowR.rotation.x = 0.28; P.legL.rotation.z = -0.07; P.legR.rotation.z = 0.07;
        const scene = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 2.6), cam = new THREE.PerspectiveCamera(14, 1, 0.1, 30);
        l.position.set(-2.4, 3, -3); scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2), l, p.root);
        const view = (w, h, y, d) => { kitR.setSize(w, h); cam.aspect = w / h; cam.position.set(-d * 0.6, y + 0.25, -d * 0.8); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); };
        const shoot = () => looks.map((k, i) => {
            if (i < 2) view(...(i ? [168, 210, 0.5, 4.9] : [300, 520, 0.99, 8.9]));
            p.setKit(kit, k.colors); kitR.render(scene, cam); return kitR.domElement.toDataURL('image/png');
        });
        let out = shoot(); const t0 = performance.now();     // prima passata: prepara i materiali e chiede le immagini
        while (performance.now() - t0 < 8000 && API.textures().some(t => !t.image)) { await new Promise(r => setTimeout(r, 60)); out = null; }
        out = out || shoot(); p.dispose(true);
        return Object.fromEntries(looks.map((k, i) => [k.id, out[i]]));
    }

    // mascotte del palazzetto: il corpo del gioco che saluta; i dati si caricano solo quando servono
    async function mascotThumbnail(model, w, h) {
        const API = window.HIL_PEOPLE3D;
        if (!API) return null;
        if (!API.data(model)) await new Promise((ok, no) => {
            const s = document.createElement('script'); s.src = `/src/game/people3d/${model}.js`; s.onload = ok; s.onerror = no; document.head.appendChild(s);
        });
        const p = API.create({ model, lod: 'hi' }), P = p.pivots, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        P.armR.rotation.z = 2.15; P.elbowR.rotation.z = 0.4; P.armL.rotation.set(0.1, 0, -0.35); P.elbowL.rotation.x = 0.4; P.head.rotation.y = 0.1;
        r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setSize(w, h);
        const scene = new THREE.Scene(), l = new THREE.DirectionalLight(0xffffff, 2.6), cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 20);
        l.position.set(-1.6, 3, -3); scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2), l, p.root);
        cam.position.set(-1.6, 1.4, -5.6); cam.lookAt(0.05, 1.05, 0);
        r.render(scene, cam);                                // prepara i materiali: solo dopo si sa quali immagini servono
        const t0 = performance.now();
        while (performance.now() - t0 < 8000 && API.textures().some(t => !t.image)) await new Promise(f => setTimeout(f, 60));
        r.render(scene, cam);
        const url = r.domElement.toDataURL('image/png');
        p.dispose(); r.dispose(); r.forceContextLoss();
        return url;
    }

    window.PlayerPreview = PlayerPreview;
    window.PlayerPreview.mascotThumbnail = mascotThumbnail;
    window.PlayerPreview.coachThumbnails = coachThumbnails;
    window.PlayerPreview.kitThumbnails = kitThumbnails;
    window.PlayerPreview.faceThumbnails = faceThumbnails;
    window.PlayerPreview.texturesReady = texturesReady;
    window.PlayerPreview.bodyScale = bodyScale;
})();
