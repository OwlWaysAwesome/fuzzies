# Fuzzies release review

See the [current character, cursor and sound checks](contact.md) for this interaction pass. The five-act release review and earlier film below document the preceding layout.

[Film preview](Fuzzies.mp4) · [Opening](desktop.jpg) · [Phone](phone.png) · [Dive](dive.jpg) · [Studio](maker.jpg) · [Crew](crew.jpg) · [Finale](glass.jpg) · [Export](example-sticker.png) · [Design plan](discovery.md)

## Brand and business fit

**Ready for a pilot.** The arched grape lettering and glossy double eyes give Fuzzies a recognizable opening. The fur is the strongest part of the identity because it responds to a brush, takes on dye and fills the whole frame. The handoff from a companion gives someone a quick way to try a complete look. One character and one small set of choices carry through to the file they keep.

This works as a small public mascot maker or as an interactive campaign. A shared link opens the same look in the editor, giving the next visitor a reason to participate. Files are clean for reuse, so a PNG shared by itself gives viewers no direct way back to the maker. The website has no tracking or commercial backend. Growth and recall remain unmeasured.

Before public launch, test on real touch devices and with screen readers. Ask first-time visitors to make a Fuzzy, borrow and undo a look, save a sticker and send a link without guidance. Watch whether they find the crew interaction, then check which brand they remember. For a pilot, measure the share of studio visits that reach a download and the share of link visits that produce a second creation. Neither metric is collected in this build.

## Interface review

The decisions below follow [Figma’s seven UI principles](https://www.figma.com/resource-library/ui-design-principles/).

| Principle | Application |
| --- | --- |
| Hierarchy | A short heading and the face lead each act. Make yours jumps straight to the editor. |
| Progressive disclosure | Four groups shape the character. File choices appear at export and backdrops appear only for Avatar. |
| Consistency | The studio, handoff, Undo, share link and PNGs use the same look. |
| Contrast | Dark controls stand out on the light field. A plum preview shows the sticker's white edge. |
| Accessibility | Touch targets measure at least 44 × 44 CSS pixels in the sampled views. Keyboard navigation, focus return, muted startup and OS reduced motion are covered. |
| Proximity | Labels sit with their controls. On a phone the character stays above the options. |
| Alignment | Headings, controls and poses share screen measurements. The crew fits in a row on desktop and wraps around the center on portrait phones. |

The close uses luminous cream to carry the warmth of the crew scene forward. The brief lists three formats, so Cutout, Avatar and Sticker each have a direct choice in one row.

## Verification

The final Chrome suites ran against a fresh extraction of [the static ZIP](../dist/Fuzzies-site.zip). Live and reduced motion passed at each size. Phone tests used emulated touch. No console errors, HTTP errors, horizontal overflow or clipped headings appeared in the tested paths.

| CSS pixels | Scroll samples in both directions | Horizontal overflow | Mean frame rate | 95th percentile frame gap |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 322 | 0 px | 60.0 fps | 16.8 ms |
| 1280 × 800 | 322 | 0 px | 60.0 fps | 16.7 ms |
| 390 × 844 | 322 | 0 px | 60.0 fps | 16.8 ms |
| 320 × 640 | 322 | 0 px | 60.0 fps | 16.7 ms |

- **Motion.** The 3.94× dive, jump, compression, rebound and close-up ran through 161 positions each way at each size with a tall sprout, Wow and Spiky. Camera position, size, tilt, squash and glass contact matched on return. Blinks, breath, touch and particles run on their own clock. The movement checks cover sampled geometry and screenshots. They cannot establish every possible input timing.
- **Timing.** The performance script sampled 180 animation frame intervals during a forward and reverse pass per size. No gap exceeded 25 ms. These are local headless Chrome callback timings. Physical device and GPU performance can differ.
- **Usability.** Tested keyboard editing and download, touch, Escape, dismissal outside the index, focus return, anchor jumps, Back to top at zero, rapid companion changes, Undo and link replay. The clipboard test used a stub and also exercised the selectable-link fallback. Axe reported no violations on the sampled desktop studio, reduced-motion phone studio and desktop exporter. No participant sessions, screen reader sessions or Safari tests were conducted.
- **Reactions.** Verified brush samples, pull and release, four escalating pokes, the sneeze sound trigger, mute, dye wave and the Wow and Shades combination. Reviewed the hero, midair poses, high-five and glass contact on screen.
- **Files.** Checked 45 renders across three coats, five accessories and three formats with Wow. The minimum measured margin was 16 px on 1024 × 1024 outputs. Tested downloads on desktop and at 320 px. The [offline edition](../dist/Fuzzies.html) exported a sticker with no HTTP requests.
- **Fallbacks.** The repository checker also covered landscape, Canvas, reduced motion and script-free views. Without scripts, the original and four crew images are downloadable. Interactive editing requires JavaScript.

[Desktop sequence](checks/desk.jpg) · [Portrait](checks/phone.jpg) · [Landscape](checks/size.jpg) · [Canvas](checks/flat.jpg) · [Reduced motion](checks/still.jpg) · [Scripts disabled](checks/nojs.jpg)

See the [README](../README.md) for repeatable checks and build commands.
