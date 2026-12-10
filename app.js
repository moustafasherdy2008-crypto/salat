/*
  © 2026 مصطفي هاني شردي (Mustafa Hany Sherdy) — كل الحقوق محفوظة.
  هذا الملف مِلك صاحبه، ومحمي بملف LICENSE في جذر المستودع.
*/
/* مواقيت الصلاة — حساب فلكي محلي، بدون أي اتصال بالشبكة */
(function () {
  'use strict';

  var D2R = Math.PI / 180;
  var C = window.SalatCore;
  var METHODS = C.METHODS, timesForDate = C.timesForDate, toHijri = C.toHijri,
      qiblaBearing = C.qiblaBearing, distanceToKaaba = C.distanceToKaaba;
  var STORE_KEY = 'salat.settings.v1';

  /* ---------- المدن ---------- */
  var CITIES = [
    { n: 'الإسكندرية', lat: 31.2001, lon: 29.9187 },
    { n: 'القاهرة', lat: 30.0444, lon: 31.2357 },
    { n: 'الجيزة', lat: 30.0131, lon: 31.2089 },
    { n: 'شبرا الخيمة', lat: 30.1286, lon: 31.2422 },
    { n: 'بورسعيد', lat: 31.2653, lon: 32.3019 },
    { n: 'السويس', lat: 29.9668, lon: 32.5498 },
    { n: 'الإسماعيلية', lat: 30.5965, lon: 32.2715 },
    { n: 'دمياط', lat: 31.4165, lon: 31.8133 },
    { n: 'المنصورة', lat: 31.0409, lon: 31.3785 },
    { n: 'طنطا', lat: 30.7885, lon: 31.0019 },
    { n: 'كفر الشيخ', lat: 31.1117, lon: 30.9397 },
    { n: 'دمنهور', lat: 31.0341, lon: 30.4682 },
    { n: 'بنها', lat: 30.4667, lon: 31.1833 },
    { n: 'الزقازيق', lat: 30.5877, lon: 31.5020 },
    { n: 'شبين الكوم', lat: 30.5543, lon: 31.0090 },
    { n: 'الفيوم', lat: 29.3084, lon: 30.8428 },
    { n: 'بني سويف', lat: 29.0661, lon: 31.0994 },
    { n: 'المنيا', lat: 28.1099, lon: 30.7503 },
    { n: 'أسيوط', lat: 27.1809, lon: 31.1837 },
    { n: 'سوهاج', lat: 26.5591, lon: 31.6957 },
    { n: 'قنا', lat: 26.1551, lon: 32.7160 },
    { n: 'الأقصر', lat: 25.6872, lon: 32.6396 },
    { n: 'أسوان', lat: 24.0889, lon: 32.8998 },
    { n: 'إدفو', lat: 24.9781, lon: 32.8746 },
    { n: 'أبو سمبل', lat: 22.3372, lon: 31.6258 },
    { n: 'مرسى مطروح', lat: 31.3543, lon: 27.2373 },
    { n: 'الغردقة', lat: 27.2579, lon: 33.8116 },
    { n: 'شرم الشيخ', lat: 27.9158, lon: 34.3299 },
    { n: 'العريش', lat: 31.1316, lon: 33.7984 },
    { n: 'سانت كاترين', lat: 28.5556, lon: 33.9750 },
    { n: 'الخارجة', lat: 25.4514, lon: 30.5464 },
    { n: 'سيوة', lat: 29.2032, lon: 25.5195 }
  ];

  var PRAYERS = [
    { key: 'fajr', name: 'الفجر' },
    { key: 'sunrise', name: 'الشروق', notPrayer: true },
    { key: 'dhuhr', name: 'الظهر' },
    { key: 'asr', name: 'العصر' },
    { key: 'maghrib', name: 'المغرب' },
    { key: 'isha', name: 'العشاء' }
  ];

  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var GREG_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس',
    'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  /* ---------- تنسيق ---------- */
  function partsIn(date, tz) {
    var f = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz
    });
    var o = {};
    f.formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
    var h = parseInt(o.hour, 10) % 24;
    return { h: h, m: parseInt(o.minute, 10) };
  }

  function fmtTime(date, tz) {
    if (!date) return '—';
    var p = partsIn(date, tz);
    var h12 = p.h % 12; if (h12 === 0) h12 = 12;
    var suffix = p.h < 12 ? 'ص' : 'م';
    return h12 + ':' + (p.m < 10 ? '0' + p.m : p.m) + ' ' + suffix;
  }

  function dayKey(date, tz) {
    var f = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz });
    return f.format(date);
  }

  function hijri(date, tz) {
    try {
      var f = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: tz
      });
      var s = f.format(date);
      if (s && s.indexOf('هـ') < 0) s += ' هـ';
      return s;
    } catch (e) {
      var p = partsIn2(date, tz);
      var h = toHijri(p.y, p.m, p.d);
      return h.d + ' ' + HIJRI_MONTHS[h.m - 1] + ' ' + h.y + ' هـ';
    }
  }

  function partsIn2(date, tz) {
    var f = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: tz });
    var o = {};
    f.formatToParts(date).forEach(function (p) { o[p.type] = p.value; });
    return { y: parseInt(o.year, 10), m: parseInt(o.month, 10), d: parseInt(o.day, 10) };
  }

  /* ---------- الإعدادات ---------- */
  var settings = {
    city: 'الإسكندرية', lat: 31.2001, lon: 29.9187,
    method: 'egypt', asr: 'shafi', tz: 'Africa/Cairo',
    notify: false, custom: false
  };

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        Object.keys(settings).forEach(function (k) {
          if (s[k] !== undefined && s[k] !== null) settings[k] = s[k];
        });
      }
    } catch (e) { }
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (e) { }
    if (window.AndroidBridge && AndroidBridge.saveSettings) {
      try { AndroidBridge.saveSettings(JSON.stringify(settings)); } catch (e) { }
    }
  }

  function cityFor(lat, lon) {
    var best = null, bestD = 1e9;
    CITIES.forEach(function (c) {
      var dLat = (c.lat - lat) * 111, dLon = (c.lon - lon) * 111 * Math.cos(lat * D2R);
      var d = Math.sqrt(dLat * dLat + dLon * dLon);
      if (d < bestD) { bestD = d; best = c; }
    });
    return { city: best, km: bestD };
  }

  /* ---------- الحالة والواجهة ---------- */
  var today = null, tomorrow = null, tickTimer = null;
  var heading = null, compassOn = false, compassAsked = false;

  function todayParts() {
    var p = partsIn2(new Date(), settings.tz);
    return p;
  }

  function compute() {
    var t = todayParts();
    var tomorrowDate = new Date(Date.UTC(t.y, t.m - 1, t.d) + 86400000);
    var tp = partsIn2(tomorrowDate, settings.tz);
    var o = { lat: settings.lat, lon: settings.lon, method: settings.method, asr: settings.asr };
    today = timesForDate(t.y, t.m, t.d, o);
    tomorrow = timesForDate(tp.y, tp.m, tp.d, o);
  }

  function upcoming() {
    var now = Date.now();
    var list = [];
    PRAYERS.forEach(function (p) {
      if (p.notPrayer) return;
      if (today[p.key] && today[p.key].getTime() > now) list.push({ key: p.key, name: p.name, at: today[p.key] });
    });
    if (list.length) return list[0];
    return { key: 'fajr', name: 'الفجر', at: tomorrow.fajr, nextDay: true };
  }

  function previous() {
    var now = Date.now();
    var prev = null;
    PRAYERS.forEach(function (p) {
      if (p.notPrayer) return;
      if (today[p.key] && today[p.key].getTime() <= now) prev = { key: p.key, name: p.name, at: today[p.key] };
    });
    return prev;
  }

  function two(n) { return n < 10 ? '0' + n : '' + n; }

  function renderCountdown() {
    var nx = upcoming();
    var el = document.getElementById('countdown');
    var lbl = document.getElementById('next-name');
    var timeEl = document.getElementById('next-time');
    var bar = document.getElementById('progress-fill');
    var left = Math.max(0, nx.at.getTime() - Date.now());
    var s = Math.floor(left / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    el.textContent = (h > 0 ? two(h) + ':' : '') + two(m) + ':' + two(sec);
    lbl.textContent = nx.name;
    timeEl.textContent = fmtTime(nx.at, settings.tz);
    var pv = previous();
    var start = pv ? pv.at.getTime() : nx.at.getTime() - 6 * 3600000;
    var span = nx.at.getTime() - start;
    var pct = span > 0 ? Math.min(100, Math.max(0, ((Date.now() - start) / span) * 100)) : 0;
    bar.style.width = pct.toFixed(2) + '%';
    document.getElementById('next-day-note').textContent = nx.nextDay ? 'غدًا' : '';
  }

  function renderHome() {
    var t = todayParts();
    document.getElementById('hijri').textContent = hijri(new Date(), settings.tz);
    var d = new Date(Date.UTC(t.y, t.m - 1, t.d) + 12 * 3600000);
    document.getElementById('greg').textContent = WEEKDAYS[new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay()] +
      ' ' + t.d + ' ' + GREG_MONTHS[t.m - 1] + ' ' + t.y;
    document.getElementById('city-label').textContent = settings.city;

    var now = Date.now();
    var nx = upcoming();
    var pv = previous();
    var html = '';
    PRAYERS.forEach(function (p) {
      var at = today[p.key];
      var cls = 'row';
      if (p.notPrayer) cls += ' row-sun';
      if (at && p.key === nx.key) cls += ' is-next';
      else if (at && at.getTime() <= now) cls += ' is-past';
      html += '<div class="' + cls + '">' +
        '<span class="row-name">' + p.name + '</span>' +
        '<span class="row-time">' + fmtTime(at, settings.tz) + '</span>' +
        '</div>';
    });
    document.getElementById('times').innerHTML = html;
    document.getElementById('method-note').textContent =
      'طريقة الحساب: ' + METHODS[settings.method].label + ' · العصر: ' +
      (settings.asr === 'hanafi' ? 'الحنفي' : 'الشافعي');
    renderCountdown();
    updateNotifyUI();
  }

  function renderQibla() {
    var bearing = qiblaBearing(settings.lat, settings.lon);
    document.getElementById('qibla-deg').textContent = Math.round(bearing) + '°';
    document.getElementById('qibla-city').textContent = settings.city;
    document.getElementById('qibla-km').textContent = distanceToKaaba(settings.lat, settings.lon) + ' كم';
    var dial = document.getElementById('compass-dial');
    var needle = document.getElementById('qibla-needle');
    var ring = document.getElementById('compass-rings');
    if (heading === null) {
      needle.style.transform = 'rotate(' + bearing + 'deg)';
      ring.style.transform = 'rotate(0deg)';
      document.getElementById('compass-state').textContent = compassOn ? 'جاري قراءة البوصلة…' : 'البوصلة متوقفة، والاتجاه محسوب من الشمال';
    } else {
      needle.style.transform = 'rotate(' + (bearing - heading) + 'deg)';
      ring.style.transform = 'rotate(' + (-heading) + 'deg)';
      document.getElementById('compass-state').textContent = 'وجه الموبايل على ' + Math.round((heading + 360) % 360) + '°';
    }
    document.getElementById('compass-btn').textContent = compassOn ? 'إيقاف البوصلة' : 'تشغيل البوصلة';
  }

  function renderSettings() {
    var sel = document.getElementById('city-select');
    if (!sel.options.length) {
      CITIES.forEach(function (c) {
        var o = document.createElement('option');
        o.value = c.n; o.textContent = c.n; sel.appendChild(o);
      });
    }
    sel.value = settings.custom ? '' : settings.city;
    document.getElementById('method-select').value = settings.method;
    document.getElementById('asr-select').value = settings.asr;
    document.getElementById('method-detail').textContent =
      METHODS[settings.method].ishaMinutes
        ? 'العشاء بعد المغرب بـ' + METHODS[settings.method].ishaMinutes + ' دقيقة'
        : 'زاوية الفجر ' + METHODS[settings.method].fajr + ' درجة · زاوية العشاء ' + METHODS[settings.method].isha + ' درجة';
  }

  function updateNotifyUI() {
    var toggle = document.getElementById('notify-toggle');
    var note = document.getElementById('notify-note');
    var inApp = !!(window.AndroidBridge && AndroidBridge.notificationsGranted);
    var granted = false;
    try { granted = inApp && AndroidBridge.notificationsGranted(); } catch (e) { }
    toggle.checked = !!(settings.notify && (!inApp || granted));
    var mode = '';
    try { mode = (window.AndroidBridge && AndroidBridge.scheduleMode) ? AndroidBridge.scheduleMode() : ''; } catch (e) { }
    if (inApp) {
      if (!granted) {
        note.textContent = 'لازم تسمح بالإشعارات من الرسالة اللي هتظهرلك.';
      } else if (mode === 'inexact') {
        note.textContent = 'التنبيهات شغالة بس ممكن تتأخر دقايق. فعّل «المنبهات والتذكيرات» للتطبيق من إعدادات أندرويد.';
      } else {
        note.textContent = 'الإشعارات شغالة: أذان كل صلاة على وقتها، من غير نت.';
      }
    } else {
      note.textContent = 'الإشعارات الحقيقية في نسخة أندرويد (ملف APK). على المتصفح والآيفون مفيش إشعارات، استخدم «إضافة المواقيت للتقويم».';
    }
  }

  /* ---------- التنبيهات ---------- */
  function toggleNotify(on) {
    settings.notify = on;
    if (window.AndroidBridge && AndroidBridge.requestNotifications) {
      try { AndroidBridge.requestNotifications(); } catch (e) { }
    }
    save();
    setTimeout(updateNotifyUI, 400);
  }

  /* ---------- الموقع ---------- */
  window.__onLocation = function (lat, lon) {
    var hit = cityFor(lat, lon);
    settings.lat = lat; settings.lon = lon;
    settings.city = hit.city.n;
    settings.custom = hit.km > 25;
    if (settings.custom) settings.city = hit.city.n + ' (موقعك)';
    save(); compute(); renderHome(); renderQibla(); renderSettings();
    toast('تم ضبط الموقع: ' + hit.city.n);
  };
  window.__notifyChanged = function (ok) {
    if (!ok) { settings.notify = false; save(); }
    updateNotifyUI();
    toast(ok ? 'الإشعارات اتفعّلت. هتنبهك وقت كل صلاة.' : 'الإشعارات مرفوضة. تقدر تسمح بيها من إعدادات التطبيق.');
  };

  window.__locationFailed = function (msg) {
    toast(msg || 'مقدرتش أجيب موقعك. اختار المدينة من القائمة.');
  };

  function useLocation() {
    if (window.AndroidBridge && AndroidBridge.requestLocation) {
      try { AndroidBridge.requestLocation(); } catch (e) { window.__locationFailed(); }
      return;
    }
    if (!navigator.geolocation) { window.__locationFailed('الجهاز مش بيدعم تحديد الموقع.'); return; }
    toast('بجيب موقعك…');
    navigator.geolocation.getCurrentPosition(function (p) {
      window.__onLocation(p.coords.latitude, p.coords.longitude);
    }, function () {
      window.__locationFailed('مقدرتش أجيب موقعك. اختار المدينة من القائمة.');
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
  }

  /* ---------- البوصلة ---------- */
  window.__heading = function (h) {
    heading = ((h % 360) + 360) % 360;
    renderQibla();
  };

  function onOrientation(e) {
    var h = null;
    if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
    else if (typeof e.alpha === 'number') h = 360 - e.alpha;
    if (h !== null && !isNaN(h)) window.__heading(h);
  }

  function toggleCompass() {
    if (compassOn) {
      compassOn = false;
      window.removeEventListener('deviceorientationabsolute', onOrientation, true);
      window.removeEventListener('deviceorientation', onOrientation, true);
      if (window.AndroidBridge && AndroidBridge.stopCompass) { try { AndroidBridge.stopCompass(); } catch (e) { } }
      renderQibla();
      return;
    }
    if (window.AndroidBridge && AndroidBridge.startCompass) {
      try { AndroidBridge.startCompass(); compassOn = true; renderQibla(); return; } catch (e) { }
    }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (r) {
        if (r === 'granted') startWeb();
        else toast('محتاج إذن البوصلة من الإعدادات.');
      }).catch(function () { toast('محتاج إذن البوصلة من الإعدادات.'); });
      return;
    }
    startWeb();
    function startWeb() {
      compassOn = true;
      window.addEventListener('deviceorientationabsolute', onOrientation, true);
      window.addEventListener('deviceorientation', onOrientation, true);
      renderQibla();
      setTimeout(function () {
        if (heading === null && compassOn) toast('الجهاز مش بيبعت قراءة بوصلة. الاتجاه ظاهر بالدرجات.');
      }, 2500);
    }
  }

  /* ---------- تصدير التقويم ---------- */
  function icsForDays(days) {
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//salat//ar', 'CALSCALE:GREGORIAN'];
    var t = todayParts();
    var base = Date.UTC(t.y, t.m - 1, t.d);
    var o = { lat: settings.lat, lon: settings.lon, method: settings.method, asr: settings.asr };
    function stamp(dt) {
      return dt.getUTCFullYear() + two(dt.getUTCMonth() + 1) + two(dt.getUTCDate()) + 'T' +
        two(dt.getUTCHours()) + two(dt.getUTCMinutes()) + '00Z';
    }
    for (var i = 0; i < days; i++) {
      var dd = new Date(base + i * 86400000);
      var p = partsIn2(dd, settings.tz);
      var tt = timesForDate(p.y, p.m, p.d, o);
      PRAYERS.forEach(function (pr) {
        if (pr.notPrayer) return;
        var at = tt[pr.key];
        if (!at) return;
        var end = new Date(at.getTime() + 10 * 60000);
        lines.push('BEGIN:VEVENT');
        lines.push('UID:salat-' + pr.key + '-' + stamp(at) + '@local');
        lines.push('DTSTAMP:' + stamp(new Date()));
        lines.push('DTSTART:' + stamp(at));
        lines.push('DTEND:' + stamp(end));
        lines.push('SUMMARY:صلاة ' + pr.name);
        lines.push('DESCRIPTION:مواقيت ' + settings.city);
        lines.push('BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:صلاة ' + pr.name, 'END:VALARM');
        lines.push('END:VEVENT');
      });
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  function downloadIcs() {
    var text = icsForDays(30);
    var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'مواقيت-الصلاة.ics';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
    toast('ملف التقويم اتحمّل: افتحه وهيضيف ٣٠ يوم بإشعار لكل صلاة.');
  }

  /* ---------- أدوات ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function showView(name) {
    ['home', 'qibla', 'settings'].forEach(function (v) {
      document.getElementById('view-' + v).classList.toggle('active', v === name);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.nav-item'), function (b) {
      b.classList.toggle('active', b.dataset.view === name);
    });
    if (name === 'qibla') renderQibla();
    if (name === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }

  /* ---------- التشغيل ---------- */
  function init() {
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { });
      });
    }
    load();
    compute();
    renderHome();
    renderSettings();

    document.querySelectorAll('.nav-item').forEach(function (b) {
      b.addEventListener('click', function () { showView(b.dataset.view); });
    });
    document.getElementById('city-btn').addEventListener('click', function () { showView('settings'); });
    document.getElementById('city-select').addEventListener('change', function (e) {
      var c = CITIES.filter(function (x) { return x.n === e.target.value; })[0];
      if (!c) return;
      settings.city = c.n; settings.lat = c.lat; settings.lon = c.lon; settings.custom = false;
      save(); compute(); renderHome(); renderQibla();
      toast('المدينة: ' + c.n);
    });
    document.getElementById('method-select').addEventListener('change', function (e) {
      settings.method = e.target.value; save(); compute(); renderHome(); renderSettings();
    });
    document.getElementById('asr-select').addEventListener('change', function (e) {
      settings.asr = e.target.value; save(); compute(); renderHome();
    });
    document.getElementById('notify-toggle').addEventListener('change', function (e) {
      toggleNotify(e.target.checked);
    });
    document.getElementById('loc-btn').addEventListener('click', useLocation);
    document.getElementById('ics-btn').addEventListener('click', downloadIcs);
    document.getElementById('compass-btn').addEventListener('click', toggleCompass);

    var want = (location.hash || '').replace('#', '');
    if (want === 'qibla' || want === 'settings') showView(want);

    setInterval(function () {
      var t = todayParts();
      if (dayKey(new Date(), settings.tz) !== dayKey(today ? today.dhuhr : new Date(), settings.tz)) {
        compute(); renderHome();
      }
      renderCountdown();
    }, 1000);

    if (window.AndroidBridge && AndroidBridge.saveSettings) {
      try { AndroidBridge.saveSettings(JSON.stringify(settings)); } catch (e) { }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
