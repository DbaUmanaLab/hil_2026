// =====================================================================
// EDITOR DEL DATABASE SQUADRE/GIOCATORI di HIL 2026 — server locale
//
// Avvio:  npm run editor        (apre il browser su http://localhost:5174)
//
// Strumento interno: NON fa parte del gioco e non va distribuito. Le build Android (deploy/android) e
// iOS (deploy/ios) copiano solo index.html, src/ e assets/: la cartella editor/ resta fuori.
//
// Cosa fa:
//  - serve l'interfaccia dell'editor (editor/), e in sola lettura src/ e assets/ del gioco (modelli
//    delle teste, bandiere, loghi, maglie, formule dei valori in src/data/player-stats.js);
//  - GET  /api/db      → src/data/teams.json
//  - PUT  /api/db      → controlla e salva src/data/teams.json (copia di sicurezza in editor/backups/)
//  - GET  /api/arenas  → palazzetti disponibili (src/arenas/*.js)
//  - GET  /api/arenas-data → src/data/arenas.json (nomi, descrizioni, dati e sirena dei palazzetti)
//  - PUT  /api/arenas-data → controlla e salva src/data/arenas.json (copia di sicurezza in editor/backups/)
//  - /gioco/           → il gioco stesso, per provare subito le modifiche.
// Nessuna dipendenza: solo Node.js.
// =====================================================================
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { exec } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DB_FILE = path.join(ROOT, 'src', 'data', 'teams.json');
const ARENAS_FILE = path.join(ROOT, 'src', 'data', 'arenas.json');
const BACKUP_DIR = path.join(HERE, 'backups');
const MAX_BACKUPS = 30;
const PORT = +process.env.EDITOR_PORT || 5174;
const HOST = '127.0.0.1';                 // solo da questo computer
const S = createRequire(import.meta.url)(path.join(ROOT, 'src', 'data', 'player-stats.js'));

const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
    '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon'
};

