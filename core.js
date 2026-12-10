/*
  © 2026 مصطفي هاني شردي (Mustafa Hany Sherdy) — كل الحقوق محفوظة.
  هذا الملف مِلك صاحبه، ومحمي بملف LICENSE في جذر المستودع.
*/
/* نواة الحساب الفلكي — تستخدمها التطبيق والموقع، وبتتختبر لوحدها */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SalatCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KAABA = { lat: 21.4225, lon: 39.8262 };
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;

  var METHODS = {
    egypt:   { label: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    mwl:     { label: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    umm:     { label: 'أم القرى (مكة المكرمة)', fajr: 18.5, isha: 0, ishaMinutes: 90 },
    karachi: { label: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
    isna:    { label: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 }
  };

  function fixAngle(a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }
  function fixHour(a) { a = a - 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  /* ميل الشمس ومعادلة الزمن (بالساعات) */
  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * Math.sin(g * D2R) + 0.020 * Math.sin(2 * g * D2R));
    var e = 23.439 - 0.00000036 * D;
    var RA = Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D / 15;
    var decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
    var eqt = q / 15 - fixHour(RA);
    return { decl: decl, eqt: eqt };
  }

  /* زاوية الساعة بالساعات؛ angle سالب = تحت الأفق. null لو الشمس ما بتوصلش الزاوية */
  function hourAngle(angle, lat, decl, dir) {
    var cosH = (Math.sin(-angle * D2R) - Math.sin(lat * D2R) * Math.sin(decl * D2R)) /
      (Math.cos(lat * D2R) * Math.cos(decl * D2R));
    if (cosH > 1 || cosH < -1) return null;
    var H = Math.acos(cosH) * R2D / 15;
    return dir > 0 ? H : -H;
  }

  /* ترجع كائنات Date (لحظات UTC) لمواقيت يوم محلي واحد.
     الحساب بيتكرر على لحظة كل وقت نفسه، فالفرق عن الحسابات المرجعية أقل من دقيقة. */
  function timesForDate(y, m, d, opts) {
    var lat = opts.lat, lon = opts.lon;
    var method = METHODS[opts.method] || METHODS.egypt;
    var shadow = opts.asr === 'hanafi' ? 2 : 1;
    var jdBase = julian(y, m, d);

    function dhuhrAt(jd) { return 720 - 4 * lon - 60 * sunPosition(jd).eqt; }
    function declAt(jd) { return sunPosition(jd).decl; }

    var dhuhrMin = dhuhrAt(jdBase - lon / 360);
    for (var i = 0; i < 2; i++) dhuhrMin = dhuhrAt(jdBase + dhuhrMin / 1440);

    /* s = -1 قبل الظهر، +1 بعده. angleForDecl ترجع زاوية الانخفاض */
    function eventMin(s, angleForDecl) {
      var off = 60;
      for (var k = 0; k < 4; k++) {
        var jdT = jdBase + (dhuhrMin + s * off) / 1440;
        var decl = declAt(jdT);
        var h = hourAngle(angleForDecl(decl), lat, decl, 1);
        if (h === null) return null;
        off = h * 60;
      }
      return dhuhrMin + s * off;
    }

    /* أوقات بداية الصلاة بتتقرب لفوق (عشان ما نصليش قبل الوقت)،
       والشروق بيتقرب لتحت لأنه نهاية وقت الفجر. */
    function toDate(min, isEnd) {
      if (min === null || min === undefined) return null;
      var ms = min * 60000;
      var fixed = isEnd ? Math.floor(ms / 60000) * 60000 : Math.ceil(ms / 60000) * 60000;
      return new Date(Date.UTC(y, m - 1, d) + fixed);
    }

    function constAngle(a) { return function () { return a; }; }
    function asrAngle(decl) {
      return -(Math.atan(1 / (shadow + Math.tan(Math.abs(lat - decl) * D2R))) * R2D);
    }

    var sunriseMin = eventMin(-1, constAngle(0.833));
    var maghribMin = eventMin(1, constAngle(0.833));
    var fajrMin = eventMin(-1, constAngle(method.fajr));
    var asrMin = eventMin(1, asrAngle);
    var ishaMin;
    if (method.ishaMinutes) {
      ishaMin = maghribMin === null ? null : maghribMin + method.ishaMinutes;
    } else {
      ishaMin = eventMin(1, constAngle(method.isha));
    }
    /* احتياطي لخطوط العرض العالية لو الشمس ما وصلتش الزاوية */
    if (fajrMin === null && sunriseMin !== null) fajrMin = sunriseMin - 90;
    if (ishaMin === null && maghribMin !== null) ishaMin = maghribMin + 90;

    return {
      fajr: toDate(fajrMin),
      sunrise: toDate(sunriseMin, true),
      dhuhr: toDate(dhuhrMin),
      asr: toDate(asrMin),
      maghrib: toDate(maghribMin),
      isha: toDate(ishaMin)
    };
  }

  function qiblaBearing(lat, lon) {
    var p1 = lat * D2R, p2 = KAABA.lat * D2R, dl = (KAABA.lon - lon) * D2R;
    var y = Math.sin(dl);
    var x = Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl);
    return (Math.atan2(y, x) * R2D + 360) % 360;
  }

  function distanceToKaaba(lat, lon) {
    var R = 6371, p1 = lat * D2R, p2 = KAABA.lat * D2R;
    var dp = (KAABA.lat - lat) * D2R, dl = (KAABA.lon - lon) * D2R;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return Math.round(2 * R * Math.asin(Math.sqrt(a)));
  }

  /* تقويم هجري حسابي (خوارزمية كويتية) — احتياطي لو Intl مش متاح */
  function toHijri(gy, gm, gd) {
    var jd;
    if (gy > 1582 || (gy === 1582 && (gm > 10 || (gm === 10 && gd > 14)))) {
      jd = Math.floor((1461 * (gy + 4800 + Math.floor((gm - 14) / 12))) / 4) +
        Math.floor((367 * (gm - 2 - 12 * Math.floor((gm - 14) / 12))) / 12) -
        Math.floor((3 * Math.floor((gy + 4900 + Math.floor((gm - 14) / 12)) / 100)) / 4) + gd - 32075;
    } else {
      jd = 367 * gy - Math.floor((7 * (gy + 5001 + Math.floor((gm - 9) / 7))) / 4) +
        Math.floor((275 * gm) / 9) + gd + 1729777;
    }
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
      Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var m = Math.floor((24 * l) / 709);
    var d = l - Math.floor((709 * m) / 24);
    var y = 30 * n + j - 30;
    return { y: y, m: m, d: d };
  }

  return {
    METHODS: METHODS,
    KAABA: KAABA,
    timesForDate: timesForDate,
    qiblaBearing: qiblaBearing,
    distanceToKaaba: distanceToKaaba,
    toHijri: toHijri,
    sunPosition: sunPosition,
    julian: julian
  };
});
