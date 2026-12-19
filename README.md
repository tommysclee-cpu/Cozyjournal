# Cozy Journal

A cozy, paper-style journal and planner for the web, made for Safari on iPad with Apple Pencil.

- **Month calendar** with two-way **Google Calendar** sync. Your events show on the month. Add, edit or delete them here and the change goes straight to Google. Changes made elsewhere show up within a minute, or when you come back to the app.
- **Page templates:** Daily page, To-do list, Work schedule, Bullet journal, Habits & mood and Gratitude & reflection, plus the weekly and monthly planners. Each is made of fill-in boxes, checklists, mood faces, stars and bubbles. Type, write in the boxes with the Apple Pencil, or tap **Write over** to ink and add stickers on top. Pick one from the **pages** tab, or change a day's style on its page.
- **Calendar on the page:** the Work schedule fills its hours from Google Calendar, and writing in an empty hour adds an event. On the Daily page and in the week view, type something like `3pm coffee with Sam` to add it.
- **Sign in with Google** so each person has their own private journal, the same on every device.
- **Daily journal pages:** typed notes in a handwriting font, Apple Pencil drawing (pen with pressure, marker, highlighter, eraser), original doodle and word stickers, and lined, dotted, grid or plain paper.
- **Week view:** a weekly spread with each day's Google events (add, edit, delete), a notes area per day, top priorities and a note to self for the week, and a tap-to-tick habit grid.
- **Mood, habits and monthly focus:** pick a mood and tick habits each day. The month page shows a habit tracker, a "focus this month" list and notes.
- **Private by design:** there is no server of our own. Journal pages are saved on your device first. Calendar data goes only between your device and Google.
- **Optional journal sync across devices** through your own free Supabase project. Sign in on the iPad and the phone and your pages, habits and notes stay the same on both.

All art in this app is original.

---

## 1. Run it on your computer (optional)

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## 2. Put it online so the iPad can use it (free)

The simplest host is **Vercel**, which works with private GitHub repos:

1. Go to https://vercel.com and sign in with GitHub.
2. Click **Add New… → Project**, pick **Cozyjournal**, and click **Deploy**. The defaults (Vite, `npm run build`, output `dist`) are right.
3. You get an address like `https://cozyjournal.vercel.app`. Every merge to `main` updates it automatically.

On the iPad, open that address in Safari, tap **Share → Add to Home Screen**. Using it from the Home Screen also stops Safari from clearing your journal pages.

## 3. Create the Google sign-in key (about 10 minutes, once)

Google needs an "OAuth client ID" so the app is allowed to ask for your calendar. It is free.

1. Open https://console.cloud.google.com and sign in with the Google account whose calendar you want.
2. At the top, click the project picker → **New Project**. Name it `Cozy Journal` → **Create**, then make sure it is selected.
3. Turn on the Calendar API: go to https://console.cloud.google.com/apis/library/calendar-json.googleapis.com and click **Enable**.
4. Set up the consent screen: go to **APIs & Services → OAuth consent screen** (it may be called **Google Auth Platform → Branding**).
   - App name: `Cozy Journal`, support email: your email. **Audience / User type: External.**
   - Under **Audience → Test users**, click **Add users** and add your own Gmail address.
   - Under **Data access**, you can add the scope `.../auth/calendar.events`. This step is optional for testing.
   - Leave the app in **Testing**. That's fine for personal use.
5. Create the key: go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**, name: `Cozy Journal web`.
   - **Authorized JavaScript origins**, add both:
     - `https://YOUR-APP.vercel.app` (your real address from step 2)
     - `http://localhost:5173` (only if you run it on your computer)
   - Leave "Authorized redirect URIs" empty. Click **Create**.
6. Copy the **Client ID**. It looks like `1234567890-abc….apps.googleusercontent.com`. You don't need the client secret.
7. In Cozy Journal, tap **⚙ Settings**, paste the Client ID, and tap **connect Google Calendar**. Approve the Google screen. It may warn that "Google hasn't verified this app". That's expected for your own app in Testing mode: tap **Continue**.

You can also bake the ID into the build: in Vercel, under **Settings → Environment Variables**, add `VITE_GOOGLE_CLIENT_ID` with the value, then redeploy. A setting pasted in the app takes priority.

### Good to know

- **Google sign-in lasts about an hour.** This is a browser-only app with no server holding a long-term key. When it runs out, tap **reconnect Google** at the top. It's one tap, with no password, while you're signed in to Google in Safari. If this gets annoying, a small server can keep you signed in for good. That could be a later upgrade.
- While the consent screen is in **Testing**, Google may ask you to approve again every 7 days.
- The app syncs your **primary** calendar. Repeating events can be edited one day at a time.
- **Back up your journal:** go to Settings → **download backup**. You can restore it on another device the same way.

