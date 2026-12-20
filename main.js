// Landa Timmerwerken – interactie
// Pas als dit script draait, verbergt de CSS iets (menu, scroll-reveal). Zonder JavaScript blijft alles zichtbaar.
document.documentElement.classList.add('js');
const $ = id => document.getElementById(id);
const meld = tekst => { $('melding').textContent = tekst; }; // voorgelezen door schermlezers

const still = matchMedia('(prefers-reduced-motion: reduce)');
const smal = matchMedia('(max-width: 900px)');

// --- Scroll reveal ---
const io = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}), { threshold: .15 });
document.querySelectorAll('.rv').forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 80}ms`; io.observe(el); });

// --- Bedrijfsgegevens (uit bedrijfsgegevens.js) ---
const bedrijf = typeof BEDRIJF === 'undefined' ? null : BEDRIJF;
function telLink(nummer) {
  let n = nummer.replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  if (n.startsWith('00')) n = '+' + n.slice(2);
  else if (n.startsWith('0')) n = '+31' + n.slice(1);
  return n;
}
if (bedrijf) {
  const straat = [bedrijf.straat, bedrijf.huisnummer].filter(Boolean).join(' ');
  const plaats = [bedrijf.postcode, bedrijf.plaats].filter(Boolean).join(' ');
  const toon = (soort, tekst, href) => document.querySelectorAll(`[data-bedrijf="${soort}"]`).forEach(el => {
    if (!href) { el.textContent = tekst; return; }
    const a = document.createElement('a');
    a.href = href; a.textContent = tekst;
    el.replaceChildren(a);
  });
  toon('telefoon', bedrijf.telefoon || 'Telefoonnummer volgt', bedrijf.telefoon && 'tel:' + telLink(bedrijf.telefoon));
  toon('email', bedrijf.email || 'E-mailadres volgt', bedrijf.email && 'mailto:' + bedrijf.email);
  toon('adres', [straat, plaats].filter(Boolean).join(', '));
  toon('kvk', `${bedrijf.kvkNaam} · KvK ${bedrijf.kvk}`);

  // Gegevens voor zoekmachines (schema.org LocalBusiness): alleen wat bekend is
  const adres = { '@type': 'PostalAddress', streetAddress: straat, addressLocality: bedrijf.plaats, addressCountry: 'NL' };
  if (bedrijf.postcode) adres.postalCode = bedrijf.postcode;
  const schema = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: bedrijf.naam, legalName: bedrijf.kvkNaam, address: adres };
  if (bedrijf.telefoon) schema.telephone = telLink(bedrijf.telefoon);
  if (bedrijf.email) schema.email = bedrijf.email;
  const ld = document.createElement('script');
  ld.type = 'application/ld+json';
  ld.textContent = JSON.stringify(schema);
  document.head.appendChild(ld);
}

// --- Contactbalk: WhatsApp en bellen ---
const balk = $('contactbalk');
const APP_TEKST = 'Hallo, ik heb via de website een vraag over een klus: ';
const appNummer = bedrijf && (bedrijf.whatsapp || bedrijf.telefoon);
const contact = {
  whatsapp: { href: appNummer && `https://wa.me/${telLink(appNummer).replace('+', '')}?text=${encodeURIComponent(APP_TEKST)}`, volgt: 'Het WhatsApp-nummer volgt nog.' },
  bellen: { href: bedrijf && bedrijf.telefoon && 'tel:' + telLink(bedrijf.telefoon), volgt: 'Het telefoonnummer volgt nog.' }
};
let toastKlok;
document.querySelectorAll('[data-contact]').forEach(knop => {
  const { href, volgt } = contact[knop.dataset.contact];
  if (href) {
    const a = document.createElement('a');
    a.href = href; a.dataset.contact = knop.dataset.contact; a.innerHTML = knop.innerHTML;
    if (href.startsWith('https')) { a.target = '_blank'; a.rel = 'noopener'; }
    a.className = knop.className;
    knop.replaceWith(a);
  } else knop.addEventListener('click', () => {
    clearTimeout(toastKlok);
    $('toast').textContent = volgt;
    toastKlok = setTimeout(() => { $('toast').textContent = ''; }, 6000);
  });
});
// --- Mobiel menu ---
const menu = $('menu'), menuKnop = $('menuKnop');
function zetMenu(open) {
  menu.classList.toggle('open', open);
  menuKnop.setAttribute('aria-expanded', open);
}
const menuOpen = () => menu.classList.contains('open');
menuKnop.addEventListener('click', () => zetMenu(!menuOpen()));
menu.addEventListener('click', e => { if (e.target.closest('a')) zetMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen()) { zetMenu(false); menuKnop.focus(); } });
document.addEventListener('click', e => { if (menuOpen() && !e.target.closest('nav')) zetMenu(false); });
document.addEventListener('focusin', e => { if (menuOpen() && !e.target.closest('nav')) zetMenu(false); });
smal.addEventListener('change', () => zetMenu(false));

