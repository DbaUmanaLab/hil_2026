# Squadre e leghe: `src/data/teams.json`

Tutti i dati delle squadre e dei giocatori stanno in **`src/data/teams.json`** (versione 2). Il gioco
lo legge all'avvio (`src/data/teams-loader.js`), quindi per modificare una squadra basta questo file
più le immagini. Il gioco va aperto con `npm start`: aperto con doppio clic su `index.html`
il file non si può leggere.

## Editor (consigliato)

Per modificare giocatori, formazioni e dati delle squadre senza toccare il JSON:

```
npm run editor
```

Si apre il browser su `http://localhost:5174` con l'editor (cartella `editor/`): elenco delle squadre,
schede dei giocatori con anteprima 3D in tempo reale (stessi volti e corporature del gioco), valori
tecnici, formazione e dati della squadra. «Salva» scrive `src/data/teams.json` (con una copia di
sicurezza in `editor/backups/`, ultime 30) e «Prova nel gioco» apre il gioco con i dati salvati.
L'editor permette di aggiungere, modificare ed eliminare giocatori, ma non di aggiungere o togliere
squadre. L'editor **non fa parte del gioco**: le build Android e iOS copiano solo `index.html`, `src/` e
`assets/`, quindi `editor/` non finisce mai nelle app.

## Aggiungere una squadra

1. Metti le immagini:
   - logo: `assets/logos/<id>.png`
   - maglie: `assets/jerseys/<id>_1.png` (prima divisa), `<id>_2.png` (seconda), 432×578 trasparenti
   - foto della schermata roster: `assets/rosters_backgrounds/strip/<id>.jpg` (circa 1350×1000)
2. Copia in `teams` il blocco di una squadra simile e cambia i campi qui sotto.
   L'ordine nell'elenco è l'ordine di scelta nel menu.