## 4. Journal sync across devices with Supabase (optional, about 10 minutes, once)

Without this, each device keeps its own journal. With it, every page you write syncs to your own private Supabase database, and your other devices pick it up within a minute. If two devices change the same page, the most recent edit wins.

1. Go to https://supabase.com, click **Start your project**, and sign in with GitHub.
2. Click **New project**. Name it `cozy-journal`, set a database password and keep it somewhere safe (the app doesn't need it), pick the region closest to you, and click **Create new project**. Wait about a minute.
3. Create the table: open **SQL Editor → New query**, paste everything from [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. You should see "Success. No rows returned".
4. Optional, but simpler: go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**. Then creating your account works right away, with no confirmation email. It's only you using it.
5. Get the two values the app needs: go to **Project Settings → API** (it may be called **Data API** / **API Keys**) and copy:
   - **Project URL**, which looks like `https://abcdefgh.supabase.co`
   - **anon public** key, a long text starting with `eyJ…`. Use this one, *not* the `service_role` secret.
6. In Cozy Journal, go to **⚙ Settings → journal sync across devices**. This copy of the app already has Tommy's project URL and key built in (`src/config.ts`), so skip the pasting. Otherwise, paste the URL and the anon key under "Supabase connection". Then enter your email and a password (at least 6 characters), and tap **create account**. On every other device, tap **sign in** with the same email and password.

A small dot on the ⚙ button shows sync status: green is synced, yellow is syncing, red means there's a problem (open Settings to see it). The anon key is safe to have in the app. Row-level security in `schema.sql` means only your signed-in account can read or change your rows.

You can also bake the two values into the build in Vercel with the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

## Tech

Vite, React and TypeScript. Google Identity Services (token model) and Google Calendar API v3 (`calendar.events` scope). IndexedDB (via `idb-keyval`) for journal pages and settings. Optional Supabase (`@supabase/supabase-js`) for journal sync.

```
src/
  App.tsx                 app shell, sign-in, routing between month and day
  lib/google.ts           Google sign-in + Calendar API calls
  lib/useCalendar.ts      two-way sync: fetch, refresh every minute, instant edits pushed to Google
  lib/store.ts            journal pages, month notes, settings, backup/restore (IndexedDB)
  lib/cloud.ts            optional Supabase sync: local-first, newest edit wins
  lib/demo.ts             sample calendar for the preview build (npm run build:demo)
  lib/stickers.ts         original SVG sticker set and mood faces
  components/MonthView    month grid, focus card, habit tracker, month tabs
  components/DayView      day page: plans, mood, habits, paper
  components/JournalPage  typing, Apple Pencil ink, stickers, undo/redo
  components/EventEditor  create / edit / delete Google events
```

## 5. Turn on "Continue with Google" (about 10 minutes, once)

This lets anyone sign in with their Google account. Each account sees only its own journal (row-level security in `schema.sql`). Email and password sign-in keeps working.

**A. In Google Cloud** (the same project as the calendar key):

1. Open https://console.cloud.google.com/apis/credentials and click your **Cozy Journal web** OAuth client.
2. Under **Authorized redirect URIs**, click **Add URI** and paste `https://cyitncdjlupaiqdocgsg.supabase.co/auth/v1/callback`. Click **Save**.
3. On the same page, copy the **Client ID** and the **Client secret** (click the copy icon next to the secret; if none is shown, click **Add secret**).

**B. In Supabase:**

1. Open your project, then **Authentication → Sign In / Providers → Google**. Turn it **on**, paste the Client ID and Client secret, and click **Save**.
2. Go to **Authentication → URL Configuration**. Set **Site URL** to `https://cozyjournal.vercel.app`. Under **Redirect URLs**, click **Add URL** and add `https://cozyjournal.vercel.app/**`. Click **Save**.

**C. Sharing the app with other people:**

- While the Google consent screen is in **Testing**, only people you add under **Google Auth Platform → Audience → Test users** can sign in and connect their calendar (up to 100 people).
- Signing in only uses name and email, which Google doesn't need to review. Calendar access is a "sensitive" permission: to open it to anyone without adding them as test users, publish the app and complete Google's verification, which needs a privacy policy page and a short video of the app.
- If you already have an email account with the same Gmail address, Google sign-in joins it to the same journal.
- On a shared iPad, tick **also remove my pages from this device** before **sign out**. If a different person signs in on a device that still has someone else's pages, the app asks whether to start fresh or copy them in.
