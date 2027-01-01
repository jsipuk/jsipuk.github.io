/* reader.js: reads emails, messages and meeting transcripts by plain rules, so it costs nothing. It finds what you promised,
   what they promised, what they asked you, and who's away. It only ever suggests; you say yes. No screen code. */
(GP => {
  const C = GP.core, M = GP.model, lc = s => String(s ?? '').toLowerCase(), squash = s => String(s ?? '').replace(/\s+/g, ' ').trim(), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', first = s => squash(s).split(' ')[0];

  /* Only the new words: no quoted thread, no signature, no joining instructions. */
  function clean(body) {
    let s = String(body ?? '').replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/[\u200b\u2060\ufeff]/g, ''); const cut = s.search(/^(?:>|\s*on .{5,120}\bwrote:|\s*-{3,}\s*(?:original|forwarded) message|\s*_{10,}|\s*from:\s.+\n\s*(?:sent|date|to):|\s*sent from my |--\s*$)/im);
    if (cut >= 0) s = s.slice(0, cut); return s.replace(/\[([^\]]{1,80})\]\(https?:[^)]*\)/g, '$1').replace(/<https?:[^>]*>/g, '').replace(/[*_`]{1,3}(?=\S)|(?<=\S)[*_`]{1,3}/g, '').trim();
  }
  const sentences = s => String(s ?? '').split(/\n+/).flatMap(l => l.split(/(?<=[a-z0-9)’'"][.!?])\s+(?=[A-Z“"'])|;\s+|,?\s+(?:and|then|so)\s+(?=(?:i['’]ll|i will|we['’]ll|we will|can you|could you|please)\s)/i)).map(x => squash(x).replace(/^[-*•–\d.)\s]+(?=\p{L})/u, '')).filter(x => x.length > 5 && x.length < 400);

  const VERB = 'send|share|get|check|confirm|find|draft|write|book|set up|arrange|chase|ask|speak to|speak with|talk to|review|look at|look into|come back|get back|follow up|circulate|forward|update|put together|prepare|pull together|pull|build|test|fix|raise|call|ring|email|introduce|add|schedule|provide|complete|finish|submit|upload|organise|organize|sort|resend|sign|approve|run|show|create|connect|drop|ping|message|dig out|track down|work out|price|scope|document|invite|order|escalate|nudge|publish|plan';
  const EARLY = '(?:(?:also|just|then|quickly|definitely|probably|certainly|personally|happily|aim to|get to|try to|try and|go away and|go and|make sure (?:to|i|we)|need to|be able to|have to|make a note to)\\s+)*';
  const WILL = new RegExp(`\\b(?:i['’]?ll|i will|i shall|we['’]ll|we will|i['’]m going to|i am going to|we['’]re going to|let me|i can|i need to|i have to|i['’]ve got to|happy to)\\s+${EARLY}(${VERB})\\b(.*)`, 'i'), MAYBE = /^(?:if|unless|whenever|in case|assuming)\b|\b(?:i['’]ll|i will|let me) (?:be|let you|say|see|admit|join|leave|wait|know)\b|\bcan(?:['’]?t|not)\b|\bwouldn['’]t\b/i;
  const PLEASE = new RegExp(`\\b(?:can|could|would|will) (?:you|someone)\\s+(?:please\\s+|also\\s+|just\\s+|possibly\\s+|be able to\\s+)*(${VERB}|let me know|let us know|help|make|give|take|explain|join|move|bring|tell)\\b(.*)|\\bplease\\s+(?:can you\\s+|could you\\s+|also\\s+)?(${VERB}|let me know|let us know|make|give|take|explain|bring|tell)\\b(.*)`, 'i'), SMALL = /\b(?:hear me|see my screen|see that|hope you|how are you|repeat that|say that again|bear with|go ahead|mute|unmute|unsubscribe|view (?:this|it) in|manage (?:your )?preferences|do not reply|don['’]t reply)\b/i;
  const YES = /^(?:yes|yep|yeah|sure|ok(?:ay)?|of course|no problem|will do|absolutely|definitely|happy to|i can|i['’]ll|leave it with me|consider it done|great|fine)\b/i;

  /* Cut the tail a spoken promise drags behind it, then let the same parser that reads your typing find the date. */
  const tail = s => squash(s).replace(/^(?:over|across|through|along)\s+(?=\S)/i, '').split(/\s+(?:so that|so we|so you|because|since|but|which|if|once|unless|though|when|as soon as|and then|and we|and you)\s|,\s+(?:and|but|so|if|which|okay|ok|right)\b|\s[–—]\s|[.!?](?:\s|$)|\?/i)[0].replace(/[,.;:!?\s]+$/, '').replace(/\s+(?:for you|to you|as well|too|okay|right|then|straight away|as discussed|as promised)$/i, '');
  function dated(text, S, at) { const q = GP.io.quick(text, S, at); let due = q.due || null; if (due === C.iso(at) && !/\b(?:today|tonight|this (?:morning|afternoon|evening)|eod|cob|end of (?:the )?day|close of play)\b/i.test(text)) due = C.add(due, 7); let title = squash(due ? q.title : text).replace(/\s+(?:by|on|before|for|until|in|over)$/i, ''); if (title[1] && text[0] === lc(text[0]) && title[1] === lc(title[1])) title = lc(title[0]) + title.slice(1); return { title, due }; }
  const swap = (s, who) => who ? s.replace(/\bto you\b/gi, `to ${who}`).replace(/\byou guys\b|\byou all\b|\byou\b/i, who).replace(/\byour\b/gi, 'their') : s.replace(/\byou\b\s?/i, '').replace(/\byour\b/gi, 'their');
  const ING = { get: 'getting', 'set up': 'setting up', run: 'running', 'get back': 'getting back', drop: 'dropping', plan: 'planning', submit: 'submitting', write: 'writing', share: 'sharing', provide: 'providing', complete: 'completing', schedule: 'scheduling', arrange: 'arranging', chase: 'chasing', circulate: 'circulating', update: 'updating', prepare: 'preparing', raise: 'raising', introduce: 'introducing', organise: 'organising', organize: 'organising', create: 'creating', escalate: 'escalating', invite: 'inviting', price: 'pricing', scope: 'scoping', approve: 'approving', nudge: 'nudging', message: 'messaging', 'come back': 'coming back', 'dig out': 'digging out', 'pull together': 'pulling together', 'put together': 'putting together', 'track down': 'tracking down', 'work out': 'working out', 'follow up': 'following up', 'speak to': 'speaking to', 'speak with': 'speaking with', 'talk to': 'talking to', 'look at': 'looking at', 'look into': 'looking into' };
  const GIVE = /^(?:send|share|get|forward|resend|provide|find|dig out|track down|pull|pull together|put together|circulate|upload|drop|confirm)$/i;
  /* What they owe you, as a thing: "the SOC 2 report", or "checking with legal". */
  const thing = (verb, rest) => { const r = tail(rest).replace(/^(?:you|us|me|everyone|the team|that over|over)\s+(?=(?:the|a|an|our|your|my|that|those|some|all|over|\w+ing)\b)/i, '').replace(/^over\s+/i, '').replace(/\bour\b/gi, 'their').replace(/\bmy\b/gi, 'their').replace(/\s*\b(?:over|across|back)?\s*to (?:you|us|me)\b/i, '').replace(/\s+(?:over|across|you|me|us)$/i, ''); return GIVE.test(verb) && r.length > 2 && !/^(?:back|to|with|on|in)\b/i.test(r) ? r : squash(`${ING[lc(verb)] || lc(verb) + 'ing'} ${r}`); };

  /* What you said you'd do, in something you wrote. */
  function promises(text, { to = '', S = GP.store?.S, at = C.now() } = {}) {
    const out = []; for (const s of sentences(clean(text))) { const m = !MAYBE.test(s) && !/\?\s*$/.test(s) && s.match(WILL); if (!m) continue; const t = tail(m[2]); if (!t && !/back|up$/.test(m[1])) continue; const d = dated(cap(squash(`${m[1]} ${swap(t, first(to))}`)), S, at); if (d.title.length < 8) continue; out.push({ title: d.title.slice(0, 118), due: d.due, quote: s }); } return out;
  }
  /* What somebody asked of you, in something they wrote. */
  function asks(text, { S = GP.store?.S, at = C.now() } = {}) {
    const out = []; for (const s of sentences(clean(text))) { if (SMALL.test(s)) continue; const m = s.match(PLEASE), q = /\?\s*$/.test(s) && s.split(' ').length > 3; if (!m && !q) continue; const d = dated(s, S, at); out.push({ quote: cap(s.replace(/^(?:hi|hello|hey|dear|(?:good )?(?:morning|afternoon))\b[^,]{0,30},\s*/i, '')), due: d.due, hard: !!m }); } return out.sort((a, b) => b.hard - a.hard);
  }
  /* "I'm on leave until 12 January": the day to try again, or nothing. */
  function away(text, at = C.now()) {
    const s = squash(String(text ?? '').slice(0, 900)); if (!/\b(?:out of (?:the )?office|on (?:annual |paternity |maternity |parental |sick )?leave|on holiday|on vacation|away from (?:the )?(?:office|my desk)|i(?:['’]m| am) away|limited access to (?:my )?email|ooo)\b/i.test(s)) return null;
    for (const r of [/\b(?:back (?:in the office )?(?:on|from)?|return(?:ing)?(?: to (?:the office|work))?(?: on)?|in the office (?:again )?(?:on|from))\s+(.{3,40})/i, /\b(?:until|till|through|to)\s+(.{3,40})/i]) { const m = s.match(r), d = m && GP.io.quick('x ' + m[1].split(/[.,;!]/)[0], null, at).due; if (d && d > C.iso(at)) return d; } return '';
  }

  /* ---------- transcripts ---------- */
  const CLOCK = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}(?:[.,]\\d+)?', NAME = "[\\p{L}][\\p{L}\\p{M}'’.()\\- ]{0,58}";
  const FORMS = [new RegExp(`^\\s*[\\[(]?(${CLOCK})[\\])]?\\s*(?:-->\\s*${CLOCK})?\\s*[-–|]?\\s*(${NAME})\\s*(?::|\\|)\\s*(.*)$`, 'u'), new RegExp(`^\\s*(${NAME})\\s*[\\[(](${CLOCK})[\\])]\\s*:\\s*(.*)$`, 'u'), new RegExp(`^\\s*(${NAME}?)\\s{1,}(${CLOCK})\\s*$`, 'u'), /^\s*()<v(?:\.[^ >]*)?\s+([^>]+)>(.*?)(?:<\/v>)?\s*$/, new RegExp(`^()(${NAME}):\\s+(.+)$`, 'u')];
  /* Teams files (.vtt and .docx), the connector's plain lines, and most things people paste, all to {at, who, text}. */
  function turns(text) {
    const out = []; let who = '', at = ''; const say = (w, t, a) => { t = squash(t.replace(/<[^>]+>/g, '')); if (!t) return; const l = out.at(-1); l && l.who === w ? l.text += ' ' + t : out.push({ who: w, text: t, at: a || '' }); };
    for (const raw of String(text ?? '').replace(/\r/g, '').split('\n')) {
      const l = raw.trim(); if (!l || /^(?:WEBVTT|NOTE\b|\d+$|[\w-]{20,}(?:\/\d+-\d+)?$)/.test(l)) continue; let m = l.match(new RegExp(`^(${CLOCK})\\s*-->\\s*${CLOCK}.*$`)); if (m) { at = m[1]; continue; }
      if (m = l.match(FORMS[3])) { who = squash(m[2]); say(who, m[3], at); continue; } if (m = l.match(FORMS[0])) { who = squash(m[2]); at = m[1]; say(who, m[3], at); continue; } if (m = l.match(FORMS[1])) { who = squash(m[1]); at = m[2]; say(who, m[3], at); continue; }
      if (m = l.match(FORMS[2])) { who = squash(m[1]); at = m[2]; continue; } if ((m = l.match(FORMS[4])) && m[2].split(' ').length < 6 && !/^(?:https?|note|agenda|actions?|re|subject|next steps?)$/i.test(m[2])) { who = squash(m[2]); say(who, m[3], at); continue; } if (who) say(who, l, at);
    }
    return out;
  }
  const same = (a, b) => { const p = lc(a).match(/\p{L}+/gu) || [], q = lc(b).match(/\p{L}+/gu) || []; return !!p.length && !!q.length && (p[0] === q[0] && (p.length < 2 || q.length < 2 || p.at(-1) === q.at(-1)) || p[0] === q.at(-1) && p.at(-1) === q[0]); };
  const nice = n => { const m = squash(n).replace(/\s*\(.*\)$/, '').split(/,\s*/); return m.length === 2 ? `${m[1]} ${m[0]}` : m[0]; };      // "Khan, Aisha (External)"
  /* Next steps out of a conversation: yours as tasks, theirs as follow-ups, and anything you all agreed. */
  function talk(T, { me = '', S = GP.store?.S, at = C.now() } = {}) {
    const people = [...new Set(T.map(t => nice(t.who)))], mine = t => me && same(nice(t.who), me), out = [], seen = new Set(); let now = 0; const put = o => { o.i = now; o.by = nice(T[now].who); const k = lc(o.who + o.what).replace(/\W/g, '').slice(0, 40); if (o.what.length > 5 && !seen.has(k)) { seen.add(k); out.push(o); } };
    T.forEach((t, i) => {
      now = i; const who = nice(t.who), next = T.slice(i + 1, i + 3).find(u => nice(u.who) !== who), other = next && nice(next.who);
      for (const s of sentences(t.text)) {
        const d = s.match(/\b(?:we(?:['’]ve| have)? (?:all )?agreed|agreed,? then|we(?:['’]ve| have)? decided|the decision is|so it['’]s decided|let['’]s go with|we['’]re going with)\b[:,]?\s*(?:that |to |on )?(.+)/i); if (d && !/\?\s*$/.test(s)) { const w = tail(d[1]); if (w.length > 7) { put({ kind: 'agreed', who: '', what: w, quote: s, at: t.at }); continue; } }
        const a = s.match(/^(?:action|next step|to do|follow[- ]?up)s?\s*[:–-]\s*(.+)/i); if (a) { const q = dated(cap(tail(a[1])), S, at); put({ kind: 'mine', who: '', what: q.title, due: q.due, quote: s, at: t.at }); continue; }
        const w = !MAYBE.test(s) && !/\?\s*$/.test(s) && s.match(WILL);
        const it = w && (/^(?:her|him|them)[.!]?$/i.test(dated(tail(w[2]), S, at).title) || /^(?:you )?(?:it|that|those|them|this|one)\b(?:\s+(?:over|across|to you|back|you|as well))*(?:\s|$)/i.test(tail(w[2]))), before = out.at(-1); if (it && before && T.indexOf(t) - before.i <= 2) { if (!before.due) before.due = dated(s, S, at).due; continue; }
        if (w && (tail(w[2]) || /back|up$/.test(w[1]))) { if (mine(t)) { const q = dated(cap(squash(`${w[1]} ${swap(tail(w[2]), other && first(other))}`)), S, at); put({ kind: 'mine', who: '', what: q.title, due: q.due, quote: s, at: t.at }); } else if (!/^let me/i.test(w[0]) || GIVE.test(w[1])) { const q = dated(thing(w[1], w[2]), S, at); put({ kind: 'owed', who, what: q.title, due: q.due, quote: s, at: t.at }); } continue; }
        const p = !SMALL.test(s) && s.match(PLEASE); if (!p || !next) continue; const verb = p[1] || p[3], rest = p[2] ?? p[4] ?? '', named = people.find(n => n !== who && new RegExp(`\\b${first(n).replace(/[^\p{L}]/gu, '')}\\b`, 'iu').test(s)), yes = YES.test(next.text.trim()), to = named || (yes ? other : ''); if (!to || /^let/i.test(verb) && !yes) continue;
        if (me && same(to, me)) { const q = dated(cap(squash(`${verb} ${tail(rest).replace(/\b(?:me|us)\b/i, first(who)).replace(/\bmy\b/gi, 'their')}`)), S, at); put({ kind: 'mine', who: '', what: q.title, due: q.due, quote: s, at: t.at }); } else { const q = dated(thing(verb, rest.replace(/\byour\b/gi, 'their')), S, at); put({ kind: 'owed', who: to, what: q.title, due: q.due, quote: s, at: t.at }); }
      }
    });
    return { people, found: out.slice(0, 20) };
  }
  /* The same lines you'd have typed yourself, so they go through the box you already know. */
  const lines = found => found.map(f => f.kind === 'agreed' ? `Decided: ${f.what}` : f.kind === 'owed' ? `Waiting on ${first(f.who)} for ${f.what}${f.due ? ` by ${C.day(f.due)}` : ''}` : `${f.what}${f.due ? ` by ${C.day(f.due)}` : ''}`).join('\n');
  GP.reader = { clean, sentences, promises, asks, away, turns, talk, lines, same, nice, first };
})(globalThis.GP ??= {});