function send(res, code, body, type = 'application/json; charset=utf-8') {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

// file statico sotto `base`, senza uscire dalla cartella
function serveFile(res, base, rel) {
    const file = path.resolve(base, '.' + path.sep + decodeURIComponent(rel));
    if (!file.startsWith(base + path.sep) && file !== base) return send(res, 403, { error: 'vietato' });
    fs.stat(file, (err, st) => {
        if (err) return send(res, 404, { error: 'non trovato' });
        const f = st.isDirectory() ? path.join(file, 'index.html') : file;
        fs.readFile(f, (e2, buf) => {
            if (e2) return send(res, 404, { error: 'non trovato' });
            send(res, 200, buf, MIME[path.extname(f).toLowerCase()] || 'application/octet-stream');
        });
    });
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on('data', c => { size += c.length; if (size > 20e6) { reject(new Error('dati troppo grandi')); req.destroy(); } else chunks.push(c); });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}

// ---------- controlli prima di salvare (gli stessi dell'editor: qui per sicurezza)
const POS = new Set(['G', 'C', 'LW', 'RW', 'D']);
function validate(next, current) {
    const errors = [];
    if (!next || !Array.isArray(next.teams) || !Array.isArray(next.leagues)) return ['Il file non ha la struttura attesa (leagues, teams)'];
    const ids = t => t.map(x => x.id).join('|');
    if (ids(next.teams) !== ids(current.teams)) errors.push('Le squadre non si possono aggiungere, togliere o riordinare');
    next.teams.forEach(t => {
        const where = `${t.name || t.id}`;
        if (!Array.isArray(t.players)) { errors.push(`${where}: manca l'elenco dei giocatori`); return; }
        if (t.coachModel != null && !/^coach_([1-7]|woman_1)$/.test(t.coachModel)) errors.push(`${where}: tipo di allenatore non valido (${t.coachModel})`);
        const seen = new Set(), seenNum = new Set();
        t.players.forEach(p => {
            if (!p.id || seen.has(p.id)) errors.push(`${where}: giocatore senza codice o con codice ripetuto (${p.id})`);
            seen.add(p.id);
            if (!String(p.name || '').trim()) errors.push(`${where}: un giocatore non ha il cognome`);
            if (!POS.has(p.pos)) errors.push(`${where}: ${p.name}: ruolo non valido`);
            if (p.model != null && ![1, 2].includes(p.model)) errors.push(`${where}: ${p.name}: tipo di giocatore non valido (${p.model})`);
            if (p.skating != null && !['one', 'two'].includes(p.skating)) errors.push(`${where}: ${p.name}: stile di pattinata non valido (${p.skating})`);
            const k = p.num + '|' + p.name;
            if (seenNum.has(k)) errors.push(`${where}: due giocatori con lo stesso numero e cognome (${p.num} ${p.name})`);
            seenNum.add(k);
            const st = p.stats || {};
            S.defsFor(p.pos).forEach(d => {
                const v = st[d.key];
                if (typeof v !== 'number' || v < S.MIN || v > S.MAX) errors.push(`${where}: ${p.name}: valore "${d.label}" non valido`);
            });
        });
        if (!t.players.some(p => p.pos === 'G')) errors.push(`${where}: serve almeno un portiere`);
        if (t.players.filter(p => p.pos !== 'G').length < 4) errors.push(`${where}: servono almeno 4 giocatori di movimento`);
    });
    return errors;
}

function backup(file = DB_FILE, prefix = 'teams') {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    fs.copyFileSync(file, path.join(BACKUP_DIR, `${prefix}-${stamp}.json`));
    const re = new RegExp('^' + prefix + '-.*\\.json$');
    const old = fs.readdirSync(BACKUP_DIR).filter(f => re.test(f)).sort();
    old.slice(0, Math.max(0, old.length - MAX_BACKUPS)).forEach(f => fs.unlinkSync(path.join(BACKUP_DIR, f)));
}

// scrittura sicura: file temporaneo e sostituzione. Su Windows la sostituzione fallisce (EPERM/EBUSY) se un
// altro programma tiene aperto il file (editor di testo, antivirus): si riprova e poi si scrive sul posto.
function writeDb(text, file = DB_FILE) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, text);
    for (let i = 0; i < 6; i++) {
        try { fs.renameSync(tmp, file); return; } catch (e) {
            if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 80);
        }
    }
    fs.writeFileSync(file, text);
    try { fs.unlinkSync(tmp); } catch (e) { /* niente */ }
}

// ---------- palazzetti (src/data/arenas.json): si modificano i dati, non si aggiungono né tolgono palazzetti
const ARENA_FIELDS = { name: 80, shortTitle: 80, location: 120, clubBadge: 160, capacity: 60, surface: 80, roof: 80, desc: 1200 };
const DEFAULT_SIRENS = ['classic', 'deep', 'brass', 'bright', 'electronic'];
function validateArenas(next, current) {
    const errors = [];
    if (!next || typeof next.arenas !== 'object' || !next.arenas) return ['Il file non ha la struttura attesa (arenas)'];
    const ids = o => Object.keys(o).sort().join('|');
    if (ids(next.arenas) !== ids(current.arenas)) errors.push('I palazzetti non si possono aggiungere né togliere');
    const sirens = Array.isArray(current.sirens) ? current.sirens : DEFAULT_SIRENS;
    Object.entries(next.arenas).forEach(([id, a]) => {
        Object.entries(ARENA_FIELDS).forEach(([k, max]) => {
            const v = a[k];
            if (v == null) return;
            if (typeof v !== 'string') errors.push(`${id}: "${k}" deve essere un testo`);
            else if (v.length > max) errors.push(`${id}: "${k}" è troppo lungo (massimo ${max} caratteri)`);
        });
        if (!String(a.name || '').trim()) errors.push(`${id}: manca il nome`);
        if (!String(a.shortTitle || '').trim()) errors.push(`${id}: manca il titolo breve`);
        if (!sirens.includes(a.siren)) errors.push(`${id}: sirena "${a.siren}" sconosciuta`);
        Object.keys(a).forEach(k => { if (!(k in ARENA_FIELDS) && k !== 'siren') errors.push(`${id}: campo "${k}" non previsto`); });
    });
    return errors;
}
async function saveArenas(req, res) {
    let next;
    try { next = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { errors: ['Dati non leggibili: ' + e.message] }); }
    const current = JSON.parse(fs.readFileSync(ARENAS_FILE, 'utf8'));
    const errors = validateArenas(next, current);
    if (errors.length) return send(res, 422, { errors });
    const out = Object.assign({}, current, { arenas: next.arenas });
    backup(ARENAS_FILE, 'arenas');
    writeDb(JSON.stringify(out, null, 2).replace(/\n/g, '\r\n') + '\r\n', ARENAS_FILE);
    console.log(`[editor] salvato src/data/arenas.json (${new Date().toLocaleTimeString('it-IT')})`);
    send(res, 200, { ok: true, data: out });
}