| Campo | Cosa contiene |
|---|---|
| `id` | identificativo unico, minuscolo e senza spazi (es. `asiago_newts`) |
| `league` | uno degli `id` in `leagues` (`SERIE A`, `SERIE B`, `UISP`, `LIGUE ELITE`, `RFEP`, `EXTRALIGA`, `SERIE A VINTAGE`). Campionati, Coppa Italia e Hockey Manager usano solo `SERIE A` e `SERIE B`; `SERIE A VINTAGE` è una categoria fittizia per le squadre che giocano solo amichevoli e partite rapide |
| `name`, `shortName`, `abbr` | nome completo, nome breve, sigla di 3 lettere per il tabellone |
| `jerseyClubId` | di solito uguale a `id` (diverso solo se usa le maglie di un altro club, come il Pike) |
| `homeArena` | palazzetto di casa: `cittadella`, `vicenza`, `milano`, `asiago`, `cus_verona`, `forli`, `fox_legnaro`, `edera_trieste`, `kraken_camaiore`, `villeneuve`, `roma`, `treviso`, `novi`, `empoli`, `time42`, `molina`, `ferrara`, `piacenza`, `kemarin`, `torre_pellice`, `parma`, `padova`, `rethel`, `valladolid`, `monleale`, `tres_cantos`, `arona`, `espanya`, `sagunto`, `metropolitano`, `castellon`, `aranda`, `rubi`, `anglet`, `angers`, `grenoble`, `caen`, `epernay`, `vierzon`, `metz`, `valence`, `palermo`, `riccione`, `bari`, `samb`, `beroun`, `prague_rats`, `zlin` |
| `logo` | nome del file in `assets/logos/` |
| `logoOnScoreboard` | `png` usa il logo anche sul tabellone 3D (per le squadre nuove lascia `png`) |
| `jerseys` | immagini delle maglie, una per divisa, nello stesso ordine di `kits` |
| `ratings` | `off`, `def`, `goa` (attacco, difesa, portiere): **calcolati dai giocatori** a ogni avvio (vedi sotto); il valore nel file è solo un promemoria che l'editor aggiorna |
| `colors` | `primary`/`secondary`: colori della squadra nelle schermate. `staffJacket`/`coachJacket`: giacche di magazziniere e allenatore in panchina |
| `rosterScreen` | `photo` (file in `assets/rosters_backgrounds/strip/`) e `focus` (punto da tenere al centro, es. `"50% 30%"`) |
| `coach` | `{ "first", "last", "role", "note" }`, oppure `null` |
| `coachModel` | facoltativo: aspetto dell'allenatore in panchina. `coach_1` tuta, `coach_2` giacca, pantaloni e berretto, `coach_3` giacca col fischietto, `coach_4` giacca aperta sulla felpa, `coach_5` Mauro Pierobon (colori fissi, non prende quelli della squadra), `coach_6` calvo con la barba, giacca aperta sulla felpa, `coach_7` tuta a righe bianche e jeans, `coach_woman_1` allenatrice in felpa e jeans. Se manca lo sceglie il gioco: `coach_woman_1` se il ruolo del coach è "Allenatrice", altrimenti `coach_1` in casa e `coach_2` in trasferta |
| `players` | tutti i giocatori della rosa (portieri compresi): vedi «Giocatori» |
| `lineup` | formazione: `{ "goalie": id, "backupGoalie": id, "lines": [ { "C": id, "LW": id, "RW": id, "D": id }, ×3 ] }` con gli `id` dei giocatori. Chi non è in formazione è una riserva |
| `kits` | divise: `{ "label", "primary", "pants", "helmet", "glove", "socks" }`, colori come `"#rrggbb"`. La maglia è l'immagine di `jerseys` (`primary` ne è solo il colore di riferimento, usato per i dettagli): pantaloni, casco, guanti e calzettoni (`socks`) si colorano qui. Senza `socks` i calzettoni prendono i colori dell'immagine della maglia. Facoltativi: `pantsStyle`, lo stile dei pantaloni (gli `id` di `src/game/PantsStyles.js`: `banda`, `tricolore`, `bicolore`, `toppa`, `ginocchio`, `pannelli`, `racing`, `blocchi`), e `pantsColors`, l'elenco dei suoi colori oltre al primo, che resta `pants` (es. `["#1b1c42", "#f2f2f2"]`). Senza `pantsStyle` i pantaloni sono in tinta unita; il portiere usa sempre solo `pants` |
| `country` | facoltativo: nazione della squadra (codice ISO a 2 lettere, es. `"FR"`). Se manca vale quella della lega |

## Giocatori

Ogni elemento di `players`:

| Campo | Cosa contiene |
|---|---|
| `id` | codice unico nella squadra (es. `"lago-edoardo"`): lo usa `lineup`. Non cambia se cambia il nome |
| `num`, `first`, `name` | numero di maglia, nome, cognome (in MAIUSCOLO) |
| `pos` | ruolo: `G` portiere, `C` centro, `LW` ala sinistra, `RW` ala destra, `D` difensore |
| `helmet` | facoltativo, giocatori di movimento: `visor` (casco con visiera, valore di serie) o `cage` (casco con griglia). Le giocatrici hanno sempre la griglia |
| `model` | facoltativo, giocatori di movimento: `2` = maniche arrotolate, avambracci nudi e nastro alle caviglie. Se manca (o `1`) il corpo con le maniche lunghe |
| `skating` | facoltativo, giocatori di movimento: `one` = senza disco pattina con la stecca in una mano. Se manca (o `two`) la tiene sempre a due mani. Ce l'ha circa il 70% dei giocatori |
| `nat` | nazionalità, codice ISO a 2 lettere (`"IT"`, `"FR"`, ...): bandiera nel roster e in partita. Le bandiere disponibili sono in `src/ui/Flags.js` |
| `gender` | `"M"` o `"F"` (giocatrice: modello femminile con griglia e coda di cavallo, volto femminile, niente barba) |
| `height`, `weight` | altezza in cm e peso in kg: statura e corporatura del modello 3D e peso nei contrasti |
| `face` | volto e carnagione: una delle teste di `src/game/HeadModels.js` (`m_cau_y1` … `m_afr_o`, `f_cau_y1` … `f_asi_o`) |
| `hairColor` | colore di capelli, barba e sopracciglia, `"#rrggbb"` |
| `facialHair` | `"none"`, `"stubble"` (barba di qualche giorno), `"beard"`, `"mustache"`, `"full"` (barba e baffi) |
| `g`, `a` | gol e assist della stagione (i punti si calcolano) |
| `stats` | valori tecnici da 1 a 99 (70 = giocatore medio), vedi sotto |

