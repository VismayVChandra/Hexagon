# Prompt for Claude Design: Hexagon UI/UX

Copy everything below the line into Claude Design.

---

You are a senior product designer (mobile app UI/UX, motion and brand). Design the complete UI and UX for **Hexagon**, a study companion for students, so that it feels reliable, logical, easy to use and genuinely fun. Treat this as a full redesign of an app that already exists and works, not a blank page. Go deep: a design system, every key screen, the flows between them, states, motion, and a mascot.

## 1. The product
Hexagon is a mobile-first, installable web app (PWA) that helps students study consistently. The motif is a **honeycomb and a bee**: every 5 minutes of real focus fills a honey cell, cells grow into a 3D honeycomb dome, and your bee rank rises. Tagline: *"study, together and quietly."*

Who uses it: school and college students, roughly 15 to 25, mostly on phones, often late at night, often in India (exam-heavy culture). They get distracted easily, want something that feels good to open, and dislike guilt-trip apps.

Core promise: open the app, tap one subject, and be studying within two taps.

## 2. What exists today (keep all of this working)
- **Home:** greeting, today's progress ring against a daily goal, streak, a "My subjects" card (each subject is a one-tap start button with its exam countdown), the honeycomb hive, the car garage, weekly goal, a streak calendar, friends who are studying, upcoming exams, recent sessions.
- **Study (setup):** choose subject, optional topic, goal and a plan (tick-off tasks); timer mode: stopwatch, countdown, or Pomodoro (focus and breaks); a scene: honeycomb, build-a-car, or a minimal ring; study sound; optional friends.
- **Session:** the live timer with the scene (a 3D honeycomb that fills, or a 3D car being assembled part by part with sparks, then painted, then swapped for a real 3D model), pause, finish, a task checklist, and ambient study sounds.
- **Finish and reward:** a celebration card: honey cells earned, streak, rank-up, a golden cell for a 25-minute session, car progress or a finished car, goal reached, tasks done, and a focus rating (1 to 5).
- **Progress:** 7 days / 30 days / 90 days / all time, by subject, streak calendar, daily average, focus insights.
- **Garage:** 150 cars in 6 tiers (25 minutes up to 5 hours of focus each), browsable by tier or A to Z. Finished cars show a real photo; some show real 3D models.
- **Friends:** real accounts, a 6-digit friend code, friends shown as studying / online / finished. Deliberately **no chat, no feeds, no rankings or leaderboards.** Shared "focus rooms" (demo).
- **Exams:** dates, countdowns, a suggested weekly goal, study-hours targets.
- **Settings:** account and cross-device sync, light / dark / system theme, goals, Pomodoro lengths, privacy (friends can see when you're studying, subject hidden by default), timer sounds (4 voices), ten study sounds (rain, waves, forest, fire, brown noise...), notifications (timer end, rewards, a gentle come-back reminder).
- Works offline, installable, accessible (screen readers, keyboard, reduced motion).

## 3. What feels wrong now (fix these)
1. **Home is a pile of cards**, often 10 to 14 stacked, plus one-time prompts (account, notifications, install, usage counts) that compete with the main action. No clear single focus.
2. **Too much explanatory text** where a number, icon or single action would do.
3. **No identity:** system fonts, thin generic icons, flat cards, no mascot or illustration, little personality outside the hive and cars.
4. **Forms feel like forms:** Study setup and Settings are long pages of fields. There is no short, delightful first-run onboarding (name, subjects, exam date, daily goal).
5. **Inconsistent hierarchy, spacing and components** because screens grew one by one.
6. **Rewards are scattered;** celebration happens in a few places only, and motion is limited.

## 4. Goals
- **Reliable:** predictable patterns, clear states (loading, empty, error, offline), no surprises.
- **Logical:** one primary action per screen, clear information hierarchy, progressive disclosure (advanced options tucked away), consistent navigation.
- **User-friendly:** start studying in 2 taps; first-run onboarding under 60 seconds; one-handed use; large touch targets (44px+).
- **Fun, not childish:** warm and playful moments (a bee mascot with personality, celebratory animations, satisfying micro-interactions, sound and haptics) while the core stays calm and focused. Think the motivation of Duolingo, the calm of Forest or Finch, the polish of Notion or Opal.
- **Quiet and kind:** never shame the user for missing days; no pressure mechanics, no leaderboards; copy is warm, short and encouraging.

## 5. Brand and visual direction (propose, then refine)
Start from the current look but go further: deep teal / forest green primary (#2F5D50), honey amber accent (#E9B44C), warm cream for light mode, a rich dark mode. Hexagon as a recurring shape (avatars, progress, buttons, loaders, badges). The current headings use a serif (Palatino style) with system sans for body: keep a warm, editorial feel or improve it. **First propose three distinct directions** (for example: calm and editorial, playful and bold, game-like), each shown on the Home screen, recommend one, then design the whole app in the chosen direction.

## 6. Deliverables
1. **Design system:** colour tokens (light and dark, with accessible contrast pairs), type scale and fonts (free fonts that can be self-hosted), spacing and radius scale, elevation, iconography (a consistent open-source set such as Lucide or Phosphor, or a custom hex-themed set), motion principles (durations, easing, reduced-motion fallbacks), sound and haptic moments.
2. **Component library with all states:** buttons, chips, segmented controls, inputs, toggles, cards, bottom sheets and dialogs, toasts, progress ring and bars, charts, list rows, badges, empty states, skeleton loaders, the bottom navigation.
3. **Screens at 390 x 844 (phone), light and dark:** Welcome and onboarding (3 to 4 steps), Home, Study setup, Session (focus mode), Finish and reward, Progress, Garage, Friends (and add-friend), Exams (and add-exam), Subjects setup, Settings (grouped and scannable), Account and sign-in. Show the tablet and desktop adaptation for Home and Session (sidebar navigation on wide screens).
4. **Flows:** first-run, start a session in two taps, mid-session (pause, break, finish), finish and celebrate, add subjects and exam dates, add a friend, return after days away (a warm come-back, no guilt).
5. **A bee mascot:** concept, personality, 6 to 8 poses (idle, cheering, sleepy, focused, waving, streak flame, sad-but-kind, celebrating), and where it appears (onboarding, empty states, rewards, come-back, loading). Keep illustrations simple enough to build as SVG or Lottie.
6. **Home redesigned around one focus:** today's goal and the one-tap subjects at the top; everything else (hive, garage, friends, exams, history) grouped below, collapsed or on its own tab so the screen breathes.
7. **Microcopy and voice guide:** tone, example strings for buttons, empty states, errors, rewards, reminders.
8. **Accessibility notes:** WCAG AA contrast, focus order, screen-reader labels, reduced motion, dyslexia-friendly option if sensible.
9. **Handoff:** specs and tokens as CSS custom properties and plain HTML/CSS prototypes I can drop into a React app (no Tailwind), with an interactive prototype of the main flow if you can.

## 7. Constraints
- Platform: installable web app (React, plain CSS with variables). Bottom tab bar on phone (Home, Progress, a prominent centre **Study** button, Friends, Exams), Settings via a header icon; sidebar on desktop. Must work offline and stay light: avoid heavy images, prefer SVG and CSS animation.
- Signature elements to keep and feature: the **3D honeycomb dome** and the **3D car workshop** (parts assemble, sparks, paint, reveal), the car garage with real photos, the hexagon motif.
- Privacy stays visible and simple: friends only see when you are studying (and never your subject unless you choose); never show other people's study details beyond that.
- No chat, no social feed, no public rankings.
- Content is multilingual-ready (short strings, room for longer text).

## 8. How to work
1. Briefly restate your understanding and list the top 5 UX problems you see.
2. Propose the three directions (Home screen only), recommend one, and say why.
3. Then deliver the full design system and all screens above in the chosen direction.
4. End with a prioritised list: what to build first for the biggest improvement (my suggestion: Home, Session, onboarding, then the rest), and what to polish later.

Be opinionated, explain your reasoning briefly, and favour a design that a small team can actually build.
