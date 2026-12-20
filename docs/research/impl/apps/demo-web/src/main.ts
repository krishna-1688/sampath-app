// Clickable demo of the Sampath shopping experience. The screens call the same typed API as the mobile app;
// the API runs the real migrations + seed in PGlite (Postgres compiled to WebAssembly) inside this page.
import { PGlite } from '@electric-sql/pglite';
import { discovery, pgliteAdapter, loadDemoDatabase, withTiming, type Discovery, type PgliteAdapter, type Item, type HomeSection, type Quote, type SearchResult, type SortKey, type RpcCall } from '@sampath/api';
import { rupees, nextSlot, slotLabel, setQty, qtyOf, itemCount, pickName, pickTitle, t, type Cart, type Lang } from '@sampath/shared';

type Route =
  | { s: 'home' } | { s: 'search'; q: string } | { s: 'cats' } | { s: 'cat'; id: number; sort: SortKey }
  | { s: 'product'; id: string } | { s: 'cart' } | { s: 'placed' };

interface State { lang: Lang; zone: 'A' | 'B' | 'C'; cart: Cart; route: Route; back: Route[] }
const hot = (self as any).claude?.hot;
const saved: Partial<State> = hot?.data ?? {};
const st: State = {
  lang: saved.lang ?? 'ta', zone: saved.zone ?? 'A', cart: saved.cart ?? [],
  route: saved.route && saved.route.s !== 'placed' ? saved.route : { s: 'home' }, back: [],
};
hot?.snapshot?.(() => ({ lang: st.lang, zone: st.zone, cart: st.cart, route: st.route }));

const $ = (id: string) => document.getElementById(id)!;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const L = () => t(st.lang);
const nm = (r: { name_ta?: string | null; name_en: string }) => esc(pickName(r, st.lang));
const ZONES = { A: 'Zone A · 0–3 km', B: 'Zone B · 3–6 km', C: 'Zone C · 6–10 km' } as const;

// ───────── database + API ─────────
const calls: RpcCall[] = [];
let lastSearch: SearchResult | null = null;
let db!: PGlite, port!: PgliteAdapter, api!: Discovery;
const itemCache = new Map<string, Item>();
const remember = <T extends Item[]>(items: T) => { items.forEach(i => itemCache.set(i.id, i)); return items; };

// ───────── small views ─────────
const CAT_HUE: Record<number, number> = { 1: 38, 12: 38, 13: 30, 2: 12, 14: 20, 15: 4, 3: 48, 4: 205, 5: 120, 6: 25, 7: 32, 8: 190, 9: 260, 10: 330, 11: 15 };
const glyph = (s: string) => { try { return [...new (Intl as any).Segmenter('ta', { granularity: 'grapheme' }).segment(s)][0]?.segment ?? s[0]; } catch { return s[0]; } };
const tile = (i: { name_ta: string; name_en: string; category_id?: number }, big = false) => {
  const h = CAT_HUE[i.category_id ?? 0] ?? 40;
  return `<div class="tile${big ? ' big' : ''}" style="--h:${h}" aria-hidden="true"><span>${esc(glyph(i.name_ta || i.name_en))}</span></div>`;
};
const mainVariant = (i: Item) => i.variants.find(v => v.id === i.suggested_variant_id) ?? i.variants.find(v => v.available) ?? i.variants[0];
function stepper(i: Item, vid = mainVariant(i)?.id) {
  const v = i.variants.find(x => x.id === vid);
  if (!v || !v.available) return `<span class="oos">${esc(L().unavailable)}</span>`;
  const q = qtyOf(st.cart, v.id);
  if (!q) return `<button class="add" data-act="add" data-p="${esc(i.id)}" data-v="${esc(v.id)}">${esc(L().add)}</button>`;
  return `<span class="step"><button data-act="dec" data-p="${esc(i.id)}" data-v="${esc(v.id)}" aria-label="less">−</button><b>${q}</b><button data-act="inc" data-p="${esc(i.id)}" data-v="${esc(v.id)}" aria-label="more">+</button></span>`;
}
function card(i: Item, note = '') {
  const v = mainVariant(i);
  return `<article class="card${i.available ? '' : ' dim'}">
    <button class="open" data-act="product" data-p="${esc(i.id)}">${tile(i)}${v && v.off_pct ? `<i class="off">${v.off_pct}% off</i>` : ''}
      <span class="nm">${nm(i)}</span><span class="sz">${esc(v?.size)}${note ? ` · ${esc(note)}` : ''}</span></button>
    <div class="buy"><span class="pr">${v ? rupees(v.price) : ''}${v && v.mrp > v.price ? `<s>${rupees(v.mrp)}</s>` : ''}</span>${stepper(i, v?.id)}</div>
  </article>`;
}
const rail = (title: string, items: Item[], note?: (i: Item) => string) =>
  items.length ? `<section class="sec"><h3>${esc(title)}</h3><div class="rail">${remember(items).map(i => card(i, note?.(i))).join('')}</div></section>` : '';
