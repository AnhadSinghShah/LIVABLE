/* Public connection settings for LIVABLE's database.
   The anon key is meant to be public: it can only call LIVABLE's read-only
   functions (search_documents, latest_air_quality, air_quality_series).
   It must never be replaced with the service_role key. Leave both empty and
   the site shows "not connected yet" instead of any data. */
window.LIVABLE_CONFIG={
 supabaseUrl:'https://zmpjzdvcmwggvpdovdzw.supabase.co',
 supabaseAnonKey:'sb_publishable_WBhp8ZDYloyJBWSKtMhkDg_7TAcFRi6'
};
