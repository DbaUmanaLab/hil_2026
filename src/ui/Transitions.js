// --- src/ui/Transitions.js ---
// Transizioni animate fra i momenti della partita (gol -> replay, replay -> ingaggio, fine periodo, ripresa,
// rigori, fine partita): logo del gioco su sfondo a mattonelle grigio, come la copertina d'inizio partita.
// Tre stili, uno a caso ogni volta:
//   A "scia del disco": bande oblique e pannello a mattonelle da destra a sinistra, lo stemma entra rotolando
//   B "iride con anelli": cerchio di mattonelle che si apre dal centro, logo esteso con riflesso e barra
//   C "ante diagonali": due ante oblique si chiudono con una luce rossa sulla fessura, lo stemma esplode
// HIL_TRANSITIONS.play(onCut) chiama onCut quando lo schermo è coperto (lì si cambia scena) e restituisce una
// Promise che si risolve alla fine. Con le animazioni ridotte del sistema è una dissolvenza.
(function () {
    'use strict';
    const BADGE = 'assets/logos/game badge.png', EXT = 'assets/logos/game extended.png', TILES = 'assets/backgrounds/inline_tiles.jpg';
    const url = s => "url('" + encodeURI(s) + "')";
    // istante del taglio (schermo coperto) e durata totale, in ms
    const CUT = { a: 640, b: 640, c: 700, f: 320 }, LEN = { a: 1700, b: 1650, c: 1700, f: 700 };

    const CSS = `
#hil-tr { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; visibility: hidden; overflow: hidden; contain: strict;
  --navy: #13234a; --red: #c8102e; --gold: #f6b511; }
#hil-tr.on { visibility: visible; }
#hil-tr .tr { position: absolute; inset: 0; visibility: hidden; }
#hil-tr.play-a .tr-a, #hil-tr.play-b .tr-b, #hil-tr.play-c .tr-c, #hil-tr.play-f .tr-f { visibility: visible; }
#hil-tr .tiles { position: absolute; inset: 0;
  background: radial-gradient(120% 95% at 50% 45%, rgba(255,255,255,.34) 0%, rgba(255,255,255,.1) 50%, rgba(30,38,55,.28) 100%),
              ${url(TILES)} center / clamp(90px, 14vmax, 170px) repeat, #c4ccd5;
  filter: grayscale(.92) contrast(1.12) brightness(.98); }

/* A: scia del disco */
#hil-tr .tr-a .band { position: absolute; top: -20%; bottom: -20%; left: 0; width: 160%; transform: translateX(110%) skewX(-18deg); will-change: transform; }
#hil-tr .tr-a .band.red { background: var(--red); }
#hil-tr .tr-a .band.navy { background: var(--navy); }
#hil-tr .tr-a .band.panel { overflow: hidden; }
#hil-tr .tr-a .band.panel .tiles { transform: skewX(18deg); left: -20%; right: -20%; }
#hil-tr .tr-a .band.gold { background: var(--gold); width: 1.2%; }
#hil-tr.play-a .tr-a .band.red   { animation: hilAIn .38s cubic-bezier(.7,0,.25,1) 0s both, hilAOut .42s cubic-bezier(.7,0,.3,1) 1.18s forwards; }
#hil-tr.play-a .tr-a .band.navy  { animation: hilAIn .38s cubic-bezier(.7,0,.25,1) .05s both, hilAOut .42s cubic-bezier(.7,0,.3,1) 1.13s forwards; }
#hil-tr.play-a .tr-a .band.gold  { animation: hilAInG .38s cubic-bezier(.7,0,.25,1) .09s both, hilAOutG .42s cubic-bezier(.7,0,.3,1) 1.09s forwards; }
#hil-tr.play-a .tr-a .band.panel { animation: hilAIn .38s cubic-bezier(.7,0,.25,1) .1s both, hilAOut .42s cubic-bezier(.7,0,.3,1) 1.06s forwards; }
@keyframes hilAIn  { from { transform: translateX(110%) skewX(-18deg); } to { transform: translateX(-30%) skewX(-18deg); } }
@keyframes hilAOut { from { transform: translateX(-30%) skewX(-18deg); } to { transform: translateX(-180%) skewX(-18deg); } }
@keyframes hilAInG  { from { transform: translateX(7000%) skewX(-18deg); } to { transform: translateX(4300%) skewX(-18deg); } }
@keyframes hilAOutG { from { transform: translateX(4300%) skewX(-18deg); } to { transform: translateX(-3000%) skewX(-18deg); } }
#hil-tr .tr-a .puck { position: absolute; left: 50%; top: 50%; width: min(30vw, 53vh); aspect-ratio: 1; transform: translate(-50%, -50%); opacity: 0; }
#hil-tr .tr-a .puck-in { position: absolute; inset: 0; }
#hil-tr .tr-a .puck img { width: 100%; height: 100%; display: block; filter: drop-shadow(0 14px 18px rgba(10,20,45,.35)); }
#hil-tr .tr-a .streaks { position: absolute; right: 78%; top: 38%; width: 70%; height: 24%; opacity: 0; }
#hil-tr .tr-a .streaks i { position: absolute; right: 0; height: 9%; border-radius: 9px; background: linear-gradient(90deg, transparent, var(--navy)); }
#hil-tr .tr-a .streaks i:nth-child(1) { top: 10%; width: 70%; }
#hil-tr .tr-a .streaks i:nth-child(2) { top: 45%; width: 100%; background: linear-gradient(90deg, transparent, var(--red)); }
#hil-tr .tr-a .streaks i:nth-child(3) { top: 80%; width: 55%; }
#hil-tr .tr-a .shine { position: absolute; inset: 0; border-radius: 50%; overflow: hidden; }
#hil-tr .tr-a .shine::after { content: ''; position: absolute; top: -10%; bottom: -10%; width: 30%; left: -50%; transform: skewX(-20deg); background: linear-gradient(90deg, transparent, rgba(255,255,255,.85), transparent); }
#hil-tr.play-a .tr-a .puck { opacity: 1; }
#hil-tr.play-a .tr-a .puck-in { animation: hilAPuck 1.25s cubic-bezier(.2,.9,.25,1) .26s both; }
#hil-tr.play-a .tr-a .streaks { animation: hilAStreak .5s ease-out .2s both; }
#hil-tr.play-a .tr-a .shine::after { animation: hilAShine .45s ease-in-out .68s both; }
@keyframes hilAPuck {
  0%   { opacity: 0; transform: translateX(120%) rotate(300deg) scale(.9); }
  4%   { opacity: 1; }
  34%  { opacity: 1; transform: translateX(0) rotate(0) scale(1.06, .94); }
  44%  { transform: translateX(0) rotate(0) scale(.98, 1.03); }
  52%  { transform: scale(1); }
  76%  { opacity: 1; transform: scale(1.03); }
  100% { opacity: 0; transform: translateX(-160%) rotate(-140deg) scale(.85); } }
@keyframes hilAStreak { 0% { opacity: 0; transform: translateX(80%); } 40% { opacity: .9; } 100% { opacity: 0; transform: translateX(-10%); } }
@keyframes hilAShine { from { left: -50%; } to { left: 130%; } }

/* B: iride con anelli */
#hil-tr .tr-b .panel { position: absolute; inset: 0; clip-path: circle(0% at 50% 50%); }
#hil-tr .tr-b .ring { position: absolute; left: 50%; top: 50%; width: 10vmax; aspect-ratio: 1; border-radius: 50%; transform: translate(-50%, -50%) scale(0); }
#hil-tr .tr-b .ring.r1 { border: 1.1vmin solid var(--red); }
#hil-tr .tr-b .ring.r2 { border: .7vmin solid var(--navy); }
#hil-tr .tr-b .logo { position: absolute; left: 50%; top: 50%; width: min(62vw, 110vh); transform: translate(-50%, -50%) scale(.4); opacity: 0; filter: drop-shadow(0 10px 18px rgba(20,35,74,.25)); }
#hil-tr .tr-b .logo img { width: 100%; display: block; }
#hil-tr .tr-b .logo .shine { position: absolute; inset: 0; overflow: hidden; -webkit-mask: ${url(EXT)} center / contain no-repeat; mask: ${url(EXT)} center / contain no-repeat; }
#hil-tr .tr-b .logo .shine::after { content: ''; position: absolute; top: 0; bottom: 0; width: 22%; left: -30%; transform: skewX(-20deg); background: linear-gradient(90deg, transparent, rgba(255,255,255,.9), transparent); }
#hil-tr .tr-b .bar { position: absolute; left: 50%; top: 73%; height: .9vh; width: 0; transform: translateX(-50%); background: linear-gradient(90deg, var(--navy), var(--red), var(--navy)); border-radius: 9px; }
#hil-tr.play-b .tr-b .panel { animation: hilBIris 1.55s cubic-bezier(.65,0,.3,1) both; }
#hil-tr.play-b .tr-b .ring.r1 { animation: hilBRing .7s cubic-bezier(.2,.8,.3,1) 0s both; }
#hil-tr.play-b .tr-b .ring.r2 { animation: hilBRing .7s cubic-bezier(.2,.8,.3,1) .08s both; }
#hil-tr.play-b .tr-b .logo { animation: hilBLogo 1.55s cubic-bezier(.2,1.2,.35,1) both; }
#hil-tr.play-b .tr-b .logo .shine::after { animation: hilBShine .5s ease-in-out .62s both; }
#hil-tr.play-b .tr-b .bar { animation: hilBBar 1.55s cubic-bezier(.3,.9,.3,1) both; }
@keyframes hilBIris { 0% { clip-path: circle(0% at 50% 50%); } 28% { clip-path: circle(75% at 50% 50%); } 70% { clip-path: circle(75% at 50% 50%); } 100% { clip-path: circle(0% at 50% 50%); } }
@keyframes hilBRing { 0% { transform: translate(-50%,-50%) scale(0); opacity: 1; } 100% { transform: translate(-50%,-50%) scale(16); opacity: 0; } }
@keyframes hilBLogo { 0%, 14% { opacity: 0; transform: translate(-50%,-50%) scale(.4); } 34% { opacity: 1; transform: translate(-50%,-50%) scale(1); } 68% { opacity: 1; transform: translate(-50%,-50%) scale(1.04); } 88%, 100% { opacity: 0; transform: translate(-50%,-50%) scale(.2); } }
@keyframes hilBShine { from { left: -30%; } to { left: 120%; } }
@keyframes hilBBar { 0%, 26% { width: 0; opacity: 1; } 44% { width: 44vw; } 66% { width: 44vw; opacity: 1; } 80%, 100% { width: 0; opacity: 0; } }

/* C: ante diagonali */
#hil-tr .tr-c .door { position: absolute; inset: 0; overflow: hidden; will-change: transform; }
#hil-tr .tr-c .door.l { clip-path: polygon(0 0, 58% 0, 42% 100%, 0 100%); transform: translateX(-102%); }
#hil-tr .tr-c .door.r { clip-path: polygon(58% 0, 100% 0, 100% 100%, 42% 100%); transform: translateX(102%); }
#hil-tr .tr-c .seam { position: absolute; top: -5%; bottom: -5%; left: 50%; width: .7vw; transform: translateX(-50%) skewX(-9deg); background: linear-gradient(180deg, transparent, var(--red) 15%, #fff 50%, var(--red) 85%, transparent); box-shadow: 0 0 2.4vmin .8vmin rgba(200,16,46,.55); opacity: 0; }
#hil-tr .tr-c .badge { position: absolute; left: 50%; top: 50%; width: min(27vw, 48vh); aspect-ratio: 1; transform: translate(-50%,-50%) scale(0) rotate(-25deg); }
#hil-tr .tr-c .badge img { width: 100%; display: block; filter: drop-shadow(0 12px 18px rgba(10,20,45,.35)); }
#hil-tr.play-c .tr-c .door.l { animation: hilCInL .42s cubic-bezier(.75,0,.2,1) both, hilCOutL .5s cubic-bezier(.7,0,.2,1) 1.1s forwards; }
#hil-tr.play-c .tr-c .door.r { animation: hilCInR .42s cubic-bezier(.75,0,.2,1) both, hilCOutR .5s cubic-bezier(.7,0,.2,1) 1.1s forwards; }
#hil-tr.play-c .tr-c .seam { animation: hilCSeam 1.6s linear both; }
#hil-tr.play-c .tr-c .badge { animation: hilCBadge 1.6s cubic-bezier(.2,1.3,.4,1) both; }
@keyframes hilCInL { from { transform: translateX(-102%); } to { transform: translateX(0); } }
@keyframes hilCInR { from { transform: translateX(102%); } to { transform: translateX(0); } }
@keyframes hilCOutL { from { transform: translateX(0); } to { transform: translateX(-102%); } }
@keyframes hilCOutR { from { transform: translateX(0); } to { transform: translateX(102%); } }
@keyframes hilCSeam { 0%, 22% { opacity: 0; } 27% { opacity: 1; } 40% { opacity: .35; } 66% { opacity: .35; } 70% { opacity: 1; width: .7vw; } 85%, 100% { opacity: 0; width: 6vw; } }
@keyframes hilCBadge { 0%, 20% { transform: translate(-50%,-50%) scale(0) rotate(-25deg); } 38% { transform: translate(-50%,-50%) scale(1) rotate(0); } 64% { transform: translate(-50%,-50%) scale(1.04) rotate(0); } 74% { transform: translate(-50%,-50%) scale(1.15) rotate(0); opacity: 1; } 86%, 100% { transform: translate(-50%,-50%) scale(1.9); opacity: 0; } }

/* animazioni ridotte: dissolvenza sullo sfondo a mattonelle */
#hil-tr .tr-f { opacity: 0; }
#hil-tr.play-f .tr-f { animation: hilFade .7s ease-in-out both; }
@keyframes hilFade { 0% { opacity: 0; } 45%, 55% { opacity: 1; } 100% { opacity: 0; } }
`;

    const HTML = `
<div class="tr tr-a">
  <div class="band red"></div><div class="band navy"></div><div class="band gold"></div>
  <div class="band panel"><div class="tiles"></div></div>
  <div class="streaks"><i></i><i></i><i></i></div>
  <div class="puck"><div class="puck-in"><img src="${BADGE}" alt=""><span class="shine"></span></div></div>
</div>
<div class="tr tr-b">
  <div class="panel"><div class="tiles"></div></div>
  <div class="ring r1"></div><div class="ring r2"></div>
  <div class="logo"><img src="${EXT}" alt=""><span class="shine"></span></div>
  <div class="bar"></div>
</div>
<div class="tr tr-c">
  <div class="door l"><div class="tiles"></div></div>
  <div class="door r"><div class="tiles"></div></div>
  <div class="seam"></div>
  <div class="badge"><img src="${BADGE}" alt=""></div>
</div>
<div class="tr tr-f"><div class="tiles"></div></div>`;

    let root = null, busy = null;
    function ensure() {
        if (root) return root;
        const st = document.createElement('style');
        st.id = 'hil-tr-css';
        st.textContent = CSS;
        document.head.appendChild(st);
        root = document.createElement('div');
        root.id = 'hil-tr';
        root.setAttribute('aria-hidden', 'true');
        root.innerHTML = HTML;
        document.body.appendChild(root);
        return root;
    }
    // immagini in cache subito, così la prima transizione non le aspetta
    function preload() { [BADGE, EXT, TILES].forEach(s => { const i = new Image(); i.src = s; }); ensure(); }
    const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // style: 'a' | 'b' | 'c' per forzarne uno (prove); altrimenti a caso
    function play(onCut, opts) {
        opts = opts || {};
        const el = ensure();
        // una transizione già in corso: il nuovo taglio avviene subito (lo schermo è già coperto o quasi)
        if (busy) {
            try { if (onCut) onCut(); } catch (e) { console.error('[transizione]', e); }
            return busy.done;
        }
        const t = reduced() ? 'f' : (opts.style && CUT[opts.style] ? opts.style : 'abc'[Math.floor(Math.random() * 3)]);
        el.classList.remove('play-a', 'play-b', 'play-c', 'play-f');
        void el.offsetWidth;                          // riparte l'animazione
        el.classList.add('on', 'play-' + t);
        let resolve;
        const done = new Promise(r => { resolve = r; });
        busy = { done, style: t };
        setTimeout(() => {
            try { if (onCut) onCut(); } catch (e) { console.error('[transizione]', e); }
        }, CUT[t]);
        setTimeout(() => {
            el.classList.remove('on', 'play-' + t);
            busy = null;
            resolve();
        }, LEN[t]);
        return done;
    }

    window.HIL_TRANSITIONS = { play, preload, isPlaying: () => !!busy, STYLES: ['a', 'b', 'c'] };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preload);
    else preload();
})();
