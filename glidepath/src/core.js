/* core.js: clock, dates, bank holidays, and where the sun and moon really are. */
(GP => {
  const DAY = 864e5, pad = n => String(n).padStart(2, '0'), rad = Math.PI / 180;
  const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const LONGD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const LONGM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* All dates in the data are local: 'YYYY-MM-DD' for days, 'YYYY-MM-DDTHH:MM' for times. Never toISOString. */
  const now = () => new Date();
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const isoTime = d => iso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const parse = s => { const [a, t] = String(s).split('T'), [y, m, d] = a.split('-').map(Number), [h, i] = (t || '0:0').split(':').map(Number); return new Date(y, m - 1, d, h || 0, i || 0); };
  const isDay = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; return iso(parse(s)) === s; };
  const today = () => iso(now());
  const utc = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const diff = (a, b) => Math.round((utc(b) - utc(a)) / DAY);               // whole days from a to b
  const add = (s, n) => { const d = parse(s.slice(0, 10)); d.setDate(d.getDate() + n); return iso(d); };
  const dow = s => parse(s.slice(0, 10)).getDay();
  const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };    // '09:30' -> 570
  const clockOf = n => { n = Math.round(n); return pad(Math.floor(n / 60)) + ':' + pad(n % 60); };
  const minsOf = d => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

  /* England and Wales bank holidays, worked out for any year, with weekend substitutes. */
  const holidayCache = {};
  function holidays(y) {
    if (holidayCache[y]) return holidayCache[y];
    const a = y % 19, b = y / 100 | 0, c = y % 100, d = b >> 2, e = b % 4, g = (8 * b + 13) / 25 | 0, h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451 | 0;
    const em = (h + l - 7 * m + 114) / 31 | 0, ed = (h + l - 7 * m + 114) % 31 + 1, easter = y + '-' + pad(em) + '-' + pad(ed), o = {};
    const mon = (mo, last) => { let s = y + '-' + pad(mo) + '-' + (last ? '31' : '01'); while (dow(s) !== 1) s = add(s, last ? -1 : 1); return s; };
    const roll = (s, n) => { while (dow(s) === 0 || dow(s) === 6 || o[s]) s = add(s, 1); o[s] = n; };
    roll(y + '-01-01', 'New Year’s Day'); o[add(easter, -2)] = 'Good Friday'; o[add(easter, 1)] = 'Easter Monday';
    o[mon(5)] = 'Early May bank holiday'; o[mon(5, 1)] = 'Spring bank holiday'; o[mon(8, 1)] = 'Summer bank holiday';
    roll(y + '-12-25', 'Christmas Day'); roll(y + '-12-26', 'Boxing Day');
    return holidayCache[y] = o;
  }
  const SETTINGS = { start: '09:00', end: '17:30', lunch: '12:30', lunchMins: 45, days: [1, 2, 3, 4, 5], holidays: true, off: [], focus: 60, sound: true, calm: null, signoff: '' };
  const holiday = (s, set) => set.off.includes(s) ? 'Day off' : set.holidays && holidays(+s.slice(0, 4))[s] || '';
  const workday = (s, set) => set.days.includes(dow(s)) && !holiday(s, set);
  const nextWork = (s, set, n = 1) => { let g = 0; while (n && g++ < 800) { s = add(s, 1); if (workday(s, set)) n--; } return s; };
  const workdaysTo = (a, b, set) => { if (b < a) return -workdaysTo(b, a, set); let n = 0, g = 0; while (a < b && g++ < 1500) { a = add(a, 1); if (workday(a, set)) n++; } return n; };

  /* Words for people. */
  const day = s => `${D[dow(s)]} ${+s.slice(8, 10)} ${M[+s.slice(5, 7) - 1]}${Math.abs(diff(today(), s)) > 300 ? ' ' + s.slice(0, 4) : ''}`;      // far enough off to need its year
  const longDay = s => `${LONGD[dow(s)]} ${+s.slice(8, 10)} ${LONGM[+s.slice(5, 7) - 1]}`;
  const rel = (s, t = today()) => { const n = diff(t, s); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : n < 7 ? LONGD[dow(s)] : day(s); };
  const mins = n => { n = Math.round(n); if (n < 60) return `${n} min`; const h = n / 60 | 0, m = n % 60; return m ? `${h} h ${m}` : `${h} h`; };
  const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  /* The sky outside. Position comes from the time zone, since pages like this can't ask for a location. */
  const PLACES = { 'Europe/London': [51.5, -.1], 'Europe/Dublin': [53.3, -6.3], 'Europe/Paris': [48.9, 2.4], 'Europe/Berlin': [52.5, 13.4], 'Europe/Madrid': [40.4, -3.7], 'Europe/Amsterdam': [52.4, 4.9], 'Europe/Rome': [41.9, 12.5], 'Europe/Lisbon': [38.7, -9.1], 'Europe/Stockholm': [59.3, 18.1], 'America/New_York': [40.7, -74], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105], 'America/Los_Angeles': [34, -118.2], 'Asia/Dubai': [25.2, 55.3], 'Asia/Kolkata': [19, 72.8], 'Asia/Singapore': [1.3, 103.8], 'Asia/Tokyo': [35.7, 139.7], 'Australia/Sydney': [-33.9, 151.2] };
  const place = () => { let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {} return PLACES[z] || [45, -new Date(now().getFullYear(), 0, 1).getTimezoneOffset() / 4]; };
  function sun(date, [lat, lon] = place()) {
    const n = date.getTime() / DAY + 2440587.5 - 2451545, g = (357.529 + .98560028 * n) * rad, q = 280.459 + .98564736 * n, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
    return horizon(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), Math.asin(Math.sin(e) * Math.sin(L)), n, lat, lon);
  }
  function horizon(ra, dec, n, lat, lon) {
    const H = ((280.46062 + 360.98564737 * n + lon) * rad) - ra, p = lat * rad, alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
    return { alt: alt / rad, az: (Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H)) / rad + 360) % 360 };
  }
  function moon(date, [lat, lon] = place()) {
    const n = date.getTime() / DAY + 2440587.5 - 2451545, L = (218.316 + 13.176396 * n) * rad, a = (134.963 + 13.064993 * n) * rad, f = (93.272 + 13.22935 * n) * rad;
    const l = L + 6.289 * rad * Math.sin(a), b = 5.128 * rad * Math.sin(f), e = 23.439 * rad, ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
    const phase = (((n - 5.597661) / 29.530588853) % 1 + 1) % 1;             // 0 new, .5 full
    return { ...horizon(ra, dec, n, lat, lon), phase, lit: (1 - Math.cos(phase * 2 * Math.PI)) / 2 };
  }

  GP.core = { DAY, D, M, LONGD, LONGM, pad, now, iso, isoTime, parse, isDay, today, diff, add, dow, hm, clockOf, minsOf, holidays, holiday, workday, nextWork, workdaysTo, SETTINGS, day, longDay, rel, mins, count, esc, clamp, mix, smooth, place, sun, moon };
})(globalThis.GP ??= {});