// Alleen de hoofdpagina heeft projecten en een aanvraagformulier.
if ($('bookForm')) startHoofdpagina();

function startHoofdpagina() {
// De balk schuift weg zolang de verstuurknop in beeld is, zodat hij die nooit afdekt
new IntersectionObserver(es => {
  const inBeeld = es[es.length - 1].isIntersecting;
  balk.classList.toggle('weg', inBeeld);
  if (inBeeld) $('toast').textContent = '';
}).observe($('bevestig'));

// --- Schuif voor en na ---
const vergelijk = $('vergelijk'), schuif = $('schuif');
function zetSchuif(p) {
  p = Math.round(Math.min(100, Math.max(0, p)));
  schuif.value = p;
  schuif.setAttribute('aria-valuetext', `${p}% voor, ${100 - p}% na`);
  vergelijk.style.setProperty('--p', p + '%');
}
zetSchuif(50);
const gebruikt = () => vergelijk.classList.add('gebruikt');
const naarX = e => { gebruikt(); const r = vergelijk.getBoundingClientRect(); zetSchuif((e.clientX - r.left) / r.width * 100); };
let sleept = false, start = null; // start: aanraking waarvan nog niet duidelijk is of het slepen of scrollen wordt
vergelijk.addEventListener('pointerdown', e => {
  if (e.button) return;
  vergelijk.setPointerCapture(e.pointerId);
  if (e.pointerType === 'mouse') { sleept = true; naarX(e); } else start = { x: e.clientX, y: e.clientY };
});
vergelijk.addEventListener('pointermove', e => {
  if (start) {
    const dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
    if (dx > 5 && dx > dy) { sleept = true; start = null; }
  }
  if (sleept) naarX(e);
});
['pointerup', 'pointercancel'].forEach(n => vergelijk.addEventListener(n, () => { sleept = false; start = null; }));
vergelijk.addEventListener('click', e => { if (e.target !== schuif) naarX(e); });
schuif.addEventListener('input', () => { gebruikt(); zetSchuif(+schuif.value); });
schuif.addEventListener('keydown', e => {
  const stap = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
  if (stap) { e.preventDefault(); gebruikt(); zetSchuif(+schuif.value + stap); }
});

// Voordoen: de schuif beweegt vanzelf heen en weer als hij in beeld komt, tot iemand hem zelf gebruikt
let beweegt = false;
function doeVoor() {
  if (beweegt || still.matches || vergelijk.classList.contains('gebruikt')) return;
  beweegt = true;
  const begin = performance.now() + 700, duur = 3600;
  requestAnimationFrame(function stap(nu) {
    if (vergelijk.classList.contains('gebruikt')) { beweegt = false; return; }
    const t = Math.min(1, Math.max(0, (nu - begin) / duur));
    vergelijk.style.setProperty('--p', 50 - 28 * Math.sin(t * 2 * Math.PI) + '%');
    if (t < 1) requestAnimationFrame(stap); else beweegt = false;
  });
}
new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) doeVoor(); }, { threshold: .6 }).observe(vergelijk);

// --- Projecten: op de telefoon een veegbare rij, ook met pijltjestoetsen ---
const rij = $('projects'), smalTelefoon = matchMedia('(max-width: 640px)');
function zetRij() {
  if (smalTelefoon.matches) { rij.tabIndex = 0; rij.setAttribute('aria-label', 'Projecten, veeg of gebruik de pijltjestoetsen'); }
  else { rij.removeAttribute('tabindex'); rij.setAttribute('aria-label', 'Projecten'); }
}
zetRij();
smalTelefoon.addEventListener('change', zetRij);
rij.addEventListener('keydown', e => {
  if (!smalTelefoon.matches) return;
  const tegels = [...rij.querySelectorAll('.tile:not([hidden])')];
  const stap = tegels.length > 1 ? tegels[1].offsetLeft - tegels[0].offsetLeft : 0;
  const nu = stap ? Math.round(rij.scrollLeft / stap) : 0;
  const doel = { ArrowRight: nu + 1, ArrowLeft: nu - 1, Home: 0, End: tegels.length }[e.key];
  if (doel === undefined) return;
  e.preventDefault();
  rij.scrollTo({ left: doel * stap, behavior: still.matches ? 'auto' : 'smooth' });
});

