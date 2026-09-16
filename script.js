/* =========================================================
   ООО Фирма «ОЛБО» — лендинг флуоресцентных чернил
   Vanilla JS: слайдер день/УФ, меню, аккордеон, формы, анимации
   ========================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Слайдер сравнения «дневной свет ⇄ УФ» ---------- */
  function initCompare(root) {
    var handle = root.querySelector('.cmp__handle');
    var followHover = root.dataset.hover === '1';
    // Плашки режимов могут жить вне .cmp (в hero они лежат в самой секции)
    var scope = root.closest('[data-cmp-scope]') || root;
    var tagL = scope.querySelector('.cmp__tag--l');
    var tagR = scope.querySelector('.cmp__tag--r');
    var pos = 50;
    var dragging = false;
    var raf = null;

    // Левая плашка описывает нижний слой, правая — верхний.
    // Активен тот режим, который занимает больше половины кадра.
    function lights() {
      var leftLive = pos > 52;
      var rightLive = pos < 48;
      if (tagL) { tagL.classList.toggle('is-live', leftLive); tagL.classList.toggle('is-dim', rightLive); }
      if (tagR) { tagR.classList.toggle('is-live', rightLive); tagR.classList.toggle('is-dim', leftLive); }
    }

    function apply() {
      raf = null;
      root.style.setProperty('--pos', pos + '%');
      lights();
      if (handle) {
        handle.setAttribute('aria-valuenow', Math.round(pos));
        handle.setAttribute('aria-valuetext', Math.round(pos) + ' процентов ' + (root.dataset.unit || 'УФ-света'));
      }
    }
    function set(next) {
      pos = Math.max(0, Math.min(100, next));
      if (raf === null) raf = requestAnimationFrame(apply);
    }
    function fromEvent(e) {
      var rect = root.getBoundingClientRect();
      if (!rect.width) return;
      set(((e.clientX - rect.left) / rect.width) * 100);
    }

    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = true;
      root.setPointerCapture(e.pointerId);
      fromEvent(e);
      e.preventDefault();
    });
    root.addEventListener('pointermove', function (e) {
      if (dragging) { fromEvent(e); return; }
      // Наведение мышью: ползунок следует за курсором
      if (followHover && e.pointerType === 'mouse') fromEvent(e);
    });
    function stop(e) {
      if (!dragging) return;
      dragging = false;
      if (e && e.pointerId != null && root.hasPointerCapture(e.pointerId)) {
        root.releasePointerCapture(e.pointerId);
      }
    }
    root.addEventListener('pointerup', stop);
    root.addEventListener('pointercancel', stop);

    // Клавиатура
    if (handle) {
      handle.addEventListener('keydown', function (e) {
        var step = e.shiftKey ? 10 : 4;
        switch (e.key) {
          case 'ArrowLeft':  case 'ArrowDown': set(pos - step); break;
          case 'ArrowRight': case 'ArrowUp':   set(pos + step); break;
          case 'Home': set(0); break;
          case 'End':  set(100); break;
          case 'PageDown': set(pos - 20); break;
          case 'PageUp':   set(pos + 20); break;
          default: return;
        }
        e.preventDefault();
      });
      handle.addEventListener('click', function (e) { e.preventDefault(); });
    }

    // Автодемонстрации нет намеренно: ползунок стоит ровно по центру
    // и трогается только от действий пользователя.
    apply();
  }
  document.querySelectorAll('[data-cmp]').forEach(initCompare);

  /* ---------- 2. Полноэкранное меню ---------- */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('menu');
  if (burger && menu) {
    function closeMenu() {
      menu.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Открыть меню');
      document.body.classList.remove('is-locked');
      setTimeout(function () {
        if (!menu.classList.contains('is-open')) menu.hidden = true;
      }, 400);
    }
    function openMenu() {
      menu.hidden = false;
      // принудительный reflow, чтобы стартовое состояние успело примениться
      // до старта перехода (requestAnimationFrame заморожен в скрытой вкладке)
      void menu.offsetHeight;
      menu.classList.add('is-open');
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Закрыть меню');
      document.body.classList.add('is-locked');
    }
    burger.addEventListener('click', function () {
      menu.classList.contains('is-open') ? closeMenu() : openMenu();
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) closeMenu();
    });
  }

  /* ---------- 3. Логотип и название — возврат к первому экрану ---------- */
  document.querySelectorAll('[data-to-top]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    });
  });

  /* ---------- 4. Хедер: фон при скролле ---------- */
  var header = document.querySelector('.header');
  var onScroll = function () {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 12);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 5. Подсветка активного пункта меню ---------- */
  var sections = Array.prototype.slice.call(document.querySelectorAll('main section[id], footer[id]'));
  var navLinks = {};
  document.querySelectorAll('.nav a[href^="#"]').forEach(function (a) {
    navLinks[a.getAttribute('href').slice(1)] = a;
  });
  if ('IntersectionObserver' in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var link = navLinks[entry.target.id];
        if (!link) return;
        if (entry.isIntersecting) {
          Object.keys(navLinks).forEach(function (k) { navLinks[k].classList.remove('is-active'); });
          link.classList.add('is-active');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { spy.observe(s); });
  }

  /* ---------- 6. Появление блоков при скролле ---------- */
  // Каскад внутри сеток и списков: каждому соседу свой индекс
  ['.grid', '.steps', '.terms__grid', '.theses', '.faq'].forEach(function (sel) {
    document.querySelectorAll(sel).forEach(function (group) {
      var i = 0;
      Array.prototype.forEach.call(group.children, function (child) {
        if (child.classList.contains('reveal')) child.style.setProperty('--i', i++);
      });
    });
  });

  // Заголовки с маской: клипуем внутренний span, иначе clip-path обнуляет
  // площадь пересечения и IntersectionObserver по элементу не срабатывает
  document.querySelectorAll('.reveal[data-anim="mask"]').forEach(function (el) {
    var span = document.createElement('span');
    span.className = 'mask';
    while (el.firstChild) span.appendChild(el.firstChild);
    el.appendChild(span);
  });

  var revealables = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -8% 0px' });
    revealables.forEach(function (el) { io.observe(el); });
  }

  // Запуск вступительной анимации hero
  void document.body.offsetHeight;
  document.body.classList.add('is-ready');

  /* ---------- 7. Параллакс текста hero ----------
     Двигаем текст, а не фон: кадр остаётся целым, без лишнего зума. */
  var hero = document.querySelector('.hero');
  // Параллакс — только для наложенной раскладки первого экрана (десктоп).
  // На планшете и телефоне кадр стоит отдельным блоком над текстом: сдвигать
  // и гасить там нечего, а затухание выглядело как пропажа фотографии.
  var overlayHero = window.matchMedia('(min-width:1041px)');
  if (hero && !reduceMotion) {
    var pRaf = null;
    var wasVisible = true;
    var applyParallax = function () {
      pRaf = null;
      if (!overlayHero.matches) {
        // Стопка: снимаем всё, что мог выставить параллакс до смены ширины
        hero.style.removeProperty('--py');
        hero.style.removeProperty('--pfade');
        return;
      }
      var y = window.scrollY;
      var vh = window.innerHeight;
      if (y > vh) {
        // Ниже первого экрана слой не нужен: гасим и снимаем сдвиг
        if (wasVisible) { hero.style.setProperty('--py', '0px'); hero.style.setProperty('--pfade', '0'); wasVisible = false; }
        return;
      }
      wasVisible = true;
      // Весь передний слой (текст, плашки режимов, подсказка) едет одним
      // и тем же сдвигом — взаимные расстояния сохраняются, наложения нет.
      // Пишем в отдельное свойство translate, чтобы не затирать transform у плашек.
      hero.style.setProperty('--py', (y * 0.28).toFixed(1) + 'px');
      hero.style.setProperty('--pfade', Math.max(0, 1 - (y / vh) * 1.5).toFixed(3));
    };
    var schedule = function () {
      if (pRaf === null) pRaf = requestAnimationFrame(applyParallax);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    // При повороте экрана и смене ширины раскладка переключается — иначе
    // на телефоне оставались висеть сдвиг и прозрачность от десктопной версии
    window.addEventListener('resize', schedule, { passive: true });
    if (overlayHero.addEventListener) overlayHero.addEventListener('change', schedule);
    schedule();
  }

  /* ---------- 8. Блик на карточках, следующий за курсором ---------- */
  if (window.matchMedia('(hover:hover)').matches) {
    document.querySelectorAll('.card, .fact, .term, .step').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- 9. Счётчики в блоке «Условия» ---------- */
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && !reduceMotion && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        obs.unobserve(entry.target);
        var el = entry.target;
        var target = parseInt(el.dataset.count, 10);
        if (isNaN(target)) return;
        var started = null, dur = 900;
        function tick(ts) {
          if (started === null) started = ts;
          var t = Math.min(1, (ts - started) / dur);
          var eased = 1 - Math.pow(1 - t, 3);
          el.textContent = Math.round(target * eased);
          if (t < 1) requestAnimationFrame(tick); else el.textContent = target;
        }
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { cio.observe(el); });
  }

  /* ---------- 10. Шаги: переключение подложки ---------- */
  var stepsRoot = document.getElementById('steps');
  var stepsBg = document.querySelector('.steps__bg');
  if (stepsRoot && stepsBg) {
    var slides = Array.prototype.slice.call(stepsBg.querySelectorAll('img'));
    var stepBtns = Array.prototype.slice.call(stepsRoot.querySelectorAll('.step'));

    function showStep(n) {
      stepBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.step === n)); });
      slides.forEach(function (img) {
        if (img.dataset.step === n) {
          // возвращаем кадр в стартовую позицию справа без анимации, затем впускаем
          img.style.transition = 'none';
          img.classList.remove('is-leaving');
          void img.offsetWidth;
          img.style.transition = '';
          img.classList.add('is-active');
        } else if (img.classList.contains('is-active')) {
          img.classList.remove('is-active');
          img.classList.add('is-leaving');   // уходит влево
        }
      });
    }

    var canHover = window.matchMedia('(hover:hover)').matches;

    stepBtns.forEach(function (btn) {
      function activate() {
        if (btn.getAttribute('aria-pressed') === 'true') return;
        showStep(btn.dataset.step);
      }
      // Мышь: достаточно навести. Тач и клавиатура: клик и фокус.
      if (canHover) btn.addEventListener('mouseenter', activate);
      btn.addEventListener('focus', activate);
      btn.addEventListener('click', activate);
    });
  }

  /* Подсветка карточек в «Преимуществах» и «Перед заказом» — чистый CSS :hover,
     скрипт для неё не нужен: состояние нигде не сохраняется и ничем не управляет. */

  /* ---------- 11. Аккордеон FAQ ---------- */
  document.querySelectorAll('.faq__q').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;

    var DUR = 380;
    var timer = null;

    // Снимаем inline-высоту после анимации. Подстраховываемся таймером:
    // transitionend может не прийти, если переходы в браузере не идут.
    function settle(hide) {
      clearTimeout(timer);
      function done() {
        panel.removeEventListener('transitionend', done);
        clearTimeout(timer);
        panel.style.transition = '';
        panel.style.height = '';
        if (hide) panel.hidden = true;
      }
      panel.addEventListener('transitionend', done);
      timer = setTimeout(done, DUR + 80);
    }

    function close(instant) {
      btn.setAttribute('aria-expanded', 'false');
      clearTimeout(timer);
      if (instant || reduceMotion) { panel.hidden = true; panel.style.height = ''; return; }
      panel.style.height = panel.scrollHeight + 'px';
      void panel.offsetHeight;
      panel.style.transition = 'height ' + DUR + 'ms cubic-bezier(.22,.61,.36,1)';
      panel.style.height = '0px';
      settle(true);
    }

    function open() {
      btn.setAttribute('aria-expanded', 'true');
      clearTimeout(timer);
      panel.hidden = false;
      panel.style.height = '';
      if (reduceMotion) return;
      // высоту цели измеряем до обнуления, иначе получаем 0
      var target = panel.scrollHeight;
      panel.style.height = '0px';
      void panel.offsetHeight;
      panel.style.transition = 'height ' + DUR + 'ms cubic-bezier(.22,.61,.36,1)';
      panel.style.height = target + 'px';
      settle(false);
    }

    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      // Один открытый пункт за раз
      if (!expanded) {
        document.querySelectorAll('.faq__q[aria-expanded="true"]').forEach(function (other) {
          if (other !== btn) other.click();
        });
      }
      expanded ? close(false) : open();
    });
  });

  /* ---------- 12. Переход к форме заявки ---------- */
  // Ведём не к началу секции, а к самой форме: заголовок уходит выше экрана,
  // и бланк занимает почти всю видимую площадь — заполнять его удобнее
  function scrollToForm() {
    var shell = document.querySelector('.form__shell');
    if (!shell) return;
    var headerH = document.querySelector('.header');
    var offset = (headerH ? headerH.offsetHeight : 76) + 18;
    var top = shell.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function focusName() {
    setTimeout(function () {
      var name = document.getElementById('f-name');
      if (name) name.focus({ preventScroll: true });
    }, reduceMotion ? 0 : 700);
  }

  // Все ссылки «Оставить заявку» — в шапке, меню, hero и подвале
  document.querySelectorAll('a[href="#order"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      scrollToForm();
      focusName();
    });
  });

  // Кнопки в карточках линейки заодно подставляют цвет в комментарий
  var commentField = document.getElementById('f-comment');
  document.querySelectorAll('[data-order]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var value = btn.dataset.order;
      if (commentField && !commentField.value) {
        commentField.value = 'Интересует: ' + value + '. ';
      }
      scrollToForm();
      focusName();
    });
  });

  /* ---------- 13. Валидация формы ---------- */
  var form = document.getElementById('orderForm');
  if (form) {
    var success = document.getElementById('formSuccess');

    // Скрываем прошлое подтверждение, как только форму начали заполнять заново
    form.addEventListener('input', function () { if (success && !success.hidden) success.hidden = true; });
    form.addEventListener('change', function () { if (success && !success.hidden) success.hidden = true; });

    var rules = {
      name: {
        el: document.getElementById('f-name'),
        err: document.getElementById('e-name'),
        test: function (v) { return v.trim().length >= 2; },
        message: 'Пожалуйста, укажите имя — минимум 2 символа.'
      },
      phone: {
        el: document.getElementById('f-phone'),
        err: document.getElementById('e-phone'),
        // маска не даёт ввести лишнее, поэтому здесь достаточно проверить полноту
        test: function (v) { return v.replace(/\D/g, '').length === 11; },
        message: 'Укажите телефон полностью — 10 цифр после кода страны.'
      },
      email: {
        el: document.getElementById('f-email'),
        err: document.getElementById('e-email'),
        test: function (v) { return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v.trim()); },
        message: 'Проверьте адрес: он должен быть вида имя@домен.ru'
      },
      consent: {
        el: document.getElementById('f-consent'),
        err: document.getElementById('e-consent'),
        test: function (_, el) { return el.checked; },
        message: 'Без согласия на обработку персональных данных мы не сможем принять заявку.'
      }
    };

    /* Маска телефона: +7 (999) 123-45-67.
       Лишние цифры просто не набираются — обрезаем до 11 знаков. */
    var phoneEl = rules.phone.el;
    if (phoneEl) {
      function formatPhone(raw) {
        var d = raw.replace(/\D/g, '');
        if (!d) return '';
        // 8 и 7 в начале считаем кодом страны, остальное дополняем семёркой
        if (d[0] === '8' || d[0] === '7') d = '7' + d.slice(1);
        else d = '7' + d;
        d = d.slice(0, 11);

        var out = '+7';
        if (d.length > 1) out += ' (' + d.slice(1, 4);
        if (d.length >= 5) out += ') ' + d.slice(4, 7);
        if (d.length >= 8) out += '-' + d.slice(7, 9);
        if (d.length >= 10) out += '-' + d.slice(9, 11);
        return out;
      }

      phoneEl.addEventListener('input', function () {
        // курсор в конце строки — обычный ввод; в середине позицию не трогаем
        var atEnd = phoneEl.selectionStart === phoneEl.value.length;
        var next = formatPhone(phoneEl.value);
        if (next === phoneEl.value) return;
        phoneEl.value = next;
        if (atEnd) phoneEl.setSelectionRange(next.length, next.length);
      });
      phoneEl.addEventListener('focus', function () {
        if (!phoneEl.value) phoneEl.value = '+7 ';
      });
      phoneEl.addEventListener('blur', function () {
        if (phoneEl.value.replace(/\D/g, '').length <= 1) phoneEl.value = '';
      });
    }

    /* E-mail: отсекаем то, чего в адресе быть не может — пробелы,
       кириллицу и повторную «собаку» */
    var emailEl = rules.email.el;
    if (emailEl) {
      emailEl.addEventListener('input', function () {
        var v = emailEl.value.replace(/[^\w.@+-]/gi, '').replace(/[а-яё]/gi, '');
        var at = v.indexOf('@');
        if (at !== -1) v = v.slice(0, at + 1) + v.slice(at + 1).replace(/@/g, '');
        if (v !== emailEl.value) {
          var pos = emailEl.selectionStart - (emailEl.value.length - v.length);
          emailEl.value = v;
          emailEl.setSelectionRange(Math.max(0, pos), Math.max(0, pos));
        }
      });
    }

    function fieldWrap(el) { return el.closest('.field'); }

    function showError(rule, show) {
      var wrap = fieldWrap(rule.el);
      if (wrap) wrap.classList.toggle('is-invalid', show);
      rule.el.setAttribute('aria-invalid', show ? 'true' : 'false');
      if (rule.err) {
        rule.err.textContent = show ? rule.message : '';
        rule.err.hidden = !show;
      }
    }

    function validate(key) {
      var rule = rules[key];
      if (!rule || !rule.el) return true;
      var ok = rule.test(rule.el.value || '', rule.el);
      showError(rule, !ok);
      return ok;
    }

    Object.keys(rules).forEach(function (key) {
      var rule = rules[key];
      if (!rule.el) return;
      var evt = rule.el.type === 'checkbox' ? 'change' : 'blur';
      rule.el.addEventListener(evt, function () { validate(key); });
      rule.el.addEventListener('input', function () {
        var wrap = fieldWrap(rule.el);
        if (wrap && wrap.classList.contains('is-invalid')) validate(key);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      Object.keys(rules).forEach(function (key) {
        var ok = validate(key);
        if (!ok && !firstInvalid) firstInvalid = rules[key].el;
      });

      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: true });
        firstInvalid.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      var sendError = document.getElementById('formError');
      if (sendError) sendError.hidden = true;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Отправляем…';
      }

      var data = new FormData(form);
      data.set('consent', form.consent && form.consent.checked ? '1' : '');

      fetch(form.getAttribute('action') || 'send.php', {
        method: 'POST',
        body: data,
        headers: { 'X-Requested-With': 'fetch' }
      })
        .then(function (res) {
          // сервер всегда отвечает JSON, но при сбое хостинга может прийти HTML
          return res.json().catch(function () {
            throw new Error('Сервер вернул неожиданный ответ.');
          });
        })
        .then(function (res) {
          if (!res || !res.ok) throw new Error((res && res.message) || 'Не удалось отправить заявку.');

          form.reset();
          Object.keys(rules).forEach(function (key) { showError(rules[key], false); });
          if (success) {
            success.hidden = false;
            success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
          }
        })
        .catch(function (err) {
          if (sendError) {
            sendError.textContent = err.message
              + ' Можно позвонить нам: +7 (499) 966-97-06.';
            sendError.hidden = false;
            sendError.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
          }
        })
        .finally(function () {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Отправить заявку'; }
        });
    });
  }

  /* ---------- 14. Уведомление о cookies ---------- */
  var cookieBox = document.getElementById('cookie');
  var cookieOk = document.getElementById('cookieOk');
  if (cookieBox && cookieOk) {
    var COOKIE_KEY = 'olbo-cookie-ok';
    var accepted = false;
    try { accepted = localStorage.getItem(COOKIE_KEY) === '1'; } catch (e) { /* приватный режим */ }

    if (!accepted) {
      // Показываем через 3 секунды и держим, пока не нажмут «ОК»:
      // ни клик мимо, ни скролл, ни Escape плашку не закрывают
      setTimeout(function () {
        cookieBox.hidden = false;
        void cookieBox.offsetHeight;
        cookieBox.classList.add('is-in');
      }, 3000);

      cookieOk.addEventListener('click', function () {
        cookieBox.classList.remove('is-in');
        try { localStorage.setItem(COOKIE_KEY, '1'); } catch (e) { /* не сохраняем — покажем снова */ }
        setTimeout(function () { cookieBox.hidden = true; }, 600);
      });
    }
  }

  /* ---------- 15. Год в футере ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

})();
