/* ÖSG Viktoria 08: öffentliche Website, gerendert aus dem Inhalts-Store (content.js).
   Hash-Routing: #/: #/verein: #/abteilungen: #/abteilung/:slug: #/mannschaften ,
   #/news: #/news/:slug: #/termine: #/dokumente: #/kontakt: #/impressum: #/datenschutz */
(function () {
  const S = window.OSG.Store;
  let C = S.load();

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const para = (t) => String(t || '').split(/\n{2,}/).filter(Boolean).map((p) => `<p>${esc(p).replace(/\n/g, '<br />')}</p>`).join('');
  const dt = (d) => { if (!d) return ''; const x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
  const phBox = (label, cls, dark) => `<div class="ph ${cls || ''}"${dark ? ' data-dark' : ''} data-label="${esc(label)}"></div>`;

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

  /* Karte erst nach Klick laden, vorher geht nichts an Google */
  const mapBox = (cls) => `
    <div class="contact__map ${cls || ''}" data-karte>
      <div class="karte">
        <strong>${esc(C.settings.groundAddress)}</strong>
        <p>Die Karte kommt von Google Maps. Beim Laden wird deine IP-Adresse an Google übertragen.</p>
        <button class="btn" type="button">Karte laden</button>
        <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(C.settings.groundAddress)}" target="_blank" rel="noopener">In Google Maps öffnen</a>
      </div>
    </div>`;
  function wireMaps(root) {
    root.querySelectorAll('[data-karte] button').forEach((b) => b.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.title = 'Karte Sportanlage';
      f.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(C.settings.groundAddress) + '&z=15&output=embed';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      b.closest('[data-karte]').replaceChildren(f);
    }));
  }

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
        <div class="footer-col"><h4>Kontakt</h4><a href="mailto:${esc(st.email)}">${esc(st.email)}</a><a href="${esc(st.instagram)}" target="_blank" rel="noopener">Instagram</a><a href="#/kontakt">Anfahrt</a></div>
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

  const sortedNews = () => C.news.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const sortedDepts = () => C.depts.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const upcoming = () => C.events.slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));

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
      [].concat(C.depts.map((d) => d.name), ['Jugendförderung', 'Seit ' + st.founded, esc(st.district)])
        .concat(C.depts.map((d) => d.name), ['Jugendförderung', 'Seit ' + st.founded, esc(st.district)])
        .map((t) => `<span>${esc(t)}</span>`).join('')
    }</div></div>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <div><span class="kicker">Der Verein</span><h2 class="section-title">${esc(intro.heading)}</h2></div>
          <p>${esc(String(intro.body).split(/\n{2,}/)[0])}</p>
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
      <div class="wrap wrap--wide">
        <div class="section-head">
          <div><span class="kicker">Spieltag & Kalender</span><h2 class="section-title">Vom Platz<br />und drumherum</h2></div>
          <a class="eyebrow-link" href="#/termine">Alle Termine <span class="arr">→</span></a>
        </div>
        <div class="panel">
          <div class="panel__head"><b>Nächste Termine</b><span class="lg">Spiele & Veranstaltungen</span></div>
          <div class="panel__body">${upcoming().slice(0, 4).map(eventRow).join('') || '<p class="muted">Noch keine Termine eingetragen.</p>'}</div>
          <div class="panel__foot"><span>${esc(C.settings.groundName)}</span><a class="eyebrow-link" href="#/termine" style="color:#fff">Alle Termine <span class="arr">→</span></a></div>
        </div>
        <p class="embed-hint">⛶ Platz für das offizielle fussball.de-Widget (Spielplan · Tabelle · Ergebnisse).</p>
      </div>
    </section>

    <section class="section alt">
      <div class="wrap wrap--wide">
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
        <div class="sponsors__grid">${C.partners.map((p) => p.logo
          ? `<a class="sponsor" href="${esc(p.url || '#')}" target="_blank" rel="noopener"><img src="${esc(p.logo)}" alt="${esc(p.name)}" /></a>`
          : `<div class="sponsor">${esc(p.name || 'Partner')}</div>`).join('')}</div>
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
            <div class="cline"><dt>Instagram</dt><dd><a href="${esc(st.instagram)}" target="_blank" rel="noopener">${esc(st.instagramHandle)}</a></dd></div>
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
          <div class="fact"><dt>Gegründet</dt><dd>${esc(st.founded)}</dd></div>
          <div class="fact"><dt>Mitglieder</dt><dd>${esc(st.members)}</dd></div>
          <div class="fact"><dt>Abteilungen</dt><dd>${C.depts.map((d) => esc(d.name)).join(', ')}</dd></div>
          <div class="fact"><dt>Mannschaften</dt><dd>${C.teams.length}</dd></div>
          <div class="fact"><dt>Stadtteil</dt><dd>${esc(st.district)}</dd></div>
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
              <div><dt>Training</dt><dd>${esc(d.times)}</dd></div>
              <div><dt>Ort</dt><dd>${esc(d.place || '')}</dd></div>
            </dl>
            <div class="row-cta"><a class="btn btn--ink" href="#/abteilung/${esc(d.slug)}">Zur Abteilung <span class="arr">→</span></a>
            <a class="btn btn--outline-ink" href="#/kontakt?dept=${esc(d.name)}">Probetraining</a></div>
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
          <div class="fact"><dt>Zeiten</dt><dd>${esc(d.times)}</dd></div>
          <div class="fact"><dt>Ort</dt><dd>${esc(d.place || '')}</dd></div>
          <a class="btn" href="#/kontakt?dept=${esc(d.name)}" style="margin-top:18px">Probetraining anfragen <span class="arr">→</span></a>
        </aside>
      </div>
      <div class="wrap" style="margin-top:clamp(28px,4vw,54px)">${photo(d.image, PIC[d.slug + '2'] ? d.slug + '2' : d.slug, d.slug, 'wide-img', 1800, 800)}</div>
    </section>
    ${teams.length ? `<section class="section alt"><div class="wrap">
      <div class="section-head"><div><span class="kicker">Mannschaften</span><h2 class="section-title">${esc(d.name)} Teams</h2></div></div>
      <div class="team-grid">${teams.map(teamCard).join('')}</div></div></section>` : ''}`;
  }

  const teamCard = (t, i) => `
    <a class="team-card" href="#/mannschaft/${esc(t.slug || t.id)}">
      ${photo(t.image, 'rotate', i || 0, 'team-card__img', 800, 500)}
      <div class="team-card__body">
        <h3>${esc(t.name)}</h3>
        ${t.league ? `<span class="tag">${esc(t.league)}</span>` : ''}
        <dl class="mini">
          <div><dt>Trainer</dt><dd>${esc(t.coaches || 'wird ergänzt')}</dd></div>
          <div><dt>Training</dt><dd>${esc(t.times || 'auf Anfrage')}</dd></div>
        </dl>
        <span class="dept__link">Kader & Spielplan <span class="arr">→</span></span>
      </div>
    </a>`;

  function mannschaft(slug) {
    const t = C.teams.find((x) => (x.slug || x.id) === slug);
    if (!t) return notFound();
    const roster = t.roster || [];
    const matches = (t.matches || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    return pageHead(esc(t.group || t.dept) + (t.ageClass ? ' · ' + esc(t.ageClass) : ''), t.name, t.league || '') + `
    <section class="section">
      <div class="wrap prose-grid">
        <div>${photo(t.image, 'rotate', 3, 'wide-img', 1400, 800)}</div>
        <aside class="factbox">
          <h4>Mannschaft</h4>
          <div class="fact"><dt>Liga</dt><dd>${esc(t.league || 'Freizeitrunde')}</dd></div>
          <div class="fact"><dt>Altersklasse</dt><dd>${esc(t.ageClass || t.group || '')}</dd></div>
          <div class="fact"><dt>Trainer</dt><dd>${esc(t.coaches || 'wird ergänzt')}</dd></div>
          <div class="fact"><dt>Training</dt><dd>${esc(t.times || 'auf Anfrage')}</dd></div>
          ${t.contactEmail ? `<div class="fact"><dt>Kontakt</dt><dd><a href="mailto:${esc(t.contactEmail)}">${esc(t.contactEmail)}</a></dd></div>` : ''}
          ${t.contactPhone ? `<div class="fact"><dt>Telefon</dt><dd><a href="tel:${esc(String(t.contactPhone).replace(/\s/g, ''))}">${esc(t.contactPhone)}</a></dd></div>` : ''}
          <a class="btn" href="#/kontakt?dept=${esc(t.dept)}" style="margin-top:18px">Probetraining anfragen <span class="arr">→</span></a>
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
    return pageHead('Mannschaften', 'Unsere Teams', 'Alle Mannschaften der ÖSG Viktoria 08, von den G-Junioren bis zu den Altherren.') + `
    <section class="section"><div class="wrap">
      ${groups.map((g) => `<h4 class="group-title">${esc(g)}</h4><div class="team-grid">${C.teams.filter((t) => (t.group || t.dept) === g).sort((a, b) => (a.order || 0) - (b.order || 0)).map(teamCard).join('')}</div>`).join('')}
      <p class="embed-hint">⛶ Spielpläne und Tabellen kommen über das fussball.de-Widget.</p>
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
      <div class="panel__body">${upcoming().map(eventRow).join('') || '<p class="muted">Noch keine Termine eingetragen.</p>'}</div>
    </div><p class="embed-hint">⛶ Spielpläne der Fußballmannschaften über fussball.de.</p></div></section>
    ${anlageSection()}`;
  }

  function dokumente() {
    const cats = [...new Set(C.docs.map((d) => d.category))];
    return pageHead('Downloads', 'Dokumente', 'Anträge, Formulare und Infos zum Herunterladen.') + `
    <section class="section"><div class="wrap">
      ${cats.map((c) => `<h4 class="group-title">${esc(c)}</h4><div class="doc-list">${C.docs.filter((d) => d.category === c).map((d) => `
        <a class="doc" href="${esc(d.url || '#')}"${d.url ? ' target="_blank" rel="noopener"' : ''}>
          <span class="doc__ico">${/\.pdf$/i.test(d.url || '') ? 'PDF' : d.url ? 'DOK' : '—'}</span>
          <span class="doc__name">${esc(d.title)}<small>${!d.url ? 'Datei folgt' : /\.pdf$/i.test(d.url) ? 'Herunterladen' : 'Öffnen und drucken'}</small></span>
          <span class="arr">→</span>
        </a>`).join('')}</div>`).join('')}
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
          <label>Name *<input name="name" required placeholder="Vor- und Nachname" /></label>
          <label>Geburtsjahr<input name="birth" placeholder="z. B. 2014" /></label>
        </div>
        <div class="f2">
          <label>E-Mail *<input name="email" type="email" required placeholder="name@mail.de" /></label>
          <label>Telefon<input name="phone" placeholder="optional" /></label>
        </div>
        <label>Nachricht<textarea name="message" rows="5" placeholder="Worum geht's?"></textarea></label>
        <label class="check"><input type="checkbox" name="privacy" required /> <span>Ich habe die <a href="#/datenschutz">Datenschutzerklärung</a> gelesen und bin mit der Verarbeitung meiner Daten zur Bearbeitung der Anfrage einverstanden.</span></label>
        <button class="btn" type="submit">Anfrage senden <span class="arr">→</span></button>
        <p class="form-note" id="formNote" role="status"></p>
      </form>
      <aside class="factbox">
        <h4>Direkt erreichen</h4>
        <div class="fact"><dt>E-Mail</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd></div>
        <div class="fact"><dt>Anschrift</dt><dd>${esc(st.legalName)}<br />${esc(st.street)}<br />${esc(st.zip)} ${esc(st.city)}</dd></div>
        <div class="fact"><dt>Fußball</dt><dd>${esc(st.groundAddress)}</dd></div>
        <div class="fact"><dt>Halle</dt><dd>${esc(st.hallAddress)}</dd></div>
        <div class="fact"><dt>Instagram</dt><dd><a href="${esc(st.instagram)}" target="_blank" rel="noopener">${esc(st.instagramHandle)}</a></dd></div>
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
          <legend>1. Sportart</legend>
          <div class="f2">
            <label>Abteilung *<select name="dept" id="aDept" required><option value="">bitte wählen</option>${deptOpts}</select></label>
            <label id="aTeamWrap"${preD === 'Fußball' ? '' : ' hidden'}>Mannschaft
              <select name="team"><option value="">weiß ich noch nicht</option>${teamGroups}</select></label>
          </div>
          <label>Gewünschter Beginn<input name="beginn" type="date" /></label>
        </fieldset>

        <fieldset>
          <legend>2. Angaben zur Person</legend>
          <div class="f2">
            <label>Vorname *<input name="vorname" required /></label>
            <label>Nachname *<input name="nachname" required /></label>
          </div>
          <div class="f2">
            <label>Geburtsdatum *<input name="geburtsdatum" type="date" required /></label>
            <label>Geschlecht<select name="geschlecht"><option value="">keine Angabe</option><option>weiblich</option><option>männlich</option><option>divers</option></select></label>
          </div>
          <div class="f2">
            <label>Straße und Hausnummer *<input name="strasse" required /></label>
            <label>PLZ und Ort *<input name="plzOrt" required placeholder="44143 Dortmund" /></label>
          </div>
          <div class="f2">
            <label>E-Mail *<input name="email" type="email" required /></label>
            <label>Telefon / Mobil *<input name="telefon" required /></label>
          </div>
          <label>Staatsangehörigkeit<input name="staat" /></label>
        </fieldset>

        <fieldset id="aMinor" hidden>
          <legend>3. Gesetzliche Vertretung (bei unter 18 Jahren)</legend>
          <p class="fs-hint">Bei Minderjährigen unterschreibt eine erziehungsberechtigte Person.</p>
          <div class="f2">
            <label>Name Erziehungsberechtigte(r) *<input name="ebName" /></label>
            <label>Telefon *<input name="ebTelefon" /></label>
          </div>
          <label>E-Mail<input name="ebEmail" type="email" /></label>
        </fieldset>

        <fieldset>
          <legend>4. Beitragszahlung (SEPA-Lastschriftmandat)</legend>
          <p class="fs-hint">Wir buchen den Mitgliedsbeitrag bequem per Lastschrift ein. Das Mandat kannst du jederzeit widerrufen.</p>
          <div class="f2">
            <label>Kontoinhaber *<input name="ktoInhaber" required /></label>
            <label>Kreditinstitut<input name="bank" /></label>
          </div>
          <div class="f2">
            <label>IBAN *<input name="iban" required placeholder="DE.. .... .... .... .... .." /></label>
            <label>BIC<input name="bic" /></label>
          </div>
          <label class="check"><input type="checkbox" name="sepa" required /> <span>Ich ermächtige die ${esc(st.legalName)}, Zahlungen von meinem Konto mittels Lastschrift einzuziehen, und weise mein Kreditinstitut an, die Lastschriften einzulösen. *</span></label>
        </fieldset>

        <fieldset>
          <legend>5. Erklärungen</legend>
          <label class="check"><input type="checkbox" name="satzung" required /> <span>Ich erkenne die Satzung und die Ordnungen des Vereins an. *</span></label>
          <label class="check"><input type="checkbox" name="privacy" required /> <span>Ich habe die <a href="#/datenschutz">Datenschutzerklärung</a> gelesen und bin mit der Verarbeitung meiner Daten zur Mitgliederverwaltung einverstanden. *</span></label>
          <label class="check"><input type="checkbox" name="fotos" /> <span>Ich bin damit einverstanden, dass Fotos und Videos von Training, Spielen und Vereinsfeiern auf der Website und in den Sozialen Medien des Vereins veröffentlicht werden dürfen (freiwillig, jederzeit widerrufbar).</span></label>
          <label>Anmerkungen<textarea name="message" rows="4" placeholder="Gesundheitliche Hinweise, Vorerfahrung, Fragen"></textarea></label>
        </fieldset>

        <button class="btn" type="submit">Antrag absenden <span class="arr">→</span></button>
        <p class="form-note" id="antragNote" role="status"></p>
        <p class="fs-hint">* Pflichtfeld. Nach dem Absenden prüft der Vorstand den Antrag und meldet sich bei dir.</p>
      </form>

      <aside class="factbox">
        <h4>So geht es weiter</h4>
        <div class="fact"><dt>1. Antrag</dt><dd>Formular ausfüllen und absenden</dd></div>
        <div class="fact"><dt>2. Prüfung</dt><dd>Der Vorstand prüft den Antrag</dd></div>
        <div class="fact"><dt>3. Bestätigung</dt><dd>Du bekommst eine Rückmeldung per E-Mail</dd></div>
        <div class="fact"><dt>Fragen?</dt><dd><a href="mailto:${esc(st.email)}">${esc(st.email)}</a></dd></div>
        <div class="fact"><dt>Lieber Papier?</dt><dd><a href="#/dokumente">Antrag als PDF</a></dd></div>
        <div class="fact"><dt>Erst testen?</dt><dd><a href="#/kontakt">Probetraining anfragen</a></dd></div>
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
    window.scrollTo(0, 0);
    wireImages(root);
    wireMaps(root);
    wireForm();
    wireAntrag();
  }

  /* Klare Fehlermeldung, die Eingaben bleiben im Formular stehen */
  function sendeFehler(note) {
    note.textContent = 'Das Senden hat nicht funktioniert, bei uns ist nichts angekommen. Bitte versuche es später noch einmal oder schreib uns an ' + C.settings.email + '.';
    note.className = 'form-note err';
  }

  function wireForm() {
    const f = document.getElementById('anfrageForm');
    if (!f) return;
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
      if (!d.name || !d.email || !d.privacy) { note.textContent = 'Bitte Name, E-Mail und Datenschutz-Einwilligung ausfüllen.'; note.className = 'form-note err'; return; }
      const payload = { type: d.type, dept: d.dept, team: d.dept === 'Fußball' ? (d.team || '') : '', name: d.name, birth: d.birth, email: d.email, phone: d.phone, message: d.message };
      const DB = window.OSGDB;
      note.textContent = 'Wird gesendet...';
      note.className = 'form-note';
      if (DB && DB.configured) {
        DB.addSubmission(payload).then((res) => {
          if (res.ok) {
            f.reset();
            note.textContent = 'Danke! Deine Anfrage ist eingegangen und wird im Vereinsbüro geprüft.';
            note.className = 'form-note ok';
          } else sendeFehler(note);
        }).catch(() => sendeFehler(note));
      } else if (DB && DB.ausgefallen) {
        sendeFehler(note);
      } else {
        S.addSubmission(payload);
        f.reset();
        note.textContent = 'Danke! Deine Anfrage ist eingegangen und wird im Vereinsbüro geprüft.';
        note.className = 'form-note ok';
      }
    });
  }

  /* Inhalte aus dem Backend nachladen, falls konfiguriert */
  async function hydrate() {
    const DB = window.OSGDB;
    if (!DB || !DB.configured) return;
    const remote = await DB.fetchContent();
    if (remote) { S.save(remote); }
  }

  function wireAntrag() {
    const f = document.getElementById('antragForm');
    if (!f) return;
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
      const g = new Date(gd.value), heute = new Date();
      let alter = heute.getFullYear() - g.getFullYear();
      const m = heute.getMonth() - g.getMonth();
      if (m < 0 || (m === 0 && heute.getDate() < g.getDate())) alter--;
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
      if (fehlt.length) {
        note.textContent = 'Bitte noch ausfüllen: ' + fehlt.join(', ');
        note.className = 'form-note err';
        return;
      }

      const payload = {
        'Abteilung': d.dept, 'Mannschaft': d.team || '', 'Beginn': d.beginn || '',
        'Vorname': d.vorname, 'Nachname': d.nachname, 'Geburtsdatum': d.geburtsdatum,
        'Geschlecht': d.geschlecht || '', 'Straße': d.strasse, 'PLZ und Ort': d.plzOrt,
        'Staatsangehörigkeit': d.staat || '',
        'Erziehungsberechtigte(r)': d.ebName || '', 'Telefon EB': d.ebTelefon || '', 'E-Mail EB': d.ebEmail || '',
        'Kontoinhaber': d.ktoInhaber, 'IBAN': d.iban, 'BIC': d.bic || '', 'Kreditinstitut': d.bank || '',
        'SEPA-Mandat': 'erteilt', 'Satzung anerkannt': 'ja',
        'Fotoeinwilligung': d.fotos ? 'ja' : 'nein'
      };
      const eintrag = {
        type: 'Mitgliedsantrag', dept: d.dept, team: d.team || '',
        name: d.vorname + ' ' + d.nachname, birth: d.geburtsdatum,
        email: d.email, phone: d.telefon, message: d.message || '', payload: payload
      };

      const DB = window.OSGDB;
      note.textContent = 'Antrag wird gesendet...';
      note.className = 'form-note';
      const fertig = () => {
        f.reset();
        document.getElementById('aMinor').hidden = true;
        note.textContent = 'Danke! Dein Aufnahmeantrag ist eingegangen. Der Vorstand prüft ihn und meldet sich per E-Mail bei dir.';
        note.className = 'form-note ok';
      };
      if (DB && DB.configured) {
        DB.addSubmission(eintrag).then((res) => {
          if (res.ok) fertig();
          else sendeFehler(note);
        }).catch(() => sendeFehler(note));
      } else if (DB && DB.ausgefallen) {
        sendeFehler(note);
      } else { S.addSubmission(eintrag); fertig(); }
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
  window.addEventListener('osg:content', render);
  render();
  hydrate();
})();
