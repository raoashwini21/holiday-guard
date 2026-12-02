/* Holiday Guard page. Builds everything with textContent, never innerHTML, so nothing typed or
   read from a file can run as code. No network calls, no storage. */
(function () {
  "use strict";
  var core = window.HGCore(window.HG_DATA);
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var DAYFULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var $ = function (id) { return document.getElementById(id); };
  var state = { labels: {}, codes: [], counts: null, dates: [], rows: [], summary: [], selected: 0 };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function img(src, cls) { var i = el("img", cls); i.src = src; i.alt = ""; return i; }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function short(isoDate) {
    var ms = core.parseISO(isoDate), d = new Date(ms);
    return core.DAY[core.weekday(ms)] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3) + " " + d.getUTCFullYear();
  }
  function long(isoDate) {
    var ms = core.parseISO(isoDate), d = new Date(ms);
    return DAYFULL[core.weekday(ms)] + " " + d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
  }
  function shortDM(isoDate) {
    var d = new Date(core.parseISO(isoDate));
    return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()].slice(0, 3);
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  function showProblem(msg) {
    var p = $("problem");
    if (msg) { p.textContent = msg; p.hidden = false; } else { p.textContent = ""; p.hidden = true; }
  }

  function xmasPreset() {
    var ys = core.years, today = new Date(), t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    var pick = null;
    for (var i = 0; i + 1 < ys.length; i++) {
      if (!pick) pick = ys[i];
      if (Date.UTC(ys[i] + 1, 0, 4) >= t) { pick = ys[i]; break; }
    }
    pick = pick || ys[0];
    return [pick + "-12-21", (pick + 1) + "-01-04"];
  }

  // Remember what the person typed ("England", "UAE") so the page says the same thing back.
  function typedLabels(raw) {
    var out = {};
    String(raw || "").replace(/;/g, ",").split(",").forEach(function (part) {
      part = part.trim().replace(/\s+/g, " ");
      var code = core.resolveCountry(part);
      if (!code || out[code] || part.length < 3 || part.length > 14) return;
      out[code] = /^(uae|usa|uk|drc)$/i.test(part) ? part.toUpperCase() : part === part.toLowerCase() ? part.replace(/(^|\s)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }) : part;
    });
    return out;
  }

  function readCountriesField() {
    var r = core.parseCountries($("countries").value);
    if (r.unknown.length) return { error: "I could not match: " + r.unknown.join(", ") + ". Use the country name or a two-letter code like US, GB, IN, DE." };
    if (!r.codes.length) return { error: "Give at least one country." };
    if (r.codes.length > core.LIMITS.countries) return { error: "Please keep it to " + core.LIMITS.countries + " countries or fewer." };
    return { codes: r.codes, labels: typedLabels($("countries").value) };
  }

  function onSubmit(ev) {
    if (ev) ev.preventDefault();
    var c = readCountriesField();
    if (c.error) return showProblem(c.error);
    var d = core.buildDates($("from").value, $("to").value);
    if (d.error) return showProblem(d.error);
    showProblem("");
    state.labels = c.labels;
    run(c.codes, d.dates);
    $("results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function run(codes, dates) {
    state.codes = codes;
    state.dates = dates;
    state.rows = core.check(codes, dates, state.counts);
    state.summary = core.summarise(state.rows, dates, state.counts);
    var first = 0;
    for (var i = 0; i < state.summary.length; i++) if (state.summary[i].skip.length) { first = i; break; }
    state.selected = first;
    $("results").hidden = false;
    $("leadsHead").hidden = !state.counts;
    renderCalendar();
    renderSelected();
    settle(1700);
  }

  /* ---- results ---- */
  function renderCalendar() {
    var box = $("cal"); clear(box);
    var byIso = {};
    state.summary.forEach(function (s, i) { byIso[s.date] = i; });
    var firstMs = state.dates[0], lastMs = state.dates[state.dates.length - 1];
    var a = new Date(firstMs), z = new Date(lastMs);
    var y = a.getUTCFullYear(), m = a.getUTCMonth();
    while (y < z.getUTCFullYear() || (y === z.getUTCFullYear() && m <= z.getUTCMonth())) {
      var month = el("div", "month");
      month.appendChild(el("h3", null, MONTHS[m] + " " + y));
      var grid = el("div", "grid");
      core.DAY.forEach(function (n) { grid.appendChild(el("span", "dow", n.slice(0, 2))); });
      var lead = core.weekday(Date.UTC(y, m, 1));
      for (var k = 0; k < lead; k++) grid.appendChild(el("span", "blank"));
      var len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      for (var day = 1; day <= len; day++) {
        var ms = Date.UTC(y, m, day), key = core.iso(ms);
        if (!Object.prototype.hasOwnProperty.call(byIso, key)) { grid.appendChild(el("span", "blank")); continue; }
        grid.appendChild(dayButton(byIso[key], day));
      }
      month.appendChild(grid);
      box.appendChild(month);
      m++; if (m > 11) { m = 0; y++; }
    }
  }

  var TILE = { ok: "assets/door-clear.webp", part: "assets/door-part.webp", off: "assets/door-off.webp" };
  function dayButton(i, dayNum) {
    var s = state.summary[i], total = state.codes.length, skip = s.skip.length;
    var kind = skip === 0 ? "ok" : (skip === total ? "off" : "part");
    var cap = kind === "ok" ? "clear" : (kind === "off" ? (total === 1 ? "off" : "all off") : skip + " off");
    var b = el("button", "day " + kind);
    b.type = "button";
    b.dataset.i = String(i);
    b.appendChild(img(TILE[kind], "tile"));
    b.appendChild(el("span", "num", String(dayNum)));
    b.appendChild(el("span", "cap", cap));
    b.setAttribute("aria-label", short(s.date) + ": " + plural(total - skip, "country", "countries") + " clear, " + skip + " off");
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", function () { state.selected = i; renderSelected(); settle(700); });
    return b;
  }

  function nameList(codes) { return codes.map(core.countryName).join(", "); }

  // Short names for the small space inside the globe.
  var SHORT = { US: "USA", GB: "UK", AE: "UAE", SA: "Saudi", ZA: "S. Africa", NZ: "NZ", KR: "S. Korea", CZ: "Czechia",
    CD: "DR Congo", CG: "Congo", DO: "Dominican Rep.", BA: "Bosnia", MK: "N. Macedonia", PS: "Palestine", TW: "Taiwan", HK: "Hong Kong", RU: "Russia", VN: "Vietnam", TR: "Turkey" };
  function faceName(code) {
    if (state.labels[code]) return state.labels[code];
    if (SHORT[code]) return SHORT[code];
    var n = core.countryName(code);
    return n.length <= 12 ? n : code;
  }
  function codeList(codes, total) {
    if (codes.length === total) return total === 1 ? faceName(codes[0]) : "all " + total;
    var shown = codes.slice(0, 3).map(faceName).join(", ");
    return codes.length > 3 ? shown + " +" + (codes.length - 3) : shown;
  }

  // Skipped countries grouped by the day they are back, e.g. "Germany, Brazil (28 Dec); Saudi (27 Dec)".
  // Shows 3 countries, then "+N more" (the table has the rest).
  function skipList(s) {
    var back = {};
    state.rows.forEach(function (r) { if (r.date === s.date) back[r.country] = r.next_clear || ""; });
    var groups = [], byDate = {};
    s.skip.slice(0, 3).forEach(function (code) {
      var d = back[code];
      if (!(d in byDate)) { byDate[d] = { date: d, names: [] }; groups.push(byDate[d]); }
      byDate[d].names.push(faceName(code));
    });
    var text = groups.map(function (g) {
      return g.names.join(", ") + (g.date ? " (" + shortDM(g.date).replace(" ", "\u00a0") + ")" : "");
    }).join("; ");
    return s.skip.length > 3 ? text + " +" + (s.skip.length - 3) + " more" : text;
  }

  function setGuard(s, total) {
    var pose = s.skip.length === 0 ? "send" : (s.clear.length === 0 ? "skip" : "idle");
    var g = $("guard"), alt = { send: "The snowman guard gives a thumbs up", skip: "The snowman guard holds up a stop hand", idle: "A snowman guard holding a lantern" };
    if (g.dataset.pose === pose) return;
    g.dataset.pose = pose; g.src = "assets/guard-" + pose + ".webp"; g.alt = alt[pose];
    g.classList.remove("pop"); void g.offsetWidth; g.classList.add("pop");
  }

  function renderFace() {
    var s = state.summary[state.selected], total = state.codes.length;
    $("faceDate").textContent = short(s.date);
    $("rowSend").hidden = s.clear.length === 0;
    $("rowSkip").hidden = s.skip.length === 0;
    $("faceSend").textContent = "Send: " + codeList(s.clear, total);
    $("faceSkip").textContent = "Skip: " + (total > 1 ? skipList(s) : codeList(s.skip, total));
    setGuard(s, total);
    var note = "";
    if (total === 1 && s.skip.length) {
      var r = state.rows.filter(function (x) { return x.date === s.date; })[0];
      note = (r.state === "weekend" ? "Weekend" : r.why) + (r.next_clear ? ". Next clear: " + shortDM(r.next_clear) : "");
    }
    var leadsLine = state.counts ? (plural(s.leads_clear, "lead", "leads") + " clear, " + s.leads_blocked + " off") : "";
    $("faceNote").textContent = note || leadsLine;
  }

  // Shake the globe; the answer shows once it has settled.
  function settle(ms) {
    var face = $("face");
    face.classList.add("hide");
    window.HGFX.shake(function () { renderFace(); face.classList.remove("hide"); }, ms);
  }

  function renderSelected() {
    var s = state.summary[state.selected];
    var btns = $("cal").querySelectorAll(".day");
    Array.prototype.forEach.call(btns, function (b) {
      b.setAttribute("aria-pressed", b.dataset.i === String(state.selected) ? "true" : "false");
    });
    $("detailTitle").textContent = long(s.date);
    var body = $("detailBody"); clear(body);
    var rows = state.rows.filter(function (r) { return r.date === s.date; });
    rows.sort(function (p, q) { return (p.state === "clear") - (q.state === "clear"); });
    rows.forEach(function (r) {
      var tr = el("tr", r.state === "clear" ? "row-ok" : "row-off");
      var c1 = el("th", null, state.labels[r.country] || core.countryName(r.country)); c1.scope = "row";
      c1.appendChild(el("span", "code", " " + r.country));
      var c2 = el("td", "verdict"); c2.dataset.label = "Verdict"; c2.appendChild(img(r.state === "clear" ? "assets/clear.webp" : "assets/skip.webp", "stamp"));
      c2.appendChild(el("span", null, r.state === "clear" ? "Send" : "Skip"));
      var c3 = el("td"); c3.dataset.label = "Why";
      if (r.state === "clear") c3.textContent = "Not a holiday or weekend";
      else {
        c3.appendChild(el("span", null, r.why + (r.state === "holiday" && r.weekend ? " (also a weekend)" : "")));
        if (r.moon) {
          var mo = el("span", "moon");
          mo.appendChild(img("assets/moon.webp", "stamp small"));
          mo.appendChild(el("span", null, "Date depends on the moon. Confirm locally."));
          c3.appendChild(mo);
        }
      }
      var c4 = el("td", null, r.state === "clear" ? "" : (r.next_clear ? short(r.next_clear) : "Past the data on this page")); c4.dataset.label = "Next clear day";
      tr.appendChild(c1); tr.appendChild(c2); tr.appendChild(c3); tr.appendChild(c4);
      if (state.counts) { var c5 = el("td", "num", r.leads === null ? "" : String(r.leads)); c5.dataset.label = "Your leads"; tr.appendChild(c5); }
      body.appendChild(tr);
    });
  }

  /* ---- CSV ---- */
  function onFile() {
    var input = $("file"), f = input.files && input.files[0], st = $("fileStatus");
    state.counts = null; st.textContent = "";
    if (!f) return;
    if (f.size > core.LIMITS.csvBytes) { st.textContent = "That file is bigger than 5 MB. Use a smaller one."; input.value = ""; return; }
    var reader = new FileReader();
    reader.onerror = function () { st.textContent = "Could not read that file."; input.value = ""; };
    reader.onload = function () {
      var r = core.readLeads(String(reader.result));
      if (r.error) { st.textContent = r.error; input.value = ""; return; }
      state.counts = r.counts;
      var codes = Object.keys(r.counts).sort(function (a, b) { return r.counts[b] - r.counts[a]; });
      var kept = codes.slice(0, core.LIMITS.countries);
      $("countries").value = kept.join(", ");
      st.textContent = "Read " + r.total + " rows. " + (r.total - r.unknown) + " matched " + plural(codes.length, "country", "countries") +
        (r.unknown ? ", " + r.unknown + " could not be matched" : "") +
        (codes.length > kept.length ? ". Showing the top " + kept.length + "." : ".") + " Press Check.";
    };
    reader.readAsText(f);
  }

  /* ---- start ---- */
  function init() {
    var ys = core.years;
    $("from").min = $("to").min = ys[0] + "-01-01";
    $("from").max = $("to").max = ys[ys.length - 1] + "-12-31";
    $("dataLine").textContent = "Holiday data for " + ys[0] + " to " + ys[ys.length - 1] + " (python-holidays " + core.version + ").";
    var p = xmasPreset();
    $("from").value = p[0]; $("to").value = p[1];
    $("countries").value = "United States";
    $("form").addEventListener("submit", onSubmit);
    $("file").addEventListener("change", onFile);
    var c = readCountriesField(), d = core.buildDates($("from").value, $("to").value);
    if (!c.error && !d.error) { state.labels = c.labels; run(c.codes, d.dates); }
  }
  init();
})();
