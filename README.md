# Fuzzies

A five-act mascot maker. Brush the coat, pull and release, or try four pokes. Scroll into the fur, shape your Fuzzy, borrow a friend's look and save a PNG. Sound starts muted. The site follows the operating system's reduced motion setting.

![A Fuzzy batting a star, peeking out, hopping and pressing a paw to the glass](design/playing-back.jpg)

[Try the five ways Fuzzies plays back](design/personality.md#playing-back). Tap the star and move your pointer into its return path, or tap the moving star on a phone.

[Character gestures and QA](design/personality.md) · [Earlier sound preview](dist/Fuzzies-play.mp4) · [Interaction checks](design/contact.md) · [Earlier scroll study](design/Fuzzies.mp4) · [Desktop](design/desktop.jpg) · [Phone](design/phone.png) · [Studio](design/maker.jpg) · [Crew](design/crew.jpg) · [Example sticker](design/example-sticker.png)

## Open or host

Open [Fuzzies.html](dist/Fuzzies.html) directly for offline play and downloads. Copy link is hidden for local files because a file path only works on that device.

To run the source, serve the project directory over HTTP and open [Fuzzies](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

For public sharing, unpack [the website ZIP](dist/Fuzzies-site.zip) on an HTTPS static host. Keep the folder structure. The site needs no server code, third-party requests, accounts or analytics. A shared URL encodes the coat, mood, accessory, avatar backdrop and fluff as five digits. [Try a saved look](http://127.0.0.1:8000/?fuzzy=32432#maker). Older four-digit links default to Cloud. Append choices to the lists to keep existing links valid.

## Design and implementation

- [Motion plan and wireframes](design/discovery.md), [early two-step prototype](design/prototype.html) and [release review](design/review.md).
- [Scenes](scenes.js) connect controls, pointer input, sound, links, undo and export. [Scroll](engine/scroll.js) coordinates Lenis and native input across the five stops. [Stage](engine/stage.js) measures the page and maps scroll progress to camera poses, light and type.
- [Gesture recognition and poses](engine/play.js) distinguish a hold, drag, nibble, eye swipe, tickle and double tap. [Contact drawing](engine/contact.js) adds only to the existing face canvas.
- [Temperament](engine/temper.js) tunes the five moods and tracks touch, affection and curiosity during a visit. A welcome hop uses a single local timestamp (`fuzzies:lastVisit`). The rest of the character's memory resets on reload.
- [Life](life.js) and the [actor](engine/actor.js) handle gaze, grip, balance and reactions. [Foley](foley.js) uses Web Audio when sound is enabled. [World](world.js) handles the four companions and their high-fives.
- [Fur](engine/fur.js) renders brush trails, dye and coat texture with a Canvas fallback. [Groom source](scripts/groom.cpp) bakes three coat maps and the short pile on the [glass paws](design/glass.jpg). Run the compiled baker with argument `3` to rebuild just the paw.
- [Character](character.js) draws the faces, props and 1024 × 1024 PNGs. The exporter has three choices. Avatar adds six backdrop colors.

## Rebuild and verify

The site runs without installing packages. For development checks, use Node 22 or later, Chrome and the local server above. The tests need a WebGL 2 session to check the fur shader. Run the commands from this directory.

```sh
npm install
npm test
node scripts/check.mjs . --size 844x390
node scripts/performance.mjs
```

To save a frame for each gesture, run `node scripts/contact.mjs http://127.0.0.1:8000/ dist/frames`. The interaction, scroll, performance and preview scripts accept an optional site URL as the first argument. To update the script-free crew images, standalone file and static ZIP, run the following commands. Keep the server running for the first step.

```sh
npm run presets
npm run build
python3 scripts/package.py
```

To record the preview, install ffmpeg and run `node scripts/preview.mjs`. The script uses the browser's live renderer with a controlled scroll position and clock.

## Credits

The included Living Website starter, method and checker are provided under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the original [skill](SKILL.md) and [starter](assets/starter/). This edition adapts the actor springs and introduces a new director, material, character and interface. The original starter files remain intact.

DM Sans and Fredoka are bundled locally from Fontsource. See their [DM Sans](media/fonts/DM-Sans-LICENSE.txt) and [Fredoka](media/fonts/Fredoka-LICENSE.txt) licenses.
