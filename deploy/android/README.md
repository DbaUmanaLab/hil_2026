# HIL 2026 — APK Android

App Android nativa minimale: una WebView a tutto schermo che serve il gioco dagli asset
dell'APK tramite `WebViewAssetLoader` (origine `https://appassets.androidplatform.net/`),
quindi `fetch`, `XMLHttpRequest`, `localStorage`, WebGL e audio funzionano come nel browser.

Il gioco **non è duplicato** qui: a ogni build Gradle copia dalla radice del repository
`index.html`, `src/` e `assets/` dentro `app/build/generated/hilweb/web/`.
Basta quindi rifare la build per avere nell'APK l'ultima versione del gioco.

Gli asset non vanno nell'app così come sono: `tools/bundle_assets.py` (lanciato dalla build, serve Python
con Pillow) ne prepara in `deploy/bundle-assets/` una copia alleggerita, senza le foto originali dei
palazzetti e dei roster e coi file inutilizzati esclusi, con le texture ricompresse. Con
`pip install imagequant` riduce anche i PNG a 256 colori; con `ffmpeg` nel PATH porta la musica a 128 kbps.
Se lo script non riesce si copiano gli asset originali.

## Versione offline

Con `hil.offline=true` (default, in `gradle.properties`) la prima build scarica in `vendor/`
Phaser 3.60, Tailwind (Play CDN 3.4.17) e i font Google (Montserrat, Oswald),
e nella copia di `index.html` dentro l'APK i link ai CDN vengono sostituiti con quelli locali.
Three.js non passa da `vendor/`: è già nel repository (`src/vendor/three.min.js`, generato con
`npm run build:three`) e finisce nell'APK insieme al resto di `src/`.
L'`index.html` del repository non viene toccato. Con `hil.offline=false` l'APK carica le librerie
dai CDN e serve la rete.

`vendor/` è nel `.gitignore`: per riscaricare le librerie basta cancellarla.

## Requisiti

- Android Studio (Ladybug o successivo): include JDK 17 e Android SDK
- oppure da riga di comando: JDK 17 e Android SDK 35, con `sdk.dir` in `local.properties`
  o la variabile `ANDROID_HOME`

## Build

**Android Studio**: *File › Open* sulla cartella `deploy/android`, attendi il Gradle sync,
poi *Build › Build App Bundle(s) / APK(s) › Build APK(s)*.

**Riga di comando** (da `deploy/android`):

```powershell
.\gradlew.bat assembleDebug      # APK di debug, installabile subito
.\gradlew.bat assembleRelease    # APK di release (firmato se c'è keystore.properties)
```

Oppure dalla radice del repository con npm (funziona su Windows, macOS e Linux):

```powershell
npm run apk            # assembleDebug
npm run apk:release    # assembleRelease
npm run apk:install    # installDebug sul telefono collegato
npm run apk:clean      # clean
```

Gli script npm usano da soli il JDK incluso in Android Studio, se è installato nel percorso
standard; altrimenti puoi indicare un JDK 17+ con la variabile `HIL_JAVA_HOME`.

Gli APK finiscono in `app/build/outputs/apk/debug/` e `app/build/outputs/apk/release/`.
Per installare su un telefono collegato via USB: `.\gradlew.bat installDebug`.

## Firma della release

1. Crea una chiave (una volta sola, e conservala: senza non puoi aggiornare l'app):
   ```powershell
   keytool -genkeypair -v -keystore hil2026.jks -alias hil2026 -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Crea `deploy/android/keystore.properties` (è nel `.gitignore`):
   ```properties
   storeFile=hil2026.jks
   storePassword=...
   keyAlias=hil2026
   keyPassword=...
   ```

## Comportamento dell'app

- Tutto schermo immersivo, schermo sempre acceso, rotazione libera (rispetta il blocco rotazione).
- **Indietro** = tasto Esc del gioco (pausa / chiudi menu); due volte entro 2 secondi per uscire.
- I link esterni si aprono nel browser di sistema.
- In background (tasto Home) la partita va in pausa e l'audio si sospende; riprende al ritorno.

## Android TV

- Compare nella home della TV (`LEANBACK_LAUNCHER`, banner 320×180 in `res/drawable-*/tv_banner.png`);
  touchscreen e controller non sono obbligatori, quindi si installa su TV, telefoni e tablet.
- Serve **OpenGL ES 3.0** (WebGL 2, richiesto da three.js): i box che hanno solo ES 2.0 non lo
  vedono nel Play Store. Se la WebView del dispositivo non offre WebGL 2 il gioco mostra un messaggio
  che invita ad aggiornare *Android System WebView*.
- **Telecomando**: frecce per muoversi nei menu e in partita, OK per confermare; in partita OK breve =
  passaggio, OK tenuto = tiro caricato, Indietro = pausa, Play/Pausa = pausa. Carica e cambio linea non
  hanno un tasto sul telecomando: linee e telecamera si cambiano dal menu di pausa.
- **Controller** (Bluetooth o USB): mappa completa, vedi `src/input/Gamepad.js`.
- L'app dice alla pagina se gira su una TV (`window.HILApp.isTv()`): gli aiuti a schermo mostrano i
  tasti del telecomando (OK, Indietro) o del controller (A, B) invece di quelli della tastiera.
- Icona: il badge del gioco (`assets/logos/game badge.png`) su fondo bianco.
- Nella build di debug la WebView si può ispezionare da `chrome://inspect` sul PC.

## Dimensioni

Gli asset del gioco pesano circa 125 MB, quindi l'APK sarà di quella taglia: va bene per
l'installazione diretta. Per Google Play (limite di 200 MB per l'AAB base) usa
`bundleRelease` e, se gli asset crescono, valuta Play Asset Delivery.

## Statistiche di gioco e Crashlytics (Firebase)

Il gioco registra, solo col consenso del giocatore, statistiche anonime (Firebase Analytics) e crash/errori
(Firebase Crashlytics): vedi `src/analytics/Telemetry.js`. Per attivarle nell'APK:

1. [Firebase console](https://console.firebase.google.com/) › crea (o apri) il progetto › *Aggiungi app* › Android,
   nome del pacchetto `it.hil2026.game`.
2. Scarica `google-services.json` e mettilo in `deploy/android/app/google-services.json`.
3. Nella console attiva **Analytics** e **Crashlytics**, poi `npm run apk`.

Senza `google-services.json` l'APK si costruisce come prima e non invia nulla. La raccolta parte spenta
(`AndroidManifest.xml`) e la accende il giocatore: alla prima apertura (richiesta dopo l'avviso iniziale) o in
*Opzioni › Privacy*. Il ponte con la pagina è `Telemetry.java` (`window.HILTelemetryNative`).
Per vedere gli eventi in tempo reale: Firebase console › Analytics › *DebugView*, dopo
`adb shell setprop debug.firebase.analytics.app it.hil2026.game`.