const grid = (items: Item[]) => `<div class="grid">${remember(items).map(i => card(i)).join('')}</div>`;

// ───────── screens ─────────
async function home() {
  const feed = await api.homeFeed(st.zone);
  return feed.map((s: HomeSection) => {
    const title = pickTitle(s, st.lang);
    switch (s.kind) {
      case 'banner_carousel': return `<div class="banners">${s.items.map((b, n) => `<button class="banner b${n % 3}" data-act="link" data-link="${esc(b.link)}">
          <span>${esc(pickTitle(b, st.lang))}</span>${b.sponsor ? `<small>Ad · ${esc(b.sponsor)}</small>` : ''}</button>`).join('')}</div>`;
      case 'list_photo_cta': return `<button class="cta" data-act="photo"><b>${esc(title)}</b><span>${st.lang === 'ta' ? 'பட்டியலை அனுப்புங்கள், கடை எடுத்து வைக்கும். காலை 11க்குள் அனுப்பினால் இன்றே.' : 'Send your handwritten list; the shop packs it. Before 11 AM comes today.'}</span></button>`;
      case 'category_grid': return `<section class="sec"><h3>${esc(title)}</h3><div class="cats">${s.items.map(c => `<button data-act="cat" data-c="${c.id}">${tile({ ...c, category_id: c.id })}<span>${nm(c)}</span></button>`).join('')}</div></section>`;
      case 'buy_again': return rail(title, s.items, i => (st.lang === 'ta' ? `${i.times} முறை` : `${i.times}× bought`));
      case 'kit_rail': return '';
      default: return rail(title, s.items as Item[]);
    }
  }).join('');
}

async function search(q: string) {
  const box = `<form id="sf" class="sbox"><input id="sq" type="search" autocomplete="off" value="${esc(q)}" placeholder="${esc(L().searchHint)}" aria-label="Search"><div id="sugg" class="sugg" hidden></div></form>`;
  const chips = ['paal', 'milk', 'bread', 'chips', 'cold drink', 'maggi', 'atta', 'rice', 'eggs', 'choclate', 'snacks', 'cooking oil', 'nallenai', 'xyzqwe']
    .map(c => `<button class="chip" data-act="q" data-q="${esc(c)}">${esc(c)}</button>`).join('');
  if (!q.trim()) { lastSearch = null; return box + `<p class="hint">${st.lang === 'ta' ? 'முயற்சிக்கவும்:' : 'Try:'}</p><div class="chips">${chips}</div>`; }
  const r = await api.search(q);
  lastSearch = r;
  remember(r.items);
  let head = '';
  if (r.corrected) head = `<p class="hint">${esc(L().showingFor)} <b>${esc(r.showing_for)}</b> · ${st.lang === 'ta' ? 'தேடியது' : 'you typed'} “${esc(q)}”</p>`;
  if (r.can_request) return box + `<div class="empty"><b>${esc(L().noResults)}</b><p>“${esc(q)}”</p><button class="primary" data-act="ask" data-q="${esc(q)}">${esc(L().askShop)}</button></div><div class="chips">${chips}</div>`;
  return box + head + grid(r.items);
}

