<div align="center">

Created by **GPT-6.3 Astra**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
  <img src="assets/hero-light.svg" width="100%" alt="Youyuan. A moonlit bridge and a pavilion with three lanterns reflected in the pond.">
</picture>

<br>

[![License: MIT](https://img.shields.io/badge/license-MIT-788c5d?style=flat-square)](LICENSE)
![Three.js r187](https://img.shields.io/badge/Three.js-r187-788c5d?style=flat-square)
![WebGL 2](https://img.shields.io/badge/WebGL-2-788c5d?style=flat-square)
![WebGPU HDR](https://img.shields.io/badge/WebGPU-HDR-d97757?style=flat-square)

**English** · [简体中文](README.zh.md)

</div>

_Last updated 2026-12-12_

**Youyuan** (游园) is a night walk through a Suzhou garden. Carry a lantern through the moon gate, cross the zigzag bridge or hover just above the water until the koi come over. Each of the fourteen places lights up as you approach. When the last one lights up, look up.

**[Play in your browser](https://justaboringname.github.io/youyuan/)** · [Download the offline game](https://github.com/Justaboringname/youyuan/releases/latest/download/youyuan.html) · [Watch the 38-second trailer](https://justaboringname.github.io/youyuan/preview.html) · [Full film](https://github.com/Justaboringname/youyuan/releases/latest)

[![The view from the zigzag bridge, looking past the island pavilion to the moon and the pagoda.](assets/garden.jpg)](https://justaboringname.github.io/youyuan/)

## How to play

Use a desktop browser with WebGL 2 and a keyboard. Click **入园** to enter. The interface is in Chinese, with English names for the sights. The download is one HTML file. Open it directly, even offline. Sound starts after you enter. Progress stays in local storage, so switching browsers or moving the file can give you a fresh game.

| Action | Control |
| --- | --- |
| Move · move faster | WASD · hold Shift |
| Look around · zoom | Mouse or arrow keys · scroll wheel |
| Rise · descend | Space · C |
| Ask the fireflies for directions | E |
| See the garden map | Hold Tab |
| Mute · pause and adjust settings | M · Esc |

If the pointer stays visible, drag to look around. At the pond, hold C until the lantern is low, then stay still for a few seconds. The koi will begin to follow you. Fireflies and egrets can also get used to your presence.

<p align="center">
  <img width="49%" src="assets/guide.jpg" alt="Fireflies lead the way through the moon gate">
  <img width="49%" src="assets/koi.jpg" alt="Koi gather under the lantern">
</p>

## Inside the garden

- **Layout.** [plan.js](src/plan.js) defines the banks, paths and fourteen sights. The same coordinates drive the scenery, the paper map and the discovery triggers. The pagoda stands outside the garden. Its reflection brings it into view.
- **Light and water.** [lantern.js](src/lantern.js) shares five local lights among 114 fixtures. The player's lantern has its own. A mirrored camera draws the far bank into the pond. [temporal.js](src/temporal.js) reprojects earlier samples to smooth the rooflines and lattice windows.
- **Sound.** [audio.js](src/audio.js) synthesizes the water, insects, wind and instruments with Web Audio. The water gets louder near the shore. Listen for a flute near the stage.
- **Display.** On compatible HDR displays, [hdr.js](src/hdr.js) presents highlights through an extended-range WebGPU canvas. SDR remains available on WebGL 2. Press Esc to change highlight intensity or rendering resolution. The interactive game uses a pixel budget, so the 4K film is a separate offline render.

## Build and test

Tested with Node 26 and Safari on macOS. Only developers need Node. The build writes `index.html` at the repository root. The WebKit test forces mute, plays through all fourteen discoveries, checks save and restore, and writes screenshots under `work/`.

```sh
npm ci
npm run build
npx playwright install webkit
npm test
```

For a specific camera angle, run `npm run shot -- --skip=1 --all=1 --pos=9,1.85,9 --cam=12,3.1,12 --look=-3,4,-10 --name=pond`. In a browser, add `?mute=1` for silence or `?hdr=0` to force SDR.

## Render the film

[film.js](tools/film.js) choreographs the camera and captions in the game scene. The score is mixed offline. Both films run for 86 seconds at 60 fps. The short trailer is an SDR edit.

```sh
npm run film:sdr
npm run film:hdr -- --sample
npm run film:hdr
```

The SDR renderer needs Playwright WebKit and FFmpeg with libx264. The 4K path uses macOS, Playwright WebKit, FFmpeg with HEVC VideoToolbox and ffprobe. It takes linear floating-point frames through [a PQ shader](tools/pq.js) into 10-bit BT.2020 video. Run one capture at a time. The HDR renderer checks memory, writes one-second parts in `work/` and reuses completed parts on restart. The sample renders the first two seconds.

Run `python3 assets/build/gen.py` to regenerate both banner variants.

## License

[MIT](LICENSE). The offline build includes the Three.js license.
