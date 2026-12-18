/* ล็อกอินด้วยอีเมล (ส่งรหัสยืนยันทางอีเมล) + จำเครื่อง + ซิงก์ข้อมูลกับบัญชี
   ใช้ Supabase Auth (อีเมล OTP) — ตั้งค่าที่ auth-config.js ดูขั้นตอนใน SETUP-LOGIN.md
   ถ้ายังไม่ได้ตั้งค่า โมดูลนี้จะไม่ทำอะไร แอปทำงานแบบเดิม */
(function () {
  'use strict';
  var CFG = window.AUTH_CONFIG || {};
  if (!CFG.url || !CFG.anonKey) { console.info('[auth] ยังไม่ได้ตั้งค่า Supabase — แอปทำงานแบบไม่ต้องล็อกอิน'); return; }

  var SYNC = CFG.sync === true;   // ซิงก์ข้อมูลขึ้นบัญชี (ต้องสร้างตารางด้วย SQL) — ค่าเริ่มต้น: ปิด
  var KEY = 'expense-tracker-v1', META = 'expense-tracker-sync';
  var SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
  var TABLE = 'user_data';

  var sb = null, session = null, ready = false, pushing = false, pushTimer = null, signingOut = false;
  var ov, chip, statusState = 'ok', cooldownTimer = null;

  /* ---------- storage helpers ---------- */
  var rawSet = Storage.prototype.setItem;
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { rawSet.call(localStorage, k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function parse(raw) { try { var o = JSON.parse(raw); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function getMeta() { return parse(lsGet(META)) || {}; }
  function setMeta(m) { lsSet(META, JSON.stringify(m)); }
  function count(o) { return o ? ((o.items || []).length + (o.funds || []).length) : 0; }
  function isEmpty(o) { return !o || (!(o.items || []).length && !(o.funds || []).length && !(o.rec || []).length); }
  function stable(v) {
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(v[k]); }).join(',') + '}';
    return JSON.stringify(v);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // เมื่อแอปบันทึกข้อมูล → ทำเครื่องหมายว่ายังไม่ซิงก์ แล้วส่งขึ้นบัญชีอัตโนมัติ
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (SYNC && this === localStorage && k === KEY && ready && session) { var m = getMeta(); m.dirty = true; setMeta(m); setStatus('pending'); schedulePush(); }
  };

  /* ---------- UI ---------- */
  var STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.6 5.2 2.8 8.4 10 10-7.2 1.6-9.4 4.8-10 10-.6-5.2-2.8-8.4-10-10 7.2-1.6 9.4-4.8 10-10z"/></svg>';
  var CSS = '' +
    'html.au-lock{overflow:hidden}' +
    '#authOverlay{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;overflow:auto;background:radial-gradient(ellipse at 50% -10%,rgba(124,140,255,.22),transparent 50%),radial-gradient(circle at 85% 85%,rgba(255,110,190,.14),transparent 40%),#040406;color:#F2F5FA;font-family:"Space Grotesk","Noto Sans Thai",system-ui,sans-serif;line-height:1.55}' +
    '#authOverlay[hidden]{display:none}' +
    '#authOverlay:before{content:"";position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(rgba(160,180,255,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(160,180,255,.08) 1px,transparent 1px);background-size:46px 46px;-webkit-mask-image:radial-gradient(ellipse at 50% 0%,#000 8%,transparent 70%);mask-image:radial-gradient(ellipse at 50% 0%,#000 8%,transparent 70%)}' +
    '.au-card{position:relative;width:min(420px,100%);padding:30px 26px 24px;border-radius:24px;border:1px solid transparent;background:linear-gradient(160deg,#151821,#07080b) padding-box,linear-gradient(135deg,rgba(255,255,255,.6),rgba(150,160,180,.12) 36%,rgba(255,255,255,.05) 62%,rgba(190,200,222,.42)) border-box;box-shadow:0 30px 80px rgba(0,0,0,.7),0 0 60px rgba(125,243,255,.07);animation:auIn .35s ease both}' +
    '@keyframes auIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}' +
    '.au-logo{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;margin-bottom:16px;color:#05060a;background:linear-gradient(135deg,#fff,#d3d8e2 22%,#818998 48%,#f5f8fc 62%,#9aa2b0 82%,#e8ecf2);box-shadow:0 0 0 1px rgba(255,255,255,.35) inset,0 0 26px rgba(125,243,255,.35)}' +
    '.au-logo svg{width:22px;height:22px;animation:auSpin 10s linear infinite}@keyframes auSpin{to{transform:rotate(360deg)}}' +
    '#authOverlay h2{margin:0 0 6px;font-size:22px;font-weight:800;letter-spacing:.2px;background:linear-gradient(135deg,#fff,#c9cfda 40%,#8a93a3 60%,#f2f5fa);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.au-sub{margin:0 0 20px;color:#9AA3B2;font-size:14px}' +
    '.au-card label{display:block;font-size:12px;font-weight:700;color:#9AA3B2;margin:0 0 6px 2px}' +
    '.au-card input{width:100%;box-sizing:border-box;border:1px solid rgba(205,214,230,.2);background:rgba(255,255,255,.05);color:#F2F5FA;border-radius:14px;padding:13px 15px;font:inherit;font-size:16px;outline:none;transition:.2s}' +
    '.au-card input:focus{border-color:#7DF3FF;box-shadow:0 0 0 3px rgba(125,243,255,.16)}' +
    '.au-card input.au-code{text-align:center;font-size:26px;letter-spacing:8px;font-weight:700;font-variant-numeric:tabular-nums}' +
    '.au-err{min-height:20px;margin:8px 2px 4px;color:#FF8EC9;font-size:13px}' +
    '.au-btn{width:100%;margin-top:6px;border:0;border-radius:999px;padding:14px 18px;font:inherit;font-weight:800;font-size:15px;cursor:pointer;color:#07080b;position:relative;overflow:hidden;background:linear-gradient(135deg,#fff,#d3d8e2 22%,#818998 48%,#f5f8fc 62%,#9aa2b0 82%,#e8ecf2);box-shadow:0 0 0 1px rgba(255,255,255,.4) inset,0 10px 28px rgba(125,243,255,.18);transition:transform .18s,filter .18s}' +
    '.au-btn:hover:not(:disabled){transform:translateY(-2px);filter:brightness(1.06)}.au-btn:disabled{opacity:.55;cursor:default}' +
    '.au-btn.alt{background:rgba(255,255,255,.06);color:#F2F5FA;box-shadow:none;border:1px solid rgba(205,214,230,.22)}' +
    '.au-link{background:none;border:0;color:#9FEAFF;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:6px 2px}.au-link:disabled{color:#9AA3B2;cursor:default}' +
    '.au-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px}' +
    '.au-note{margin:16px 2px 0;font-size:12px;color:#9AA3B2}' +
    '.au-mail{color:#F2F5FA;font-weight:700;word-break:break-all}' +
    '.au-center{text-align:center;padding:36px 26px}.au-center p{margin:16px 0 0;color:#9AA3B2;font-size:14px}' +
    '.au-spin{width:34px;height:34px;margin:0 auto;border-radius:50%;border:3px solid rgba(255,255,255,.12);border-top-color:#7DF3FF;animation:auSpin .8s linear infinite}' +
    '.au-opt{display:block;width:100%;text-align:left;margin-top:10px;padding:14px 16px;border-radius:16px;border:1px solid rgba(205,214,230,.2);background:rgba(255,255,255,.04);color:#F2F5FA;font:inherit;cursor:pointer;transition:.2s}' +
    '.au-opt:hover{border-color:#7DF3FF;box-shadow:0 0 18px rgba(125,243,255,.18)}.au-opt b{display:block;font-size:14px}.au-opt span{font-size:12px;color:#9AA3B2}' +
    '#authChip{position:fixed;right:14px;bottom:14px;z-index:2147482000;font-family:"Space Grotesk","Noto Sans Thai",system-ui,sans-serif}' +
    '.ac-btn{position:relative;width:42px;height:42px;border-radius:50%;border:1px solid rgba(205,214,230,.3);background:linear-gradient(160deg,#1b1e27,#07080b);color:#F2F5FA;font:inherit;font-weight:800;font-size:16px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45);text-transform:uppercase;transition:.2s}' +
    '.ac-btn:hover{border-color:#7DF3FF;box-shadow:0 0 18px rgba(125,243,255,.3)}' +
    '.ac-dot{position:absolute;right:1px;bottom:1px;width:11px;height:11px;border-radius:50%;border:2px solid #07080b;background:#5CFFC8}.ac-dot.pending,.ac-dot.syncing{background:#FFE9A8}.ac-dot.error,.ac-dot.offline{background:#FF6EBE}.ac-dot.local{background:#9FEAFF}' +
    '.ac-pop{position:absolute;right:0;bottom:52px;width:min(270px,calc(100vw - 28px));padding:16px;border-radius:18px;border:1px solid rgba(205,214,230,.22);background:#0d0f14;color:#F2F5FA;box-shadow:0 20px 50px rgba(0,0,0,.6)}.ac-pop[hidden]{display:none}' +
    '.ac-mail{font-weight:700;font-size:13px;word-break:break-all}.ac-stat{font-size:12px;color:#9AA3B2;margin:4px 0 12px}' +
    '.ac-out{width:100%;border:1px solid rgba(205,214,230,.22);background:rgba(255,255,255,.05);color:#F2F5FA;border-radius:999px;padding:10px;font:inherit;font-weight:700;font-size:13px;cursor:pointer}.ac-out:hover{border-color:#FF6EBE}' +
    '@media(max-width:560px){#authChip{bottom:86px}}' +
    '@media(prefers-reduced-motion:reduce){.au-card,.au-logo svg,.au-spin{animation:none!important}.au-spin{border-top-color:#7DF3FF}}';

  function injectUI() {
    var st = document.createElement('style'); st.id = 'authStyle'; st.textContent = CSS;
    ov = document.createElement('div'); ov.id = 'authOverlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'เข้าสู่ระบบ');
    var root = document.documentElement; root.appendChild(st); root.appendChild(ov); root.classList.add('au-lock');
  }
  function hideOverlay() { ov.hidden = true; document.documentElement.classList.remove('au-lock'); }
  function showOverlay() { ov.hidden = false; document.documentElement.classList.add('au-lock'); }

  function view(name, d) {
    d = d || {}; showOverlay();
    if (name === 'loading') {
      ov.innerHTML = '<div class="au-card au-center"><div class="au-spin"></div><p>' + esc(d.msg || 'กำลังตรวจสอบการเข้าสู่ระบบ…') + '</p></div>';
    } else if (name === 'email') {
      ov.innerHTML = '<div class="au-card"><div class="au-logo">' + STAR + '</div><h2>เข้าสู่ระบบ</h2>' +
        '<p class="au-sub">ใส่อีเมลของคุณ เราจะส่งรหัสยืนยันให้ ไม่ต้องจำรหัสผ่าน<br>ถ้ายังไม่เคยใช้ ระบบจะสมัครให้อัตโนมัติ</p>' +
        '<form id="au-f1" novalidate><label for="au-email">อีเมล</label><input id="au-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com" value="' + esc(d.email || '') + '" required>' +
        '<div class="au-err" role="alert" aria-live="polite">' + esc(d.err || '') + '</div><button class="au-btn" type="submit">ส่งรหัสไปที่อีเมล</button></form>' +
        '<p class="au-note">เครื่องนี้จะจำการเข้าสู่ระบบไว้ ครั้งต่อไปเข้าใช้ได้เลยโดยไม่ต้องใส่รหัสอีก จนกว่าจะกดออกจากระบบ</p></div>';
      var f = ov.querySelector('#au-f1'), inp = ov.querySelector('#au-email');
      f.addEventListener('submit', function (e) { e.preventDefault(); onSend(inp.value.trim(), f); });
      setTimeout(function () { inp.focus(); }, 30);
    } else if (name === 'code') {
      ov.innerHTML = '<div class="au-card"><div class="au-logo">' + STAR + '</div><h2>ใส่รหัสยืนยัน</h2>' +
        '<p class="au-sub">เราส่งรหัสไปที่ <span class="au-mail">' + esc(d.email) + '</span><br>เปิดอีเมลแล้วนำรหัสมาใส่ที่นี่ (ถ้าไม่เจอให้ดูในสแปม)</p>' +
        '<form id="au-f2" novalidate><label for="au-code">รหัสยืนยัน</label><input id="au-code" class="au-code" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" maxlength="10" placeholder="••••••">' +
        '<div class="au-err" role="alert" aria-live="polite">' + esc(d.err || '') + '</div><button class="au-btn" type="submit">ยืนยันและเข้าสู่ระบบ</button></form>' +
        '<div class="au-row"><button class="au-link" id="au-back" type="button">เปลี่ยนอีเมล</button><button class="au-link" id="au-resend" type="button" disabled>ส่งรหัสอีกครั้ง</button></div></div>';
      var f2 = ov.querySelector('#au-f2'), c = ov.querySelector('#au-code');
      f2.addEventListener('submit', function (e) { e.preventDefault(); onVerify(d.email, c.value.replace(/\D/g, ''), f2); });
      c.addEventListener('input', function () { c.value = c.value.replace(/\D/g, ''); });
      ov.querySelector('#au-back').addEventListener('click', function () { clearInterval(cooldownTimer); view('email', { email: d.email }); });
      startCooldown(d.email, d.noCooldown ? 0 : 60);
      setTimeout(function () { c.focus(); }, 30);
    } else if (name === 'conflict') {
      ov.innerHTML = '<div class="au-card"><div class="au-logo">' + STAR + '</div><h2>พบข้อมูลสองชุด</h2>' +
        '<p class="au-sub">ข้อมูลในบัญชีกับในเครื่องนี้ไม่ตรงกัน เลือกชุดที่ต้องการใช้ต่อ อีกชุดจะไม่ถูกลบทิ้งแบบเงียบๆ</p>' +
        '<button class="au-opt" id="au-cloud"><b>ใช้ข้อมูลในบัญชี (' + d.cloudN + ' รายการ)</b><span>ข้อมูลในเครื่องนี้ (' + d.localN + ' รายการ) จะถูกสำรองไว้ในเครื่องก่อนแทนที่</span></button>' +
        '<button class="au-opt" id="au-local"><b>ใช้ข้อมูลในเครื่องนี้ (' + d.localN + ' รายการ)</b><span>ข้อมูลในบัญชี (' + d.cloudN + ' รายการ) จะถูกแทนที่ด้วยข้อมูลของเครื่องนี้</span></button></div>';
      ov.querySelector('#au-cloud').addEventListener('click', function () { d.pick('cloud'); });
      ov.querySelector('#au-local').addEventListener('click', function () { d.pick('local'); });
    }
  }

  function startCooldown(email, secs) {
    var b = ov.querySelector('#au-resend'); if (!b) return; clearInterval(cooldownTimer);
    var left = secs;
    function tick() {
      if (left > 0) { b.disabled = true; b.textContent = 'ส่งรหัสอีกครั้งใน ' + left + ' วิ'; left--; }
      else { b.disabled = false; b.textContent = 'ส่งรหัสอีกครั้ง'; clearInterval(cooldownTimer); }
    }
    tick(); if (secs > 0) cooldownTimer = setInterval(tick, 1000);
    b.onclick = function () {
      b.disabled = true; b.textContent = 'กำลังส่ง…';
      sendCode(email).then(function () { setErr('ส่งรหัสใหม่แล้ว'); left = 60; clearInterval(cooldownTimer); cooldownTimer = setInterval(tick, 1000); tick(); })
        .catch(function (e) { setErr(friendly(e)); left = 0; tick(); });
    };
  }
  function setErr(t) { var e = ov.querySelector('.au-err'); if (e) e.textContent = t || ''; }
  function busy(form, on, label) { var b = form.querySelector('.au-btn'); b.disabled = on; if (on) { b.dataset.t = b.textContent; b.textContent = label; } else if (b.dataset.t) b.textContent = b.dataset.t; }

  function friendly(e) {
    var m = String((e && (e.message || e.error_description)) || e || ''), s = e && e.status;
    if (s === 429 || /rate limit|too many|security purposes|seconds/i.test(m)) return 'ขอรหัสบ่อยเกินไป รอสักครู่แล้วลองใหม่อีกครั้ง';
    if (/expired|invalid|incorrect|token/i.test(m)) return 'รหัสไม่ถูกต้องหรือหมดอายุแล้ว ลองตรวจรหัสอีกครั้ง หรือกดส่งรหัสใหม่';
    if (/email.*(invalid|format|address)|valid email/i.test(m)) return 'รูปแบบอีเมลไม่ถูกต้อง';
    if (/fetch|network|failed to|load failed/i.test(m)) return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ลองใหม่อีกครั้ง';
    return 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง';
  }

  /* ---------- auth actions ---------- */
  function sendCode(email) {
    return sb.auth.signInWithOtp({ email: email, options: { shouldCreateUser: true } }).then(function (r) { if (r.error) throw r.error; });
  }
  function onSend(email, form) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setErr('กรุณากรอกอีเมลให้ถูกต้อง'); return; }
    busy(form, true, 'กำลังส่งรหัส…'); setErr('');
    sendCode(email).then(function () { view('code', { email: email }); })
      .catch(function (e) { busy(form, false); setErr(friendly(e)); });
  }
  function onVerify(email, token, form) {
    if (token.length < 6) { setErr('กรุณากรอกรหัสที่ได้รับทางอีเมล'); return; }
    busy(form, true, 'กำลังตรวจสอบ…'); setErr('');
    sb.auth.verifyOtp({ email: email, token: token, type: 'email' }).then(function (r) {
      if (r.error) throw r.error; if (!r.data || !r.data.session) throw new Error('no session');
      clearInterval(cooldownTimer); return enter(r.data.session);
    }).catch(function (e) { busy(form, false); setErr(friendly(e)); });
  }

  /* ---------- cloud sync ---------- */
  function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(function () { push(); }, 1500); }

  function push() {
    if (!session || pushing) return Promise.resolve({ ok: false, busy: true });
    pushing = true; setStatus('syncing');
    var uid = session.user.id, raw = lsGet(KEY), data = parse(raw) || {}, m = getMeta(), q;
    if (m.uid === uid && typeof m.rev === 'number') {
      q = sb.from(TABLE).update({ data: data, rev: m.rev + 1, updated_at: new Date().toISOString() }).eq('user_id', uid).eq('rev', m.rev).select('rev');
    } else {
      q = sb.from(TABLE).insert({ user_id: uid, data: data, rev: 1 }).select('rev');
    }
    return q.then(function (r) {
      pushing = false;
      if (r.error) {
        if (r.error.code === '23505') return reconcile().then(function () { return { ok: false, conflict: true }; });
        throw r.error;
      }
      if (!r.data || !r.data.length) return reconcile().then(function () { return { ok: false, conflict: true }; });
      var nm = getMeta(); nm.uid = uid; nm.rev = r.data[0].rev; nm.dirty = lsGet(KEY) !== raw; setMeta(nm);
      if (nm.dirty) { setStatus('pending'); schedulePush(); } else setStatus('ok');
      return { ok: true };
    }).catch(function (e) { pushing = false; console.warn('[auth] ซิงก์ไม่สำเร็จ', e); setStatus(navigator.onLine === false ? 'offline' : 'error'); return { ok: false }; });
  }

  function backupLocal() {
    var raw = lsGet(KEY); if (!raw) return; var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    lsSet(KEY + '-backup-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()), raw);
  }
  function pull(cloud, uid) {
    lsSet(KEY, JSON.stringify(cloud.data)); setMeta({ uid: uid, rev: cloud.rev, dirty: false });
    location.reload(); return new Promise(function () {});
  }
  function choose(cloud, local, uid) {
    return new Promise(function (resolve) {
      view('conflict', {
        cloudN: count(cloud.data), localN: count(local),
        pick: function (w) {
          view('loading', { msg: 'กำลังซิงก์ข้อมูล…' });
          if (w === 'cloud') { backupLocal(); resolve(pull(cloud, uid)); }
          else { setMeta({ uid: uid, rev: cloud.rev, dirty: true }); resolve(push()); }
        }
      });
    });
  }
  function reconcile() {
    var uid = session.user.id;
    return sb.from(TABLE).select('data,rev').eq('user_id', uid).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var cloud = r.data, local = parse(lsGet(KEY)), m = getMeta();
      var same = m.uid === uid && typeof m.rev === 'number', empty = isEmpty(local);
      if (!cloud) { setMeta({ uid: uid }); return empty ? null : push(); }
      if (same) {
        var cc = cloud.rev > m.rev, dirty = !!m.dirty;
        if (!cc && !dirty) return null;
        if (!cc && dirty) return push();
        if (cc && !dirty) return pull(cloud, uid);
        return choose(cloud, local, uid);
      }
      if (empty) return pull(cloud, uid);
      if (stable(local) === stable(cloud.data)) { setMeta({ uid: uid, rev: cloud.rev, dirty: false }); return null; }
      return choose(cloud, local, uid);
    });
  }

  /* ---------- chip ---------- */
  var STATUS = { local: 'ข้อมูลเก็บในเครื่องนี้', ok: 'ซิงก์ข้อมูลกับบัญชีแล้ว', syncing: 'กำลังซิงก์…', pending: 'รอซิงก์…', error: 'ซิงก์ไม่สำเร็จ จะลองใหม่อัตโนมัติ', offline: 'ออฟไลน์ — ใช้ข้อมูลในเครื่อง' };
  function setStatus(s) {
    statusState = s; if (!chip) return;
    var d = chip.querySelector('.ac-dot'), t = chip.querySelector('.ac-stat');
    if (d) d.className = 'ac-dot ' + s; if (t) t.textContent = STATUS[s] || '';
  }
  function mountChip(email, offline) {
    if (chip) return;
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { mountChip(email, offline); }); return; }
    chip = document.createElement('div'); chip.id = 'authChip';
    chip.innerHTML = '<button class="ac-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="บัญชีของฉัน">' + esc((email || '?').charAt(0)) + '<i class="ac-dot"></i></button>' +
      '<div class="ac-pop" hidden><div class="ac-mail">' + esc(email || 'โหมดออฟไลน์') + '</div><div class="ac-stat"></div><button class="ac-out" type="button">ออกจากระบบ</button></div>';
    document.body.appendChild(chip);
    var btn = chip.querySelector('.ac-btn'), pop = chip.querySelector('.ac-pop');
    btn.addEventListener('click', function () { var o = pop.hidden; pop.hidden = !o; btn.setAttribute('aria-expanded', String(o)); });
    document.addEventListener('click', function (e) { if (!chip.contains(e.target)) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    chip.querySelector('.ac-out').addEventListener('click', signOut);
    setStatus(offline ? 'offline' : (SYNC ? statusState : 'local'));
  }
  function signOut() {
    var msg = SYNC
      ? 'ออกจากระบบบนเครื่องนี้?\n\nข้อมูลในเครื่องนี้จะถูกล้างเพื่อความเป็นส่วนตัว แต่ข้อมูลยังอยู่ในบัญชี กลับมาล็อกอินแล้วข้อมูลจะกลับมาเหมือนเดิม'
      : 'ออกจากระบบบนเครื่องนี้?\n\nข้อมูลรายรับรายจ่ายยังอยู่ในเครื่องนี้ ครั้งหน้าต้องล็อกอินด้วยอีเมลอีกครั้ง';
    if (!confirm(msg)) return;
    var m = getMeta(), pre = SYNC && session && m.dirty ? push() : Promise.resolve({ ok: true });
    pre.then(function (r) {
      if (SYNC && session && !r.ok && !confirm('ข้อมูลล่าสุดยังซิงก์ไม่สำเร็จ ถ้าออกจากระบบตอนนี้ ข้อมูลส่วนนี้จะหายไป\nออกจากระบบต่อไหม?')) return;
      signingOut = true;
      var done = function () { if (SYNC) { lsDel(KEY); lsDel(META); } location.reload(); };
      try { sb.auth.signOut().then(done, done); } catch (e) { done(); }
    });
  }

  /* ---------- boot ---------- */
  function enter(s) {
    session = s; view('loading', { msg: 'กำลังซิงก์ข้อมูล…' });
    return (SYNC ? reconcile() : Promise.resolve()).catch(function (e) { console.warn('[auth] อ่านข้อมูลบัญชีไม่ได้', e); setStatus(navigator.onLine === false ? 'offline' : 'error'); })
      .then(function () { ready = true; hideOverlay(); mountChip(s.user.email); setStatus(SYNC ? (statusState === 'error' || statusState === 'offline' ? statusState : 'ok') : 'local'); });
  }
  function hasStoredToken() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.+-auth-token$/.test(k)) return true; } } catch (e) {}
    return false;
  }
  function loadSDK() {
    return new Promise(function (res, rej) {
      if (window.supabase && window.supabase.createClient) return res();
      var s = document.createElement('script'); s.src = SDK; s.onload = res; s.onerror = function () { rej(new Error('sdk')); }; document.head.appendChild(s);
    });
  }
  function boot() {
    injectUI(); view('loading');
    loadSDK().then(function () {
      sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      sb.auth.onAuthStateChange(function (ev) {
        if (ev === 'SIGNED_OUT' && session && !signingOut) { session = null; ready = false; if (chip) { chip.remove(); chip = null; } view('email'); }
      });
      return sb.auth.getSession().then(function (r) { if (r.error) throw r.error; return r.data.session; });
    }).then(function (s) { if (s) return enter(s); view('email'); })
      .catch(function (e) {
        console.warn('[auth]', e);
        if (hasStoredToken()) { ready = false; hideOverlay(); mountChip(null, true); }   // ออฟไลน์แต่เคยล็อกอินไว้ → ใช้ข้อมูลในเครื่องต่อได้
        else view('email', { err: 'เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่' });
      });
    window.addEventListener('online', function () { if (SYNC && session && getMeta().dirty) push(); });
    document.addEventListener('visibilitychange', function () { if (SYNC && document.visibilityState === 'hidden' && session && ready && getMeta().dirty) push(); });
  }
  boot();
})();
