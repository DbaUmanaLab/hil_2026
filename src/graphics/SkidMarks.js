// --- src/graphics/SkidMarks.js ---
// Segni scuri dei pattini sul pavimento dopo le frenate brusche (hockey stop), solo in grafica Ultra.
// Proiettati sul pavimento della pista con DecalGeometry (three/addons/geometries/DecalGeometry.js, in
// src/vendor/three-addons.min.js -> window.THREE_ADDONS) e orientati lungo la scivolata.
// Object pool: al massimo POOL decalcomanie insieme; ognuna sfuma in LIFE secondi e, se ne serve una nuova
// col pool pieno, si riusa la più vecchia (FIFO). La geometria vecchia si libera a ogni riuso: niente
// accumulo di memoria né cali di FPS.
//   HIL_SKIDS.setFloor(mesh)            pavimento su cui proiettare (null: segni spenti)
//   HIL_SKIDS.track(skater, speed, dt)  dal ciclo dei giocatori: un segno per pattino all'inizio di una frenata
//   HIL_SKIDS.update(dt)                sfumatura; HIL_SKIDS.clear() toglie tutto
(function () {
    if (typeof THREE === 'undefined') return;
    const POOL = 14, LIFE = 9, OPACITY = 0.7;
    const pool = [];
    let floor = null, next = 0, tex = null;

    function streakTexture() {
        if (tex) return tex;
        const W = 256, H = 32;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const g = c.getContext('2d');
        const img = g.createImageData(W, H);
        // gomma sul pavimento: banda scura piena al centro, bordi sfumati, più chiara alle estremità,
        // con piccole variazioni lungo la striscia (ruote che mordono a tratti)
        let seed = 5;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const along = [];
        for (let x = 0; x < W; x++) along.push(0.75 + 0.25 * rnd());
        for (let x = 0; x < W; x++) {
            const u = x / (W - 1);
            const ends = Math.min(1, u / 0.12, (1 - u) / 0.2);          // inizio netto, coda che si perde
            const k = (along[x] + along[Math.max(0, x - 1)] + along[Math.min(W - 1, x + 1)]) / 3;
            for (let y = 0; y < H; y++) {
                const v = Math.abs((y + 0.5) / H - 0.5) * 2;              // 0 al centro, 1 ai bordi
                const across = 1 - Math.pow(v, 2.2);
                const a = Math.max(0, across) * ends * k * 0.92;
                const i = (y * W + x) * 4;
                img.data[i] = 24; img.data[i + 1] = 21; img.data[i + 2] = 19; img.data[i + 3] = Math.round(a * 255);
            }
        }
        g.putImageData(img, 0, 0);
        tex = new THREE.CanvasTexture(c);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }
    function slot() {
        if (pool.length < POOL) {
            const mat = new THREE.MeshBasicMaterial({
                map: streakTexture(), transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide,
                polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
            });
            mat.userData.noBoost = true;
            const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
            mesh.renderOrder = 2;
            mesh.frustumCulled = false;
            const p = { mesh, life: 0 };
            pool.push(p);
            return p;
        }
        const p = pool[next];                     // il più vecchio
        next = (next + 1) % POOL;
        return p;
    }

    const _pos = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _size = new THREE.Vector3();
    const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(0, 1, 0);
    // striscia centrata in center, lungo (dirX, dirZ), lunga length
    function emit(center, dirX, dirZ, length) {
        const D = window.THREE_ADDONS && window.THREE_ADDONS.DecalGeometry;
        if (!D || !floor || !floor.parent) return;
        const l = Math.hypot(dirX, dirZ) || 1;
        _x.set(dirX / l, 0, dirZ / l);
        _y.crossVectors(_z, _x);                   // base destrorsa: x lungo la scivolata, z verso l'alto
        _m.makeBasis(_x, _y, _z);
        _e.setFromRotationMatrix(_m);
        _pos.copy(center);
        _pos.y = 0;
        _size.set(length, 0.11, 0.4);
        const p = slot();
        let geo;
        try { geo = new D(floor, _pos, _e, _size); } catch (e) { return; }
        // qualche millimetro sopra il pavimento: con la profondità logaritmica il polygonOffset non basta
        geo.translate(0, 0.006, 0);
        p.mesh.geometry.dispose();
        p.mesh.geometry = geo;
        p.life = LIFE;
        p.mesh.material.opacity = OPACITY;
        if (p.mesh.parent !== floor.parent) floor.parent.add(p.mesh);
    }

    const _w = new THREE.Vector3(), _c = new THREE.Vector3();
    // Frenata decisa da velocità sostenuta: all'inizio si annota dove sono i pattini, alla fine (o dopo 0,7 s)
    // si disegna per ciascun pattino la striscia del tratto percorso strisciando.
    function track(s, speed, dt) {
        if (!floor || !s || s.isGoalie) return;
        const b = s.brakeAmt || 0;
        s._skidCd = Math.max(0, (s._skidCd || 0) - dt);
        const sk = [s.leftSkate, s.rightSkate];
        // rimesso al suo posto (ingaggio, inizio periodo, cambio): la frenata in corso non vale più, altrimenti la striscia
        // andrebbe dal punto di prima a quello nuovo, da una parte all'altra della pista
        const p = s.mesh.position, jump = s._skidAt ? Math.hypot(p.x - s._skidAt.x, p.z - s._skidAt.z) : 0;
        (s._skidAt = s._skidAt || { x: 0, z: 0 }).x = p.x; s._skidAt.z = p.z;
        if (jump > 0.5 + 20 * dt) { s._skid = null; s._skidPrev = b; return; }
        if (!s._skid && b > 0.45 && (s._skidPrev || 0) <= 0.45 && speed > 4 && s._skidCd <= 0 && s.mesh.position.y < 0.05) {
            s._skid = { t: 0, starts: sk.map(k => k ? k.getWorldPosition(new THREE.Vector3()) : null) };
        } else if (s._skid) {
            s._skid.t += dt;
            if (b < 0.25 || s._skid.t > 0.7 || s.mesh.position.y > 0.05) {
                sk.forEach((k, i) => {
                    const a = s._skid.starts[i];
                    if (!k || !a) return;
                    k.getWorldPosition(_w);
                    const dx = _w.x - a.x, dz = _w.z - a.z, len = Math.hypot(dx, dz);
                    if (len < 0.25 || len > 0.6 + 14 * s._skid.t) return;      // più di quanto si possa strisciare in quel tempo
                    _c.set((a.x + _w.x) / 2, 0, (a.z + _w.z) / 2);
                    emit(_c, dx, dz, len + 0.15);
                });
                s._skid = null;
                s._skidCd = 0.6;
            }
        }
        s._skidPrev = b;
    }
    function update(dt) {
        pool.forEach(p => {
            if (p.life <= 0) return;
            p.life -= dt;
            p.mesh.material.opacity = OPACITY * Math.max(0, Math.min(1, p.life / 3));
            if (p.life <= 0) p.mesh.visible = false;
            else p.mesh.visible = true;
        });
    }
    function clear() {
        pool.forEach(p => { p.life = 0; p.mesh.visible = false; if (p.mesh.parent) p.mesh.parent.remove(p.mesh); });
    }
    function setFloor(mesh) { clear(); floor = mesh || null; }

    window.HIL_SKIDS = { setFloor, track, update, clear, get active() { return pool.filter(p => p.life > 0).length; }, _pool: pool };
})();
