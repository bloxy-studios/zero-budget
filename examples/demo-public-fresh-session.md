# Demo: public repository copy, fresh session (genuine output)

- **Setup:** `git clone https://github.com/bloxy-studios/zero-budget` (public, unauthenticated) → `claude -p --plugin-dir <clone>` from an empty directory, 2026-12-08
- **Agent:** Claude Code 2.1.332, model claude-opus-5-5; tools: Skill, Read, Glob, Grep, WebSearch, WebFetch, Bash(node)
- **Skill selection:** the prompt does not mention ZeroBudget; the agent invoked `zero-budget:zero-budget` on its own (13 turns, $0.83)
- **Prompt (verbatim):** "I'm building a habit-tracking mobile app (Expo/React Native) for maybe 2,000 users. I need sign-in, a database, push notifications and a tiny API. I'm in Pakistan and my only card is a debit card that often fails for USD payments. How do I run this without paying anything for the first year, and what will it cost after that?"
- Unedited final answer below. Prices change; re-check the cited pages before acting.

---

**Verdict: Budget exceeded, but only because of the app store fees.** The backend (sign-in, database, push and the API) can run at $0 for 2,000 users with no card on file. Publishing is what costs money: Google Play is $25 once and Apple is $99 a year. No free tier avoids those. I checked the official pricing pages today (2026-12-08). Anything I couldn't confirm is marked UNVERIFIED.

## Recommended stack

| Component | Choice | Free allowance | Your estimated use | Card needed |
|---|---|---|---|---|
| Sign-in + database + API | **Supabase Free** (Auth, Postgres, Edge Functions) | 50k sign-ins/month, 500 MB database, 5 GB transfer, 500k function calls/month | 2k users, ~130–330 MB in year 1, ~1.5 GB transfer, ~120k calls | Not stated on the official page (UNVERIFIED), but I'm not aware it asks for one |
| Push | **Expo Push Service** | Free; 600 notifications/second per project | Far below that | No |
| Android push key | **Firebase Spark** (FCM only) | FCM is free; Spark says "No payment method needed" | — | No |
| Daily reminders | **Local notifications** (`expo-notifications`, scheduled on the phone) | No server involved | — | — |
| Builds | **EAS Free**: 15 Android + 15 iOS builds | Monthly reset not stated on the page | A few a month | Not stated |
| Store listing | Google Play **$25 one-time** · Apple **$99/year** | — | — | **Yes** |

**Why Supabase over Firestore:** Firestore's free plan allows 50k reads a day. With about 800 daily users opening the app 3 times and loading about 30 records each, that's ~72k reads, which is over the cap. Firebase's free plan also doesn't include Cloud Functions, so your API would need its paid Blaze plan, which requires a card.

**Design choices that keep you free:**
- Schedule habit reminders on the phone. They then work offline and need no server. Use server push only for things like streak nudges.
- Store one row per user, per habit, per day, not one row per tap. That keeps the database well under 500 MB.
- Use **Sign in with Google + Sign in with Apple** instead of email logins. Supabase's built-in email sender is meant for testing and is heavily rate-limited (exact limit UNVERIFIED). If you need email, Brevo's free plan sends 300 a day (from a catalog check today; I didn't open its page live).

## Cost

| | Year 1 | Each year after |
|---|---|---|
| Backend, staying within free limits | $0 | $0 |
| Android only | **$25** | $0 |
| Android + iOS | **$124** | **$99** |
| If you outgrow the free tier | — | + Supabase Pro $25/mo ($300/yr; spend cap is on by default, includes $10/mo of compute) |
| If you need over-the-air updates for >1,000 users | — | + Expo Starter $19/mo ($228/yr) |

**Realistic year 2:** $0–99 if you stay small. About $400/year with Supabase Pro and iOS. Up to about $630/year if you also need Expo Starter.

## Which limits you'll hit first
1. **Expo over-the-air updates: free for only 1,000 monthly users.** You'll have about 2,000, and the free plan has no paid overage, so updates won't reach everyone. Ship updates through the stores instead, or move to Starter later.
2. **Supabase 500 MB database:** the upper bound is 2,000 users × 3 habits × 365 days × ~150 bytes ≈ 330 MB in year 1. That's tight by year 2 if everyone stays active. The page doesn't say what happens past the limit (UNVERIFIED).
3. **Supabase pauses projects after 1 week with no activity.** A live app won't trigger this, but a test project might. You can unpause it from the dashboard.
4. **Backups:** I couldn't confirm that the free plan includes backups (UNVERIFIED). Set up your own nightly `pg_dump`, for example with GitHub Actions. Encrypt it, because it contains user data.

## The card problem

**Things you can try yourself:**
- In your bank's app or through its helpline, turn on **international/e-commerce transactions** and raise the limit for online USD payments. That is the most common reason debit cards get declined.
- Apple says the fee is charged "in local currency where available." Start enrolling and check whether PKR pricing appears for Pakistan (UNVERIFIED).
- A virtual debit card from a Pakistani bank or fintech that works for USD payments may succeed where your card fails. Note that **Google Play rejects prepaid cards**, and Apple requires individuals to pay with **their own card**, so don't use a friend's.

**Things only they can fix:** your bank, for declines or limits; Apple Developer Support (developer.apple.com/contact) for enrollment payment failures; Play Console support for Google.

**Practical option:** launch on **Android first ($25)** and add iOS ($99/year) once the app justifies it. Every backend piece above works without a card, so a failed payment can't take the app down.

## Setup order
1. Create the Supabase project. Turn on Row Level Security on every table before adding any data.
2. Create a Firebase project (Spark plan) only for FCM credentials, and connect it to Expo push.
3. Build the app with local reminders and the one-row-per-habit-per-day schema.
4. Host a privacy policy page for free. Both stores require one. Cloudflare Pages works.
5. Pay the Play fee and run Google's testing requirement for new personal accounts. I believe it is about 12 testers for 14 days, but I didn't verify that.
6. Add iOS when you're ready.

## Backups for each piece
- **Database:** Neon Free (1 GB, but it sleeps after 5 minutes idle) or Cloudflare D1 (5M row reads/day) with Workers (100k requests/day). Both are from the catalog and not rechecked live.
- **Sign-in:** Firebase Auth (50k monthly users, no card) or Clerk Hobby.

**Sources (read 2026-12-08):** [supabase.com/pricing](https://supabase.com/pricing) · [firebase.google.com/pricing](https://firebase.google.com/pricing) · [expo.dev/pricing](https://expo.dev/pricing) · [Expo push FAQ](https://docs.expo.dev/push-notifications/faq/) · [Apple enrollment](https://developer.apple.com/support/enrollment/) · [Google Play registration](https://support.google.com/googleplay/android-developer/answer/6112435) · [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

Two things would change this advice: whether you'll charge users, since I couldn't confirm the free tiers' commercial-use terms, and whether you need iOS at launch.
