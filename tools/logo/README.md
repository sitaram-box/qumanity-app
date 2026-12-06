# Qumanity app logo

## Current: the website's Orbital Q (since 2026-12-06)
The app uses the website's own logo: a globe with golden India inside a Q.
- **Mark:** `Qumanity_DPG/static/images/logo-qumanity.svg`, cream, for dark backgrounds.
- **Lockup:** `logo-qumanity-lockup-dark.svg`, the mark followed by "umanity.in".

`export_orbital_q.sh` turns these SVGs into the app's PNGs. It needs `rsvg-convert` (`brew install librsvg`).
```bash
sh export_orbital_q.sh                       # reads ../../../Qumanity_DPG/static/images
sh export_orbital_q.sh /path/to/static/images
```
It writes:
- `mobile/assets/icon.png`: the mark on `#0a0a1a`, at 80% of the square.
- `android-icon-foreground.png`: the mark at 58%, inside the circle Android launchers show.
- `android-icon-background.png`: plain `#0a0a1a`.
- `splash-icon.png`, `favicon.png`.
- `mobile/assets/brand/logo-mark{,@2x,@3x}.png` and `logo-lockup{,@2x,@3x}.png`: used by `Logo` and `Lockup` in `mobile/src/components/ui.tsx`.

The app uses PNGs because each SVG is about 211 KB of points, which is slow to draw on a phone. The lockup's lettering is drawn with the app's own Inter Bold, so it doesn't depend on a phone's fonts.

## Retired: the atomic-orbit logo

The 10 countries of the Indian Sub-continent (India, Nepal, Bhutan, Bangladesh, Myanmar, Sri Lanka, Pakistan, Balochistan, Afghanistan, Maldives) form one white shape with a gold edge. It sits at the **nucleus of an atom**, circled by three orbits, each carrying a glowing particle:
- saffron, gold and sky blue on deep space;
- the land and its people (humanity) at the centre of quantum motion;
- the Maldives, too small to draw, shown as a dot at their real position.

The outline comes from the website's `Qumanity_DPG/static/data/subcontinent.geojson` (role `outline`), the same shape the website map highlights.

### Regenerate the retired logo
Needs only Python 3 (no extra packages for the SVG):
```bash
python3 make_logo.py logo.svg          # app icon, on a deep-space background
python3 make_logo.py mark.svg --mark   # transparent mark used inside the app
qlmanage -t -s 1024 -o . logo.svg      # macOS: renders logo.svg.png
```

Its PNGs (since replaced) were made from `logo.svg.png` with Pillow.
- `android-icon-foreground.png` is the art shrunk into the centre circle Android launchers show.
- The splash image is 512 px and the favicon 48 px.
- Its SVG masters and in-app copy were removed on 2026-12-06. They are still in git history.
