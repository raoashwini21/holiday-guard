/* Holiday Guard: the checking logic. No page code in here, no network, no storage.
   Used by app.js in the browser and by the tests in Node. */
(function (root) {
  "use strict";

  var DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var LIMITS = { days: 92, countries: 40, csvBytes: 5 * 1024 * 1024, csvRows: 200000, csvCountries: 200 };
  var CSV_HEADERS = ["country", "country_code", "country code", "location country", "countrycode"];
  var DAY_MS = 86400000;

  function parseISO(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return null;
    var p = s.trim().split("-").map(Number);
    var ms = Date.UTC(p[0], p[1] - 1, p[2]);
    var d = new Date(ms);
    if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) return null;
    return ms;
  }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function weekday(ms) { return (new Date(ms).getUTCDay() + 6) % 7; } // Monday = 0, like Python

  function make(data) {
    var years = data.years;
    var firstMs = Date.UTC(years[0], 0, 1);
    var lastMs = Date.UTC(years[years.length - 1], 11, 31);

    function has(code) { return Object.prototype.hasOwnProperty.call(data.countries, code); }
    function owns(obj, k) { return Object.prototype.hasOwnProperty.call(obj, k); }

    function resolveCountry(text) {
      if (typeof text !== "string") return null;
      var key = text.trim().toLowerCase().replace(/\s+/g, " ");
      if (!key || key.length > 80) return null;
      if (owns(data.aliases, key)) return data.aliases[key];
      if (/^[a-z]{2}$/.test(key) && has(key.toUpperCase())) return key.toUpperCase();
      return null;
    }

    function parseCountries(raw) {
      var codes = [], unknown = [];
      String(raw || "").replace(/;/g, ",").split(",").forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var c = resolveCountry(part);
        if (c === null) unknown.push(part.slice(0, 40));
        else if (codes.indexOf(c) < 0) codes.push(c);
      });
      return { codes: codes, unknown: unknown };
    }

    function buildDates(startText, endText) {
      var a = parseISO(startText), b = parseISO(endText);
      if (a === null || b === null) return { error: "Pick a start date and an end date." };
      if (b < a) return { error: "The end date is before the start date." };
      var n = Math.round((b - a) / DAY_MS) + 1;
      if (n > LIMITS.days) return { error: "That range is longer than " + LIMITS.days + " days. Pick a shorter one." };
      if (a < firstMs || b > lastMs) {
        return { error: "This page has holiday data for " + years[0] + " to " + years[years.length - 1] + " only. Pick dates in that window." };
      }
      var out = [];
      for (var i = 0; i < n; i++) out.push(a + i * DAY_MS);
      return { dates: out };
    }

    function weekendOf(code, ms) {
      var w = data.countries[code].w;
      if (Array.isArray(w)) return w;
      return w[String(new Date(ms).getUTCFullYear())] || [];
    }
    function isWeekend(code, ms) { return weekendOf(code, ms).indexOf(weekday(ms)) >= 0; }
    function holidayName(code, ms) {
      var h = data.countries[code].h, k = iso(ms);
      return owns(h, k) ? h[k] : "";
    }
    function isMoon(name) {
      var low = name.toLowerCase();
      return data.moon.some(function (w) { return low.indexOf(w) >= 0; });
    }

    function status(code, ms) {
      var name = holidayName(code, ms), weekend = isWeekend(code, ms);
      if (name) return { state: "holiday", why: name, moon: isMoon(name), weekend: weekend };
      if (weekend) return { state: "weekend", why: "Weekend in this country", moon: false, weekend: true };
      return { state: "clear", why: "", moon: false, weekend: false };
    }

    function nextClear(code, ms) {
      var d = ms;
      for (var i = 0; i < 14; i++) {
        d += DAY_MS;
        if (d > lastMs) return null; // past the data we hold: do not guess
        if (!holidayName(code, d) && !isWeekend(code, d)) return iso(d);
      }
      return null;
    }

    function check(codes, dates, counts) {
      var rows = [];
      dates.forEach(function (ms) {
        codes.forEach(function (c) {
          var s = status(c, ms);
          s.country = c;
          s.date = iso(ms);
          s.weekday = DAY[weekday(ms)];
          s.leads = counts && owns(counts, c) ? counts[c] : null;
          if (s.state !== "clear") s.next_clear = nextClear(c, ms);
          rows.push(s);
        });
      });
      return rows;
    }

    function summarise(rows, dates, counts) {
      return dates.map(function (ms) {
        var day = iso(ms);
        var dayRows = rows.filter(function (r) { return r.date === day; });
        var clear = dayRows.filter(function (r) { return r.state === "clear"; });
        var skip = dayRows.filter(function (r) { return r.state !== "clear"; });
        var e = { date: day, weekday: DAY[weekday(ms)],
          clear: clear.map(function (r) { return r.country; }),
          skip: skip.map(function (r) { return r.country; }) };
        if (counts) {
          var sum = function (list) { return list.reduce(function (t, r) { return t + (counts[r.country] || 0); }, 0); };
          e.leads_clear = sum(clear);
          e.leads_blocked = sum(skip);
        }
        return e;
      });
    }

    function countryName(code) { return data.countries[code].n; }

    /* ---- CSV: read the header, find the country column, count that column only. ---- */
    function splitCsvLine(line) {
      var out = [], cur = "", q = false;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i];
        if (q) {
          if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
          else cur += ch;
        } else if (ch === '"') q = true;
        else if (ch === ",") { out.push(cur); cur = ""; }
        else cur += ch;
      }
      out.push(cur);
      return out;
    }

    function readLeads(text) {
      if (typeof text !== "string" || !text.trim()) return { error: "The file is empty." };
      if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
      var lines = text.split(/\r\n|\n|\r/);
      var headers = splitCsvLine(lines[0]).map(function (h) { return h.trim().toLowerCase(); });
      var col = -1;
      for (var i = 0; i < headers.length && col < 0; i++) if (CSV_HEADERS.indexOf(headers[i]) >= 0) col = i;
      if (col < 0) return { error: "Could not find a country column. Name the column 'country' (or country_code)." };
      var counts = {}, unknown = 0, total = 0;
      for (var r = 1; r < lines.length; r++) {
        if (!lines[r].trim()) continue;
        if (++total > LIMITS.csvRows) return { error: "That file has more than " + LIMITS.csvRows + " rows. Use a smaller one." };
        var cell = splitCsvLine(lines[r])[col]; // only this one cell is ever looked at
        var code = cell ? resolveCountry(cell) : null;
        if (code) counts[code] = (counts[code] || 0) + 1; else unknown++;
      }
      if (total === 0) return { error: "The file has no rows under the header." };
      if (Object.keys(counts).length === 0) return { error: "No row had a country I could match." };
      return { counts: counts, unknown: unknown, total: total };
    }

    return { DAY: DAY, LIMITS: LIMITS, years: years, version: data.version,
      parseISO: parseISO, iso: iso, weekday: weekday,
      resolveCountry: resolveCountry, parseCountries: parseCountries, buildDates: buildDates,
      status: status, nextClear: nextClear, check: check, summarise: summarise,
      countryName: countryName, readLeads: readLeads, splitCsvLine: splitCsvLine };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = make;
  else root.HGCore = make;
})(typeof window !== "undefined" ? window : globalThis);
