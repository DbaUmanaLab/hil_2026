// --- src/game/TvCamera.js ---
// Le telecamere della diretta, come nella finale vera (videos/game.mp4). Due operatori in tribuna col teleobiettivo, uno sopra il
// tavolo dei cronometristi, una camera fissa dietro la rete. Nessuna sta in mezzo alla pista: si stringe con lo zoom, non avvicinandosi.
//   tele(o)     operatore in tribuna. o: { at: () => punto da seguire, size(k): metri inquadrati in altezza, side: 1 | -1 | 0 (sceglie lui),
//               y: altezza, dz: di quanto sta di lato, skip: persone inquadrate, lag: s di ritardo con cui segue } -> cam(k)
//   desk(o)     dall'alto dietro il tavolo, verso la pista (o.at, o.size)
//   net(s, o)   camera grandangolare dietro la rete della porta dalla parte s (segno di z)
//   cut(list)   più telecamere nella stessa scena: [[fino a che avanzamento, cam], ...]
//   apply(r)    [occhio, punto, fov] sulla telecamera del gioco       free()   ridà alla telecamera il suo obiettivo
// cam(k), k 0..1: restituisce [occhio, punto, fov]. L'obiettivo si rimette da solo a fine inquadratura (index.html chiama free()).
(function () {
    if (typeof THREE === 'undefined') return;
    const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), now = () => clock.getElapsed();
    const deg = (h, d) => clamp(2 * Math.atan(h / 2 / Math.max(1, d)) * 180 / Math.PI, 5.5, 62);
    let base = null;
    function apply(r) {
        const [pos, look, fov] = r;
        camera.position.copy(pos); camera.lookAt(look);
        if (fov) { if (base === null) base = camera.fov; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); } } else free();
    }
    function free() { if (base === null) return; camera.fov = base; base = null; camera.updateProjectionMatrix(); }
    const deskSide = () => (deskOnBenchSide() ? 1 : -1);
    // quanta gente copre il soggetto visto da lì: conta chi sta fra i due, vicino alla linea e abbastanza alto
    function hidden(eye, p, skip) {
        let c = 0; const dx = eye.x - p.x, dz = eye.z - p.z, L = Math.hypot(dx, dz) || 1;
        skaters.concat(referees).forEach(o => {
            if (!o.mesh.visible || !(o.onIce || o.isGoalie && !o.pulled || referees.includes(o)) || skip && skip.includes(o)) return;
            const x = o.mesh.position.x - p.x, z = o.mesh.position.z - p.z, k = (x * dx + z * dz) / L; if (k < 0.3) return;
            const h = p.y + (eye.y - p.y) * k / L; if (h > 2) return;
            c += Math.max(0, 1 - Math.hypot(x - dx / L * k, z - dz / L * k) / 0.9);
        });
        return c;
    }
    // la mano dell'operatore: segue in ritardo, parte piano, e non è mai del tutto ferma
    function hand(at, lag) {
        const q = { p: null, t: -9, s: Math.random() * 50 };
        return () => {
            const t = now(), dt = clamp(t - q.t, 0, 0.1), w = at();
            if (!q.p || t - q.t > 0.5) q.p = w.clone(); else q.p.lerp(w, 1 - Math.exp(-dt / lag));
            q.t = t; const a = t + q.s;
            return V(q.p.x + 0.018 * Math.sin(a * 1.7) + 0.01 * Math.sin(a * 4.3), q.p.y + 0.014 * Math.sin(a * 2.1 + 1), q.p.z + 0.018 * Math.sin(a * 1.3 + 2));
        };
    }
    function tele(o) {
        const hw = rinkWidth / 2 - 0.55, y = o.y || 4.1, sizeOf = o.size || (() => 2.4); let eye = null; const follow = hand(o.at, o.lag || 0.28);
        const choose = () => {
            const p = o.at(); let low = 1e9;
            for (const s of o.side ? [o.side] : [1, -1]) for (const dz of o.dz != null ? [o.dz, -o.dz, o.dz * 1.5, -o.dz * 1.5] : [3, -3, 7, -7, 11, -11]) {
                const e = V(s * hw, y, clamp(p.z + dz, -24, 24)), d = e.distanceTo(p), f = o.face ? o.face() : null;
                let c = hidden(e, p, o.skip) * 3 + Math.max(0, 9 - d) * 0.6 + Math.abs(dz) * 0.02 + (s !== -deskSide() ? 0.15 : 0);
                if (f != null) { const a = Math.atan2(-(e.x - p.x), -(e.z - p.z)) - f; c += (1 - Math.cos(a)) * 1.1; }                 // meglio di faccia che di schiena
                if (c < low) { low = c; eye = e; }
            }
        };
        return k => { if (!eye) choose(); const look = follow(); return [eye, look, deg(sizeOf(k), eye.distanceTo(look))]; };
    }
    function desk(o) {
        const s = deskSide(), follow = hand(o.at, 0.5), dz = o.dz || 0;
        return k => { const look = follow(), eye = V(s * (rinkWidth / 2 + (matchConfig.arena === 'asiago' ? 0.3 : 2.9)), o.y || 3.7, look.z + dz * (1 - k * 0.5)); return [eye, look, deg(o.size ? o.size(k) : 3.4, eye.distanceTo(look))]; };
    }
    function net(s, o = {}) {
        const x = o.x == null ? (Math.random() < 0.5 ? -0.9 : 0.9) : o.x;
        return k => [V(x * (1 - k * 0.25), o.y || 1.75, s * (goalOffsetZ + 2.95)), V(-x * 0.4, 0.85, s * (goalOffsetZ - 4)), 60];
    }
    const cut = list => k => { let a = 0; for (const [b, c] of list) { if (k < b || b >= 1) return c(clamp((k - a) / (b - a), 0, 1)); a = b; } };
    window.HIL_TV = { tele, desk, net, cut, apply, free, deskSide };
})();
