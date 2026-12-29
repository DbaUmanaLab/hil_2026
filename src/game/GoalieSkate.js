// --- src/game/GoalieSkate.js ---
// Il portiere che si sposta di lato in piedi, a passi, con i gesti presi dai video (GoalieMovesData.js).
//   update(st, o, dt)  st: stato del portiere (un oggetto vuoto all'inizio); o: { err: quanto manca alla posizione voluta, a destra del
//                      portiere (m), v: velocità laterale attuale (m/s), near: azione vicina }
//                      -> { clip, t, dx }: gesto da mostrare (null: fermo) e di quanto spostarsi a destra
// Azione lontana: sta fermo finché basta, poi si sposta a passi interi: il corpo avanza solo mentre il piede dietro spinge (dx).
// Azione vicina: dx è null, la posizione resta quella decisa dal gioco e i passi bassi seguono la velocità.
(function () {
    const M = window.HIL_GOALIE_MOVES; if (!M) return;
    const START = 0.28, LONG = 0.58, MOVE = 0.35;
    const len = c => (c.n - 1) / c.fps, X = (c, t) => { const k = Math.min(c.n - 1.001, Math.max(0, t * c.fps)), i = Math.floor(k); return c.x[i] + (c.x[i + 1] - c.x[i]) * (k - i); };
    function begin(st, err) {
        const side = err > 0 ? 'D' : 'S', far = Math.abs(err), id = (far > LONG ? 'passo' : 'corto') + side, end = Math.abs(X(M[id], 9));
        Object.assign(st, { id, k: Math.min(1.12, Math.max(0.8, far / end)), rate: far > 1.1 ? 1.12 : 1 });
    }
    function update(st, o, dt) {
        if (st.near !== !!o.near) { st.near = !!o.near; if (st.near || !/^(passo|corto)/.test(st.id || '')) st.id = null; st.t = 0; st.lag = 0; }
        if (o.near) {
            const v = Math.abs(o.v), id = 'lento' + (o.v > 0 ? 'D' : 'S');
            if (v > MOVE && st.id !== id) { st.id = id; st.t = 0; }
            if (!st.id) return { clip: null, t: 0, dx: null };
            const L = len(M[st.id]); st.t += dt * Math.min(2.2, Math.max(1.2, v / 0.5));
            if (st.t >= L) { if (v > MOVE) st.t -= L; else st.id = null; }
            return { clip: st.id, t: st.t, dx: null };
        }
        let go = 0;
        if (!st.id && Math.abs(o.err) > START) { begin(st, o.err); st.t = 0; }
        if (st.id) {
            const c = M[st.id], L = len(c), a = X(c, st.t); st.t += dt * st.rate; go = (X(c, st.t) - a) * st.k;
            if (st.t >= L) {
                const over = st.t - L, left = o.err - go - (st.lag || 0);
                if (Math.abs(left) > START) { begin(st, left); st.t = over; go += X(M[st.id], over) * st.k; } else st.id = null;
            }
        }
        st.lag = (st.lag || 0) + go; const dx = st.lag * (1 - Math.exp(-dt / 0.05)); st.lag -= dx;     // parte e si ferma senza scatti
        return { clip: st.id, t: st.id ? st.t : 0, dx };
    }
    // appoggio a terra (il portiere non salta: il punto più basso sta sempre sul pavimento): pattini e gambali del portiere, misurati sul suo modello (src/game/PoseContact.js usa quelli del giocatore)
    const SPOTS = [['leftSkate',[0.008,-0.101,-0.107],[0.014,-0.096,0.101],[0.016,-0.092,0.113],[0.003,-0.1,0.114],[0.011,-0.097,0.118],[0.016,-0.088,0.123],[0.003,-0.094,0.127],[0.013,-0.087,0.128],[0.005,-0.081,0.136],[-0.004,-0.089,0.13],[-0.007,-0.098,0.111],[-0.01,-0.083,0.128],[-0.001,-0.102,-0.106],[-0.009,-0.098,-0.031],[-0.012,-0.094,-0.024],[-0.01,-0.097,-0.108],[-0.006,-0.094,-0.121],[-0.006,-0.087,-0.129],[0.002,-0.097,-0.121],[0.008,-0.085,-0.131],[0.011,-0.094,-0.12]],['rightSkate',[0.024,-0.099,-0.075],[0.029,-0.095,-0.074],[0,-0.1,0.141],[-0.001,-0.098,0.149],[0.005,-0.087,0.157],[-0.012,-0.097,0.152],[-0.002,-0.092,0.158],[0.001,-0.08,0.165],[-0.009,-0.093,0.159],[-0.015,-0.082,0.166],[-0.012,-0.1,0.143],[-0.018,-0.094,0.152],[-0.022,-0.086,0.156],[-0.011,-0.1,0.135],[-0.016,-0.098,0.143],[-0.02,-0.093,0.143],[0.013,-0.101,-0.078],[0.004,-0.089,-0.088],[0.012,-0.097,-0.087],[0.011,-0.083,-0.099],[0.018,-0.1,-0.081],[0.024,-0.094,-0.089],[0.024,-0.082,-0.099],[0.03,-0.085,-0.091]],['leftKneePivot',[0.02,-0.45,-0.18],[0.09,-0.41,-0.12],[0.13,-0.29,-0.04],[0.14,0.33,-0.16],[0.01,-0.45,-0.17],[0.09,-0.37,0.06],[0.12,-0.28,0.09],[0.14,0.31,-0.11],[0.09,-0.38,0.05],[0.08,-0.36,0.08],[0.15,0.09,0.02],[-0.06,-0.46,-0.15],[-0.03,-0.33,0.1],[-0.03,-0.31,0.11],[-0.16,-0.43,-0.09],[-0.11,-0.36,0.06],[-0.11,-0.24,0.11],[-0.13,0.34,-0.11],[-0.17,-0.44,-0.12],[-0.19,-0.36,0.01],[-0.19,-0.35,0.01],[-0.14,0.33,-0.11],[-0.18,-0.44,-0.17],[-0.18,-0.44,-0.15],[-0.14,0.35,-0.14],[-0.18,-0.43,-0.16],[-0.14,0.32,-0.16],[-0.06,-0.46,-0.17],[-0.18,-0.39,-0.17],[-0.01,-0.43,-0.21],[0.12,0.34,-0.17],[0.04,-0.43,-0.21],[0.06,-0.41,-0.21],[0.15,0.32,-0.16],[0.06,-0.43,-0.19],[0.09,-0.39,-0.18]],['rightKneePivot',[0.17,-0.44,-0.12],[0.17,-0.43,-0.12],[0.21,-0.35,0.03],[0.13,0.35,-0.13],[0.21,-0.36,0.03],[0.13,0.34,-0.11],[0.16,-0.43,-0.08],[0.13,-0.36,0.07],[0.13,-0.24,0.12],[-0.06,-0.38,0.07],[0.05,-0.34,0.12],[0.05,-0.32,0.13],[-0.07,-0.38,0.06],[-0.05,-0.36,0.1],[-0.1,-0.28,0.09],[-0.14,0.09,0.01],[-0.02,-0.45,-0.15],[-0.08,-0.38,0.04],[-0.15,0.32,-0.12],[-0.08,-0.43,-0.17],[-0.09,-0.42,-0.12],[-0.13,-0.29,-0.04],[-0.14,0.34,-0.17],[-0.07,-0.43,-0.18],[-0.14,-0.02,-0.19],[-0.14,0.33,-0.17],[-0.02,-0.45,-0.16],[-0.06,-0.43,-0.19],[-0.08,-0.4,-0.19],[0.05,-0.46,-0.15],[-0.01,-0.43,-0.2],[-0.01,-0.42,-0.2],[-0.13,0.33,-0.18],[0.17,-0.44,-0.15],[0.16,-0.43,-0.16],[0.17,-0.39,-0.16],[0.13,0.33,-0.16],[0.17,-0.43,-0.15],[0.13,0.35,-0.14]]];
    const C = window.HIL_GROUND, v = typeof THREE !== 'undefined' && new THREE.Vector3();
    if (C && v) {
        const player = C.ground;
        C.ground = (s, w) => {
            if (!s.isGoalie || !s.body3D) return player(s, w);
            s.mesh.updateMatrixWorld(true);
            const base = s.mesh.parent ? v.setFromMatrixPosition(s.mesh.parent.matrixWorld).y : 0; let low = Infinity;
            for (const [n, ...P] of SPOTS) { const m = s[n].matrixWorld; for (const [x, y, z] of P) low = Math.min(low, v.set(x, y, z).applyMatrix4(m).y); }
            const d = (low - base) * w; if (Math.abs(d) < 1e-4 || !isFinite(d)) return 0;
            s.mesh.position.y -= d; s.mesh.updateMatrixWorld(true); return d;
        };
    }
    window.HIL_GOALIE_SKATE = { update };
})();
