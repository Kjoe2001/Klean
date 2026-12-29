/* FULLPOT admin emails, in the FULLPOT brand: deep green header, tomato red accent, warm cream page.
   Table layout and inline styles only, so they look the same in Gmail, Outlook and phone mail apps. */

export const SITE = 'https://www.zelvoo.app/fullpot';
const C = { bg: '#f5f2ec', card: '#ffffff', ink: '#17130f', mut: '#7a7068', line: '#ebe4da', red: '#ef4a23', redl: '#fde7df', grn: '#0f3b2c', grnl: '#e3f1ea', yel: '#ffc83d', ok: '#14955b' };
const FONT = "'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif";

export type Tone = 'urgent' | 'warn' | 'info' | 'security';
const TONE: Record<Tone, { chip: string; chipInk: string; bar: string; label: string }> = {
  urgent: { chip: C.red, chipInk: '#fff', bar: C.red, label: 'URGENT' },
  warn: { chip: C.yel, chipInk: C.ink, bar: C.yel, label: 'NEEDS ATTENTION' },
  info: { chip: C.grnl, chipInk: C.grn, bar: C.ok, label: 'FOR YOUR INFO' },
  security: { chip: '#ffffff', chipInk: C.grn, bar: C.grn, label: 'ACCOUNT SECURITY' },
};

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const titleCase = (s: string) => s.replace(/(^|[\s'’-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
export const nicePhone = (p: string) => { const d = p.replace(/\D/g, '').replace(/^233/, '0'); return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : p; };
const tel = (p: string) => 'tel:+233' + p.replace(/\D/g, '').replace(/^233/, '').replace(/^0/, '');
export const accraTime = (d = new Date()) => d.toLocaleString('en-GB', { timeZone: 'Africa/Accra', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' GMT';

export interface Mail {
  tone: Tone;
  kicker: string;            // small line above the title
  title: string;
  preheader?: string;        // inbox preview text
  lead?: string;             // HTML, already escaped
  quote?: { who: string; text: string };
  code?: string;
  facts?: [string, string, string?][]; // label, value (plain text), optional link
  calls?: { name: string; phone: string }[];
  cta?: { label: string; href: string };
  note?: string;             // HTML, already escaped
  secWhy?: string;
  replyFirst?: boolean;      // the CTA is the main button, calls are secondary           // first words of the security box
}

const btn = (label: string, href: string, solid = true) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${solid ? C.red : '#ffffff'};color:${solid ? '#ffffff' : C.ink};border:2px solid ${solid ? C.red : C.line};border-radius:999px;padding:13px 22px;font:800 15px/1.3 ${FONT};text-decoration:none;margin:0 8px 10px 0">${label}</a>`;

export function renderMail(m: Mail) {
  const t = TONE[m.tone];
  const facts = m.facts?.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};border-radius:16px;margin:22px 0 0">${m.facts.map(([k, v, href], i) =>
    `<tr><td style="padding:12px 16px;${i ? `border-top:1px solid ${C.line};` : ''}font:600 13px/1.4 ${FONT};color:${C.mut};width:34%">${esc(k)}</td><td style="padding:12px 16px;${i ? `border-top:1px solid ${C.line};` : ''}font:800 14px/1.4 ${FONT};color:${C.ink}">${href ? `<a href="${esc(href)}" style="color:${C.ink};text-decoration:underline">${esc(v)}</a>` : esc(v)}</td></tr>`).join('')}</table>` : '';
  const quote = m.quote ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0"><tr><td style="border-left:4px solid ${C.red};background:${C.redl};border-radius:0 14px 14px 0;padding:16px 18px"><div style="font:800 13px/1.4 ${FONT};color:${C.red};margin:0 0 6px">${esc(m.quote.who)} wrote</div><div style="font:500 16px/1.55 ${FONT};color:${C.ink};white-space:pre-wrap">${esc(m.quote.text)}</div></td></tr></table>` : '';
  const code = m.code ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 0"><tr><td align="center" style="background:${C.redl};border:2px dashed ${C.red};border-radius:18px;padding:22px 10px"><div style="font:700 12px/1 ${FONT};letter-spacing:2px;color:${C.mut};margin:0 0 10px">YOUR CODE</div><div style="font:800 40px/1 'SF Mono',Menlo,Consolas,monospace;letter-spacing:10px;color:${C.ink};padding-left:10px">${esc(m.code)}</div></td></tr></table>` : '';
  const callBtns = (m.calls || []).map((c, i) => btn(`&#128222;&nbsp; ${esc(c.name)} &middot; ${esc(nicePhone(c.phone))}`, tel(c.phone), !m.replyFirst && i === 0)).join('');
  const calls = callBtns && !m.replyFirst ? `<div style="margin:24px 0 0"><div style="font:800 13px/1 ${FONT};color:${C.mut};letter-spacing:1px;margin:0 0 12px">CALL NOW</div>${callBtns}</div>` : '';
  const cta = m.cta ? `<div style="margin:${calls ? '6' : '26'}px 0 0">${btn(esc(m.cta.label) + ' &rarr;', m.cta.href, !calls)}${m.replyFirst ? callBtns : ''}</div>` : '';
  const note = m.note ? `<p style="margin:22px 0 0;font:500 13px/1.55 ${FONT};color:${C.mut}">${m.note}</p>` : '';
  const sec = m.tone === 'security' ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0 0"><tr><td style="background:${C.grnl};border-radius:14px;padding:14px 16px;font:600 13px/1.5 ${FONT};color:${C.grn}">&#128274;&nbsp; <b>${esc(m.secWhy || "Wasn't you?")}</b> Change your password in <a href="${SITE}/admin?tab=settings" style="color:${C.grn}">FULLPOT Admin &rarr; Settings</a> and tap <b>Sign out everywhere</b>.</td></tr></table>` : '';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(m.title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader || m.title)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${C.card};border-radius:24px;overflow:hidden;box-shadow:0 2px 0 ${C.line}">
<tr><td style="background:${C.grn};padding:18px 24px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle" width="52"><img src="${SITE}/img/icon-192.png" width="44" height="44" alt="FULLPOT" style="display:block;border-radius:12px;border:0"></td>
    <td valign="middle" style="padding-left:12px;font:800 18px/1.1 ${FONT};color:#ffffff;letter-spacing:.5px">FULLPOT<div style="font:600 12px/1.4 ${FONT};color:#9cc2b2;letter-spacing:0">Admin</div></td>
    <td valign="middle" align="right"><span style="display:inline-block;background:${t.chip};color:${t.chipInk};border-radius:999px;padding:7px 12px;font:800 11px/1 ${FONT};letter-spacing:1px;white-space:nowrap">${t.label}</span></td>
  </tr></table>
</td></tr>
<tr><td style="height:6px;line-height:6px;font-size:0;background:${t.bar}">&nbsp;</td></tr>
<tr><td style="padding:28px 26px 30px">
  <div style="font:800 12px/1 ${FONT};letter-spacing:1.5px;color:${m.tone === 'warn' ? '#a86d00' : m.tone === 'info' ? C.ok : m.tone === 'security' ? C.grn : C.red};text-transform:uppercase;margin:0 0 10px">${esc(m.kicker)}</div>
  <h1 style="margin:0;font:800 26px/1.2 ${FONT};color:${C.ink};letter-spacing:-.3px">${esc(m.title)}</h1>
  ${m.lead ? `<p style="margin:14px 0 0;font:500 16px/1.6 ${FONT};color:${C.ink}">${m.lead}</p>` : ''}
  ${quote}${code}${facts}${calls}${cta}${note}${sec}
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td align="center" style="padding:20px 10px 6px;font:600 12px/1.6 ${FONT};color:${C.mut}">
  <b style="color:${C.ink}">FULLPOT</b> &middot; Cook any meal, within your budget<br>
  You get these emails because you're a FULLPOT admin. &middot; <a href="${SITE}/admin" style="color:${C.mut}">Open Admin</a>
</td></tr></table>
</td></tr></table>
</body></html>`;
}

/* ---------- The emails ---------- */

const ALERT_TITLE: Record<string, string> = {
  rider_quiet: 'The rider has gone quiet', rider_late: 'A rider is running late', rider_released: 'An order was taken back from a rider',
  rider_waiting: 'A rider is waiting at a store', no_rider: 'No rider has taken an order', store_unseen: "A store hasn't opened an order",
  store_no_staff: "A store isn't set up to see orders", out_of_stock: 'An item is out of stock', price_request: 'A store sent new prices',
};
// "kwame annor (0206185228)" -> a Call button. Leading words like "then" or "the rider" are dropped.
function callsIn(msg: string) {
  const out: { name: string; phone: string }[] = [];
  const re = /((?:[A-Za-z'’.-]+ ){0,4}[A-Za-z'’.-]+) \((0\d{9})\)/g;
  for (const m of msg.matchAll(re)) {
    const name = m[1].replace(/^(?:(?:call|then|and|the|rider|customer|store|on|to|text|hasn't|delivered|it|yet)\s+)+/i, '').trim();
    if (!out.some(c => c.phone === m[2])) out.push({ name: titleCase(name) || 'Call', phone: m[2] });
  }
  return out.slice(0, 3);
}
function linkPhones(msg: string) {
  return esc(msg).replace(/\b(0\d{9})\b/g, p => `<a href="${tel(p)}" style="color:${C.ink};font-weight:800;text-decoration:underline">${nicePhone(p)}</a>`)
    .replace(/\b(FP-\d{4,})\b/g, '<b>$1</b>');
}

export function alertMail(kind: string, level: 'warn' | 'urgent', message: string, orderId?: string | null) {
  const order = orderId || message.match(/FP-\d{4,}/)?.[0];
  const title = ALERT_TITLE[kind] || 'Something needs your attention';
  const calls = callsIn(message);
  const txt = calls.reduce((t, c) => t.replace(new RegExp(c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?= \\(' + c.phone + '\\))', 'i'), c.name), message);
  return {
    subject: `${level === 'urgent' ? 'URGENT · ' : ''}${title}${order ? ' · ' + order : ''}`,
    html: renderMail({
      tone: level, kicker: level === 'urgent' ? 'Act now' : 'Needs attention', title, preheader: txt,
      lead: linkPhones(txt), calls, 
      facts: [...(order ? [['Order', order, `${SITE}/admin?tab=orders&q=${encodeURIComponent(order)}`] as [string, string, string]] : []), ['Raised', accraTime()]],
      cta: { label: 'Open Support', href: `${SITE}/admin?tab=support` },
      note: "When it's sorted, tap <b>Resolve</b> in Admin &rarr; Support. FULLPOT closes it by itself if things get back on track.",
    }),
  };
}

export function ticketMail(source: string, category: string, who: string, message: string, orderId: string | null, id: unknown, hasPhoto: boolean) {
  const kind = source === 'customer' ? 'New complaint' : source === 'rider' ? 'Message from a rider' : source === 'partner' ? 'Message from a store' : 'New message';
  const pm = who.match(/^(.*?)\s*\((0\d{9})\)\s*$/), name = pm ? pm[1] : who, phone = pm?.[2];
  return {
    subject: `${kind}: ${category}${orderId ? ' · ' + orderId : ''}`,
    html: renderMail({
      tone: source === 'customer' ? 'warn' : 'info', kicker: kind, title: category, preheader: `${name}: ${message}`,
      quote: { who: name, text: message },
      calls: phone ? [{ name: 'Call ' + name.split(' ')[0], phone }] : undefined, replyFirst: true,
      facts: [['From', name], ...(orderId ? [['Order', orderId, `${SITE}/admin?tab=orders&q=${encodeURIComponent(orderId)}`] as [string, string, string]] : []), ['Ticket', '#' + String(id ?? '')], ...(hasPhoto ? [['Photo', 'Attached, see it in Admin'] as [string, string]] : []), ['Received', accraTime()]],
      cta: { label: 'Reply in Support', href: `${SITE}/admin?tab=support` },
      note: 'Your reply shows in their FULLPOT app, and you can also send it as an SMS.',
    }),
  };
}

export function riderAppMail(name: string, zone: string) {
  return {
    subject: `New rider application: ${name}`,
    html: renderMail({
      tone: 'info', kicker: 'New rider', title: `${name} wants to ride for FULLPOT`, preheader: `${name} applied to ride${zone ? ' in ' + zone : ''}.`,
      lead: 'Check their photo and details, then approve them so they can start taking orders.',
      facts: [['Name', name], ['Zone', zone || 'Not given'], ['Applied', accraTime()]],
      cta: { label: 'Review in Riders', href: `${SITE}/admin?tab=riders` },
    }),
  };
}

export function codeMail(kind: 'login' | 'reset', code: string, device: string, ip: string) {
  const login = kind === 'login';
  return {
    subject: login ? `${code} is your FULLPOT Admin sign-in code` : 'Reset your FULLPOT Admin password',
    html: renderMail({
      tone: 'security', kicker: login ? 'Sign-in code' : 'Password reset', title: login ? 'Here is your sign-in code' : 'Reset your password',
      preheader: `Your code is ${code}. It expires in 10 minutes.`,
      lead: login ? 'Type this code on the sign-in screen to finish signing in.' : 'Type this code on the reset screen, then choose a new password.',
      code, facts: [['Expires', 'In 10 minutes'], ['Device', device], ['IP address', ip]], secWhy: "Didn't ask for this code?",
      note: 'Never share this code. FULLPOT will never call or text you to ask for it.',
    }),
  };
}

export function signInMail(name: string, device: string, ip: string) {
  return {
    subject: 'New sign-in to FULLPOT Admin',
    html: renderMail({
      tone: 'security', kicker: 'New sign-in', title: `${name}, you just signed in`, preheader: `Signed in on ${device}.`,
      lead: "We're letting you know about every new sign-in to FULLPOT Admin.",
      facts: [['Device', device], ['IP address', ip], ['When', accraTime()]],
    }),
  };
}

export function pwChangedMail(device: string, ip: string) {
  return {
    subject: 'Your FULLPOT Admin password was changed',
    html: renderMail({
      tone: 'security', kicker: 'Password changed', title: 'Your password was changed', preheader: 'Other devices were signed out.',
      lead: 'Your FULLPOT Admin password was just changed, and every other device was signed out.',
      facts: [['Device', device], ['IP address', ip], ['When', accraTime()]],
    }),
  };
}
