// --- src/analytics/firebase-config.js ---
// Configurazione di Firebase per la versione web (browser) di HIL 2026: Firebase console › Impostazioni progetto ›
// Le tue app › App web › Configurazione SDK. Lasciata a null la versione web non invia nulla (le app Android e iOS
// usano invece google-services.json e GoogleService-Info.plist: vedi deploy/android/README.md e deploy/ios/README.md).
// Questi valori non sono segreti (finiscono comunque nella pagina), ma conviene limitare la chiave ai domini del gioco.
window.HIL_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAfgsRXg8NbhoB4cEvxrK5UdYf9oz64b1c",
  authDomain: "hil-2026.firebaseapp.com",
  projectId: "hil-2026",
  storageBucket: "hil-2026.firebasestorage.app",
  messagingSenderId: "855377278167",
  appId: "1:855377278167:web:d07112dca83ea3f882ec92",
  measurementId: "G-WTWTS9QFBJ"
};

/* esempio:
window.HIL_FIREBASE_CONFIG = {
    apiKey: '...',
    authDomain: 'hil2026.firebaseapp.com',
    projectId: 'hil2026',
    appId: '1:...:web:...',
    measurementId: 'G-XXXXXXXXXX'
};
*/
