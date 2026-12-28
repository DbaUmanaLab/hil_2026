// --- src/game/PoseContact.js ---
// Appoggio a terra delle esultanze. Le pose abbassano il bacino ma non l'attacco delle gambe, e quelle a terra (ginocchia,
// canoa, cecchino, tuffo) non toccavano il pavimento o lo attraversavano. Qui:
//   settle(s, id)  dopo applyGoalCelebrationPose: gambe attaccate al bacino e, dove serve, piegate per davvero
//   ground(s, w)   dopo i raccordi (src/game/PoseBlend.js): il punto più basso del corpo sta sul pavimento (o all'altezza
//                  del salto, s.mesh.position.y), anche mentre si passa da una posa all'altra
(function () {
    if (typeof THREE === 'undefined') return;
    // punti d'appoggio misurati sul modello: [articolazione, x, y, z, raggio] nel sistema dell'articolazione
    const SPOTS = [];
    ['left', 'right'].forEach(k => {
        [[-0.17, -0.15], [-0.171, 0.095], [-0.158, 0.13], [-0.06, -0.182], [-0.04, 0.105]].forEach(([y, z]) => SPOTS.push([k + 'Skate', 0, y, z, 0]));
        SPOTS.push([k + 'KneePivot', 0, -0.02, 0, 0.1], [k + 'HandAnchor', 0, 0, 0, 0.06], [k + 'ElbowPivot', 0, 0, 0, 0.06]);
    });
    SPOTS.push(['hipGroup', -0.1, 0.08, 0, 0.143], ['hipGroup', 0.1, 0.08, 0, 0.143], ['bodyPivot', 0, 0.42, -0.04, 0.17], ['headGroup', 0, 0.13, -0.03, 0.17]);
    // gambe delle pose a terra: [coscia, apertura, ginocchio, caviglia] sinistra e destra
    const LEGS = {
        knee_slide: [[0.25, -0.16, -1.91, -0.54], [0.25, 0.16, -1.91, -0.54]],
        canoe: [[2.25, -0.16, -0.82, -0.53], [2.25, 0.16, -0.82, -0.53]],
        sniper: [[1.5, -0.12, -0.89, -0.61], [0, 0.1, -1.66, -0.54]]
    };
    const v = new THREE.Vector3();
    function settle(s, id) {
        if (!s || !s.leftKneePivot || !s.hipGroup) return;
        s.contactFrame = window.HIL_POSE ? window.HIL_POSE.frame : 0;
        const L = LEGS[id];
        if (L) L.forEach(([thigh, side, knee, ankle], i) => {
            const k = i ? 'right' : 'left';
            s[k + 'LegPivot'].rotation.set(thigh, 0, side); s[k + 'KneePivot'].rotation.set(knee, 0, 0);
            if (s[k + 'Skate']) s[k + 'Skate'].rotation.set(ankle, 0, 0);
        });
        s.leftLegPivot.position.y = s.rightLegPivot.position.y = s.hipGroup.position.y - 0.03;
    }
    function lowest(s) {
        let low = Infinity;
        for (const [n, x, y, z, r] of SPOTS) if (s[n]) low = Math.min(low, v.set(x, y, z).applyMatrix4(s[n].matrixWorld).y - r);
        return low;
    }
    function ground(s, w) {
        s.mesh.updateMatrixWorld(true);
        const base = s.mesh.parent ? v.setFromMatrixPosition(s.mesh.parent.matrixWorld).y : 0, d = (lowest(s) - base - s.mesh.position.y) * w;
        if (Math.abs(d) < 1e-4 || !isFinite(d)) return 0;
        s.mesh.position.y -= d;
        s.mesh.updateMatrixWorld(true);
        return d;
    }
    window.HIL_CONTACT = { settle, ground, lowest };
})();
