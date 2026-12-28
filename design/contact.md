# Fuzzies interaction pass

[Open locally](http://127.0.0.1:8000/) · [Watch with sound](../dist/Fuzzies-play.mp4) · [Design notes](discovery.md)

## How to try it

- On the opening screen, turn on sound and click the star, then the heart. Move your pointer away to see the wool follow. Keep the pointer still by a cheek for about 2.5 seconds to invite a nibble.
- Hold still on the coat for over 300 ms. Let go for a squeak, or drag and release for a tumble. Double tap for a spin. Four pokes build to a sneeze. Quick horizontal strokes trigger a laugh and a paw bat. Slow strokes build a purr.
- In the fur close-up, brush slowly and tap near an eye. In the studio, hover over the choices and change coat colors. Each accessory sounds different when it lands.
- In the crew, watch Pebble when you poke the center Fuzzy. Borrow another look and undo it. In the last scene, move beside a paw and focus Download PNG.

Contact marks are drawn in the existing face canvas. The system pointer stays under the visitor's control. Paws, rings and the plush recoil create the sense of contact. Reduced motion keeps poses still and preserves selection, sharing and download.

## Chrome results

Audited live frames at 1440 × 900 and 390 × 844. The mobile run combined touch emulation with pointer input for hover-only gestures. The contact suite checked the prop reactions, squish, double tap, paw bat, wind, nibble, tickle, flinch, petting, fling, macro gaze, studio options, crew, glass and export. The film clock also supplied repeatable frames of the idle glance, shiver, yawn, doze and wake. No console errors, shader messages, WebGL errors, failed requests or horizontal overflow appeared in the contact runs.

| Viewport | Brushing with sound | Scrolling with sound | 95th percentile gap, brush / scroll |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 60.0 fps | 60.0 fps | 16.8 / 16.8 ms |
| 1280 × 800 | 60.0 fps | 60.0 fps | 16.7 / 16.7 ms |
| 390 × 844 | 60.0 fps | 60.0 fps | 16.7 / 16.8 ms |
| 320 × 640 | 60.0 fps | 60.0 fps | 16.8 / 16.7 ms |

Each sample spans 180 browser animation frame intervals. No frame gap exceeded 25 ms in those runs. Counting WebGL draws revealed a redundant frame request when crew visibility changed. A guard now keeps one renderer active. The solo brush run used one instanced draw per sampled frame.

The sound check observed no context before opt-in, one context across toggles, nonzero output during contact and a suspended context after mute. A separate offline-file test measured the two purr bands and the brush layer during contact, silence after decay, six rapid toggles and a successful sticker download. The stereo preview uses a scripted pointer and the site's Web Audio graph rendered on the film clock.

The full regression pass covered 1,288 forward and reverse camera samples, normal and OS-reduced motion, keyboard editing, crew interruption, Undo, focus return, saved links and 45 export framing combinations. The narrowest observed export margin was 16 px. Automated accessibility scans reported no violations in the sampled studio and export states.

These checks used local headless Chrome. They do not establish frame rates on physical phones, Safari behavior or results with human participants. The preview runs on loopback. No production deployment was made.
