const API = 'https://rgnftbxbecdybntpvatr.supabase.co/functions/v1/public-event';
const SUPABASE_IMAGE_PREFIX = 'https://rgnftbxbecdybntpvatr.supabase.co/';
const PAGE_ORIGIN = 'https://sirkl.app/event';
const DEFAULT_OG_IMAGE = 'https://sirkl.app/assets/og-image.jpg';
const APP_STORE = 'https://apps.apple.com/us/app/sirkl-private-groups/id6781485563';
const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.sirkl.app&pcampaignid=web_share';
const TZ = 'America/Los_Angeles';
const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=600';
const LOCATION_FALLBACK = 'Location in the Sirkl app';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function asText(value) {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function httpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch (err) {
    return '';
  }
}

function supabaseImage(value) {
  const url = httpsUrl(value);
  return url.startsWith(SUPABASE_IMAGE_PREFIX) ? url : '';
}

function readId(req) {
  const raw = req.query && req.query.id;
  const fromQuery = Array.isArray(raw) ? raw[0] : raw;
  if (typeof fromQuery === 'string' && fromQuery.trim()) return fromQuery.trim();
  try {
    const url = new URL(req.url || '/', 'https://sirkl.app');
    return (url.searchParams.get('id') || '').trim();
  } catch (err) {
    return '';
  }
}

function tzParts(date, options) {
  const map = {};
  new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: TZ }, options))
    .formatToParts(date)
    .forEach(function (part) {
      if (part.type !== 'literal') map[part.type] = part.value;
    });
  return map;
}

function cleanSpace(value) {
  return String(value).replace(/[\u202f\u00a0]/g, ' ').replace(/\s+/g, ' ').trim();
}

function formatClock(date) {
  const map = tzParts(date, { hour: 'numeric', minute: '2-digit', hour12: true });
  return cleanSpace((map.hour || '') + ':' + (map.minute || '00') + ' ' + (map.dayPeriod || ''));
}

function formatDay(date) {
  const map = tzParts(date, { weekday: 'short', month: 'short', day: 'numeric' });
  return cleanSpace((map.weekday || '') + ', ' + (map.month || '') + ' ' + (map.day || ''));
}

