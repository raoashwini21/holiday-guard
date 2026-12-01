#!/usr/bin/env python3
"""Build data.js: holiday dates for every country the `holidays` package supports.

Run this once a year (and after `pip install --upgrade holidays`):
    python3 tools/build_data.py
It reads the same package the Holiday Guard command-line skill uses, so the page and the
command line agree. Only nationwide public holidays, English names where the package has them.
"""
import datetime as dt
import json
import os
import sys

import holidays
import pycountry

YEARS = [2026, 2027, 2028]
OUT = os.path.join(os.path.dirname(__file__), "..", "data.js")
sys.path.insert(0, os.environ.get("HG_CLI_DIR", "/home/claude/work/lsf/gtm-coding-agent/skills/holiday-guard"))
import holiday_guard as cli  # same short names and moon list as the command line

EXTRA_ALIASES = {"england": "GB", "scotland": "GB", "wales": "GB", "northern ireland": "GB",
                 "uae": "AE", "emirates": "AE", "america": "US", "usa": "US", "uk": "GB"}


def cal_for(code, year):
    try:
        return holidays.country_holidays(code, years=[year], language="en_US")
    except Exception:
        return holidays.country_holidays(code, years=[year])


def weekend_days(cal, year):
    """Weekday numbers (Mon=0) that the package treats as weekend, checked across the year."""
    d = dt.date(year, 1, 1)
    seen = {}
    while d.year == year:
        seen.setdefault(d.weekday(), set()).add(bool(cal.is_weekend(d)))
        d += dt.timedelta(days=1)
    mixed = [k for k, v in seen.items() if len(v) > 1]
    if mixed:
        raise ValueError(f"weekend changes inside {year}: weekdays {mixed}")
    return sorted(k for k, v in seen.items() if v == {True})


def main():
    countries, aliases, skipped = {}, {}, []
    for code in sorted(c for c in holidays.list_supported_countries() if len(c) == 2):
        rec = {"h": {}, "w": {}}
        try:
            for y in YEARS:
                cal = cal_for(code, y)
                for d, name in sorted(cal.items()):
                    rec["h"][d.isoformat()] = name
                rec["w"][str(y)] = weekend_days(cal, y)
        except Exception as e:  # leave out a country we cannot read cleanly, and say so
            skipped.append((code, str(e)))
            continue
        c = pycountry.countries.get(alpha_2=code)
        rec["n"] = (getattr(c, "common_name", None) or getattr(c, "name", None) or code) if c else code
        if len(set(map(tuple, rec["w"].values()))) == 1:
            rec["w"] = next(iter(rec["w"].values()))
        countries[code] = rec
        if c:
            for k in (c.name, getattr(c, "common_name", None), getattr(c, "official_name", None)):
                if k:
                    aliases[k.lower()] = code
    aliases.update({k: v for k, v in cli.NAMES.items() if v in countries})
    aliases.update({k: v for k, v in EXTRA_ALIASES.items() if v in countries})
    data = {"years": YEARS, "version": holidays.__version__, "built": dt.date.today().isoformat(),
            "moon": list(cli.MOON_WORDS), "aliases": aliases, "countries": countries}
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("window.HG_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(f"{len(countries)} countries, {os.path.getsize(OUT)//1024} KB; skipped: {skipped}")


if __name__ == "__main__":
    main()