// --- Projectfilter ---
const filters = $('filters');
filters.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  filters.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  let n = 0;
  document.querySelectorAll('#projects .tile').forEach(t => {
    t.hidden = !(b.dataset.f === 'Alles' || t.dataset.cat === b.dataset.f);
    if (!t.hidden) n++;
  });
  rij.scrollLeft = 0;
  meld(`${n} ${n === 1 ? 'project' : 'projecten'} zichtbaar`);
});

// --- VERZENDING VAN DE AANVRAAG: hier koppelen -------------------------------
// Nu een voorbeeldversie: er wordt niets verstuurd en het eindscherm zegt dat ook.
// Koppelen: 1) laat verstuurAanvraag() de aanvraag echt versturen en een fout geven
// (throw) als dat mislukt, 2) zet VERZENDING_GEKOPPELD op true, 3) test het zelf.
// `aanvraag` bevat: klus, omschrijving, fotos (bestanden), wanneer, dagdeel, naam,
// telefoon en plaats.
const VERZENDING_GEKOPPELD = false;
async function verstuurAanvraag(aanvraag) {
  throw new Error('Verzending is nog niet gekoppeld');
}
// -----------------------------------------------------------------------------

// --- Aanvraagformulier ---
const keuzes = {
  klus: ['Nieuwbouw','Verbouw','Renovatie','Kozijnen','Daken','Maatwerk','Andere klus'],
  wanneer: ['Zo snel mogelijk','Binnen een maand','In overleg'],
  dagdeel: ['Ochtend','Middag','Geen voorkeur']
};
const begin = { klus: '', wanneer: 'In overleg', dagdeel: 'Geen voorkeur' };
let pick;
const label = () => [pick.klus, pick.wanneer.toLowerCase(), pick.dagdeel === 'Geen voorkeur' ? '' : 'voorkeur ' + pick.dagdeel.toLowerCase()].filter(Boolean).join(' · ');

function vulKeuzes() { // zet alle keuzeknoppen (opnieuw) op de beginstand
  pick = { ...begin };
  document.querySelectorAll('[data-group]').forEach(box => {
    const g = box.dataset.group;
    box.replaceChildren(...keuzes[g].map(v => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pill'; b.textContent = v;
      b.setAttribute('aria-pressed', pick[g] === v);
      b.addEventListener('click', () => {
        pick[g] = v;
        if (g === 'klus') $('klus-fout').textContent = '';
        box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
        $('summary').textContent = label();
      });
      return b;
    }));
  });
  $('summary').textContent = label();
}
vulKeuzes();
$('demoTekst').hidden = VERZENDING_GEKOPPELD;
$(VERZENDING_GEKOPPELD ? 'doneInfo' : 'doneVink').style.display = 'none';

// Foto's: blijven in de browser tot verstuurAanvraag() ze echt verstuurt
const MAX_FOTOS = 3, MAX_MB = 10, SOORTEN = ['image/jpeg', 'image/png', 'image/webp'];
let fotos = []; // { bestand, url }
function tekenFotos() {
  $('fotos').replaceChildren(...fotos.map(f => {
    const li = document.createElement('li'), img = document.createElement('img'), weg = document.createElement('button');
    img.src = f.url; img.alt = `Gekozen foto: ${f.bestand.name}`;
    weg.type = 'button'; weg.textContent = 'Verwijderen';
    weg.setAttribute('aria-label', `Verwijder foto ${f.bestand.name}`);
    weg.addEventListener('click', () => {
      URL.revokeObjectURL(f.url);
      fotos = fotos.filter(x => x !== f);
      $('foto-fout').textContent = '';
      tekenFotos(); meld('Foto verwijderd.'); $('foto').focus();
    });
    li.append(img, weg);
    return li;
  }));
}
function wisFotos() {
  fotos.forEach(f => URL.revokeObjectURL(f.url));
  fotos = []; $('foto-fout').textContent = ''; tekenFotos();
}
$('foto').addEventListener('change', async e => {
  const gekozen = [...e.target.files], fouten = [];
  e.target.value = ''; // zodat dezelfde foto opnieuw gekozen kan worden
  $('foto-fout').textContent = '';
  let erbij = 0;
  for (const bestand of gekozen) {
    if (!SOORTEN.includes(bestand.type)) { fouten.push(`“${bestand.name}” is geen JPG, PNG of WebP.`); continue; }
    if (bestand.size > MAX_MB * 1024 * 1024) { fouten.push(`“${bestand.name}” is groter dan ${MAX_MB} MB.`); continue; }
    const url = URL.createObjectURL(bestand), proef = new Image();
    proef.src = url;
    try { await proef.decode(); } catch { URL.revokeObjectURL(url); fouten.push(`“${bestand.name}” kan niet worden geopend.`); continue; }
    if (fotos.length >= MAX_FOTOS) { URL.revokeObjectURL(url); fouten.push(`U kunt maximaal ${MAX_FOTOS} foto’s toevoegen.`); break; }
    fotos.push({ bestand, url }); erbij++;
  }
  tekenFotos();
  $('foto-fout').textContent = fouten.join(' ');
  if (erbij) meld(`${erbij} ${erbij === 1 ? 'foto' : 'foto’s'} toegevoegd.`);
});

