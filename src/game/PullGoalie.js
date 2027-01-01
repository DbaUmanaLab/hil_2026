// --- src/game/PullGoalie.js ---
// Il portiere tolto per un uomo di movimento in più. Negli ultimi 3 minuti, sotto di 1, 2 o 3 gol, si propone al giocatore
// con un pulsante (o col tasto "pull"). Il portiere pattina in panchina; quando ci arriva vicino entra il quinto uomo.
// La CPU lo fa da sola, ma non sempre: vedi cpu().
// A ogni interruzione il portiere è di nuovo in porta e l'uomo in più è uscito: restore() in positionPlayersForFaceoff.
// Il portiere resta in `skaters` allo stesso posto (replay e ricerche non cambiano) con s.pulled = true e s.onIce = false.
//   out(team)    porta vuota                       on(team)   il quinto uomo è entrato (allowedSkaters ne conta uno in più)
//   can(team)    si può proporre adesso            pull(team), restore(), update(dt), ui(), reset()
// Script classico: legge a runtime skaters, gameState, gameTime, currentPeriod, scoreHome/scoreGuest, ... di index.html.
(function () {
    const WINDOW = 180, MAX_DOWN = 3;                    // secondi di gara che restano, reti di svantaggio
    const NEAR_BENCH = 3.5, ENTER_MAX = 6;               // m dalla porta della panchina a cui parte il cambio; s oltre i quali parte comunque
    const st = { home: null, guest: null };              // { goalie, extra, on, t }
    const netGoalie = team => skaters.find(s => s.team === team && s.isGoalie) || null;
    const free = team => skaters.filter(s => s.team === team && skaterAvailable(s) && !s.onIce && s.lineChangeState !== 'exiting');

    // il più adatto a segnare fra chi siede in panchina, contando anche quanto è fresca la sua linea
    function bestAttacker(team) {
        const stam = getLineStamina(team), busy = flyingChange[team];
        const val = s => pStat(s, 'accuracy') + pStat(s, 'speed') * 0.5 + (s.role === 'D' ? -12 : 0) + (stam[s.lineIndex] || 0) * 0.3;
        return free(team).filter(s => !(busy && (busy.reserve === s || (busy.pendingIn || []).includes(s)))).sort((a, b) => val(b) - val(a))[0] || null;
    }
    function can(team) {
        if (gameState !== 'playing' || gamePaused || st[team] || currentPeriod !== TOTAL_PERIODS || gameTime > WINDOW || gameTime <= 0) return false;
        const down = team === 'home' ? scoreGuest - scoreHome : scoreHome - scoreGuest;
        if (down < 1 || down > MAX_DOWN || (window.HIL_MICHIGAN && window.HIL_MICHIGAN.active)) return false;
        const g = netGoalie(team);
        return !!g && !!bestAttacker(team);
    }
    function pull(team) {
        if (!can(team)) return false;
        const g = netGoalie(team), extra = bestAttacker(team);
        st[team] = { goalie: g, extra, on: false, t: 0 };
        if (currentPuckCarrier === g) { currentPuckCarrier = null; carrierHoldTimer = 0; }
        // esce dalla porta della panchina e siede nel posto che lascia l'uomo che entra
        Object.assign(g, { pulled: true, onIce: false, butterfly: 0, shootAnim: 0, stunTimer: 0, clipFrame: null, lineChangeState: 'exiting', exitMode: 'door',
            exitStage: 'approach', exitOrder: ++lineChangeExitCounter, exitTimer: 0, exitPath: null, benchSlot: extra.benchSlot });
        g.velocity.set(0, 0, 0);
        if (window.gameAudio) window.gameAudio.playLineChange();
        commentaryEvent('goaliePulled', { team, skater: extra });
        showHudToast(team === getUserTeam() ? _t('PORTIERE FUORI: ENTRA #{0} {1}', extra.jerseyNum, extra.playerName)
            : _t('{0} TOGLIE IL PORTIERE: PORTA VUOTA', CLUB_ABBR[team === 'home' ? matchConfig.homeClub : matchConfig.guestClub] || ''));
        updatePenaltyHud(); ui();
        return true;
    }
    function enter(team, s) {
        const e = s.extra && skaterAvailable(s.extra) && !s.extra.onIce ? s.extra : bestAttacker(team);
        s.on = true; s.extra = e;
        if (e) {
            // in inferiorità copre il ruolo rimasto scoperto, altrimenti è un attaccante in più
            const gone = ROLE_ORDER.find(r => !skaters.some(k => k.team === team && k.onIce && !k.isGoalie && (k.fillRole || k.role) === r));
            e.fillRole = gone && gone !== e.role ? gone : null;
            e.enterFrom = null;
            sendSkatersOnIce(team, [e]);
        }
        updatePenaltyHud(); refreshLineUi();
    }
    // La CPU decide una volta per ogni risultato: con che probabilità dipende dalle reti di svantaggio e dalla difficoltà, e
    // anche il momento è a caso. Se ha deciso di sì aspetta di avere il disco fuori dalla propria zona; dopo un'interruzione riprova.
    const CPU_CHANCE = { 1: 0.65, 2: 0.5, 3: 0.3 }, CPU_LEVEL = { easy: 0.7, normal: 1, hard: 1.2 }, CPU_FROM = 150, CPU_TO = 45;
    let plan = null;                                     // { key: risultato, at: secondi alla fine da cui può farlo (0: non lo fa) }
    function cpu() {
        const team = getCpuTeam();
        if (gameTime > WINDOW || gameTime < 20 || !can(team)) return;      // negli ultimi istanti il quinto uomo non farebbe in tempo a entrare
        const key = scoreHome + '-' + scoreGuest;
        if (!plan || plan.key !== key) {
            const p = CPU_CHANCE[Math.abs(scoreHome - scoreGuest)] * (CPU_LEVEL[matchConfig.difficulty] || 1);
            plan = { key, at: Math.random() < p ? CPU_TO + Math.random() * (CPU_FROM - CPU_TO) : 0 };
        }
        if (gameTime <= plan.at && aiPossessionTeam() === team && (puck.position.z * aiAttackDir(team) > -8 || window.HIL_EDERA_PLAYS && HIL_EDERA_PLAYS.quiet(team))) pull(team);
    }
    function update(dt) {
        cpu();
        ['home', 'guest'].forEach(team => {
            const s = st[team];
            if (!s || s.on) return;
            s.t += dt;
            const P = s.goalie.mesh.position;
            if (s.goalie.exitStage !== 'approach' || Math.hypot(P.x - 16.75, P.z - BENCH_LAYOUT[team].doorZ) < NEAR_BENCH || s.t > ENTER_MAX) enter(team, s);
        });
    }
    // bench: rimette seduto anche l'uomo in più (sirena finale: dopo non c'è un ingaggio che rifà le formazioni)
    function restore(bench) {
        ['home', 'guest'].forEach(team => {
            const s = st[team];
            if (!s) return;
            const g = s.goalie, dir = ownEnd(team);
            st[team] = null;
            Object.assign(g, { pulled: false, onIce: true, lineChangeState: 'none', exitStage: null, exitPath: null, butterfly: 0, leanZ: 0, saveCooldown: 0, partyClip: null, clipFrame: null });
            g.velocity.set(0, 0, 0);
            g.mesh.position.set(0, 0, dir * (goalOffsetZ - 0.65));
            g.rotationY = dir > 0 ? 0 : Math.PI;
            g.mesh.rotation.set(0, g.rotationY, 0);
            setSkaterHockeyReadyPose(g, 0, 0);
            if (window.HIL_POSE) window.HIL_POSE.reset(g);
            if (bench) {
                const line = pickLineup(team, getActiveLine(team));
                skaters.forEach(k => { if (k.team === team && !k.isGoalie && k.onIce && !line.includes(k)) { k.onIce = false; k.fillRole = null; } });
                placeBenchSkatersImmediate();
            } else if (team === getUserTeam()) showHudToast(_t('IL PORTIERE TORNA IN PORTA'));
            updatePenaltyHud();
        });
        ui();
    }
    // la linea è cambiata con la porta vuota: chi è adesso l'uomo in più
    function note(team, lineup, lineIdx) {
        const s = st[team];
        if (s && s.on && lineup.length > 4) s.extra = lineup.find(k => k.lineIndex !== lineIdx) || s.extra;
    }
    // pattinata verso la panchina: gambe della pattinata in linea, busto in avanti, stecca in una mano
    function pose(s, stride) {
        setSkaterHockeyReadyPose(s, 0, 0);
        skatingLegs(s, stride * 0.9, { knee: 0.72, thigh: 0.4 });
        s.bodyPivot.rotation.set(-0.36, stride * 0.08, -stride * 0.1);
        s.leftArmPivot.rotation.set(0.35 - stride * 0.6, -0.15, -0.35);
        s.leftElbowPivot.rotation.set(0.7, 0, 0);
        s.rightArmPivot.rotation.set(0.3 + stride * 0.45, 0.1, 0.25);
        s.rightElbowPivot.rotation.set(0.5, 0, 0);
        updateSkaterStickPose(s);
    }

    // ---------- pulsante
    let btn = null, shown = null;
    function ui() {
        btn = btn || document.getElementById('pull-goalie-btn');
        if (!btn) return;
        const on = can(getUserTeam());
        if (on === shown) return;
        shown = on;
        if (on) btn.querySelector('kbd').textContent = _t(keyCodeLabel(keyBindings.pull));
        btn.classList.toggle('hidden', !on);
    }
    window.addEventListener('DOMContentLoaded', () => {
        const b = document.getElementById('pull-goalie-btn');
        if (b) b.addEventListener('click', () => { b.blur(); pull(getUserTeam()); });
    });
    window.HIL_PULL = {
        out: team => !!st[team], on: team => !!(st[team] && st[team].on), isExtra: s => !!(st[s.team] && st[s.team].on && st[s.team].extra === s),
        extra: team => (st[team] ? st[team].extra : null), can, pull, restore, update, note, pose, ui,
        reset() { st.home = st.guest = plan = null; ui(); }
    };
})();
