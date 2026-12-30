# Ambient Architect

Minimal web app to mix nature, city, and music textures into a personal soundscape.

## Live demo

[sounds-mu.vercel.app](https://sounds-mu.vercel.app/)

## Features

- **Mixer** — play several sounds at once with volume, band filter, and speed
- **Grouped tiles** — Birds, Water, Rain and Wind each hold several sounds: swipe or use the chevrons to switch (`src/ref/soundGroups.js`)
- **Wind creator** — layered procedural wind with per-track controls (saved in mixes)
- **Snapshots** — save / load multiple local mixes
- **Share** — copy a `?mix=` link, or import / export mixes as JSON
- **Moods** — curated soundscapes (Focus, Sleep, Forest, …)
- **Random** — generate a balanced mix (volumes + Wind params)
- **Sleep timer** — gentle 20s fade-out
- **Music** — endless generated melodies from real instrument samples (piano, harp, vibraphone, dan tranh), with scale, note density and reverb controls
- **PWA** — installable; local MP3s cached for offline replay
- **Home-screen shortcuts** — long-press the installed app icon: Resume last mix, Focus, Sleep, Forest (`/?play=<mood id|last>`). Install the app from Chrome: installed from Samsung Internet, the shortcut icons show as grey squares
- **Screen-off playback (Android)** — an inaudible media track keeps the mix playing with the screen locked, with lock-screen controls; phone calls pause and resume it
- **Themes** — calming palettes

## Stack

- React + Vite
- Web Audio API
- LocalForage (snapshots + audio cache)
- vite-plugin-pwa
- Deployed on Vercel

## Setup

```bash
git clone <your-repo-url>
cd sounds
npm install
npm run dev
```

Open `http://localhost:5173`.

## Usage

1. Tap icons to play sounds  
2. Adjust sliders in the active mix dock  
3. Save, load moods, share, or set a sleep timer from the bottom bar  

## Roadmap

See [ROADMAP.md](./ROADMAP.md).

## License

MIT

## Sound sources

- [Orange Free Sounds](https://orangefreesounds.com/sound-effects/)
- [Freesound](https://freesound.org/)
- [Salamander Grand Piano](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) — notes shortened, see [CREDITS.txt](./public/assets/sounds/v2/piano/CREDITS.txt)
- [VCSL](https://github.com/sgossner/VCSL) by Versilian Studios, CC0 — harp, vibraphone and dan tranh notes
