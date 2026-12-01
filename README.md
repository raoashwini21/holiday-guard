# Holiday Guard (web)

Check your cold email send dates against public holidays and weekends, country by country. Runs in the browser. Nothing is uploaded, nothing is sent, no keys.

Snow globe theme, painted by Ashwini: village backdrop, sign, snow globe, snowman guard, advent-door days, framed cards, button and input bars. Press Check and the globe shakes, settles, then shows the answer (skipped when the visitor prefers reduced motion). Companion to the command-line skill in [raoashwini21/gtm-coding-agent](https://github.com/raoashwini21/gtm-coding-agent) (built as an add-on to Shawn Tenam's [gtm-coding-agent](https://github.com/shawnla90/gtm-coding-agent), MIT). Holiday data: [python-holidays](https://github.com/vacanza/holidays) (MIT).

## Run it

Open `index.html` in a browser. Or serve the folder: `python3 -m http.server 8000` and visit `http://localhost:8000`.

## Files

- `index.html`, `style.css`, `app.js`: the page.
- `core.js`: the checking logic (no page code), also used by the tests.
- `fx.js`: the falling snow and the globe shake. Drawing only.
- `data.js`: holiday data for 251 countries, 2026 to 2028. Generated.
- `assets/`: the art, and two fonts (Mountains of Christmas and Nunito, both SIL Open Font License, licences in `assets/fonts/`).
- `tools/build_data.py`: regenerates `data.js`.

## Refresh the data (once a year)

```
python3 -m pip install --upgrade holidays pycountry
python3 tools/build_data.py
```
Then add the new year to `YEARS` in `tools/build_data.py` and run the tests.

## Tests

```
node --test tests/core.test.js
python3 -m unittest tests/test_parity.py
```
The parity test checks the page logic against the command-line skill for 12 countries over four date windows (needs node and `pip install holidays`).

## Safety

- No network: the page's Content-Security-Policy blocks all outgoing requests (`connect-src 'none'`), scripts, styles and fonts load only from the same folder, and there are no inline scripts.
- A CSV is read in the browser, only the country column is looked at, only counts are kept, and size (5 MB), rows (200,000), countries (40) and days (92) are capped.
- Everything shown is set with `textContent`, never `innerHTML`, so typed or file text cannot run as code.
- No cookies, no storage, no analytics, no third-party fonts or scripts.
- Host as static files (GitHub Pages or Vercel). Nothing to keep secret.

## Limits

Nationwide public holidays only. No regional holidays, time zones, or leave patterns. Moon-based holidays are marked "confirm locally". Not legal or HR advice.

## Licence and credits

- Code: MIT, see [LICENSE](LICENSE).
- Art in `assets/*.webp` was made for this tool by Ashwini Rao. Please ask before reusing it.
- Fonts: Mountains of Christmas and Nunito, SIL Open Font License (see `assets/fonts/`).
- Holiday data: [python-holidays](https://github.com/vacanza/holidays) (MIT).
- The command line version lives in [gtm-coding-agent](https://github.com/raoashwini21/gtm-coding-agent), a fork of Shawn Tenam's [gtm-coding-agent](https://github.com/shawnla90/gtm-coding-agent) (MIT).
