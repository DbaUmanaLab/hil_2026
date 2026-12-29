// Dopo il gol: chi sta dove e quando (window.HIL_GOAL_SCENES). I gesti sono in src/game/GoalMovesData.js.
// Sistema della porta: origine al centro della linea, +z verso il campo, pali a x = ±1,85. yaw 0 guarda verso -z (la porta).
//   reaction(i, n)       cosa fa l'i-esimo giocatore battuto: { steps: [[gesto, secondi]...], near } (near: distanza dal portiere, se ci va)
//   step(steps, t)       [gesto, istante dentro il gesto]
//   michigan(t)          { x, z, yaw, clip, t, puck, done } del tiratore, disco compreso
//   subito(t), bench(t)   le scene complete: [[chi, posa]...]
(function () {
    const M = window.HIL_GOAL_MOVES; if (!M) return;
    const ALL = Object.assign({}, window.HIL_WIN_MOVES, window.HIL_MATCH_MOVES, M);
    const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
    const secs = k => (ALL[k].n - 1) / ALL[k].fps / (ALL[k].rate || 1);
    function step(steps, t) { let i = 0; while (i < steps.length - 1 && t >= steps[i][1]) t -= steps[i++][1]; return [steps[i][0], Math.max(0, t) * (ALL[steps[i][0]].rate || 1)]; }
    const REACT = [
        { steps: [['incredulo', 1.2], ['gambali', 4.8], ['traverso', 99]], near: 1.62 },      // il più vicino alla porta va dal portiere
        { steps: [['incredulo', 3.6], ['lento', 99]] },
        { steps: [['traverso', 99]] },
        { steps: [['piegato', 99]] },
        { steps: [['mano', 99]] },
        { steps: [['consola', 2.9], ['traverso', 99]], near: .95 }];
    const reaction = i => REACT[i % REACT.length];
    const GOALIE = [['gkbattuto', 3.6], ['gkrialza', 99]];
    // ---- il gol alla Michigan. Dietro la porta verso il palo destro (x > 0), poi attorno al palo
    const HIT = M.michigan.hit / M.michigan.rate, CARRY = 1.05, T_HIT = CARRY + HIT;
    function path(t) {
        const u = t - T_HIT, x = 2.40 + (u < 0 ? 2.1 * u : .55 * (1 - Math.exp(-u * 1.6)));
        return { x, z: -1.42 + .10 * ss(-.75, .1, u) + (u > 0 ? .8 * (1 - Math.exp(-u * 1.4)) : 0), yaw: -Math.PI / 2 - .92 * ss(-.62, .06, u) };
    }
    const lerpAt = (a, x) => { x = Math.min(a.length - 1.001, Math.max(0, x)); const i = Math.floor(x), f = x - i; return a[i].map((v, k) => mix(v, a[i + 1][k], f)); };
    function onStick(p, ct) { const [x, y, z] = lerpAt(M.michigan.puck, ct * 30), s = Math.sin(p.yaw), c = Math.cos(p.yaw); return [p.x + x * c + z * s, y, p.z - x * s + z * c]; }
    const END = onStick(path(T_HIT), M.michigan.hit), NET = [1.32, .10, -.72];
    function michigan(t) {
        const p = path(t), ct = Math.max(0, t - CARRY) * M.michigan.rate, u = t - T_HIT; let puck;
        if (u < 0) puck = onStick(p, ct);
        else { const k = Math.min(1, u / .13); puck = u < .13 ? [mix(END[0], 1.42, k), mix(END[1], 1.02, k), mix(END[2], -.55, k)] : [mix(1.42, NET[0], Math.min(1, (u - .13) / .5)), Math.max(.013, 1.02 - 4.9 * (u - .13) ** 2), mix(-.55, NET[2], Math.min(1, (u - .13) / .5))]; }
        const steps = [['conduce', CARRY], ['michigan', secs('michigan')], ['tende', 99]], after = t - CARRY - secs('michigan');
        if (after > 0) return Object.assign(p, { clip: 'tende', t: after, speed: 3, puck, done: true, x: p.x + 1.6 * after, z: p.z + 2.4 * after, yaw: mix(p.yaw, -Math.PI + .6, ss(0, .5, after)) });
        return Object.assign(p, { clip: 'michigan', t: ct, speed: 3, puck, done: u > 0 });
    }
    // ---- la squadra battuta: portiere e quattro giocatori, con la porta
    const at = (x, z, yaw, steps, t, speed) => { const [clip, ct] = step(steps, t); return { x, z, yaw, clip, t: ct, speed: speed || 0 }; };
    const away = (from, t, v) => Math.max(0, t - from) * v;
    function subito(t) {
        const go = ss(.5, 1.5, t);
        return [
            ['portiere', at(0, .55, Math.PI, GOALIE, t)],
            ['a', at(mix(1.9, 1.35, go), mix(2.7, 1.85, go), mix(.25, .62, go), reaction(0).steps, t)],
            ['b', (() => { const d = away(3.6, t, 1.5); return at(-2.5 - d * .55, 3.0 + d * .83, mix(-.35, Math.PI - .6, ss(3.3, 4.4, t)), reaction(1).steps, t); })()],
            ['c', at(-3.6, 5.6, -.45, reaction(2).steps, t + .7)],
            ['d', at(3.3, 4.6, .5, reaction(3).steps, t - .3)]];
    }
    // ---- panchina: il marcatore seduto, due compagni gli passano davanti da sinistra a destra
    function bench(t) {
        const pass = (from, x0) => { const d = secs('sfila'), u = t - from, x = x0 + (u < 0 ? 1.9 * u : u > d ? 1.7 * (u - d) + .25 : .25 * u / d); return { x, z: -.98, yaw: Math.PI, clip: u < 0 || u > d ? 'lento' : 'sfila', t: u < 0 ? u + 9 : u > d ? u - d : u, speed: 1 }; };
        return [['marcatore', { x: 0, z: 0, yaw: 0, clip: 'fesseduto', t, speed: 0 }], ['uno', pass(.75, .30)], ['due', pass(2.95, .30)],
            ['sedutoa', { x: -.78, z: .02, yaw: -.12, clip: 'seduto', t: t + 1.7, speed: 0 }], ['sedutob', { x: .80, z: .02, yaw: .14, clip: 'seduto', t: t + 3.1, speed: 0 }]];
    }
    // ---- l'allenatore battuto: una mano sul fianco, sguardo fisso alla pista; poi abbassa la testa, la scuote e si appoggia sull'altra gamba.
    // P: perni di HIL_PEOPLE3D (davanti -Z, sinistra -X)
    function coach(P, t) {
        const giu = ss(1.5, 2.0, t) - ss(3.4, 4.1, t), no = Math.sin((t - 1.9) * 5.2) * (ss(1.9, 2.2, t) - ss(3.2, 3.6, t)), via = ss(4.0, 4.8, t), br = Math.sin(t * 1.4) * .012, w = ss(.2, 1.4, t) - 1.5 * via;
        P.hip.rotation.set(0, 0, .035 * w); P.body.rotation.set(-.10 - .07 * giu + br, .10 - .30 * via, -.05 * w);
        P.head.rotation.set(.02 - .42 * giu, .12 + .22 * no - .45 * via, .05 * giu);
        P.armL.rotation.set(-.12, 0, -.80); P.elbowL.rotation.set(.12, 0, 1.55); P.handL.rotation.set(0, 0, .35);
        P.armR.rotation.set(.10 + br, 0, .10); P.elbowR.rotation.set(.28, 0, 0);
        P.legL.rotation.set(0, 0, -.06); P.legR.rotation.set(0, 0, .06);
    }
    window.HIL_GOAL_SCENES = { REACT, coach, GOALIE, reaction, step, secs, michigan, subito, bench, T_HIT, CARRY, END };
})();
