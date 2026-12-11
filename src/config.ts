// Built-in connection details, so the app works without pasting anything in Settings.
// Both values are meant to be public: the Supabase publishable key only allows what the
// row-level security rules in supabase/schema.sql allow (each signed-in person sees only their own rows).
export const DEFAULT_SUPABASE_URL = 'https://cyitncdjlupaiqdocgsg.supabase.co'
export const DEFAULT_SUPABASE_KEY = 'sb_publishable_7KqMFev6SUxUCf7dCXVLlg_tRh4SJB-'

// Google OAuth client ID (public; Google only accepts it from https://cozyjournal.vercel.app).
export const DEFAULT_GOOGLE_CLIENT_ID = '1002224635351-7gadb39ftc0m7i866bq498b63og5rbi7.apps.googleusercontent.com'
