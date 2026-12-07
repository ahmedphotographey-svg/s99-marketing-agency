/* S99 lead capture: every website form sends its lead to the S99 Google Sheet
   (which also emails the team), fires ad conversions, then WhatsApp opens as before.
   The endpoint is set in content.py -> COMPANY["lead_endpoint"]; build.py writes it below. */
(function () {
  var ENDPOINT = '__S99_LEAD_ENDPOINT__';
  if (ENDPOINT.indexOf('__') === 0) ENDPOINT = '';
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'gbraid', 'wbraid', 'ttclid'];
  var attr = {};

  /* Remember where the visitor came from (ad, campaign, click id) for 30 days. */
  try {
    attr = JSON.parse(localStorage.getItem('s99_attr') || '{}') || {};
    if (attr.saved && Date.now() - attr.saved > 30 * 864e5) attr = {};
    var q = new URLSearchParams(location.search), fresh = false;
    KEYS.forEach(function (k) { var v = q.get(k); if (v) { if (!fresh) { KEYS.forEach(function (x) { delete attr[x]; }); fresh = true; } attr[k] = v.slice(0, 200); } });
    if (fresh) { attr.landing = location.pathname; attr.saved = Date.now(); }
    var ref = document.referrer;
    if (ref && ref.indexOf(location.host) < 0 && (fresh || !attr.referrer)) { attr.referrer = ref.slice(0, 200); attr.saved = attr.saved || Date.now(); }
    localStorage.setItem('s99_attr', JSON.stringify(attr));
  } catch (x) { /* storage blocked: leads still send without attribution */ }

  function source() {
    if (attr.gclid || attr.gbraid || attr.wbraid) return 'Google Ads';
    if (attr.fbclid) return 'Meta Ads';
    if (attr.ttclid) return 'TikTok Ads';
    if (attr.utm_source) return attr.utm_source;
    if (attr.referrer) { try { return new URL(attr.referrer).hostname; } catch (x) {} }
    return 'Direct';
  }

  /* lead = { form, name, phone, company, service, budget, sector, area, message } */
  window.s99Lead = function (lead) {
    var id = 'L' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    var data = { lead_id: id, source: source(), page: location.pathname, lang: document.documentElement.lang || '' };
    KEYS.concat(['referrer', 'landing']).forEach(function (k) { if (attr[k]) data[k] = attr[k]; });
    for (var k in lead) if (Object.prototype.hasOwnProperty.call(lead, k) && lead[k] != null) data[k] = String(lead[k]).slice(0, 1500);

    if (ENDPOINT) {
      var body = JSON.stringify(data), sent = false;
      try { sent = navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=UTF-8' })); } catch (x) {}
      if (!sent) { try { fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: body }); } catch (x) {} }
    }

    /* Conversions: no names or phone numbers are sent to ad platforms. */
    try { if (window.s99TrackWhatsApp) window.s99TrackWhatsApp(true); } catch (x) {}
    try { if (window.gtag) window.gtag('event', 'generate_lead', { form_name: data.form || 'website', lead_source: data.source }); } catch (x) {}
    try { if (window.fbq) window.fbq('track', 'Lead', { content_name: data.form || 'website' }, { eventID: id }); } catch (x) {}
    try { if (window.ttq) window.ttq.track('SubmitForm'); } catch (x) {}
    try { (window.dataLayer = window.dataLayer || []).push({ event: 's99_lead', form_name: data.form || 'website', lead_id: id }); } catch (x) {}
    return id;
  };
})();
