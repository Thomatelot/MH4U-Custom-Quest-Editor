/*
 * MH4U Quest Notebook (Android app): the open / save dialogs of the editor, done by Android.
 *
 * The editor opens a file dialog by "clicking" a hidden <input type="file"> and reads its value in the
 * change handler (an NW.js path). Here the click goes to Android (window.MH4UAndroid, see
 * MainActivity.java):
 *   - open:  Android's file picker; the chosen files are put in the memory file system and the input
 *            gets their paths, then its change handler runs as on the PC;
 *   - save (nwsaveas): the change handler writes the file in the memory file system, then Android asks
 *            where to save it (Downloads, Google Drive...) and writes it there;
 *   - folder (nwdirectory, "Export selected"): the same with every file written in that folder.
 * Android answers through window.MH4UBridgeResult(id, json).
 * The guide opens over the editor (an overlay), so that the quest being edited stays as it is.
 */
(function () {
  var pending = {}, seq = 0;
  function A() { return window.MH4UAndroid || null; }
  function call(method, args, cb) {
    var id = ++seq;
    pending[id] = cb;
    try { A()[method].apply(A(), [id].concat(args)); } catch (e) { delete pending[id]; cb({ error: String(e) }); }
  }
  window.MH4UBridgeResult = function (id, json) {
    var cb = pending[id], r;
    delete pending[id];
    try { r = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { r = { error: 'bad answer' }; }
    if (cb) { cb(r || {}); }
  };
  function t(k, d) { try { return angular.element(document.body).injector().get('$i18n').get(k); } catch (e) { return d; } }
  // a short message at the bottom of the screen
  function toast(text, bad) {
    var el = document.createElement('div');
    el.className = 'mh4u-toast' + (bad ? ' bad' : '');
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () { el.className += ' gone'; }, 3500);
    setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); } }, 4200);
  }
  window.MH4UToast = toast;

  function fs() { return window.require('fs'); }
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 8192) { s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); } return btoa(s); }
  function fromB64(s) { var bin = atob(s), u = new Uint8Array(bin.length), i; for (i = 0; i < bin.length; i++) { u[i] = bin.charCodeAt(i); } return u; }
  function safe(n) { return String(n || 'file').replace(/[\\/:*?"<>|]/g, '_'); }
  // the value / files of an input, as NW.js gives them
  function fake(el, value, files) {
    Object.defineProperty(el, 'value', { configurable: true, get: function () { return el.__v || ''; }, set: function (v) { el.__v = v; if (!v) { el.__f = []; } } });
    Object.defineProperty(el, 'files', { configurable: true, get: function () { return el.__f || []; } });
    el.__v = value; el.__f = files || [];
  }
  function change(el) { if (window.jQuery) { window.jQuery(el).trigger('change'); } else { el.dispatchEvent(new Event('change')); } }

  var nativeClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    var el = this, save, dir, n = ++seq;
    if (el.type !== 'file') { return nativeClick.call(el); }
    if (!A()) { toast('Android bridge missing', true); return; }
    save = el.getAttribute('nwsaveas');
    dir = el.hasAttribute('nwdirectory');
    if (save !== null) {
      var name = safe(save || 'file'), p = '/data/out/' + n + '/' + name;
      fake(el, p);
      change(el);
      if (!fs().existsSync(p)) { return; }
      call('saveFile', [name, b64(fs().readFileSync(p))], function (r) {
        try { fs().unlinkSync(p); } catch (e) {}
        if (r.ok) { toast(t('MOBILE_SAVED', 'Saved:') + ' ' + (r.name || name)); } else if (r.cancelled) { toast(t('MOBILE_CANCELLED', 'Not saved.')); } else { toast(r.error || 'error', true); }
      });
      return;
    }
    if (dir) {
      var d = '/data/outdir/' + n, list;
      fs().mkdirSync(d);
      fake(el, d);
      change(el);
      list = fs().readdirSync(d).map(function (f) { return { name: f, data: b64(fs().readFileSync(d + '/' + f)) }; });
      if (!list.length) { return; }
      call('saveFiles', [JSON.stringify(list)], function (r) {
        list.forEach(function (f) { try { fs().unlinkSync(d + '/' + f.name); } catch (e) {} });
        if (r.ok) { toast(t('MOBILE_SAVED', 'Saved:') + ' ' + r.count + ' / ' + list.length); } else if (r.cancelled) { toast(t('MOBILE_CANCELLED', 'Not saved.')); } else { toast(r.error || 'error', true); }
      });
      return;
    }
    call('openFiles', [el.hasAttribute('multiple'), el.getAttribute('accept') || ''], function (r) {
      var files = [];
      if (r.error) { toast(r.error, true); return; }
      (r.files || []).forEach(function (f, i) {
        var p = '/data/in/' + n + '_' + i + '/' + safe(f.name);
        fs().writeFileSync(p, fromB64(f.data));
        files.push({ path: p, name: f.name });
      });
      if (!files.length) { return; }
      fake(el, files[0].path, files);
      change(el);
      toast(t('MOBILE_IMPORTED', 'File(s) read:') + ' ' + files.map(function (f) { return f.name; }).join(', '));
    });
  };

  // the guide over the editor: an overlay with the guide page in a frame
  window.MH4UOpenGuide = function (section) {
    var ov = document.createElement('div'), fr = document.createElement('iframe'), bt = document.createElement('div');
    ov.className = 'mh4u-guide-overlay';
    fr.src = 'index.html#/guide/' + (section || 'stats') + '?popup=1';
    bt.className = 'ui small button mh4u-guide-close';
    bt.innerHTML = '<i class="close icon"></i>' + t('MOBILE_CLOSE', 'Close');
    bt.onclick = function () { document.body.removeChild(ov); window.__guideOverlay = null; };
    ov.appendChild(bt); ov.appendChild(fr);
    document.body.appendChild(ov);
    window.__guideOverlay = ov;
  };
  // Android's back button: closes the guide overlay or a dialog first (MainActivity calls this)
  window.MH4UBack = function () {
    if (window.__guideOverlay) { document.body.removeChild(window.__guideOverlay); window.__guideOverlay = null; return true; }
    try { if (window.jQuery && window.jQuery('.ui.modal.visible').length) { window.jQuery('.ui.modal.visible').modal('hide'); return true; } } catch (e) {}
    return false;
  };
})();
