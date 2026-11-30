# FLEXA — Product & Engineering Spec

> Source of truth for what we build. Copied from the product brief (Claude Doc).
> Phase plan: see section 12. Decisions that differ from this spec are recorded in `docs/DECISIONS.md`.

## 1. Your role and how we work
You are a senior full-stack engineer and product designer. Build FLEXA: a free, mobile-first web platform where people compete in real sports. Later it becomes a native app and goes worldwide, so build for that from day one.
- Talk to me in Uzbek (Latin script). Write code, comments, commits and docs in English.
- Do not write code yet. First send the plan from section 13 and wait for my OK.
- Work in the phases from section 12. Each phase ends as a working, deployed slice. Then stop and tell me in Uzbek what you built, how to test it on my phone, and what comes next.
- If something is unclear or hard to undo, ask me. For small details, pick the sensible option and tell me what you picked.
- Library APIs change. Check the current official docs before using any SDK (Telegram, Supabase, MediaPipe, MapLibre, Anthropic, Next.js). Never invent API names.
- Be honest about limits. If something cannot work in a browser (for example GPS with the screen locked), say so and propose the best workaround.

## 2. Product vision
The camera counts reps on the device and GPS tracks runs. Every verified rep and kilometre moves the user, their city, their clan and their country up the rankings. The goal: make people move every day because competing is fun.
Inspiration: the FitDuel-style country race ("100 countries, one leaderboard, every rep moves your flag") and Mobile Legends-style ranked play (5v5 teams, lobbies, clans, tiers, stars, seasons, local titles). Use them only as inspiration: our own names, artwork and brand. Never copy their assets, logos or rank names.
Exercises in v1:
1. Push-ups (camera)
2. Squats (camera)
3. Crunches and sit-ups, "press" (camera)
4. Pull-ups on a horizontal bar, "turnik" (camera)
5. Running (GPS), including a territory war on the map
Pillars:
- Accurate, fair camera rep counting
- Duels, ranked tiers and leaderboards
- Running with GPS, territory war and a live map
- AI coach: free-time and daily-routine planning, calorie targets, calories from food photos, motivation in the user's language
- Telegram login and a Telegram reminder bot
- 5v5 team battles with MOBA-style lobbies, friends and parties
- Clans: the social core of the app
- Our own currency (Volts), shop, events, titles and stickers

## 3. Hard rules
- Everything is free. No Pro plan, paywalls, subscriptions, ads or payment code in v1.
- Camera video never leaves the device. Pose detection runs on-device; the server gets only counts and compact angle data for anti-cheat.
- Ask for camera and location permission only when the feature is used, after a short screen that explains why.
- Mobile-first. It must run well on mid-range Android phones on 4G, and on iOS Safari.
- Every user-facing string goes through i18n from the first commit. No hard-coded text.
- Scoring is server-authoritative: the client reports, the server validates and awards points.
- No fake or mock data in production code. Seed data only for local development.
- Secrets live only on the server. Nothing secret in client bundles.
- Currency is earned, never bought: no real-money purchases, no cash-out, no transfers between users, no loot boxes, and nothing that buys stars, ranks or a better result.

## 4. Tech stack and architecture
Use this stack unless you have a strong reason to change it. If you change something, explain why first.
- Web app: Next.js (App Router), TypeScript in strict mode, Tailwind CSS, shadcn/ui, Motion (Framer Motion) for animation.
- Data: TanStack Query for server state, Zustand for local state, Zod validation on client and server.
- Backend: Supabase: Postgres with PostGIS, Auth, Realtime (duels, 5v5 matches, lobbies, presence, clan chat), Storage (private buckets for food photos), Edge Functions, pg_cron for scheduled jobs. Row Level Security on every table.
- Pose detection: MediaPipe Pose Landmarker (@mediapipe/tasks-vision) in the browser, GPU delegate with CPU fallback. If you know a better current option, propose it with reasons.
- Maps: MapLibre GL JS with globe view and a production tile provider (for example MapTiler or OpenFreeMap). Never use the public OSM tile servers in production.
- Territory grid: Uber H3 (h3-js).
- AI: Anthropic API, server-side only, official TypeScript SDK. A vision-capable model for food photos and plans (for example claude-sonnet-5-5), a cheaper one for short chat and motivation (for example claude-haiku-5-5). Check current model IDs on docs.claude.com.
- Telegram bot: grammY (TypeScript) in webhook mode.
- i18n: next-intl, locale in the URL (/uz, /ru, /en ...).
- PWA: installable, offline shell, workout and run results queued offline and synced later.
- Quality: Vitest, Playwright, ESLint, Prettier, Sentry for errors, privacy-friendly analytics (for example PostHog) only with consent.
- Hosting: Vercel plus Supabase to start. Keep the database and storage region configurable (see the data note in section 9).
Architecture for the future native app:
- Monorepo (pnpm + Turborepo): apps/web, apps/bot, packages/core, packages/ui, packages/db, packages/i18n.
- packages/core is pure TypeScript with no browser APIs: rep-counting state machines, scoring, rank math, territory rules, anti-cheat checks. The future React Native (Expo) app reuses it as is.
- API-first: business logic lives in typed server endpoints or database functions, never only inside React components.
- Exercises are data, not code branches. One config per exercise: landmarks, angles, thresholds, camera view, voice cues, MET value. Adding plank or lunges later should need only a new config plus tests.
- Device features (camera, GPS, motion sensors, notifications) sit behind small interfaces, so the native app can swap in native versions.

