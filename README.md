# Animated Lower Thirds

Animated lower thirds for OBS with a dockable control panel, in the Disconakts look:
a bar with name / location / info, in three styles – **Hexagon** (spinning facets, for
names), **Mirror ball** (glowing ball with a grid, for uzsaucieni) and **Poster** (dark
violet, tiled mirror ball with glints, after the DiscoNakts 2026 poster).

Version 2 is a rewrite of [noeal-dac/Animated-Lower-Thirds](https://github.com/noeal-dac/Animated-Lower-Thirds).
Settings from version 1 are not imported.

## Try it without OBS

Needs Node.js 22 or newer. There is nothing to install.

```
npm run dev
```

Open <http://localhost:4173/>. The test bench shows the browser source on a 1920×1080
canvas next to the control panel. These are the same two pages OBS loads, so what works
here works in OBS. Pages reload when you edit a file.

```
npm test
```

runs the unit tests for the timing, state and preset logic.

## Use it in OBS

The control panel and the browser source talk to each other directly, which only works
when both are opened **from the same place**. Pick one of these and use it for both:

| | Control panel (View → Docks → Custom Browser Docks) | Browser source (URL field, "Local file" unchecked) |
|---|---|---|
| From disk, nothing running | `file:///C:/path/to/lower-thirds/panel.html` | `file:///C:/path/to/lower-thirds/source.html` |
| From the test server | `http://localhost:4173/lower-thirds/panel.html` | `http://localhost:4173/lower-thirds/source.html` |

Set the browser source to the size of your canvas (for example 1920×1080).

The panel shows **Source connected** when a browser source answers. If it says
**No source**, the two pages were opened differently (for example one with "Local file"
checked) or the source is not loaded.

## The control panel

- **Output** switches everything off and on at once.
- Each lower third has **Show / Hide**, three text fields, and **presets**: save the
  current text, click a preset to load it, × to delete it.
- **Timing** – *Hold* stays until you hide it, *Once* shows for a set time and switches
  off, *Loop* shows, takes a break and shows again. A lower third uses the default timing
  from Settings unless you give it its own.
- **Look** – style (Hexagon / Mirror ball / Poster), top or bottom, alignment, size, distance from
  the edges, colours, fonts, uppercase, animated background.
- **Manage** – reorder, clear, delete.
- **Settings** – default timing, hotkeys, and backup (export / import / reset).
- The **preview** shows the lower third you are editing without putting it on air. **Hide** / **Show** on its bar folds it away; the choice is remembered.

Text edited while a lower third is on screen cross-fades in after you stop typing.
Switches are never saved, so nothing goes on air by itself when OBS starts.

## Hotkeys

1. In OBS: Tools → Scripts → add `lower-thirds/hotkeys/lower-thirds-hotkeys.lua`.
2. In OBS: Settings → Hotkeys, search for "Lower Thirds" and assign keys.
3. In the control panel: Settings → turn on **OBS hotkeys**.

There are hotkeys for output on/off and, for the first 4 lower thirds, show/hide, next
preset, and presets 1–10. Change `LOWER_THIRDS` and `PRESETS` at the top of the Lua file
for more or fewer. The test bench has buttons that simulate hotkeys.

## How it is built

```
lower-thirds/
  source.html            OBS browser source
  panel.html             OBS dock
  css/source.css         the lower third's look and animation
  css/panel.css          the control panel
  js/shared/model.js     the saved state: defaults, limits, validation
  js/shared/channel.js   messages between panel and source
  js/source/renderer.js  draws what the panel sends (no framework)
  js/panel/scheduler.js  timing state machine (pure)
  js/panel/actions.js    every change to the saved state (pure)
  js/panel/output.js     turns state into what the source draws (pure)
  js/panel/store.js      saving, timers, messaging, hotkeys
  js/panel/components/   Vue components
  hotkeys/               Lua script for OBS hotkeys
  fonts/                 Poppins and Open Sans (SIL Open Font License)
  vendor/                Vue 3 (MIT)
dev/                     test server and test bench (not used by OBS)
test/                    unit tests
```

- The panel owns everything: one saved state document (browser `localStorage`), the
  timers, and the decision what is visible. The source only draws the list it is sent.
- The files are plain scripts, not ES modules, because modules do not load from `file://`.
  Each file adds itself to a global `ALT` object; the order is set in the two HTML files.
- CSS and JavaScript stay within what older OBS browser builds support (no CSS nesting,
  `:has()` or container queries).

To change the look, edit the variables at the top of `css/source.css`.

## License

[MIT](LICENSE). Bundled fonts are under the SIL Open Font License 1.1.
