/*
 * ViteNest ad loader. Paste on any website registered in the ViteNest admin:
 *
 *   <script async src="https://vitenest.com/embed.js" data-site="vn_..."></script>
 *
 * Slots, sizes, positions and ads are all controlled from the admin panel.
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
    var isMobile = window.innerWidth < 768;
    return slot.device === 'all' || (slot.device === 'mobile') === isMobile;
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
    if (!window.IntersectionObserver) return send();
    var observer = new IntersectionObserver(function (entries) {
      if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
      observer.disconnect();
      send();
    }, { threshold: 0.5 });
    observer.observe(box);
  }

  function fill(host, slot) {
    if (host.getAttribute('data-vitenest-filled')) return;
    host.setAttribute('data-vitenest-filled', 'true');
    if (!slot.ads.length || !matchesDevice(slot)) return;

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
    var existing = autoPlaced[slot.key];
    if (existing && existing.isConnected) return;
    if (!slot.ads.length || !matchesDevice(slot)) return;

    var host;
    if (slot.placement === 'selector') {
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
    autoPlaced[slot.key] = host;
    fill(host, slot);
  }

  function scan(slots) {
    slots.forEach(function (slot) {
      var name = window.CSS && CSS.escape ? CSS.escape(slot.key) : slot.key;
      document.querySelectorAll('[data-vitenest-slot="' + name + '"]').forEach(function (host) {
        fill(host, slot);
      });
      if (slot.placement !== 'manual') placeAutomatically(slot);
    });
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

  fetch(base)
    .then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) throw new Error(data.error);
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