function laDateKey(date) {
  const map = tzParts(date, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return map.year + '-' + map.month + '-' + map.day;
}

function formatWhen(startsAt, endsAt) {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return '';
  const startText = formatDay(start) + ' · ' + formatClock(start);
  if (!endsAt) return startText;
  const end = new Date(endsAt);
  if (Number.isNaN(end.getTime())) return startText;
  if (laDateKey(start) === laDateKey(end)) return startText + ' – ' + formatClock(end);
  return startText + ' – ' + formatDay(end) + ' · ' + formatClock(end);
}

function locationText(city) {
  const value = asText(city).trim();
  return value || LOCATION_FALLBACK;
}

function memberCount(event) {
  if (!event || typeof event !== 'object') return null;
  const raw = event.sirkl_member_count != null ? event.sirkl_member_count : event.member_count;
  const count = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() ? Number(raw) : NaN;
  if (!Number.isFinite(count) || count < 0) return null;
  return Math.round(count);
}

function membersLabel(count) {
  return count === 1 ? '1 member' : count + ' members';
}

function pageUrl(id) {
  return PAGE_ORIGIN + '?id=' + encodeURIComponent(id);
}

function attr(value) {
  return escapeHtml(cleanSpace(asText(value)));
}

function textBlock(value) {
  return escapeHtml(asText(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
}

function limitDescription(value) {
  const text = asText(value).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (text.length <= 300) return { text: text, shortened: false };
  const head = text.slice(0, 300);
  const endsOnBoundary = /\s/.test(head.charAt(head.length - 1)) || /\s/.test(text.charAt(300));
  let shortened = head;
  if (!endsOnBoundary) {
    const boundary = head.search(/\s\S*$/);
    if (boundary > 0) shortened = head.slice(0, boundary);
  }
  return { text: shortened.replace(/\s+$/, '') + '…', shortened: true };
}

const PIN = '<svg class="pin" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';

function storeButtons() {
  return (
    '<div class="actions">' +
      '<a class="btn primary" href="' + escapeHtml(APP_STORE) + '">Get Sirkl for iPhone</a>' +
      '<a class="btn primary" href="' + escapeHtml(PLAY_STORE) + '">Get Sirkl for Android</a>' +
    '</div>'
  );
}

function shell(options) {
  const title = options.title || 'Sirkl';
  const description = options.description || '';
  const image = options.image || DEFAULT_OG_IMAGE;
  const robots = options.noindex ? '<meta name="robots" content="noindex">' : '';
  const url = options.url || '';
  const urlTag = url ? '<meta property="og:url" content="' + attr(url) + '">' : '';
  const canonical = url ? '<link rel="canonical" href="' + attr(url) + '">' : '';

  return '<!DOCTYPE html>\n' +
    '<html lang="en">\n' +
    '<head>\n' +
    '  <meta charset="utf-8">\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '  <meta name="theme-color" content="#0f172a">\n' +
    '  ' + robots + '\n' +
    '  <title>' + attr(title) + '</title>\n' +
    '  <meta name="description" content="' + attr(description) + '">\n' +
    '  ' + canonical + '\n' +
    '  <meta property="og:type" content="website">\n' +
    '  <meta property="og:site_name" content="Sirkl">\n' +
    '  ' + urlTag + '\n' +
    '  <meta property="og:title" content="' + attr(title) + '">\n' +
    '  <meta property="og:description" content="' + attr(description) + '">\n' +
    '  <meta property="og:image" content="' + attr(image) + '">\n' +
    '  <meta name="twitter:card" content="summary_large_image">\n' +
    '  <meta name="twitter:title" content="' + attr(title) + '">\n' +
    '  <meta name="twitter:description" content="' + attr(description) + '">\n' +
    '  <meta name="twitter:image" content="' + attr(image) + '">\n' +
    '  <link rel="icon" href="/assets/logo.png" type="image/png">\n' +
    '  <link rel="stylesheet" href="/assets/fonts/fonts.css">\n' +
    '  <style>\n' + CSS + '\n  </style>\n' +
    '</head>\n' +
    '<body>\n' +
    '  <main class="wrap">\n' +
    options.body +
    '\n  </main>\n' +
    '  <footer class="legal-footer">\n' +
    '    <a href="/privacy">Privacy Policy</a>\n' +
    '    <span aria-hidden="true">·</span>\n' +
    '    <a href="/terms">Terms of Service</a>\n' +
    '    <span aria-hidden="true">·</span>\n' +
    '    <a href="/delete-account">Delete Account</a>\n' +
    '  </footer>\n' +
    '</body>\n' +
    '</html>\n';
}

const CSS = [
  ':root {',
  '  --teal: #2dd4bf;',
  '  --teal-deep: #14b8a6;',
  '  --navy: #0f172a;',
  '  --muted: #64748b;',
  '  --line: #e2e8f0;',
  '  --bg: #f8fafc;',
  '}',
  '* { box-sizing: border-box; }',
  'html, body { margin: 0; min-height: 100%; }',
  'body {',
  '  min-height: 100dvh;',
  '  background: radial-gradient(1200px 500px at 50% -10%, rgba(45, 212, 191, 0.18), transparent 55%), var(--bg);',
  '  color: var(--navy);',
  '  font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;',
  '  -webkit-font-smoothing: antialiased;',
  '}',
  'img { max-width: 100%; }',
  'a:focus-visible, .btn:focus-visible { outline: 3px solid rgba(45, 212, 191, 0.7); outline-offset: 2px; }',
  '.wrap { width: 100%; max-width: 600px; margin: 0 auto; padding: 28px 20px 8px; }',
  '.hero { display: block; width: 100%; height: auto; margin: 0 0 18px; border-radius: 18px; background: #fff; }',
  'h1 { margin: 0; font-size: clamp(1.6rem, 5vw, 2rem); font-weight: 800; letter-spacing: -0.03em; line-height: 1.2; overflow-wrap: anywhere; }',
  '.when { margin: 12px 0 0; color: var(--muted); font-size: 1rem; font-weight: 600; }',
  '.place { display: flex; align-items: flex-start; gap: 8px; margin: 8px 0 0; color: var(--navy); font-size: 1rem; font-weight: 600; line-height: 1.4; }',
  '.pin { flex: 0 0 auto; margin-top: 2px; color: var(--teal-deep); }',
  '.desc { margin: 18px 0 0; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.5; font-size: 1.02rem; }',
  '.read-more { margin: 8px 0 0; font-size: 0.95rem; line-height: 1.45; }',
  '.host { margin-top: 22px; padding: 16px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06); }',
  '.host-kicker { margin: 0 0 12px; color: var(--muted); font-size: 0.95rem; font-weight: 600; }',
  '.host-row { display: flex; align-items: center; gap: 12px; min-width: 0; }',
  '.host-icon { width: 48px; height: 48px; flex: 0 0 48px; border-radius: 50%; object-fit: cover; background: var(--bg); }',
  '.host-text { min-width: 0; }',
  '.host-name { margin: 0; font-size: 1.05rem; font-weight: 800; letter-spacing: -0.02em; overflow-wrap: anywhere; }',
  '.host-parent, .host-members { margin: 3px 0 0; color: var(--muted); font-size: 0.92rem; font-weight: 600; overflow-wrap: anywhere; }',
  '.actions { display: flex; flex-direction: column; gap: 12px; margin-top: 28px; }',
  '.btn { display: block; width: 100%; padding: 16px 18px; border-radius: 14px; border: 1.5px solid var(--teal); background: var(--teal); color: var(--navy); font: inherit; font-size: 1.02rem; font-weight: 800; line-height: 1.2; text-decoration: none; text-align: center; box-shadow: 0 10px 24px rgba(45, 212, 191, 0.35); }',
  '.btn:active { transform: scale(0.985); }',
  '.hint { margin: 16px 0 0; color: var(--muted); font-size: 0.95rem; line-height: 1.45; text-align: center; }',
  '.hint a, .read-more a { color: var(--teal-deep); font-weight: 700; }',
  '.notice { margin: 8px 0 0; font-size: clamp(1.45rem, 5vw, 1.8rem); }',
  '.ended-title { margin: 12px 0 0; font-size: 1.15rem; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }',
  '.legal-footer { max-width: 600px; margin: 0 auto; padding: 20px 20px 32px; text-align: center; font-size: 15px; line-height: 1.4; }',
  '.legal-footer a { color: var(--muted); text-decoration: none; }',
  '.legal-footer a:hover { color: var(--navy); }',
  '.legal-footer span { margin: 0 0.35em; color: #94a3b8; }',
].join('\n');

function okBody(event, id) {
  const title = asText(event.title).trim();
  const when = formatWhen(event.starts_at, event.ends_at);
  const place = locationText(event.city);
  const description = limitDescription(event.description);
  const appHref = 'sirkl://event?id=' + encodeURIComponent(asText(id));
  const sirklName = asText(event.sirkl_name).trim();
  const parentName = asText(event.parent_name).trim();
  const count = memberCount(event);
  const image = supabaseImage(event.image_url);
  const icon = supabaseImage(event.sirkl_icon_url) || '/assets/logo.png';
  const approval = event.join_requires_approval === true;
  const action = approval ? 'request to join' : 'join';

  let html = '';
  if (image) {
    html += '<img class="hero" src="' + escapeHtml(image) + '" alt="' + attr(title || 'Event') + '">';
  }
  html += '<h1>' + textBlock(title || 'Event') + '</h1>';
  if (when) html += '<p class="when">' + textBlock(when) + '</p>';
  html += '<p class="place">' + PIN + '<span>' + textBlock(place) + '</span></p>';
  if (description.text.trim()) {
    html += '<p class="desc">' + textBlock(description.text) + '</p>';
    if (description.shortened) {
      html += '<p class="read-more"><a href="' + escapeHtml(appHref) + '">Read more in the Sirkl app</a></p>';
    }
  }
  html += '<section class="host">';
  html += '<p class="host-kicker">Hosted in</p>';
  html += '<div class="host-row">';
  html += '<img class="host-icon" src="' + escapeHtml(icon) + '" alt="">';
  html += '<div class="host-text">';
  html += '<p class="host-name">' + textBlock(sirklName || 'Sirkl') + '</p>';
  if (parentName) html += '<p class="host-parent">Part of ' + textBlock(parentName) + '</p>';
  if (count != null) html += '<p class="host-members">' + textBlock(membersLabel(count)) + '</p>';
  html += '</div></div></section>';
  html += storeButtons();
  html += '<p class="hint">Already have Sirkl? <a href="' + escapeHtml(appHref) + '">Open the app</a> and find ' +
    textBlock(sirklName || 'this Sirkl') +
    ' in Discover to ' + action + ' and RSVP.</p>';
  return html;
}

function endedBody(event) {
  const title = asText(event && event.title).trim();
  let html = '<h1 class="notice">This event has ended</h1>';
  if (title) html += '<p class="ended-title">' + textBlock(title) + '</p>';
  html += storeButtons();
  return html;
}

function unavailableBody() {
  return '<h1 class="notice">This event isn\'t available</h1>' + storeButtons();
}

function previewCopy(event) {
  const title = asText(event.title).trim() || 'Sirkl event';
  const when = formatWhen(event.starts_at, event.ends_at);
  const place = locationText(event.city);
  const host = asText(event.sirkl_name).trim() || 'Sirkl';
  const parts = [];
  if (when) parts.push(when);
  parts.push(place);
  parts.push('Hosted in ' + host + ' on Sirkl');
  return {
    title: title,
    description: parts.join(' · '),
    image: supabaseImage(event.image_url) || supabaseImage(event.sirkl_icon_url) || DEFAULT_OG_IMAGE,
  };
}

function buildPage(status, id, event) {
  const record = event && typeof event === 'object' && !Array.isArray(event) ? event : {};
  if (status === 'ok') {
    const preview = previewCopy(record);
    return shell({
      title: preview.title,
      description: preview.description,
      image: preview.image,
      url: id ? pageUrl(id) : '',
      body: okBody(record, id),
    });
  }
  if (status === 'ended') {
    const title = asText(record.title).trim() || 'This event has ended';
    return shell({
      title: title,
      description: 'This event has ended',
      image: supabaseImage(record.image_url) || supabaseImage(record.sirkl_icon_url) || DEFAULT_OG_IMAGE,
      url: id ? pageUrl(id) : '',
      body: endedBody(record),
    });
  }
  return shell({
    title: "This event isn't available",
    description: "This event isn't available",
    image: DEFAULT_OG_IMAGE,
    noindex: true,
    body: unavailableBody(),
  });
}

async function loadEvent(id) {
  const endpoint = new URL(API);
  endpoint.searchParams.set('id', id);
  const response = await fetch(endpoint, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { status: 'unavailable' };
  if (data.status === 'ok' || data.status === 'ended' || data.status === 'unavailable') return data;
  return { status: 'unavailable' };
}

async function handler(req, res) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
    res.setHeader('Cache-Control', CACHE_CONTROL);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Method not allowed');
    return;
  }

  const id = readId(req);
  let status = 'unavailable';
  let event = null;
  if (id) {
    try {
      const data = await loadEvent(id);
      status = data.status;
      event = data;
    } catch (err) {
      status = 'unavailable';
      event = null;
    }
  }

  const html = buildPage(status, id, event);
  res.statusCode = status === 'unavailable' ? 404 : 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', CACHE_CONTROL);
  if (method === 'HEAD') {
    res.end();
    return;
  }
  res.end(html);
}

module.exports = handler;
