/* links.js: Glidepath's side of your Claude connectors. The page calls them directly, as you, so it costs no credits.
   Nothing here sends anything a customer or a manager would see: emails are left as drafts, and a Slack message goes only when
   you press send. Google's tools are called by their published argument names. Everyone else's are fitted at the time: the page
   reads the tool's own description and fills in what it recognises, and if it can't, the button isn't there.
   The made-up week uses pretend.js instead, so it never touches a real account. No screen code. */
(GP => {
  const C = GP.core, M = GP.model, st = GP.store, R = GP.reader, lc = s => String(s ?? '').toLowerCase(), squash = s => String(s ?? '').replace(/\s+/g, ' ').trim(), norm = s => lc(s).replace(/[^a-z0-9]/g, ''), fail = (code, message = '') => Object.assign(new Error(message || code), { code });
  const S = () => st.S, x = () => M.ext(S()), set = () => M.settings(S());

  /* ---------- who's who ---------- */
  /* is: how to spot the connector by its name. does: what you get. try: a harmless read that makes Claude ask your permission. */
  const KIND = {
    calendar: { name: 'Google Calendar', is: /google.?calendar/i, does: 'Keeps your meetings in step, and puts your plan in the diary when you ask.', try: ['list_events', { pageSize: 1 }] },
    mail: { name: 'Gmail', is: /gmail/i, does: 'Spots replies, things you promised and questions you haven’t answered. Writes drafts.', try: ['search_threads', { query: 'in:inbox', pageSize: 1 }] },
    teams: { name: 'Microsoft 365', is: /microsoft.?365|\bteams\b/i, does: 'Reads a Teams transcript and pulls out the next steps.', try: ['get_me', {}] },
    slack: { name: 'Slack', is: /slack/i, does: 'Sends a chaser once you’ve read it, and spots replies.', try: ['slack_read_user_profile', {}] },
    crm: { name: 'Salesforce', is: /salesforce/i, does: 'Shows the stage and close date, and writes your next step.', try: ['getUserInfo', {}] },
    rfp: { name: 'Loopio', is: /loopio/i, does: 'Finds past answers, and shows how much of an RFP is done.', try: ['list_projects', {}] },
    jira: { name: 'Jira', is: /atlassian|jira/i, does: 'Tells you when a ticket you’re waiting on is done.', try: ['getAccessibleAtlassianResources', {}] },
    content: { name: 'Highspot', is: /highspot/i, does: 'Answers questions from your sales content.', try: ['search_content', { query: 'overview' }] },
    rivals: { name: 'Crayon', is: /crayon/i, does: 'Answers questions about competitors.', try: null },
    drive: { name: 'Google Drive', is: /google.?drive/i, does: 'Finds the latest files for a customer.', try: ['search_files', { pageSize: 1 }] },
    zoom: { name: 'Zoom', is: /zoom/i, does: 'Reads the summary of a Zoom you hosted.', try: ['search_meetings', {}] }
  };
  const L = GP.links = { KIND, servers: [], news: [], at: null, busy: false, trouble: {}, deals: {}, jira: {}, heard: {}, ready: false, lost: false, writing: 0 };

  /* ---------- plumbing ---------- */
  let real = null, asked = null; const pretending = () => st.mode === 'sample';
  const source = async () => pretending() ? GP.pretend : real || (real = await (asked ||= Promise.resolve(window.claude?.use?.('mcp')).catch(() => null)));
  /* Nothing waits for ever. */
  const within = (p, ms, code) => { let t; return Promise.race([p, new Promise((r, no) => { t = setTimeout(() => no(fail(code)), ms); })]).finally(() => clearTimeout(t)); };
  async function look() {
    const mode = st.mode; let list = null; try { const m = await within(source(), 9e4, 'slow'); list = m ? (await within(m.listTools(), 3e4, 'slow'))?.servers?.filter(s => s.kind !== 'artifact') || [] : []; } catch { } if (st.mode !== mode) return look(); L.lost = !list; if (list) L.servers = list; L.ready = true;
  }
  const options = kind => L.servers.filter(s => KIND[kind].is.test(s.server)), serverOf = kind => { const mine = set().links?.[kind], all = options(kind); return typeof mine === 'string' && !pretending() ? all.find(s => s.server === mine) : all.find(s => s.server === mine) || all.find(s => s.tools?.length) || all[0]; };      // the one you turned on, and never another with a similar name
  const choices = kind => options(kind).filter(s => s.tools?.length);
  const on = kind => pretending() ? L.servers.length > 0 && set().links?.[kind] !== false : typeof set().links?.[kind] === 'string' && !!serverOf(kind), has = (kind, ...tools) => { const s = serverOf(kind); return tools.find(t => s?.tools?.some(q => q.name === t)); };
  const can = (kind, ...tools) => { const t = on(kind) && has(kind, ...tools); return !!t && !stuck.has(kind + t); };
  const stuck = new Set(), schemas = new Map(), wait = ms => new Promise(r => setTimeout(r, ms));

  /* Made-up answers must never land in your own data, nor yours in the made-up week: if you've switched since asking, the answer is thrown away. */
  const SURE = /^(?:tool_error|not_in_manifest|not_granted|declined|consent_required|approval_required|needs_reauth|server_not_connected|server_not_found|selection_required|blocked_by_policy|rate_limited|capability_\w+|self_only|no_fit|cancelled)$/;
  async function call(kind, tool, input, o = {}) {
    const mode = st.mode, still = () => { if (st.mode !== mode || !o.trying && !on(kind)) throw fail('cancelled'); }, name = KIND[kind].name, m = await within(source(), 9e4, 'slow'), s = o.server || serverOf(kind); still(); if (!m || !s) throw fail('server_not_connected'); let late = false;
    if (o.write) L.writing++;
    try { const ask = m.callTool(s.server, tool, input, o.write ? { cache: false } : { cache: { staleTime: o.fresh ? 0 : o.stale ?? 12e4, gcTime: 6e5, ...(o.fresh ? { refresh: true } : {}) } }); ask.then(() => { if (late && !o.write) { last = 0; refresh(); } }, () => { }); const r = await within(ask, o.trying ? 18e4 : o.write ? 6e4 : 4e4, 'slow'); if (!o.write) still(); delete L.trouble[kind]; return r; }
    catch (e) { if (!o.write) still(); let code = e?.code || 'upstream_error'; late = code === 'slow'; if (o.write && !SURE.test(code)) code = 'unsure'; if (!o.write && !o.again && e?.retryable) { await wait(1200); return call(kind, tool, input, { ...o, again: true }); } if (code !== 'tool_error' && code !== 'cancelled') L.trouble[kind] = code; throw Object.assign(fail(code, e?.message), { kind, tool, name, result: e?.result }); }      // a write is never tried twice: it may have worked
    finally { if (o.write) L.writing--; }
  }
  /* Other people's argument names. A slot is what we mean; the list is what they might call it. */
  const SAME = {
    query: ['query', 'q', 'keywords', 'search', 'searchquery', 'searchterm', 'searchtext', 'term', 'question', 'prompt', 'text', 'input', 'soql', 'jql'], text: ['text', 'message', 'content', 'body', 'messagetext', 'markdown', 'markdowntext'], channel: ['channelid', 'channel', 'conversationid', 'conversation', 'recipient', 'userid'], limit: ['limit', 'pagesize', 'maxresults', 'count', 'perpage', 'top', 'size', 'numresults'],
    object: ['sobjectname', 'sobject', 'objectname', 'objectapiname', 'sobjecttype', 'objecttype', 'sobjectapiname', 'apiname', 'type'], id: ['recordid', 'id', 'sobjectid', 'objectid', 'issueidorkey', 'issuekey', 'issueid', 'projectid', 'meetingid', 'key'], fields: ['body', 'fields', 'record', 'data', 'values', 'fieldvalues', 'recorddata', 'attributes', 'updates', 'sobjectdata'], cloud: ['cloudid', 'site', 'siteid'], from: ['from', 'startdate', 'start', 'startdatetime', 'afterdatetime', 'after'], to: ['to', 'enddate', 'end', 'enddatetime', 'beforedatetime', 'before'], name: ['name', 'title', 'query', 'search', 'q', 'filter', 'searchterm'], uri: ['uri', 'url', 'resourceuri'], job: ['jobid', 'id', 'taskid', 'requestid', 'answerid', 'generationid', 'key']
  };
  const shape = (p = {}, v) => { const t = [].concat(p.type || p.anyOf?.map(q => q.type) || p.oneOf?.map(q => q.type) || []); if (t.includes('array') && !Array.isArray(v) && !t.includes('string')) return [v]; if (t.includes('string') && typeof v !== 'string' && !t.includes(typeof v)) return typeof v === 'object' ? JSON.stringify(v) : String(v); if ((t.includes('integer') || t.includes('number')) && typeof v === 'string') return +v; return v; };
  /* Fill a tool's arguments from what we mean. A slot ending in ? can be left out. Null when it can't be done honestly. */
  function fit(schema, want) {
    const P = schema?.properties, out = {}, used = new Set(); if (!P) return null;
    for (const [slot, v] of Object.entries(want)) { const s = slot.replace('?', ''), k = (SAME[s] || [norm(s)]).map(a => Object.keys(P).find(n => !used.has(n) && norm(n) === a)).find(Boolean); if (k) { used.add(k); if (P[k].enum && !P[k].enum.includes(v)) { if (slot.endsWith('?')) continue; return null; } out[k] = shape(P[k], v); } else if (!slot.endsWith('?')) return null; }
    for (const r of schema.required || []) if (!(r in out)) { if (P[r]?.default !== undefined) out[r] = P[r].default; else if (P[r]?.const !== undefined) out[r] = P[r].const; else if (P[r]?.enum?.length === 1) out[r] = P[r].enum[0]; else return null; } return out;
  }
  async function schema(kind, tool) { const s = serverOf(kind), k = st.mode + s?.server + tool; if (!schemas.has(k)) schemas.set(k, (async () => { const m = await source(), d = await within(m.describeTool(s.server, tool), 3e4, 'slow'); return d?.inputSchema || null; })().catch(() => { schemas.delete(k); return null; })); return schemas.get(k); }
  async function use(kind, tools, want, o = {}) {
    let seen = null; for (const t of [].concat(tools)) { if (!has(kind, t)) continue; seen = t; const sc = await schema(kind, t), a = fit(sc, want); if (a) return call(kind, t, a, o); if (sc) stuck.add(kind + t); }
    throw Object.assign(fail(seen ? 'no_fit' : 'not_in_manifest'), { kind, name: KIND[kind].name });
  }

  /* ---------- making sense of an answer, whatever shape it comes in ---------- */
  const texts = r => (r?.content || []).filter(c => c.type === 'text').map(c => c.text), json = s => { try { return JSON.parse(s); } catch { return undefined; } };
  const data = r => r?.structuredContent ?? (texts(r).length > 1 ? (a => a.every(v => v !== undefined) ? a : undefined)(texts(r).map(json)) : undefined) ?? (typeof r?.payload === 'string' ? json(r.payload) : r?.payload) ?? json(texts(r)[0] ?? '') ?? null;
  const words = r => { const t = texts(r).join('\n'); return t || (typeof r?.payload === 'string' ? r.payload : r?.payload ? JSON.stringify(r.payload) : ''); };
  /* The longest list of things in there. */
  function rows(r) { let best = []; (function dig(v, d) { if (!v || d > 5) return; if (Array.isArray(v)) { const o = v.filter(q => q && typeof q === 'object' && !Array.isArray(q)); if (o.length > best.length) best = o; v.slice(0, 50).forEach(q => dig(q, d + 1)); } else if (typeof v === 'object') Object.values(v).forEach(q => dig(typeof q === 'string' && /^\s*[[{]/.test(q) ? json(q) : q, d + 1)); })(data(r), 0); return best; }
  /* The first value under any of these names, near the top first. */
  function pick(o, ...names) { const want = names.map(norm); let level = [o]; for (let d = 0; d < 4 && level.length; d++) { for (const n of want) for (const q of level) if (q && typeof q === 'object') for (const k of Object.keys(q)) if (norm(k) === n && q[k] != null && q[k] !== '' && typeof q[k] !== 'object') return q[k]; level = level.flatMap(q => q && typeof q === 'object' ? Object.values(q).filter(v => v && typeof v === 'object') : []).slice(0, 200); } return ''; }
  const safeUrl = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : '';

  /* Whatever a tool said went wrong, if a person could read it. */
  function reason(s) { s = squash(s); const o = json((s.match(/[[{][\s\S]*[\]}]/) || [])[0] || ''); if (o) s = squash(pick(o, 'message', 'errormessage', 'description', 'detail', 'error')); s = s.replace(/^(?:mcp )?error(?: code)?\s*:?\s*-?\d*\s*:?\s*/i, '').replace(/^\w*(?:Error|Exception):\s*/, ''); return /[{}<>\\]|\b(?:undefined|null|NaN)\b|^[\w.]+$|\bat \w+\.\w+/.test(s) ? '' : s.slice(0, 140); }
  /* In words, for whatever went wrong. */
  function say(e, what = '') {
    const n = e?.name && e.name !== 'Error' ? e.name : KIND[e?.kind]?.name || 'That'; switch (e?.code) {
      case 'needs_reauth': return `${n} needs you to sign in again. That’s in Claude’s settings, under Connectors.`; case 'server_not_connected': case 'server_not_found': return `${n} isn’t connected here.`; case 'selection_required': return `You have two connectors with that name. Pick one when Claude asks.`; case 'not_in_manifest': return `Claude isn’t letting this page use that part of ${n}. Turn it off and on again in Data, and it’ll ask you.`; case 'declined': return `${n} is still off, because it wasn’t allowed. Turn it on again any time.`; case 'blocked_by_policy': return `Your organisation has that part of ${n} switched off.`;
      case 'approval_required': case 'not_granted': case 'consent_required': return `${n} needs your OK first. Press it again and allow it.`; case 'rate_limited': return `${n} wants a breather. Try again in a minute.`; case 'no_fit': return `${n} does that in a way I don’t recognise, so I’ve left it alone.`; case 'capability_disabled': case 'capability_removed': return 'Connectors are switched off for this page.'; case 'self_only': return 'Only you can do that, from your own copy.'; case 'cancelled': return 'Stopped.';
      case 'tool_error': { const why = reason(words(e.result) || e.message); return why ? `${n} said no: ${why}` : `${n} said no, and didn’t say why in plain English.`; } case 'unsure': return { mail: 'Gmail didn’t answer. Look in your drafts before you try again, in case it’s there.', slack: 'Slack didn’t answer, and it may have gone. Look in Slack before you send it again.', calendar: 'Your calendar didn’t answer. I’ll check what’s in there before I add anything else.', crm: 'Salesforce didn’t answer. Check the next step there before you try again.' }[e.kind] || `${n} didn’t answer, and it may have worked. Check there before you try again.`; case 'odd': return `${n} sent something I couldn’t read, so I’ve left everything as it was.`; default: return `${n} didn’t answer. ${what || 'Try again in a minute.'}`;
    }
  }

  /* ---------- turning one on ---------- */
  async function connect(kind, name) {
    const mode = st.mode, m = await within(source(), 9e4, 'slow').catch(() => null), all = options(kind), s = all.find(q => q.server === name) || all.find(q => q.tools?.length) || all[0], k = KIND[kind], trying = { trying: true, server: s }; if (!m || !s) throw Object.assign(fail('server_not_connected'), { kind, name: k.name });
    if (!pretending()) { try { const p = await window.claude?.use?.('permissions'); await p?.request?.([`mcp:${s.server}`]); } catch { } const safe = looks(kind, s)[0], t = k.try && s.tools?.some(q => q.name === k.try[0]) ? k.try : safe ? [safe, { query: 'overview' }] : null; if (t) { try { await call(kind, t[0], t[1], trying); } catch (e) { if (/not_in_manifest|not_granted|consent|approval_required/.test(e.code)) { delete L.trouble[kind]; e.code = 'declined'; } if (e.code !== 'tool_error') throw e; } } }
    if (st.mode !== mode) throw fail('cancelled'); st.commit(q => { (M.settings(q).links ||= {})[kind] = s.server; }, true); delete L.trouble[kind]; await look(); schemas.clear(); stuck.clear(); shelf.clear(); return refresh(true);
  }
  const drop = kind => { st.commit(q => { const s = M.settings(q); s.links ||= {}; pretending() ? s.links[kind] = false : delete s.links[kind]; }, true); L.news = L.news.filter(i => i.kind !== kind); delete L.trouble[kind]; if (kind === 'crm') L.deals = {}; };

  /* ---------- people ---------- */
  const bare = who => squash(String(who).replace(/\(.*?\)/g, '')), role = who => (String(who).match(/\((.*?)\)/) || [])[1] || '';
  /* Two Sams on one project? Then "Sam" is nobody until you say which. */
  const person = (w, who) => { const n = bare(who), all = w.people.filter(p => R.same(p.name, n)), exact = all.filter(p => lc(bare(p.name)) === lc(n)); return exact.length === 1 && / /.test(n) ? exact[0] : all.length === 1 ? all[0] : undefined; };
  const guests = w => x().meetings.filter(e => e.workstream === w.id).flatMap(e => e.with || []);
  /* Their address, if this project already knows it: told once, or on a meeting invite. */
  function address(w, who) { const n = bare(who), p = person(w, who); if (p?.email) return p.email; if (!p && w.people.filter(q => R.same(q.name, n)).length > 1) return ''; const hit = [...new Set(guests(w).filter(g => R.same(g.name || g.email.split(/[@.]/)[0], n) || lc(g.email).split(/[@.]/)[0] === lc(R.first(n))).map(g => g.email))]; return hit.length === 1 ? hit[0] : ''; }
  const learn = (id, who, bits) => st.commit(s => { const w = M.byId(s, id); if (!w || w.type === 'task') return; let p = person(w, who); if (!p && w.people.some(q => R.same(q.name, bare(who)))) return; if (!p) w.people.push(p = { name: bare(who), role: role(who), channel: bits.slack ? 'slack' : 'email', owns: '' }); Object.assign(p, bits); }, true);
  /* Gmail's search results can lose the dots in front of the @, so compare without them, and never keep or write to an address that came from there. */
  const flat = a => { const [n, d] = lc(a).split('@'); return d ? `${n.replace(/\./g, '')}@${d}` : n; }, isMail = s => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(String(s || '').trim());

  /* ---------- Google Calendar ---------- */
  const TEAMS = /https:\/\/teams\.(?:microsoft|live)\.(?:com|us)\/(?:l\/meetup-join|meet|dl\/launcher)\/?[^\s"'<>\\)\]]+/i, ZOOM = /https:\/\/(?:[\w-]+\.)*zoom\.us\/(?:j|my|w|s)\/[^\s"'<>\\)\]]+/i, MEET = /https:\/\/meet\.google\.com\/[a-z-]+/i;
  const joinLink = o => { const s = (typeof o === 'string' ? o : JSON.stringify(o)).replace(/&amp;/g, '&').replace(/\\u0026/g, '&').replace(/https:\/\/www\.google\.com\/url\?q=([^&"\\\s]+)[^"\\\s<]*/g, (m, u) => { try { return decodeURIComponent(u); } catch { return m; } }); return (s.match(TEAMS) || s.match(ZOOM) || s.match(MEET) || [''])[0].replace(/[.,;]+$/, ''); };
  const plain = h => squash(String(h || '').replace(/<(?:br|\/p|\/div|\/li)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').split(/_{10,}|Microsoft Teams (?:meeting|Need help)|Join (?:on your computer|the meeting now|Zoom Meeting|with Google Meet)/i)[0]).slice(0, 600);
  const MARK = 'Made by Glidepath';
  /* Ours only if it still looks the way we left it: our note, our title, nobody invited. Rename it or ask someone along, and it's yours. */
  const ours = e => String(e.description || '').includes(MARK) && /^Focus: /.test(e.summary || '') && !(e.attendees || []).length && e.organizer?.self !== false && e.creator?.self !== false && !!e.start?.dateTime && !/cancel/i.test(e.status || '');
  function event(e) {
    const a = e.start?.dateTime || e.startTime, z = e.end?.dateTime || e.endTime; if (!a || /cancel/i.test(e.status || '') || /FOCUS|WORKING|BIRTHDAY/i.test(e.eventType || '') || ours(e) || (e.attendees || []).some(p => p.self && /declined/i.test(p.responseStatus || ''))) return null;
    const d = new Date(a), mins = Math.round((new Date(z || a) - d) / 6e4); if (isNaN(d) || mins <= 0 || mins >= 1440) return null; const people = (e.attendees || []).filter(p => !p.self && !p.resource && p.email).slice(0, 15).map(p => ({ name: squash(p.displayName || '').slice(0, 60), email: lc(p.email) })), title = squash(e.summary || 'Busy').slice(0, 160);
    return { uid: 'g:' + e.id, title, start: C.isoTime(d), mins: Math.max(5, mins), link: joinLink([e.location, e.description, e.conferenceData, e.conferenceUrl, e.googleMeetUrl, e.hangoutLink]), page: safeUrl(e.htmlLink), with: people, notes: plain(e.description), me: (e.attendees || []).find(p => p.self) || null };
  }
  /* Whose meeting is it? The title first, then who's coming. */
  const whose = (s, v) => GP.io.match(s, v.title) || (() => { const all = new Set(v.with.map(p => p.email)), hit = M.live(s).filter(w => w.type !== 'task' && w.people.some(p => p.email && all.has(lc(p.email)))); return hit.length === 1 ? hit[0].id : GP.io.match(s, v.with.map(p => p.email.split('@')[1]?.split('.')[0] || '').join(' ')); })() || null;
  function keep(s, evs, from, to) {
    const e = M.ext(s), t = C.today(), now = C.isoTime(C.now()), known = new Map(e.blocks.map(b => [b.id, b])), live = new Set(), there = new Set(evs.filter(ours).map(q => q.id)); let n = 0;
    /* Our own focus blocks: take in any made on another device, follow any you've dragged, and forget any you've deleted. */
    for (const q of evs) { if (!ours(q)) continue; const a = C.isoTime(new Date(q.start.dateTime)), z = C.isoTime(new Date(q.end?.dateTime || q.start.dateTime)), b = known.get(q.id); if (!b) { e.blocks.push({ id: q.id, start: a, end: z, ws: GP.io.match(s, q.summary) || 'TASKS', what: String(q.description).split(MARK)[0].split(/\n|<br\s*\/?>/).map(plain).filter(Boolean) }); n++; } else if (b.start !== a || b.end !== z) { b.start = a; b.end = z; n++; } }
    const left = e.blocks.filter(b => there.has(b.id) || b.start >= to || b.start < now); if (left.length !== e.blocks.length) { e.blocks = left; n++; }
    for (const raw of evs) { const v = event(raw); if (!v) continue; live.add(v.uid); const { me, notes, ...bits } = v; if (!bits.link) delete bits.link; if (!bits.page) delete bits.page; if (!bits.with.length) delete bits.with;
      const old = e.meetings.find(q => q.uid === v.uid) || e.meetings.find(q => !String(q.uid || '').startsWith('g:') && q.start === v.start && lc(q.title) === lc(v.title)); if (!old) { e.meetings.push({ id: s.meta.glidepath.sample ? 'E-' + norm(raw.id).slice(0, 12) : M.nextId(s, 'E'), ...bits, workstream: whose(s, v), notes, done: v.start.slice(0, 10) < t }); n++; continue; }
      if (old.gone) { delete old.gone; delete old.skipped; n++; } const moved = old.start !== v.start; for (const k of Object.keys(bits)) if (st.stable(old[k]) !== st.stable(bits[k])) { old[k] = bits[k]; n++; } if (moved && v.start.slice(0, 10) >= t) old.done = false; if (!old.workstream && !old.set) { const w = whose(s, v); if (w) { old.workstream = w; n++; } } }
    /* Gone from there, or moved past the month we can see: put it away rather than throw it out if you'd written on it, in case it comes back. */
    const gone = e.meetings.filter(q => String(q.uid || '').startsWith('g:') && !live.has(q.uid) && q.start >= from && q.start < to && !q.skipped && !(q.done && q.start.slice(0, 10) < t)); for (const g of gone) { g.skipped = g.gone = true; n++; }
    const shut = e.meetings.filter(q => q.gone && (!q.set && !q.notes || q.start.slice(0, 10) < C.add(t, -30))); if (shut.length) { e.meetings = e.meetings.filter(q => !shut.includes(q)); n++; } return n;
  }
  /* A list fetched before our last change is out of date, and would have us forget blocks we've only just made. */
  let wrote = 0; const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  async function calendar(fresh) {
    const began = Date.now(); fresh ||= began - wrote < 6e5; const t = C.today(), from = C.add(t, -4) + 'T00:00', to = C.add(t, 29) + 'T00:00', all = []; let page, g = 0, more; do { const r = data(await call('calendar', 'list_events', { startTime: from + ':00', endTime: to + ':00', timeZone: zone(), pageSize: 250, orderBy: 'startTime', ...(page ? { pageToken: page } : {}) }, { fresh })) ; const list = r?.events || r?.items; if (!Array.isArray(list) && (list != null || !r || typeof r !== 'object' || r.error || !(r.timeZone || r.accessRole))) throw Object.assign(fail('odd'), { kind: 'calendar', name: KIND.calendar.name }); all.push(...(list || []).filter(e => e?.id)); more = page = r.nextPageToken; } while (more && ++g < 4); if (more || wrote >= began) return;
    const self = all.flatMap(e => e.attendees || []).find(p => p.self); if (self) st.put('me', { name: self.displayName || st.get('me')?.name || '', email: lc(self.email) });
    L.events = all; const copy = JSON.parse(JSON.stringify(S())); if (keep(copy, all, from, to)) st.commit(s => keep(s, all, from, to), true);
  }
  const me = () => set().me || (pretending() ? GP.pretend.me : st.get('me')?.name) || set().signoff || '';

  /* Your plan as private, busy blocks. We only ever touch the ones we made, by their ids. */
  function wanted(at = C.now()) {
    const out = []; for (const d of M.plan(S(), at, 5)) for (const b of d.blocks) { const l = out.at(-1), w = b.a.workstream; if (l && l.d === d.d && l.ws === w && b.from - l.to <= 10 && b.to - l.from <= 180) { l.to = b.to; l.what.push(b.a.title); } else out.push({ d: d.d, ws: w, from: b.from, to: b.to, what: [b.a.title] }); }
    return out.filter(b => b.to - b.from >= 15).map(b => { const w = M.byId(S(), b.ws); return { start: `${b.d}T${C.clockOf(b.from)}`, end: `${b.d}T${C.clockOf(b.to)}`, ws: b.ws, title: `Focus: ${w.type === 'task' ? 'small jobs' : M.customer(S(), w) || w.short}`, what: [...new Set(b.what)] }; });
  }
  function diary(at = C.now()) {
    const now = C.isoTime(at), have = x().blocks.filter(b => b.start >= now), run = x().blocks.find(b => b.start < now && b.end > now), want = wanted(at).map(b => run && b.start < run.end ? { ...b, start: run.end } : b).filter(b => b.start >= now && C.parse(b.end) - C.parse(b.start) >= 9e5), key = b => `${b.start}|${b.end}|${b.ws}|${st.stable(b.what)}`, H = new Set(have.map(key)), W = new Set(want.map(key)); const once = new Set(), add = want.filter(b => !H.has(key(b))), cut = have.filter(b => { const k = key(b), twin = once.has(k); once.add(k); return twin || !W.has(k); }), t = now.slice(0, 10), who = l => [...new Set(l.filter(b => b.start.slice(0, 10) === t).map(b => b.ws))].sort().join();
    return { have, want, add, cut, same: !add.concat(cut).some(b => b.start.slice(0, 10) > t) && (!have.length || who(have) === who(want)) };      // today slides along as the day does, and that's not worth nagging about
  }
  const lost = e => e?.code === 'tool_error' && /not.?found|\b(?:404|410)\b|deleted|gone|no longer/i.test(words(e.result) + e.message);      // already out counts as out
  async function out(b) { try { await call('calendar', 'delete_event', { eventId: b.id, notificationLevel: 'NONE' }, { write: true }); } catch (e) { if (!lost(e)) return e; } finally { wrote = Date.now(); } st.commit(s => { const e = M.ext(s); e.blocks = e.blocks.filter(q => q.id !== b.id); }, true); return null; }
  /* Look first, always: it's how we know which ones are still ours, and it catches any that went in without us hearing back. */
  async function block(tick = () => { }) {
    let n = 0, bad = null, deaf = false; try { await calendar(true); } catch (e) { return { n, all: 1, bad: e }; } const { add, cut } = diary(), all = add.length + cut.length;
    for (const b of cut) { if (bad = await out(b)) break; tick(++n, all); }
    if (!bad) for (const b of add) try {
      const r = await call('calendar', 'create_event', { summary: b.title, startTime: b.start + ':00', endTime: b.end + ':00', timeZone: zone(), description: `${b.what.join('\n').replace(/[<>]/g, '')}\n\n${MARK}. It moves these itself when your plan changes.`, visibility: 'private', availability: 'AVAILABILITY_BUSY', notificationLevel: 'NONE', useDefaultReminders: false }, { write: true }), id = pick(data(r), 'id', 'eventId'); wrote = Date.now();
      if (id) st.commit(s => { M.ext(s).blocks.push({ id: String(id), start: b.start, end: b.end, ws: b.ws, what: b.what }); }, true); else deaf = true; tick(++n, all);
    } catch (e) { bad = e; wrote = Date.now(); break; }
    if (deaf || bad?.code === 'unsure') { await wait(50); await calendar(true).catch(() => { }); } return { n, all, bad };
  }
  async function unblock(tick = () => { }) { let n = 0; try { await calendar(true); } catch (e) { return { n, all: 1, bad: e }; } const now = C.isoTime(C.now()), all = x().blocks.filter(b => b.start > now); for (const b of all) { const bad = await out(b); if (bad) return { n, all: all.length, bad }; tick(++n, all.length); } return { n, all: all.length }; }

  /* ---------- Gmail ---------- */
  const threads = r => { const d = data(r); return [].concat(d?.threads || (Array.isArray(d) ? d : [])).filter(t => t?.id).map(t => ({ id: t.id, url: safeUrl(t.viewUrl), all: (Array.isArray(t.messages) ? t.messages : []).filter(m => m?.id).map(m => { const from = lc(typeof m.sender === 'string' ? (m.sender.match(/[^\s<>"]+@[^\s<>"]+/) || [m.sender])[0] : m.sender?.emailAddress || ''), nm = (m.addressDisplayNames || []).find(a => flat(a.emailAddress) === flat(from)); return { id: m.id, thread: t.id, from, name: squash(nm?.displayName || (String(m.sender).match(/^\s*"?([^"<]+?)"?\s*</) || [])[1] || '').replace(/ \(via .*$/, ''), to: (m.toRecipients || []).map(a => lc((String(a?.emailAddress || a).match(/[^\s<>"]+@[^\s<>"]+/) || [''])[0])), names: m.addressDisplayNames || [], subject: squash(m.subject).replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/i, ''), text: plain(m.snippet || ''), body: m.plaintextBody || '', at: new Date(m.date || +m.internalDate || 0), mine: (m.labelIds || []).includes('SENT'), draft: (m.labelIds || []).includes('DRAFT'), url: safeUrl(m.viewUrl) || safeUrl(t.viewUrl) }; }).filter(m => !m.draft && !isNaN(m.at)).sort((a, b) => a.at - b.at) })); };
  const robot = m => /no-?reply|do-?not-?reply|notification|mailer-daemon|calendar-|@docs\.google|newsletter|marketing@|alerts?@|updates?@/i.test(m.from) || /invitation:|accepted:|declined:|updated invitation|unsubscribe/i.test(m.subject + m.text);
  const LIMP = new Set('the a an of for to and or in on with from your our their by at is it that this you we be as any up yes no not quick one report file list'.split(' ')), sense = s => (lc(s).match(/[\p{L}\p{N}]{2,}/gu) || []).filter(w => !LIMP.has(w)), overlap = (a, b) => { const B = new Set(sense(b)); return sense(a).filter(w => B.has(w)).length; };
  const when = d => C.isoTime(d), days = (a, b) => C.diff(a, b), nice = d => { const s = when(d); return s.slice(0, 10) === C.today() ? s.slice(11) : C.rel(s.slice(0, 10)); };
  const quote = s => { s = squash(s); return s.length > 170 ? s.slice(0, 168).replace(/\s\S*$/, '') + '…' : s; };

  /* The one project these addresses belong to. */
  const owner = list => { const set = new Set(list.filter(Boolean).map(flat)); return M.live(S()).find(w => w.type !== 'task' && (w.people.some(p => p.email && set.has(flat(p.email))) || guests(w).some(g => set.has(flat(g.email)))))?.id || null; };
  /* From when a message counts as an answer: after you last asked, to the minute if we know it. */
  const after = q => q.chased_at?.slice(0, 10) === q.last_chased ? q.chased_at : (q.last_chased || q.asked) + 'T00:00', mailbox = () => st.get('me')?.email || '';
  async function mail(fresh) {
    const t = C.today(), at = C.now(), out = [], owed = M.waiting(S(), t), known = owed.map(o => address(o.w, o.q.who)), names = owed.map((o, i) => known[i] || R.first(bare(o.q.who))).filter(n => n && !/["()]/.test(n)), crew = M.live(S()).flatMap(w => [...new Set([...w.people.map(p => p.email), ...guests(w).map(g => g.email)])].filter(isMail).slice(0, 5)), froms = [...new Set([...names, ...crew])].slice(0, 40), far = Math.min(30, Math.max(14, ...owed.map(o => days(o.q.asked, t) + 1)));
    L.self ||= mailbox(); const ask = (query, pageSize, view = 'THREAD_VIEW_MINIMAL') => call('mail', 'search_threads', { query, pageSize, view }, { fresh }).then(threads);
    const [theirs, mine, inbox] = await Promise.all([froms.length ? ask(`from:(${froms.join(' OR ')}) newer_than:${far}d`, 50) : [], ask('in:sent newer_than:4d', 15), ask('in:inbox newer_than:8d -category:promotions -category:social -category:updates -category:forums', 40, 'THREAD_VIEW_SUMMARY')]);

    /* Did someone you're chasing write back? */
    const msgs = theirs.flatMap(h => h.all).filter(m => !m.mine);
    owed.forEach(({ w, q }, i) => {
      const since = after(q), about = m => overlap(q.what, m.subject + ' ' + m.text), auto = m => /\b(?:automatic reply|auto(?:matic)?[- ]?(?:reply|response)|out of (?:the )?office|ooo)\b/i.test(m.subject), hit = msgs.filter(m => when(m.at) > since && (known[i] ? flat(m.from) === flat(known[i]) : R.same(m.name || m.from.split(/[@.]/)[0], bare(q.who))) && (about(m) > 0 || R.away(m.text, m.at) != null && (known[i] || GP.io.match(S(), `${m.subject} ${m.text} ${m.from.split('@')[1]?.split('.')[0]}`) === w.id))).sort((a, b) => overlap(q.what, b.subject + ' ' + b.text) - overlap(q.what, a.subject + ' ' + a.text) || b.at - a.at)[0]; if (!hit) return;
      const off = R.away(hit.text, hit.at), id = `${hit.id}:${q.id}`, sure = about(hit) >= Math.min(2, new Set(sense(q.what)).size); if (off != null && (auto(hit) || !about(hit))) { if (off > t && (!q.hold || q.hold < off)) out.push({ id, type: 'away', who: q.who, until: off, quote: quote(hit.text), at: when(hit.at), url: hit.url, ws: w.id, ref: q.id }); return; }
      out.push({ id, type: 'reply', who: q.who, what: q.what, quote: quote(hit.text || hit.subject), at: when(hit.at), url: hit.url, ws: w.id, ref: q.id, sure });
    });

    /* What did you say you'd do? The full text is only fetched once for each message. */
    const read = pretending() ? {} : st.get('read') || {}, todo = mine.map(h => h.all.filter(m => m.mine && at - m.at < 4 * 864e5).at(-1)).filter(m => m && !robot(m)).slice(0, 12); let left = 8;
    await Promise.all(todo.map(async m => {
      if (!read[m.id]) { if (left-- <= 0) return; try { const full = threads({ payload: { threads: [data(await call('mail', 'get_thread', { threadId: m.thread, messageFormat: 'PLAIN_TEXT' }, { stale: 6e5 }))] } })[0], f = full?.all.find(q => q.id === m.id); if (!f) return; const all = f.to.map(a => R.nice(f.names.find(q => flat(q.emailAddress) === flat(a))?.displayName || '')).filter(Boolean), hi = R.hello(f.body || f.text), named = all.filter(a => hi.some(h => R.same(a, h))), to = hi.length === 1 && named.length === 1 ? named[0] : all.length === 1 && f.to.length === 1 && hi.length < 2 ? all[0] : ''; read[m.id] = { d: t, p: R.promises(f.body || f.text, { to, subject: m.subject, S: S(), at: m.at }), to, n: f.to.length }; } catch { return; } }
      const r = read[m.id], ws = GP.io.match(S(), `${m.subject} ${m.to.map(a => a.split('@')[1]?.split('.')[0] || '').join(' ')}`) || owner(m.to);
      r.p.forEach((p, k) => { if (S().actions.some(a => a.created >= C.add(t, -14) && overlap(p.title, a.title) >= Math.max(2, sense(p.title).length * .6))) return; out.push({ id: `${m.id}:p${k}`, type: 'promise', who: r.to || (r.n === 1 ? m.to[0] : '') || '', title: p.title, due: p.due, quote: quote(p.quote), at: when(m.at), url: m.url, ws }); });
    }));
    if (!pretending()) st.put('read', Object.fromEntries(Object.entries(read).filter(([, v]) => v.d >= C.add(t, -6))));

    /* Who asked you something and is still waiting? */
    for (const h of inbox) { const m = h.all.at(-1); if (!m || m.mine || robot(m) || at - m.at < 18 * 36e5 || out.some(o => o.type === 'reply' && o.id.startsWith(m.id))) continue; const a = R.asks(m.text, { S: S(), at: m.at })[0], w = owner([m.from]) || GP.io.match(S(), `${m.subject} ${m.name} ${m.from.split('@')[1]?.split('.')[0]}`); if (!a || !w && !(a.hard && m.to.length < 2 && L.self && m.from.endsWith('@' + L.self.split('@')[1]))) continue;      // a stranger asking for 15 minutes isn't waiting on you
      out.push({ id: `${m.id}:a`, type: 'ask', who: R.nice(m.name) || m.from, due: a.due, quote: quote(a.quote), subject: m.subject, at: when(m.at), url: m.url, ws: w || null, far: w ? 0 : 1 }); }

    /* Who's gone quiet? Only where we know an address, and only after asking about that one customer: a long list can hide people. */
    const full = froms.length < 40 && theirs.length < 50, maybe = []; L.heard = {};
    for (const w of M.live(S())) {
      if (w.type === 'task') continue; const list = [...new Set([...w.people.map(p => p.email || ''), ...guests(w).map(g => g.email)].filter(isMail))], who = new Set(list.map(flat)); if (!who.size) continue; const l = msgs.filter(m => who.has(flat(m.from))).sort((a, b) => b.at - a.at)[0], met = x().meetings.some(e => e.workstream === w.id && !e.skipped && e.start.slice(0, 10) >= C.add(t, -10) && e.start.slice(0, 10) <= C.add(t, 6));
      if (l) L.heard[w.id] = when(l.at).slice(0, 10); else if (full) L.heard[w.id] = ''; if (!l && !met && (!w.start || w.start <= C.add(t, -10))) maybe.push({ w, list });
    }
    await Promise.all(maybe.slice(0, 4).map(async ({ w, list }) => { const r = await ask(`from:(${list.slice(0, 15).join(' OR ')}) newer_than:14d`, 1); if (r.length) { const l = r[0].all.at(-1); if (l) L.heard[w.id] = when(l.at).slice(0, 10); } else { L.heard[w.id] = ''; out.push({ id: `quiet:${w.id}:${C.add(t, -((C.dow(t) + 6) % 7))}`, type: 'quiet', n: 14, ws: w.id, at: null, who: w.people.find(p => p.email)?.name || '' }); } }));
    return out;
  }
  /* The conversation a chaser belongs on. */
  async function thread(w, q, to) { const T = await call('mail', 'search_threads', { query: `{to:${to} from:${to}} newer_than:60d`, pageSize: 20, view: 'THREAD_VIEW_SUMMARY' }).then(threads), best = T.map(h => ({ h, n: overlap(q.what, h.all.map(m => m.subject + ' ' + m.text).join(' ')) })).filter(o => o.n > 0 && o.h.all.length).sort((a, b) => b.n - a.n || b.h.all.at(-1).at - a.h.all.at(-1).at)[0]; return best ? { id: best.h.all.at(-1).id, subject: best.h.all[0].subject, url: best.h.url } : null; }
  async function draft({ to = '', subject = '', text, html, reply }) { const r = await call('mail', 'create_draft', { ...(to ? { to: [].concat(to) } : {}), ...(reply ? { replyToMessageId: reply } : { subject }), body: text, ...(html ? { htmlBody: html } : {}), ...(html ? {} : { includeSignature: !set().signoff }) }, { write: true }), d = data(r); return safeUrl(pick(d, 'viewUrl', 'url')) || 'https://mail.google.com/mail/#drafts'; }
  const letters = async (who, n = 4) => { const list = who.filter(isMail).slice(0, 8); if (!list.length) return []; const T = await call('mail', 'search_threads', { query: `{${list.flatMap(a => [`from:${a}`, `to:${a}`]).join(' ')}} newer_than:60d`, pageSize: 15, view: 'THREAD_VIEW_SUMMARY' }).then(threads); return T.map(h => h.all.at(-1)).filter(m => m && !robot(m)).sort((a, b) => b.at - a.at).slice(0, n).map(m => ({ who: m.mine ? 'You' : R.nice(m.name) || m.from, subject: m.subject, text: quote(m.text), at: when(m.at), url: m.url })); };

  /* ---------- Slack ---------- */
  const FIND = ['slack_search_public_and_private', 'slack_search_public', 'slack_search_messages'];
  const posts = r => { const list = rows(r).map(o => ({ text: pick(o, 'text', 'message', 'content'), url: safeUrl(pick(o, 'permalink', 'url', 'link')), who: pick(o, 'username', 'username', 'realname', 'displayname', 'author', 'user'), ts: pick(o, 'ts', 'timestamp', 'messagets', 'date') })).filter(o => o.text && (o.url || o.ts)); if (list.length) return list; const s = typeof data(r) === 'object' && data(r) ? Object.values(data(r)).filter(v => typeof v === 'string').join('\n') : words(r); return s.split(/\n(?=#{2,4} |-{3,}\s*$|={3,})/m).map(b => ({ text: squash(((b.match(/(?:^|\n)\**(?:text|message|content)\**\s*:\**\s*([\s\S]*?)(?=\n\**[A-Z][\w ]{1,20}\**\s*:|$)/i) || [])[1] || '').replace(/^[`\s]+|[`\s]+$/g, '')), url: safeUrl((b.match(/https:\/\/[\w.-]+\.slack\.com\/archives\/[^\s)>\]"]+/) || [])[0]), ts: (b.match(/\b(\d{10}\.\d{4,6})\b/) || [])[1] || '', who: (b.match(/(?:^|\n)\**(?:from|user|author)\**\s*:\**\s*([^\n(]+)/i) || [])[1] || '' })).filter(o => o.text && (o.url || o.ts)); };
  const stampOf = o => { const n = +o.ts || +((o.url.match(/\/p(\d{10})\d+/) || [])[1]) || 0; const d = n ? new Date(n > 1e12 ? n : n * 1000) : new Date(o.ts || 0); return isNaN(d) || d < new Date(2020, 0) ? null : d; };
  async function slack(fresh) {
    const t = C.today(), out = []; for (const { w, q } of M.waiting(S(), t).filter(o => o.q.channel === 'slack').slice(0, 5)) { const since = after(q), n = bare(q.who), list = posts(await use('slack', FIND, { query: `from:${person(w, q.who)?.slack ? `<@${person(w, q.who).slack}>` : R.first(n)} after:${C.add(since.slice(0, 10), -1)}`, 'limit?': 10 }, { fresh })), hit = list.map(p => ({ ...p, d: stampOf(p) })).filter(p => p.d && when(p.d) > since && (!p.who || R.same(p.who, n) || /^[UW][A-Z0-9]+$/.test(p.who)) && overlap(q.what, p.text) > 0).sort((a, b) => b.d - a.d)[0]; if (hit) out.push({ id: `s${+hit.d}:${q.id}`, type: 'reply', who: q.who, what: q.what, quote: quote(hit.text), at: when(hit.d), url: hit.url, ws: w.id, ref: q.id, sure: overlap(q.what, hit.text) >= Math.min(2, new Set(sense(q.what)).size), where: 'Slack' }); } return out;
  }
  /* Who that is in Slack, so you can check before it goes. */
  async function slacker(w, who) { const p = person(w, who); if (p?.slack) return { id: p.slack, name: p.slackName || p.name }; const r = await use('slack', ['slack_search_users'], { query: address(w, who) || bare(who), 'limit?': 5 }), list = rows(r).map(o => ({ id: String(pick(o, 'id', 'userid', 'user')), name: String(pick(o, 'realname', 'displayname', 'name', 'username')) })).filter(o => /^[UW][A-Z0-9]{5,}$/.test(o.id)), s = words(r); if (!list.length) for (const b of s.split(/\n(?=#{2,4} |-{3,}\s*$)|\n\n/m)) { const id = (b.match(/\b([UW][A-Z0-9]{7,})\b/) || [])[1], nm = (b.match(/(?:real name|display name|name)\**\s*:\**\s*([^\n]+)/i) || [])[1]; if (id) list.push({ id, name: squash(nm || '') }); } const hit = list.filter(o => R.same(o.name, bare(who))); return hit.length === 1 ? hit[0] : hit.length > 1 || list.length !== 1 ? { many: (hit.length ? hit : list).slice(0, 6) } : list[0]; }
  const slackSend = (id, text) => use('slack', ['slack_send_message'], { channel: id, text }, { write: true });

  /* ---------- Salesforce ---------- */
  const q1 = s => String(s).replace(/[\\'%_]/g, c => '\\' + c), SOQL = ['soqlQuery', 'soql_query', 'query', 'run_soql_query', 'executeSoqlQuery'];
  async function crm(fresh) {
    const live = M.live(S()).filter(w => w.type !== 'task' && M.customer(S(), w)), names = [...new Set(live.map(w => GP.io.tag(S(), w)).map((k, i) => /-/.test(k) ? M.customer(S(), live[i]) : k))].slice(0, 30); if (!names.length) return [];
    const r = await use('crm', SOQL, { query: `SELECT Id, Name, StageName, CloseDate, Amount, NextStep, Account.Name FROM Opportunity WHERE IsClosed = false AND (${names.map(n => `Account.Name LIKE '%${q1(n)}%'`).join(' OR ')}) ORDER BY CloseDate LIMIT 100` }, { fresh, stale: 6e5 }), t = C.today(), out = []; L.deals = {};
    for (const o of rows(r)) { const acc = o.Account?.Name || pick(o, 'Account.Name', 'AccountName'), name = o.Name || '', id = o.Id || pick(o, 'id'), ws = GP.io.match(S(), `${acc} ${name}`); if (!ws || !id) continue; const d = { id: String(id), name: String(name), acc: String(acc), stage: String(o.StageName || pick(o, 'StageName')), close: String(o.CloseDate || pick(o, 'CloseDate')).slice(0, 10), amount: +(o.Amount ?? pick(o, 'Amount')) || 0, next: String(o.NextStep ?? '') }; (L.deals[ws] ||= []).push(d); }
    for (const [ws, list] of Object.entries(L.deals)) {
      const w = M.byId(S(), ws), own = new Set(sense(M.customer(S(), w))), fits = d => sense(d.name).filter(q => !own.has(q) && sense(w.name + ' ' + w.summary).includes(q)).length; list.sort((a, b) => fits(b) - fits(a)); const d = list[0]; if (!C.isDay(d.close) || !fits(d) && (list.length > 1 || /renew|extension|support|training|services/i.test(d.name) && w.type !== 'account')) continue;      // another deal of theirs is none of this project's business
      if (d.close < t) out.push({ id: `deal:${d.id}:${d.close}`, type: 'deal', late: true, close: d.close, ws, name: d.name }); else if (w.deadline && d.close < w.deadline) out.push({ id: `deal:${d.id}:${d.close}:${w.deadline}`, type: 'deal', close: d.close, ws, name: d.name });
    } return out;
  }
  /* "Next: send the exit report, 4 Jan. Waiting on Dev for the change window." */
  function nextStep(w) { const a = M.open(S(), w.id).sort((p, q) => (p.due || '9') < (q.due || '9') ? -1 : 1)[0], q = w.waiting_on[0], sd = d => `${+d.slice(8)} ${C.M[+d.slice(5, 7) - 1]}`; return [`${sd(C.today())}:`, a ? `${a.title}${a.due ? ` by ${sd(a.due)}` : ''}.` : 'nothing open on our side.', q ? `Waiting on ${R.first(q.who)} for ${q.what}.` : ''].filter(Boolean).join(' ').slice(0, 250); }
  const crmNext = (id, text) => use('crm', ['updateSobjectRecord', 'update_sobject_record', 'updateRecord', 'update_record'], { object: 'Opportunity', id, fields: { NextStep: text.slice(0, 255) } }, { write: true });

  /* ---------- Jira ---------- */
  const KEY = /\b(?!(?:SOC|ISO|AES|SHA|TLS|SSL|RSA|UTF|COVID|CVE|MS|KB|RFC|PCI|NIST|GDPR|HTTP|WIFI|WPA|IPV|POV|RFP|ACC|A|W|E|M|R|DEC|TASKS|G|Q|H|Y|FY|V)-)[A-Z][A-Z0-9]{1,9}-[1-9]\d{0,6}\b/g;
  const keys = s => [...new Set(String(s || '').match(KEY) || [])], tickets = () => { const m = new Map(), put = (k, o) => m.set(k, [...(m.get(k) || []), o]); for (const a of M.open(S())) for (const k of keys(`${a.title} ${a.detail} ${a.blocks || ''}`)) put(k, { ws: a.workstream, ref: a.id, kind: 'task', title: a.title }); for (const { w, q } of M.waiting(S())) for (const k of keys(`${q.what} ${q.who} ${q.blocks || ''}`)) put(k, { ws: w.id, ref: q.id, kind: 'wait', title: `${q.who}: ${q.what}` }); return m; };
  let cloud = null; async function jira(fresh) {
    const T = tickets(), all = [...T.keys()].slice(0, 40), out = []; if (!all.length) return out; cloud ||= rows(await call('jira', 'getAccessibleAtlassianResources', {}, { stale: 36e5 })).map(o => ({ id: pick(o, 'id', 'cloudId'), url: safeUrl(pick(o, 'url')) }))[0] || null; if (!cloud?.id) return out;
    const put = o => { const k = o.key || pick(o, 'key'), f = o.fields || o, s = f.status?.name || pick(f.status || f, 'name', 'status'), done = /done|complete/i.test(f.status?.statusCategory?.key || f.status?.statusCategory?.name || '') || /^(?:done|closed|resolved|released|complete)/i.test(s); if (T.has(k)) L.jira[k] = { key: k, status: String(s), done, title: String(f.summary || pick(f, 'summary')), url: cloud.url ? `${cloud.url}/browse/${k}` : '' }; };
    try { rows(await use('jira', ['searchJiraIssuesUsingJql'], { query: `key in (${all.join(', ')})`, cloud: cloud.id, 'limit?': 50 }, { fresh })).forEach(put); } catch (e) { if (e.code !== 'tool_error') throw e; for (const k of all.slice(0, 12)) try { const r = data(await use('jira', ['getJiraIssue'], { id: k, cloud: cloud.id }, { fresh })); if (r) put(Array.isArray(r) ? r[0] : r); } catch (q) { if (q.code !== 'tool_error') throw q; } }      // one bad key fails the whole search, so ask one at a time
    for (const [k, list] of T) if (L.jira[k]?.done) for (const o of list) out.push({ id: `jira:${k}:${o.ref}`, type: 'jira', key: k, title: o.title, what: L.jira[k].title, status: L.jira[k].status, url: L.jira[k].url, ws: o.ws, ref: o.ref, kindOf: o.kind }); return out;
  }

  /* ---------- meetings that have happened ---------- */
  const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), utc = (e, n = 0) => new Date(C.parse(e.start).getTime() + n * 6e4).toISOString().replace('.000', '');
  const talks = e => e && (TEAMS.test(e.link || '') && can('teams', 'read_resource') ? 'Teams' : ZOOM.test(e.link || '') && can('zoom', 'get_meeting_assets') ? 'Zoom' : '');
  async function transcript(e) {
    if (talks(e) === 'Zoom') { const r = await use('zoom', ['search_meetings'], { query: e.title, 'from?': e.start.slice(0, 10), 'to?': C.add(e.start.slice(0, 10), 1) }), id = pick(rows(r)[0], 'meeting_uuid', 'uuid', 'meetingId', 'id'); if (!id) throw fail('none', 'Zoom has no summary for that one yet.'); const a = await use('zoom', ['get_meeting_assets'], { id: String(id) }); return words(a); }
    const read = (uri, more) => call('teams', 'read_resource', { uri, ...more }, { stale: 6e4 }).then(words), good = s => R.turns(s).length > 2; let err; const at = `?start=${encodeURIComponent(utc(e, -15))}&end=${encodeURIComponent(utc(e, e.mins + 60))}`;
    try { const s = await read(`meeting-transcript:///events/${b64(e.link)}${at}`, { brief: true }); if (good(s)) return s; } catch (q) { err = q; if (!/tool_error|upstream|unavailable/.test(q.code)) throw q; }
    if (can('teams', 'outlook_calendar_search')) try { const s = JSON.stringify(data(await use('teams', ['outlook_calendar_search'], { query: e.title, 'from?': utc(e, -60), 'to?': utc(e, e.mins + 60) })) || ''), find = q => (q.match(/meeting-transcript:\/\/\/[^\s"\\<>]+/) || [])[0]; let u = find(s); if (!u) { const ev = (s.match(/calendar:\/\/\/[^\s"\\<>]+/) || [])[0]; if (ev) u = find(await read(ev)); } if (u) { const r = await read(u, { brief: true }); if (good(r)) return r; } } catch (q) { err ||= q; }
    throw err?.code === 'tool_error' && /not (?:been )?enabled|admin|transcript api|access is disabled/i.test(words(err.result) + err.message) ? fail('none', 'Your Teams admin hasn’t let Claude read transcripts yet. Download it from the meeting and drop it in here.') : fail('none', 'Teams has no transcript I can read for that one. If you can open it in Teams, download it and drop it in here.');
  }

  /* ---------- a project, as everyone else sees it ---------- */
  const shelf = new Map();
  /* Ask once, show it when it lands, and keep it for ten minutes. */
  function peek(key, fn, ttl = 6e5) { const k = st.mode + key, h = shelf.get(k); if (h && Date.now() - h.t < (h.bad ? 6e4 : ttl)) return h; const o = { wait: true, t: Date.now(), v: h?.v }; shelf.set(k, o); Promise.resolve().then(fn).then(v => { o.v = v; }, e => { o.bad = e; }).finally(() => { o.wait = false; st.changed('links'); }); return o; }
  /* Asked again on purpose? Then ask again. */
  const retry = () => { for (const [k, h] of shelf) if (h.bad) shelf.delete(k); };
  const files = async w => { const k = GP.io.tag(S(), w), n = /-/.test(k) ? M.customer(S(), w) : k, r = await call('drive', 'search_files', { query: `fullText contains '${q1(n).replace(/\\[%_]/g, c => c[1])}'`, pageSize: 5, orderBy: 'modifiedTime desc', excludeContentSnippets: true }, { stale: 6e5 }); return rows(r).map(o => ({ title: String(pick(o, 'title', 'name')), url: safeUrl(pick(o, 'viewUrl', 'webViewLink', 'url', 'alternateLink')), at: String(pick(o, 'modifiedTime', 'modifiedDate')).slice(0, 10) })).filter(f => f.title && f.url).slice(0, 5); };
  async function bid(w) {
    const hit = rows(await use('rfp', ['list_projects'], { 'name?': M.customer(S(), w), 'limit?': 50 }, { stale: 6e5 })).map(o => ({ id: pick(o, 'id', 'projectId'), name: String(pick(o, 'name', 'title')), url: safeUrl(pick(o, 'url', 'link')) })).find(p => p.id && GP.io.match(S(), p.name) === w.id); if (!hit) return null;
    const E = rows(await use('rfp', ['list_project_entries'], { id: hit.id, 'limit?': 500 }, { stale: 3e5 })), done = E.filter(e => pick(e, 'answer', 'answertext', 'response') || /answered|approved|complete|reviewed|done/i.test(pick(e, 'status', 'state'))).length; return { ...hit, done, all: E.length };
  }
  /* One question, every library you've connected. */
  const ANSWER = { rfp: ['search_library_entries'], content: ['get_content_answer', 'search_content'], rivals: null, drive: null };
  function find(q) {
    const hits = (kind, r) => { const list = rows(r).map(o => ({ title: squash(pick(o, 'question', 'title', 'name', 'subject')).slice(0, 200), text: plain(pick(o, 'answer', 'answertext', 'text', 'content', 'snippet', 'summary', 'description', 'body')).slice(0, 900), url: safeUrl(pick(o, 'url', 'link', 'viewUrl', 'webViewLink', 'permalink')) })).filter(o => o.title || o.text).slice(0, 4), one = data(r), a = one && !Array.isArray(one) && one.answer ? plain(one.answer) : !list.length ? plain(words(r)) : ''; return a ? [{ title: '', text: a.slice(0, 1500), url: '' }, ...list.map(l => ({ ...l, text: '' })).filter(l => l.url)] : list; };
    return Object.keys(ANSWER).filter(k => on(k) && asks(k)).map(kind => ({ kind, name: KIND[kind].name, got: peek(`find:${kind}:${q}`, async () => hits(kind, kind === 'drive' ? await call('drive', 'search_files', { query: sense(q).slice(0, 6).map(t => `fullText contains '${t}'`).join(' and '), pageSize: 4 }) : await use(kind, ANSWER[kind] || looks(kind), { query: q, 'limit?': 4 }))) }));
  }
  /* With a connector we've never met, only touch tools that say they look things up, and nothing that says it changes anything. */
  const looks = (kind, s = serverOf(kind)) => (s?.tools || []).filter(t => /(?:^|[_-])(?:search|get|list|read|find|query|lookup|ask|answer|retrieve|fetch)|^(?:search|get|list|read|find|query|lookup|ask|answer|retrieve|fetch)[A-Z]/.test(t.name) && !/(?:^|[_-])(?:post|add|set|submit|publish|upload|import|save|assign|comment|reply|share|invite|approve|close|create|update|delete|remove|edit|write|send|log|mark|move|archive)/i.test(t.name) && t.annotations?.readOnlyHint !== false && !t.annotations?.destructiveHint).map(t => t.name).sort((a, b) => /search|ask|answer|query/i.test(b) - /search|ask|answer|query/i.test(a));
  const asks = k => k === 'rivals' ? looks(k).length > 0 : k === 'drive' ? can(k, 'search_files') : can(k, ...ANSWER[k]);

  /* ---------- the round ---------- */
  const ORDER = { reply: 0, away: 1, claude: 2, jira: 2, promise: 3, ask: 4, talk: 5, deal: 6, quiet: 7 }; let last = 0, queued = false, round = 0;
  async function refresh(force) {
    if (L.busy) { queued ||= force; return; } if (!force && Date.now() - last < 27e4) return; L.busy = true; last = Date.now(); st.changed('links'); const me = ++round; if (!L.servers.length || force) { L.at ||= null; await look(); }
    const jobs = { calendar, mail, slack, crm, jira }, got = {}; if (on('calendar')) try { await calendar(force); got.calendar = []; } catch (e) { note('calendar', e); }      // first: it teaches the others who's who
    await Promise.all(['mail', 'slack', 'crm', 'jira'].filter(on).map(async k => { try { got[k] = (await jobs[k](force)).map(i => ({ ...i, kind: k })); } catch (e) { note(k, e); } }));
    if (me !== round) return; L.busy = false; L.news = [...L.news.filter(i => !got[i.kind] && on(i.kind)), ...Object.values(got).flat()]; L.at = C.now(); st.changed('links'); if (queued) { queued = false; return refresh(true); }
  }
  const note = (k, e) => { if (e?.code === 'cancelled') return; if (!['no_fit', 'not_in_manifest', 'tool_error'].includes(e?.code)) L.trouble[k] = e?.code || 'upstream_error'; else if (e.code === 'tool_error') L.trouble[k] = 'tool_error'; if (/needs_reauth|not_connected|blocked_by|approval/.test(e?.code)) L.news = L.news.filter(i => i.kind !== k); if (!e?.code) console.error(e); };
  /* What's worth your eye: nothing you've already dealt with, one line per follow-up, and never more than eight. */
  function fresh() {
    const seen = x().seen, one = new Set(), here = i => { const w = i.ws && M.byId(S(), i.ws); if (i.ws && (!w || w.status === 'done')) return false; if (i.type === 'reply' || i.type === 'away') return !!w?.waiting_on.some(q => q.id === i.ref && (i.type !== 'away' || !q.hold || q.hold < i.until) && after(q) < i.at); if (i.type === 'jira') return i.kindOf === 'task' ? S().actions.some(a => a.id === i.ref && a.status === 'open') : !!w?.waiting_on.some(q => q.id === i.ref); if (i.type === 'deal') return i.late || w.deadline > i.close; return true; };
    const met = x().meetings.filter(e => !e.done && !e.skipped && e.workstream && talks(e) && e.start.slice(0, 10) >= C.add(C.today(), -4) && C.parse(e.start).getTime() + (e.mins + 10) * 6e4 < C.now().getTime()).map(e => ({ id: 'talk:' + e.id, type: 'talk', kind: 'teams', ws: e.workstream, ref: e.id, title: e.title, at: e.start, where: talks(e) })).filter(i => !seen[i.id]).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 2);
    const left = pretending() ? [] : (st.inbox || []).flatMap(d => (Array.isArray(d.items) ? d.items : []).slice(0, 12).filter(i => i && i.what).map((i, k) => ({ id: `in:${String(d.at || d.id).slice(0, 16)}:${i.id ?? k}`, type: 'claude', sort: ['task', 'followup', 'fyi'].includes(i.kind) ? i.kind : 'task', title: squash(i.what).slice(0, 160), who: squash(i.who || ''), due: C.isDay(i.due) ? i.due : null, quote: quote(i.why || ''), url: safeUrl(i.url), ws: GP.io.match(S(), `${i.customer || ''} ${i.what}`), at: /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(d.at) ? d.at.slice(0, 16) : '', where: 'Claude’s morning read' })));
    return [...L.news.filter(i => on(i.kind)), ...left, ...met].filter(i => !seen[i.id] && here(i)).sort((a, b) => ORDER[a.type] - ORDER[b.type] || (b.at || '') .localeCompare(a.at || '')).filter(i => { const k = i.ref && i.type !== 'talk' ? i.type + i.ref : i.id; if (one.has(k)) return false; one.add(k); return true; }).slice(0, 8);
  }
  /* For the next Claude, when a connector calls things by names this page doesn't know. */
  async function report() { await look(); const out = []; for (const s of L.servers) { const k = Object.keys(KIND).find(k => KIND[k].is.test(s.server)); out.push(`${s.server}${k ? ` (${k})` : ''}`); for (const t of (s.tools || []).slice(0, 60)) { let a = ''; try { const m = await source(), d = await m.describeTool(s.server, t.name); a = JSON.stringify({ properties: Object.fromEntries(Object.entries(d.inputSchema?.properties || {}).map(([n, p]) => [n, p.type || 'any'])), required: d.inputSchema?.required || [] }); } catch { } out.push(`  ${t.name}${a ? ' ' + a : ''}`); } } return out.join('\n'); }

  async function start() { const tick = () => { if (!document.hidden) refresh(); }; await look(); st.changed('links'); if (Object.keys(KIND).some(on)) refresh(true); setInterval(tick, 6e4); document.addEventListener('visibilitychange', tick); }
  const swapMode = () => { round++; L.busy = queued = false; L.self = ''; L.lost = false; L.news = []; L.deals = {}; L.jira = {}; L.heard = {}; L.trouble = {}; L.at = null; L.servers = []; L.ready = false; cloud = null; last = 0; stuck.clear(); schemas.clear(); look().then(() => { st.changed('links'); if (Object.keys(KIND).some(on)) refresh(true); }); };
  Object.assign(L, { start, swapMode, refresh, fresh, connect, drop, on, can, has, serverOf, options, say, address, learn, person, isMail, me, diary, block, unblock, thread, draft, letters, slacker, slackSend, nextStep, crmNext, transcript, talks, peek, files, bid, find, retry, looks, asks, choices, report, fit, rows, pick, data, words, keys, joinLink, event, posts, pretending, nice, mail, keep, safeUrl, bare, b64 });
})(globalThis.GP ??= {});
