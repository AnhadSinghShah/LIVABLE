// The site's own scripts expect a browser. This gives them the few names they read, so the server draws a case with the same code as the phone. Import it before them.
globalThis.window = globalThis;
globalThis.location ??= { search: '', pathname: '', hostname: '' };
// the public settings of frontend/config.js that the drawing needs (test_functions.py compares them)
globalThis.LIVABLE_CONFIG ??= { supabaseUrl: 'https://zmpjzdvcmwggvpdovdzw.supabase.co', supabaseAnonKey: 'sb_publishable_WBhp8ZDYloyJBWSKtMhkDg_7TAcFRi6', reportCities: ['bhopal'], reportOpen: true, correctionsEmail: 'complaints@livable.today' };