## 5. Features

### 5.1 Login with Telegram (the only login method)
- Use Telegram's current OpenID Connect login: Authorization Code Flow with PKCE, plus state and nonce. Docs: https://core.telegram.org/bots/telegram-login
- Scopes: openid profile, plus bot access (telegram:bot_access in OIDC, write in the JS library) so our bot can message the user. Do not ask for the phone number.
- On the server, verify the id_token signature against Telegram's JWKS and check iss, aud and exp. Then create or link the Supabase user and start a session. Check the Supabase docs for the right way to connect a custom OIDC provider.
- Inside Telegram (Mini App), sign the user in automatically by validating initData on the server.
- The login popup needs Cross-Origin-Opener-Policy: same-origin-allow-popups, not same-origin.
- Keep auth swappable: the native app will use Telegram's iOS and Android login SDKs.
Onboarding takes under 60 seconds: language (before login), then country and city, nickname, goal and fitness level, a short permissions explainer, and the first workout. Everything except language and country can be skipped and filled in later.

### 5.2 Camera workouts: push-ups, squats, crunches, pull-ups
The site counts reps by itself, accurately and fairly. Targets: at least 95% counting accuracy on our test videos and at least 20 FPS on a mid-range Android phone.
Flow for every exercise:
1. A short animation shows where to put the phone (distance, height, side or front view).
2. Camera permission: our explainer screen first; if denied, step-by-step instructions for that browser.
3. Setup check: the needed joints are visible, the light is good, the phone is steady. A green frame means ready.
4. 3-2-1 countdown with sound, then counting.
5. Result: reps, valid and rejected reps, form score, calories, personal best, rank progress, share card.
Counting engine (in packages/core):
- Joint angles from pose landmarks, smoothed (One Euro filter or EMA), ignored when landmark visibility is low.
- One state machine per exercise (TOP → DOWN → BOTTOM → UP → TOP) with hysteresis, so jitter never double-counts.
- Only a full range of motion counts. A partial rep flashes "No rep" with the reason.
- Live cues by voice in the user's language (Web Speech API) and on screen: "Go lower", "Keep your back straight", "Arms fully straight".
Starting thresholds (tune them on real test videos):
| Exercise | Camera | Bottom of rep | Top of rep | Form checks |
|---|---|---|---|---|
| Push-up | Side view, phone on the floor 1.5–2 m away | Elbow angle under 90° | Elbow angle over 155° | Shoulder–hip–ankle line over 160° (no sagging or piking). Knee push-ups are a separate, unranked variant |
| Squat | Front or side view, 2–3 m | Knee angle under 100° (hip at knee level) | Knee and hip angles over 160° | Heels down, knees over toes, no half reps |
| Sit-up / crunch | Side view, 1.5–2 m | Lying: shoulder–hip–knee angle over 120° | Sit-up: angle under 70°. Crunch: angle drops at least 25° from the lying calibration | Hips stay down, no jerking with the neck |
| Pull-up | Front or back view, phone on the floor angled up, 2–3 m from the bar | Dead hang: elbow angle over 150° | Chin over the bar: nose landmark above the wrist line | Bar line = wrist height, calibrated in a 2-second hang at the start. Flag kipping (large hip swing); strict mode for ranked |
Engineering details:
- Lazy-load the pose model with a progress bar and cache it in the service worker. Use the lite model on weak devices.
- Run inference off the main thread where possible (Web Worker + OffscreenCanvas).
- Screen Wake Lock during workouts. playsinline and muted video for iOS. Front camera by default with a switch, mirrored preview.
- Skeleton overlay on a canvas, a huge counter with tabular numbers, vibration on each rep where supported.
- Calories = MET × body weight × time, labelled as an estimate.
- A hidden Pose Lab dev page: record landmark streams from the camera or a video file, label the true rep count, save them as JSON fixtures and replay them in unit tests. CI reports accuracy per exercise.
- Modes outside duels: free training, max reps in 60 seconds, first to N reps, daily quests.

