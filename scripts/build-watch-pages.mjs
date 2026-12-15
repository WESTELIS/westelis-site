// Builds one page per available watch (watch/<id>/index.html), sitemap.xml and robots.txt
// from the live WESTELIS feed. Run by GitHub Actions every hour; safe to run by hand:
//   node scripts/build-watch-pages.mjs            (fetches the live feed)
//   FEED_FILE=feed.json node scripts/build-watch-pages.mjs   (uses a saved copy)
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://westelis.com';
const FEED_URL = 'https://script.google.com/macros/s/AKfycbyngHdGrAkyT9-t7RPQ5bfvDkzMJBYQBj5wOqg6hSY-PJ5ktJn7clQLXDuJMtJRZeYAzQ/exec';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PHONE = '+18633329829';
const GA = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-QP4K1JHJ9P"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-QP4K1JHJ9P');
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a,button');if(!a)return;var h=a.getAttribute('href')||'',ev=null;
if(h.indexOf('sms:')===0)ev='text_jb';else if(h.indexOf('tel:')===0)ev='call_jb';else if(/\\/drop\\/?$|whatsapp\\.com\\/channel/.test(h))ev='watch_drop_click';
else if(/g\\.page\\/r\\//.test(h))ev='review_click';else if(/instagram\\.com/.test(h))ev='instagram_click';else if(/facebook\\.com/.test(h))ev='facebook_click';
else if(a.classList.contains('share-btn')||a.id==='share')ev='share_watch';else if(/[?&]req=/.test(h))ev='request_details_click';else if(/\\/watch\\//.test(h))ev='open_watch_page';
if(ev)gtag('event',ev,{link_text:(a.textContent||'').trim().slice(0,60),page_path:location.pathname});},true);</script>
`;


// Desktop fallback for "Text JB" links: phones open Messages; computers get a QR code + copy panel.
const SMS_DESKTOP = `<script src="/assets/sms-panel.js" defer></script>`;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = id => String(id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const size = (url, w) => String(url).replace(/=w\d+$/, '=w' + w);
const cleanDesc = d => String(d || '').replace(/Includes Watch Only\.?/i, 'Watch only.').trim();

async function loadFeed() {
  if (process.env.FEED_FILE) return JSON.parse(fs.readFileSync(process.env.FEED_FILE, 'utf8'));
  const res = await fetch(FEED_URL + '?t=' + Date.now(), { redirect: 'follow' });
  if (!res.ok) throw new Error('Feed HTTP ' + res.status);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('Feed is not a list');
  return data;
}

function brandOf(title) {
  const known = ['Audemars Piguet', 'Patek Philippe', 'Vacheron Constantin', 'Jaeger-LeCoultre', 'A. Lange & Söhne',
    'Grand Seiko', 'TAG Heuer', 'Glashütte Original', 'Glashutte Original'];
  const t = String(title || '');
  const k = known.find(b => t.toLowerCase().startsWith(b.toLowerCase()));
  return k || t.split(' ')[0] || 'WESTELIS';
}

function page(w) {
  const url = `${SITE}/watch/${slug(w.id)}/`;
  const name = [w.title, w.edition, w.reference].filter(Boolean).join(' ');
  const desc = cleanDesc(w.description);
  const photos = (w.photos || []).filter(Boolean);
  const hero = photos[0] ? size(photos[0], 1600) : `${SITE}/assets/og-card.jpg`;
  const ogImg = photos[0] ? size(photos[0], 1200) : `${SITE}/assets/og-card.jpg`;
  const price = Number(w.price) > 0 ? Number(w.price) : null;
  const metaDesc = `${name}${price ? ' · ' + money(price) : ''}. ${desc} Available now from WESTELIS, Central Florida.`.slice(0, 300);
  const sms = `sms:${PHONE}?&body=${encodeURIComponent(`Hi JB, I'm interested in the ${name} (${w.id}) on westelis.com`)}`;

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    sku: w.id,
    ...(w.reference ? { mpn: w.reference } : {}),
    brand: { '@type': 'Brand', name: brandOf(w.title) },
    description: desc,
    image: photos.slice(0, 8).map(p => size(p, 1600)),
    url,
    ...(price ? {
      offers: {
        '@type': 'Offer', url, price: String(price), priceCurrency: 'USD',
        availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/UsedCondition',
        seller: { '@type': 'Organization', name: 'WESTELIS', url: SITE + '/' }
      }
    } : {})
  };

  const thumbs = photos.length > 1 ? `<div class="thumbs">${photos.map((p, i) =>
    `<button type="button" data-src="${esc(size(p, 1600))}" aria-label="Photo ${i + 1}"><img src="${esc(size(p, 200))}" alt="" loading="lazy"></button>`).join('')}</div>` : '';

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${GA}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} | WESTELIS</title>
<meta name="description" content="${esc(metaDesc)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#071d33">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png"><link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png"><link rel="manifest" href="/site.webmanifest">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:type" content="product"><meta property="og:site_name" content="WESTELIS">
<meta property="og:url" content="${url}"><meta property="og:title" content="${esc(name)}${price ? ' · ' + money(price) : ''}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(ogImg)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${esc(ogImg)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
:root{--ink:#202527;--muted:#596063;--gold:#755528;--line:#d9d8d2;--bg:#fff;--soft:#f7f6f2}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 Arial,Helvetica,sans-serif}
a{color:inherit}header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 6%;border-bottom:1px solid var(--line)}
.wordmark{font:28px Georgia,serif;letter-spacing:5px;color:var(--gold);text-decoration:none}
nav{display:flex;gap:22px;font-size:14px}nav a{text-decoration:none}
main{max-width:1180px;margin:0 auto;padding:40px 6% 70px;display:grid;grid-template-columns:1.15fr 1fr;gap:50px}
.crumb{grid-column:1/-1;font-size:13px;color:var(--muted);margin:-10px 0 -20px}.crumb a{text-decoration:none}
.hero{width:100%;aspect-ratio:1/1;object-fit:contain;background:#eeeee8;display:block}
.thumbs{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.thumbs button{padding:0;border:1px solid var(--line);background:none;cursor:pointer}
.thumbs img{width:62px;height:62px;object-fit:cover;display:block}
h1{font:clamp(30px,4vw,46px)/1.15 Georgia,serif;margin:0 0 6px}.refrow{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 16px;margin:0 0 18px}.ref{color:var(--muted);margin:0;overflow-wrap:anywhere}.edition{margin-left:auto;font-size:13px;letter-spacing:1.6px;text-transform:uppercase;color:var(--gold);white-space:nowrap}
.price{font-size:30px;color:var(--gold);margin:0}.note{font-size:13px;color:var(--muted);margin:2px 0 22px}
.desc{border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:16px 0;margin:0 0 24px}
.btn{display:block;text-align:center;padding:15px 18px;margin-bottom:12px;text-decoration:none;font-size:15px;border:1px solid #9b9e97;background:none;color:var(--ink);width:100%;font-family:inherit;cursor:pointer}
.btn.primary{background:#24292b;color:#fff;border-color:#24292b}.btn:hover{border-color:var(--gold)}
.trust{list-style:none;padding:0;margin:22px 0 0;font-size:14px;color:var(--muted)}.trust li{padding:4px 0}
footer{border-top:1px solid var(--line);padding:26px 6%;font-size:14px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}
footer a{text-decoration:none}
.hero{cursor:zoom-in}#lb{position:fixed;inset:0;background:rgba(8,14,24,.96);display:none;align-items:center;justify-content:center;z-index:100;touch-action:pan-y}#lb.on{display:flex}#lb img{max-width:96vw;max-height:88vh;object-fit:contain}#lb button{position:absolute;background:none;border:0;color:#fff;font-size:34px;cursor:pointer;padding:14px 18px;line-height:1}#lb .x{top:6px;right:8px}#lb .pv{left:4px;top:50%;transform:translateY(-50%)}#lb .nx{right:4px;top:50%;transform:translateY(-50%)}#lb .ct{position:absolute;bottom:14px;left:0;right:0;text-align:center;color:#ccc;font-size:13px}
@media(max-width:800px){main{grid-template-columns:1fr;gap:28px;padding-top:26px}nav a:not(.keep){display:none}.wordmark{font-size:22px}}
</style></head><body>
<header><a class="wordmark" href="/">WESTELIS</a><nav><a href="/#inventory" class="keep">All watches</a><a href="/drop/">Watch Drop</a><a href="/#contact" class="keep">Contact</a></nav></header>
<main>
<p class="crumb"><a href="/">Home</a> › <a href="/#inventory">Available watches</a> › ${esc(w.title)}</p>
<section>
<img class="hero" id="hero" src="${esc(hero)}" alt="${esc(name)}" fetchpriority="high">
${thumbs}
</section>
<section>
<h1>${esc(w.title)}</h1>
<div class="refrow"><p class="ref">${esc(w.reference || '')}</p>${w.edition ? `<span class="edition">${esc(w.edition)}</span>` : ''}</div>
${w.auction ? `<p class="price"><a href="${esc(w.auction.url)}" target="_blank" rel="noopener" style="color:inherit;text-underline-offset:5px">Live auction on ${esc(w.auction.platform || 'Grailzee')} →</a></p>
<p class="note">${w.auction.ends ? 'Ends ' + esc(w.auction.ends.replace(/, \d{4} at /, ' at ')) + ' ET · ' : ''}watch it or place your bid</p>` : `<p class="price">${price ? money(price) : 'Price on request'}</p>
<p class="note">${price ? 'Direct price · Offers considered' : 'Contact for price'}</p>`}
<p class="desc">${esc(desc)}</p>
<a class="btn primary" href="${esc(sms)}" data-alt="/?req=${encodeURIComponent(w.id)}#quote">Text JB about this watch</a>
<a class="btn" href="/?req=${encodeURIComponent(w.id)}#quote">Request details by email</a>
<button class="btn" type="button" id="share">Share this watch</button>
<ul class="trust"><li>✓ Local meetups at a bank or jeweler, with photo ID and bill of sale</li><li>✓ Nationwide insured shipping available</li><li>✓ Independent dealer · Central Florida · By appointment</li></ul>
</section>
</main>
<footer><span>© ${new Date().getFullYear()} WESTELIS · Central Florida</span><span><a href="/drop/">Follow the Watch Drop</a> · <a href="https://g.page/r/CRBXsF5Co8IWEBM/review" target="_blank" rel="noopener">Review us on Google</a> · <a href="sms:${PHONE}">Text 863.332.9829</a></span></footer>
${SMS_DESKTOP}
<script>
(function(){const P=${JSON.stringify(photos.map(p => size(p, 2400)))};let i=0;const H=document.getElementById('hero');
document.querySelectorAll('.thumbs button').forEach((b,k)=>b.onclick=()=>{H.src=b.dataset.src;i=k;});
if(!P.length)return;const L=document.createElement('div');L.id='lb';L.setAttribute('role','dialog');L.setAttribute('aria-label','Photo viewer');
L.innerHTML='<img alt=""><button class="x" aria-label="Close">×</button>'+(P.length>1?'<button class="pv" aria-label="Previous">‹</button><button class="nx" aria-label="Next">›</button>':'')+'<div class="ct"></div>';document.body.append(L);
const I=L.querySelector('img'),C=L.querySelector('.ct');const show=k=>{i=(k+P.length)%P.length;I.src=P[i];C.textContent=P.length>1?(i+1)+' / '+P.length:'';};
const open=()=>{show(i);L.classList.add('on');document.body.style.overflow='hidden';},close=()=>{L.classList.remove('on');document.body.style.overflow='';};
H.onclick=open;L.querySelector('.x').onclick=close;L.onclick=e=>{if(e.target===L)close();};
if(P.length>1){L.querySelector('.pv').onclick=e=>{e.stopPropagation();show(i-1);};L.querySelector('.nx').onclick=e=>{e.stopPropagation();show(i+1);};}
addEventListener('keydown',e=>{if(!L.classList.contains('on'))return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1);});
let x0=null;L.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;},{passive:true});L.addEventListener('touchend',e=>{if(x0===null)return;const d=e.changedTouches[0].clientX-x0;if(Math.abs(d)>40&&P.length>1)show(d<0?i+1:i-1);x0=null;});})();
document.getElementById('share').onclick=async e=>{const d={title:${JSON.stringify(name)},url:${JSON.stringify(url)}};
try{if(navigator.share){await navigator.share(d);return;}await navigator.clipboard.writeText(d.url);e.target.textContent='Link copied';}catch(_){}};
</script>
</body></html>
`;
}

