// --- src/game/MotionClips.js ---
// Gesti ricavati dai video (tools/generate_video_moves.py): ogni fotogramma ha la posa di tutto il corpo e la stecca.
//   apply(s, clip, t)  scrive la posa al secondo t: i gesti con clip.loop ripetono la parte da loop alla fine
//   stick(s)           stecca del portiere in un gesto: dalla mano del bloccatore, puntata di s.stickAz verso il guantone;
//                      distesa a terra il piatto guarda chi tira (paletta a terra)
//   mirror(clip)       lo stesso gesto con destra e sinistra scambiate, stecca compresa (passa nell'altra mano)
// I raccordi con le altre pose li fa src/game/PoseBlend.js (s.clipFrame), l'appoggio a terra src/game/PoseContact.js.
(function () {
    if (typeof THREE === 'undefined') return;
    const NODE = { hip: 'hipGroup', body: 'bodyPivot', head: 'headGroup', legL: 'leftLegPivot', kneeL: 'leftKneePivot', skateL: 'leftSkate', legR: 'rightLegPivot', kneeR: 'rightKneePivot', skateR: 'rightSkate' };
    const ARM = { armL: 'leftArmPivot', elbowL: 'leftElbowPivot', armR: 'rightArmPivot', elbowR: 'rightElbowPivot' };
    const V = () => new THREE.Vector3(), qb = new THREE.Quaternion(), vb = V(), num = (a, i, j, f) => a[i] + (a[j] - a[i]) * f;
    function time(c, t) { const T = (c.n - 1) / c.fps; return t <= T ? Math.max(0, t) : c.loop == null ? T : c.loop + (t - c.loop) % (T - c.loop); }
    function apply(s, c, t, from) {
        const x = Math.min(c.n - 1.001, time(c, t) * c.fps), i = Math.floor(x), j = i + 1, f = x - i, frame = window.HIL_POSE ? window.HIL_POSE.frame : 0;
        const quat = (o, a) => o.quaternion.fromArray(a[i]).slerp(qb.fromArray(a[j]), f), pos = (o, a) => o.position.fromArray(a[i]).lerp(vb.fromArray(a[j]), f);
        for (const k in NODE) { const T = c.tracks[k], o = s[NODE[k]]; if (!o) continue; quat(o, T.q); if (T.p) pos(o, T.p); }
        for (const k in ARM) quat(s[ARM[k]], c.arms[k]);
        s.mesh.position.y = c.lift ? num(c.lift, i, j, f) : 0;
        s.clipT = s.clipFrame != null && frame - s.clipFrame <= 2 && s.clipId === c ? s.clipT + (t - s.clipLast) : 0;
        s.clipId = c; s.clipLast = t; s.clipFrame = frame;
        s.stickAz = c.az ? num(c.az, i, j, f) : null;
        if (c.stick && s.stickGroup) { pos(s.stickGroup, c.stick.p); quat(s.stickGroup, c.stick.q); s.stickGroup.userData.hold = 0.09; s.stickMode = c.name; s.stickHand = c.hand; }
        s.stickUp = c.gw ? num(c.gw, i, j, f) : 0; if (s.stickUp) { quat(UPQ, c.gstick); s.stickUpQ = (s.stickUpQ || new THREE.Quaternion()).copy(UPQ.quaternion); }                   // portiere: stecca che si solleva da terra (stick)
        if (c.gstick && !c.gw && s.stickGroup) {                          // portiere con la stecca alzata: impugnata dal bloccatore
            const g = s.stickGroup; quat(g, c.gstick); s.mesh.updateMatrixWorld(true);
            g.position.copy(s.mesh.worldToLocal(s.rightHandAnchor.getWorldPosition(H))).sub(q.set(0, -0.18, 0).applyQuaternion(g.quaternion)); s.stickMode = c.name; s.stickHand = null;
        }
        if (!s.isGoalie) s.contactFrame = frame;                // il punto più basso tocca terra
        return c.x ? num(c.x, i, j, f) : 0;
    }
    const UPQ = { quaternion: new THREE.Quaternion() }, H = V(), P = V(), e1 = V(), b = V(), e2 = V(), e3 = V(), q = V(), M = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), BACK = new THREE.Vector3(0, 0, 1);
    const ss = (a, c, x) => { x = Math.min(1, Math.max(0, (x - a) / (c - a))); return x * x * (3 - 2 * x); };
    function stick(s) {
        const sg = s.stickGroup, F = sg.userData.frame, az = s.stickAz;
        if (!F) return;
        s.mesh.updateMatrixWorld(true); s.mesh.worldToLocal(s.rightHandAnchor.getWorldPosition(H));
        const base = -s.mesh.position.y, dy = Math.max(0.02, Math.min(F.len * 0.995, H.y - base - 0.01)), r = Math.sqrt(F.len * F.len - dy * dy);
        P.set(H.x - Math.sin(az) * r, H.y - dy, H.z - Math.cos(az) * r); e1.subVectors(H, P).normalize();
        // lama orizzontale, dal lato del guantone
        const a = Math.atan2(e1.z, e1.x), f = a + Math.acos(Math.max(-1, Math.min(1, F.cosB / Math.max(Math.hypot(e1.x, e1.z), 1e-4))));
        b.set(Math.cos(f), 0, Math.sin(f)); e2.copy(b).addScaledVector(e1, -b.dot(e1)).normalize(); e3.crossVectors(e1, e2);
        Q1.setFromRotationMatrix(M.makeBasis(e1, e2, e3).multiply(F.Lt));
        e3.copy(BACK).addScaledVector(e1, -e1.z).normalize(); e2.crossVectors(e3, e1);
        Q2.setFromRotationMatrix(M.makeBasis(e1, e2, e3).multiply(F.Lt));
        sg.quaternion.copy(Q1).slerp(Q2, ss(0.65, 1.2, az));
        const w = s.stickUp || 0; if (w) sg.quaternion.slerp(s.stickUpQ, w);
        sg.position.copy(H).sub(q.copy(F.grip).applyQuaternion(sg.quaternion));
        const low = Math.min(q.copy(F.heel).applyQuaternion(sg.quaternion).y, q.copy(F.toe).applyQuaternion(sg.quaternion).y);
        const dy0 = base + 0.006 - (sg.position.y + low); sg.position.y += dy0 > 0 ? dy0 : dy0 * (1 - w);      // sollevata: resta nella mano, ma non entra nel pavimento
    }
    const SW = k => /[LR]$/.test(k) ? k.slice(0, -1) + (k.endsWith('L') ? 'R' : 'L') : k, mq = a => a.map(r => [r[0], -r[1], -r[2], r[3]]), mp = a => a.map(r => [-r[0], r[1], r[2]]);
    const twins = new Map();
    function mirror(c) {
        if (twins.has(c)) return twins.get(c);
        const t = Object.assign({}, c, { tracks: {}, arms: {} });
        for (const k in c.tracks) { const T = c.tracks[k]; t.tracks[SW(k)] = { q: mq(T.q) }; if (T.p) t.tracks[SW(k)].p = mp(T.p); }
        for (const k in c.arms) t.arms[SW(k)] = mq(c.arms[k]);
        if (c.stick) { t.stick = { p: mp(c.stick.p), q: mq(c.stick.q) }; t.hand = SW(c.hand); }
        twins.set(c, t); return t;
    }
    window.HIL_CLIPS = { apply, stick, time, mirror };
})();
