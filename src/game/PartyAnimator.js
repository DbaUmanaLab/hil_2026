// --- src/game/PartyAnimator.js ---
// La festa dopo il gol dal video (src/game/ContactMovesData.js): la panchina si alza e va alla sponda, i compagni in pista
// si stringono al marcatore, i portieri alzano stecca e guantone. Solo aspetto.
//   bench(list, staff, goalie, o)   una volta per frame. list: giocatori in panchina della squadra; staff: persone già in piedi lì;
//                                   o: { key: identifica il gol, dt, seat: s => posto a sedere, span: [z0, z1], x: sponda, ready: già alla sponda }
//   guests()                        portieri di riserva da raccordare in questo frame (non sono fra gli skaters)
//   mate(s, dt, o)                  compagno in pista. o: { moving, speed, close: primo piano, slot, embrace, pair, gest: il suo gesto }
//   play(s, id, dt, o)              un gesto da solo: o: { flip, y, rate }
(function () {
    const D = window.HIL_CONTACT_MOVES, C = window.HIL_CLIPS;
    if (!D || !C || typeof THREE === 'undefined') return;
    const frame = () => window.HIL_POSE.frame, FLOOR = 0.12;            // pavimento della panchina
    const ss = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const able = s => !!(s && s.body3D && s.stickGroup);

    // il gesto riparte quando cambia; una pausa della partita non lo fa ripartire
    function play(s, id, dt, o = {}) {
        const clip = D[id] || (window.HIL_GOAL_ENDINGS && window.HIL_GOAL_ENDINGS.clip(id));
        if (!able(s) || !clip) return false;
        const p = s.partyClip && s.partyClip.id === id && s.partyClip.flip === !!o.flip ? s.partyClip : (s.partyClip = { id, flip: !!o.flip, t: o.from || 0 });
        p.t += dt * (o.rate || 1);
        const c = o.flip ? C.mirror(clip) : clip;
        C.apply(s, c, p.t); s._stickFrame = -1; s.leanZ = 0;
        if (o.y) s.mesh.position.y = o.y;
        return true;
    }

    // ---------- panchina
    const SOLO = ['pugnosu', 'batte', 'steccasu'];
    const OFF = { pugnosu: 0.6, batte: 0.72, steccasu: 0.7, gioia: 0.85 };      // distanza dalla sponda: la stecca non la attraversa
    let extra = [], extraFrame = -1;
    // posti alla sponda: ognuno davanti al suo sedile, scostandosi da allenatore, attrezzista e portiere
    function places(list, staff, goalie, o) {
        const all = list.map(s => ({ s, z: o.seat(s).z, half: 0.4 })).sort((a, b) => a.z - b.z);
        // una volta su tre due vicini si abbracciano, lontano dallo staff
        let hug = -1, far = Math.random() < 0.33 ? 1.1 : 99;
        for (let i = 0; i + 1 < all.length; i++) {
            const m = (all[i].z + all[i + 1].z) / 2, d = Math.min(...staff.map(p => Math.abs(p.z - m)), 9) + 0.6 * Math.random();
            if (all.length > 3 && d > far) { far = d; hug = i; }
        }
        if (hug >= 0) all.splice(hug, 2, { pair: [all[hug].s, all[hug + 1].s], z: (all[hug].z + all[hug + 1].z) / 2, half: 0.8 });
        staff.forEach(p => all.push({ fixed: 1, z: p.z, half: 0.4 }));
        if (goalie) all.push({ s: goalie, goalie: 1, z: goalie.mesh.position.z, half: 0.55 });
        all.sort((a, b) => a.z - b.z);
        for (let n = 0; n < 60; n++) {
            for (let i = 0; i + 1 < all.length; i++) {
                const a = all[i], b = all[i + 1], over = a.half + b.half - (b.z - a.z); if (over <= 0) continue;
                const ka = a.fixed ? 0 : b.fixed ? 1 : 0.5; a.z -= over * ka; b.z += over * (b.fixed ? 0 : 1 - ka);
            }
            all.forEach(p => { if (!p.fixed) p.z = Math.min(o.span[1] - p.half, Math.max(o.span[0] + p.half, p.z)); });
        }
        const shift = Math.floor(Math.random() * SOLO.length); let k = 0;
        const put = (s, id, x, z, yaw) => { s.party = { key: o.key, id, x, z, yaw, t: 0, wait: 0.1 + Math.random() * 0.35, phase: Math.random() }; };
        all.forEach(p => {
            if (p.fixed) return;
            if (p.pair) { put(p.pair[0], 'abbraccio', o.x + 1.0, p.z - 0.33, Math.PI); put(p.pair[1], 'abbracciato', o.x + 1.0, p.z + 0.33, 0); p.pair[1].party.wait = p.pair[0].party.wait; p.pair[1].party.phase = p.pair[0].party.phase; }
            else { const id = p.goalie ? 'gioia' : SOLO[(k++ + shift) % SOLO.length]; put(p.s, id, o.x + OFF[id], p.z, Math.PI / 2); }
        });
    }
    function bench(list, staff, goalie, o) {
        list = list.filter(able); if (!able(goalie)) goalie = null;
        const all = goalie ? list.concat(goalie) : list;
        if (all.some(s => !s.party || s.party.key !== o.key)) places(list, staff, goalie, o);
        all.forEach(s => {
            const p = s.party, seat = s.partySeat = o.seat(s), walk = Math.hypot(p.x - seat.x, p.z - seat.z) / 1.9;      // passo svelto
            p.t += o.dt; if (o.ready) p.t = Math.max(p.t, p.wait + walk + 1);
            const k = ss((p.t - p.wait) / walk), there = k > 0.3;      // il gesto comincia già arrivando (gambe dietro la balaustra): la stecca è alta prima della sponda
            s.velocity.set(0, 0, 0); s.lineChangeState = 'none'; s.exitStage = null;
            s.mesh.position.set(seat.x + (p.x - seat.x) * k, FLOOR * ss(k * 4), seat.z + (p.z - seat.z) * k);
            s.rotationY = Math.PI / 2 + wrap(p.yaw - Math.PI / 2) * ss((k - 0.6) / 0.4); s.mesh.rotation.set(0, s.rotationY, 0);
            if (there) play(s, p.id, o.dt, { y: FLOOR, from: p.phase * 0.4, rate: 0.94 + p.phase * 0.12 * (p.yaw === Math.PI / 2 ? 1 : 0) });
            else if (k > 0) { const y = s.mesh.position.y; s.partyClip = null; setSkaterHockeyReadyPose(s, s.isGoalie ? 0 : Math.sin((p.t - p.wait) * 9 + p.phase) * 0.32, 0); s.mesh.position.y = y; }
            else { s.partyClip = null; setSkaterBenchPose(s, false); }
        });
        if (extraFrame !== frame()) { extra = []; extraFrame = frame(); }
        if (goalie) extra.push(goalie);
    }
    const guests = () => extraFrame === frame() ? extra : [];

    // ---------- compagni in pista
    function mate(s, dt, o) {
        if (!able(s)) return false;
        if (o.close) {
            if (o.slot === 0 && o.embrace) return play(s, 'braccetto', dt, { flip: true });                    // sotto braccio al marcatore, alla sua destra
            if (o.pair) return play(s, o.slot === 1 ? 'abbraccio' : 'abbracciato', dt);
            return play(s, o.gest || 'mucchio', dt, { flip: !o.gest && !!(o.slot % 2), rate: 1 + 0.06 * o.slot });
        }
        if (!o.moving) return play(s, o.gest || 'mucchio', dt, { flip: !o.gest && !!(s.lineIndex % 2) });
        s.partyClip = null;                                              // arriva di corsa, con la pattinata di sempre
        const A = window.HIL_SKATE_ANIM; s.poseFrame = frame();
        const st = A && s.skateMixer ? A.update(s, dt, { speed: o.speed, accSm: 0, brake: 0, puck: false, busy: false }) : Math.sin(window.HIL_POSE.frame * 0.15) * 0.4;
        s.animLegs = !!(A && s.skateMixer); setSkaterHockeyReadyPose(s, st || 0, 0, 0); s.animLegs = false;
        return true;
    }
    window.HIL_PARTY = { bench, guests, mate, play };
})();
