/* Supabase connection for shared use by all staff.
   Fill in both values from Supabase: Project Settings → API (or "Connect").
   - supabaseUrl: Project URL, e.g. https://abcdefghijkl.supabase.co
   - supabaseKey: the PUBLISHABLE key (sb_publishable_…) or the legacy "anon public" key.
     This key is designed to be public; the data is protected by sign-in + Row Level Security.
     NEVER put the secret / service_role key here.
   Leave both empty to run in demo mode (data stays in one browser). */
window.APP_CONFIG = {
  supabaseUrl: "https://tmnolagosxslolzodebv.supabase.co",
  supabaseKey: "sb_publishable_wYFgFNBvUZc6xqhQl61_1Q_aPHGrXz1"
};