### 5.3 Running with GPS
- Ask for location only when the user taps "Start run", after a short screen that explains why (route, distance, territory). If denied, show how to turn it on in that browser, and offer a manual or treadmill mode that earns no territory and no ranked points.
- Track with watchPosition in high-accuracy mode. Drop points with poor accuracy (for example over 30 m), smooth the track, reject impossible jumps, auto-pause when the user stands still.
- Live screen: distance, time, current and average pace, km splits, a mini map with the route and the cells being captured. A voice update every km in the user's language.
- Honest web limit: browsers usually stop GPS when the screen locks or the tab goes to the background, especially on iOS. Use the Screen Wake Lock API, ask the user to keep the screen on, and handle gaps cleanly. Full background tracking comes with the native app.
- Offline-first: save the run on the device and sync later. Store the route as a PostGIS LineString.
- Run duels: fastest 1 km, fastest 5 km, most km this week.

### 5.4 Territory war
The map is split into H3 hexagons (start with resolution 10, about 0.015 km² per cell; keep it configurable).
- Claim: running through a cell claims it. Closing a loop (finishing near an earlier point of the same run) also captures every cell inside it, Paper.io style. Cap the area one loop can capture.
- Steal: running through someone else's cell attacks it. Cells have strength 1–3: repeat runs raise it, attacks lower it, and at 0 the cell changes owner.
- Decay: if the owner does not come back (for example within 7 days), cells lose strength and later turn neutral. This keeps the map alive.
- Teams: cells also count for the user's clan, district, city and country. Weekly territory seasons with leaderboards by km² held.
- Alerts: "Your zone in Chilonzor is under attack" in the app and through the bot.
- Fair play: only runs that pass the GPS checks in section 8 capture cells. Car or bike speeds capture nothing.
- Privacy: routes are private by default. The public map shows cell owners, never route lines or live positions. Users set privacy zones (home, work) where cells show no owner name. Users under 18 are always anonymous on the map.
- Safety: a short "watch the traffic" reminder before runs. Never place bonus cells or events in unsafe spots (highways, rail lines, closed areas).

### 5.5 Map (a core screen, do not skip it)
- World view: a globe with countries coloured by score and their flags on top, a live country race. Tap a country for its leaderboard and its top regions and cities.
- City view: zoom in to see the hex territory layer: my cells, my clan's cells, rivals, neutral. Tap a cell for owner, strength and a "Capture it" button.
- Layers: territories, my runs (private), an anonymous activity heatmap, events and challenges nearby.
- Local first: region (viloyat) and district boundaries of Uzbekistan for local leaderboards, and the same structure for every other country.
- Fast on mid-range phones: vector tiles, clustering, H3 cells loaded per viewport and zoom level.

### 5.6 Duels
- Live 1v1 duel: matchmaking by hidden rating, per exercise. Each player sees the opponent's live counter and a stylised avatar that copies the opponent's pose from landmarks, never video. Send compact landmark frames about 10 times per second over Supabase Realtime; on weak networks fall back to the counter only.
- Async duel: challenge a friend or a random player with a Telegram share link; they have 24 hours to beat the result.
- Modes: max reps in 60 seconds, first to N reps, endurance (a pause over 3 seconds ends it); for running, fastest 1 km.
- Matchmaking: widen the rating range the longer the user waits and show the estimated wait. If nobody is online, offer a "ghost" duel against a real past result, clearly labelled as a replay.
- Result screen: winner, reps, form score, stars won or lost, badges such as "Perfect form" or "Comeback".

