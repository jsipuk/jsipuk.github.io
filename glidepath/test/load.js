// Loads the page's own scripts into Node, with a clock you can set: require('./load')('2027-01-04T09:45')
const fs = require('fs'), path = require('path'), Real = Date;
module.exports = (at, files = ['core', 'model', 'sample', 'io']) => {
  let fixed = at ? new Real(at).getTime() : null;
  globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(fixed ?? Real.now()); } static now() { return fixed ?? Real.now(); } };
  globalThis.GP = {}; for (const f of files) { const p = path.join(__dirname, '../src', f + '.js'); if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, 'utf8')); }
  GP.setClock = s => { fixed = new Real(s).getTime(); }; return GP;
};
