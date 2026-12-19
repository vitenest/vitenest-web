/*
 * ViteNest ad loader. Paste on any website registered in the ViteNest admin:
 *
 *   <script async src="https://vitenest.com/embed.js" data-site="vn_..."></script>
 *
 * Places, sizes and ads are all controlled from the admin panel.
 * Plain ES5-style browser code: it runs on other people's pages, unbuilt.
 */
(function () {
  'use strict';

  var script = document.currentScript || document.querySelector('script[data-site][src*="/embed.js"]');
  var siteKey = script && script.getAttribute('data-site');
  if (!siteKey) return;

  // Frameworks sometimes insert the tag twice.
  var loaded = (window.__vitenest = window.__vitenest || {});
  if (loaded[siteKey]) return;
  loaded[siteKey] = true;

  var base = new URL(script.src, location.href).origin + '/embed/' + encodeURIComponent(siteKey);
  var autoPlaced = {};

  // "Find ad places" opens the website with a token. This tab then shows the places instead of ads.
  var scanToken = (location.hash.match(/vitenest-scan=([a-f0-9]+)/) || [])[1];
  var isScan = false;
  var found = {};
  try {
    if (scanToken) sessionStorage.setItem('vitenest-scan', scanToken);
    else scanToken = sessionStorage.getItem('vitenest-scan');
  } catch { /* storage is off: only this page is checked */ }

  function log(message) {
    console.warn('[ViteNest] ' + message);
  }

  function pick(ads) {
    var total = ads.reduce(function (sum, ad) { return sum + ad.weight; }, 0);
    var point = Math.random() * total;
    for (var i = 0; i < ads.length; i++) {
      point -= ads[i].weight;
      if (point < 0) return ads[i];
    }
    return ads[0];
  }

  function matchesDevice(slot) {
    var width = window.innerWidth;
    var device = width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
    return slot.device === 'all' || slot.device === device;
  }

  /** Scripts added through innerHTML never run, so each one is rebuilt, in order. */
  function runScripts(root) {
    var scripts = Array.prototype.slice.call(root.querySelectorAll('script'));
    (function next() {
      var old = scripts.shift();
      if (!old) return;
      var fresh = document.createElement('script');
      for (var i = 0; i < old.attributes.length; i++) {
        fresh.setAttribute(old.attributes[i].name, old.attributes[i].value);
      }
      fresh.text = old.text;
      var wait = old.src && !old.hasAttribute('async');
      if (wait) {
        fresh.async = false;
        fresh.onload = fresh.onerror = next;
      }
      old.parentNode.replaceChild(fresh, old);
      if (!wait) next();
    })();
  }

  /** Networks that use document.write need a document of their own. */
  function renderCodeInFrame(box, slot, ad) {
    var frame = document.createElement('iframe');
    frame.title = 'Advertisement';
    frame.setAttribute('scrolling', 'no');
    frame.style.cssText = 'display:block;border:0;width:' + (slot.width ? slot.width + 'px' : '100%') +
      ';height:' + (slot.height || 0) + 'px';
    box.appendChild(frame);

    var doc = frame.contentWindow.document;
    doc.open();
    doc.write('<!doctype html><html><head><base target="_blank"><style>body{margin:0;overflow:hidden}</style></head><body>' +
      ad.code + '</body></html>');
    doc.close();

    if (!slot.height && window.ResizeObserver) {
      new ResizeObserver(function () {
        if (doc.body) frame.style.height = doc.body.scrollHeight + 'px';
      }).observe(doc.body);
    }
  }

  function renderMedia(box, slot, ad) {
    var media;
    var ratio = slot.width && slot.height ? slot.width + '/' + slot.height : '';
    if (ad.youtubeId) {
      media = document.createElement('iframe');
      media.src = 'https://www.youtube-nocookie.com/embed/' + ad.youtubeId + '?autoplay=1&mute=1&playsinline=1';
      media.allow = 'autoplay; encrypted-media; fullscreen';
      media.title = ad.alt || 'Video ad';
      ratio = ratio || '16/9';
    } else if (ad.kind === 'video') {
      media = document.createElement('video');
      media.muted = media.autoplay = media.loop = media.playsInline = true;
      media.setAttribute('aria-label', ad.alt || 'Video ad');
      media.src = ad.mediaUrl;
    } else {
      media = document.createElement('img');
      media.alt = ad.alt || '';
      media.src = ad.mediaUrl;
    }
    media.style.cssText = 'display:block;border:0;width:100%;height:auto;object-fit:contain' + (ratio ? ';aspect-ratio:' + ratio : '');

    if (!ad.hasLink || ad.youtubeId) return box.appendChild(media);
    var link = document.createElement('a');
    link.href = base + '/' + encodeURIComponent(slot.key) + '/go/' + encodeURIComponent(ad.id);
    link.target = '_blank';
    link.rel = 'noopener sponsored nofollow';
    link.style.display = 'block';
    link.appendChild(media);
    box.appendChild(link);
  }

  function countWhenSeen(box, slot, ad) {
    function send() {
      var url = base + '/seen?slot=' + encodeURIComponent(slot.key) + '&ad=' + encodeURIComponent(ad.id);
      if (navigator.sendBeacon) navigator.sendBeacon(url);
      else fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true });
    }
    // Code for the whole page has no spot of its own to scroll to.
    if (slot.place === 'whole-page' || !window.IntersectionObserver) return send();
    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      send();
    }, { threshold: 0.5 });
    observer.observe(box);
  }

  /** Shown instead of an ad while looking for places. */
  function showPlace(host, slot) {
    var size = slot.width && slot.height ? ' (' + slot.width + ' \u00d7 ' + slot.height + ')' : '';
    var box = document.createElement('div');
    box.textContent = 'Ad place: ' + (slot.name || slot.key) + size;
    box.style.cssText = 'box-sizing:border-box;display:flex;align-items:center;justify-content:center;margin:0 auto;padding:8px;' +
      'max-width:100%;width:' + (slot.width ? slot.width + 'px' : '100%') + ';height:' + (slot.height || 60) + 'px;' +
      'font:600 14px/1.3 sans-serif;text-align:center;color:#174ea6;background:#e8f0fe;border:2px dashed #1a73e8';
    host.appendChild(box);
  }

  function fill(host, slot) {
    if (host.getAttribute('data-vitenest-filled') || !matchesDevice(slot)) return;
    host.setAttribute('data-vitenest-filled', 'true');
    if (isScan && slot.place !== 'whole-page') return showPlace(host, slot);
    if (isScan || !slot.ads.length) return;

    var ad = pick(slot.ads);
    var box = document.createElement('div');
    box.style.cssText = 'margin:0 auto;max-width:100%;overflow:hidden;width:' + (slot.width ? slot.width + 'px' : '100%');
    host.appendChild(box);

    if (ad.kind !== 'code') {
      renderMedia(box, slot, ad);
    } else if (ad.renderMode === 'direct') {
      if (slot.height) box.style.minHeight = slot.height + 'px';
      box.innerHTML = ad.code;
      runScripts(box);
    } else {
      renderCodeInFrame(box, slot, ad);
    }
    countWhenSeen(box, slot, ad);
  }

  // ── Finding the spot for a standard place ──────────────────

  var FOOTER = 'footer,[role="contentinfo"],#footer,.footer,.site-footer';

  /** Visible elements, without those inside "skip" or inside an ad. */
  function all(selector, skip) {
    return Array.prototype.filter.call(document.querySelectorAll(selector), function (el) {
      return el.getClientRects().length && !(el.parentElement && el.parentElement.closest('[data-vitenest-filled],' + skip));
    });
  }

  function isRow(el) {
    var style = getComputedStyle(el);
    return /grid/.test(style.display) || (/flex/.test(style.display) && !/^column/.test(style.flexDirection));
  }

  /** An ad next to a column would become a column too, so go up until it gets a line of its own. */
  function outOfRow(el) {
    while (el.parentElement && el.parentElement !== document.body && isRow(el.parentElement)) el = el.parentElement;
    return el;
  }

  function atEndOf(el) {
    return isRow(el) && el !== document.body ? [outOfRow(el), 'afterend'] : [el, 'beforeend'];
  }

  function isFloating(el) {
    for (; el && el !== document.body; el = el.parentElement) {
      if (/fixed|absolute/.test(getComputedStyle(el).position)) return true;
    }
    return false;
  }

  /** The longest run of real paragraphs on the page. */
  function paragraphs() {
    var groups = [];
    all('p', 'header,footer,nav,aside,' + FOOTER).forEach(function (p) {
      if (p.textContent.trim().length < 60) return;
      var group = groups.filter(function (g) { return g[0].parentElement === p.parentElement; })[0];
      if (group) group.push(p);
      else groups.push([p]);
    });
    return groups.sort(function (a, b) { return b.length - a.length; })[0] || [];
  }

  /** Each returns [element, where to insert], or nothing when the page has no such spot. */
  var SPOTS = {
    'top': function () {
      var header = all('header,[role="banner"],#header,.header,.site-header,nav', 'article,main,aside,section,' + FOOTER)[0];
      if (header && !isFloating(header)) return [outOfRow(header), 'afterend'];
      var main = all('main,[role="main"],#main,#content', 'article')[0];
      return [main && !isRow(main) ? main : document.body, 'afterbegin'];
    },
    'in-text': function () {
      var text = paragraphs();
      if (text.length >= 4) return [text[Math.ceil(text.length / 2) - 1], 'afterend'];
    },
    'after-content': function () {
      var first = paragraphs()[0];
      var article = first && first.closest('article');
      var main = article || all('main,[role="main"],#main,#content', 'article')[0] || (first && first.parentElement);
      if (main && main !== document.body) return atEndOf(main);
    },
    'sidebar': function () {
      var side = all('aside,[role="complementary"],#sidebar,.sidebar,#secondary', 'article,header,' + FOOTER)[0];
      if (side) return atEndOf(side);
    },
    'footer': function () {
      var footer = all(FOOTER, 'article,aside,blockquote').pop();
      if (!footer) return [document.body, 'beforeend'];
      for (var outer; (outer = footer.parentElement.closest(FOOTER));) footer = outer;
      return [outOfRow(footer), 'beforebegin'];
    },
    'whole-page': function () { return [document.body, 'beforeend']; },
  };

  function makeSticky(slot) {
    var atTop = slot.placement === 'sticky_top';
    var bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);z-index:2147483000;max-width:100%;' +
      'background:#fff;box-shadow:0 0 12px rgba(0,0,0,.25);width:' + (slot.width ? slot.width + 'px' : '100%') + ';' +
      (atTop ? 'top:0' : 'bottom:0');
    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = '\u00d7';
    close.setAttribute('aria-label', 'Close ad');
    close.style.cssText = 'position:absolute;right:0;width:28px;height:28px;padding:0;border:0;background:#fff;color:#222;' +
      'font:20px/28px sans-serif;cursor:pointer;' + (atTop ? 'bottom:-28px' : 'top:-28px');
    close.onclick = function () { bar.style.display = 'none'; };
    bar.appendChild(close);
    document.body.appendChild(bar);
    return bar;
  }

  function placeAutomatically(slot) {
    var id = slot.place || slot.key;
    var existing = autoPlaced[id];
    if (existing && existing.isConnected) return;
    if (!(isScan || slot.ads.length) || !matchesDevice(slot)) return;

    var host;
    if (slot.placement === 'auto') {
      var spot = SPOTS[slot.place] && SPOTS[slot.place]();
      if (!spot) return;
      host = document.createElement('div');
      if (slot.place !== 'whole-page') host.style.cssText = 'clear:both;width:100%;margin:20px 0';
      spot[0].insertAdjacentElement(spot[1], host);
    } else if (slot.placement === 'selector') {
      var target;
      try {
        target = document.querySelector(slot.selector);
      } catch {
        log('"' + slot.selector + '" is not a valid CSS selector (slot "' + slot.key + '")');
        slot.ads = [];
        return;
      }
      if (!target) return;
      host = document.createElement('div');
      var where = { before: 'beforebegin', prepend: 'afterbegin', append: 'beforeend', after: 'afterend' };
      target.insertAdjacentElement(where[slot.position], host);
    } else {
      host = makeSticky(slot);
    }
    autoPlaced[id] = host;
    found[id] = true;
    fill(host, slot);
  }

  function scan(slots) {
    slots.forEach(function (slot) {
      var name = window.CSS && CSS.escape ? CSS.escape(slot.place || slot.key) : slot.place || slot.key;
      document.querySelectorAll('[data-vitenest-slot="' + name + '"]').forEach(function (host) {
        fill(host, slot);
      });
      if (slot.placement !== 'manual') placeAutomatically(slot);
    });
    if (isScan) reportPlaces();
  }

  var reported = '';
  var notice;
  function reportPlaces() {
    document.querySelectorAll('[data-vitenest-slot]').forEach(function (host) {
      found[host.getAttribute('data-vitenest-slot')] = true;
    });
    var names = Object.keys(found).join(',');
    if (names === reported) return;
    reported = names;
    fetch(base + '/found?token=' + scanToken + '&places=' + encodeURIComponent(names), { method: 'POST' }).then(function (res) {
      if (!notice) {
        notice = document.createElement('div');
        notice.setAttribute('role', 'status');
        notice.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483001;box-sizing:border-box;' +
          'width:max-content;max-width:calc(100% - 24px);padding:12px 18px;border-radius:10px;font:500 14px/1.5 sans-serif;color:#fff;background:#0c0e14';
        document.body.appendChild(notice);
      }
      notice.textContent = res.ok
        ? 'Ad places on this page: ' + names.split(',').length + '. Open other pages too, such as an article, then go back to the ad manager.'
        : 'This check has ended. Click \u201cFind ad places\u201d in the ad manager again.';
    }).catch(function (err) { log(err.message); });
  }

  function start(slots) {
    scan(slots);
    // Single-page apps add and remove content after load.
    var timer;
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () { scan(slots); }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  }

  fetch(base + (scanToken ? '?scan=' + scanToken : ''))
    .then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error(data.error);
        isScan = data.scan === true;
        if (scanToken && !isScan) try { sessionStorage.removeItem('vitenest-scan'); } catch { /* nothing was stored */ }
        return data;
      });
    })
    .then(function (data) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { start(data.slots); });
      } else {
        start(data.slots);
      }
    })
    .catch(function (err) { log(err.message); });
})();
