// --- src/game/Physics.js ---
// Fisica del disco con Rapier (@dimforge/rapier3d-compat, src/vendor/rapier.min.js) e linea di porta con
// three-mesh-bvh (src/vendor/mesh-bvh.min.js). Script classico: usa THREE e, quando ci sono, RAPIER e MeshBVHLib.
//
// RAPIER (solo se il browser ha WebAssembly; altrimenti resta la fisica di index.html):
//  - si carica a parte (il file è grande) appena parte il gioco: HIL_PHYSICS.load() -> Promise<boolean>,
//    che risolve dopo `await RAPIER.init()`. Le partite partono solo dopo (whenReady in index.html).
//  - mondo statico: pavimento, balaustre dritte e curve (archi a segmenti) alte quanto serve a tenere il disco
//    in pista come prima, porte con pali, traversa e reti (posteriore, laterali e tetto) poco elastiche.
//  - disco: corpo dinamico con CCD (niente "tunnel" attraverso balaustre e reti anche a 40 m/s), cilindro
//    76 x 25 mm, sempre piatto. La rotazione su sé stesso (effetto dei tiri) si conserva a lungo (smorzamento
//    basso, SPIN_DAMPING) ma è tenuta fuori dal solutore: con l'attrito sul cilindro Rapier la trasformava
//    in una deriva laterale di metri. Il corpo ha comunque angularDamping basso.
//  - giocatori e arbitri in pista: capsule cinematiche che seguono i modelli; il disco ci rimbalza contro solo
//    quando è sollevato (tiri alti contro il corpo). A terra conduzione, ricezione, contrasti e parate restano
//    della logica di gioco (stecca, portiere): con le capsule sempre attive il disco rimbalzava sul corpo prima
//    di arrivare alla stecca. Esclusi sempre portieri, portatore e chi ha appena tirato o passato.
//  - fondo: attrito radente (slide), resistenza (drag), rimbalzo a terra e sulla balaustra secondo il
//    pavimento del palazzetto (PUCK_SURFACES di index.html), come nella fisica di riserva.
//  Il gioco resta il padrone dello stato: a ogni passo posizione e velocità del disco (anche quelle scritte
//  da stecche, tiri, ingaggi) vanno nel corpo Rapier, si simula e si rileggono.
//
// LINEA DI PORTA (three-mesh-bvh): un piano invisibile per porta, a un raggio di disco oltre la linea
// (il gol c'è quando il disco l'ha superata tutta), largo quanto la luce fra i pali e alto fino alla
// traversa. Il segmento percorso dal centro del disco nel passo si interseca col piano (raycast accelerato
// dal BVH): l'istante del gol non dipende dagli FPS né dalla velocità del tiro.
(function () {
    if (typeof THREE === 'undefined') return;

    // ------------------------------------------------------------------ BVH (raycast accelerati)
    const BVH = window.MeshBVHLib || null;
    if (BVH) {
        THREE.BufferGeometry.prototype.computeBoundsTree = BVH.computeBoundsTree;
        THREE.BufferGeometry.prototype.disposeBoundsTree = BVH.disposeBoundsTree;
        THREE.Mesh.prototype.raycast = BVH.acceleratedRaycast;
    }
    // prepara il BVH sulle geometrie di un oggetto (porte, reti, bastoni...): una volta per geometria
    function prepareBVH(root, minTris = 0) {
        if (!BVH || !root) return;
        root.traverse(o => {
            if (!o.isMesh || o.isSkinnedMesh || !o.geometry || o.geometry.boundsTree) return;
            const g = o.geometry;
            const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
            if (n >= minTris) { try { g.computeBoundsTree(); } catch (e) { /* geometria non adatta */ } }
        });
    }

    const goalPlanes = [];        // { side, mesh }
    const rc = new THREE.Raycaster();
    rc.firstHitOnly = true;
    const _dir = new THREE.Vector3();
    function setupGoalLines(cfg) {
        goalPlanes.forEach(g => { if (g.mesh.parent) g.mesh.parent.remove(g.mesh); if (g.mesh.geometry.disposeBoundsTree) g.mesh.geometry.disposeBoundsTree(); });
        goalPlanes.length = 0;
        const { goalOffsetZ, hw, h, r, scene } = cfg;
        [1, -1].forEach(side => {
            const geo = new THREE.PlaneGeometry(2 * hw, h, 8, 4);
            const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
            mesh.position.set(0, h / 2, side * (goalOffsetZ + r));
            mesh.visible = false;               // escluso dal disegno, non dal raycast
            mesh.updateMatrixWorld(true);
            if (geo.computeBoundsTree) geo.computeBoundsTree();
            if (scene) scene.add(mesh);
            goalPlanes.push({ side, mesh });
        });
    }
    // il centro del disco è passato da prev a cur: ha superato del tutto una linea di porta entrando in porta?
    // Restituisce il lato (+1 porta a z positivo, -1 negativo) o 0.
    function goalLineCrossed(prev, cur) {
        if (!goalPlanes.length) return 0;
        _dir.subVectors(cur, prev);
        const len = _dir.length();
        if (len < 1e-6) return 0;
        _dir.divideScalar(len);
        for (const g of goalPlanes) {
            if (g.side * _dir.z <= 0) continue;                     // solo entrando in porta
            rc.set(prev, _dir);
            rc.near = 0; rc.far = len + 1e-4;
            g.mesh.visible = true;
            const hit = rc.intersectObject(g.mesh, false);
            g.mesh.visible = false;
            if (hit.length) return g.side;
        }
        return 0;
    }

    // ------------------------------------------------------------------ RAPIER
    const api = {
        available: false,          // Rapier caricato e inizializzato
        active: false,             // mondo della partita pronto
        load, whenReady, buildRink, stepPuck, setSurface, prepareBVH, setupGoalLines, goalLineCrossed,
        get bvh() { return !!BVH; }
    };
    let loading = null;
    function load() {
        if (loading) return loading;
        const wasm = typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
        if (!wasm) { console.info('[fisica] WebAssembly assente: fisica di riserva'); loading = Promise.resolve(false); return loading; }
        loading = new Promise(resolve => {
            const ready = () => window.RAPIER.init().then(() => { api.available = true; resolve(true); })
                .catch(e => { console.warn('[fisica] Rapier non inizializzato, fisica di riserva', e); resolve(false); });
            if (window.RAPIER) { ready(); return; }
            const sc = document.createElement('script');
            const base = document.currentScript ? document.currentScript.src : location.href;
            sc.src = new URL('../vendor/rapier.min.js', base).href;
            sc.async = true;
            sc.onload = () => (window.RAPIER ? ready() : resolve(false));
            sc.onerror = () => { console.warn('[fisica] src/vendor/rapier.min.js non caricato, fisica di riserva'); resolve(false); };
            document.head.appendChild(sc);
        });
        return loading;
    }
    // esegue fn quando Rapier è pronto (o non disponibile): mai più di maxWait ms di attesa
    function whenReady(fn, maxWait = 8000) {
        let done = false;
        const go = () => { if (!done) { done = true; fn(api.available); } };
        load().then(go);
        setTimeout(go, maxWait);
    }

    let world = null, puckBody = null, puckCol = null, floorCol = null, boardCols = [], eventQueue = null;
    const postHandles = new Set();
    const players = new Map();      // skater -> { body, col }
    let G = 24;                      // gravità del disco (come la fisica di riserva)
    const SPIN_DAMPING = 0.35;       // 1/s sul pavimento (in aria quasi niente): l'effetto dura qualche secondo
    let onPost = null, lastSurface = null;

    // cfg: { rinkWidth, rinkLength, cornerRadius, goalOffsetZ, goal: { hw, h, d, postR }, puckRadius, puckHeight, gravity, surface }
    function buildRink(cfg) {
        api.active = false;
        if (!api.available) return false;
        const R = window.RAPIER;
        try {
            if (world) { world.free(); world = null; }
            players.clear(); postHandles.clear(); boardCols = [];
            G = Math.abs(cfg.gravity || 24);
            world = new R.World({ x: 0, y: -G, z: 0 });
            eventQueue = new R.EventQueue(true);
            const fixed = world.createRigidBody(R.RigidBodyDesc.fixed());
            const halfW = cfg.rinkWidth / 2, halfL = cfg.rinkLength / 2, cr = cfg.cornerRadius;
            const T = 0.25, H = 6;                                  // spessore e altezza delle balaustre di simulazione
            // pavimento
            floorCol = world.createCollider(R.ColliderDesc.cuboid(halfW + 2, 0.5, halfL + 2).setTranslation(0, -0.5, 0), fixed);
            const board = (desc) => { const c = world.createCollider(desc, fixed); boardCols.push(c); return c; };
            // lati dritti (la faccia interna coincide col bordo della pista)
            const cxL = halfW - cr, czL = halfL - cr;
            [-1, 1].forEach(s => {
                board(R.ColliderDesc.cuboid(T, H, czL).setTranslation(s * (halfW + T), H, 0));
                board(R.ColliderDesc.cuboid(cxL, H, T).setTranslation(0, H, s * (halfL + T)));
            });
            // angoli: archi di 16 segmenti tangenti (scatole sottili ruotate)
            const N = 16;
            [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
                const cx = sx * cxL, cz = sz * czL;
                for (let i = 0; i < N; i++) {
                    const a0 = (i / N) * Math.PI / 2, a1 = ((i + 1) / N) * Math.PI / 2, am = (a0 + a1) / 2;
                    const nx = sx * Math.cos(am), nz = sz * Math.sin(am);           // normale verso l'esterno
                    const half = (cr + T) * Math.tan((a1 - a0) / 2) + 0.02;
                    const px = cx + nx * (cr + T), pz = cz + nz * (cr + T);
                    const yaw = Math.atan2(nx, nz);                                  // asse locale z lungo la normale
                    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
                    board(R.ColliderDesc.cuboid(half, H, T).setTranslation(px, H, pz).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
                }
            });
            // porte: pali e traversa rigidi, reti morbide (poco elastiche, molto attrito)
            const { hw, h, d, postR } = cfg.goal;
            [1, -1].forEach(side => {
                const zl = side * cfg.goalOffsetZ;
                [-hw, hw].forEach(x => {
                    const c = world.createCollider(R.ColliderDesc.cylinder(h / 2, postR).setTranslation(x, h / 2, zl)
                        .setRestitution(0.6).setFriction(0.2).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), fixed);
                    postHandles.add(c.handle);
                });
                const qBar = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
                const bar = world.createCollider(R.ColliderDesc.cylinder(hw, postR).setTranslation(0, h, zl)
                    .setRotation({ x: qBar.x, y: qBar.y, z: qBar.z, w: qBar.w }).setRestitution(0.6).setFriction(0.2)
                    .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), fixed);
                postHandles.add(bar.handle);
                const net = (desc) => world.createCollider(desc.setRestitution(0.15).setFriction(0.9)
                    .setRestitutionCombineRule(R.CoefficientCombineRule.Min), fixed);
                net(R.ColliderDesc.cuboid(hw, h / 2, 0.02).setTranslation(0, h / 2, zl + side * (d + 0.02)));       // fondo
                [-1, 1].forEach(sx => net(R.ColliderDesc.cuboid(0.02, h / 2, d / 2).setTranslation(sx * (hw + 0.02), h / 2, zl + side * d / 2)));
                net(R.ColliderDesc.cuboid(hw, 0.02, d / 2).setTranslation(0, h + 0.02, zl + side * d / 2));          // tetto
            });
            // disco
            const r = cfg.puckRadius, hh = cfg.puckHeight / 2;
            puckBody = world.createRigidBody(R.RigidBodyDesc.dynamic()
                .setTranslation(0, hh, 0)
                .setCcdEnabled(true)
                .setAngularDamping(0.05)
                .enabledRotations(false, false, false)         // piatto; la rotazione su sé stesso è a parte (spin)
                .setCanSleep(false));
            puckCol = world.createCollider(R.ColliderDesc.cylinder(hh, r).setMass(0.1)
                .setFriction(1).setFrictionCombineRule(R.CoefficientCombineRule.Multiply)
                .setRestitution(0).setRestitutionCombineRule(R.CoefficientCombineRule.Max)
                .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), puckBody);
            lastSurface = null;
            setSurface(cfg.surface);
            api.active = true;
            return true;
        } catch (e) {
            console.warn('[fisica] mondo Rapier non creato, fisica di riserva', e);
            if (world) { try { world.free(); } catch (er) { /* già liberato */ } }
            world = null; api.active = false;
            return false;
        }
    }
    // fondo del palazzetto: attrito radente slide (m/s²) = μ·g, rimbalzo a terra e sulla balaustra
    function setSurface(surf) {
        if (!world || !surf || surf === lastSurface) return;
        lastSurface = surf;
        floorCol.setFriction(Math.max(0.001, surf.slide / G));
        floorCol.setRestitution(surf.bounce);
        boardCols.forEach(c => { c.setRestitution(surf.boards); c.setFriction(0.15); });
    }

    function playerCollider(s) {
        let p = players.get(s);
        if (p) return p;
        const R = window.RAPIER;
        const rad = s.isGoalie ? 0.34 : s.isRef ? 0.22 : 0.26;
        const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(s.mesh.position.x, 0.95, s.mesh.position.z));
        const col = world.createCollider(R.ColliderDesc.capsule(0.62, rad).setRestitution(0.25).setFriction(0.3), body);
        p = { body, col };
        players.set(s, p);
        return p;
    }

    const _v = { x: 0, y: 0, z: 0 };
    // Un passo del disco. st: { puck, vel, dt, surface, airDrag, carried, people: [skater...], ignore: Set<skater>, onPost }
    // Restituisce true se ha simulato (altrimenti il chiamante usa la fisica di riserva).
    function stepPuck(st) {
        if (!api.active || !world || !puckBody) return false;
        setSurface(st.surface);
        const p = st.puck.position, v = st.vel;
        const hh = 0.0125;
        // capsule dei giocatori in pista (solo col disco sollevato)
        const lifted = st.puck.position.y > 0.3;
        const seen = new Set();
        (st.people || []).forEach(s => {
            if (!s || !s.mesh) return;
            const pc = playerCollider(s);
            seen.add(s);
            const on = s.onIce !== false && s.mesh.visible && !s.isGoalie && !(st.ignore && st.ignore.has(s)) && !st.carried && lifted;
            pc.col.setEnabled(on);
            if (on) pc.body.setNextKinematicTranslation({ x: s.mesh.position.x, y: 0.95, z: s.mesh.position.z });
        });
        players.forEach((pc, s) => { if (!seen.has(s)) pc.col.setEnabled(false); });
        // stato del gioco -> corpo
        const prevV = { x: v.x, y: v.y, z: v.z };
        puckBody.setTranslation({ x: p.x, y: Math.max(hh, p.y), z: p.z }, true);
        puckBody.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
        const ud = st.puck.userData || (st.puck.userData = {});
        if (st.carried) ud.spin = 0;
        const grounded = p.y <= hh + 0.004;
        puckBody.setLinearDamping(grounded ? st.surface.drag : st.airDrag);
        // passi fissi di al massimo 1/120 s
        const n = Math.max(1, Math.min(8, Math.ceil(st.dt * 120)));
        world.timestep = st.dt / n;
        let postHit = 0;
        for (let i = 0; i < n; i++) {
            world.step(eventQueue);
            eventQueue.drainCollisionEvents((h1, h2, started) => {
                if (!started) return;
                if ((h1 === puckCol.handle && postHandles.has(h2)) || (h2 === puckCol.handle && postHandles.has(h1))) postHit++;
            });
        }
        const t = puckBody.translation(), lv = puckBody.linvel();
        p.set(t.x, t.y, t.z);
        v.set(lv.x, lv.y, lv.z);
        // rotazione su sé stesso: un colpo forte (cambio di velocità) dà effetto al disco, che dura a lungo
        const dv = Math.hypot(v.x - prevV.x, v.z - prevV.z);
        if (dv > 6) ud.spin = (Math.random() < 0.5 ? -1 : 1) * Math.min(40, dv * 1.2);
        ud.spin = (ud.spin || 0) * Math.exp(-SPIN_DAMPING * st.dt * (t.y <= hh + 0.004 ? 1 : 0.2));
        st.puck.rotation.y += ud.spin * st.dt;
        if (postHit && st.onPost) st.onPost(Math.hypot(prevV.x, prevV.z));
        return true;
    }

    window.HIL_PHYSICS = api;
    load();                     // si comincia a caricare subito (durante l'avviso iniziale)
})();
