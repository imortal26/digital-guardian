(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

  /* ---------- Header: scroll state + mobile menu ---------- */
  const header = $('.site-header');
  const nav = $('#mainNav');
  const burger = $('#burgerBtn');

  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const closeMenu = () => {
    nav.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
  };
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  });
  $$('a', nav).forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !burger.contains(e.target)) closeMenu();
  });

  /* ---------- Active nav link ---------- */
  const navLinks = $$('a[href^="#"]', nav);
  const sections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => spy.observe(s));

  /* ---------- Reveal on scroll + counters ---------- */
  const animateCount = el => {
    const target = parseFloat(el.dataset.count);
    const start = performance.now();
    const dur = 1400;
    const tick = now => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (target * eased).toFixed(1).replace('.', ',') + '%';
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const revealer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.classList.add('visible');
      $$('[data-count]', el).forEach(animateCount);
      $$('[data-width]', el).forEach(bar => { bar.style.width = bar.dataset.width + '%'; });
      revealer.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  // stagger siblings for a smoother cascade
  $$('.reveal').forEach(el => {
    const siblings = $$(':scope > .reveal', el.parentElement);
    const i = siblings.indexOf(el);
    if (i > 0) el.style.transitionDelay = Math.min(i * 80, 320) + 'ms';
    revealer.observe(el);
  });

  /* ---------- ROI calculator ---------- */
  const inputs = {
    rooms: $('#rooms'),
    rate: $('#rate'),
    occupancy: $('#occupancy'),
    markup: $('#markup'),
    share: $('#share'),
    capex: $('#capex'),
  };
  const out = {
    rooms: $('#roomsOut'),
    occ: $('#occOut'),
    markup: $('#markupOut'),
    share: $('#shareOut'),
    month: $('#resMonth'),
    year: $('#resYear'),
    payback: $('#resPayback'),
    formula: $('#formula'),
  };

  const paintRange = r => {
    const p = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty('--p', p + '%');
  };

  const plural = (n, forms) => {
    const n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
    return forms[2];
  };

  const num = (el, min = 0) => Math.max(min, parseFloat(el.value) || 0);

  const calc = () => {
    const rooms = num(inputs.rooms);
    const rate = num(inputs.rate);
    const occ = num(inputs.occupancy) / 100;
    const markup = num(inputs.markup) / 100;
    const share = num(inputs.share) / 100;
    const capex = num(inputs.capex);

    out.rooms.textContent = rooms;
    out.occ.textContent = Math.round(occ * 100) + '%';
    out.markup.textContent = Math.round(markup * 100) + '%';
    out.share.textContent = Math.round(share * 100) + '%';
    [inputs.rooms, inputs.occupancy, inputs.markup, inputs.share].forEach(paintRange);

    const month = rooms * rate * occ * 30 * markup * share;
    const year = month * 12;

    out.month.textContent = fmt.format(month) + ' ₽';
    out.year.textContent = fmt.format(year) + ' ₽';

    if (month <= 0) {
      out.payback.textContent = '—';
    } else {
      const months = capex / month;
      if (months < 1) {
        out.payback.textContent = 'менее 1 месяца';
      } else {
        const m = Math.ceil(months);
        out.payback.textContent = m + ' ' + plural(m, ['месяц', 'месяца', 'месяцев']);
      }
    }

    out.formula.innerHTML =
      `<b>Формула:</b> ${rooms} ном. × ${fmt.format(rate)} ₽ × ${Math.round(occ * 100)}% × 30 дн. × ${Math.round(markup * 100)}% × ${Math.round(share * 100)}% = <b>${fmt.format(month)} ₽/мес.</b>`;
  };

  Object.values(inputs).forEach(el => el.addEventListener('input', calc));
  calc();

  /* ---------- Express audit ---------- */
  const auditForm = $('#auditForm');
  const result = $('#auditResult');
  const tipsByQuestion = {
    q1: 'Разделите сеть: гостевой Wi-Fi — в отдельный VLAN за межсетевым экраном.',
    q2: 'Перенесите анкеты VIP-гостей в зашифрованную базу на локальном сервере.',
    q3: 'Организуйте приватный чек-ин в лаунж-зоне или в номере.',
    q4: 'Ограничьте доступ к полной анкете персональным менеджером и введите псевдонимизацию в PMS.',
    q5: 'Проводите регулярное обучение персонала требованиям 152-ФЗ.',
  };

  auditForm.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(auditForm);
    let score = 0;
    const tips = [];
    Object.keys(tipsByQuestion).forEach(q => {
      const v = parseInt(data.get(q), 10) || 0;
      score += v;
      if (v < 2) tips.push(tipsByQuestion[q]);
    });

    let level, color, text;
    if (score >= 9) {
      level = 'Высокий уровень защиты'; color = 'var(--ok)';
      text = 'Ваш отель уже соответствует большинству принципов Digital Guardian. Поддерживайте регулярный аудит.';
    } else if (score >= 5) {
      level = 'Средний уровень защиты'; color = 'var(--warn)';
      text = 'Базовые меры есть, но остаются уязвимости, которые важны при работе с VIP-гостями.';
    } else {
      level = 'Высокий риск утечки'; color = 'var(--bad)';
      text = 'Данные гостей уязвимы на нескольких этапах. Рекомендуем начать с первоочередных мер:';
    }

    $('#arScore').textContent = score + '/10';
    const lvl = $('#arLevel');
    lvl.textContent = level;
    lvl.style.background = color;
    const meter = $('#arMeter');
    meter.style.background = color;
    meter.style.width = '0';
    $('#arText').textContent = text;
    $('#arTips').innerHTML = tips.map(t => `<li>${t}</li>`).join('');

    result.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => { meter.style.width = score * 10 + '%'; }));
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
})();
