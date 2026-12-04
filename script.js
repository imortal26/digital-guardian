(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RING_C = 314.16; // 2 * Math.PI * 50

  /* ---------- Header scroll state + progress bar + mobile menu ---------- */
  const header = $('.site-header');
  const progressBar = $('#scrollProgress');
  const nav = $('#mainNav');
  const burger = $('#burgerBtn');

  let scrollTicking = false;
  const updateScrollUI = () => {
    scrollTicking = false;
    header.classList.toggle('scrolled', window.scrollY > 10);
    if (progressBar) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      progressBar.style.transform = `scaleX(${ratio})`;
    }
  };
  const onScroll = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollUI);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateScrollUI();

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
  $$('a[href="#top"]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      closeMenu();
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      if (window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    });
  });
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

  /* ---------- Hero: Guest Card cipher scramble & scan simulation ---------- */
  const guestCard = $('#guestCard');
  const gcScan = $('#gcScan');
  const gcStatus = $('#gcStatus');
  const gcGuest = $('#gcGuest');
  const gcPass = $('#gcPass');
  const gcFootText = $('#gcFootText');
  const toggleMaskBtn = $('#toggleMaskBtn');

  const scenarios = [
    { plainName: 'Иванов А. С.', maskedName: 'DG-4827', plainPass: '4018 742910', maskedPass: '•••• ••••••' },
    { plainName: 'Соколова Е. В.', maskedName: 'DG-6194', plainPass: '4512 883401', maskedPass: '•••• ••••••' },
    { plainName: 'Волков Д. М.', maskedName: 'DG-9031', plainPass: '4009 517264', maskedPass: '•••• ••••••' },
  ];
  const CIPHER_CHARS = '0123456789ABCDEF#%*§';
  let scenarioIdx = 0;
  let isMasked = true;
  let autoCycleTimer = null;
  let stepRevealTimer = null;

  const triggerScan = () => {
    if (!gcScan || reducedMotion) return;
    gcScan.classList.remove('is-scanning');
    void gcScan.offsetWidth;
    gcScan.classList.add('is-scanning');
  };

  const scrambleTo = (el, target, duration = 550) => {
    if (!el) return;
    if (el._raf) cancelAnimationFrame(el._raf);
    if (reducedMotion) {
      el.textContent = target;
      return;
    }
    const start = performance.now();
    const len = target.length;
    const tick = now => {
      const progress = Math.min((now - start) / duration, 1);
      const locked = Math.floor(progress * len);
      let out = '';
      for (let i = 0; i < len; i++) {
        if (target[i] === ' ') {
          out += ' ';
        } else if (i < locked) {
          out += target[i];
        } else {
          out += CIPHER_CHARS[Math.floor(Math.random() * CIPHER_CHARS.length)];
        }
      }
      el.textContent = out;
      if (progress < 1) {
        el._raf = requestAnimationFrame(tick);
      } else {
        el.textContent = target;
        el._raf = null;
      }
    };
    el._raf = requestAnimationFrame(tick);
  };

  const applyCardState = (masked, animate = true) => {
    const s = scenarios[scenarioIdx];
    isMasked = masked;
    guestCard.classList.toggle('is-exposed', !masked);
    gcStatus.classList.toggle('is-exposed', !masked);
    gcStatus.querySelector('span').textContent = masked ? 'Защищено' : 'Открытые данные';
    gcFootText.textContent = masked ? 'Псевдонимизация выполнена · 152-ФЗ' : 'Данные не защищены · риск утечки';
    toggleMaskBtn.textContent = masked ? 'Показать исходные данные' : 'Защитить данные';
    toggleMaskBtn.setAttribute('aria-pressed', String(masked));

    const nameTarget = masked ? s.maskedName : s.plainName;
    const passTarget = masked ? s.maskedPass : s.plainPass;
    if (animate) {
      triggerScan();
      scrambleTo(gcGuest, nameTarget, 550);
      scrambleTo(gcPass, passTarget, 550);
    } else {
      gcGuest.textContent = nameTarget;
      gcPass.textContent = passTarget;
    }
  };

  const stopAutoCycle = () => {
    clearInterval(autoCycleTimer);
    clearTimeout(stepRevealTimer);
  };

  const startAutoCycle = () => {
    if (reducedMotion) return;
    stopAutoCycle();
    autoCycleTimer = setInterval(() => {
      if (!isMasked) return;
      scenarioIdx = (scenarioIdx + 1) % scenarios.length;
      applyCardState(false, true);
      stepRevealTimer = setTimeout(() => {
        applyCardState(true, true);
      }, 1500);
    }, 5200);
  };

  if (guestCard && toggleMaskBtn) {
    toggleMaskBtn.addEventListener('click', () => {
      stopAutoCycle();
      applyCardState(!isMasked, true);
      if (isMasked) startAutoCycle();
    });
    startAutoCycle();
  }

  /* ---------- Pointer spotlight on desktop cards ---------- */
  if (!reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.spotlight').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Prep SVG path draw-in for #solution ---------- */
  if (!reducedMotion) {
    $$('.draw-icon').forEach(svg => {
      $$('path, circle, rect', svg).forEach(shape => {
        const len = typeof shape.getTotalLength === 'function' ? Math.ceil(shape.getTotalLength()) : 80;
        shape.dataset.len = String(len);
        shape.style.strokeDasharray = String(len);
        shape.style.strokeDashoffset = String(len);
      });
    });
  }

  /* ---------- Reveal on scroll + counters + gauges + meters ---------- */
  const formatCount = (val, decimals, suffix) => {
    const numStr = decimals > 0
      ? val.toFixed(decimals).replace('.', ',')
      : String(Math.round(val));
    return numStr + suffix;
  };

  const animateCount = (el, dur = 1400, onComplete) => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals ?? '1', 10);
    const suffix = el.dataset.suffix ?? '';
    if (reducedMotion) {
      el.textContent = formatCount(target, decimals, suffix);
      if (onComplete) onComplete();
      return;
    }
    const start = performance.now();
    const tick = now => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = formatCount(target * eased, decimals, suffix);
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = formatCount(target, decimals, suffix);
        if (onComplete) onComplete();
      }
    };
    requestAnimationFrame(tick);
  };

  const animateStatCard = card => {
    if (card.dataset.statDone) return;
    card.dataset.statDone = '1';
    const run = () => {
      $$('[data-count]', card).forEach(el => animateCount(el, 1550, () => {
        if (!reducedMotion) el.classList.add('is-done');
      }));
      $$('[data-width]', card).forEach(bar => { bar.style.width = bar.dataset.width + '%'; });
      $$('[data-ring]', card).forEach(ring => {
        const pct = parseFloat(ring.dataset.ring);
        ring.style.strokeDashoffset = (RING_C * (1 - pct / 100)).toFixed(2);
      });
    };
    if (reducedMotion) run();
    else requestAnimationFrame(run);
  };

  const revealElement = el => {
    el.classList.add('visible');
    if (!el.classList.contains('stat')) {
      $$('[data-count]', el).forEach(elCount => animateCount(elCount, 1400));
      $$('[data-width]', el).forEach(bar => { bar.style.width = bar.dataset.width + '%'; });
      $$('[data-ring]', el).forEach(ring => {
        const pct = parseFloat(ring.dataset.ring);
        ring.style.strokeDashoffset = (RING_C * (1 - pct / 100)).toFixed(2);
      });
      $$('.draw-icon', el).forEach(svg => {
        $$('path, circle, rect', svg).forEach((shape, idx) => {
          shape.style.transitionDelay = (idx * 110) + 'ms';
          shape.style.strokeDashoffset = '0';
        });
      });
    }
  };

  // Hero stats are inside .hero outside .reveal cards — trigger cleanly on reveal/load
  const heroStats = $('.hero-stats');

  if (reducedMotion) {
    $$('.reveal').forEach(revealElement);
    $$('.stat').forEach(animateStatCard);
    if (heroStats) $$('[data-count]', heroStats).forEach(el => animateCount(el, 0));
  } else {
    const revealer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        revealElement(entry.target);
        revealer.unobserve(entry.target);
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -10px 0px' });

    $$('.reveal').forEach(el => {
      const siblings = $$(':scope > .reveal', el.parentElement);
      const i = siblings.indexOf(el);
      if (i > 0) el.style.transitionDelay = Math.min(i * 75, 300) + 'ms';
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.98) {
        revealElement(el);
      } else {
        revealer.observe(el);
      }
    });

    const statMargin = window.innerHeight < 560 ? '0px 0px -20px 0px' : '0px 0px -85px 0px';
    const statObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        animateStatCard(entry.target);
        statObs.unobserve(entry.target);
      });
    }, { threshold: 0.38, rootMargin: statMargin });
    $$('.stat').forEach(stat => statObs.observe(stat));

    if (heroStats) {
      const statsObs = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          $$('[data-count]', heroStats).forEach(el => animateCount(el, 1400));
          statsObs.unobserve(heroStats);
        });
      }, { threshold: 0.1 });
      statsObs.observe(heroStats);
    }
  }

  /* ---------- Process Steps live flow (#process) ---------- */
  const processSection = $('#process');
  const processSteps = $$('#processSteps .step');
  const stepsTrackFill = $('#stepsTrackFill');
  const STEP_WIDTHS = [0, 33.3333, 66.6667, 100];
  let activeStep = 0;
  let stepCycleTimer = null;

  const setActiveStep = idx => {
    activeStep = idx;
    processSteps.forEach((step, i) => step.classList.toggle('is-active', i === idx));
    if (stepsTrackFill) stepsTrackFill.style.width = STEP_WIDTHS[idx] + '%';
  };

  const startProcessCycle = () => {
    if (reducedMotion) return;
    clearInterval(stepCycleTimer);
    stepCycleTimer = setInterval(() => {
      setActiveStep((activeStep + 1) % processSteps.length);
    }, 2600);
  };

  if (processSteps.length) {
    setActiveStep(0);
    processSteps.forEach((step, idx) => {
      step.addEventListener('click', () => {
        setActiveStep(idx);
        startProcessCycle();
      });
      step.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActiveStep(idx);
          startProcessCycle();
        }
      });
      step.addEventListener('pointerenter', () => {
        setActiveStep(idx);
        clearInterval(stepCycleTimer);
      });
      step.addEventListener('pointerleave', startProcessCycle);
    });

    if (processSection && !reducedMotion) {
      const procObs = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) startProcessCycle();
          else clearInterval(stepCycleTimer);
        });
      }, { threshold: 0.25 });
      procObs.observe(processSection);
    }
  }

  /* ---------- ROI Calculator with smooth number tweening ---------- */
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
    paybackBar: $('#paybackBar'),
    paybackLabel: $('#paybackScaleLabel'),
    paybackPct: $('#paybackScalePct'),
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

  const displayed = { month: null, year: null };
  let calcRaf = null;

  const tweenMoney = (targetMonth, targetYear) => {
    if (reducedMotion || displayed.month === null) {
      displayed.month = targetMonth;
      displayed.year = targetYear;
      out.month.textContent = fmt.format(targetMonth) + ' ₽';
      out.year.textContent = fmt.format(targetYear) + ' ₽';
      return;
    }
    if (calcRaf) cancelAnimationFrame(calcRaf);
    const fromMonth = displayed.month;
    const fromYear = displayed.year;
    const start = performance.now();
    const dur = 260;
    const tick = now => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      displayed.month = fromMonth + (targetMonth - fromMonth) * eased;
      displayed.year = fromYear + (targetYear - fromYear) * eased;
      out.month.textContent = fmt.format(displayed.month) + ' ₽';
      out.year.textContent = fmt.format(displayed.year) + ' ₽';
      if (t < 1) {
        calcRaf = requestAnimationFrame(tick);
      } else {
        displayed.month = targetMonth;
        displayed.year = targetYear;
        out.month.textContent = fmt.format(targetMonth) + ' ₽';
        out.year.textContent = fmt.format(targetYear) + ' ₽';
        calcRaf = null;
      }
    };
    calcRaf = requestAnimationFrame(tick);
  };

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

    tweenMoney(month, year);

    if (month <= 0) {
      out.payback.textContent = '—';
      out.paybackBar.style.width = '0%';
      out.paybackLabel.textContent = 'Укажите ненулевые параметры';
      out.paybackPct.textContent = '—';
    } else {
      const months = capex / month;
      if (months < 1) {
        out.payback.textContent = 'менее 1 месяца';
        out.paybackBar.style.width = '8%';
        out.paybackLabel.textContent = 'Окупаемость менее 1 мес. из 12';
        out.paybackPct.textContent = '8%';
      } else {
        const m = Math.ceil(months);
        out.payback.textContent = m + ' ' + plural(m, ['месяц', 'месяца', 'месяцев']);
        if (m <= 12) {
          const pct = Math.round((m / 12) * 100);
          out.paybackBar.style.width = pct + '%';
          out.paybackLabel.textContent = `Окупаемость за ${m} мес. из 12`;
          out.paybackPct.textContent = pct + '%';
        } else {
          out.paybackBar.style.width = '100%';
          out.paybackLabel.textContent = `Свыше 12 мес. (${m} мес.)`;
          out.paybackPct.textContent = '100%+';
        }
      }
    }

    out.formula.innerHTML =
      `<b>Формула:</b> ${rooms} ном. × ${fmt.format(rate)} ₽ × ${Math.round(occ * 100)}% × 30 дн. × ${Math.round(markup * 100)}% × ${Math.round(share * 100)}% = <b>${fmt.format(month)} ₽/мес.</b>`;
  };

  Object.values(inputs).forEach(el => el.addEventListener('input', calc));
  calc();

  /* ---------- Express audit with fill progress, scan phase & ring gauge ---------- */
  const auditForm = $('#auditForm');
  const auditSubmit = $('#auditSubmit');
  const auditBtnLabel = $('.btn-label', auditSubmit);
  const auditProgressText = $('#auditProgressText');
  const auditProgressBar = $('#auditProgressBar');
  const result = $('#auditResult');
  const arRing = $('#arRing');
  const arScore = $('#arScore');
  const tipsByQuestion = {
    q1: 'Разделите сеть: гостевой Wi-Fi — в отдельный VLAN за межсетевым экраном.',
    q2: 'Перенесите анкеты VIP-гостей в зашифрованную базу на локальном сервере.',
    q3: 'Организуйте приватный чек-ин в лаунж-зоне или в номере.',
    q4: 'Ограничьте доступ к полной анкете персональным менеджером и введите псевдонимизацию в PMS.',
    q5: 'Проводите регулярное обучение персонала требованиям 152-ФЗ.',
  };
  const questionNames = Object.keys(tipsByQuestion);
  let auditScanning = false;

  const updateAuditProgress = () => {
    const data = new FormData(auditForm);
    const answered = questionNames.filter(q => data.get(q) !== null).length;
    auditProgressText.textContent = `Отвечено: ${answered} из ${questionNames.length}`;
    auditProgressBar.style.width = ((answered / questionNames.length) * 100) + '%';
  };
  auditForm.addEventListener('change', updateAuditProgress);
  updateAuditProgress();

  const animateAuditScore = targetScore => {
    if (reducedMotion) {
      arScore.textContent = targetScore + '/10';
      return;
    }
    const start = performance.now();
    const dur = 850;
    const tick = now => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      arScore.textContent = Math.round(targetScore * eased) + '/10';
      if (t < 1) requestAnimationFrame(tick);
      else arScore.textContent = targetScore + '/10';
    };
    requestAnimationFrame(tick);
  };

  const renderAuditResult = () => {
    const data = new FormData(auditForm);
    let score = 0;
    const tips = [];
    questionNames.forEach(q => {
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

    const lvl = $('#arLevel');
    lvl.textContent = level;
    lvl.style.background = color;

    const meter = $('#arMeter');
    meter.style.background = color;
    meter.style.width = '0';

    arRing.style.stroke = color;
    arRing.style.strokeDashoffset = String(RING_C);

    $('#arText').textContent = text;
    $('#arTips').innerHTML = tips.map(t => `<li>${t}</li>`).join('');

    result.hidden = false;
    const targetOffset = (RING_C * (1 - score / 10)).toFixed(2);
    if (reducedMotion) {
      meter.style.width = score * 10 + '%';
      arRing.style.strokeDashoffset = targetOffset;
      arScore.textContent = score + '/10';
    } else {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        meter.style.width = score * 10 + '%';
        arRing.style.strokeDashoffset = targetOffset;
        animateAuditScore(score);
      }));
    }
    result.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  };

  auditForm.addEventListener('submit', e => {
    e.preventDefault();
    if (auditScanning) return;
    if (reducedMotion) {
      renderAuditResult();
      return;
    }
    auditScanning = true;
    auditSubmit.classList.add('is-scanning');
    auditBtnLabel.textContent = 'Анализ периметра...';
    setTimeout(() => {
      auditScanning = false;
      auditSubmit.classList.remove('is-scanning');
      auditBtnLabel.textContent = 'Получить результат';
      renderAuditResult();
    }, 550);
  });

  /* ---------- Smooth FAQ accordion ---------- */
  if (!reducedMotion) {
    $$('.faq details').forEach(det => {
      const summary = $('summary', det);
      const body = $('.faq-body', det);
      if (!summary || !body) return;
      let anim = null;

      summary.addEventListener('click', e => {
        e.preventDefault();
        if (anim) anim.cancel();

        if (det.open) {
          const startH = body.offsetHeight;
          anim = body.animate(
            [{ height: startH + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
            { duration: 240, easing: 'cubic-bezier(.22, .61, .36, 1)' }
          );
          anim.onfinish = () => {
            det.open = false;
            body.style.height = '';
            body.style.opacity = '';
            anim = null;
          };
        } else {
          det.open = true;
          const endH = body.scrollHeight;
          anim = body.animate(
            [{ height: '0px', opacity: 0 }, { height: endH + 'px', opacity: 1 }],
            { duration: 280, easing: 'cubic-bezier(.22, .61, .36, 1)' }
          );
          anim.onfinish = () => {
            body.style.height = '';
            body.style.opacity = '';
            anim = null;
          };
        }
      });
    });
  }

  /* ---------- Interactive Cursor-Following Background Field (#bgField) ---------- */
  const bgCanvas = $('#bgField');
  if (bgCanvas && !reducedMotion) {
    const ctx = bgCanvas.getContext('2d');
    if (ctx) {
      let w = 0, h = 0, dpr = 1;
      let particles = [];
      let rafId = null;

      const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
      const RADIUS = 250;
      const LINK_DIST = 125;

      const buildParticles = () => {
        const area = w * h;
        const count = Math.max(85, Math.min(210, Math.floor(area / 7800)));
        particles = Array.from({ length: count }, (_, idx) => {
          const ox = Math.random() * w;
          const oy = Math.random() * h;
          return {
            ox, oy,
            x: ox, y: oy,
            vx: 0, vy: 0,
            len: 4 + Math.random() * 5.5,
            angle: Math.random() * Math.PI * 2,
            phase: Math.random() * Math.PI * 2,
            speed: 0.006 + Math.random() * 0.008,
            isNode: idx % 4 === 0,
          };
        });
      };

      const resizeCanvas = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = window.innerWidth;
        h = window.innerHeight;
        bgCanvas.width = Math.floor(w * dpr);
        bgCanvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildParticles();
      };

      window.addEventListener('resize', resizeCanvas, { passive: true });
      window.addEventListener('pointermove', e => {
        pointer.tx = e.clientX;
        pointer.ty = e.clientY;
        pointer.active = true;
      }, { passive: true });
      window.addEventListener('pointerleave', () => {
        pointer.active = false;
      }, { passive: true });

      const drawFrame = () => {
        ctx.clearRect(0, 0, w, h);

        if (pointer.active) {
          if (pointer.x < -1000) {
            pointer.x = pointer.tx;
            pointer.y = pointer.ty;
          } else {
            pointer.x += (pointer.tx - pointer.x) * 0.14;
            pointer.y += (pointer.ty - pointer.y) * 0.14;
          }

          // Soft ambient aura following the cursor
          const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, RADIUS * 1.15);
          glow.addColorStop(0, 'rgba(20, 184, 166, 0.095)');
          glow.addColorStop(0.55, 'rgba(45, 212, 191, 0.03)');
          glow.addColorStop(1, 'rgba(7, 11, 18, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(
            Math.max(0, pointer.x - RADIUS * 1.2),
            Math.max(0, pointer.y - RADIUS * 1.2),
            RADIUS * 2.4,
            RADIUS * 2.4
          );
        }

        const activeNodes = [];

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.phase += p.speed;

          // Subtle organic drift around anchor
          const driftX = p.ox + Math.cos(p.phase) * 14;
          const driftY = p.oy + Math.sin(p.phase * 0.85) * 14;

          let force = 0;
          let targetAngle = p.angle + Math.sin(p.phase) * 0.35;

          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const dist = Math.hypot(dx, dy);

            if (dist < RADIUS && dist > 0.001) {
              force = 1 - dist / RADIUS;
              const pull = force * force * 24;
              // Gentle orbital + magnetic attraction toward cursor
              const nx = dx / dist;
              const ny = dy / dist;
              p.vx += (nx * pull * 0.055) + (-ny * force * 0.35);
              p.vy += (ny * pull * 0.055) + (nx * force * 0.35);
              targetAngle = Math.atan2(dy, dx);
              activeNodes.push({ x: p.x, y: p.y, force });
            }
          }

          // Spring return to drifting origin + damping
          p.vx += (driftX - p.x) * 0.032;
          p.vy += (driftY - p.y) * 0.032;
          p.vx *= 0.86;
          p.vy *= 0.86;
          p.x += p.vx;
          p.y += p.vy;

          // Draw cyber-dash or security node
          const alpha = 0.14 + force * 0.68;
          const len = p.len + force * 6;
          const cos = Math.cos(targetAngle);
          const sin = Math.sin(targetAngle);

          ctx.strokeStyle = force > 0.08
            ? `rgba(45, 212, 191, ${alpha.toFixed(3)})`
            : `rgba(148, 163, 184, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2 + force * 1.1;
          ctx.lineCap = 'round';

          ctx.beginPath();
          ctx.moveTo(p.x - cos * len * 0.5, p.y - sin * len * 0.5);
          ctx.lineTo(p.x + cos * len * 0.5, p.y + sin * len * 0.5);
          ctx.stroke();

          if (p.isNode && force > 0.15) {
            ctx.fillStyle = `rgba(94, 234, 212, ${(0.25 + force * 0.65).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.6 + force * 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Connect nearby energized nodes inside the cursor's aura
        if (activeNodes.length > 1) {
          ctx.lineWidth = 0.8;
          for (let i = 0; i < activeNodes.length; i++) {
            const a = activeNodes[i];
            for (let j = i + 1; j < activeNodes.length; j++) {
              const b = activeNodes[j];
              const d = Math.hypot(a.x - b.x, a.y - b.y);
              if (d < LINK_DIST) {
                const lineAlpha = (1 - d / LINK_DIST) * Math.min(a.force, b.force) * 0.38;
                if (lineAlpha > 0.015) {
                  ctx.strokeStyle = `rgba(45, 212, 191, ${lineAlpha.toFixed(3)})`;
                  ctx.beginPath();
                  ctx.moveTo(a.x, a.y);
                  ctx.lineTo(b.x, b.y);
                  ctx.stroke();
                }
              }
            }
          }
        }

        rafId = requestAnimationFrame(drawFrame);
      };

      const startField = () => {
        if (!rafId && !document.hidden) rafId = requestAnimationFrame(drawFrame);
      };
      const stopField = () => {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      };

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopField();
        else startField();
      });

      resizeCanvas();
      startField();
    }
  }
})();