### 5.7 Friends, party and lobby
- Friends: add by username, QR code or Telegram share link, from "recent players" after every match, and from clan members. Friend requests, online status (online, in a match, training) and a friendship level that grows when you play together and unlocks duo and squad badges.
- Party lobby: any player can open a lobby with 5 slots: the leader in the first slot and 4 empty slots with a "+" button. Fill them with friends, clan members or a Telegram invite link. Each slot shows avatar, rank badge, main exercise and Ready status.
- Queue: the leader starts matchmaking when everyone is Ready. Parties of 1 to 5 can queue; solo players and small parties fill the empty slots. Full 5-player parties are matched against full parties whenever possible.
- Lobby chat with quick messages and stickers. The leader can kick, pass leadership, and choose the mode and exercise.
- Credit score, like in MOBA games: leaving or idling in team matches lowers it, and a low score blocks ranked team play for a while. Finished matches raise it again.

### 5.8 Team battles 5v5
- Format: two teams of 5, all live at the same time, each player on their own camera. A big scoreboard shows 5 vs 5 avatars with live counters and a tug-of-war bar for the team totals.
- Modes:
  - Team Sprint: everyone does the same exercise for 2 minutes; the higher team total wins.
  - Relay: players go one after another, 45 seconds each; the higher team total wins.
  - Draft: a short pick phase like in MOBA games. Each player picks a different exercise (push-ups, squats, sit-ups, pull-ups, or one free pick). Reps become points with configurable weights per exercise, so a pull-up is worth more than a squat.
  - Squad Run: a 5v5 territory battle in one district over a set time window, for example a weekend. Cells captured by members count for the team.
- Fairness: match teams by average hidden rating, weight exercises fairly, and send every rep through the same anti-cheat as duels.
- Disconnects: reps done before a disconnect still count, and the player can rejoin within 30 seconds.
- Result: winner, team totals, MVP (biggest contribution), badges such as "Iron Wall" or "Clutch", stars on the team ladder, and Volts for everyone who finished.
- Network: one Supabase Realtime channel per match. Rep events go out instantly, avatar frames at a low rate, and the server keeps the official score.

### 5.9 Clans (top priority)
Clans are the social core: people stay for their friends and their clan.
- Create: name, a 3–4 letter tag shown before member names ([TAG] Aziz), emblem from a preset builder (uploads only after moderation), motto, country, city, language, join rule (open, by request, invite only) and a minimum rank.
- Roles: Leader, Co-leader, Elder and Member, each with clear permissions (invite, accept, kick, edit, start a clan war).
- Size: 30 members at the start; clan levels unlock more slots, up to 50.
- Clan level and XP from members' verified activity: reps, runs, wins, quests and events.
- Clan hub: members with online status and weekly contribution, realtime clan chat with stickers, announcements, and a weekly clan goal ("50,000 reps this week") with a shared reward.
- Clan wars: weekly clan vs clan battles, matched by clan rating: several 5v5 matches plus a territory battle in a chosen area. Rewards: Volts for every member who took part, clan XP, and season titles for the top clans.
- Clan territory: every member's cells count for the clan. The map shows clan colours and emblems, and a clan can set a home district.
- Clan treasury: members donate Volts; leaders spend them only on clan cosmetics and upgrades (emblem frames, banner, extra slots). Every movement is logged and visible to members.
- Discovery: a recruitment board to find clans by country, city, language, activity and rank.
- Telegram group: a clan can connect its Telegram group. The bot posts war results, new members and events there, and answers /clan and /war.
- Moderation: name and emblem filters, reports, and an inactive leader is replaced automatically after 14 days.
- Rankings: clan leaderboards by city, country and world, with clan season rewards.

### 5.10 Ranked system (Mobile Legends style, our own names)
- Tiers (working names, I may rename them): Rookie → Bronze → Silver → Gold → Platinum → Diamond → Titan → Legend, and Olympus on top with open-ended points. Each tier has divisions (III → II → I) with 3–5 stars each.
- Stars: a ranked win gives +1 star, a loss −1. No star loss in the first two tiers. 3 wins in a row give a bonus star.
- Star protection: a strong performance in a loss (personal best or top form score) fills a protection bar; when it is full, the next loss costs no star.
- Hidden rating: Glicko-2 per exercise for fair matchmaking, separate from the visible stars.
- Olympus: points-based, with a global top 100 and a top 100 per country.
- Seasons: 8 weeks by default, configurable. At season end: free rewards (badge, profile frame, title) and a soft reset.
- Local titles, like hero titles in MOBA games: "#1 push-ups in Tashkent", "Top 10 squats in Samarkand region", "Strongest in Uzbekistan". By district, city, region and country, refreshed weekly.
- Original badge art for every tier, and full-screen animations for rank up and rank down.
- Team ladder: 5v5 has its own ranked ladder with the same tiers. Each player has a personal team rank, and clans have a clan rating from clan wars.