async function cats() {
  const feed = await api.homeFeed(st.zone);
  const g = feed.find(s => s.kind === 'category_grid');
  return g && g.kind === 'category_grid'
    ? `<div class="catlist">${g.items.map(c => `<button data-act="cat" data-c="${c.id}">${tile({ ...c, category_id: c.id })}<span>${nm(c)}</span></button>`).join('')}</div>` : '';
}

async function category(id: number, sort: SortKey) {
  const items = await api.category(id, sort, 40);
  const sorts = (Object.keys(L().sort) as SortKey[]).map(k => `<button class="chip${k === sort ? ' on' : ''}" data-act="sort" data-c="${id}" data-sort="${k}">${esc(L().sort[k])}</button>`).join('');
  return `<div class="chips">${sorts}</div>` + grid(items);
}

let pdpVariant = '';
async function product(id: string) {
  const [i, sim, bt] = await Promise.all([api.product(id), api.similar(id), api.boughtTogether(id), api.logView(id)]);
  if (i) itemCache.set(i.id, i);
  if (!i) return `<p class="hint">Not found</p>`;
  if (!i.variants.some(v => v.id === pdpVariant)) pdpVariant = mainVariant(i)?.id ?? '';
  const v = i.variants.find(x => x.id === pdpVariant)!;
  const sizes = i.variants.map(x => `<button class="size${x.id === v.id ? ' on' : ''}${x.available ? '' : ' na'}" data-act="size" data-v="${esc(x.id)}">
      <b>${esc(x.size)}</b><span>${rupees(x.price)}</span>${x.off_pct ? `<i>${x.off_pct}% off</i>` : ''}</button>`).join('');
  return `<div class="pdp">${tile(i, true)}
      <h2>${nm(i)}</h2><p class="sub">${esc(st.lang === 'ta' ? i.name_en : i.name_ta)}${i.brand ? ` · ${esc(i.brand)}` : ''}</p>
      <div class="sizes">${sizes}</div>
      <div class="buy big"><span class="pr">${rupees(v.price)}${v.mrp > v.price ? `<s>MRP ${rupees(v.mrp)}</s>` : ''}</span>${stepper(i, v.id)}</div>
    </div>${rail(L().together, bt)}${rail(L().similar, sim)}`;
}

