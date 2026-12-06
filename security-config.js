/* Notes Bazar - security settings (safe to be public: nothing secret is here).
 * Leave "enabled" as false until the Cloud Functions are deployed (see SECURITY_REPORT.md, step 6).
 * Then change it to true and upload this file again. */
window.NB_SEC_CONFIG = {
  enabled: false, // true = login/signup/admin login go through the rate-limited Cloud Functions
  functionsBase: 'https://asia-south1-notes-market-d309b.cloudfunctions.net',
  allowDirectFallback: false, // when enabled=true and the function is unreachable: false = show an error (secure)
  appCheckSiteKey: '', // paste your reCAPTCHA site key here after step 8 of the guide (empty = App Check off)
  firebase: {
    apiKey: 'AIzaSyChG_jBGcieowmVVKHdwaiI1zvOwvvPag0',
    authDomain: 'notes-market-d309b.firebaseapp.com',
    databaseURL: 'https://notes-market-d309b-default-rtdb.firebaseio.com',
    projectId: 'notes-market-d309b',
    appId: '1:661796727875:web:f19697629ed298546138f6'
  }
};
