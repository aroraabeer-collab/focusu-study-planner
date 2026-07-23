## 1. Group Study via Google Meet

Google Meet links are created by inserting a Google Calendar event with `conferenceData` — so this uses the **Google Calendar App User Connector** (each user signs in with their own Google account, per Lovable's per-user OAuth flow).

**Prerequisite the user must do once:** approve linking the Google Calendar App User Connector client to this project (I'll trigger the prompt). Without it, no OAuth is possible.

**Auth prerequisite:** per-user connectors need real signed-in app users. The app is currently localStorage-only with no auth. I'll enable **Lovable Cloud** and add a minimal email+Google login so each user has a stable identity to attach their Google connection to.

**Feature scope:**
- New `/study-hall` route: "Create a study room" button + list of rooms the user has joined/created.
- Creating a room → server function calls Google Calendar API to insert an event with `conferenceDataVersion=1` and `createRequest` for Meet → returns the `hangoutLink`.
- Room record stored in Cloud (`study_rooms` table: id, host_id, title, subject, scheduled_at, meet_link, created_at) + `study_room_members` for RSVPs.
- Share link (in-app) so squad members can join; clicking "Join" opens the Meet link in a new tab.
- Optional: "Now" (instant meeting starting now) vs "Scheduled" (pick time from timetable).

**What I will NOT build in this pass** (call out to keep scope tight): realtime chat inside the room, video embed, invitations by email — Meet handles the call itself.

## 2. UI polish — less blocky, more animated

Keep the 16-bit RPG identity but soften and animate it:

- **Corners & borders:** replace hard 0-radius pixel borders on cards/buttons with subtle rounded corners (2–6px) and layered soft shadows; keep pixel-perfect borders only on the mascot frame, XP bar, and dialog boxes where the retro feel matters most.
- **Type:** keep the pixel font for headings/HUD numbers; switch body text to a clean readable sans (e.g. `Inter`) so paragraphs stop feeling like a menu screen.
- **Motion pass** (all via CSS + Motion for React):
  - Page transitions: `fade-in` + slight `translateY` on route change.
  - Cards: stagger `fade-in` + `scale-in` on mount; `hover-scale` (1.02) with soft shadow lift.
  - Dashboard: XP bar fills with a smooth width tween; streak counter number rolls up on change; mascot idle bob (2s ease-in-out infinite).
  - Buttons: press-down + subtle glow on hover.
  - Timer: pulsing ring around the focus timer; confetti-like pixel sparkles when a session completes.
  - Task complete: strikethrough sweep + XP-gain "+10" floating up.
- **Color/depth:** add a subtle animated gradient background on the dashboard hero (very slow, low-contrast) and glow on primary CTAs, keeping the palette.
- **Layout breathing room:** increase padding on cards, more whitespace between sections, break the "everything in a bordered box" pattern by letting some sections sit flat on the background.

Since this is a visual refinement to existing UI, after you approve this plan I'll generate **3 design-direction previews** (via the design-directions tool) so you can pick the exact vibe before I apply it globally.

## Technical notes

- Enable Lovable Cloud → migrations for `study_rooms`, `study_room_members`, `app_user_connections` (encrypted Google key store).
- Link Google Calendar App User Connector via `connector_app_user--connect_client`.
- Server functions: `startGoogleConnect`, `saveAppUserConnection`, `createStudyRoom` (inserts Calendar event w/ Meet), `listMyStudyRooms`, `joinStudyRoom`.
- Landing route for OAuth popup return using `web_message` response mode.
- Add `motion` package (`bun add motion`) for React animations; keep CSS keyframes for repeating idle animations.

## Steps

1. Enable Lovable Cloud + set up email/Google auth screens.
2. Link Google Calendar App User Connector (user approval prompt).
3. Migrations + encrypted connection-key storage.
4. Server fns for OAuth start/exchange/save + Meet creation.
5. `/study-hall` UI (create/list/join rooms, "Connect Google" state).
6. Generate 3 design-direction previews for the UI polish → you pick one → I apply it across the app.

## One question before I build

Does the app need real user accounts (sign in with email or Google) so each person has their own data and can create Meet rooms tied to their Google account? This is required for Google Meet integration to work per-user. If you'd rather stay single-user local for now, I can only build the visual polish and defer group study until later.
