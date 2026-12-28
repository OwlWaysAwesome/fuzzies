# How Fuzzies reacts

[Play locally](http://127.0.0.1:8000/) · [Offline edition](../dist/Fuzzies.html) · [Website ZIP](../dist/Fuzzies-site.zip)

![Four Chrome captures showing a slow approach, a dizzy spin, a paw bat and a squish](gestures.jpg)

## Playing back

![A star return, the shy peek, the reveal and a warm paw press](playing-back.jpg)

| Where | Try this | Watch for |
| --- | --- | --- |
| Opening | Tap the star. Move into its return path or tap it on a phone. | The Fuzzy looks up, crouches and bats it back. Each catch raises the chime until it reaches the octave. |
| Opening | Rest the pointer over an eye for about half a second, then move away. You can also leave the window and come back. | Two paws come up. One eye peeks out before the hop. After a quiet spell the Fuzzy sometimes starts the game. |
| Opening or studio | Tap two to four times with 180 to 600 ms between taps. Pause. | A head tilt, a copy of your timing and a final hop. |
| Opening | Sweep the pointer briskly through empty space beside the coat. | The Fuzzy follows a short ribbon and reaches when it passes close. |
| Take me | Hold either pink paw for 350 ms. | Both paws press against the glass. The touched pad glows and the Fuzzy leans into a smile. |

Each exchange yields to scroll and control presses. The [play logic](../engine/play.js) shares one clock with the character. The [face layer](../engine/contact.js) reuses 16 ribbon samples, three bursts and cached drawing assets. The optional sounds start muted.

The [timing checks](../scripts/reciprocal.mjs) cover return arcs, missed catches, peek invitations, both ends of the rhythm interval range, trail expiry, paw pressure and release. They also check the 225svh walk, glass arrival from 3.72 to 3.88 and the final controls fading in from 3.90 to 3.995. To save the frames, run `node scripts/reciprocal.mjs http://127.0.0.1:8000/ dist/play-frames`.

Local Chrome averaged 60 fps with sound enabled across 729 frame intervals per viewport at 1440 × 900 and emulated 390 × 844. Both samples had a 16.7 ms 95th percentile and one instanced coat draw per frame. There were no gaps above 25 ms. Live input checks covered all five stopping zones, interruption by scrolling, control priority, the download dialog lock and muted startup. Phone measurements use desktop hardware.

## Try it

- Slide the pointer toward the bridge of the eyes. Circle the coat a little over twice in 2.5 seconds. After the dizzy stars clear, flick past a paw. Stop by a cheek for a nudge or by the mouth for a nibble.
- Hold for a third of a second, then release. Double tap quickly to spin. Try the heart. The little hearts and wool follow the system pointer for about three seconds.
- Poke five times in five seconds. A second of gentle brushing or six quiet seconds restores trust. Slow strokes make the next purr easier to earn.
- Choose a mood in Shape it, then revisit the first act. Happy hops quickly. Wink bats sooner. Wow watches a drifting tuft. Chill grooves and takes longer to follow. Sleepy purrs quickly and stretches awake.
- Let the crew settle. Watch for Pip's boop, Disco's glint and Pebble's nap, one at a time. Poke the middle Fuzzy and then borrow a look. Look for the owner's bounce as it lands.
- Move near either glass paw and focus Download PNG. After choosing a format, save it. The accessory straightens, a flash crosses the preview and the Fuzzy waves. The preview returns to the original still.

![Four frames from the sticker preview showing flash, blink, wave and the original artwork](photo.jpg)

## What stays private

The only persistent memory is the local visit timestamp in `fuzzies:lastVisit`. Affection, recent play, suspicion and pointer samples live in memory until reload. Recognition still works across tab changes when storage is unavailable. Sound starts off. A repeat visit gets a silent hop. After the visitor enables sound, a return to the same tab after more than 15 seconds can also chirp. Reduced motion keeps the poses and preview still.

## Verification

The captures above are crops from Chrome at 390 × 844. These are automated browser checks and visual review. Mobile sizes use Chrome emulation. They do not establish performance on physical phones or measure customer response.

- [Gesture checks](../scripts/personality.mjs) replayed timed input against the live renderer at 1440 × 900 and 390 × 844. They covered circular motion and recovery, approach, edge reach, paw swats, stillness after play, both ways to restore trust, persistent grooming, pressure, control anticipation, the five moods, crew timing, handoff, farewell and photo poses.
- [Clearance checks](../scripts/clearance.mjs) read the visible WebGL coat against the inner areas of the star, heart and poke prompt. The final pass found no overlap in 300 sampled frames each at 320, 390 and 1440 pixels wide. The pixel reads run only during testing.
- [Scroll checks](../scripts/acceptance.mjs) passed 1,288 forward and reverse positions at four sizes. [Keyboard and export checks](../scripts/play.mjs) also passed, including focus return, borrowing, undo and 45 PNG framing cases.
- The download link received the prepared 1024 × 1024 PNG and ran in the same click handler. The handler took 1.6 ms on desktop and 1.5 ms at the phone size in the captured run. Those timings exclude the browser's file save. After 0.91 seconds the preview was pixel-identical to its initial state. The reduced motion preview stayed unchanged throughout.
- A fresh load and reload verified timestamp storage and recognition with zero audio contexts before opting in. A simulated 16-second visibility change triggered a hop and chirp with sound enabled. Repeated idle sound requests at 1.45-second intervals played only on the first and fourth requests.
- Matching Chrome frames with individual shader terms disabled confirmed a brighter rim and a darker dimple near the press. The live coat uses the existing instanced draw with no new render pass. The offline file played both purr bands and the brush texture, faded to silence, survived rapid muting and downloaded a sticker.
- [Live contact checks](../scripts/contact.mjs) used mouse input and emulated touch. Both 1440 × 900 and 390 × 844 had zero console errors, shader messages, WebGL errors, failed requests and horizontal overflow. Audio stayed below full scale, with post-compressor peaks of 0.53 and 0.54 respectively, and suspended on mute.
- [Usability checks](../scripts/usability.mjs) passed at all four sizes with normal and reduced motion. Axe found no violations in the sampled studio and download views. The checks included manual link selection when the clipboard API is unavailable.
- All 26 JavaScript files passed Node syntax checks. The HTML, CSS and JavaScript contained no em dashes. The offline file and 40-entry static ZIP were rebuilt locally.

### Frame timing with sound enabled

Each [performance sample](../scripts/performance.mjs) measured 180 animation frame intervals in local Chrome. Every brush run recorded one WebGL draw per sampled frame. Additional draws on the scroll path are for the crew. The median interval was 16.7 ms in all eight samples.

| Viewport | Brush fps | Scroll fps | 95th percentile in ms, brush / scroll | Gaps above 25 ms, brush / scroll |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 60.00 | 60.00 | 16.7 / 16.7 | 0 / 0 |
| 1280 × 800 | 59.67 | 60.00 | 16.8 / 16.8 | 1 / 0 |
| 390 × 844 | 60.00 | 60.00 | 16.8 / 16.7 | 0 / 0 |
| 320 × 640 | 59.67 | 60.00 | 16.7 / 16.7 | 1 / 0 |

## Glass pose

[Open the orange Wow pose](http://127.0.0.1:8000/?fuzzy=02000#home) · [See the close-up](glass.jpg)

The new [paw map](../media/paw.webp) is an original 576 × 576 WebP baked from four overlapping fur surfaces with the project's [fiber renderer](../scripts/groom.cpp). Each coat uses its own palette. The pose, pads, glass mist and touch targets share the same coordinates. The fingers spread a little when tapped, while the other paw stays in place. The PNG keeps the chosen portrait.

Tested both paws with a mouse at 1440 × 900 and emulated touch at 390 × 844. Moving between paws with sound enabled measured 60 fps at both sizes over 180 frame intervals each. Both runs recorded one instanced draw per frame, a 16.7 ms 95th percentile interval and no gap above 25 ms. Chrome reported no shader messages, console errors, network failures or horizontal overflow. Also checked the 320 × 640 reduced motion pose, 1280 × 800 Canvas fallback and offline file. All five cases downloaded a 1024 × 1024 PNG.

## Brand assessment

The strongest brand moment is the goodbye. The visitor sees their own Fuzzy pose and wave, and gets a clean image they can use elsewhere. The gesture rewards completing the maker without delaying the download. The most useful next study is to watch first-time visitors on real phones. Check whether they discover a reaction on their own, finish a look and choose to keep or share it. The current tests establish functionality. They cannot predict repeat visits or growth.
