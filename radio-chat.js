/* radio-chat.js — live chat for thesynagogues.com/radio
 * Shows only while a show is live (and for 5 minutes after it ends). Listeners need only a name.
 * Mounts into <div id="rdChat"></div>. Talks to the radio server at radio.thesynagogues.com.
 */
(function () {
  'use strict'
  var HOST = 'wss://radio.thesynagogues.com/api/chat/listen'
  var mount = document.getElementById('rdChat')
  if (!mount || !('WebSocket' in window)) return

  // ── Styles (scoped .rdc-) ─────────────────────────────────────────────────
  var css = [
    '.rdc{margin-top:24px;display:none}',
    '.rdc.is-open{display:block}',
    '.rdc-card{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:var(--r-xl,20px);overflow:hidden;backdrop-filter:blur(6px)}',
    '.rdc-head{display:flex;align-items:center;gap:12px;padding:18px 22px;border-bottom:1px solid rgba(255,255,255,.08);flex-wrap:wrap}',
    '.rdc-title{font-family:var(--font-display,Georgia,serif);font-size:24px;color:#fff;margin:0}',
    '.rdc-live{display:inline-flex;align-items:center;gap:7px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;background:rgba(229,72,77,.16);color:#ff6b70}',
    '.rdc-live i{width:7px;height:7px;border-radius:50%;background:currentColor;animation:rdcPulse 1.4s infinite}',
    '.rdc-live.is-ending{background:rgba(200,150,12,.16);color:var(--gold-light,#e8b84b)}',
    '.rdc-live.is-ending i{animation:none}',
    '@keyframes rdcPulse{50%{opacity:.35}}',
    '.rdc-sub{color:rgba(255,255,255,.55);font-size:13px;margin-left:auto}',
    '.rdc-list{height:340px;overflow-y:auto;padding:14px 22px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}',
    '.rdc-empty{color:rgba(255,255,255,.45);font-size:14px;text-align:center;margin:auto}',
    '.rdc-msg{max-width:85%;line-height:1.45;font-size:15px;color:#fff;word-wrap:break-word}',
    '.rdc-msg b{display:block;font-size:12px;font-weight:700;color:rgba(255,255,255,.6);margin-bottom:2px}',
    '.rdc-msg time{font-weight:400;color:rgba(255,255,255,.35);margin-left:6px}',
    '.rdc-msg.is-mine{align-self:flex-end;text-align:right}',
    '.rdc-msg.is-mine span{background:rgba(69,106,2,.35)}',
    '.rdc-msg span{display:inline-block;padding:8px 12px;border-radius:14px;background:rgba(255,255,255,.07);text-align:left}',
    '.rdc-msg.is-studio span{background:rgba(200,150,12,.2);border:1px solid rgba(200,150,12,.4)}',
    '.rdc-msg.is-studio b{color:var(--gold-light,#e8b84b)}',
    '.rdc-msg.is-studio b::after{content:"STUDIO";margin-left:6px;font-size:9px;letter-spacing:.14em;padding:1px 5px;border-radius:3px;background:var(--gold,#c8960c);color:#fff}',
    '.rdc-form{display:flex;gap:10px;padding:14px 22px 18px;border-top:1px solid rgba(255,255,255,.08);flex-wrap:wrap}',
    '.rdc-form input{flex:1;min-width:0;font:inherit;font-size:16px;color:#fff;background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:12px 14px}',
    '.rdc-form input:focus{outline:2px solid rgba(232,184,75,.5);border-color:transparent}',
    '.rdc-form input::placeholder{color:rgba(255,255,255,.4)}',
    '.rdc-name{flex:0 1 170px!important}',
    '.rdc-btn{border:0;border-radius:12px;padding:12px 20px;font:inherit;font-weight:700;cursor:pointer;background:var(--gold,#c8960c);color:#fff}',
    '.rdc-btn:disabled{opacity:.5;cursor:not-allowed}',
    '.rdc-note{width:100%;font-size:13px;color:rgba(255,255,255,.55);margin:0}',
    '.rdc-note.is-err{color:#ff8a8e}',
    '.rdc-who{font-size:13px;color:rgba(255,255,255,.55);width:100%}',
    '.rdc-who button{background:none;border:0;color:var(--gold-light,#e8b84b);cursor:pointer;font:inherit;padding:0;text-decoration:underline}',
    '.rdc-ts{width:100%}.rdc-ts:empty{display:none}',
    '@media (max-width:560px){.rdc-list{height:300px;padding:12px 16px}.rdc-head,.rdc-form{padding-left:16px;padding-right:16px}.rdc-name{flex:1 1 100%!important}}'
  ].join('')
  var style = document.createElement('style'); style.textContent = css; document.head.appendChild(style)

  mount.className = 'rdc'
  mount.innerHTML =
    '<section class="rdc-card" aria-labelledby="rdcTitle">' +
      '<div class="rdc-head"><h2 class="rdc-title" id="rdcTitle">Live chat</h2>' +
        '<span class="rdc-live" id="rdcBadge"><i></i><span id="rdcBadgeText">Live</span></span>' +
        '<span class="rdc-sub" id="rdcSub">Be kind — messages are seen by the studio</span></div>' +
      '<div class="rdc-list" id="rdcList" aria-live="polite"><p class="rdc-empty" id="rdcEmpty">No messages yet — say hello!</p></div>' +
      '<form class="rdc-form" id="rdcForm" autocomplete="off">' +
        '<input class="rdc-name" id="rdcName" maxlength="30" placeholder="Your name" aria-label="Your name" />' +
        '<input id="rdcText" maxlength="300" placeholder="Type a message…" aria-label="Message" />' +
        '<button class="rdc-btn" id="rdcSend" type="submit">Send</button>' +
        '<div class="rdc-ts" id="rdcTs"></div>' +
        '<p class="rdc-who" id="rdcWho" hidden></p>' +
        '<p class="rdc-note" id="rdcNote" role="status"></p>' +
      '</form>' +
    '</section>'

  var $ = function (id) { return document.getElementById(id) }
  var list = $('rdcList'), empty = $('rdcEmpty'), form = $('rdcForm'), nameEl = $('rdcName'), textEl = $('rdcText'),
      sendBtn = $('rdcSend'), note = $('rdcNote'), who = $('rdcWho')
  var store = {
    get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } },
    set: function (k, v) { try { localStorage.setItem(k, v) } catch (e) {} }
  }
  var device = store.get('rdcDevice')
  if (!device) { device = Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('rdcDevice', device) }
  var myName = store.get('rdcName') || ''
  var mine = {}           // ids of messages sent from this page
  var ws = null, tries = 0, closesAt = null, tick = null, pingTimer = null
  // Human check (Cloudflare Turnstile). The radio server says whether it's switched on.
  var siteKey = null, verified = true, tsWidget = null, tsLoading = null, isOpen = false

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve()
    if (tsLoading) return tsLoading
    tsLoading = new Promise(function (resolve, reject) {
      window.rdcTurnstileReady = resolve
      var sc = document.createElement('script')
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=rdcTurnstileReady'
      sc.async = true; sc.onerror = reject
      document.head.appendChild(sc)
    })
    return tsLoading
  }

  function updateSend() {
    sendBtn.disabled = !verified
    if (!verified && isOpen) say('Checking you\u2019re human\u2026')
  }

  function beginCheck() {
    if (verified || !siteKey || !isOpen) return
    updateSend()
    loadTurnstile().then(function () {
      if (verified) return
      if (tsWidget !== null) { try { window.turnstile.reset(tsWidget) } catch (e) {} return }
      tsWidget = window.turnstile.render('#rdcTs', {
        sitekey: siteKey, theme: 'dark', appearance: 'interaction-only', action: 'radio-chat',
        callback: function (token) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'verify', token: token, device: device })) },
        'error-callback': function () { say('The human check could not load. Please refresh the page.', true) },
        'expired-callback': function () { if (!verified) beginCheck() }
      })
    }).catch(function () { say('The human check could not load. Please refresh the page.', true) })
  }

  function checkIn() {
    // Use a pass from an earlier check on this device if we have one, otherwise run Turnstile.
    if (!siteKey) { verified = true; updateSend(); say(''); return }
    verified = false; updateSend()
    var pass = store.get('rdcPass')
    if (pass && ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'pass', pass: pass, device: device }))
    else beginCheck()
  }

  function onVerified(pass) {
    verified = true
    if (pass) store.set('rdcPass', pass)
    if (tsWidget !== null && window.turnstile) { try { window.turnstile.remove(tsWidget) } catch (e) {} tsWidget = null }
    updateSend(); say('')
  }

  function showName() {
    if (myName) {
      nameEl.hidden = true
      who.hidden = false
      who.innerHTML = ''
      who.appendChild(document.createTextNode('Chatting as ' + myName + ' · '))
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'change'
      b.onclick = function () { myName = ''; showName(); nameEl.focus() }
      who.appendChild(b)
    } else { nameEl.hidden = false; who.hidden = true; nameEl.value = '' }
  }
  showName()

  function fmtTime(iso) {
    try { return new Date(iso).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' }) } catch (e) { return '' }
  }
  function atBottom() { return list.scrollHeight - list.scrollTop - list.clientHeight < 80 }

  function add(m) {
    if (document.getElementById('rdc-' + m.id)) return
    var stick = atBottom()
    var el = document.createElement('div')
    el.id = 'rdc-' + m.id
    el.className = 'rdc-msg' + (m.role === 'studio' ? ' is-studio' : '') + (mine[m.id] ? ' is-mine' : '')
    var b = document.createElement('b'); b.textContent = m.name
    var t = document.createElement('time'); t.textContent = fmtTime(m.at); b.appendChild(t)
    var span = document.createElement('span'); span.textContent = m.text
    el.appendChild(b); el.appendChild(span)
    list.appendChild(el)
    empty.style.display = 'none'
    if (stick) list.scrollTop = list.scrollHeight
  }

  function remove(id) {
    var el = document.getElementById('rdc-' + id)
    if (el) el.remove()
    if (!list.querySelector('.rdc-msg')) empty.style.display = ''
  }

  function setOpen(open) {
    var was = isOpen
    isOpen = open
    mount.classList.toggle('is-open', open)
    if (open && !was && !verified) checkIn()
    if (!open) { list.querySelectorAll('.rdc-msg').forEach(function (e) { e.remove() }); empty.style.display = '' }
  }

  function setClosing(at) {
    closesAt = at
    clearInterval(tick)
    var badge = $('rdcBadge'), text = $('rdcBadgeText')
    if (!at) { badge.classList.remove('is-ending'); text.textContent = 'Live'; return }
    badge.classList.add('is-ending')
    var upd = function () {
      var s = Math.max(0, Math.round((closesAt - Date.now()) / 1000))
      text.textContent = 'Closes in ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2)
    }
    upd(); tick = setInterval(upd, 1000)
  }

  function say(msg, isErr) { note.textContent = msg || ''; note.classList.toggle('is-err', !!isErr) }

  function connect() {
    ws = new WebSocket(HOST)
    ws.onopen = function () {
      tries = 0
      clearInterval(pingTimer)
      pingTimer = setInterval(function () { if (ws.readyState === 1) ws.send('{"type":"ping"}') }, 25000)
    }
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data) } catch (e) { return }
      if (m.type === 'hello') {
        siteKey = m.turnstile || null
        verified = !siteKey
        isOpen = false
      }
      if (m.type === 'hello' || m.type === 'opened') {
        setOpen(m.open !== false)
        if (m.open === false) return
        list.querySelectorAll('.rdc-msg').forEach(function (e) { e.remove() })
        ;(m.messages || []).forEach(add)
        if (!m.messages || !m.messages.length) empty.style.display = ''
        list.scrollTop = list.scrollHeight
        setClosing(m.closesAt)
      } else if (m.type === 'status') {
        setOpen(m.open); setClosing(m.closesAt)
      } else if (m.type === 'closed') {
        setClosing(null); setOpen(false)
      } else if (m.type === 'msg') {
        add(m.msg)
      } else if (m.type === 'deleted') {
        remove(m.id)
      } else if (m.type === 'verified') {
        onVerified(m.pass)
      } else if (m.type === 'verify-needed') {
        store.set('rdcPass', '')
        verified = false; beginCheck()
      } else if (m.type === 'verify-failed') {
        say('That check didn\u2019t work — please try again.', true)
        beginCheck()
      } else if (m.type === 'sent') {
        sendBtn.disabled = false; say('')
        if (m.id) { mine[m.id] = true; var el = document.getElementById('rdc-' + m.id); if (el) el.classList.add('is-mine') }
      } else if (m.type === 'error') {
        sendBtn.disabled = !verified; say(m.message, true)
      }
    }
    ws.onclose = function () {
      clearInterval(pingTimer)
      setTimeout(connect, Math.min(30000, 1000 * Math.pow(2, tries++)))
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault()
    if (!myName) {
      var n = nameEl.value.trim()
      if (n.length < 2) { say('Please enter your name first.', true); nameEl.focus(); return }
      myName = n; store.set('rdcName', n); showName()
    }
    var text = textEl.value.trim()
    if (!text) return
    if (!ws || ws.readyState !== 1) { say('Reconnecting… please try again in a moment.', true); return }
    if (!verified) { beginCheck(); return }
    ws.send(JSON.stringify({ type: 'send', name: myName, text: text, device: device }))
    textEl.value = ''
    sendBtn.disabled = true
    setTimeout(function () { sendBtn.disabled = !verified }, 2500)
  })

  connect()
})()
