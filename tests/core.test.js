// Run: node --test tests/
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "data.js"), "utf8"), ctx);
const core = require("../core.js")(ctx.window.HG_DATA);
const day = (s) => core.parseISO(s);

test("country names, codes and odd input", () => {
  assert.equal(core.resolveCountry("UK"), "GB");
  assert.equal(core.resolveCountry(" united   states "), "US");
  assert.equal(core.resolveCountry("in"), "IN");
  assert.equal(core.resolveCountry("Germany"), "DE");
  assert.equal(core.resolveCountry("Atlantis"), null);
  assert.equal(core.resolveCountry("<img src=x onerror=alert(1)>"), null);
  assert.equal(core.resolveCountry("constructor"), null);
  assert.equal(core.resolveCountry("__proto__"), null);
  assert.equal(core.resolveCountry("x".repeat(500)), null);
});
test("parseCountries keeps order, drops repeats, reports unknowns", () => {
  const r = core.parseCountries("US, uk; India, us, Narnia,, ");
  assert.deepEqual(r.codes, ["US", "GB", "IN"]);
  assert.deepEqual(r.unknown, ["Narnia"]);
});
test("dates: bad, reversed, too long, outside data", () => {
  assert.ok(core.buildDates("nope", "2026-12-25").error);
  assert.ok(core.buildDates("2026-02-30", "2026-03-02").error);
  assert.ok(core.buildDates("2026-12-26", "2026-12-25").error);
  assert.ok(core.buildDates("2026-01-01", "2026-12-31").error);
  assert.ok(core.buildDates("2020-01-01", "2020-01-02").error);
  assert.equal(core.buildDates("2026-12-24", "2026-12-26").dates.length, 3);
});
test("verdicts: US Christmas, UK substitute Boxing Day, Saudi Friday, UAE Friday", () => {
  assert.equal(core.status("US", day("2026-12-25")).state, "holiday");
  const gb = core.status("GB", day("2026-12-28"));
  assert.equal(gb.state, "holiday"); assert.match(gb.why, /Boxing Day/);
  assert.equal(core.status("SA", day("2026-12-18")).state, "weekend");
  assert.equal(core.status("AE", day("2026-12-18")).state, "clear");
  assert.equal(core.status("AE", day("2026-12-26")).state, "weekend");
});
test("moon flag and next clear day", () => {
  assert.equal(core.status("IN", day("2026-11-08")).moon, true);
  assert.equal(core.status("US", day("2026-12-25")).moon, false);
  assert.equal(core.nextClear("US", day("2026-12-25")), "2026-12-28");
  assert.equal(core.nextClear("GB", day("2026-12-25")), "2026-12-29");
});
test("CSV reads only the country column and counts", () => {
  const csv = 'name,email,Country,note\n"Doe, Jane",jane@example.com,United States,x\nBob,bob@example.com,uk,y\nAmy,amy@example.com,US,z\nZed,z@example.com,Narnia,w\n';
  const r = core.readLeads(csv);
  assert.deepEqual(r.counts, { US: 2, GB: 1 });
  assert.equal(r.unknown, 1); assert.equal(r.total, 4);
  assert.ok(!JSON.stringify(r).includes("example.com"));
});
test("CSV problems", () => {
  assert.ok(core.readLeads("").error);
  assert.ok(core.readLeads("name,email\na,b\n").error);
  assert.ok(core.readLeads("country\n").error);
  assert.ok(core.readLeads("country\nNarnia\n").error);
});
test("check + summarise with lead counts", () => {
  const d = core.buildDates("2026-12-25", "2026-12-25").dates;
  const rows = core.check(["US", "GB", "AE"], d, { US: 5, GB: 3 });
  const s = core.summarise(rows, d, { US: 5, GB: 3 })[0];
  assert.deepEqual(s.skip, ["US", "GB"]); assert.deepEqual(s.clear, ["AE"]);
  assert.equal(s.leads_blocked, 8); assert.equal(s.leads_clear, 0);
});