async function saveDb(req, res) {
    let next;
    try { next = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { errors: ['Dati non leggibili: ' + e.message] }); }
    const current = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    const errors = validate(next, current);
    if (errors.length) return send(res, 422, { errors });
    // formazione completata e rating ricalcolati dai giocatori (come fa il gioco)
    next.version = 2;
    next.teams.forEach(t => {
        const L = S.resolveLineup(t);
        t.lineup = {
            goalie: L.goalie ? L.goalie.id : null,
            backupGoalie: L.backup ? L.backup.id : null,
            lines: L.lines.map(line => Object.fromEntries(S.LINE_ROLES.map((r, j) => [r, line[j] ? line[j].id : null])))
        };
        t.ratings = S.expandTeam(t).ratings;
    });
    backup();
    writeDb(JSON.stringify(next, null, 2) + '\n');
    console.log(`[editor] salvato src/data/teams.json (${new Date().toLocaleTimeString('it-IT')})`);
    send(res, 200, { ok: true, db: next });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = url.pathname;
    try {
        if (p === '/api/db' && req.method === 'GET') return send(res, 200, fs.readFileSync(DB_FILE, 'utf8'));
        if (p === '/api/db' && req.method === 'PUT') return await saveDb(req, res);
        if (p === '/api/arenas-data' && req.method === 'GET') return send(res, 200, fs.readFileSync(ARENAS_FILE, 'utf8'));
        if (p === '/api/arenas-data' && req.method === 'PUT') return await saveArenas(req, res);
        if (p === '/api/arenas') {
            const list = fs.readdirSync(path.join(ROOT, 'src', 'arenas')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
            return send(res, 200, list);
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'metodo non permesso' });
        if (p === '/gioco') { res.writeHead(302, { Location: '/gioco/' }); return res.end(); }
        if (p.startsWith('/gioco/')) return serveFile(res, ROOT, p.slice('/gioco/'.length) || 'index.html');
        if (p.startsWith('/src/') || p.startsWith('/assets/')) return serveFile(res, ROOT, p.slice(1));
        if (p === '/' || p === '/index.html') return serveFile(res, HERE, 'index.html');
        if (/^\/(app|preview3d|arenas)\.js$|^\/style\.css$/.test(p)) return serveFile(res, HERE, p.slice(1));
        send(res, 404, { error: 'non trovato' });
    } catch (e) {
        console.error('[editor]', e);
        send(res, 500, { errors: [String(e.message || e)] });
    }
});

server.on('error', e => {
    if (e.code === 'EADDRINUSE') console.error(`[editor] la porta ${PORT} è occupata: forse l'editor è già aperto (http://localhost:${PORT}). Per usarne un'altra: EDITOR_PORT=5180 npm run editor`);
    else console.error('[editor]', e);
    process.exit(1);
});

server.listen(PORT, HOST, () => {
    const addr = `http://localhost:${PORT}`;
    console.log(`\n  Editor squadre HIL 2026 → ${addr}\n  (chiudi questa finestra o premi Ctrl+C per fermarlo)\n`);
    if (!process.argv.includes('--no-open')) {
        const cmd = process.platform === 'win32' ? `start "" "${addr}"` : process.platform === 'darwin' ? `open "${addr}"` : `xdg-open "${addr}"`;
        exec(cmd, () => {});
    }
});