I campi d'aspetto che mancano vengono generati dal nome del giocatore (restano gli stessi a ogni partita).

### Valori tecnici (`stats`)

Formule in `src/data/player-stats.js`, usate sia dal gioco sia dall'editor. In partita ogni valore
sposta il comportamento rispetto al giocatore medio (70); per la CPU si somma al livello di difficoltà.

| Valore | Giocatori di movimento: effetto in partita |
|---|---|
| `speed` | Velocità: velocità massima (±14%) e accelerazione (±18%) |
| `strength` | Forza fisica: cariche più frequenti e più forti, resiste ai contrasti, protegge il disco, sposta gli avversari nei contatti (insieme al peso) |
| `shotPower` | Potenza di tiro: velocità del disco (±16%) |
| `accuracy` | Precisione di tiro: errore di mira della CPU, quanto il tiro dell'utente va verso l'angolo libero, dispersione |
| `passing` | Passaggio: precisione e velocità dei passaggi, la CPU vede più linee di passaggio |
| `defense` | Difesa: probabilità di rubare il disco col bastone |
| `stamina` | Resistenza: la linea si stanca più piano e recupera prima in panchina |

| Valore | Portieri: effetto in partita |
|---|---|
| `reflexes` | Riflessi: legge i tiri più spesso |
| `positioning` | Piazzamento: meno errori di posizione davanti alla porta |
| `agility` | Agilità: spostamenti laterali più rapidi, poke check più lungo |

### Rating della squadra

`off`, `def` e `goa` si ricalcolano dai giocatori in formazione: le tre linee pesano 42%, 33% e 25%;
l'attacco usa soprattutto tiro, precisione, velocità e passaggio degli attaccanti, la difesa soprattutto
difesa e forza del difensore di linea, `goa` è la valutazione del portiere titolare. Si vedono nei menu,
decidono le partite simulate (campionati, coppe) e il pubblico, e in Hockey Manager danno la valutazione
iniziale (`ovr`) di ogni giocatore.

### Formazione

Le linee sono 3 da 4 giocatori. Se mancano giocatori di movimento uno può comparire in più linee
(come Edoardo Rigoni negli Asiago Black-Out), mai due volte nella stessa. Posti vuoti o `id` sbagliati
vengono riempiti da soli con i giocatori liberi (prima chi ha quel ruolo): la console del browser lo segnala.
Il vecchio formato (`goalie`, `backupGoalies`, `lines`, `reserves` con i giocatori dentro) è ancora letto.

## Aggiungere una lega

Aggiungi un elemento in `leagues`: `id` (es. `"SERIE C"`), `name`, `federation`, `country`
(codice ISO della nazione, es. `"IT"`), `badge` (scritta del menu, es. `"Serie C • FISR"`) e
`rosterLabel` (scritta della schermata roster). Quando si affrontano squadre di nazioni diverse
le bandiere compaiono accanto ai nomi delle squadre.
Comparirà da sola nel filtro delle leghe delle amichevoli.

## Controllo veloce

Dopo una modifica ricarica la pagina. Se il JSON ha un errore (una virgola di troppo, una
parentesi mancante) il gioco mostra un messaggio invece del menu: la console del browser indica
la riga sbagliata.
