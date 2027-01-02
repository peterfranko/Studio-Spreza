/* "Bring the apps into focus": the scroll pulls focus, on a phone and a desktop alike.
   How many apps there are, and which are out, comes from the page: a launch changes no number here. */
(function () {
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var $$ = function (q, r) { return Array.from((r || document).querySelectorAll(q)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };
  var span = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var ease = function (x) { return x * x * (3 - 2 * x); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var put = function (el, name, v) { el.style.setProperty(name, v.toFixed(4)); };
  var root = document.documentElement, reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var forced = /[?&]still/.test(location.search), live = false, held = null; /* checks pin a stop with __fx.hold(k) */

  var a = $(".fx-a"), stage = $(".fx-a-stage"), hero = $(".hero"), slot = $(".fx-slot"), focus = $(".fx-focus"), dock = $(".fx-dock");
  var mark = $(".hero-title .brand-mark"), risers = $$("[data-from]", focus), probe = $(".fx-probe"), sky = $(".fx-sky"), title = $(".fx-title");
  var end = $(".fx-end"), mail = $("a", end), letters = $$(".fx-hey b", end), nav = $(".fx-names"), bar = $(".site-header"), foot = $(".site-footer");
  /* Stops: -1 the newest app in focus, 0 its screens, then the rest in order, and the wheel. */
  var LAST = +a.dataset.last, END = LAST + 2, TITLE = title ? +title.dataset.at : 1e9;
  var touch = window.matchMedia("(hover: none)").matches, STEP = touch ? 0.52 : 0.3; /* screens of scroll per stop. On touch, further than a thumb travels, so a hard flick moves one scene too. */
  var at = function (q) { return $$(q, a).map(function (el) { return { el: el, at: +el.dataset.at }; }); }, lines = at(".fx-line"), shows = at(".fx-show");
  var discs = $$(".fx-disc", sky), orbs = $$(".fx-orb", sky).map(function (el, n) {
    var d = el.dataset;
    return { el: el, at: +d.at, slot: +d.slot, hue: +d.hue, live: "live" in d, lead: "lead" in d, lure: 0, peek: 0, over: false, disc: discs[n], pic: $(".fx-pic", el) };
  });
  var names = $$("a", nav || root).slice(0, nav ? undefined : 0).map(function (el) { return { el: el, orb: orbs.filter(function (o) { return o.hue === +el.dataset.hue; })[0] }; });
  /* Where each shape waits: under the title, then as the next one up. */
  var WIDE = [[0.15, 0.36, 0.15, 0.36], [0.82, 0.28, 0.83, 0.26], [0.15, 0.74, 0.13, 0.8], [0.85, 0.68, 0.9, 0.84], [0.3, 0.2, 0.25, 0.22], [0.72, 0.88, 0.78, 0.86], [0.3, 0.9, 0.18, 0.85]];
  var TALL = [[0.2, 0.18, 0.2, 0.18], [0.8, 0.17, 0.84, 0.165], [0.17, 0.79, 0.2, 0.87], [0.8, 0.8, 0.88, 0.86], [0.5, 0.155, 0.13, 0.165], [0.57, 0.9, 0.8, 0.86], [0.44, 0.86, 0.2, 0.86]];
  var W = 0, H = 0, V = 0, S = 0, R = 0, YA = 0, FX = 0, FY = 0, low = 0, headH = 0, footH = 0, from = null, D = {}, L = {};
  var mx = 0, my = 0, tx = 0, ty = 0, spin = 0, wind = 0, blown = false, drawn = 0, p = 0, was = null, cut = true, tall = false;
  var head = $(".fx-head", focus), badge = focus.lastElementChild, sub = $(".hero-subtitle", hero), deep = 0, half = 0, crowded = "", seen = -1, aim = -1, moved = 0, rush = 0;

  /* ---- Scroll: every scene is a stop ----
     The picture stays locked to the scroll. When a scroll ends between two pinned scenes the page
     glides on to the one the reader was heading for: one nudge, one scene, and nothing rests half in focus. Any wheel, touch or key takes over at once. */
  var stops = [], marks = [], glide = null, armed = 0, touching = false, way = 1, lastY = window.scrollY, ends = "onscrollend" in window, past = false;
  var KX = 0, KY = 0, SILL = 0, rise = 0, hint = 0, eye = window.visualViewport;
  function zoomed() { return !!eye && eye.scale > 1.02; } /* pinched in, the page is theirs to pan: nothing here snaps, glides or jumps */
  function layoutTop() { return zoomed() ? eye.pageTop - eye.offsetTop : window.scrollY; } /* Safari counts panning inside a zoom as scrolling. The scene must not. */
  function jump(y) { window.scrollTo({ top: y, behavior: "instant" }); }
  function go(y) { glide = { y: window.scrollY, to: y, v: glide ? glide.v : 0, t: performance.now() }; }
  function under(y) { var n = 0; while (n + 1 < stops.length && stops[n + 1] <= y) n++; return n; }
  /* A phone's toolbar gives the page two ends, about 40px apart. The last stop waits at the nearer one, which a flick can land on
     whatever the toolbar does on the way, and moves to the page's own end once the reader has pulled past it. Left where it was,
     Safari yanked the page back down after every bounce, with the footer's links under the toolbar. */
  function seat(fresh) {
    var n = stops.length - 1, y = window.scrollY, was = past; if (!marks[n] || zoomed()) return;
    past = y > stops[n] + 1 || (past && y > (stops[n] + stops[n - 1]) / 2);
    if (fresh || past !== was) marks[n].style.top = (past ? a.offsetHeight - 1 : stops[n]).toFixed(1) + "px";
  }
  function settle() {
    var y = window.scrollY, n = under(y + 0.5), lo = stops[n], hi = stops[n + 1];
    if (!live || touch || zoomed() || held !== null || hi === undefined || y - lo < 1.5) return;
    var nudge = Math.min(44, (hi - lo) * 0.12);
    go(way > 0 ? (y - lo > nudge ? hi : lo) : hi - y > nudge ? lo : hi);
  }
  function ride(now) { /* a critically damped spring: soft start, no overshoot */
    var w = 12, dt = Math.min(0.05, (now - glide.t) / 1000), d = glide.y - glide.to, j = glide.v + w * d, e = Math.exp(-w * dt);
    glide.t = now; glide.y = glide.to + (d + j * dt) * e; glide.v = (glide.v - w * j * dt) * e;
    if (Math.abs(glide.y - glide.to) < 0.5 && Math.abs(glide.v) < 12) { jump(glide.to); glide = null; } else jump(glide.y);
  }
  function follow(pace, hurry) { /* smooths a wheel's jumps, and lets a hard flick show what it passes */
    var v = null, last = 0;
    return function (goal, now, slow) {
      var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(last, now);
      if (v === null || cut) v = goal;
      var gap = goal - v, most = ((slow || pace) + hurry * Math.abs(gap)) * dt;
      v += Math.max(-most, Math.min(most, gap * (1 - Math.exp(-dt / 0.05))));
      return Math.abs(goal - v) < 0.0004 ? (v = goal) : v;
    };
  }
  var seeA = follow(2.4, 0), seeB = follow(3.2, 0.5);

  function measure() {
    headH = bar.offsetHeight; footH = foot.offsetHeight; root.style.setProperty("--foot", footH + "px");
    W = stage.clientWidth; H = probe.offsetHeight; V = V || Math.max(H, innerHeight); YA = H * (touch ? 1 : 0.8);
    a.style.setProperty("--travel", (YA + (END + 1) * STEP * H).toFixed(1) + "px");
    stops = [0, YA]; for (var k = 0; k <= LAST; k++) stops.push(YA + (k + 1) * STEP * H); stops.push(YA + (END + 1) * STEP * H);
    if (touch) stops.forEach(function (v, n) { /* a flick would coast past several scenes, so on touch the browser's own snapping stops at every one */
      var m = marks[n] || (marks[n] = a.appendChild(document.createElement("i"))); m.className = "fx-mark"; m.style.top = v.toFixed(1) + "px";
    });
    seat(true);
    stage.style.setProperty("--out", 0);
    var w = mark.clientWidth || mark.getBoundingClientRect().width, s = stage.getBoundingClientRect();
    var spot = function (el) { var r = el.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, s: r.width }; };
    var mid = { x: s.width / 2, y: parseFloat(getComputedStyle(hero).paddingTop) + w * 0.3513 };
    L = spot(slot); D = spot(dock);
    if (!from) { /* the lead starts as its own blob in the hero's glow */
      var blob = $('.hero-medley [data-app="' + a.id + '"]'); from = [0.161, 0.38];
      if (blob) { blob.style.animation = "none"; var r = spot(blob); blob.style.animation = ""; from = [(r.x - mid.x) / w, (r.y - mid.y) / w]; }
    }
    KX = mid.x + w * from[0] - L.x; KY = mid.y + w * from[1] - L.y;
    SILL = Math.max(H + L.s * 0.04, $(".hero-subtitle", hero).getBoundingClientRect().bottom - s.top + 20 + L.s * 0.4) - L.y; /* half risen, but never into the tagline */
    stage.style.setProperty("--kx", KX.toFixed(1) + "px"); stage.style.setProperty("--ky", KY.toFixed(1) + "px");
    tall = W < H;
    S = Math.min(W * 0.62, H * 0.36); FX = W / 2; FY = H * (tall ? 0.385 : 0.37);
    orbs.forEach(function (o) {
      o.pos = (tall ? TALL : WIDE)[o.slot]; o.dir = o.pos[2] < 0.5 ? -1 : 1;
    });
    sky.style.setProperty("--s", S.toFixed(1) + "px");
    a.style.setProperty("--ty", (FY + S / 2 + H * 0.05).toFixed(1) + "px");
    low = FY + S / 2 + H * 0.05 + Math.max.apply(null, lines.map(function (l) { return l.el.offsetHeight; }).concat(0));
    deep = Math.max(low, badge.offsetTop + badge.offsetHeight, sub.getBoundingClientRect().bottom - s.top); /* how far down any scene's words reach */
    if (!tall) { /* a wide window's icons wait beside the words as well as below: where the widest and the lowest of them end */
      low = half = 0;
      lines.forEach(function (l) {
        var say = $(".fx-say", l.el), r = document.createRange(); r.selectNodeContents(say);
        half = Math.max(half, r.getBoundingClientRect().width / 2); low = Math.max(low, FY + S / 2 + H * 0.05 + say.offsetTop + say.offsetHeight);
      });
    }
  }
  function ink() { /* one colour wheel runs through all three letters, centred where the petals turn */
    if (live) { R = Math.min((H - headH - footH) * 0.92, W * 0.95) / 3.44; [end, sky].forEach(function (el) { el.style.setProperty("--hey", (R * 1.06).toFixed(1) + "px"); }); }
    letters.forEach(function (l) {
      l.style.setProperty("--x", (mail.offsetWidth / 2 - l.offsetLeft).toFixed(1) + "px");
      l.style.setProperty("--y", (mail.offsetHeight / 2 - l.offsetTop).toFixed(1) + "px");
    });
  }
  function render(now) {
    var y = layoutTop() - a.offsetTop, t = now / 1000, dt = Math.min(0.05, Math.max(0, now - drawn) / 1000);
    var raw = Math.max(-1, Math.min(END, (y - YA) / (STEP * H) - 1)), soft = false;
    if (Math.abs(raw - aim) > 0.01) moved = now; aim = raw;
    /* Further than one gesture goes (the End key, the scrollbar, a tap on an iPhone's clock): soften and refocus there, as leap() does,
       instead of replaying every scene on the way. A scrollbar still on the move after half a second carries the scenes with it. */
    if (!rush && !cut && !glide && held === null && Math.abs(raw - seen) > 1.6) { rush = now; root.classList.add("fx-leap"); }
    if (rush) {
      soft = now - rush < 180 || (now - moved < 50 && now - rush < 500);
      if (!soft) { cut = true; root.classList.remove("fx-leap"); if (now - moved > 150) rush = 0; }
    }
    var pos = held !== null ? held : soft ? seen : seeB(cut || p > 0.97 ? raw : -1, now, raw > LAST ? 1.8 : 0);
    p = held !== null ? 1 : soft ? p : seeA(pos > -0.97 ? 1 : clamp(y / YA), now); cut = false; seen = pos;
    var whole = Math.min(LAST, Math.floor(pos)), q = whole === LAST ? LAST : whole + ease(pos - whole);

    /* The newest app comes into focus out of the hero. Once the wordmark is written its icon waits at the bottom edge, soft and
       half risen: the invitation to scroll. Whoever scrolls sooner sees it sharpen out of the hero's glow instead. */
    if (now > 2400 && p < 0.002) rise = 1;
    hint += (rise - hint) * (1 - Math.exp(-dt / 0.45));
    var k = ease(span(p, 0.02, 0.76)), sill = (1 - ease(span(p, 0, 0.6))) * (SILL + L.s * 0.6 * (1 - hint) + Math.sin(t * 0.9) * 5);
    var tuck = ease(clamp(q + 1)), left = clamp(q), keep = 1 - ease(span(q + 1, 0.05, 0.5));
    put(stage, "--k", k); put(stage, "--soft", rise ? 0.16 : 1); put(stage, "--keep", keep);
    put(stage, "--ko", Math.max(span(p, 0, 0.1), hint * 0.9) * (1 - span(left, 0.05, 0.55)));
    put(stage, "--out", ease(span(p, 0.01, 0.55)));
    stage.style.setProperty("--dtx", (tuck * (D.x - L.x) - rise * (1 - k) * KX).toFixed(1) + "px");
    stage.style.setProperty("--dty", (tuck * (D.y - L.y) - left * H * 0.12 + rise * (sill - (1 - k) * KY)).toFixed(1) + "px");
    put(stage, "--dts", mix(1, D.s / L.s, tuck));
    risers.forEach(function (el) { var f = el.dataset.from * 1.08; put(el, "--o", ease(span(p, f, f + 0.22)) * keep); });
    focus.classList.toggle("is-live", p > 0.75 && q < -0.5);
    hero.classList.toggle("fx-idle", p > 0.55);
    if (q === -1 && was === -1) return;
    was = q;

    var g = ease(span(pos, LAST + 0.1, LAST + 1.8)), e = ease(span(pos, LAST + 1.15, LAST + 1.9)), seg = Math.PI * 2 / orbs.length, showing = 0;
    V += (Math.max(H, innerHeight) - V) * 0.08; /* a phone's toolbar folds away: glide, never jump */
    mx += (tx - mx) * 0.06; my += (ty - my) * 0.06;
    wind += ((blown ? 1 : 0) - wind) * (1 - Math.exp(-dt / 0.2)); spin += dt * wind * 0.8;
    if (!blown) spin += (Math.ceil(spin / seg - 0.1) * seg - spin) * (1 - Math.exp(-dt * 1.8)) * (1 - wind); /* it turns when stirred, then clicks to rest so its names hold still */
    var sway = spin + 0.03 * Math.sin(t * 0.4), cx = W / 2 + mx * g * 7, cy = stage.clientHeight - V + headH + (V - headH - footH) / 2 + my * g * 7; /* where the page comes to rest. Never measured off the scroll: that lands a frame late, and the wheel shakes in every bounce. */
    sky.classList.toggle("is-wheel", g > 0.95);
    end.classList.toggle("is-live", e > 0.6); if (nav) nav.classList.toggle("is-live", e > 0.6);
    if (e > 0.45) end.classList.add("is-here"); else if (e < 0.05) end.classList.remove("is-here");
    put(end, "--wind", wind); put(end, "--spin", sway);
    [end, sky].forEach(function (el) { put(el, "--e", e); el.style.setProperty("--cy", cy.toFixed(1) + "px"); });
    if (title) put(title, "--o", 1 - ease(span(Math.abs(q - TITLE), 0.12, 0.55)));
    shows.forEach(function (s) {
      var u = q - s.at, o = (1 - ease(span(Math.abs(u), 0.08, 0.7))) * (s.at === LAST ? 1 - span(g, 0, 0.3) : 1), off = Math.abs(u) > 1.3 || g > 0.5;
      if (off !== s.off) { s.off = off; s.el.classList.toggle("is-off", off); if (!off) $$(".work-gallery", s.el).forEach(function (el) { el.dispatchEvent(new Event("scroll")); }); }
      put(s.el, "--o", o); put(s.el, "--u", Math.max(-1, Math.min(1, u))); s.el.classList.toggle("is-on", o > 0.6);
      showing = Math.max(showing, o);
    });

    /* A phone has only its corners to spare: around a caption the waiting icons shrink, so none touch. */
    var snug = tall ? ease(span(Math.abs(q - TITLE), 0, 1)) : 0, room = mix(0.86, 2, snug), fall = mix(1, 0.75, snug);
    orbs.forEach(function (o) {
      var u = Math.min(o.live ? 2 : 1, q - o.at), far = Math.max(0, -u), x, y, k, alpha, hold = 0, mine = o.at + (o.live ? 1 : 0) === LAST;
      if (u <= 0) {
        var back = o.slot ? Math.sqrt(span(far, 1, o.slot + 1)) : 0, come = ease(clamp(1 - far));
        k = 1 / (1 + room * Math.pow(far, fall));
        var r = S * k / 2, away = mix(o.pos[2], o.pos[0], back) * W, hang = mix(o.pos[3], o.pos[1], back) * V;
        var near = tall ? 1 : span(half + r + 16 - Math.abs(away - FX), 0, 16); /* one that stands under the words keeps below them. One out to the side hangs where it likes. */
        x = mix(away, FX, come);
        y = mix(o.pos[3] > 0.5 ? Math.min(mix(hang, Math.max(hang, low + r + (tall ? 10 : 16)), near), V - r * 1.12 - 6) : Math.max(hang, 60 + r), FY, come);
        alpha = ease(span(q, 0, 0.8)) * (1 - showing) * (o.live ? 1 : ease(span(q, TITLE - 0.9 + o.slot * 0.03, TITLE - 0.3 + o.slot * 0.03)));
        y += (1 - alpha) * H * 0.1;
      } else if (o.live) { /* its screens come up: the icon steps aside to head them, then leaves with them */
        hold = ease(clamp(u)); x = mix(FX, D.x, hold); y = mix(FY, D.y, hold) - clamp(u - 1) * H * 0.12; k = mix(1, D.s / S, hold);
        alpha = o.lead ? 0 : 1 - span(u - 1, 0.05, 0.55);
      } else {
        var pass = Math.pow(u, 1.5);
        x = FX + o.dir * pass * (W * 0.5 + S * 0.8); y = FY + pass * H * 0.18; k = 1 + 1.7 * u; alpha = 1 - span(u, 0.45, 0.92);
      }
      /* Drift and lean. The nearer it is, the more it moves. */
      x += (Math.sin(t * (0.34 + o.hue * 0.031) + o.hue * 1.9) * S * 0.035 - mx * 34) * k * (1 - hold);
      y += (Math.cos(t * (0.29 + o.hue * 0.027) + o.hue * 2.3) * S * 0.04 - my * 24) * k * (1 - hold);
      o.lure += ((o.over && u < -0.5 && g === 0 ? 1 : 0) - o.lure) * 0.12; /* pointing at one draws it nearer */
      o.peek += ((o.over && g > 0.95 ? 1 : 0) - o.peek) * 0.16; /* and in the wheel, brings the icon out of its colour */
      k *= 1 + 0.12 * o.lure;
      var petal = 0, turn = o.hue * seg - Math.PI / 2 + sway - (1 - g) * 0.7;
      if (g > 0) {
        /* Everything passed comes back as colour, each down its own ray, and closes into the wheel. */
        var reach = R * (mine ? 1 : mix(2.9, 1, g)) * (1 + 0.07 * wind), on = mine ? g : 1;
        x = mix(x, cx + Math.cos(turn) * reach, on); y = mix(y, cy + Math.sin(turn) * reach, on);
        k = mix(mine ? k : 0.7, (R * 1.36 * Math.sqrt(8 / orbs.length)) / S, g) * (1 + g * 0.06 * Math.sin(t * 0.8 - o.hue * 0.785));
        petal = mine ? ease(span(g, 0.08, 0.5)) : 1; alpha = mine ? 1 : span(g, 0.05, 0.4);
      }
      o.turn = turn;
      /* Two layers: a petal is colour, blended with its neighbours, and the icon sits clear above it. Pointed at, the petal holds still and only the icon steps out. */
      var place = "translate(" + x.toFixed(2) + "px," + y.toFixed(2) + "px) scale(" + k.toFixed(4) + ")", step = 0.46 * R * o.peek / k;
      o.el.style.transform = o.disc.style.transform = place;
      o.el.style.opacity = (alpha * Math.max(1 - petal, o.peek)).toFixed(3); o.el.style.visibility = alpha < 0.004 ? "hidden" : "";
      o.el.style.zIndex = Math.round(20 + u * 2 + o.peek * 20); o.el.classList.toggle("is-ahead", u < -0.5 && alpha > 0.5);
      o.disc.style.opacity = (alpha * petal * 0.8 * (1 - 0.5 * o.peek)).toFixed(3); o.disc.style.visibility = alpha * petal < 0.004 ? "hidden" : "";
      o.pic.style.transform = petal ? "translate(" + (Math.cos(turn) * step).toFixed(2) + "px," + (Math.sin(turn) * step).toFixed(2) + "px) scale(" + mix(1, 0.44 + 0.1 * o.peek, petal).toFixed(4) + ")" : "";
    });
    names.forEach(function (n) {
      n.el.style.transform = "translate(" + (cx + Math.cos(n.orb.turn) * R * 1.36).toFixed(1) + "px," + (cy + Math.sin(n.orb.turn) * R * 1.36).toFixed(1) + "px) translate(-50%,-50%)";
      n.el.style.opacity = (e * (1 - n.orb.peek)).toFixed(3);
    });
    lines.forEach(function (l) {
      var u = q - l.at, o = g > 0 && l.at === LAST ? 1 - span(g, 0, 0.22) : 1 - ease(span(Math.abs(u), 0.12, 0.5));
      put(l.el, "--o", o); put(l.el, "--u", Math.max(-1, Math.min(1, u))); put(l.el, "--dash", clamp((-u - 0.02) / 0.42));
      l.el.classList.toggle("is-on", o > 0.6);
    });
  }

  function draw(now) { if (live) { render(now); drawn = now; } }
  function layout() {
    var on = live, w = W, h = H, y = layoutTop(), n = under(y), hi = stops[n + 1];
    var place = on && stops.length ? n + (hi ? (y - stops[n]) / (hi - stops[n]) : 0) : null;
    /* Safari can run this before focus.css lands. Unmeasured, every scene sits at 0, and the page would then open on its last one. */
    var top = window.scrollY, size = [root.clientWidth, probe.offsetHeight, head.offsetHeight].join();
    live = !(reduce.matches || forced || probe.offsetHeight < 480 || size === crowded); /* the probe and not innerHeight, which shrinks in a zoom */
    root.classList.toggle("fx-live", live);
    if (live) measure();
    if (live && deep > H - 8) { /* enlarged text outgrew a scene, and a pinned scene cannot be scrolled: the page lies flat */
      crowded = size; live = false; on = true; root.classList.remove("fx-live"); if (window.scrollY !== top) jump(top);
    }
    if (!live) {
      if (on) $$("[style]", focus).concat(stage).forEach(function (el) { ["--k", "--ko", "--out", "--o", "--keep", "--dtx", "--dty", "--dts"].forEach(function (v) { el.style.removeProperty(v); }); });
      orbs.forEach(function (o) { [o.el, o.pic].forEach(function (el) { ["transform", "opacity", "visibility", "zIndex"].forEach(function (v) { el.style[v] = ""; }); }); });
      names.forEach(function (n) { n.el.style.transform = n.el.style.opacity = ""; }); lines.forEach(function (l) { l.el.style.removeProperty("--dash"); });
      hero.classList.remove("fx-idle"); end.style.removeProperty("--hey"); return ink();
    }
    ink(); was = null;
    if (place !== null && (W !== w || H !== h)) { /* a resize or a turn of the phone keeps the scene */
      n = Math.min(stops.length - 1, Math.floor(place)); hi = stops[n + 1]; glide = null; cut = true;
      jump(stops[n] + (hi ? (place - n) * (hi - stops[n]) : 0));
    }
    draw(performance.now());
  }

  /* ---- Input ---- */
  window.addEventListener("scroll", function () {
    var y = window.scrollY, now = performance.now();
    if (!glide && Math.abs(y - lastY) > 0.5) way = y > lastY ? 1 : -1;
    seat(); lastY = y; if (!glide) armed = ends ? 0 : now + 140;
    if (now - drawn > 60) draw(now);
  }, { passive: true });
  window.addEventListener("scrollend", function () { if (!glide) armed = performance.now() + 30; });
  function take() { glide = null; armed = performance.now() + 260; }
  if (eye) eye.addEventListener("resize", function () { if (!zoomed()) armed = performance.now() + 200; }); /* back at full size, it finds its scene again */
  /* A wheel or a trackpad: one notch, or one flick, is one scene. A trackpad coasts for a second or two after the fingers lift, so
     a gesture that has moved the page is spent. It counts again when it starts afresh (a pause, a turn, or a push harder than the
     coast it interrupts) or when it is still being driven steadily once the page has arrived. */
  var g = { t: -1e4, moved: -1e4 };
  function gesture(now, dir, pull) { g = { t: now, dir: dir, x: 0, y: 0, pull: pull || 0, back: 0, quick: 0, top: 0, low: 0, past: [], side: false, spent: false, moved: g.moved, went: g.went }; }
  window.addEventListener("wheel", function (ev) {
    if (ev.ctrlKey || ev.defaultPrevented || zoomed()) return;
    var unit = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? H : 1, dy = ev.deltaY * unit, size = Math.abs(dy), dir = dy < 0 ? -1 : 1, now = ev.timeStamp;
    if (touch || !live || !ev.cancelable) { if (dy) way = dir; return take(); }
    if (now - g.t > 140) gesture(now, dir, now - g.t < 500 && !g.spent && dir === g.dir ? g.pull : 0);
    var pace = size / Math.max(1, (now - g.t) / 16); /* a busy browser rolls several events into one, so judge the speed and not the size */
    g.t = now; g.x += Math.abs(ev.deltaX * unit); g.y += size;
    if (g.side || (!g.spent && g.x > 3 && g.x > g.y)) { g.side = true; return; } /* sideways belongs to the shelf */
    var y = glide ? glide.to : window.scrollY, n = under(y + 2), to = dir > 0 ? stops[n + 1] : y - stops[n] > 2 ? stops[n] : stops[n - 1];
    if (to === undefined && !glide) return; /* either end of the page keeps the browser's own bounce */
    ev.preventDefault();
    if (dir === g.dir) g.back = 0; else if ((g.back += size) < 8) return; else gesture(now, dir);
    g.quick += (pace - g.quick) * 0.45;
    if (g.quick < g.top && g.quick > g.low * 1.7 + 4 && now - g.moved > 250) { gesture(now, dir); g.quick = pace; }
    if (g.quick >= g.top) g.top = g.low = g.quick; else g.low = Math.min(g.low, g.quick);
    g.past.push([now, g.quick]); while (g.past[0][0] < now - 160) g.past.shift();
    var coasting = pace < 5 || g.quick < g.past[0][1] * 0.88;
    if (g.spent) { if (now - g.moved < 650 || coasting) g.since = now; if (now - g.since < 200) return; }
    else { g.pull = now - g.moved < 260 && dir === g.went ? 0 : g.pull + size; if (g.pull < 4) return; }
    if (to === undefined) return;
    g.spent = true; g.moved = g.since = now; g.went = way = dir; go(to);
  }, { passive: false });
  ["touchstart", "touchend", "touchcancel"].forEach(function (n) {
    window.addEventListener(n, function (ev) { touching = ev.touches.length > 0; take(); }, { passive: true });
  });
  window.addEventListener("keydown", function (ev) { /* on a pinned scene, one press is one app */
    var fwd = ev.key === "ArrowDown" || ev.key === "PageDown" || (ev.key === " " && !ev.shiftKey), back = ev.key === "ArrowUp" || ev.key === "PageUp" || (ev.key === " " && ev.shiftKey);
    if (!live || zoomed() || ev.metaKey || ev.ctrlKey || ev.altKey || ev.defaultPrevented) return;
    if (!(fwd || back)) { if (ev.key === "Home" || ev.key === "End") glide = null; return; }
    if (ev.target.closest && ev.target.closest(ev.key === " " ? "button, input, select, textarea, [role=tab]" : "input, select, textarea, [role=tab]")) return;
    var y = glide ? glide.to : window.scrollY, n = under(y + 2), to = fwd ? stops[n + 1] : y - stops[n] > 2 ? stops[n] : n ? stops[n - 1] : undefined;
    if (to !== undefined) { ev.preventDefault(); go(to); } else glide = null;
  });
  window.addEventListener("pointermove", function (ev) {
    if (ev.pointerType === "touch") return;
    tx = (ev.clientX / innerWidth) * 2 - 1; ty = (ev.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  mail.addEventListener("pointerenter", function (ev) { blown = ev.pointerType === "mouse"; });
  mail.addEventListener("pointerleave", function () { blown = false; });

  /* Shortcuts: a waiting shape, a petal or its name, a tab press, or arriving at #an-app. */
  function toStop(k) { return YA + (k + 1) * STEP * H; }
  function leap(y) { /* far away, the page softens and refocuses there instead of racing past everything */
    if (Math.abs(y - window.scrollY) < H * 0.9) return go(y);
    glide = null; root.classList.add("fx-leap");
    setTimeout(function () { jump(y); cut = true; draw(performance.now()); root.classList.remove("fx-leap"); }, 200);
  }
  function stopOf(id) { var l = lines.filter(function (l) { return id && l.el.id === id; })[0]; return l ? toStop(l.at) : id && id === a.id ? YA : null; }
  function visit(id, ev) { if (!live || stopOf(id) === null) return; if (ev) ev.preventDefault(); history.pushState(null, "", "#" + id); leap(stopOf(id)); }
  orbs.forEach(function (o) {
    var id = o.lead ? a.id : o.live ? o.el.dataset.k : null, tapped = -1e4, wheel = function () { return sky.classList.contains("is-wheel"); };
    function open() { if (wheel()) { if (id) visit(id); else leap(toStop(o.at)); } else if (o.el.classList.contains("is-ahead")) go(toStop(o.at)); }
    o.el.addEventListener("pointerenter", function (ev) { if (ev.pointerType !== "touch") o.over = true; });
    o.el.addEventListener("pointerleave", function (ev) { if (ev.pointerType !== "touch") o.over = false; });
    /* iPhone Safari drops the click of a tap that makes something appear, so a finger's lift is what counts: the icon shows, then the page goes there. */
    o.el.addEventListener("pointerup", function (ev) {
      if (ev.pointerType !== "touch") return;
      tapped = performance.now(); if (!wheel()) return open();
      o.over = true; setTimeout(open, 260); setTimeout(function () { o.over = false; }, 700);
    });
    o.el.addEventListener("click", function () { if (performance.now() - tapped > 900) open(); });
  });
  names.forEach(function (n) {
    ["pointerenter", "focus"].forEach(function (k) { n.el.addEventListener(k, function (ev) { if (ev.pointerType !== "touch") n.orb.over = true; }); });
    ["pointerleave", "blur"].forEach(function (k) { n.el.addEventListener(k, function () { n.orb.over = false; }); });
    n.el.addEventListener("click", function (ev) { visit(n.el.hash.slice(1), ev); });
  });
  a.addEventListener("focusin", function (ev) { /* tabbing to something the scroll has not reached brings it in */
    var el = ev.target, h = el.closest("[data-at]"), k = h ? +h.dataset.at : end.contains(el) || (nav && nav.contains(el)) ? END : focus.contains(el) ? -1 : null;
    if (live && k !== null && el.matches(":focus-visible") && Math.abs(toStop(k) - window.scrollY) > 2) requestAnimationFrame(function () { leap(toStop(k)); });
  });
  function arrive() { var y = stopOf(location.hash.slice(1)); if (live && y !== null) { glide = null; cut = true; jump(y); } }
  window.addEventListener("hashchange", arrive);
  function afresh() { crowded = ""; layout(); }
  window.addEventListener("load", function () { afresh(); arrive(); });
  window.addEventListener("resize", layout);
  reduce.addEventListener("change", layout);
  layout();
  if (document.fonts) document.fonts.ready.then(afresh);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(head); /* Safari's text-only zoom resizes the words and not the window */
  (function loop(now) {
    now = now || performance.now();
    if (touch) root.classList.toggle("fx-snap", live && !glide && held === null && !zoomed());
    if (glide) ride(now); else if (armed && now > armed && !touching) { armed = 0; settle(); }
    draw(now); requestAnimationFrame(loop);
  })();
  window.__fx = {
    hold: function (k) { held = k; glide = null; if (k !== null) jump(toStop(k)); V = Math.max(H, innerHeight); draw(performance.now()); },
    draw: draw, go: go, LAST: LAST, END: END,
    state: function () { return { y: Math.round(window.scrollY), stops: stops.map(Math.round), glide: !!glide, room: Math.round(H - deep), max: root.scrollHeight - innerHeight, R: R, head: headH, foot: footH }; }
  };
})();
