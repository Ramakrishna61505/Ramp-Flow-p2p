# Hyperframes Composition Brief: RAMP-FLOW

## Objective
Create a short launch-style brag video for RAMP-FLOW.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080 at 30fps
- Duration: 20s

## Source Material
- Project root: `C:\Users\shyam\Music\rampflow\rampflow_p2p`
- Primary files read: `README.md`, `apps/web/src/app/page.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/WidgetCard.tsx`, `apps/web/src/components/RampFlowLogo.tsx`
- Product name: `RAMP-FLOW`
- Tagline / strongest claim: `Buy & Sell USDT & USDC in India with Zero Slippage.` / `0.25% Flat Platform Fee • Instant UPI & IMPS Settlement`
- Key UI or visual moment to recreate: The dark-obsidian `WidgetCard` (`You Pay: 10000 INR` → `You Receive: 107.89 USDT TRC20` + `View Available Ads →` lime pill button) and the double-entry custody Trade Room settlement progression.
- Copy that must appear verbatim:
  - `0.25% Flat Platform Fee • Instant UPI & IMPS Settlement`
  - `Zero Slippage.`
  - `View Available Ads`
  - `₹50 Cr+` / `Volume Settled`
  - `< 45s` / `Avg. Delivery`
  - `0.25%` / `Platform Fee`
  - `Institutional-Grade P2P Crypto On/Off-Ramp for India`

## Creative Direction
- Tone preset: `polished`
- Creative direction: `quiet, high-contrast fintech product film`
- Interpretation: Confident obsidian canvas (`#191A19`), crisp `Space Grotesk` display type, `JetBrains Mono` (`tabular-nums`) for all financial data, electric lime (`#B9FF66`) reserved strictly for primary actions and active indicators, smooth cubic-bezier/GSAP easing, and generous reading holds.
- Angle: Skip 1–3% CEX spreads and 24h bank delays — show RAMP-FLOW's dark-obsidian trading terminal converting ₹10,000 INR into 107.89 USDT via instant UPI with automated double-entry custody lock in under 45 seconds.
- Hook: `"USDT & USDC in India."` / `"Zero Slippage."` with the `"0.25% Flat Platform Fee • Instant UPI & IMPS Settlement"` pill.
- Outro / punchline: Centered RAMP-FLOW emerald coin logo + wordmark and `"Institutional-Grade P2P Crypto On/Off-Ramp for India"`.
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Unrelated visual redesign
  - Real database rows or real user names (use fictional `@merchant_desk`)

## Visual Identity
- LOOK: Quiet high-contrast obsidian fintech product film (`#191A19` canvas, `#1E1F1E` cards, `#B9FF66` electric lime action accents, `#10B981` emerald brand coin, `Space Grotesk` + `JetBrains Mono` tabular figures).
- Background: `#191A19` (card surface `#1E1F1E`, elevated input `#252625`, border `rgba(243, 243, 243, 0.18)`)
- Text: `#FFFFFF` (primary), `#B0B0B0` (muted)
- Accent: `#B9FF66` (electric lime), `#10B981` (emerald brand accent)
- Display font: `Space Grotesk` (700)
- Body font: `Space Grotesk` (400, 500, 600), `JetBrains Mono` (500, 700) for all numbers/rates/metrics
- Visual references from the project: `apps/web/public/rampflow-icon.png` (copied to `assets/rampflow-icon.png`), `WidgetCard` layout, 3-column protocol metrics bar.

## Storyboard
Use the storyboard in `brag-output/brag-plan.md` as the creative contract.

Scene summary:
1. Hook — `3.50s` (`0.00s`–`3.50s`) — Trust pill + `"USDT & USDC in India."` / `"Zero Slippage."`
2. Live Quote & Match (`WidgetCard`) — `5.24s` (`3.50s`–`8.74s`) — `10000 INR` → `107.89 USDT TRC20`, cursor clicks `View Available Ads →`, `@merchant_desk • 99.8%` match appears.
3. Custody Lock & UPI Settlement — `4.37s` (`8.74s`–`13.11s`) — `ESCROW_LOCKED` → `Instant UPI / IMPS` ₹10,000 verified → `COMPLETED` in `< 45s`.
4. Protocol Metrics & Outro — `6.89s` (`13.11s`–`20.00s`) — 3 metric cards (`₹50 Cr+`, `< 45s`, `0.25%`) step in on alternating beats (`13.11s`, `14.20s`, `15.29s`), then RAMP-FLOW logo + tagline land at `17.47s`.

## Audio
- Audio role: sparse professional accents over a steady, clean instrumental bed
- Audio arc: steady low music bed from `0s` with soft `0.4s` fade-in, minimal UI clicks & custody transitions during the product flow, 3 soft metric arrival ticks, one resonant soft bell on the `17.47s` logo reveal, and `1.5s` music fade-out into `20.00s`.
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3`
- Music treatment: `data-start="0"`, `data-duration="20"`, `data-volume="0.28"`, `data-fade-in="0.4"`, `data-fade-out="1.5"`
- Music cue guidance: `C:\Users\shyam\.agents\skills\brag\assets\music\cues\happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.md` (109.96 BPM). Strong cues locked: `8.74s` (Scene 3 entry), `13.11s` (Scene 4 metrics start), `17.47s` (Final RAMP-FLOW logo reveal). Alternating beats for metric cards: `13.11s`, `14.20s`, `15.29s`.
- Audio-reactive treatment: subtle; if `npx hyperframes beats` / RMS envelope is available, gently modulate the ambient emerald/lime radial halo behind the active card; otherwise keep smooth deterministic GSAP breath. No waveform bars.
- SFX selection guidance: low/medium HF risk only (`impactSoft_medium_001.ogg`, `interface/click_003.ogg`, `interface/drop_001.ogg`, `interface/drop_002.ogg`, `impact/impactBell_heavy_000.ogg`).
- SFX analysis guidance: `C:\Users\shyam\.agents\skills\brag\assets\sfx\sfx-analysis.md`
- Exact SFX choice: Hyperframes composition uses copied local SFX in `assets/sfx/` on ascending `data-track-index` tracks (`11`+).
- Audio files: copied into `brag-output/composition/assets/`.

## Hyperframes Instructions
Requirements:
- Use `data-composition-id="root"`, `data-width="1920"`, `data-height="1080"`, GSAP `{ paused: true }` registered on `window.__timelines["root"]`.
- Only animate `opacity`, `x`, `y`, `scale`, `scaleX`, `scaleY`, `rotation`, `width`, `height`, `visibility` via GSAP.
- Every visible text element must meet WCAG AA contrast (we will verify with `npx hyperframes check`).
- Keep all asset paths relative (`assets/...`).
- Run `npx hyperframes check` before rendering.