const form = $('bookForm'), done = $('done');
const controles = {
  omschrijving: v => v ? '' : 'Omschrijf kort wat er moet gebeuren.',
  naam: v => v ? '' : 'Vul uw naam in.',
  telefoon: v => {
    if (!v) return 'Vul uw telefoonnummer in.';
    const n = v.replace(/\D/g, '').length;
    return /^[\d\s()+.\/-]+$/.test(v) && n >= 10 && n <= 15 ? '' : 'Controleer het telefoonnummer, bijvoorbeeld 06 12345678.';
  },
  plaats: v => v ? '' : 'Vul uw plaats in.'
};
const waarde = naam => form.elements[naam].value.trim();
function controleer(naam) {
  const veld = form.elements[naam], fout = controles[naam](waarde(naam));
  $(naam + '-fout').textContent = fout;
  if (fout) veld.setAttribute('aria-invalid', 'true'); else veld.removeAttribute('aria-invalid');
  return !fout;
}
Object.keys(controles).forEach(naam => form.elements[naam].addEventListener('input', e => {
  if (e.target.hasAttribute('aria-invalid')) controleer(naam);
}));

form.addEventListener('submit', async e => {
  e.preventDefault();
  if ($('verstuur').disabled) return;
  $('verzendFout').textContent = '';
  if (!pick.klus) {
    $('klus-fout').textContent = 'Kies eerst het soort klus. Staat uw klus er niet bij? Kies dan Andere klus.';
    form.querySelector('[data-group="klus"] button').focus();
    return;
  }
  const fouten = Object.keys(controles).filter(naam => !controleer(naam));
  if (fouten.length) {
    meld(`Nog niet compleet. ${fouten.map(n => $(n + '-fout').textContent).join(' ')}`);
    form.elements[fouten[0]].focus();
    return;
  }
  const samenvatting = label() + (fotos.length ? ` · ${fotos.length} ${fotos.length === 1 ? 'foto' : 'foto’s'}` : '');
  if (VERZENDING_GEKOPPELD) {
    $('verstuur').disabled = true;
    try {
      await verstuurAanvraag({
        ...pick,
        omschrijving: waarde('omschrijving'), fotos: fotos.map(f => f.bestand),
        naam: waarde('naam'), telefoon: waarde('telefoon'), plaats: waarde('plaats')
      });
    } catch (fout) {
      console.error(fout);
      $('verzendFout').textContent = 'Het versturen is niet gelukt. Probeer het later nog eens.';
      return;
    } finally { $('verstuur').disabled = false; }
  }
  $('doneKop').textContent = VERZENDING_GEKOPPELD ? 'Uw aanvraag is verstuurd.' : 'Er is nog niets verstuurd.';
  $('doneTekst').textContent = VERZENDING_GEKOPPELD
    ? 'Dit is een aanvraag en nog geen afspraak. Wanneer ik kom, spreken we samen af.'
    : 'Dit is een voorbeeldversie van de website. Uw aanvraag is compleet ingevuld, maar komt nog nergens aan. Het is een aanvraag en geen afspraak.';
  $('summary2').textContent = samenvatting;
  form.hidden = true; done.hidden = false;
  meld(`${$('doneKop').textContent} ${$('doneTekst').textContent}`);
  $('doneKop').focus({ preventScroll: true });
  done.scrollIntoView({ block: 'center' });
});

$('again').addEventListener('click', () => {
  form.reset(); wisFotos(); vulKeuzes();
  meld('Het formulier is leeg. U kunt opnieuw beginnen.');
  form.hidden = false; done.hidden = true;
  form.querySelector('[data-group="klus"] button').focus({ preventScroll: true });
  $('aanvraag').scrollIntoView();
});
}
