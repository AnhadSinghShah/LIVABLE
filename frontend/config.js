/* Public connection settings for LIVABLE's database.
   The anon key is meant to be public: it can only call LIVABLE's read-only
   functions (search_documents, latest_air_quality, air_quality_series).
   It must never be replaced with the service_role key. If supabaseUrl changes,
   change connect-src in every HTML file's Content-Security-Policy to the new host.
   Leave both empty and the site shows "not connected yet" instead of any data. */
window.LIVABLE_CONFIG={
 supabaseUrl:'https://zmpjzdvcmwggvpdovdzw.supabase.co',
 supabaseAnonKey:'sb_publishable_WBhp8ZDYloyJBWSKtMhkDg_7TAcFRi6',
 pushKey:'', // the public half of the Web Push key pair; empty hides "Tell me when it changes"
 reportCities:['bhopal'], // where the complaint form is offered once open; other cities say "Coming soon"
 correctionsEmail:'', // where departments write to correct a figure; while empty, pages point to the Corrections page
 reportOpen:false // true opens the complaint form to everyone; docs/complaints.md lists what must be ready first
};
