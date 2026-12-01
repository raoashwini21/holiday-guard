// Prints the page logic's answers as JSON so the Python test can compare with the command line.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "data.js"), "utf8"), ctx);
const make = require("../core.js");
const core = make(ctx.window.HG_DATA);
const [codes, start, end] = process.argv.slice(2);
const d = core.buildDates(start, end);
if (d.error) { console.log(JSON.stringify({ error: d.error })); process.exit(0); }
console.log(JSON.stringify(core.check(codes.split(","), d.dates, null)));
