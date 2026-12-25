// =====================================================================
// Anteprima 3D del giocatore nell'editor (non fa parte del gioco).
// Usa le stesse teste del gioco (src/game/Heads.js: volto, pelle, barba, capelli) e le stesse regole di
// src/game/People.js per altezza e corporatura, così quello che si vede qui è quello che si vede in pista.
// Il corpo è un manichino semplificato con i colori della divisa scelta; i guanti sono quelli modellati del gioco.
// =====================================================================
(function () {
    'use strict';
    THREE.ColorManagement.enabled = false;          // come il gioco (modalità classica): colori usati così come sono

    const HEAD_R = 0.128;                           // raggio della testa dei giocatori nel gioco
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const hex = v => (typeof v === 'number' ? v : parseInt(String(v || '#888888').replace('#', ''), 16));
    const H = () => window.HIL_HEADS;
    const PK = () => (window.HIL_PLAYER_KIT && window.HIL_PLAYER_KIT.hasGloves && window.HIL_PLAYER_KIT.hasGloves() ? window.HIL_PLAYER_KIT : null);

    // stesse regole di People.applySkaterLook
    function bodyScale(height, weight) {
        const h = clamp((+height || 181) / 181, 0.86, 1.1);
        const bmi = (+weight || 80) / Math.pow((+height || 181) / 100, 2);
        const w = clamp(Math.sqrt(bmi / 24), 0.88, 1.15);
        return { h, w, wl: 1 + (w - 1) * 0.7 };
    }
    const FACIAL_OK = { none: 1, stubble: 1, beard: 1, mustache: 1, full: 1 };

    const mat = (color, rough = 0.6, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: hex(color), roughness: rough, metalness: 0 }, extra || {}));

    // maglia: colore della divisa, bande del colore secondario, numero davanti e dietro, cognome dietro
    function jerseyTexture(kit, secondary, num, name) {
        const c = document.createElement('canvas');
        c.width = 1024; c.height = 512;
        const g = c.getContext('2d');
        const prim = '#' + hex(kit.primary).toString(16).padStart(6, '0');
        g.fillStyle = prim;
        g.fillRect(0, 0, c.width, c.height);
        const lum = (() => { const v = hex(kit.primary); return (0.299 * (v >> 16 & 255) + 0.587 * (v >> 8 & 255) + 0.114 * (v & 255)) / 255; })();
        let sec = secondary || (lum > 0.6 ? '#14235a' : '#ffffff');
        if (sec.toLowerCase() === prim.toLowerCase()) sec = lum > 0.6 ? '#14235a' : '#ffffff';
        g.fillStyle = sec;
        g.fillRect(0, 418, c.width, 26);                     // banda all'orlo
        g.fillRect(0, 462, c.width, 12);
        g.fillStyle = sec;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 8;
        g.strokeStyle = lum > 0.6 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)';
        const n = String(num || '');
        // davanti (centro della texture)
        g.font = '900 120px Arial, sans-serif';
        g.strokeText(n, 512, 210); g.fillText(n, 512, 210);
        // dietro (ai bordi: la texture si chiude sulla schiena)
        g.font = '900 170px Arial, sans-serif';
        [0, 1024].forEach(x => { g.strokeText(n, x, 250); g.fillText(n, x, 250); });
        g.font = '800 44px Arial, sans-serif';
        const nm = String(name || '').toUpperCase().slice(0, 14);
        // il cognome a cavallo della cucitura: metà a destra, metà a sinistra
        [0, 1024].forEach(x => g.fillText(nm, x, 105));
        const t = new THREE.CanvasTexture(c);
        t.anisotropy = 4;
        return t;
    }

    function lathe(points, segs) {
        return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs || 40);
    }

    // ---------- manichino
    function buildPlayer(p, team, kitKey, opts) {
        const isG = p.pos === 'G';
        const kits = team.kits || {};
        const kit = kits[kitKey] || kits[Object.keys(kits)[0]] || { primary: '#1e293b', pants: '#111111', helmet: '#111111', glove: '#111111' };
        const colors = team.colors || {};
        const female = String(p.gender || '').toUpperCase() === 'F';
        const variant = H() ? Math.max(0, H().findVariant(p.face || '')) : 0;
        const vInfo = H() ? H().variantInfo(variant) : { skin: 0xd3a68a };
        const skin = mat(vInfo.skin, 0.6);
        const sc = bodyScale(p.height, p.weight);

        const root = new THREE.Group();
        const body = new THREE.Group();
        root.add(body);
        const jersey = mat(0xffffff, 0.72, { map: jerseyTexture(kit, colors.secondary, p.num, p.name) });
        const prim = mat(kit.primary, 0.7);
        const socks = mat(kit.socks || kit.primary, 0.75);       // calzettoni: colore scelto o, in automatico, quello della divisa
        const pants = mat(kit.pants, 0.6);
        const helmetM = new THREE.MeshPhysicalMaterial({ color: hex(kit.helmet), roughness: 0.25, metalness: 0.1, clearcoat: 0.8 });
        const glove = mat(kit.glove, 0.5);
        const black = mat(0x141416, 0.4);
        const wheel = mat(0xf5c518, 0.35);
        const white = mat(0xf3f4f6, 0.45);
        const add = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; (parent || body).add(o); return o; };

        // pattini (o pattini da portiere) e gambe
        [-1, 1].forEach(sd => {
            const x = sd * 0.115;
            add(new THREE.BoxGeometry(0.1, 0.13, 0.27), black, x, 0.14, 0.02);
            add(new THREE.BoxGeometry(0.03, 0.03, 0.3), mat(0xd9dde2, 0.25, { metalness: 0.7 }), x, 0.07, 0.02);
            for (let i = 0; i < 4; i++) {
                const w = add(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 18), wheel, x, 0.036, -0.1 + i * 0.075);
                w.rotation.z = Math.PI / 2;
            }
            const shin = add(lathe([[0.058, 0], [0.072, 0.18], [0.078, 0.32], [0.07, 0.36]]), isG ? white : socks, x, 0.2, 0);
            const thigh = add(lathe([[0.075, 0], [0.088, 0.16], [0.1, 0.32]]), pants, x, 0.52, 0);
            shin.scale.set(sc.wl, 1, sc.wl); thigh.scale.set(sc.wl, 1, sc.wl);
            if (isG) {   // gambali del portiere
                const pad = add(new THREE.BoxGeometry(0.25, 0.7, 0.13), white, x * 1.05, 0.42, 0.08);
                const roll = add(new THREE.BoxGeometry(0.26, 0.05, 0.14), prim, x * 1.05, 0.56, 0.085);
                pad.scale.x = sc.wl; roll.scale.x = sc.wl;
            }
        });
        // braghe e busto
        const gW = isG ? 1.12 : 1;
        const shorts = add(lathe([[0.19 * gW, 0], [0.21 * gW, 0.12], [0.2 * gW, 0.26], [0.17, 0.3]]), pants, 0, 0.72, 0);
        shorts.scale.set(sc.w, 1, 0.78 * sc.w);
        const tW = isG ? 1.16 : 0.92, tD = isG ? 1.28 : 0.86;
        const torso = add(lathe([[0.255 * tW, 0], [0.24 * tW, 0.18], [0.25 * tW, 0.34], [0.28 * tW, 0.46], [0.27 * tW, 0.52], [0.17, 0.58], [0.07, 0.61]], 48), jersey, 0, 0.94, 0);
        torso.scale.set(sc.w, 1, (0.7 * tD) * (1 + (sc.w - 1) * 0.85));
        torso.rotation.y = Math.PI;                          // centro della texture (numero piccolo) davanti
        add(new THREE.CylinderGeometry(0.055, 0.06, 0.08, 16), skin, 0, 1.56, 0);

        // braccia: un po' in avanti, a tenere il bastone
        const shoulderX = (isG ? 0.31 : 0.27) * (1 + (sc.w - 1) * 0.9);
        const arms = [];
        [-1, 1].forEach(sd => {
            const arm = new THREE.Group();
            arm.position.set(sd * shoulderX, 1.44, 0);
            arm.rotation.x = -0.55;
            arm.rotation.z = sd * 0.18;
            body.add(arm);
            const up = add(new THREE.CylinderGeometry(0.06, 0.055, 0.3, 16), jersey, 0, -0.15, 0, arm);
            up.scale.set(sc.wl, 1, sc.wl);
            const fore = new THREE.Group();
            fore.position.y = -0.3;
            fore.rotation.x = -0.7;
            arm.add(fore);
            add(new THREE.CylinderGeometry(0.052, 0.045, 0.26, 16), jersey, 0, -0.13, 0, fore);
            if (!isG && PK()) {
                // guanto modellato del gioco (src/game/PlayerKit.js), nei colori reali dei guanti; dorso verso l'esterno
                const g = PK().buildGlove(sd, fore, { position: new THREE.Vector3(0, -0.3, 0) }, hex(kit.glove), false);
                g.rotation.y = -sd * 0.5;
            } else {
                const gl = add(new THREE.BoxGeometry(isG && sd > 0 ? 0.2 : 0.1, isG && sd > 0 ? 0.26 : 0.12, isG && sd > 0 ? 0.08 : 0.1), glove, 0, -0.3, 0, fore);
                if (isG && sd < 0) { gl.geometry = new THREE.CylinderGeometry(0.11, 0.11, 0.05, 24); gl.rotation.z = Math.PI / 2; }
            }
            arms.push(arm);
        });
        // bastone
        const stick = new THREE.Group();
        stick.position.set(0.1, 0.95, 0.42);
        stick.rotation.x = 0.45;
        stick.rotation.z = -0.28;
        body.add(stick);
        add(new THREE.BoxGeometry(0.03, 1.15, 0.025), black, 0, -0.35, 0, stick);
        add(new THREE.BoxGeometry(isG ? 0.09 : 0.06, isG ? 0.38 : 0.08, 0.02), black, 0.0, -0.95, 0, stick);
        add(new THREE.BoxGeometry(0.3, 0.07, 0.02), black, -0.12, -1.12, 0.02, stick).rotation.z = 0.05;

        // testa: quella del gioco
        const headGroup = new THREE.Group();
        headGroup.position.set(0, 1.6 + HEAD_R * 0.86, 0.01);
        headGroup.rotation.y = -Math.PI / 2;                 // volto (+X) verso la telecamera (+Z)
        root.add(headGroup);
        if (H()) {
            const facial = female ? 'none' : (FACIAL_OK[p.facialHair] ? p.facialHair : 'none');
            const hairCol = hex(p.hairColor || '#2a1d14');
            const head = new THREE.Mesh(H().geometry(variant, HEAD_R, 'hi'), H().material(variant, { facial, hair: hairCol }));
            head.castShadow = true;
            headGroup.add(head);
            const cap = new THREE.Mesh(H().hairGeometry(variant, HEAD_R), mat(hairCol, 0.85));
            cap.scale.setScalar(1.015);
            headGroup.add(cap);
            if (female && !opts.helmet && H().hasLongHair(variant)) {
                const lg = H().longHairGeometry(variant, HEAD_R, 'bob');
                if (lg) headGroup.add(new THREE.Mesh(lg, mat(hairCol, 0.85, { side: THREE.DoubleSide })));
            }
        } else {
            headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 32, 24), skin));
        }
        if (opts.helmet) {
            const hel = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R * 1.27, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.45), helmetM);
            hel.position.set(-0.012, 0.02, 0);
            hel.castShadow = true;
            headGroup.add(hel);
            if (isG) {   // gabbia della maschera
                const cage = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R * 1.3, 18, 10, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.35, Math.PI * 0.4),
                    new THREE.MeshStandardMaterial({ color: 0xdddddd, wireframe: true }));
                cage.rotation.y = Math.PI / 2;
                headGroup.add(cage);
            }
        }
        root.scale.setScalar(sc.h);
        root.userData = { headY: headGroup.position.y * sc.h, h: sc.h };
        return root;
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
        key.shadow.mapSize.set(1024, 1024);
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
        this.helmet = false;
        this.spin = true;
        this.camT = { y: 1, dist: 5.4 };
        this.cam = { y: 1, dist: 5.4 };

        // trascinare per ruotare
        let drag = null;
        const el = renderer.domElement;
        el.style.touchAction = 'none';
        el.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw: this.yaw }; this.spin = false; el.setPointerCapture(e.pointerId); el.classList.add('dragging'); });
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
            this.cam.y += (this.camT.y - this.cam.y) * k;
            this.cam.dist += (this.camT.dist - this.cam.dist) * k;
            if (this.player) this.player.rotation.y = this.yaw;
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
    PlayerPreview.prototype.aim = function () {
        const u = this.player ? this.player.userData : { headY: 1.7, h: 1 };
        if (this.view === 'face') { this.camT.y = u.headY + 0.01; this.camT.dist = 1.15; }
        else { this.camT.y = 1.02; this.camT.dist = 5.6; }
    };
    PlayerPreview.prototype.update = function (player, team, kitKey) {
        if (this.player) {
            this.scene.remove(this.player);
            this.player.traverse(o => { if (o.isMesh && o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); });
        }
        if (!player) { this.player = null; return; }
        this.player = buildPlayer(player, team, kitKey, { helmet: this.helmet });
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

    window.PlayerPreview = PlayerPreview;
    window.PlayerPreview.faceThumbnails = faceThumbnails;
    window.PlayerPreview.texturesReady = texturesReady;
    window.PlayerPreview.bodyScale = bodyScale;
})();
