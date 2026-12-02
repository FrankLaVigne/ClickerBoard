# ClickerBoard

A tactile split-flap display for wall screens, built with React, TypeScript and Tailwind CSS. It has two modes:

- **Vestaboard:** a modern 6 × 22 board with letters, numbers, punctuation and color tiles, in a matte black or white frame.
- **Train station:** an industrial 8 × 32 departures board with column headers, row dividers, status lamps and a live clock.

Every module flips forward through its whole character wheel to reach its target, as a real mechanism does. Each flip is animated in 3D, with a falling upper leaf, a landing lower leaf with a slight bounce, and cast shadows. Each module runs at a slightly different speed, so the board ripples instead of moving in lockstep. All sound is synthesised live with the Web Audio API. There are no audio files.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/, deployable anywhere
```

Fonts (Inter, Barlow Condensed) are bundled, so the built site works offline. Only Live Weather needs the network.

## Wall-display / kiosk use

| Feature | How |
| --- | --- |
| Fullscreen | Toolbar button or **F** |
| Auto-hiding chrome | The toolbar and cursor fade after 3.5 s idle. Move the mouse or tap to bring them back. |
| Screen wake lock | Held while fullscreen or in demo mode (where the browser supports it) |
| Boot straight into a setup | URL flags: `?mode=train&demo=1&interval=30&muted=0` |
| Remembers settings | Mode, messages, schedule, volume and frame are saved in `localStorage` |

**Sound on an unattended display.** Browsers block audio until someone interacts with the page, so tap the screen once after boot. For a fully hands-off kiosk, launch Chrome with `--autoplay-policy=no-user-gesture-required` (or use `--kiosk`).

### Keyboard shortcuts

`1` Vestaboard · `2` Train station · `D` demo/auto-cycle · `M` mute · `F` fullscreen · `C` controls · `Esc` close controls

## Vestaboard controls

- **Composer:** type a message (use `{red}`, `{blue}` and other color names for inline color tiles). Choose left, center or right alignment, top or middle placement, and turn auto-wrap on or off. The preview updates as you type. Tick **Live to board** to push every edit to the board.
- **Paint:** pick a color tile and click or drag on the preview to paint pixel art. **Paint border** frames the message.
- **Presets:** Daily Quote (with Next), Minimal Clock (updates every minute), Live Weather, Rainbow Wave, Checkerboard, Heart.
- **Weather:** [Open-Meteo](https://open-meteo.com/) (free, no API key). Set a city or use the browser's location. Refreshes every 15 minutes.

## Train station controls

- Add, edit or remove departures. Statuses: `ON TIME`, `BOARDING` (green, blinking lamp), `DELAYED` (amber, with optional minutes), `CANCELLED` (red) and `DEPARTED` (dimmed). The board shows the next 8 trains by time.
- **Simulate rush hour:** a burst of 16 cascading delays, track changes, boardings, departures and cancellations.
- **Concourse ambience:** a synthesised room rumble, crowd murmur and mains hum.
- **Demo mode:** a steady station simulation in which trains board, depart, roll off the board and are replaced, with occasional delays.

## How it works

| File | Role |
| --- | --- |
| `src/components/FlapCell.tsx` | One module: steps around its wheel imperatively with the Web Animations API, animating only `transform` and `opacity` so 256 modules can flip at once at about 60 fps |
| `src/lib/audio.ts` | Sound engine: a noise transient plus a pitched body per flap, panned by column. A token-bucket limiter and micro-delays turn mass flips into a cascading wave instead of a single burst. |
| `src/lib/charset.ts` | Character wheels and color tokens |
| `src/lib/layout.ts` | Word wrap and alignment onto the grid |
| `src/modes/vesta/*` | Vestaboard mode, presets, weather |
| `src/modes/train/*` | Departure model, status colors, rush-hour and demo simulation |
