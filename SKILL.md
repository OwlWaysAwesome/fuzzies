---
name: living-website
description: 'Design and build a website led by one living thing: a character, creature, material or object that stays on screen for the whole page, reacts to the visitor and acts out what the product does as they scroll. Ships a tested, dependency-free WebGL2 engine, a scroll director and a checker that films the page. Use whenever someone wants a dynamic, unique, interactive, immersive, playful or "alive" website, a scroll-driven story, a mascot or blob that moves through the page, a site "like Symbiote", or says their landing page feels generic, static or like a template, even if they never mention WebGL or animation. For dashboards, docs, shops with many products or ordinary marketing pages, use frontend-design or top-design instead.'
license: CC-BY-4.0
---

# Living website

Most "interactive" sites are a stack of sections that fade in. A living site has **one actor** that never leaves, and the page is what happens to it. Visitors remember "the thing that ate the logos", not a transition.

The method comes from studying how one such site was built. Take the method and leave its look: a black goo creature that eats logos is already somebody's site.

## The work, in order

### 1. Find the act (before any code)

Read [references/concept.md](references/concept.md), then write these down in a few lines:

- **Claim**: the one thing the product does, as subject, verb, object. "Murmur gathers scattered voice notes."
- **Verb**: the physical action hiding in that claim. Gather, sort, stretch, hold, melt, wake.
- **Actor**: something that can perform the verb with its body. The material should come from the client's world. If it is not soft (cloth, paper, wire), writing its renderer is most of the job: read [references/engine.md](references/engine.md) now, not at step 4.
- **Character**: what it wants, what it is bad at, and the three feelings it swings between on this page. One physical state (full, dry, tired, tangled) that visibly changes from the first screen to the last.
- **Beats**: 6 to 9 scenes. In each, the actor *does* something that proves a fact, and is left changed by it. Write the *shot* beside each: where the camera is, how big the actor is, what it touches.
- **Hands**: one thing visitors can do to it, and how it answers.

Test: mute all the text. If a stranger could still guess roughly what the product does, build it. If the actor could be swapped for a gradient orb without losing meaning, go back.

Use only facts the user gave you. Do not invent customers, numbers, quotes or features to fill a beat; ask, or write a beat that needs none. If the brief leaves the act open, choose one and say so in a line. Ask only when a wrong guess would waste the whole build.

### 2. Write the page as a plain document

Copy `assets/starter/` into the project. Replace `index.html` with real headings, text and buttons in reading order, and restyle `style.css`. It must read well with scripts off, because that is what search engines, screen readers and failing GPUs get.

The starter ("Murmur") is a finished page, there to show the standard and how each move is written. Its copy, colours, type, layout, creature and beats belong to a sample product. Replace all of them: a new site that still has a glossy red blob hanging from the top has not been designed. Keep the `engine/` folder, the `.live`, `.still` and `.bare` rules, the skip link and the 3-second safety net in the `<head>`.

### 3. Direct the scenes

Read [references/scenes.md](references/scenes.md), then rewrite `scenes.js`, the only file that knows the story. Three rules carry the whole thing:

1. **Scroll decides where, springs decide how.** `pose(s)` returns where the actor should be, computed only from `s`. Never store progress in a variable: a remembered value breaks scrolling back up, reloading halfway and the End key.
2. **Measure real text, never guess pixels.** `s.rect('.price')` says where an element is now, so the actor can sit on the word at any screen size.
3. **Clocks are for breathing.** Use `s.t` for small idle life only. Anything a visitor must see is tied to scroll.

### 4. Make the body yours

Read [references/engine.md](references/engine.md) when choosing or writing a material, changing the body shape, or if the actor should not be a soft body at all (cloth, wire, paper, a flock). `liquid`, `clay`, `jelly` and `fuzz` are fully lit, with volume, highlights and a cast shadow; `halftone`, `contour` and `ember` are graphic. Pick by the client's world, tune the theme colours to it, then give the body something only it has through `wear`: leaves, ears, a label, a stalk. That is what makes it somebody.

### 5. Direct the phone separately

A phone is a different stage, not a smaller one. The actor needs its own positions, sizes and often a different action (reaching up instead of sideways). Every `pose` should have an answer for `s.phone`.

### 6. Film it, look, fix

```bash
node <this-skill>/scripts/check.mjs <site-folder> <output-folder>
```

It takes about 15 seconds, needs Node 22+ and Chrome, and installs nothing. `--size 844x390` adds any other screen, `--at gather:.4,sort:.8` films exact moments, and `--serve` opens the page for trying by hand. It films desktop, phone, reduced motion, no scripts and no WebGL side by side, and tests errors, overflow, scrolling back, sleeping when idle and hidden text.

Then **open every contact sheet and look**. The checker cannot see ugly. In each frame ask:

- Is the actor covering words somebody needs? `LOOK` lines name suspects. Passing over for a moment is fine; resting there is not.
- Is anything dead: a frame with no actor, or two frames in a row where nothing changed?
- Do all the scenes share one layout? If text is always left and the actor always right, it is a slide deck. Move the camera: huge, tiny, behind the text, filling the screen.
- Would you know whose site this is with the logo hidden?
- Can you read the actor's feeling from the thumbnail? Are there at least five different ones across the page?

Then hold the sheet against this bar. A page that misses two of these is a draft, however clean its checks:

| | Bar |
|---|---|
| **Look** | The actor has volume: light side, dark side, highlight, shadow on the page, a pool of light behind it. The page colour shows up in its lower edge |
| **Life** | It looks at what it is doing. Mouth, lids and posture change with the story. It blinks, gets startled and can be poked or pulled |
| **Motion** | It touches the page: sits on, grabs, swallows, splits, hangs. It never glides between two parking spots |
| **Scale** | Its largest moment is at least four times its smallest. One frame is nearly all actor |
| **Story** | Six or more shots nobody would call the same layout, one reversal, and a last scene that answers the first |
| **Type** | Headlines big enough to crop or collide, in a face chosen for this client |

Fix and film again until a full pass over the sheets finds nothing. Then try the page by hand: click everything, tab through it, and scroll fast in both directions.

## Before you hand over

Re-read this list against the real files:

- [ ] Every scene shows a fact about the product, and every fact came from the user
- [ ] No sample text, colours or beats left (search the project for `Murmur`)
- [ ] No progress stored between frames, apart from things the visitor did
- [ ] The checker passes, and you have looked at all five sheets (the `live` test makes none)
- [ ] Text contrast holds in every theme, and buttons say what they do
- [ ] The actor is `aria-hidden`; anything it "says" is also real text

Tell the user what was tested and what was not. Headless Chrome proves nothing about frame rate on a cheap phone, or about Safari.

---

*Open skill, CC BY 4.0. Send feedback on the method to whoever gave you this skill.*