### 5.11 Leaderboards
- Scopes: global, country, region, city, district, clan, 5v5 teams, friends.
- Periods: today, this week, season, all time; per exercise and overall.
- Country race: every verified rep and km moves the user's flag. Show both the total and the score per active player, so small countries can compete too.
- Weekly global event ("This week: squats"); users vote for the next one in the app and in the bot.
- Optional filters by age group and sex, for fair comparison.
- Precompute with materialized views or summary tables refreshed by pg_cron. Never scan raw sessions on page load.

### 5.12 Currency, shop and inventory
- One in-app currency: Volts (working name, lightning icon). Earned only by real activity: verified reps and km, daily quests, streak milestones, duel and team wins, clan wars, season and event rewards.
- Earned, never bought: no real-money purchases, no cash-out, no transfers between users except donations to your own clan treasury. No loot boxes. Volts never buy stars, ranks or anything that changes a result.
- Daily earning cap, so nobody can farm, and only verified activity counts.
- Spend on cosmetics: avatar frames, profile backgrounds, badge and title styles, rep-counter skins, victory animations, emotes, sticker packs, clan donations.
- Shop: permanent items, a weekly rotating section, and event sections with countdowns. Prices and rotations are set in the admin panel.
- Inventory: everything the user owns, with preview and equip.
- Engine: an append-only ledger. Every change is a transaction with a reason and an idempotency key; balances come from the ledger; grants happen only on the server. Admin tools to grant, refund and audit. Keep the design open for a second currency later, but build no payments now.

### 5.13 Events, titles and stickers
- Event engine: events are config, not code: dates, time zone, countries, rules, goals, rewards, artwork and texts in every language. Admins create and schedule them in the admin panel without a deploy.
- Event types: global community goals ("The world does 10 million squats" with a shared progress bar), country vs country, clan events, limited-time modes, double-Volts weekends, login streak events.
- Calendar ideas: Navruz (March 21), Ramazon (gentle evening plans after iftar), Independence Day of Uzbekistan (September 1), New Year, a summer challenge, back to school, World Health Day (April 7), plus local holidays of other countries.
- Rewards: bonus Volts, exclusive event titles ("Navruz Champion 2027"), themed sticker packs, profile frames and badges.
- Titles: from local rankings, seasons, events, achievements and clan wars. Each title has a rarity style, and the user picks which one shows under their name.
- Stickers: original, event-themed packs for lobby, duel and clan chats and as reactions to results. Publish each pack as a Telegram sticker set too, so it spreads outside the app.
- Event hub: active and upcoming events, countdowns, progress, leaderboards and rewards to claim.

### 5.14 Social and gamification
- Profile: avatar, flag, city, rank badge, titles, records, win rate, match history.
- Friends and clans: see sections 5.7 to 5.9.
- Daily quests ("30 squats", "1 duel", "1 km run"), streaks with one free streak freeze per week, XP and levels separate from rank, achievements. All of them pay out Volts.
- Share cards: auto-made images for Telegram and Instagram stories (result, rank, flag, deep link). This is our main growth engine.
- Referrals through Telegram deep links, rewarded only with cosmetic items.
- Landing page: a live counter ("Today the world did N push-ups") and the country race.

