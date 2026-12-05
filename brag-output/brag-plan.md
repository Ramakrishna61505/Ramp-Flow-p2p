# Brag Plan: RAMP-FLOW

## What is this app?
RAMP-FLOW is an institutional-grade P2P crypto on/off-ramp for India that lets users buy and sell USDT and USDC with INR directly via UPI and IMPS, secured by an automated double-entry custody lock.

## The angle
Skip the 1–3% CEX withdrawal spreads and 24-hour bank delays — show RAMP-FLOW's actual dark-obsidian trading terminal converting ₹10,000 INR into 107.89 USDT via instant UPI with double-entry custody lock in under 45 seconds.

## Hook (first 2-3 seconds)
A crisp, high-contrast obsidian opener: `"USDT & USDC in India."` followed immediately by `"Zero Slippage."` and the product's signature pill `"0.25% Flat Platform Fee • Instant UPI & IMPS Settlement"`.

## Key moments (the middle)
- **Live Quote & Express Match (Scene 2):** Recreate the actual `WidgetCard` UI (`You Pay: 10000 INR` → `You Receive: 107.89 USDT TRC20`), a simulated cursor clicking `View Available Ads →`.
- **Double-Entry Custody & UPI Settlement (Scene 3):** Recreate the Trade Room flow: `107.89 USDT` locked in double-entry custody → `Instant UPI / IMPS` ₹10,000 verified → `Released in < 45s`.
- **Protocol Proof & Outro (Scene 4):** Three protocol metrics (`₹50 Cr+ Volume Settled`, `< 45s Avg. Delivery`, `0.25% Platform Fee`) step in cleanly, then resolve into the RAMP-FLOW emerald coin logo and `"Institutional-Grade P2P Crypto On/Off-Ramp for India."`

## Outro / punchline
RAMP-FLOW logo + `"Institutional-Grade P2P Crypto On/Off-Ramp for India."` — confident, quiet, no hype fluff.

## User flow worth showing
1. **Entry:** User opens RAMP-FLOW Trade Widget, selects `INR` → `USDT (TRC20)` for `₹10,000` (`107.89 USDT`).
2. **Key action:** Clicks `View Available Ads →` / `Express Trade`; crypto locks in automated double-entry custody (`ESCROW_LOCKED`).
3. **Result:** Buyer sends `₹10,000` via UPI/IMPS, seller confirms receipt, and `107.89 USDT` releases in `< 45s` with `0.25%` flat fee.

## Tone
- Preset: `polished`
- Creative direction: `quiet, high-contrast fintech product film`
- Interpretation: Confident obsidian canvas (`#191A19`), crisp `Space Grotesk` display type and `JetBrains Mono` tabular numbers, electric lime (`#B9FF66`) reserved strictly for key actions and active state indicators, smooth easing, and generous reading holds.

## Format: landscape — 1920x1080
## Duration: 20s

## Visual identity (from the project)
- Background: `#191A19` (surface `#1E1F1E`, elevated `#252625`)
- Accent: `#B9FF66` (electric lime) and `#10B981` (emerald brand coin)
- Text: `#FFFFFF` (primary), `#B0B0B0` (muted)
- Display font: `Space Grotesk` (700)
- Body font: `Space Grotesk` (400, 500, 600), `JetBrains Mono` (500, 700, `tabular-nums`) for all monetary/rate/metric figures
- Strongest visual element: The dark-obsidian `WidgetCard` (`You Pay` / `You Receive` with `INR` and `USDT TRC20` pills) and the `RAMP-FLOW` emerald coin mark (`apps/web/public/rampflow-icon.png`).

## Share copy (draft)
Built RAMP-FLOW — an institutional-grade P2P crypto on/off-ramp for India. Buy & sell USDT/USDC with INR via direct UPI & IMPS, 0.25% flat fee, and automated double-entry custody.

## Audio direction
- Role: sparse professional accents over a steady, clean instrumental bed
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (109.96 BPM, steady and clean)
- Music treatment: start at `0s`, `data-volume="0.28"`, soft fade-in `0.4s`, gentle fade-out over the final `1.5s` (`18.5s`–`20.0s`)
- Music cue guidance: preset cue file `assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.md` (109.96 BPM). Target strong cues `8.74s` (Scene 3 custody lock reveal), `13.11s` (Scene 4 metrics start), `17.47s` (Final RAMP-FLOW logo landing). Sequential metric cards align to every other beat (`13.11s`, `14.20s`, `15.29s`) so each metric holds >1s for comfortable reading.
- Audio-reactive treatment: subtle; use music RMS/bass to gently modulate the ambient lime/emerald radial glow behind the active UI card — no waveform bars, no strobing.
- SFX posture: minimal, low high-frequency risk; motion-matched UI clicks, card slides, and one soft bell payoff.
- Audio-coupled moments: button click on `View Available Ads →`, custody lock state transition, sequential metric card arrivals, final logo payoff.
- Restraint rule: no aggressive punches, no glitches, no high-frequency click spam.

