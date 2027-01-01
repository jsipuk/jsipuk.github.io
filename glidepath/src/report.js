/* report.js: the manager update in the shapes people send: a web page, an email, a chat message. */
(GP => {
  const { esc, day, longDay, count } = GP.core, SH = { green: '●', amber: '▲', red: '■' }, HEX = { green: '#0a7d3c', amber: '#8a5a00', red: '#c01f26' };
  const moved = i => i.moved.length ? i.moved.join('; ') + (i.more ? `; and ${i.more} more` : '') : 'No change';
  function html(r, inline) {
    const s = c => inline ? ` style="${c}"` : '', td = 'padding:8px 12px 8px 0;border-top:1px solid #d5d9dc;vertical-align:top;text-align:left';
    return `<p${s('font-size:18px;margin:0 0 6px')}><b>${esc(r.headline)}</b></p><p${s('margin:0 0 18px')}>${esc(r.second)}</p>${r.asks.length ? `<h3${s('font-size:16px;margin:18px 0 6px')}>What I need from you</h3><ul${s('margin:0 0 18px;padding-left:20px')}>${r.asks.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${r.items.length ? `<div class="scroll"><table${s('border-collapse:collapse;width:100%')}><thead><tr>${['Project', 'Status', 'Since last time', 'Next'].map(h => `<th${s('padding:6px 12px 6px 0;text-align:left')}>${h}</th>`).join('')}</tr></thead><tbody>${r.items.map(i => `<tr><td${s(td)}><b>${esc(i.name)}</b><br>${i.due ? `Due ${day(i.due)}` : 'No date'}</td><td${s(td + `;color:${HEX[i.health]}`)} class="${i.health}"><b>${SH[i.health]} ${i.status}</b>${i.health === 'green' ? '' : `<br>${esc(i.why)}`}</td><td${s(td)}>${esc(moved(i))}</td><td${s(td)}>${esc(i.next)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${r.landed.length ? `<h3${s('font-size:16px;margin:18px 0 6px')}>Finished</h3><ul${s('margin:0;padding-left:20px')}>${r.landed.map(l => `<li><b>${esc(l.name)}</b>${l.line ? `. ${esc(l.line)}` : ''}</li>`).join('')}</ul>` : ''}`;
  }
  const email = r => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.45;color:#111">${html(r, true)}</div>`;
  const text = (r, bold = s => s) => [bold(r.headline), r.second, ...(r.asks.length ? ['', bold('What I need from you'), ...r.asks.map(a => `• ${a}`)] : []), '', ...r.items.flatMap(i => [`${SH[i.health]} ${bold(i.name)}: ${i.status.toLowerCase()}${i.health === 'green' ? '' : `. ${i.why}`}`, `   ${i.due ? `Due ${day(i.due)}. ` : ''}Since last time: ${moved(i)}. Next: ${i.next}.`]), ...(r.landed.length ? ['', bold('Finished'), ...r.landed.map(l => `• ${l.name}${l.line ? `. ${l.line}` : ''}`)] : [])].join('\n');
  const page = r => `<!DOCTYPE html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Update, ${day(r.to)}</title><body style="max-width:860px;margin:32px auto;padding:0 20px"><h1 style="font:700 26px Arial,sans-serif">Update, ${longDay(r.to)}</h1>${email(r)}</body></html>`;
  GP.report = { html, email, text, page };
})(globalThis.GP ??= {});
