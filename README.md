# Cozy Journal

A cozy, paper-style journal and planner for the web, made for Safari on iPad with Apple Pencil.

- **Month calendar** with two-way **Google Calendar** sync. Your events show on the month. Add, edit or delete them here and the change goes straight to Google. Changes made elsewhere show up within a minute, or when you come back to the app.
- **Daily journal pages:** typed notes in a handwriting font, Apple Pencil drawing (pen with pressure, marker, highlighter, eraser), original doodle and word stickers, and lined, dotted, grid or plain paper.
- **Mood, habits and monthly focus:** pick a mood and tick habits each day. The month page shows a habit tracker, a "focus this month" list and notes.
- **Private by design:** there is no server. Journal pages stay on your device, in the browser's storage. Calendar data goes only between your device and Google.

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

## Tech

Vite, React and TypeScript. Google Identity Services (token model) and Google Calendar API v3 (`calendar.events` scope). IndexedDB (via `idb-keyval`) for journal pages and settings.

```
src/
  App.tsx                 app shell, sign-in, routing between month and day
  lib/google.ts           Google sign-in + Calendar API calls
  lib/useCalendar.ts      two-way sync: fetch, refresh every minute, instant edits pushed to Google
  lib/store.ts            journal pages, month notes, settings, backup/restore
  lib/stickers.ts         original SVG sticker set and mood faces
  components/MonthView    month grid, focus card, habit tracker, month tabs
  components/DayView      day page: plans, mood, habits, paper
  components/JournalPage  typing, Apple Pencil ink, stickers, undo/redo
  components/EventEditor  create / edit / delete Google events
```