## Storyboard

### Scene 1 — Hook — 3.5s (0.00s – 3.50s)
Dark obsidian `#191A19` canvas with subtle dotted grid. The trust pill `"0.25% Flat Platform Fee • Instant UPI & IMPS Settlement"` fades in at the top, followed by crisp `Space Grotesk` headline: `"USDT & USDC in India."` and `"Zero Slippage."` in `#B9FF66`.
Sequential/interaction: yes — trust pill lands first, then headline line 1, then `"Zero Slippage."` settles and holds ~1.6s.
Audio intent: clean, confident opening.
Audio-coupled idea: soft drop accent as `"Zero Slippage."` settles.
Music: steady clean bed (`vol-12`).
Transition mood: soft crossfade → Scene 2

### Scene 2 — Live Quote & Match (WidgetCard) — 5.24s (3.50s – 8.74s)
Recreates the RAMP-FLOW `WidgetCard` (`#1E1F1E`, `1px solid rgba(243,243,243,0.18)`, rounded-3xl):
- Tabs: `Express Trade` | `P2P Market` (active in `#B9FF66`)
- `You Pay`: `10000` (`INR` badge)
- `You Receive`: `107.89` (`USDT TRC20` badge)
- Rate line: `1 USDT ≈ ₹91.49` • `Fast Network`
- A clean simulated cursor glides onto the `+₹10k` / `View Available Ads →` `#B9FF66` pill button and clicks it (`~7.4s`), triggering a crisp button press and match confirmation badge (`@merchant_desk • 99.8%`).
Sequential/interaction: yes — simulated cursor click on `View Available Ads →`.
Audio intent: tactile, responsive fintech UI.
Audio-coupled idea: clean UI click on button press, soft card slide for match badge.
Transition mood: clean slide → Scene 3 (lands on `8.74s` strong cue)

### Scene 3 — Custody Lock & UPI Settlement (Trade Room) — 4.37s (8.74s – 13.11s)
Recreates the RAMP-FLOW Trade Room custody progression with fictional stand-in `@merchant_desk`:
- Step 1 (`8.74s`, beat-locked): `ESCROW_LOCKED` — `107.89 USDT locked in double-entry custody`
- Step 2 (`10.0s`): `Instant UPI / IMPS` — `₹10,000.00 payment verified`
- Step 3 (`11.3s`): `COMPLETED` — `107.89 USDT released in < 45s`
Sequential/interaction: yes — 3 trade lifecycle states progress top-to-bottom cleanly with generous hold (~1.8s settled on final state).
Audio intent: reassuring security and instant settlement payoff.
Audio-coupled idea: soft drop on custody lock, subtle confirmation chime on release.
Transition mood: soft crossfade → Scene 4 (lands on `13.11s` strong cue)

### Scene 4 — Protocol Metrics & Outro — 6.89s (13.11s – 20.00s)
Part A (`13.11s` – `17.47s`): Three protocol metric cards from the landing page appear sequentially on every other beat (`13.11s`, `14.20s`, `15.29s`) and hold together until `17.47s`:
- `₹50 Cr+` — `Volume Settled`
- `< 45s` — `Avg. Delivery`
- `0.25%` — `Platform Fee`
Part B (`17.47s` – `20.00s`, beat-locked to `17.47s` strong cue): Clean crossfade to the centered `RAMP-FLOW` logo (`rampflow-icon.png` + `RAMP-FLOW` wordmark) and tagline `"Institutional-Grade P2P Crypto On/Off-Ramp for India."`, holding cleanly as music fades out.
Sequential/interaction: yes — 3 metric cards arrive on alternating beats (`13.11s`, `14.20s`, `15.29s`), then final logo reveal at `17.47s`.
Audio intent: measured authority resolving into a quiet, confident brand mark.
Audio-coupled idea: 3 subtle card/drop ticks on metric arrivals, one soft bell payoff at `17.47s` logo reveal.
Transition mood: end hold & music fade.

**Music mood for this video:** polished
**Audio summary:** A steady, clean instrumental bed (`vol-12`) carries the 20-second product film with minimal UI clicks, beat-spaced metric arrivals, and a single soft bell payoff on the final RAMP-FLOW logo.