let lastQuote: Quote | null = null;
async function cart() {
  if (!st.cart.length) { lastQuote = null; return `<div class="empty"><b>${esc(L().emptyCart)}</b><button class="primary" data-act="go" data-s="home">${esc(L().home)}</button></div>`; }
  const q = await api.quote(st.cart, st.zone);
  lastQuote = q;
  const [fill, sugg] = await Promise.all([
    q.free_delivery_gap > 0 ? api.fillers(q.free_delivery_gap, st.cart, 6) : Promise.resolve([] as Item[]),
    api.cartSuggestions(st.cart, 8),
  ]);
  const freeAt = q.subtotal - q.promo_discount + q.free_delivery_gap;
  const pct = Math.min(100, Math.round(((q.subtotal - q.promo_discount) / Math.max(freeAt, 1)) * 100));
  const lines = q.lines.map(l => {
    const i = itemCache.get(l.product_id);
    const issue = l.issue === 'unavailable' ? `<em>${esc(L().unavailable)}</em>` : l.issue === 'max_qty' ? `<em>max ${l.qty}</em>` : '';
    return `<li class="${l.available ? '' : 'dim'}">${tile({ name_ta: l.name_ta, name_en: l.name_en, category_id: i?.category_id })}
      <span class="ln"><b>${nm(l)}</b><small>${esc(l.size)} ${issue}</small></span>
      <span class="step"><button data-act="dec" data-p="${esc(l.product_id)}" data-v="${esc(l.variant_id)}" aria-label="less">−</button><b>${l.asked_qty}</b><button data-act="inc" data-p="${esc(l.product_id)}" data-v="${esc(l.variant_id)}" aria-label="more">+</button></span>
      <span class="lt">${rupees(l.line_total)}</span></li>`;
  }).join('');
  const nudges = q.nudges.map(n => `<p class="nudge">${n.kind === 'add_qty'
      ? (st.lang === 'ta' ? `இன்னும் ${n.qty} சேர்த்தால்: ` : `Add ${n.qty} more for `) + esc(pickTitle(n, st.lang))
      : (st.lang === 'ta' ? `இன்னும் ${rupees(n.amount!)} வாங்கினால்: ` : `Spend ${rupees(n.amount!)} more for `) + esc(pickTitle(n, st.lang))}</p>`).join('')
    + q.gifts.map(g => `<p class="nudge ok">${st.lang === 'ta' ? 'இலவசம்: ' : 'Free gift: '}${esc(pickTitle(g, st.lang))}</p>`).join('');
  const slot = nextSlot(new Date());
  const row = (k: string, v: string, cls = '') => `<div class="row ${cls}"><span>${esc(k)}</span><span>${v}</span></div>`;
  return `<div class="bar"><p>${q.free_delivery_gap > 0 ? `${esc(L().freeDeliveryGap)}: <b>${rupees(q.free_delivery_gap)}</b>` : `<b>${esc(L().freeDelivery)} ✓</b>`}</p><i style="width:${pct}%"></i></div>
    ${rail(st.lang === 'ta' ? `${rupees(q.free_delivery_gap)} சேர்க்க` : `Add ${rupees(q.free_delivery_gap)} and delivery is free`, fill)}
    <ul class="lines">${lines}</ul>${nudges}
    ${rail(L().youMayNeed, sugg)}
    <section class="bill">
      ${row(L().subtotal, rupees(q.subtotal))}
      ${q.savings_vs_mrp > 0 ? row(L().savings, '−' + rupees(q.savings_vs_mrp), 'save') : ''}
      ${q.promotions.map(p => row(pickTitle(p, st.lang), '−' + rupees(p.amount), 'save')).join('')}
      ${row(L().deliveryFee + ` (${q.zone})`, q.delivery_fee ? rupees(q.delivery_fee) : esc(L().freeDelivery))}
      ${row(L().total, rupees(q.total), 'tot')}
      <p class="slot">${esc(slot.day === 'today' ? L().slotToday : L().slotTomorrow)} ${esc(slotLabel(slot))} · ${esc(L().cod)}</p>
      ${q.below_min ? `<p class="warn">${esc(L().minOrder)} ${rupees(q.min_order)}</p>` : ''}
      <button class="primary wide" data-act="place" ${q.below_min ? 'disabled' : ''}>${esc(L().checkout)} · ${rupees(q.total)}</button>
    </section>`;
}

function placed() {
  const s = nextSlot(new Date());
  return `<div class="empty"><b>${st.lang === 'ta' ? 'ஆர்டர் முன்னோட்டம்' : 'Order preview'}</b>
    <p>${esc(s.day === 'today' ? L().slotToday : L().slotTomorrow)} ${esc(slotLabel(s))} (${esc(s.date)})</p>
    <p class="hint">${st.lang === 'ta' ? 'இது டெமோ. ஆர்டர் எங்கும் அனுப்பப்படவில்லை.' : 'This is a demo. No order was sent anywhere.'}</p>
    <button class="primary" data-act="go" data-s="home">${esc(L().home)}</button></div>`;
}