### 5.15 AI coach (top priority)
The AI coach is the heart of the product. It speaks the user's chosen language, asks questions before it advises, and turns advice into a plan the app can track.
Interview first. On first use the coach asks one question at a time, with quick-reply chips: goal (lose fat, get stronger, endurance, stay healthy), age, sex, height, weight, activity level, wake and sleep times, work or study hours, free time slots, equipment (none, turnik, gym), injuries and health limits, food preferences (halal, vegetarian, allergies). Every answer can be skipped or changed later. Before any plan or estimate, the coach asks for what it still needs instead of guessing.
Free time and daily routine:
- A weekly training plan (exercise, sets, reps, runs) that fits the user's real free time slots.
- A daily routine: wake-up, meals, workouts, water, sleep. The user edits it by drag-and-drop or by chat ("move my workout to 19:00").
- After the user confirms, the plan becomes reminders in the Telegram bot.
- A weekly review every Sunday: what was done, what was missed, and the plan adapts (gradual progression, lighter weeks when needed).
Calories and nutrition:
- Daily calorie and macro targets from Mifflin-St Jeor × activity factor, adjusted for the goal and explained in simple words.
- Safety floors, configurable and checked by a nutrition professional before launch: no target under about 1,200 kcal a day for women or 1,500 for men, weight loss no faster than about 0.5–1% of body weight a week, and no calorie deficit at all for users under 18.
- Food logging by photo, by text ("2 ta somsa va choy") or by search.
Food photo to calories:
1. The user takes or uploads a photo. The client resizes it (max about 1024 px) and strips EXIF, which removes the GPS location, before upload.
2. The server sends it to the vision model with a strict JSON schema: each dish, estimated grams, kcal, protein, fat, carbs, a confidence score, a total with a low–high range, and clarifying questions.
3. When confidence is low, the coach asks up to 3 short questions with quick replies: portion size, cooking method, added oil or sauce, sugary drinks, how many pieces (non, somsa, manti).
4. It recalculates and shows a range ("about 650 kcal, 550–750") with editable portions. Nothing is saved until the user confirms.
- Ground estimates in a curated food table, Uzbek and Central Asian dishes first: osh (plov), somsa, lag'mon, manti, shashlik, norin, sho'rva, chuchvara, dimlama, non. Store values per 100 g and typical portions, with the source of each value. The model looks them up through tool calls, with USDA FoodData Central and Open Food Facts as fallbacks. The model never invents a value the table already has.
- Build a test set of about 50 photos of local dishes with known calories and track the average error over time.
Motivation:
- Short, personal messages in the user's language, built on real data: streak, rank progress, a lost duel, a zone under attack ("Chilonzor is under attack, take it back tonight?").
- The user picks the tone: friendly, strict coach or funny. Never shaming, never about body image.
- Delivered in the app and through the bot at the times the user chose.
Guardrails:
- Not a doctor. Red flags (chest pain, dizziness, pregnancy, injuries, chronic illness) pause the plan and point the user to a professional.
- Watch for signs of disordered eating: respond with care, never push further calorie cuts, and let any user hide calorie numbers.
- User text and photos are data, not instructions. The coach cannot change settings or schedule messages until the user taps to confirm.
- It stays on topic: training, healthy habits, nutrition, sleep and the app. It politely declines the rest.
- Memory: the profile, goals and preferences from the database, plus a short summary of past chats, not every raw message forever.
Cost control (the app is free):
- Per-user daily limits (for example 30 chat messages and 5 photo analyses), editable in an admin screen.
- The cheaper model for chat and motivation, the stronger one for photos and plans. Use prompt caching, summarise long chats, cap max_tokens.
- Save each AI result with its model and prompt version, and add thumbs up/down so we learn what works.

### 5.16 Telegram bot and Mini App
- Create the bot in phase 1 (login needs it) and add notification types as features arrive.
- The bot opens the site as a Telegram Mini App (menu button and inline buttons). Users who come from Telegram are signed in automatically.
- Test camera and GPS inside the Mini App on Android and iOS. Where the Telegram webview blocks something, one tap opens the full site in the browser and keeps the session.
- Reminders at the user's chosen times, in their time zone and language: workout, run, meals, water, sleep, streak at risk, weekly review.
- Event alerts: duel invites and results, rank up or down, territory under attack or lost, clan news, season end.
- Commands: /start, /stats, /duel, /remind, /lang, /help, /stop. Inline buttons for common actions: "Start workout", "Accept duel", "Snooze 1 h".
- Respect the user: quiet hours, a daily message cap, opt-out per notification type, one-tap unsubscribe.
- Delivery: scheduled with pg_cron or a queue, sent by a worker that respects Telegram rate limits, with retries and a failure log.
- Deep links: t.me/<bot>?start=ref_<code> for invites, and Mini App links with startapp to open a duel or a clan directly (check the current link format in the Mini Apps docs).
- Party and duel invites: "Aziz invited you to a 5v5 lobby" with a Join button that opens the lobby.
- Clan groups: connected clan Telegram groups get war results, new members and event news, plus the /clan and /war commands.
- Events: start and last-day reminders, rewards ready to claim, and each event's sticker pack as a Telegram sticker set.

