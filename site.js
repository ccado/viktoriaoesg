/* ÖSG Viktoria 08: öffentliche Website, gerendert aus dem Inhalts-Store (content.js).
   Hash-Routing: #/: #/verein: #/abteilungen: #/abteilung/:slug: #/mannschaften ,
   #/news: #/news/:slug: #/termine: #/dokumente: #/kontakt: #/impressum: #/datenschutz */
(function () {
  const S = window.OSG.Store;
  let C = S.load();

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const para = (t) => String(t || '').split(/\n{2,}/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br />')}</p>`).join('');
  const dt = (d) => { if (!d) return ''; const x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
  /* Nur Web-Adressen und Dateien der eigenen Seite als Link zulassen */
  const link = (u) => {
    const x = String(u || '').replace(/[\u0000-\u0020]+/g, (z) => (/^ +$/.test(z) ? ' ' : '')).trim();
    if (/^https?:\/\//i.test(x)) return x;
    return /^[a-z][a-z0-9+.\s-]*:/i.test(x) || /^[\\/]{2}/.test(x) ? '' : x;
  };
  const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* Kuratierte lizenzfreie Fotos (Unsplash-Lizenz), direkt vom Bild-CDN.
     Im Admin pro Eintrag durch eigene Bilder ersetzbar. */
  const CDN = 'https://images.unsplash.com/photo-';
  function UNS(id, w, h) {
    if (String(id).indexOf('http') === 0) return id;
    const maxw = Math.max(640, Math.round((window.innerWidth || 1200) * 1.4));
    const bw = Math.min(w || 1200, maxw);
    const bh = h ? Math.round(h * (bw / (w || 1200))) : 0;
    return CDN + id + '?w=' + bw + (bh ? '&h=' + bh : '') + '&fit=crop&auto=format&q=62';
  }
  const PIC = {
    hero: '1571080096581-53aefc318ac3',
    fussball: '1606925797300-0b35e9d1794e',
    boxen: '1636581563867-1ecab574858f',
    boxen2: '1716306886418-f84f6d4c2f3a',
    tischtennis: '1770189993553-9537c0846d05',
    gymnastik: '1742249715229-0ce01dd19358',
    gymnastik2: '1747336406564-717968046260',
    team: '1641159009736-8a5fd4e52fef',
    team2: '1529929344488-5e812ddb6e2a',
    teamfoto: '1748111405983-d1b10316eb83',
    kinder: '1622659097509-4d56de14539e',
    damen: '1535506197904-e5c09c0e5619',
    spiel: '1600077063877-22118d6290eb',
    platz: '1478851814281-61a21b884e62'
  };
  /* Feste Zuordnung je News-Beitrag, damit kein Bild doppelt erscheint */
  const NEWS_PIC = {
    'probetraining': 'kinder',
    'ein-neues-kapitel-beginnt': 'team',
    'generationsuebergreifende-solidaritaet': 'teamfoto'
  };
  const ROTATE = ['team', 'teamfoto', 'team2', 'damen', 'kinder', 'spiel', 'fussball'];
  /* sofort: true für das große Startbild, alle anderen Bilder laden erst beim Scrollen */
  function photo(url, key, seed, cls, w, h, sofort) {
    let k = key;
    if (key === 'news') k = NEWS_PIC[seed] || ROTATE[String(seed).length % ROTATE.length];
    if (key === 'rotate') k = ROTATE[(seed || 0) % ROTATE.length];
    const id = PIC[k] || PIC.fussball;
    const src = url || UNS(id, w, h);
    return `<div class="media ${cls || ''}"><img ${sofort ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" src="${esc(src)}" alt="" data-fallback="${UNS(PIC.fussball, w, h)}" /></div>`;
  }

  /* Bilder-Fallback: onerror + Timeout, falls ein Request hängt */
  function wireImages(root) {
    root.querySelectorAll('.media img[data-fallback]').forEach((im) => {
      const swap = () => {
        if (im.dataset.fb === '1') return;
        im.dataset.fb = '1';
        im.src = im.dataset.fallback;
      };
      im.addEventListener('error', swap);
      if (im.loading !== 'lazy') setTimeout(() => { if (!im.naturalWidth) swap(); }, 9000);
    });
  }

  const NAV = [
    ['#/verein', 'Verein'],
    ['#/abteilungen', 'Abteilungen'],
    ['#/mannschaften', 'Mannschaften'],
    ['#/news', 'News'],
    ['#/termine', 'Termine'],
    ['#/faq', 'FAQ'],
    ['#/kontakt', 'Kontakt']
  ];

  const crestText = (cls) => `<span class="crest ${cls || ''}" aria-hidden="true"><b>ÖSG</b><small>08</small></span>`;
  const crest = (cls) => C.settings.logoUrl
    ? `<img class="crest-img ${cls || ''}" src="${esc(C.settings.logoUrl)}" alt="Wappen ${esc(C.settings.clubName)}" />`
    : crestText(cls);

  /* Interaktive Karte, vom Verein so gewünscht. Lädt erst in der Nähe des sichtbaren Bereichs,
     dabei geht die IP-Adresse der Besucher an Google. */
  const mapBox = (cls) => `
    <div class="contact__map ${cls || ''}">
      <iframe title="Karte: ${esc(C.settings.groundAddress)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen
        src="https://maps.google.com/maps?q=${encodeURIComponent(C.settings.groundAddress)}&z=15&output=embed"></iframe>
    </div>`;

  /* ---------- Shell ---------- */
  function shell() {
    const st = C.settings;
    document.body.dataset.palette = st.palette;
    document.body.dataset.headline = st.headline;
    document.getElementById('siteNav').innerHTML = NAV.map(([h, l]) => `<a href="${h}">${l}</a>`).join('');
    const brandCrest = document.querySelector('.brand .crest, .brand .crest-img');
    if (brandCrest) brandCrest.outerHTML = crest();
    document.getElementById('mobileNav').innerHTML = NAV.concat([['#/mitglied-werden', 'Mitglied werden']]).map(([h, l]) => `<a href="${h}">${l}</a>`).join('');
    document.getElementById('footerRoot').innerHTML = `
      <div class="wrap footer-top">
        <div class="footer-brand">
          ${crest()}
          <p>${esc(st.longName)}: Vereinssport im Dortmunder Osten, seit ${esc(st.founded)}.</p>
        </div>
        <div class="footer-col"><h4>Verein</h4><a href="#/verein">Über uns</a><a href="#/abteilungen">Abteilungen</a><a href="#/mannschaften">Mannschaften</a><a href="#/news">News</a><a href="#/faq">FAQ</a></div>
        <div class="footer-col"><h4>Mitmachen</h4><a href="#/kontakt">Probetraining</a><a href="#/mitglied-werden">Mitglied werden</a><a href="#/dokumente">Dokumente</a><a href="#/kontakt">Partner werden</a></div>
        <div class="footer-col"><h4>Kontakt</h4><a href="mailto:${esc(st.email)}">${esc(st.email)}</a><a href="${esc(link(st.instagram))}" target="_blank" rel="noopener">Instagram</a><a href="#/kontakt">Anfahrt</a></div>
      </div>
      <div class="wrap footer-bottom">
        <span>© ${new Date().getFullYear()} ${esc(st.legalName)} · ${esc(st.street)}, ${esc(st.zip)} ${esc(st.city)}</span>
        <div class="legal"><a href="#/impressum">Impressum</a><a href="#/datenschutz">Datenschutz</a><a href="admin.html">Admin</a></div>
      </div>`;
    document.querySelectorAll('.crest-img').forEach((im) => im.addEventListener('error', () => { im.outerHTML = crestText(); }));
  }

  /* ---------- Bausteine ---------- */
  const pageHead = (kicker, title, lead) => `
    <section class="page-head">
      <div class="wrap">
        <span class="kicker">${esc(kicker)}</span>
        <h1>${esc(title)}</h1>
        ${lead ? `<p class="lead">${esc(lead)}</p>` : ''}
      </div>
    </section>`;

  const newsCard = (n) => `
    <a class="news" href="#/news/${esc(n.slug)}">
      ${photo(n.image, 'news', n.slug, 'news__img', 800, 500)}
      <div class="news__body">
        <span class="news__meta">${esc(n.category)} · ${dt(n.date)}</span>
        <h3>${esc(n.title)}</h3>
        <p>${esc(n.excerpt)}</p>
      </div>
    </a>`;

  const eventRow = (e) => `
    <div class="ev">
      <div class="ev__date"><b>${dt(e.date).slice(0, 5)}</b><span>${esc(e.time || '')}</span></div>
      <div class="ev__main"><strong>${esc(e.title)}</strong><span>${esc(e.place || '')}</span></div>
      <span class="tag">${esc(e.category || '')}</span>
    </div>`;

  /* Leere Angaben und interne Hinweise nicht öffentlich zeigen */
  const zeiten = (t) => (!t || /im Admin-Bereich/i.test(t) ? 'auf Anfrage' : t);
  const sortedNews = () => C.news.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const sortedDepts = () => C.depts.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const upcoming = () => C.events.filter((e) => String(e.date || '') >= heute()).sort((a, b) => String(a.date).localeCompare(String(b.date)));

  /* ---------- Seiten ---------- */
  function home() {
    const st = C.settings, hero = C.pages['startseite-hero'], intro = C.pages['ueber-uns-text'];
    return `
    <section class="hero">
      ${st.heroStyle === 'farbe' ? '' : `<div class="hero__media">${photo(hero.image, 'hero', 'hero-osg', '', 1800, 1100, true)}</div>`}
      <div class="hero__overlay" aria-hidden="true"></div>
      <div class="hero__slash" aria-hidden="true"></div>
      <div class="wrap hero__inner">
        <span class="kicker">${esc(hero.kicker)}</span>
        <h1>Viktoria <span class="yr">08</span></h1>
        <p class="hero__sub">${esc(hero.sub)}</p>
        <div class="hero__cta">
          <a class="btn" href="#/mitglied-werden" style="--bg:#fff;--fg:var(--ink);border-color:#fff">Mitglied werden <span class="arr">→</span></a>
          <a class="btn btn--ghost" href="#/abteilungen">Abteilungen ansehen</a>
        </div>
        <div class="hero__strip">
          <div><b>${esc(st.founded)}</b><span>Gegründet</span></div>
          <div><b>${esc(st.members)}</b><span>Mitglieder</span></div>
          <div><b>${C.depts.length}</b><span>Abteilungen</span></div>
          <div><b>${C.teams.length}</b><span>Mannschaften</span></div>
        </div>
      </div>
    </section>

    <div class="ticker" aria-hidden="true"><div class="ticker__track">${
      [].concat(C.depts.map((d) => d.name), ['Jugendförderung', 'Seit ' + st.founded, st.district])
        .concat(C.depts.map((d) => d.name), ['Jugendförderung', 'Seit ' + st.founded, st.district])
        .map((t) => `<span>${esc(t)}</span>`).join('')
    }</div></div>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Der Verein</span><h2 class="section-title">${esc(intro.heading)}</h2></div>
          <div class="intro"><p>${esc(String(intro.body).split(/\n{2,}/)[0])}</p>
            <a class="eyebrow-link" href="#/verein">Mehr über den Verein <span class="arr">→</span></a></div>
        </div>
      </div>
      <div class="stats">
        <div class="wrap stats__grid">
          <div class="stat"><b>${esc(st.founded)}</b><span>Gegründet in Dortmund</span></div>
          <div class="stat"><b>${esc(st.members)}</b><span>Aktive Mitglieder</span></div>
          <div class="stat"><b>${C.teams.length}</b><span>Mannschaften</span></div>
          <div class="stat"><b>${C.depts.length}</b><span>Sport-Abteilungen</span></div>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:clamp(48px,6vw,90px)">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Unsere Abteilungen</span><h2 class="section-title">Such dir<br />deinen Sport</h2></div>
          <a class="eyebrow-link" href="#/abteilungen">Alle Trainingszeiten <span class="arr">→</span></a>
        </div>
        <div class="dept-grid">${sortedDepts().map((d, i) => `
          <a class="dept" href="#/abteilung/${esc(d.slug)}">
            ${photo(d.image, d.slug, d.slug, 'dept__img', 700, 560)}
            <div class="dept__body">
              <span class="dept__num">${String(i + 1).padStart(2, '0')}</span>
              <h3>${esc(d.name)}</h3>
              <p>${esc(d.teaser)}</p>
              <span class="dept__link">Mehr erfahren <span class="arr">→</span></span>
            </div>
          </a>`).join('')}</div>
      </div>
    </section>

    <section class="section join">
      <div class="wrap join__grid">
        <div>
          <span class="kicker" style="color:#fff">Mitglied werden</span>
          <h2>Komm<br />ins Team</h2>
          <p>${esc(String(C.pages['mitglied-werden'].body).split(/\n{2,}/)[0])}</p>
          <div class="join__cta">
            <a class="btn btn--solidlight" href="#/mitglied-werden">Antrag online stellen <span class="arr">→</span></a>
            <a class="btn btn--ghost" href="#/kontakt" style="border-color:rgba(255,255,255,.55);color:#fff">Erst Probetraining</a>
          </div>
        </div>
        <div class="steps">
          <div class="step"><b>1</b><div><strong>Anfrage schicken</strong><span>Formular ausfüllen. Wir melden uns mit Termin und Ansprechperson.</span></div></div>
          <div class="step"><b>2</b><div><strong>Reinschnuppern</strong><span>Beim Training mitmachen und Team, Trainer und Verein kennenlernen.</span></div></div>
          <div class="step"><b>3</b><div><strong>Dabei sein</strong><span>Antrag ausfüllen, abgeben, dabei sein.</span></div></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Spieltag & Kalender</span><h2 class="section-title">Vom Platz<br />und drumherum</h2></div>
          <a class="eyebrow-link" href="#/termine">Alle Termine <span class="arr">→</span></a>
        </div>
        <div class="panel">
          <div class="panel__head"><b>Nächste Termine</b><span class="lg">Spiele & Veranstaltungen</span></div>
          <div class="panel__body">${upcoming().slice(0, 4).map(eventRow).join('') || '<p class="muted">Zurzeit sind keine kommenden Termine eingetragen.</p>'}</div>
          <div class="panel__foot"><span>${esc(C.settings.groundName)}</span><a class="eyebrow-link" href="#/termine" style="color:#fff">Alle Termine <span class="arr">→</span></a></div>
        </div>
      </div>
    </section>

    <section class="section alt">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Aktuelles</span><h2 class="section-title">News aus<br />dem Verein</h2></div>
          <a class="eyebrow-link" href="#/news">Alle News <span class="arr">→</span></a>
        </div>
        <div class="news-grid three">${sortedNews().slice(0, 3).map(newsCard).join('')}</div>
      </div>
    </section>

    <section class="section sponsors">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Partner & Sponsoren</span><h2 class="section-title">Gemeinsam stark</h2>
            <p>Unsere Partner machen Vereinssport möglich. Zeig Flagge im Dortmunder Osten.</p></div>
          <a class="eyebrow-link" href="#/kontakt">Partner werden <span class="arr">→</span></a>
        </div>
        <div class="sponsors__grid">${C.partners.map((p) => {
          const innen = p.logo ? `<img src="${esc(p.logo)}" alt="${esc(p.name)}" loading="lazy" />` : esc(p.name || 'Partner');
          return link(p.url) ? `<a class="sponsor" href="${esc(link(p.url))}" target="_blank" rel="noopener">${innen}</a>` : `<div class="sponsor">${innen}</div>`;
        }).join('')}</div>
      </div>
    </section>

    ${contactBlock()}`;
  }

  function contactBlock() {
    const st = C.settings;
    return `
    <section class="section contact">
      <div class="wrap contact__grid">
        <div>
          <span class="kicker">Kontakt & Anfahrt</span>
          <h2>Schau<br />vorbei</h2>
          <dl class="contact__list">
            <div class="cline"><dt>Verein</dt><dd>${esc(st.legalName)}<br />${esc(st.street)}, ${esc(st.zip)} ${esc(st.city)}</dd></div>
            <div class="cline"><dt>Fußball</dt><dd>${esc(st.groundName)}<br />${esc(st.groundAddress)}</dd></div>
            <div class="cline"><dt>Halle</dt><dd>${esc(st.hallName)}<br />${esc(st.hallAddress)}</dd></div>
            <div class="cline"><dt>E-Mail</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd></div>
            <div class="cline"><dt>Instagram</dt><dd><a href="${esc(link(st.instagram))}" target="_blank" rel="noopener">${esc(st.instagramHandle)}</a></dd></div>
          </dl>
          <div class="contact__cta">
            <a class="btn" href="#/kontakt">Anfrage schicken <span class="arr">→</span></a>
            <a class="btn btn--ghost" href="mailto:${esc(st.email)}" style="border-color:rgba(255,255,255,.5);color:#fff">Nachricht schreiben</a>
          </div>
        </div>
        ${mapBox()}
      </div>
    </section>`;
  }

  function verein() {
    const p = C.pages, st = C.settings;
    const groups = ['Vorstand', 'Sport', 'Trainerteam'];
    const split = [
      ['about-us-leadership', 'fussball', false],
      ['about-us-values', 'team', true],
      ['about-us-clublife', 'team2', false]
    ];
    return pageHead('Der Verein', p['ueber-uns-text'].heading, p['ueber-uns-text'].sub || '') + `
    <section class="section">
      <div class="wrap prose-grid">
        <article class="prose">${para(p['ueber-uns-text'].body)}</article>
        <aside class="factbox">
          <h4>Auf einen Blick</h4>
          <dl class="fact"><dt>Gegründet</dt><dd>${esc(st.founded)}</dd></dl>
          <dl class="fact"><dt>Mitglieder</dt><dd>${esc(st.members)}</dd></dl>
          <dl class="fact"><dt>Abteilungen</dt><dd>${C.depts.map((d) => esc(d.name)).join(', ')}</dd></dl>
          <dl class="fact"><dt>Mannschaften</dt><dd>${C.teams.length}</dd></dl>
          <dl class="fact"><dt>Stadtteil</dt><dd>${esc(st.district)}</dd></dl>
        </aside>
      </div>
    </section>
    <section class="section alt">
      <div class="wrap split-list">${split.map(([k, kw, flip]) => `
        <article class="split${flip ? ' split--flip' : ''}">
          ${photo(p[k].image, kw, k, 'split__img', 900, 900)}
          <div class="split__text">
            <span class="kicker">${esc(p[k].kicker || 'Unser')}</span>
            <h2>${esc(p[k].heading)}</h2>
            ${para(p[k].body)}
          </div>
        </article>`).join('')}</div>
    </section>
    <section class="section">
      <div class="wrap">
        <div class="section-head"><div><span class="kicker">Vorstand & Ansprechpartner</span><h2 class="section-title">Wer den<br />Verein trägt</h2></div>
        <p>Alle Ämter werden ehrenamtlich ausgeübt: neben Beruf und Familie.</p></div>
        ${groups.map((g) => {
          const list = C.people.filter((x) => x.publish !== false && x.area === g).sort((a, b) => (a.order || 0) - (b.order || 0));
          if (!list.length) return '';
          return `<h4 class="group-title">${esc(g)}</h4><div class="people">${list.map((x) => `
            <div class="person">
              ${x.photo ? `<img class="avatar avatar--img" src="${esc(x.photo)}" alt="${esc(x.name)}" />` : `<span class="avatar">${esc((x.name || '?').trim().charAt(0))}</span>`}
              <div><strong>${esc(x.name)}</strong><span>${esc(x.role)}</span>
              ${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}${x.phone ? `<a href="tel:${esc(String(x.phone).replace(/\s/g, ''))}">${esc(x.phone)}</a>` : ''}${!x.email && !x.phone ? '<span class="muted">Kontakt über den Verein</span>' : ''}</div>
            </div>`).join('')}</div>`;
        }).join('')}
      </div>
    </section>
    ${anlageSection()}`;
  }

  function anlageSection() {
    const p = C.pages['sportanlage'], st = C.settings;
    return `<section class="section alt">
      <div class="wrap">
        <div class="section-head"><div><span class="kicker">${esc(p.sub || 'Sportanlage')}</span><h2 class="section-title">${esc(p.heading)}</h2></div>
          <a class="eyebrow-link" href="#/kontakt">Anfahrt & Kontakt <span class="arr">→</span></a></div>
        <div class="anlage">
          ${photo(p.image, 'platz', 'anlage', 'anlage__img', 1000, 750)}
          <div>
            <div class="fact-grid">${(st.groundFacts || []).map((f) => `<div><span>${esc(f.k)}</span><b>${esc(f.v)}</b></div>`).join('')}</div>
            <article class="prose" style="margin-top:26px">${para(p.body)}</article>
          </div>
        </div>
      </div>
    </section>`;
  }

  function abteilungen() {
    return pageHead('Unsere Abteilungen', 'Vier Abteilungen, ein Verein', 'Fußball, Boxen, Tischtennis und Gymnastik: such dir deinen Sport.') + `
    <section class="section">
      <div class="wrap dept-list">${sortedDepts().map((d, i) => `
        <article class="dept-row">
          ${photo(d.image, d.slug, d.slug + '-row', 'dept-row__img', 900, 700)}
          <div>
            <span class="dept__num">${String(i + 1).padStart(2, '0')}</span>
            <h2>${esc(d.name)}</h2>
            <p>${esc(d.teaser)}</p>
            <dl class="mini">
              <div><dt>Training</dt><dd>${esc(zeiten(d.times))}</dd></div>
              <div><dt>Ort</dt><dd>${esc(d.place || '')}</dd></div>
            </dl>
            <div class="row-cta"><a class="btn btn--ink" href="#/abteilung/${esc(d.slug)}">Zur Abteilung <span class="arr">→</span></a>
            <a class="btn btn--outline-ink" href="#/kontakt?dept=${encodeURIComponent(d.name)}">Probetraining</a></div>
          </div>
        </article>`).join('')}</div>
    </section>`;
  }

  function abteilung(slug) {
    const d = C.depts.find((x) => x.slug === slug);
    if (!d) return notFound();
    const teams = C.teams.filter((t) => t.dept === d.name).sort((a, b) => (a.order || 0) - (b.order || 0));
    return pageHead('Abteilung', d.name, d.teaser) + `
    <section class="section">
      <div class="wrap prose-grid">
        <article class="prose">${para(d.body)}</article>
        <aside class="factbox">
          <h4>Training</h4>
          <dl class="fact"><dt>Zeiten</dt><dd>${esc(zeiten(d.times))}</dd></dl>
          <dl class="fact"><dt>Ort</dt><dd>${esc(d.place || '')}</dd></dl>
          <a class="btn" href="#/kontakt?dept=${encodeURIComponent(d.name)}" style="margin-top:18px">Probetraining anfragen <span class="arr">→</span></a>
        </aside>
      </div>
      <div class="wrap" style="margin-top:clamp(28px,4vw,54px)">${photo(d.image, PIC[d.slug + '2'] ? d.slug + '2' : d.slug, d.slug, 'wide-img', 1800, 800)}</div>
    </section>
    ${teams.length ? `<section class="section alt"><div class="wrap">
      <div class="section-head"><div><span class="kicker">Mannschaften</span><h2 class="section-title">${esc(d.name)} Teams</h2></div></div>
      <div class="team-grid">${teams.map(teamCard).join('')}</div></div></section>` : ''}`;
  }

  const klasse = (t) => t.ageClass || t.group || t.dept || '';
  const teamCard = (t, i) => `
    <a class="team-card" href="#/mannschaft/${esc(t.slug || t.id)}" data-klasse="${esc(klasse(t))}">
      ${photo(t.image, 'rotate', i || 0, 'team-card__img', 800, 500)}
      <div class="team-card__body">
        <h3>${esc(t.name)}</h3>
        ${t.league ? `<span class="tag">${esc(t.league)}</span>` : ''}
        <dl class="mini">
          <div><dt>Trainer</dt><dd>${esc(String(t.coaches || 'wird ergänzt').replace(/ \(Trainer(in)?\)/g, ''))}</dd></div>
          <div><dt>Training</dt><dd>${esc(zeiten(t.times))}</dd></div>
        </dl>
        <span class="dept__link">Kader & Spielplan <span class="arr">→</span></span>
      </div>
    </a>`;

  function mannschaft(slug) {
    const t = C.teams.find((x) => (x.slug || x.id) === slug);
    if (!t) return notFound();
    const roster = t.roster || [];
    const matches = (t.matches || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return pageHead((t.group || t.dept) + (t.ageClass ? ' · ' + t.ageClass : ''), t.name, t.league || '') + `
    <section class="section">
      <div class="wrap prose-grid">
        <div>${photo(t.image, 'rotate', 3, 'wide-img', 1400, 800)}
          <a class="eyebrow-link" href="#/mannschaften" style="margin-top:18px">← Alle Mannschaften</a></div>
        <aside class="factbox">
          <h4>Mannschaft</h4>
          <dl class="fact"><dt>Liga</dt><dd>${esc(t.league || 'Freizeitrunde')}</dd></dl>
          <dl class="fact"><dt>Altersklasse</dt><dd>${esc(t.ageClass || t.group || '')}</dd></dl>
          <dl class="fact"><dt>Trainer</dt><dd>${esc(t.coaches || 'wird ergänzt')}</dd></dl>
          <dl class="fact"><dt>Training</dt><dd>${esc(zeiten(t.times))}</dd></dl>
          ${t.contactEmail ? `<dl class="fact"><dt>Kontakt</dt><dd><a href="mailto:${esc(t.contactEmail)}">${esc(t.contactEmail)}</a></dd></dl>` : ''}
          ${t.contactPhone ? `<dl class="fact"><dt>Telefon</dt><dd><a href="tel:${esc(String(t.contactPhone).replace(/\s/g, ''))}">${esc(t.contactPhone)}</a></dd></dl>` : ''}
          <a class="btn" href="#/kontakt?dept=${encodeURIComponent(t.dept)}" style="margin-top:18px">Probetraining anfragen <span class="arr">→</span></a>
        </aside>
      </div>
    </section>
    <section class="section alt">
      <div class="wrap">
        <div class="section-head"><div><span class="kicker">Kader</span><h2 class="section-title">Unser Team</h2></div></div>
        ${roster.length ? `<div class="roster">${roster.map((p) => `
          <div class="player"><span class="player__nr">${esc(p.nr || '')}</span>
            <div><strong>${esc(p.name)}</strong><span>${esc(p.position || '')}</span></div></div>`).join('')}</div>`
          : '<p class="muted">Der Kader wird gerade zusammengestellt.</p>'}
      </div>
    </section>
    <section class="section">
      <div class="wrap">
        <div class="section-head"><div><span class="kicker">Spielplan</span><h2 class="section-title">Nächste Spiele</h2></div>
          <a class="eyebrow-link" href="#/termine">Alle Termine <span class="arr">→</span></a></div>
        ${matches.length ? `<div class="panel light"><div class="panel__body">${matches.map((m) => `
          <div class="ev">
            <div class="ev__date"><b>${dt(m.date).slice(0, 5)}</b><span>${esc(m.time || '')}</span></div>
            <div class="ev__main"><strong>${m.home === 'auswaerts' ? esc(m.opponent) + ' : ' + esc(C.settings.clubName) : esc(C.settings.clubName) + ' : ' + esc(m.opponent)}</strong>
              <span>${m.home === 'auswaerts' ? 'Auswärtsspiel' : 'Heimspiel'}</span></div>
            <span class="tag">${esc(m.result || 'offen')}</span>
          </div>`).join('')}</div></div>`
          : '<p class="muted">Der Spielplan wird noch eingetragen. Aktuelle Spiele stehen auf fussball.de.</p>'}
      </div>
    </section>`;
  }

  function mannschaften() {
    const groups = [...new Set(C.teams.map((t) => t.group || t.dept))];
    const klassen = [...new Set(C.teams.slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map(klasse))].filter(Boolean);
    return pageHead('Mannschaften', 'Unsere Teams', 'Alle Mannschaften der ÖSG Viktoria 08, von den G-Junioren bis zu den Altherren.') + `
    <section class="section"><div class="wrap">
      <div class="filter" id="teamFilter" role="group" aria-label="Nach Altersklasse filtern">${['Alle'].concat(klassen).map((k, i) => `<button type="button" data-k="${i ? esc(k) : ''}" aria-pressed="${!i}">${esc(k)}</button>`).join('')}</div>
      ${groups.map((g) => `<div class="team-gruppe"><h2 class="group-title">${esc(g)}</h2><div class="team-grid">${C.teams.filter((t) => (t.group || t.dept) === g).sort((a, b) => (a.order || 0) - (b.order || 0)).map(teamCard).join('')}</div></div>`).join('')}
    </div></section>`;
  }

  function faq() {
    return pageHead('Häufige Fragen', 'FAQ', 'Die Fragen, die uns am häufigsten erreichen.') + `
    <section class="section"><div class="wrap faq-list">${(C.faq || []).map((f) => `
      <details class="qa"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
      <div class="faq-cta"><p>Frage nicht dabei?</p><a class="btn btn--ink" href="#/kontakt">Schreib uns <span class="arr">→</span></a></div>
    </div></section>`;
  }

  function newsList() {
    return pageHead('Aktuelles', 'News', 'Neuigkeiten aus dem Verein und den Abteilungen.') + `
    <section class="section"><div class="wrap"><div class="news-grid">${sortedNews().map(newsCard).join('') || '<p class="muted">Noch keine Beiträge.</p>'}</div></div></section>`;
  }

  function newsDetail(slug) {
    const n = C.news.find((x) => x.slug === slug);
    if (!n) return notFound();
    return pageHead(n.category + ' · ' + dt(n.date), n.title, n.excerpt) + `
    <section class="section"><div class="wrap prose-grid">
      <article class="prose">${para(n.body)}</article>
      <aside>${photo(n.image, 'news', n.slug, 'aside-img', 900, 700)}<a class="eyebrow-link" href="#/news" style="margin-top:18px;display:inline-flex">← Alle News</a></aside>
    </div></section>`;
  }

  function termine() {
    return pageHead('Kalender', 'Termine', 'Spiele, Turniere und Veranstaltungen.') + `
    <section class="section"><div class="wrap"><div class="panel light">
      <div class="panel__body">${upcoming().map(eventRow).join('') || '<p class="muted">Zurzeit sind keine kommenden Termine eingetragen.</p>'}</div>
    </div></div></section>
    ${anlageSection()}`;
  }

  function dokumente() {
    const cats = [...new Set(C.docs.map((d) => d.category))];
    return pageHead('Downloads', 'Dokumente', 'Anträge, Formulare und Infos zum Herunterladen.') + `
    <section class="section"><div class="wrap">
      ${cats.map((c) => `<h4 class="group-title">${esc(c)}</h4><div class="doc-list">${C.docs.filter((d) => d.category === c).map((d) => {
        const url = link(d.url), pdf = /\.pdf$/i.test(url);
        const innen = `<span class="doc__ico">${pdf ? 'PDF' : url ? 'DOK' : '—'}</span>
          <span class="doc__name">${esc(d.title)}<small>${!url ? 'Datei folgt' : pdf ? 'Herunterladen' : 'Öffnen und drucken'}</small></span>`;
        return url ? `<a class="doc" href="${esc(url)}" target="_blank" rel="noopener">${innen}<span class="arr">→</span></a>` : `<div class="doc">${innen}</div>`;
      }).join('')}</div>`).join('')}
    </div></section>`;
  }

  function kontakt(query) {
    const st = C.settings;
    const pre = (query.get && query.get('dept')) || '';
    const deptOpts = C.depts.map((d) => `<option${d.name === pre ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
    const fbTeams = C.teams.filter((t) => t.dept === 'Fußball').sort((a, b) => (a.order || 0) - (b.order || 0));
    const teamGroups = [...new Set(fbTeams.map((t) => t.group || 'Mannschaften'))].map((g) =>
      `<optgroup label="${esc(g)}">${fbTeams.filter((t) => (t.group || 'Mannschaften') === g)
        .map((t) => `<option>${esc(t.name)}${t.league ? ' (' + esc(t.league) + ')' : ''}</option>`).join('')}</optgroup>`).join('');
    return pageHead('Kontakt', 'Schreib uns', 'Probetraining, Mitgliedschaft, Sponsoring oder einfach eine Frage: wir melden uns.') + `
    <section class="section"><div class="wrap form-grid">
      <form class="form" id="anfrageForm" novalidate>
        <h3>Anfrage / Anmeldung</h3>
        <div class="f2">
          <label>Anliegen<select name="type"><option>Probetraining</option><option>Mitgliedsantrag</option><option>Sponsoring / Partner</option><option>Ehrenamt</option><option>Allgemeine Frage</option></select></label>
          <label>Abteilung<select name="dept" id="deptSel"><option value="">bitte wählen</option>${deptOpts}</select></label>
        </div>
        <label id="teamWrap"${pre === 'Fußball' ? '' : ' hidden'}>Mannschaft (optional)
          <select name="team"><option value="">weiß ich noch nicht</option>${teamGroups}</select>
        </label>
        <div class="f2">
          <label>Name *<input name="name" maxlength="120" autocomplete="name" required placeholder="Vor- und Nachname" /></label>
          <label>Geburtsjahr<input name="birth" maxlength="10" placeholder="z. B. 2014" /></label>
        </div>
        <div class="f2">
          <label>E-Mail *<input name="email" maxlength="120" autocomplete="email" type="email" required placeholder="name@mail.de" /></label>
          <label>Telefon<input name="phone" maxlength="40" autocomplete="tel" placeholder="optional" /></label>
        </div>
        <label>Nachricht<textarea name="message" maxlength="3000" rows="5" placeholder="Worum geht's?"></textarea></label>
        <label class="check"><input type="checkbox" name="privacy" required /> <span>Ich habe die <a href="#/datenschutz">Datenschutzerklärung</a> gelesen und bin mit der Verarbeitung meiner Daten zur Bearbeitung der Anfrage einverstanden.</span></label>
        <button class="btn" type="submit">Anfrage senden <span class="arr">→</span></button>
        <p class="form-note" id="formNote" role="status"></p>
      </form>
      <aside class="factbox">
        <h4>Direkt erreichen</h4>
        <dl class="fact"><dt>E-Mail</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd></dl>
        <dl class="fact"><dt>Anschrift</dt><dd>${esc(st.legalName)}<br />${esc(st.street)}<br />${esc(st.zip)} ${esc(st.city)}</dd></dl>
        <dl class="fact"><dt>Fußball</dt><dd>${esc(st.groundAddress)}</dd></dl>
        <dl class="fact"><dt>Halle</dt><dd>${esc(st.hallAddress)}</dd></dl>
        <dl class="fact"><dt>Instagram</dt><dd><a href="${esc(link(st.instagram))}" target="_blank" rel="noopener">${esc(st.instagramHandle)}</a></dd></dl>
      </aside>
    </div>
    <div class="wrap" style="margin-top:clamp(28px,4vw,54px)">${mapBox('tall')}</div>
    </section>`;
  }

  function antrag(query) {
    const st = C.settings, p = C.pages['mitglied-werden'];
    const preD = (query.get && query.get('dept')) || '';
    const preT = (query.get && query.get('team')) || '';
    const deptOpts = C.depts.map((d) => `<option${d.name === preD ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
    const fbTeams = C.teams.filter((t) => t.dept === 'Fußball').sort((a, b) => (a.order || 0) - (b.order || 0));
    const teamGroups = [...new Set(fbTeams.map((t) => t.group || 'Mannschaften'))].map((g) =>
      `<optgroup label="${esc(g)}">${fbTeams.filter((t) => (t.group || 'Mannschaften') === g)
        .map((t) => `<option${t.name === preT ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('');

    return pageHead('Mitglied werden', 'Aufnahmeantrag', 'Antrag online ausfüllen und absenden. Wir melden uns nach der Prüfung durch den Vorstand.') + `
    <section class="section"><div class="wrap form-grid">
      <form class="form form--antrag" id="antragForm" novalidate>
        <fieldset>
          <legend>Sportart</legend>
          <div class="f2">
            <label>Abteilung *<select name="dept" id="aDept" required><option value="">bitte wählen</option>${deptOpts}</select></label>
            <label id="aTeamWrap"${preD === 'Fußball' ? '' : ' hidden'}>Mannschaft
              <select name="team"><option value="">weiß ich noch nicht</option>${teamGroups}</select></label>
          </div>
          <label>Gewünschter Beginn<input name="beginn" type="date" /></label>
        </fieldset>

        <fieldset>
          <legend>Angaben zur Person</legend>
          <div class="f2">
            <label>Vorname *<input name="vorname" maxlength="120" autocomplete="given-name" required /></label>
            <label>Nachname *<input name="nachname" maxlength="120" autocomplete="family-name" required /></label>
          </div>
          <div class="f2">
            <label>Geburtsdatum *<input name="geburtsdatum" type="date" required /></label>
            <label>Geschlecht<select name="geschlecht"><option value="">keine Angabe</option><option>weiblich</option><option>männlich</option><option>divers</option></select></label>
          </div>
          <div class="f2">
            <label>Straße und Hausnummer *<input name="strasse" maxlength="120" autocomplete="street-address" required /></label>
            <label>PLZ und Ort *<input name="plzOrt" maxlength="120" required placeholder="44143 Dortmund" /></label>
          </div>
          <div class="f2">
            <label>E-Mail *<input name="email" maxlength="120" autocomplete="email" type="email" required /></label>
            <label>Telefon / Mobil *<input name="telefon" maxlength="40" autocomplete="tel" required /></label>
          </div>
          <label>Staatsangehörigkeit<input name="staat" maxlength="120" /></label>
        </fieldset>

        <fieldset id="aMinor" hidden>
          <legend>Gesetzliche Vertretung (bei unter 18 Jahren)</legend>
          <p class="fs-hint">Bei Minderjährigen unterschreibt eine erziehungsberechtigte Person.</p>
          <div class="f2">
            <label>Name Erziehungsberechtigte(r) *<input name="ebName" maxlength="120" /></label>
            <label>Telefon *<input name="ebTelefon" maxlength="40" /></label>
          </div>
          <label>E-Mail<input name="ebEmail" maxlength="120" type="email" /></label>
        </fieldset>

        <fieldset>
          <legend>Beitragszahlung (SEPA-Lastschriftmandat)</legend>
          <p class="fs-hint">Wir buchen den Mitgliedsbeitrag bequem per Lastschrift ein. Das Mandat kannst du jederzeit widerrufen.</p>
          <div class="f2">
            <label>Kontoinhaber *<input name="ktoInhaber" maxlength="120" required /></label>
            <label>Kreditinstitut<input name="bank" maxlength="120" /></label>
          </div>
          <div class="f2">
            <label>IBAN *<input name="iban" maxlength="42" required placeholder="DE.. .... .... .... .... .." /></label>
            <label>BIC<input name="bic" maxlength="11" /></label>
          </div>
          <label class="check"><input type="checkbox" name="sepa" required /> <span>Ich ermächtige die ${esc(st.legalName)}, Zahlungen von meinem Konto mittels Lastschrift einzuziehen, und weise mein Kreditinstitut an, die Lastschriften einzulösen. *</span></label>
        </fieldset>

        <fieldset>
          <legend>Erklärungen</legend>
          <label class="check"><input type="checkbox" name="satzung" required /> <span>Ich erkenne die Satzung und die Ordnungen des Vereins an. *</span></label>
          <label class="check"><input type="checkbox" name="privacy" required /> <span>Ich habe die <a href="#/datenschutz">Datenschutzerklärung</a> gelesen und bin mit der Verarbeitung meiner Daten zur Mitgliederverwaltung einverstanden. *</span></label>
          <label class="check"><input type="checkbox" name="fotos" /> <span>Ich bin damit einverstanden, dass Fotos und Videos von Training, Spielen und Vereinsfeiern auf der Website und in den Sozialen Medien des Vereins veröffentlicht werden dürfen (freiwillig, jederzeit widerrufbar).</span></label>
          <label>Anmerkungen<textarea name="message" maxlength="3000" rows="4" placeholder="Vorerfahrung, Fragen"></textarea></label>
        </fieldset>

        <button class="btn" type="submit">Antrag absenden <span class="arr">→</span></button>
        <p class="form-note" id="antragNote" role="status"></p>
        <p class="fs-hint">* Pflichtfeld. Nach dem Absenden prüft der Vorstand den Antrag und meldet sich bei dir.</p>
      </form>

      <aside class="factbox">
        <h4>So geht es weiter</h4>
        <dl class="fact"><dt>1. Antrag</dt><dd>Formular ausfüllen und absenden</dd></dl>
        <dl class="fact"><dt>2. Prüfung</dt><dd>Der Vorstand prüft den Antrag</dd></dl>
        <dl class="fact"><dt>3. Bestätigung</dt><dd>Du bekommst eine Rückmeldung per E-Mail</dd></dl>
        <dl class="fact"><dt>Fragen?</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd></dl>
        <dl class="fact"><dt>Lieber Papier?</dt><dd><a href="#/dokumente">Antrag als PDF</a></dd></dl>
        <dl class="fact"><dt>Erst testen?</dt><dd><a href="#/kontakt">Probetraining anfragen</a></dd></dl>
      </aside>
    </div></section>`;
  }

  function staticPage(slug) {
    const p = C.pages[slug];
    if (!p) return notFound();
    return pageHead('Rechtliches', p.heading) + `<section class="section"><div class="wrap"><article class="prose narrow">${para(p.body)}</article></div></section>`;
  }

  const notFound = () => pageHead('404', 'Seite nicht gefunden') + `<section class="section"><div class="wrap"><a class="btn btn--ink" href="#/">Zur Startseite</a></div></section>`;

  /* ---------- Router ---------- */
  let gezeigt = null;
  function render() {
    C = S.load();
    shell();
    const raw = (location.hash || '#/').slice(1);
    const [path, qs] = raw.split('?');
    const query = new URLSearchParams(qs || '');
    const seg = path.split('/').filter(Boolean);
    const root = document.getElementById('app');
    let html;
    switch (seg[0]) {
      case undefined: html = home(); break;
      case 'verein': html = verein(); break;
      case 'abteilungen': html = abteilungen(); break;
      case 'abteilung': html = abteilung(seg[1]); break;
      case 'mannschaften': html = mannschaften(); break;
      case 'mannschaft': html = mannschaft(seg[1]); break;
      case 'news': html = seg[1] ? newsDetail(seg[1]) : newsList(); break;
      case 'termine': html = termine(); break;
      case 'faq': html = faq(); break;
      case 'dokumente': html = dokumente(); break;
      case 'kontakt': html = kontakt(query); break;
      case 'mitglied-werden': html = antrag(query); break;
      case 'impressum': html = staticPage('impressum'); break;
      case 'datenschutz': html = staticPage('datenschutz'); break;
      default: html = notFound();
    }
    root.innerHTML = html;
    document.querySelectorAll('#siteNav a, #mobileNav a').forEach((a) => {
      a.classList.toggle('active', a.getAttribute('href') === '#/' + (seg[0] || ''));
    });
    const h1 = root.querySelector('h1');
    document.title = (seg[0] && h1 ? h1.textContent.trim() + ' | ' : '') + C.settings.legalName + ' Dortmund';
    // Nur beim Seitenwechsel nach oben springen und den Fokus setzen, nicht beim Nachladen der Inhalte
    if (gezeigt !== null && gezeigt !== raw) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    }
    gezeigt = raw;
    wireImages(root);
    wireTeamFilter();
    wireForm();
    wireAntrag();
  }

  let teamKlasse = ''; // bleibt beim Nachladen der Inhalte und beim Zurückgehen erhalten
  /* Über das Menü aufgerufen, zeigt die Seite wieder alle Mannschaften */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href="#/mannschaften"]');
    if (a && a.closest('header, footer, .mobile-menu')) teamKlasse = '';
  });
  function wireTeamFilter() {
    const f = document.getElementById('teamFilter');
    if (!f) return;
    const waehle = (b) => {
      teamKlasse = b.dataset.k;
      f.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      document.querySelectorAll('.team-gruppe').forEach((g) => {
        const karten = [...g.querySelectorAll('.team-card')];
        karten.forEach((k) => { k.hidden = !!b.dataset.k && k.dataset.klasse !== b.dataset.k; });
        g.hidden = karten.every((k) => k.hidden);
      });
    };
    f.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) waehle(b); });
    const gemerkt = [...f.children].find((b) => b.dataset.k === teamKlasse);
    if (teamKlasse && gemerkt) waehle(gemerkt);
  }

  const FEHLER = () => 'Das Senden hat leider nicht geklappt. Bitte prüfe deine Verbindung und versuche es noch einmal, oder schreib uns an ' + C.settings.email + '.';
  const melde = (note, text, art) => { note.textContent = text; note.className = 'form-note' + (art ? ' ' + art : ''); };
  const mailOk = (x) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(String(x || '').trim());

  const ibanRein = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^IBAN/, '');
  /* Prüfziffer der IBAN (ISO 13616), fängt Tippfehler ab */
  function ibanOk(wert) {
    const x = ibanRein(wert);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(x) || (x.startsWith('DE') && x.length !== 22)) return false;
    let rest = 0;
    for (const c of x.slice(4) + x.slice(0, 4)) rest = Number(String(rest) + parseInt(c, 36)) % 97;
    return rest === 1;
  }

  /* Gemeinsamer Versand beider Formulare. Eingaben bleiben bei Fehlern stehen,
     ohne Datenbank wird nie ein Erfolg gemeldet und nichts im Browser abgelegt. */
  async function sende(f, note, eintrag, danke) {
    if (f.dataset.sendet) return false;
    const DB = window.OSGDB;
    if (!DB || !DB.configured) { melde(note, FEHLER(), 'err'); return false; }
    const knopf = f.querySelector('[type=submit]');
    f.dataset.sendet = '1'; knopf.disabled = true;
    melde(note, 'Wird gesendet...');
    let ok = false;
    try { ok = (await DB.addSubmission(eintrag)).ok; } catch (e) { /* Meldung folgt */ }
    delete f.dataset.sendet; knopf.disabled = false;
    if (ok) { f.reset(); delete f.dataset.offen; }
    melde(note, ok ? danke : FEHLER(), ok ? 'ok' : 'err');
    return ok;
  }
  /* Merkt sich begonnene Eingaben, damit nachgeladene Inhalte sie nicht löschen */
  const merke = (f) => ['input', 'change'].forEach((t) => f.addEventListener(t, () => { f.dataset.offen = '1'; }));

  function wireForm() {
    const f = document.getElementById('anfrageForm');
    if (!f) return;
    merke(f);
    const dept = document.getElementById('deptSel');
    const teamWrap = document.getElementById('teamWrap');
    if (dept && teamWrap) {
      dept.addEventListener('change', () => {
        const show = dept.value === 'Fußball';
        teamWrap.hidden = !show;
        if (!show) teamWrap.querySelector('select').value = '';
      });
    }
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = document.getElementById('formNote');
      const d = Object.fromEntries(new FormData(f).entries());
      if (!String(d.name).trim() || !d.email || !d.privacy) { melde(note, 'Bitte Name, E-Mail und Datenschutz-Einwilligung ausfüllen.', 'err'); return; }
      if (!mailOk(d.email)) { melde(note, 'Bitte prüfe die E-Mail-Adresse.', 'err'); return; }
      sende(f, note, { type: d.type, dept: d.dept, team: d.dept === 'Fußball' ? (d.team || '') : '', name: d.name, birth: d.birth, email: d.email.trim(), phone: d.phone, message: d.message },
        'Danke! Deine Anfrage ist eingegangen und wird im Vereinsbüro geprüft.');
    });
  }

  /* Inhalte aus dem Backend nachladen, falls konfiguriert */
  async function hydrate() {
    const DB = window.OSGDB;
    if (!DB || !DB.configured) return;
    const remote = await DB.fetchContent();
    // Unveränderte Inhalte nicht noch einmal zeichnen
    if (remote && JSON.stringify(remote) !== S.raw()) S.save(remote);
  }

  function wireAntrag() {
    const f = document.getElementById('antragForm');
    if (!f) return;
    merke(f);
    const dept = document.getElementById('aDept');
    const teamWrap = document.getElementById('aTeamWrap');
    dept.addEventListener('change', () => {
      const show = dept.value === 'Fußball';
      teamWrap.hidden = !show;
      if (!show) teamWrap.querySelector('select').value = '';
    });

    const minor = document.getElementById('aMinor');
    const gd = f.querySelector('[name="geburtsdatum"]');
    const pruefeAlter = () => {
      if (!gd.value) { minor.hidden = true; return; }
      const g = new Date(gd.value), jetzt = new Date();
      let alter = jetzt.getFullYear() - g.getFullYear();
      const m = jetzt.getMonth() - g.getMonth();
      if (m < 0 || (m === 0 && jetzt.getDate() < g.getDate())) alter--;
      minor.hidden = alter >= 18;
      minor.querySelectorAll('[name="ebName"], [name="ebTelefon"]').forEach((i) => { i.required = alter < 18; });
    };
    gd.addEventListener('change', pruefeAlter);
    pruefeAlter();

    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const note = document.getElementById('antragNote');
      const d = Object.fromEntries(new FormData(f).entries());
      const fehlt = [];
      [['dept', 'Abteilung'], ['vorname', 'Vorname'], ['nachname', 'Nachname'], ['geburtsdatum', 'Geburtsdatum'],
       ['strasse', 'Straße'], ['plzOrt', 'PLZ und Ort'], ['email', 'E-Mail'], ['telefon', 'Telefon'],
       ['ktoInhaber', 'Kontoinhaber'], ['iban', 'IBAN']].forEach(([k, l]) => { if (!d[k]) fehlt.push(l); });
      if (!d.sepa) fehlt.push('SEPA-Mandat');
      if (!d.satzung) fehlt.push('Satzung anerkennen');
      if (!d.privacy) fehlt.push('Datenschutz');
      if (!minor.hidden) { if (!d.ebName) fehlt.push('Name Erziehungsberechtigte(r)'); if (!d.ebTelefon) fehlt.push('Telefon Erziehungsberechtigte(r)'); }
      if (fehlt.length) { melde(note, 'Bitte noch ausfüllen: ' + fehlt.join(', '), 'err'); return; }
      if (!mailOk(d.email) || (!minor.hidden && d.ebEmail && !mailOk(d.ebEmail))) { melde(note, 'Bitte prüfe die E-Mail-Adresse.', 'err'); return; }
      if (d.geburtsdatum > heute() || d.geburtsdatum < '1900') { melde(note, 'Bitte prüfe das Geburtsdatum.', 'err'); return; }
      if (!ibanOk(d.iban)) { melde(note, 'Bitte prüfe die IBAN, sie enthält einen Tippfehler.', 'err'); return; }
      if (minor.hidden) { d.ebName = d.ebTelefon = d.ebEmail = ''; }

      const payload = {
        'Abteilung': d.dept, 'Mannschaft': d.team || '', 'Beginn': d.beginn || '',
        'Vorname': d.vorname, 'Nachname': d.nachname, 'Geburtsdatum': d.geburtsdatum,
        'Geschlecht': d.geschlecht || '', 'Straße': d.strasse, 'PLZ und Ort': d.plzOrt,
        'Staatsangehörigkeit': d.staat || '',
        'Erziehungsberechtigte(r)': d.ebName || '', 'Telefon EB': d.ebTelefon || '', 'E-Mail EB': d.ebEmail || '',
        'Kontoinhaber': d.ktoInhaber, 'IBAN': ibanRein(d.iban), 'BIC': d.bic || '', 'Kreditinstitut': d.bank || '',
        'SEPA-Mandat': 'erteilt', 'Satzung anerkannt': 'ja',
        'Fotoeinwilligung': d.fotos ? 'ja' : 'nein'
      };
      const eintrag = {
        type: 'Mitgliedsantrag', dept: d.dept, team: d.team || '',
        name: d.vorname + ' ' + d.nachname, birth: d.geburtsdatum,
        email: d.email, phone: d.telefon, message: d.message || '', payload: payload
      };

      sende(f, note, eintrag, 'Danke! Dein Aufnahmeantrag ist eingegangen. Der Vorstand prüft ihn und meldet sich per E-Mail bei dir.')
        .then((ok) => { if (ok) minor.hidden = true; });
    });
  }

  /* Menü auf dem Handy */
  const mm = document.getElementById('mobileMenu');
  const burger = document.getElementById('burger');
  const menue = (auf) => { mm.classList.toggle('open', auf); burger.setAttribute('aria-expanded', String(auf)); };
  burger.addEventListener('click', () => { menue(true); document.getElementById('closeMenu').focus(); });
  document.getElementById('closeMenu').addEventListener('click', () => { menue(false); burger.focus(); });
  mm.addEventListener('click', (e) => { if (e.target.tagName === 'A') menue(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mm.classList.contains('open')) { menue(false); burger.focus(); } });

  window.addEventListener('hashchange', render);
  window.addEventListener('osg:content', () => {
    const f = document.querySelector('#app form');
    // Wer gerade ein Formular ausfüllt oder eine Meldung liest, wird nicht unterbrochen
    if (f && (f.dataset.offen || f.dataset.sendet || f.querySelector('.form-note').textContent)) { C = S.load(); shell(); return; }
    render();
  });
  render();
  hydrate();
})();