// ───────── shell ─────────
const titles = (r: Route) => ({ home: 'Sampath', search: st.lang === 'ta' ? 'தேடல்' : 'Search', cats: L().categories, cat: L().categories, product: '', cart: L().cart, placed: L().cart }[r.s]);
let token = 0;
async function render() {
  const my = ++token;
  const r = st.route;
  const slot = nextSlot(new Date());
  const mins = slot.minutesToCutoff;
  $('slot').textContent = mins != null
    ? (st.lang === 'ta' ? `${Math.floor(mins / 60)}ம ${mins % 60}நி-க்குள் ஆர்டர் → இன்று ${slotLabel(slot)}` : `Order in ${Math.floor(mins / 60)}h ${mins % 60}m → today ${slotLabel(slot)}`)
    : (st.lang === 'ta' ? `அடுத்த டெலிவரி: நாளை ${slotLabel(slot)}` : `Next delivery: tomorrow ${slotLabel(slot)}`);
  $('zone').textContent = ZONES[st.zone];
  $('lang').textContent = st.lang === 'ta' ? 'EN' : 'த';
  $('ttl').textContent = titles(r) ?? '';
  $('backb').hidden = !st.back.length;
  ($('sbtn') as HTMLElement).hidden = r.s === 'search';
  const n = itemCount(st.cart);
  $('cartn').textContent = n ? String(n) : '';
  document.querySelectorAll<HTMLElement>('nav [data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === r.s || (r.s === 'cat' && b.dataset.s === 'cats')));
  try {
    const html = r.s === 'home' ? await home() : r.s === 'search' ? await search(r.q) : r.s === 'cats' ? await cats()
      : r.s === 'cat' ? await category(r.id, r.sort) : r.s === 'product' ? await product(r.id) : r.s === 'cart' ? await cart() : placed();
    if (my !== token) return;
    const scr = $('scr');
    const keep = r.s === 'search' ? (document.getElementById('sq') as HTMLInputElement | null) : null;
    const caret = keep?.selectionStart ?? null;
    scr.innerHTML = html;
    if (r.s === 'search') { const i = $('sq') as HTMLInputElement; if (keep || !r.q) { i.focus(); if (caret != null) i.setSelectionRange(caret, caret); } }
  } catch (e) {
    $('scr').innerHTML = `<p class="warn">${esc((e as Error).message)}</p>`;
  }
  renderPanel();
  hot?.snapshot?.(() => ({ lang: st.lang, zone: st.zone, cart: st.cart, route: st.route }));
}
function go(r: Route, push = true) {
  if (push && JSON.stringify(r) !== JSON.stringify(st.route)) st.back.push(st.route);
  st.route = r; $('scr').scrollTop = 0; render();
}

// "Under the hood": which SQL functions ran, how long they took, and why search ranked things as it did.
const EXPLAIN: Record<Route['s'], string> = {
  home: 'home_feed() assembles the screen on the server: banners (one sponsored), the photo-list card, buy-again ranked by how overdue each item is, categories, rails. Change the zone to see the town-only rail in zone C.',
  search: 'search_products() folds Tanglish, expands synonyms (paal → milk), scores name, alias and category words, adds popularity, past purchases and stock, then fixes typos with trigram similarity. Nothing found → product_requests.',
  cats: 'Categories come from the same table the owner edits in the admin app.',
  cat: 'category_listing() keeps in-stock items first, then the chosen sort, then 30-day popularity.',
  product: 'similar_products() uses the same leaf category and a close price. bought_together() uses co-purchase cosine similarity from past orders, topped up with category rules for new items. Opening a product logs a view.',
  cart: 'cart_quote() prices the cart on the server: unavailable items, max quantity, promotions, the zone fee and the free-delivery gap. free_delivery_fillers() picks items priced just above the gap.',
  placed: 'Checkout preview only: the slot rule is order before 1 PM IST → today 4–7 PM, otherwise tomorrow 10 AM–1 PM.',
};
function renderPanel() {
  const p = document.getElementById('how');
  if (!p) return;
  const log = calls.slice(0, 8).map(c => `<li><code>${esc(c.fn)}</code><span>${c.ok ? `${c.ms.toFixed(0)} ms` : 'error'}</span></li>`).join('');
  let extra = '';
  if (st.route.s === 'search' && lastSearch?.items.length) {
    const top = lastSearch.items.slice(0, 6);
    const max = Math.max(...top.map(i => i.score ?? 0), 0.01);
    extra = `<h4>Score, top ${top.length}</h4><ul class="scores">${top.map(i => `<li><span>${esc(i.name_en)}</span><i style="width:${Math.round(((i.score ?? 0) / max) * 100)}%"></i><b>${(i.score ?? 0).toFixed(2)}</b></li>`).join('')}</ul>
      <p class="small">0.65 text + 0.15 popularity + 0.10 bought before + 0.10 in stock + owner boost.</p>`;
  }
  if (st.route.s === 'cart' && lastQuote) {
    extra = `<h4>Quote</h4><p class="small">Zone ${esc(lastQuote.zone)} · minimum ${rupees(lastQuote.min_order)} · fee ${rupees(lastQuote.delivery_fee)} · gap to free delivery ${rupees(lastQuote.free_delivery_gap)}</p>`;
  }
  p.innerHTML = `<p>${esc(EXPLAIN[st.route.s])}</p>${extra}<h4>SQL functions called</h4><ul class="log">${log}</ul>`;
}

function setLine(pid: string, vid: string, delta: number) {
  const i = itemCache.get(pid);
  const max = i?.variants.find(v => v.id === vid)?.max_qty ?? 99;
  st.cart = setQty(st.cart, { variantId: vid, productId: pid }, qtyOf(st.cart, vid) + delta, max);
  render();
}

let toastT = 0;
function toast(msg: string) { const el = $('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = window.setTimeout(() => (el.hidden = true), 2600); }

document.addEventListener('click', async e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!(e.target as HTMLElement).closest('.sbox')) { const sg = document.getElementById('sugg'); if (sg) sg.hidden = true; }
  if (!b) return;
  const d = b.dataset;
  switch (d.act) {
    case 'go': st.back = []; go(d.s === 'search' ? { s: 'search', q: '' } : ({ s: d.s } as Route), false); break;
    case 'search': go({ s: 'search', q: '' }); break;
    case 'q': go({ s: 'search', q: d.q! }, st.route.s !== 'search'); break;
    case 'cat': go({ s: 'cat', id: Number(d.c), sort: 'popular' }); break;
    case 'sort': go({ s: 'cat', id: Number(d.c), sort: d.sort as SortKey }, false); break;
    case 'product': pdpVariant = ''; go({ s: 'product', id: d.p! }); break;
    case 'size': pdpVariant = d.v!; render(); break;
    case 'add': case 'inc': setLine(d.p!, d.v!, 1); break;
    case 'dec': setLine(d.p!, d.v!, -1); break;
    case 'back': { const r = st.back.pop(); if (r) go(r, false); break; }
    case 'lang': st.lang = st.lang === 'ta' ? 'en' : 'ta'; render(); break;
    case 'zone': st.zone = st.zone === 'A' ? 'B' : st.zone === 'B' ? 'C' : 'A'; render(); break;
    case 'ask': await api.requestProduct(d.q!); toast(L().asked); break;
    case 'photo': toast(st.lang === 'ta' ? 'செயலியில் இது கேமராவைத் திறக்கும்.' : 'In the app this opens the camera.'); break;
    case 'place': st.cart = []; go({ s: 'placed' }); break;
    case 'sugg': (document.getElementById('sugg') as HTMLElement).hidden = true; break;
    case 'link': {
      const [k, v] = (d.link ?? '').split(':');
      if (k === 'category') go({ s: 'cat', id: Number(v), sort: 'popular' });
      else toast(st.lang === 'ta' ? 'பொங்கல் கிட் முன்பதிவு விரைவில்' : 'Pongal kit pre-orders open soon');
      break;
    }
  }
});

// Suggestions while typing, then results on Enter.
let sugT = 0;
document.addEventListener('input', e => {
  const el = e.target as HTMLInputElement;
  if (el.id !== 'sq') return;
  clearTimeout(sugT);
  sugT = window.setTimeout(async () => {
    const box = document.getElementById('sugg');
    if (!box) return;
    const q = el.value;
    if (!q.trim()) { box.hidden = true; return; }
    const s = await api.suggest(q);
    if (el.value !== q) return;
    const rows = [
      ...s.queries.map(x => `<button type="button" data-act="q" data-q="${esc(x)}">⌕ ${esc(x)}</button>`),
      ...s.categories.map(c => `<button type="button" data-act="cat" data-c="${c.id}">${nm(c)} <small>${esc(L().categories)}</small></button>`),
      ...s.products.map(p => `<button type="button" data-act="product" data-p="${esc(p.id)}">${nm(p)}${p.from_price != null ? ` <small>${rupees(p.from_price)}</small>` : ''}</button>`),
    ];
    box.innerHTML = rows.join('') || `<p class="hint">${esc(st.lang === 'ta' ? 'Enter அழுத்தவும்' : 'Press Enter to search')}</p>`;
    box.hidden = false;
    renderPanel();
  }, 140);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  clearTimeout(sugT);
  const q = (document.getElementById('sq') as HTMLInputElement | null)?.value ?? '';
  go({ s: 'search', q }, false);
});

// ───────── boot ─────────
// The artifact host serves .wasm, .js and .txt but not .data or .tar.gz, so PGlite's filesystem image and the
// pg_trgm extension ship as base64 text (the filesystem image gzipped first) and are handed to PGlite in memory.
const here = (f: string) => new URL(f, import.meta.url);
let got = 0;
async function text(f: string, msg: HTMLElement) {
  const r = await fetch(here(f));
  if (!r.ok || !r.body) throw new Error(`${f}: ${r.status}`);
  const rd = r.body.getReader(), parts: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length;
    msg.textContent = `Downloading the database files… ${(got / 1e6).toFixed(1)} MB`;
  }
  return new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer());
}
const unb64 = (b: string) => { const s = atob(b.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const gunzip = (u: Uint8Array) => new Response(new Blob([u as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();

(async () => {
  const msg = $('boot');
  const t0 = performance.now();
  try {
    const [fsB64, trgmB64] = await Promise.all([text('./data/pglite-data.gz.b64.txt', msg), text('./data/pg_trgm.tar.gz.b64.txt', msg)]);
    const fsBundle = await gunzip(unb64(fsB64));
    const trgm = new Blob([unb64(trgmB64) as BlobPart]);
    const trgmUrl = here('./__pg_trgm.tar.gz').href;
    const realFetch = window.fetch.bind(window);
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
      String(input instanceof Request ? input.url : input) === trgmUrl ? Promise.resolve(new Response(trgm)) : realFetch(input, init)) as typeof fetch;
    msg.textContent = 'Starting Postgres in your browser…';
    db = new PGlite({ fsBundle, extensions: { pg_trgm: { name: 'pg_trgm', setup: async () => ({ bundlePath: new URL(trgmUrl) }) } } });
    await db.waitReady;
    port = pgliteAdapter(db);
    api = discovery(withTiming(port, c => { calls.unshift(c); calls.length = Math.min(calls.length, 12); renderPanel(); }));
    await loadDemoDatabase(db, async p => {
      const r = await fetch(here(`./sql/${p.split('/').pop()}.txt`));
      if (!r.ok) throw new Error(`${p}: ${r.status}`);
      return r.text();
    }, p => (msg.textContent = `Loading ${p.split('/').pop()}…`));
    const u = await db.query<{ id: string }>(`select id from profiles order by phone limit 1`);
    await port.signIn(u.rows[0].id);
    $('ready').textContent = `Database ready in ${((performance.now() - t0) / 1000).toFixed(1)} s · signed in as a sample customer with past orders`;
    msg.hidden = true;
    render();
  } catch (e) {
    msg.textContent = `Could not start the demo database: ${(e as Error).message}`;
  }
})();