function notFound() {
  // A watch added since the last build (the GitHub schedule can lag by hours) has no page yet.
  // The 404 page then builds that watch's page in the browser from the live feed, using the
  // same page() template as the built pages, so "View Details" never dead-ends.
  const code = [
    `const SITE=${JSON.stringify(SITE)},PHONE=${JSON.stringify(PHONE)},GA='',SMS_DESKTOP=${JSON.stringify(SMS_DESKTOP)};`,
    `const esc=${esc.toString()},slug=${slug.toString()},money=${money.toString()},size=${size.toString()},cleanDesc=${cleanDesc.toString()};`,
    brandOf.toString(), page.toString(), 'return {page,slug};'
  ].join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${GA}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Watch no longer available | WESTELIS</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png"><link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png"><link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png"><link rel="manifest" href="/site.webmanifest">
<style>body{margin:0;font:16px/1.7 Arial,sans-serif;color:#202527;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px}
h1{font:34px Georgia,serif;color:#755528;letter-spacing:4px}a{color:#755528}#msg{visibility:hidden}</style></head>
<body><div><h1>WESTELIS</h1><div id="msg"><p>That watch has sold or the page has moved.</p><p><a href="/#inventory">See available watches</a> · <a href="/drop/">Follow the Watch Drop</a></p></div></div>
<script>
(function(){
  var p=location.pathname.toLowerCase();
  var m=[[/^\\/sell-?your-?watch|^\\/sell-?to-?us/,'/sell/'],[/^\\/portfolio|^\\/shop|^\\/inventory|^\\/watches/,'/#inventory'],[/^\\/experiences|^\\/about|^\\/contact/,'/']];
  for(var i=0;i<m.length;i++)if(m[i][0].test(p)){location.replace(m[i][1]);return;}
  function gone(){document.getElementById('msg').style.visibility='visible';setTimeout(function(){location.replace('/#inventory');},4000);}
  var w=p.match(/^\\/watch\\/([a-z0-9-]+)\\/?$/);
  if(!w){gone();return;}
  var T;try{T=new Function(${JSON.stringify(code).replace(/</g, '\\u003c')})();}catch(e){gone();return;}
  fetch(${JSON.stringify(FEED_URL)}).then(function(r){return r.json();}).then(function(list){
    var hit=(Array.isArray(list)?list:[]).filter(function(x){return x&&x.id&&T.slug(x.id)===w[1]&&String(x.status||'available').toLowerCase()==='available';})[0];
    if(!hit){gone();return;}
    var html=T.page(hit);document.open();document.write(html);document.close();
  }).catch(gone);
})();
</script></body></html>
`;
}


// ---------------------------------------------------------------------------
// Sell page (/sell/): static, indexable, with "purchased from people like you"
// pulled from Deal Tracker rows ticked "Show on Sell Page".
// ---------------------------------------------------------------------------
const BRAND_FIX = { 'tag heuer': 'TAG Heuer', 'glashutte': 'Glashütte Original', 'ulysses nardine': 'Ulysse Nardin', 'ulysse nardin': 'Ulysse Nardin' };
function tidyTitle(t) {
  let s = String(t || '').replace(/\s+/g, ' ').trim();
  for (const [k, v] of Object.entries(BRAND_FIX)) if (s.toLowerCase().startsWith(k)) s = v + s.slice(k.length);
  return s;
}
// Shared by the build and by the pages' live refresh (embedded with toString), so both render the same.
function orderBought(list) { list = Array.isArray(list) ? list.filter(b => b && !b.id && b.title) : []; return [...list.filter(b => b.photo), ...list.filter(b => !b.photo)]; }
function boughtCard(b) {
  const title = tidyTitle(b.title);
  const img = b.photo
    ? `<img src="${esc(size(b.photo, 600))}" alt="${esc(title + ' bought by WESTELIS')}" loading="lazy">`
    : `<div class="ph"><img src="/assets/icon-512.png" alt="WESTELIS" loading="lazy"></div>`;
  return `<figure class="bought">${img}<figcaption><strong>${esc(title)}</strong>${b.reference ? `<span>${esc(String(b.reference).toUpperCase())}</span>` : ''}${b.month ? `<em>Purchased ${esc(b.month)}</em>` : ''}</figcaption></figure>`;
}
const boughtHeading = n => `${n > 2 ? n + ' watches' : 'Watches'} purchased from people just like you.`;

async function loadBought() {
  try {
    if (process.env.BOUGHT_FILE) return JSON.parse(fs.readFileSync(process.env.BOUGHT_FILE, 'utf8'));
    if (process.env.FEED_FILE) return [];
    const res = await fetch(FEED_URL + '?type=bought&t=' + Date.now(), { redirect: 'follow' });
    const d = await res.json();
    return Array.isArray(d) ? d.filter(x => x && !x.id && x.title) : [];  // old feed version returns inventory (has id): ignore
  } catch (e) { console.log('Bought list unavailable: ' + e.message); return []; }
}

// City landing pages for seller searches ("rolex buyer fort myers" etc.). Each one is the Sell page with a
// city-specific heading, an honest note on how the sale works from there, and its own FAQ entry.
const CITIES = [
  { slug: 'lakeland', name: 'Lakeland', areas: 'Lakeland, Winter Haven, Bartow, Auburndale and the rest of Polk County', local: true },
  { slug: 'orlando', name: 'Orlando', areas: 'Orlando, Winter Park, Kissimmee, Lake Nona, Windermere and Clermont', local: true },
  { slug: 'tampa', name: 'Tampa', areas: 'Tampa, St. Petersburg, Clearwater, Brandon and Wesley Chapel', local: true },
  { slug: 'sarasota', name: 'Sarasota', areas: 'Sarasota, Bradenton, Lakewood Ranch and Venice', local: false },
  { slug: 'fort-myers', name: 'Fort Myers', areas: 'Fort Myers, Cape Coral, Naples, Estero and Bonita Springs', local: false },
  { slug: 'west-palm-beach', name: 'West Palm Beach', areas: 'West Palm Beach, Palm Beach, Jupiter, Wellington and Boca Raton', local: false },
];
function areaLinks(current) {
  return `<section style="border-top:1px solid var(--line)"><div class="wrap"><p class="eyebrow">AREAS WE BUY FROM</p><h2>Selling a watch in Florida?</h2>
<ul class="brands">${CITIES.map(c => c.slug === current ? `<li><strong>${esc(c.name)}</strong></li>` : `<li><a href="/sell/${c.slug}/" style="text-decoration:none">Sell a watch in ${esc(c.name)}</a></li>`).join('')}</ul>
<p class="note">Anywhere else in the US, watches are bought by prepaid, insured FedEx.${current ? ' <a href="/sell/">How selling works</a>.' : ''}</p></div></section>`;
}

function sellPage(bought, city) {
  const url = city ? `${SITE}/sell/${city.slug}/` : `${SITE}/sell/`;
  const where = city ? city.name : 'Central Florida';
  const sms = `sms:${PHONE}?&body=${encodeURIComponent(`Hi JB, I'd like to sell my watch${city ? ' (' + city.name + ' area)' : ''}. Brand / model / reference: `)}`;
  const faqs = [
    ['What do you need to make an offer?', 'The brand, full reference number, the year if you know it, and clear photos of the dial, case, caseback, bracelet or strap, and anything included such as the box, papers or service records.'],
    ['Do I need the box and papers?', 'No. Watches without box and papers are still bought, but complete sets are usually worth more, so mention everything you have.'],
    ['What affects the price?', 'The specific reference and current market demand, condition, whether the box and papers are included, service history, and whether all parts are original. Aftermarket parts or polishing can lower the value.'],
    ['How does the sale happen?', 'In Central Florida we meet at a bank or jeweler, with photo identification and a signed bill of sale. Anywhere else in the US, you receive a prepaid, insured FedEx shipping label, send the watch in for inspection, and are paid once it passes inspection.'],
    ...(city ? [[`Do you buy watches in ${city.name}?`, city.local
      ? `Yes. ${city.name} is in our Central Florida area, so the sale can be done in person by appointment at a bank or jeweler, with photo ID and a signed bill of sale. Insured FedEx is also available if that is easier for you.`
      : `Yes. Most sales from the ${city.name} area are done by prepaid, insured FedEx: you send the watch in for inspection and are paid once it passes. An in-person meeting can sometimes be arranged by appointment.`]] : []),
    ['Can I trade my watch toward another one?', 'Yes. Trade-ins toward a watch in our inventory are welcome. Tell us which watch you are interested in.'],
  ];
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Service', name: 'Sell your luxury watch', serviceType: 'Pre-owned luxury watch buying',
      provider: { '@type': 'Store', name: 'WESTELIS', url: SITE + '/', telephone: '+1-863-332-9829' }, areaServed: city ? { '@type': 'City', name: city.name + ', Florida' } : 'Central Florida', url },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  const brands = ['Rolex', 'Tudor', 'Omega', 'Breitling', 'IWC', 'Cartier', 'Panerai', 'TAG Heuer', 'Glashütte Original', 'Ulysse Nardin'];

  const n = bought.length;
  const cards = bought.map(boughtCard).join('');

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">${GA}<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${city ? `Watch Buyer in ${esc(city.name)}, FL | Sell Your Rolex, Omega, Tudor, Panerai | WESTELIS` : 'Watch Buyer in Central Florida | Sell Your Rolex, Omega, Tudor, Breitling | WESTELIS'}</title>
<meta name="description" content="Watch buyer in ${esc(city ? city.name + ', FL' : 'Central Florida')}. Sell your luxury watch to WESTELIS, an independent buyer. Rolex, Tudor, Omega, Breitling, IWC, Cartier, Panerai and more. Send photos, get an offer, sell locally or by insured FedEx.">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#071d33">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="WESTELIS"><meta property="og:url" content="${url}">
<meta property="og:title" content="Watch buyer${city ? ' in ' + esc(city.name) : ' in Central Florida'} · Sell your watch to WESTELIS"><meta property="og:description" content="Send a few photos and the reference. Get a straight offer from an independent Central Florida buyer.">
<meta property="og:image" content="${SITE}/assets/og-card.jpg"><meta name="twitter:card" content="summary_large_image">
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
<style>
:root{--ink:#202527;--muted:#596063;--gold:#755528;--line:#d9d8d2;--soft:#f7f6f2}
*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font:16px/1.7 Arial,Helvetica,sans-serif}a{color:inherit}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 6%;border-bottom:1px solid var(--line)}
.wordmark{font:28px Georgia,serif;letter-spacing:5px;color:var(--gold);text-decoration:none}nav{display:flex;gap:22px;font-size:14px}nav a{text-decoration:none}
section{padding:56px 6%}.wrap{max-width:1100px;margin:0 auto}
.hero{background:var(--soft);border-bottom:1px solid var(--line)}
.eyebrow{font-size:12px;letter-spacing:2px;color:var(--gold);margin:0 0 10px}
h1{font:clamp(34px,5vw,58px)/1.1 Georgia,serif;margin:0 0 16px}h2{font:clamp(26px,3.4vw,38px)/1.2 Georgia,serif;margin:0 0 18px}
.lead{font-size:18px;color:var(--muted);max-width:640px}
.ctas{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}
.btn{display:inline-block;text-align:center;padding:15px 24px;text-decoration:none;font-size:15px;border:1px solid #9b9e97;background:none;color:var(--ink);cursor:pointer;font-family:inherit}
.btn.primary{background:#24292b;color:#fff;border-color:#24292b}.btn:hover{border-color:var(--gold)}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;counter-reset:s}
.steps article{border-top:3px solid #ae915d;padding:18px 0 0}.steps h3{font:22px Georgia,serif;margin:0 0 8px}.steps p{color:var(--muted);margin:0}
.brands{display:flex;flex-wrap:wrap;gap:10px;list-style:none;padding:0;margin:0 0 12px}.brands li{border:1px solid var(--line);padding:8px 14px;font-size:14px}
.note{color:var(--muted);font-size:15px}
.bought-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:20px}
.bought{margin:0;border:1px solid var(--line);background:var(--soft)}.bought img,.bought .ph{width:100%;aspect-ratio:1/1;object-fit:cover;display:block;background:#eeeee8}
.bought .ph{display:grid;place-items:center;background:#071d33}.bought .ph img{width:46%;height:auto;aspect-ratio:auto;background:none}
.bought figcaption{padding:12px 14px;font-size:14px;line-height:1.5}.bought strong{display:block;font-size:15px}.bought span{display:block;color:var(--muted)}.bought em{display:block;color:var(--gold);font-style:normal;font-size:13px;margin-top:4px}
details{border-top:1px solid var(--line);padding:14px 0}details:last-child{border-bottom:1px solid var(--line)}summary{cursor:pointer;font-weight:bold}details p{color:var(--muted);margin:10px 0 0}
form{max-width:640px}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}label{display:block;font-size:14px;margin-bottom:16px}
input,textarea{display:block;width:100%;padding:12px;border:1px solid #aeb1ab;font:16px Arial,sans-serif;margin-top:6px;border-radius:0}input:focus,textarea:focus{outline:2px solid #ae915d}
.honeypot{position:absolute;left:-9999px}#status{font-size:15px}
footer{border-top:1px solid var(--line);padding:26px 6%;font-size:14px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px}footer a{text-decoration:none}
@media(max-width:800px){.steps{grid-template-columns:1fr}.grid2{grid-template-columns:1fr}nav a:not(.keep){display:none}.wordmark{font-size:22px}section{padding:44px 6%}}
</style></head><body>
<header><a class="wordmark" href="/">WESTELIS</a><nav><a href="/#inventory" class="keep">Watches for sale</a><a href="/drop/">Watch Drop</a><a href="#offer" class="keep">Get an offer</a></nav></header>
<main>
<section class="hero"><div class="wrap">
<p class="eyebrow">SELL YOUR WATCH${city ? ' · ' + esc(city.name.toUpperCase()) : ''}</p>
<h1>${city ? `Sell your watch in ${esc(city.name)}.` : 'Sell your watch to WESTELIS.'}</h1>
<p class="lead">${city ? `WESTELIS is an independent watch buyer for owners in ${esc(city.areas)}. We buy Rolex, Omega, Tudor, Panerai, Breitling, Cartier and other luxury watches.` : 'An independent watch buyer in Central Florida.'} Send the reference and a few photos, and JB will reply personally with an offer or any questions. No auctions, no listing fees, no waiting on buyers.</p>
<div class="ctas"><a class="btn primary" href="${esc(sms)}" data-alt="#offer">Text photos to JB</a><a class="btn" href="#offer">Request an offer online</a></div>
</div></section>

<section id="references"${n ? '' : ' hidden'} style="scroll-margin-top:20px;background:#fbfaf7;border-top:1px solid var(--line);border-bottom:1px solid var(--line)"><div class="wrap">
<p class="eyebrow">RECENT PURCHASES</p><h2 id="bought-h">${esc(boughtHeading(n))}</h2>
<p class="note" style="margin-top:-6px">Real watches bought from private owners and trade-ins. Yours could be next: <a href="#offer">get an offer</a>.</p>
<div class="bought-grid" id="bought-grid">${cards}</div></div></section>

<section><div class="wrap">
<p class="eyebrow">HOW IT WORKS</p><h2>Three steps.</h2>
<div class="steps">
<article><h3>1. Send the details</h3><p>Brand, full reference, condition, and photos of the dial, case, caseback and bracelet. Mention any box, papers or service records.</p></article>
<article><h3>2. Get an offer</h3><p>Your watch is reviewed against current market prices, and you get a straight offer or any questions that need answering first.</p></article>
<article><h3>3. Complete the sale</h3><p><strong>Local:</strong> meet at a bank or jeweler with photo ID and a signed bill of sale.<br><strong>Not local:</strong> you get a prepaid, insured FedEx label. Payment is sent once the watch arrives and passes inspection.</p></article>
</div>${city ? `<p class="note" style="margin-top:22px"><strong>From ${esc(city.name)}:</strong> ${city.local ? 'in-person meetings are available by appointment, or use insured FedEx if you prefer.' : 'most sales are completed by prepaid, insured FedEx, start to finish without leaving home.'}</p>` : ''}</div></section>



<section><div class="wrap">
<p class="eyebrow">WHAT WE BUY</p><h2>Brands we buy.</h2>
<ul class="brands">${brands.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
<p class="note">And other quality Swiss and German watches. With or without box and papers. Trade-ins toward a watch in our inventory are welcome.</p>
</div></section>

${areaLinks(city && city.slug)}

<section id="offer" style="background:var(--soft);border-top:1px solid var(--line)"><div class="wrap">
<p class="eyebrow">REQUEST AN OFFER</p><h2>Tell us about your watch.</h2>
<p class="note">Fastest: <a href="${esc(sms)}" data-alt="#offer" style="color:var(--gold)">text photos to 863.332.9829</a>. Or send the details here and we'll ask for photos.</p>
<form id="sell-form">
<div class="grid2"><label>Name<input name="name" autocomplete="name" maxlength="100" required></label><label>Phone (optional)<input name="phone" type="tel" autocomplete="tel" maxlength="60"></label></div>
<label>Email<input name="email" type="email" autocomplete="email" maxlength="200" required></label>
<label>Watch: brand, model and reference<input name="reference" maxlength="160" placeholder="e.g. Rolex Submariner 116610LN" required></label>
<label>Details<textarea name="message" rows="5" maxlength="5000" required placeholder="Year, condition, box and papers, service history, and your asking price if you have one."></textarea></label>
<label class="honeypot" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<button class="btn primary" type="submit">Request an offer</button>
<p id="status" role="status"></p>
</form>
</div></section>

<section><div class="wrap" style="max-width:820px">
<p class="eyebrow">QUESTIONS</p><h2>Before you sell.</h2>
${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</div></section>
</main>
<footer><span>© ${new Date().getFullYear()} WESTELIS · Central Florida · By appointment</span><span><a href="/">Home</a> · <a href="/drop/">Watch Drop</a> · <a href="https://g.page/r/CRBXsF5Co8IWEBM/review" target="_blank" rel="noopener">Review us on Google</a> · <a href="sms:${PHONE}">Text 863.332.9829</a></span></footer>
${SMS_DESKTOP}
<script>
(function(){var B;try{B=new Function(${JSON.stringify([
  'const esc=' + esc.toString() + ',size=' + size.toString() + ';',
  'const BRAND_FIX=' + JSON.stringify(BRAND_FIX) + ';', tidyTitle.toString(), orderBought.toString(), boughtCard.toString(),
  'const boughtHeading=' + boughtHeading.toString() + ';', 'return {orderBought,boughtCard,boughtHeading};'].join('\n')).replace(/</g, '\\u003c')})();}catch(e){return;}
fetch(${JSON.stringify(FEED_URL)}+'?type=bought').then(function(r){return r.json();}).then(function(d){
  var list=B.orderBought(d);if(!list.length)return;var html=list.map(B.boughtCard).join('');var g=document.getElementById('bought-grid');
  if(!g||g.innerHTML===html)return;g.innerHTML=html;document.getElementById('bought-h').textContent=B.boughtHeading(list.length);document.getElementById('references').hidden=false;
}).catch(function(){});})();
</script>
<script>
document.getElementById('sell-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,b=f.querySelector('button'),st=document.getElementById('status');
const d=Object.fromEntries(new FormData(f));if(d.website)return;d.kind='sell';b.disabled=true;st.textContent='Sending…';
try{await fetch(${JSON.stringify(FEED_URL)},{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(d)});
f.reset();st.textContent='Received. JB will reply using the details you provided. To speed things up, text photos to 863.332.9829.';
if(window.gtag)gtag('event','generate_lead',{form:'sell',request_type:'sell'});}catch(err){st.textContent='Could not send. Please text 863.332.9829.';}finally{b.disabled=false;}};
</script>
</body></html>
`;
}

const watches = (await loadFeed()).filter(w => w && w.id);
// Snapshot for the homepage so inventory shows instantly; the page then refreshes from the live feed.
fs.writeFileSync(path.join(ROOT, 'assets', 'inventory.json'), JSON.stringify(watches) + '\n');
const watchDir = path.join(ROOT, 'watch');
fs.rmSync(watchDir, { recursive: true, force: true });
for (const w of watches) {
  const dir = path.join(watchDir, slug(w.id));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(w));
}
fs.writeFileSync(path.join(ROOT, '404.html'), notFound());
// Old-site URLs Google still shows: permanent stubs that forward to the new pages.
const OLD = { sellyourwatch: '/sell/', portfolio: '/#inventory', experiences: '/' };
for (const [p, to] of Object.entries(OLD)) {
  fs.mkdirSync(path.join(ROOT, p), { recursive: true });
  fs.writeFileSync(path.join(ROOT, p, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>WESTELIS</title><link rel="canonical" href="${SITE}${to}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${to}"><script>location.replace(${JSON.stringify(to)});</script></head><body><a href="${to}">Continue to WESTELIS</a></body></html>\n`);
}
const boughtRaw = await loadBought();
// Ones with a photo first (newest first within each group), so the section leads with real pictures.
const bought = orderBought(boughtRaw);
// Snapshot for the homepage "recently bought" strip: public fields only (no price paid, no seller).
fs.writeFileSync(path.join(ROOT, 'assets', 'bought.json'), JSON.stringify(bought.map(b => ({ title: tidyTitle(b.title), reference: b.reference || '', month: b.month || '', photo: b.photo || '' }))) + '\n');
fs.mkdirSync(path.join(ROOT, 'sell'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'sell', 'index.html'), sellPage(bought));
for (const c of CITIES) {
  fs.mkdirSync(path.join(ROOT, 'sell', c.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'sell', c.slug, 'index.html'), sellPage(bought, c));
}

const urls = [`${SITE}/`, `${SITE}/sell/`, ...CITIES.map(c => `${SITE}/sell/${c.slug}/`), ...watches.map(w => `${SITE}/watch/${slug(w.id)}/`)];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n') + `\n</urlset>\n`);
// llms.txt: plain-language summary for AI assistants, rebuilt hourly with current inventory.
const invLines = watches.map(w => `- [${tidyTitle(w.title)}${w.reference ? ' ' + w.reference : ''}${w.edition ? ' (' + w.edition + ')' : ''}](${SITE}/watch/${slug(w.id)}/): ${w.price ? money(w.price) : 'price on request'}`).join('\n') || '- New arrivals are posted on the site and in the Watch Drop.';
fs.writeFileSync(path.join(ROOT, 'llms.txt'), `# WESTELIS

> WESTELIS is an independent pre-owned luxury watch business in Central Florida, founded and run by JB Hale. It buys, sells and sources watches such as Rolex, Tudor, Omega, Breitling, IWC, Cartier, Panerai, TAG Heuer, Glashütte Original, Blancpain and Ulysse Nardin. Sometimes searched as "Westels" or "Westelis Watches".

How WESTELIS works:
- Every watch for sale is in hand and photographed by WESTELIS. Prices are listed; offers are considered.
- Buying from private owners: send the brand, reference and photos and receive a direct offer. With or without box and papers. Trade-ins are welcome.
- Sourcing: tell WESTELIS the watch you want and it will be found for you.
- Local deals in Central Florida (Lakeland, Orlando, Tampa) are completed in person by appointment at a bank or jeweler, with photo ID and a signed bill of sale. Elsewhere in the US, watches are bought and sold with prepaid, insured FedEx shipping.
- Contact is by text message or the website forms (text-first; please text rather than call): 863-332-9829. Instagram @westelis.time.
- Watch Drop: a free WhatsApp channel with first looks at new arrivals before they are widely listed.

## Key pages
- [Home and current inventory](${SITE}/)
- [Sell your watch](${SITE}/sell/): how selling works, recent purchases from private owners, and the offer form
${CITIES.map(c => `- [Sell a watch in ${c.name}](${SITE}/sell/${c.slug}/)`).join('\n')}
- [Watch Drop](${SITE}/drop/): first look at new arrivals
- [Google reviews](https://g.page/r/CRBXsF5Co8IWEBM/review)

## Watches currently available (updated hourly)
${invLines}
`);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${watches.length} watch page(s) and the sell page (${bought.length} purchases).`);
