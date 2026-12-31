// HIL 2026 — Pubblico sulle tribune senza seggiolini: non più in fila a distanza regolare, ma a gruppetti come
// succede davvero sui gradoni e sulle panche. Il palazzetto offre i posti liberi (scale, tavolo e panche puniti già
// esclusi) con la probabilità che siano occupati, offer(); alla fine flush() sceglie dove si siede la gente:
// famiglie e compagnie strette fra loro, qualcuno da solo, vuoti di larghezza diversa. In media le persone sono
// tante quante prima; i bambini stanno sempre di fianco a un adulto del loro gruppo.
(function () {
    let slots = [], placed = [];
    const rnd = (a, b) => a + Math.random() * (b - a);

    // fan(x, y, z, rot, seduto): la funzione del palazzetto che costruisce lo spettatore
    function offer(p, fan, x, y, z, rot = 0, sit) {
        slots.push({ p: Math.min(1, Math.max(0, p)), fan, x, y, z, rot, sit });
    }

    // quanti sono insieme, e chi è bambino (true): ogni bambino ha un adulto accanto
    const SIZES = [[1, 0.24], [2, 0.34], [3, 0.2], [4, 0.14], [5, 0.08]];
    const FAMILY = { 2: ['AC', 'CA'], 3: ['ACA', 'CAC', 'ACA'], 4: ['ACCA', 'AACA', 'ACAA'], 5: ['ACACA', 'AACCA', 'ACCAA'] };
    function pickGroup(max) {
        let r = Math.random(), n = 1;
        for (const [k, w] of SIZES) { n = k; if ((r -= w) <= 0) break; }
        n = Math.min(n, max);
        const list = n > 1 && Math.random() < 0.26 ? FAMILY[n] : null;
        const kinds = list ? list[Math.floor(Math.random() * list.length)] : 'A'.repeat(n);
        return [...kinds].map(c => c === 'C');
    }
    // distanza fra due vicini dello stesso gruppo: spalla a spalla, i bambini più stretti
    const step = (a, b) => a && b ? rnd(0.42, 0.5) : a || b ? rnd(0.48, 0.56) : rnd(0.6, 0.74);

    // un tratto di fila senza interruzioni: posti ordinati lungo la fila (u)
    function fillRun(run, pitch) {
        const u0 = run[0].u - 0.1, u1 = run[run.length - 1].u + 0.1;
        const nearest = u => run.reduce((a, b) => Math.abs(b.u - u) < Math.abs(a.u - u) ? b : a);
        const density = u => nearest(u).p / pitch;             // persone per metro
        // si avanza finché la fila "deve" altre `want` persone: i vuoti seguono l'affluenza di quel punto
        const advance = (u, want) => { while (u < u1 && want > 0) { want -= density(u) * 0.1; u += 0.1; } return u; };
        const row = [];                                       // si confronta solo con le altre file, non con la propria
        let u = advance(u0, Math.random() * 2.4), debt = 0;
        while (u <= u1) {
            const group = pickGroup(1 + Math.max(0, Math.floor((u1 - u) / 0.62)));
            const at = [u];
            for (let i = 1; i < group.length; i++) at.push(at[i - 1] + step(group[i - 1], group[i]));
            const mid = (at[0] + at[at.length - 1]) / 2;
            const first = nearest(u);
            // file vicinissime (chi è in piedi alla ringhiera davanti alla prima fila): il posto è già preso, si va oltre
            const taken = at.some(k => { const s = nearest(k); return placed.some(q => Math.abs(q.y - s.y) < 0.4 && Math.abs(q.v - s.v) < 0.5 && q.alongX === s.alongX && Math.abs(q.u - k) < 0.5); });
            if (taken) { u += 0.5; continue; }
            group.forEach((child, i) => {
                if (at[i] > u1) return;
                const s = nearest(at[i]), n = crowdMembers.length, d = at[i] - s.u;
                crowdNextChild = child;
                s.fan(s.x + (s.alongX ? d : 0), s.y, s.z + (s.alongX ? 0 : d), s.rot, first.sit);
                crowdNextChild = null;
                row.push({ u: at[i], v: s.v, y: s.y, alongX: s.alongX });
                const m = crowdMembers[n];
                if (!m) return;
                // un po' girati l'uno verso l'altro; chi è solo guarda dove vuole
                const toward = group.length > 1 ? (mid - at[i]) * 0.16 : 0;
                m.mesh.rotation.y += toward * s.turn + rnd(-0.09, 0.09);
            });
            const end = at[at.length - 1];
            let want = group.length * (0.3 - 0.7 * Math.log(1 - Math.random() * 0.98)) - debt;
            const free = end + rnd(0.68, 0.95);                // almeno un posto fra un gruppo e l'altro
            let used = 0;
            for (let k = u; k < free && k < u1; k += 0.1) used += density(k) * 0.1;
            debt = Math.max(0, used - want);
            u = advance(free, want - used);
        }
        placed.push(...row);
    }

    function flush() {
        const rows = {};
        slots.forEach(s => {
            const rot = typeof s.rot === 'number' ? s.rot : 0;  // alcuni palazzetti qui passano "in piedi" o "seduto"
            const q = Math.round(rot / (Math.PI / 2));
            s.alongX = !!(q % 2);                              // guarda verso ±z: la fila corre lungo x
            s.u = s.alongX ? s.x : s.z;
            s.v = s.alongX ? s.z : s.x;
            // verso in cui girarsi per guardare chi ha u maggiore: davanti = (cos r, -sin r)
            s.turn = s.alongX ? -Math.sign(Math.sin(rot)) : -Math.sign(Math.cos(rot));
            const key = q + '|' + Math.round(s.y / 0.04);
            (rows[key] || (rows[key] = [])).push(s);
        });
        slots = [];
        placed = [];
        Object.values(rows).forEach(list => {
            // stessa quota ma file diverse: si separano per profondità
            list.sort((a, b) => a.v - b.v);
            let from = 0;
            for (let i = 1; i <= list.length; i++) {
                if (i < list.length && list[i].v - list[i - 1].v < 0.33) continue;
                const row = list.slice(from, i).sort((a, b) => a.u - b.u);
                from = i;
                const gaps = row.slice(1).map((s, k) => s.u - row[k].u).sort((a, b) => a - b);
                const pitch = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0.7, mid = gaps.length ? gaps[gaps.length >> 1] : 0.7;
                const cut = Math.max(mid * 1.6, mid + 0.3), inner = gaps.filter(g => g < cut);
                const p = inner.length ? inner.reduce((a, b) => a + b, 0) / inner.length : pitch;
                let r0 = 0;
                for (let k = 1; k <= row.length; k++) {
                    if (k < row.length && row[k].u - row[k - 1].u < cut) continue;
                    fillRun(row.slice(r0, k), p);
                    r0 = k;
                }
            }
        });
    }

    window.HIL_STANDS = { offer, flush, clear() { slots = []; } };
})();