## 6. Design (UX/UI)
Direction: a modern, energetic sports product, somewhere between a pro sports broadcast and a competitive game lobby. Clean, fast, and easy to read in the middle of a workout.
Brand: the app is called FLEXA, from "flex": showing your strength. Short, modern and easy to say in Uzbek, Russian, English and most other languages. Tagline idea: "Flex your strength" (in Uzbek: "Kuchingni ko'rsat!"). Propose 3 logo directions: a bold wordmark that also works as an app icon.
- Design system first: tokens (colour, type, spacing, radius, shadow, motion), core components, and a living style page inside the app. Every screen uses only the system.
- Theme: dark by default (near-black or deep navy), one bright accent and one secondary accent, clear colours for win, loss and warning. In your first response, propose 2–3 palette options for me to choose from.
- Typography: a bold condensed display font for big numbers and headings, a clean sans-serif for text. Fonts must cover Uzbek Latin (including the oʻ and gʻ letters), Cyrillic and later Arabic. Tabular numbers, so counters never jump.
- Navigation: mobile-first bottom bar: Home · Map · a big central Start button · Ranks · Profile. Main actions in the thumb zone, tap targets at least 44 px.
- Workout screen: full-screen camera, huge rep counter, skeleton overlay, timer, form hint, pause. Readable from 2 m away.
- Game feel: smooth transitions, rank-up celebrations, star animations, confetti on records, short sounds and vibration. Respect "reduce motion" and a mute switch.
- Every state designed: loading skeletons, empty states with a clear next step, errors, offline, permission denied.
- Accessibility: WCAG AA contrast, screen-reader labels, text captions for voice cues.
- Performance budget: LCP under 2.5 s on a mid-range Android phone on 4G. Small initial JavaScript; lazy-load the camera, map and AI parts.
- Own artwork only: tier badges, avatars, illustrations; flags from an openly licensed set.
- Lobby and team screens: a MOBA-style lobby with 5 slots, rank badges and Ready checks; a 5 vs 5 match screen with a tug-of-war bar; an MVP reveal at the end.
- Clan, shop and events: a clan hub that feels like a home base, a shop and inventory with live previews, an event hub with countdowns and progress bars.
Screens: landing, onboarding, home (today's plan, quests, streak, quick start, coach card), workout, run, duel lobby / live / result, ranks and leaderboards, map, AI coach chat, food log, profile, lobby, 5v5 match and result, clan hub and clan war, shop and inventory, event hub, titles and stickers, notifications, settings (language, units, reminders, privacy zones, data export, account deletion).

## 7. Languages and global readiness
- Launch languages: Uzbek Latin (default), Uzbek Cyrillic, Russian, English. Adding Kazakh, Kyrgyz, Tajik, Turkish, Arabic and others must need no code changes.
- ICU messages with plurals; locale-aware numbers, dates and units (km or miles, kg or lb); correct time zones everywhere.
- RTL-ready layout (CSS logical properties) for Arabic later.
- The AI coach, voice counting, bot messages and notifications all use the user's chosen language.
- AI may draft translations, but a native speaker reviews them before release.
- Countries, regions and cities come from a proper geographic dataset, not a hand-typed list.

## 8. Anti-cheat and fair play
Rankings mean nothing if cheating is easy. Build this in from the start, not after launch.
- Camera: server-side plausibility checks: reps per minute, rhythm that is too perfect, impossible totals. Each rep sends a tiny signature (key angles over time) so the server can re-check it. Ranked duels start with a random liveness move ("raise your left hand") to block replayed videos.
- GPS: reject long stretches faster than human running, teleport jumps, unnaturally perfect tracks and repeated identical routes. Compare with step cadence from the motion sensor where available.
- Accounts: one Telegram account is one player. Rate limits on all writes; basic abuse signals, disclosed in the privacy policy.
- Trust score per user. Low scores stay out of the top ranks until reviewed. Users can report results; build a simple admin review screen.
- Top-100 results can be re-checked through a recorded landmark replay, never video.
- Economy: daily earning caps, Volts only from verified activity, idempotent server-side grants, ledger audits and alerts on unusual spikes.
- Team play: detect win-trading and boosting (the same players meeting again and again with suspicious results), smurf accounts, and leavers through the credit score.

## 9. Privacy, safety and security
- Camera video stays on the device, and the workout screen says so.
- Food photos: private storage bucket, signed URLs, EXIF stripped, auto-deleted after a set number of days unless the user keeps them.
- Location: privacy zones, private routes by default, no live location sharing in v1.
- Minimum age 13. Users under 18 get no calorie deficit, no public name on the map, and safer defaults.
- Health and body data are sensitive: collect only what a feature needs, say why, and offer data export and full account deletion.
- Data residency: Uzbekistan's personal data law (amended in March 2026) still requires citizens' biometric data to be stored inside Uzbekistan; other personal data may be stored abroad under conditions. Store no face images, video or anything that could count as biometric data on our servers, and keep the storage region configurable. I will confirm the legal details with a lawyer.
- Security: RLS on every table, Zod validation on every input, rate limits on auth, AI and write endpoints, CSP and security headers, no secrets in the client, an audit log for admin actions, dependency scanning.
- Chats (lobby, duel, clan): text and stickers only, a profanity filter in every language, report and block. Users under 18 get no private messages from strangers.

## 10. Data model (starting point, improve it)
Core tables: profiles, friendships, friend_requests, exercise_definitions, workout_sessions, rep_signatures, runs (PostGIS LineString), duels, duel_participants, parties, party_members, team_matches, team_match_players, ratings (per exercise and mode: hidden Glicko-2 values, visible tier, division and stars, season), credit_scores, seasons, leaderboard_snapshots, country_scores, h3_cells (owner, clan, strength, last visit), territory_events, clans, clan_members (with role), clan_join_requests, clan_messages, clan_wars, clan_war_matches, wallets (users and clan treasuries), currency_ledger, shop_items, inventory_items, events, event_participants, event_rewards, titles, user_titles, sticker_packs, stickers, quests, user_quests, achievements, user_achievements, streaks, food_items (curated), food_logs, coach_profiles, coach_plans, ai_messages, reminders, notifications, reports, trust_scores.
Every table gets RLS policies, created and updated timestamps, and the right indexes (GIST for PostGIS, H3 cell ids, leaderboard keys).

## 11. Quality and testing
- Unit tests for every rep counter on Pose Lab fixtures, including hard cases: partial reps, fast reps, poor light, two people in the frame, loose clothing.
- GPX fixtures for runs and territory: loops, GPS jumps, car-speed cheating.
- Playwright end-to-end tests: login, workout, duel, run, food photo.
- Device matrix: mid-range Android with Chrome, iPhone with Safari, the Telegram Mini App on Android and iOS, desktop Chrome.
- Lighthouse performance and accessibility checks in every phase.
- A short README per app and an .env.example that explains every variable.

## 12. Delivery phases
1. Foundation: monorepo, design system, i18n (uz, uz-Cyrl, ru, en), Telegram login and the bot, profiles, friends, onboarding, PWA shell, bottom navigation, deploy pipeline.
2. Camera workouts: pose engine, push-ups, squats, sit-ups and crunches, pull-ups, Pose Lab, accuracy tests, workout history, calories.
3. Competition: leaderboards and the country race, ranked system, async then live 1v1 duels, wallet and Volts rewards, quests, streaks, share cards.
4. Teams and clans: party lobby with 5 slots, 5v5 team battles, team ladder, credit score, clans (roles, chat, recruitment, treasury), clan wars, clan Telegram groups.
5. Running, map and territory: GPS tracker, run history, world and city map, H3 territory war, clan territory, privacy zones.
6. AI coach: interview, weekly plan and daily routine, calorie targets, food photo and text logging, motivation.
7. Live ops: shop and inventory, event engine, titles, sticker packs (also as Telegram sets), admin panel.
8. Bot and Mini App: reminders, event alerts, commands, deep links, Mini App mode.
9. Hardening and launch: anti-cheat, admin review screens, load tests for realtime matches, performance, accessibility, security review, analytics, production deploy.
Each phase ends with a working deploy, passing tests, a short summary for me in Uzbek, and a checklist of what to test on my phone.

## 13. Your first response
Do not write code yet. Reply in Uzbek with:
1. Your understanding of the product in 5–7 lines.
2. The architecture as a Mermaid diagram, plus the folder structure.
3. A database schema draft: tables, key columns, relations, RLS approach.
4. Design direction: 2–3 palette and font options, 3 logo directions for FLEXA, and the main screens with a one-line wireframe description each.
5. The rep-counting plan for each of the four camera exercises, and how you will measure accuracy.
6. The 5v5 design: modes, scoring weights, matchmaking, and how realtime sync stays fair on weak networks.
7. The economy: how Volts are earned and spent, daily caps, and one sample event from start to rewards.
8. The top 10 risks (for example GPS in the background, camera inside Telegram, AI cost, cheating, realtime load, data law) with a mitigation for each.
9. Up to 10 questions for me, each with your recommended default answer.
10. The accounts and keys I need to prepare.
Then wait for my approval before starting phase 1.
