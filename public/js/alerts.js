// Alerts on this one device: a single switch, off until someone turns it on, and the browser's own question only after that tap.
const Alerts = (() => {
  const KEY = 'alerts', DR = !!window.DRAFT, get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, put = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
  const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), home = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let on = false, busy = false, looked = false, show = ''; // show: only in the draft, to look at the other cases
  // The part of the site that stays awake for alerts. It can take a moment on the very first visit.
  const helper = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('Alerts are not ready yet. Reload the page and try again.')), 9000))]), mine = async () => (await helper()).pushManager.getSubscription();
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), same = (a, b) => { const x = a && new Uint8Array(a); return !!x && x.length === b.length && x.every((v, i) => v === b[i]); }, stamp = s => `${s.endpoint} ${Net.me && Net.me.id} ${iso(today())}`;
  async function join() {
    const { key } = await Net.call('push'), k = bytes(key), r = await helper(); let s = await r.pushManager.getSubscription(); if (s && !same(s.options && s.options.applicationServerKey, k)) { await s.unsubscribe(); s = null; }
    s ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k }); await Net.call('push', { do: 'on', sub: s.toJSON() }); put(KEY, stamp(s)); on = true;
  }
  // Once a day at most: phones change these addresses now and then, and a new password ends the old one.
  // If someone else has logged in on this device since, they start with alerts off, like everybody.
  async function sync(again) { const k = get(KEY); if (!k || DR || !can() || !Net.me || !navigator.onLine) return; if (k.split(' ')[1] !== Net.me.id) return off(true); if (Notification.permission !== 'granted') return put(KEY, ''); try { const s = await mine(); if (again || !s || k !== stamp(s)) await join(); on = true; } catch {} }
  async function look() { if (looked || DR) return; looked = true; try { on = can() && Notification.permission === 'granted' && !!get(KEY) && !!(await mine()); } catch { on = false; } if (on) render(true); }
  async function off(quiet) { try { const s = await mine(); if (s) { if (!quiet) await Net.call('push', { do: 'off', e: s.endpoint }).catch(() => {}); await s.unsubscribe(); } } catch {} put(KEY, ''); on = false; }
  async function flip(want) {
    if (busy) return; busy = true;
    if (DR) { on = want; put('draft-alerts', want ? '1' : ''); busy = false; say(want ? 'On the real site your phone asks for permission now.' : 'Alerts are off on this device.'); return render(true); }
    try { if (!want) { await off(); say('Alerts are off on this device.'); } else { const p = await Notification.requestPermission(); if (p !== 'granted') { say(p === 'denied' ? 'Alerts are blocked for this site.' : 'Alerts stay off until you allow them.', true); } else { render(true); await join(); say('Alerts are on for this device.'); } } }
    catch (e) { on = false; say(/^(Alerts|Connect|That is|Log in)/.test(e.message) ? e.message : 'Alerts could not be turned on in this browser.', true); } busy = false; render(true);
  }
  async function attempt() { if (DR) return say('On the real site one arrives on your phone now.'); try { const s = await mine(); await Net.call('push', { do: 'try', e: s.endpoint }); say('Sent. It should be here in a few seconds.'); } catch (e) { say(e.message, true); } }
  const state = () => DR ? show || (on ? 'on' : 'off') : apple() && !home() ? 'iphone' : !can() ? 'cannot' : Notification.permission === 'denied' ? 'blocked' : on ? 'on' : 'off';
  if (DR) on = get('draft-alerts') === '1';
  function view() {
    look(); const st = state(), what = 'A week, 3 days and 1 day before a project is due, at six in the evening. And when someone asks to join your team, or answers you. Nothing else.', sample = DR && st === 'on' ? `<div class="lockd" aria-hidden="true"><img src="${asset('robot')}" alt=""><p><b>Line follower robot</b><small>Due in 3 days. 40% done.</small></p></div>` : '';
    const body = st === 'iphone' ? `<h3>First add Tinkreel to your Home Screen</h3><p class="soft">iPhones only allow alerts from there.</p><ol class="plain nums"><li>Open tinkreel.netlify.app in Safari.</li><li>Tap Share, then Add to Home Screen.</li><li>Open Tinkreel from your Home Screen, and turn alerts on here.</li></ol>`
      : st === 'cannot' ? `<h3>This browser can't show alerts</h3><p class="soft">${inside1() ? 'Open Tinkreel in Chrome or Safari, and turn them on there.' : 'Chrome, Edge, Firefox and Safari can. Open Tinkreel in one of those, and turn them on there.'}</p>`
      : st === 'blocked' ? '<h3>Alerts are blocked for Tinkreel</h3><p class="soft">Allow notifications for this site in your browser\'s site settings, then come back here.</p>'
      : `<label class="ck sw"><input type="checkbox" id="alertsOn" ${on ? 'checked' : ''} ${busy ? 'disabled' : ''}><span><b>Alerts on this device</b><small>${what}</small></span></label>${sample}${on ? '<button class="link" data-act="alertTry">Send one now to try it</button>' : ''}`;
    return `<div class="card">${body}${DR ? `<p class="soft sm drf">Only in this draft: see what shows <button class="link" data-act="alertShow" data-k="iphone">on an iPhone</button>, or <button class="link" data-act="alertShow" data-k="blocked">when alerts are blocked</button>${show ? '. Then go back to <button class="link" data-act="alertShow" data-k="">the switch</button>' : ''}.</p>` : ''}</div>`;
  }
  return { view, flip, attempt, sync, off, get here() { return !!get(KEY); }, address: async () => { try { return (await mine() || {}).endpoint; } catch {} }, show(k) { show = k; render(true); } };
})();
