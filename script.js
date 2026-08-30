/* =========================================================
   ООО Фирма «ОЛБО» — лендинг люминесцентных чернил
   Vanilla JS: слайдер день/УФ, меню, аккордеон, формы, анимации
   ========================================================= */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Слайдер сравнения «дневной свет ⇄ УФ» ---------- */
  function initCompare(root) {
    var handle = root.querySelector('.cmp__handle');
    var followHover = root.dataset.hover === '1';
    var pos = 50;
    var dragging = false;
    var raf = null;

    function apply() {
      raf = null;
      root.style.setProperty('--pos', pos + '%');
      if (handle) {
        handle.setAttribute('aria-valuenow', Math.round(pos));
        handle.setAttribute('aria-valuetext', Math.round(pos) + ' процентов УФ-света');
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

    // Демонстрация при первом появлении в зоне видимости
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var shown = false;
      var demo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || shown) return;
          shown = true;
          demo.disconnect();
          var start = null, from = 50, to = 18, back = 78, dur = 1500;
          function tick(ts) {
            if (start === null) start = ts;
            var t = Math.min(1, (ts - start) / dur);
            var e2 = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // easeInOutQuad
            var val = e2 < 0.5 ? from + (to - from) * (e2 * 2)
                               : to + (back - to) * ((e2 - 0.5) * 2);
            set(val);
            if (t < 1) requestAnimationFrame(tick); else set(50);
          }
          setTimeout(function () { requestAnimationFrame(tick); }, 450);
        });
      }, { threshold: 0.45 });
      demo.observe(root);
    }

    apply();
  }
  document.querySelectorAll('[data-cmp]').forEach(initCompare);

  /* ---------- 2. Мобильное меню ---------- */
  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
        burger.setAttribute('aria-label', 'Открыть меню');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) burger.click();
    });
  }

  /* ---------- 3. Хедер: тень при скролле ---------- */
  var header = document.querySelector('.header');
  var onScroll = function () {
    if (header) header.classList.toggle('is-stuck', window.scrollY > 12);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 4. Подсветка активного пункта меню ---------- */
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

  /* ---------- 5. Появление блоков при скролле ---------- */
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
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealables.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 6. Аккордеон FAQ ---------- */
  document.querySelectorAll('.faq__q').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;

    function close(instant) {
      btn.setAttribute('aria-expanded', 'false');
      if (instant || reduceMotion) { panel.hidden = true; panel.style.height = ''; return; }
      panel.style.height = panel.scrollHeight + 'px';
      requestAnimationFrame(function () {
        panel.style.transition = 'height .38s cubic-bezier(.22,.61,.36,1)';
        panel.style.height = '0px';
      });
      panel.addEventListener('transitionend', function done() {
        panel.removeEventListener('transitionend', done);
        panel.hidden = true;
        panel.style.transition = '';
        panel.style.height = '';
      });
    }

    function open() {
      btn.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      if (reduceMotion) return;
      panel.style.height = '0px';
      requestAnimationFrame(function () {
        panel.style.transition = 'height .38s cubic-bezier(.22,.61,.36,1)';
        panel.style.height = panel.scrollHeight + 'px';
      });
      panel.addEventListener('transitionend', function done() {
        panel.removeEventListener('transitionend', done);
        panel.style.transition = '';
        panel.style.height = '';
      });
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

  /* ---------- 7. Кнопки «Оставить заявку» по цвету ---------- */
  var colorSelect = document.getElementById('f-color');
  var commentField = document.getElementById('f-comment');
  document.querySelectorAll('[data-order]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var value = btn.dataset.order;
      if (colorSelect) {
        var matched = Array.prototype.some.call(colorSelect.options, function (opt) {
          if (opt.text === value) { colorSelect.value = opt.value || opt.text; return true; }
          return false;
        });
        if (matched) {
          colorSelect.classList.add('is-flash');
          setTimeout(function () { colorSelect.classList.remove('is-flash'); }, 1200);
        }
      }
      if (commentField && !commentField.value) {
        commentField.value = 'Интересует: ' + value + '. ';
      }
      var order = document.getElementById('order');
      if (order) order.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      setTimeout(function () {
        var name = document.getElementById('f-name');
        if (name) name.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 700);
    });
  });

  /* ---------- 8. Валидация формы ---------- */
  var form = document.getElementById('orderForm');
  if (form) {
    var success = document.getElementById('formSuccess');

    // Скрываем прошлое подтверждение, как только форму начали заполнять заново


    form.addEventListener("input", function () { if (success && !success.hidden) success.hidden = true; });


    form.addEventListener("change", function () { if (success && !success.hidden) success.hidden = true; });



    var rules = {
      name: {
        el: document.getElementById('f-name'),
        err: document.getElementById('e-name'),
        test: function (v) { return v.trim().length >= 2; },
        message: 'Пожалуйста, укажите имя — минимум 2 символа.'
      },
      contact: {
        el: document.getElementById('f-contact'),
        err: document.getElementById('e-contact'),
        test: function (v) {
          var s = v.trim();
          var isEmail = /^[^\s@]+@[^\s@]+\.[a-zA-Zа-яА-Я]{2,}$/.test(s);
          var digits = s.replace(/\D/g, '');
          var isPhone = /^[\d\s()+\-]+$/.test(s) && digits.length >= 10 && digits.length <= 15;
          return isEmail || isPhone;
        },
        message: 'Укажите телефон (не менее 10 цифр) или корректный e-mail.'
      },
      consent: {
        el: document.getElementById('f-consent'),
        err: document.getElementById('e-consent'),
        test: function (_, el) { return el.checked; },
        message: 'Без согласия на обработку персональных данных мы не сможем принять заявку.'
      }
    };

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

      // Реальной отправки нет — демонстрационное подтверждение
      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Отправляем…';
      }
      setTimeout(function () {
        form.reset();
        Object.keys(rules).forEach(function (key) { showError(rules[key], false); });
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Отправить заявку'; }
        if (success) {
          success.hidden = false;
          success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        }
      }, 500);
    });
  }

  /* ---------- 9. Год в футере ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

})();
