/**
 * Copy to config.js (gitignored) and fill with your Supabase project values.
 * Use the legacy anon JWT from Project Settings → API as supabaseAnonKey
 * (required when the Edge Function has verify_jwt enabled).
 */
window.NTI_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  edgeFunctionName: "feed-dashboard",
  supabaseAnonKey: "YOUR_SUPABASE_ANON_JWT",
};
