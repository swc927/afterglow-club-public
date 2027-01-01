# Afterglow

A 3D club you can play in your browser or run offline. The grand hall is 40 m wide, with a six-tier lighting crown, two gallery wings and 3,120 animated guests. Start behind the decks, walk into the crowd or play a live two-deck set. A GPU with WebGL 2 support and a recent Chrome browser are recommended.

**[Play Afterglow on siuwengchun.com](https://siuwengchun.com/#play/afterglow)** · [Open the standalone game](https://swc927.github.io/afterglow-club-public/) · [Download the offline player](https://github.com/swc927/afterglow-club-public/releases/download/v4.0.0/Afterglow.html) · [Release details](https://github.com/swc927/afterglow-club-public/releases/tag/v4.0.0)

Open the play link in Chrome and click **Start set**. Choose **Full screen** for more space at the decks. On the website, **Close** returns to the project list and ends the set. No sign-in or installation is required. The first load includes the music, models and textures, about 36 MB before compression. Use **Sound & display → Soften lights** to reduce flashing and movement before playback.

![View from the DJ booth overlooking the crowd and lighting rig](docs/booth.jpg)

## Start a set

1. Press **Start set** to enable browser audio. **Auto DJ** plays five records in order with an eight-beat crossfade. Press **N** to move on.
2. Select **Walk** or press **W**. The stairs straight ahead lead down to the floor. The flight on the right leads up to the gallery. Move with **W A S D**, hold **Shift** to run and drag to look. Arrow keys move or turn, **Q / E** look down or up. The touch stick moves independently of a second finger. Use **Crowd** to start at eye level facing the dancers. Select **Bar** to visit the illuminated back bar or **Lounge** for a banquette and table. Press **1** to return to the booth.
3. Press **7** for the physical controller or **Mixer** for a larger panel. Choose a record on B, press **Play** on that deck, tap **Sync** and move the crossfader toward B. The music continues while walking. Manual transport or crossfader changes give you control. Select **Auto DJ** again to continue from the dominant record.
4. Drag knobs vertically, faders along their tracks, and jog wheels horizontally. Double-click a knob or fader to reset. Use the displays for seeking. Choose a 4- or 8-beat loop, then hit it again to release. Press a numbered pad to jump, or **Set cue** followed by the pad to store the current position. Shift-clicking a pad also stores it. The crossfader starts at A, so bring it towards the centre to hear both decks.
5. The folder button on either deck loads a local audio file. The mixer estimates tempo and lets you correct the BPM. Local audio and cues stay in browser memory until you close the page.

## Run the show

1. Press **7** to see the jog wheels and illuminated pads. Choose **Player A**, **Mixer** or **Player B** in the camera strip to centre that part of the console. Select **2×** for more detail or scroll over a control to magnify it. Drag an empty area to pan. Use **1×** to reset. The header Mixer button opens the separate two-deck panel. The inner index rotates once per four beats. The outer arc shows elapsed track position. Drag across a wheel to scrub, or tap its waveform to seek.
2. Press **8** to watch the right booth monitor. Raise or lower **Bass** or adjust the channel **Low** knob. The 20 bass drivers and their segmented rings respond to the mixed signal. Mute the master to watch the cones settle. The cone animation slows the oscillation so the movement is visible on a display.
3. Press **9** for the grand hall, **3** to face the stage or **1** to return to the decks. The camera menu offers the same views on touch screens.
4. Open **Lights**. Choose a palette, set **Light speed** from 0.5× to 2.5×, or select an **LED show**. Auto blends into a new scene every 16 beats during normal playback. Orbit, Spectrum, Prism and Aurora keep their animation running while the selected show stays on screen. Spectrum reads 32 bands from the mix. The light speed leaves the audio tempo unchanged.

| Key | Action |
| --- | --- |
| Space / M | Pause or resume the set / mute |
| C or 1–9 | Cycle or choose booth, stage, floor, flyover, DJ, walk, controller, speaker or grand hall |
| [ / 0 / ] | Inspect Player A / centre mixer / Player B |
| J / N | Open mixer / next record |
| X / L | Trigger lightning and a cheer / cycle colour palettes |
| V | Cycle LED shows and Auto |
| H / F / R | Toggle controls / fullscreen / reset view |
| Escape | Close a panel or leave Walk |

**Bright moving lights.** Enable **Sound & display → Soften lights** to suppress lightning, slow the rig and reduce cone travel. This overrides the speed slider until switched off. High supersamples small screens. Ultra increases the resolution budget for high-density displays. Use Balanced or Low if motion stutters. The presentation also respects the system reduced-motion setting at startup.

## Build and verify

Use Node 22 or newer, npm and Chrome. Keep any personalised exports outside Git.

```sh
npm ci
npm run build
npm test
node walk-test.mjs
node dance-test.mjs
node deck-test.mjs
node speaker-test.mjs
node mixer-test.mjs
```

The build writes `dist/Afterglow.html`. The default sign reads DJ YOU. To personalise your local copy, run `DJ_NAME="Stage Name" npm run build` in a POSIX shell. CHROME_PATH can point to a native Chrome launcher. The optional exports need FFmpeg with H.264, AAC and MP3 encoders, plus ffprobe.

```sh
DJ_NAME="Stage Name" node preview.mjs
sh mix.sh dist
```

The film is a 90-second camera edit of the opening record. The separate WAV and MP3 exports cover the five-record programme in 9 minutes 15 seconds. The audio exporter preserves existing files and supports an optional MIX_WAV_DIR containing the edited masters. See [project handover](PROJECT_HANDOVER.md) for verification and operating limits.

## Up close

Press **Start set**, then **Walk → Crowd**. Watch for a clap, a shuffle and a jump over several bars. Guests switch among eight movements in staggered phrases. Changing the record tempo changes the steps. Changing Light speed leaves them alone. Muting the master reduces motion and pausing the set leaves small idle gestures. The 3,120 guests are variations of 16 rigs, so faces and outfits recur.

## Sources and interpretation

Afterglow, Undertow, Prism, Lowlight and First Light are original Sound instrumentals at 128 BPM. A separate crowd sample accompanies the live drops. [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars were adapted from [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) for the crowd. Brushed metal, stone, leather and wood use CC0 scans from ambientCG. [Sources, conversion notes and licences](THIRD_PARTY.md) are also embedded in the standalone HTML.

The [CK ReMix visual reference](https://www.youtube.com/watch?v=7NHXJtB0x-A) shows repeated curved green lighting with angled gold accents. YouTube preview grids at the start, 9, 30 and 57 minutes informed those details. Dimensions, routes, crowd placement, the masked DJ and equipment are interpretations for this fictional venue. The build contains no YouTube footage, performer likeness or music from that video.
