/* Project scenes. Each is an animated explanation of the method, not output from the published system. */
(function () {
  'use strict'
  const CYAN = '#22d3ee', PINK = '#f472b6', AMBER = '#fbbf24', VIOLET = '#a78bfa', INK = '#070b14', TEXT = '#e8edf7'
  /* One switch pauses every scene. Reduced motion starts paused; the pointer still works. */
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let playing = !calm.matches
  document.documentElement.classList.add('scenes')
  const still = () => !playing
  const toggles = Array.from(document.querySelectorAll('[data-toggle]'))
  const name = () => { document.documentElement.classList.toggle('paused', !playing); toggles.forEach(b => { b.textContent = playing ? 'Pause all' : 'Play all'; b.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' all animations') }) }
  toggles.forEach(b => b.addEventListener('click', () => { playing = !playing; name() }))
  if (calm.addEventListener) calm.addEventListener('change', () => { playing = !calm.matches; name() })
  name()
  const clamp = x => Math.max(0, Math.min(1, x))
  const status = document.createElement('p'); status.className = 'sr'; status.setAttribute('role', 'status'); document.body.append(status)
  /* Buttons under a picture. The result is also spoken to screen readers. */
  const act = (name, run) => { const b = document.querySelector('[data-act="' + name + '"]'); if (b) b.addEventListener('click', () => { status.textContent = run(b) || '' }) }
  const press = (b, on) => { b.setAttribute('aria-pressed', on); return on }

  /* s.v is the visitor's position from 0 to 1, or null while the scene plays by itself.
     o.map turns a mouse position into s.v. o.grab picks something up, o.move drags it, o.tap is a click.
     o.scrub false means the picture itself does not move the slider. */
  function scene (id, draw, o) {
    const c = document.getElementById(id)
    o = o || {}
    const ctx = c.getContext('2d'), s = { t: 3, dt: 0, W: 0, H: 0, v: null, out: 0, ctx }, range = document.getElementById(id + '-r')
    let visible = false, last = 0, held = 0, down = null, next = null
    const paint = s.paint = () => { if (!s.W) return; ctx.setTransform(s.d, 0, 0, s.d, 0, 0); ctx.clearRect(0, 0, s.W, s.H); draw(s); if (document.activeElement !== range || s.v === null) range.value = Math.round(s.out * 100); if (s.v !== null && s.say) range.setAttribute('aria-valuetext', s.say) }
    const fit = () => {
      s.d = Math.min(devicePixelRatio || 1, 2); s.W = c.clientWidth; s.H = c.clientHeight
      c.width = s.W * s.d; c.height = s.H * s.d
      if (o.size && s.W) o.size(s)
      paint()
    }
    const hold = s.hold = v => { s.v = clamp(v); held = performance.now(); if (still()) paint() }
    const spot = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const scrub = (e, x, y) => { if (o.scrub !== false) hold(o.map && e.pointerType === 'mouse' ? o.map(x / s.W, y / s.H) : x / s.W) }
    c.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button) return
      const [x, y] = spot(e)
      down = { x, y, t: performance.now(), far: false }
      s.drag = o.grab ? o.grab(s, x, y, e.pointerType) : null
      if (s.drag) { c.setPointerCapture(e.pointerId); o.move(s, x, y); paint() } else scrub(e, x, y)
    })
    c.addEventListener('pointermove', e => {
      if (!e.isPrimary) return
      const [x, y] = spot(e)
      if (down && Math.hypot(x - down.x, y - down.y) > 8) down.far = true
      if (s.drag) { // at most one move for each screen refresh
        if (!next) requestAnimationFrame(carry)
        next = [x, y]; return
      }
      if (o.grab && e.pointerType === 'mouse') c.style.cursor = o.grab(s, x, y, 'mouse') ? o.cursor || 'grab' : ''
      scrub(e, x, y)
    })
    const carry = () => { if (next && s.drag) { o.move(s, ...next); paint() } next = null }
    const end = e => {
      if (!e.isPrimary) return
      carry()
      if (e.type === 'pointerup' && down && !down.far && !s.drag && o.tap && performance.now() - down.t < 600) { o.tap(s, ...spot(e)); paint() }
      if (s.drag && o.drop) { o.drop(s); paint() }
      down = s.drag = null
    }
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end)
    // A finger that picks something up moves it. Anywhere else, the page still scrolls.
    c.addEventListener('touchstart', e => { if (s.drag) e.preventDefault() }, { passive: false })
    c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && o.scrub !== false && !s.drag) s.v = null })
    range.addEventListener('input', () => hold(range.value / 100))
    new ResizeObserver(fit).observe(c)
    document.fonts.load('600 16px "JetBrains Mono"').then(fit, () => {})
    new IntersectionObserver(e => { visible = e[0].isIntersecting }).observe(c)
    const loop = t => {
      requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      if (!visible || document.hidden || still()) return
      // A slider or touch position is held for five seconds, then the scene plays on.
      if (s.v !== null && t - held > 5000 && !s.drag && (o.scrub === false || !c.matches(':hover'))) s.v = null
      s.t += dt; s.dt = dt; paint()
    }
    requestAnimationFrame(loop)
    return s
  }
  const text = (ctx, s, x, y, col, size, align) => {
    ctx.font = '600 ' + (size || 16) + 'px "JetBrains Mono", monospace'
    // A caption that would run past the picture is set smaller.
    const room = align ? x - 8 : ctx.canvas.clientWidth - x - 8, w = ctx.measureText(s).width
    if (w > room) ctx.font = '600 ' + Math.max(10, (size || 16) * room / w) + 'px "JetBrains Mono", monospace'
    ctx.textAlign = align || 'left'; ctx.fillStyle = col; ctx.fillText(s, x, y)
  }
  const ease = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 4)

  /* ----- Illustrated people. Nobody here is real. Units: the head is one unit from centre to chin. ----- */
  const FOLK = [
    { skin: '#c99068', hair: '#2a2136', style: 'long', top: '#2b8fb0' },
    { skin: '#efc5a6', hair: '#7a4a33', style: 'short', top: '#6a5fc0' },
    { skin: '#8d5a3e', hair: '#1d1722', style: 'curly', top: '#d9a441' },
    { skin: '#e2ae88', hair: '#4a5a9c', style: 'scarf', top: '#3b4a86' },
    { skin: '#a8714d', hair: '#221a26', style: 'beard', top: '#c3cce0' },
    { skin: '#f3d3ba', hair: '#c3c8d6', style: 'bun', top: '#c9709c', glasses: true }
  ]
  const oval = (c, x, y, a, b, col) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = col; c.fill() }
  const blend = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
  const dark = (h, k) => 'rgb(' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * k)).join() + ')'
  /* Kept deliberately simple: dot eyes and a small mouth. More detail starts to look uncanny. */
  function features (c, p, open, blink) {
    const dot = '#21182a'
    c.lineCap = 'round'
    for (const d of [-1, 1]) {
      const x = d * 0.3
      if (blink) { c.strokeStyle = dot; c.lineWidth = 0.06; c.beginPath(); c.moveTo(x - 0.09, 0.03); c.lineTo(x + 0.09, 0.03); c.stroke() } else oval(c, x, 0.02, 0.085, 0.1, dot)
      if (p.glasses) { c.strokeStyle = '#4a4560'; c.lineWidth = 0.045; c.beginPath(); c.ellipse(x, 0.02, 0.21, 0.21, 0, 0, 7); c.stroke() }
    }
    if (p.glasses) { c.beginPath(); c.moveTo(-0.09, 0); c.lineTo(0.09, 0); c.stroke() }
    if (open > 0.12) { // an open smile
      c.fillStyle = p.style === 'beard' ? '#e9b9a4' : dot
      c.beginPath(); c.moveTo(-0.19, 0.38); c.quadraticCurveTo(0, 0.42, 0.19, 0.38); c.bezierCurveTo(0.17, 0.42 + open * 0.42, -0.17, 0.42 + open * 0.42, -0.19, 0.38); c.fill()
    } else {
      c.strokeStyle = p.style === 'beard' ? '#e9b9a4' : dot; c.lineWidth = 0.06
      c.beginPath(); c.moveTo(-0.17, 0.4); c.quadraticCurveTo(0, 0.54, 0.17, 0.4); c.stroke()
    }
  }
  /* m: { open, blink, swap }. swap draws the face from another description, which is what a forged frame does. */
  function person (c, p, x, y, r, m) {
    m = m || {}
    c.save(); c.translate(x, y); c.scale(r, r)
    const h = p.style, q = m.swap || p
    if (h === 'long') { c.fillStyle = p.hair; c.beginPath(); c.moveTo(-0.98, 1.25); c.bezierCurveTo(-1.15, 0, -1.05, -1.22, 0, -1.22); c.bezierCurveTo(1.05, -1.22, 1.15, 0, 0.98, 1.25); c.closePath(); c.fill() }
    if (h === 'bun') { oval(c, 0, -1.22, 0.36, 0.32, dark(p.hair, 0.85)) }
    if (h === 'curly') for (let a = -3.5; a <= 0.4; a += 0.39) oval(c, Math.cos(a) * 0.8, Math.sin(a) * 0.86 - 0.12, 0.31, 0.31, p.hair)
    c.fillStyle = p.top
    c.beginPath(); c.moveTo(-1.75, 6); c.lineTo(-1.7, 2.1); c.quadraticCurveTo(-1.6, 1.45, -0.75, 1.3); c.lineTo(0.75, 1.3); c.quadraticCurveTo(1.6, 1.45, 1.7, 2.1); c.lineTo(1.75, 6); c.fill()
    if (h === 'scarf') { oval(c, 0, 0.12, 1.02, 1.28, p.hair); oval(c, 0, 1.2, 0.95, 0.5, dark(p.hair, 0.82)) } else {
      c.fillStyle = dark(p.skin, 0.8); c.beginPath(); c.moveTo(-0.33, 0.7); c.lineTo(0.33, 0.7); c.lineTo(0.42, 1.34); c.quadraticCurveTo(0, 1.72, -0.42, 1.34); c.fill()
      for (const d of [-1, 1]) oval(c, d * 0.8, 0.06, 0.13, 0.2, dark(p.skin, 0.88))
    }
    oval(c, 0, 0, 0.82, 0.96, q.skin) // a forged frame changes the face but not the hair or neck
    if (q.style === 'beard') { c.fillStyle = q.hair; c.beginPath(); c.moveTo(-0.79, 0.12); c.quadraticCurveTo(-0.76, 1.1, 0, 1.1); c.quadraticCurveTo(0.76, 1.1, 0.79, 0.12); c.quadraticCurveTo(0.56, 0.42, 0, 0.36); c.quadraticCurveTo(-0.56, 0.42, -0.79, 0.12); c.fill() }
    if (h !== 'scarf' && h !== 'curly') {
      c.fillStyle = p.hair; c.beginPath(); c.moveTo(-0.86, 0.02); c.bezierCurveTo(-1, -1.3, 1, -1.3, 0.86, 0.02)
      if (h === 'long' || h === 'bun') { c.bezierCurveTo(0.72, -0.42, 0.4, -0.6, 0, -0.74); c.bezierCurveTo(-0.4, -0.6, -0.72, -0.42, -0.86, 0.02) } else { c.bezierCurveTo(0.74, -0.32, 0.68, -0.5, 0.45, -0.52); c.bezierCurveTo(0, -0.42, -0.4, -0.5, -0.66, -0.56); c.bezierCurveTo(-0.74, -0.4, -0.78, -0.2, -0.86, 0.02) }
      c.fill()
    }
    if (h === 'scarf') { c.strokeStyle = dark(p.hair, 1.2); c.lineWidth = 0.14; c.beginPath(); c.ellipse(0, 0.04, 0.82, 1, 0, 0, 7); c.stroke() }
    features(c, q, m.open || 0, m.blink)
    c.restore()
  }

  /* ----- Deepfake detection: forge any frame, and it is compared with the first one ----- */
  ;(function () {
    const F = 9, LIMIT = 11.5, Z = 120, thumbs = [], score = []
    let who = 0, forged = [0, 0, 0, 1, 1, 0, 0, 0, 0], main
    // A forged face is the same person drawn slightly wrong: an off colour and changed glasses.
    const other = () => { const p = FOLK[who]; return Object.assign({}, p, { skin: blend(p.skin, '#8a7bf0', 0.32), glasses: !p.glasses }) }
    const pose = f => ({ open: 0.5 * Math.abs(Math.sin(f * 1.9)), blink: Math.round(f) === 7 })
    const back = (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1b2a52'); g.addColorStop(1, '#33205a'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
    function measure () {
      let first = null
      for (let i = 0; i < F; i++) {
        const c = thumbs[i] || (thumbs[i] = document.createElement('canvas')); c.width = c.height = Z
        const x = c.getContext('2d', { willReadFrequently: true })
        back(x, Z, Z)
        person(x, FOLK[who], Z / 2, Z * 0.46, Z * 0.33, Object.assign(pose(i), { swap: forged[i] ? other() : null }))
        // The score is the average colour difference inside the face, read from the drawn pixels.
        const d = x.getImageData(Z * 0.28, Z * 0.25, Z * 0.44, Z * 0.46).data
        first = first || d
        let sum = 0
        for (let j = 0; j < d.length; j += 4) sum += Math.abs(d[j] - first[j]) + Math.abs(d[j + 1] - first[j + 1]) + Math.abs(d[j + 2] - first[j + 2])
        score[i] = sum / (d.length / 4) / 3
      }
    }
    measure()
    const count = () => { const n = score.filter(v => v > LIMIT).length; return n + (n === 1 ? ' frame does' : ' frames do') + ' not match' }
    const flip = i => { if (i > 0) { forged[i] = forged[i] ? 0 : 1; measure() } }
    main = scene('p-deepfake', s => {
      const { ctx, W, H } = s, f = s.v !== null ? Math.min(F - 1, s.v * F - 0.5) : (F - 1) * (0.5 - 0.5 * Math.cos(s.t * 0.4)), cur = Math.max(0, Math.round(f))
      s.out = s.v !== null ? s.v : (cur + 0.5) / F
      const bad = score[cur] > LIMIT
      s.say = 'Frame ' + (cur + 1) + ' of ' + F + (cur ? bad ? ', does not match' : ', consistent' : ', the reference')
      const cell = (W - 24) / F, th = Math.min(cell - 6, H * 0.16), bh = H * 0.09, band = th + bh + (W < 480 ? 46 : 54), top = H - band
      back(ctx, W, H)
      const r = top * 0.32, x = W / 2 + Math.sin(f * 0.8) * r * 0.16, y = top * 0.51
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, top); ctx.clip()
      oval(ctx, W * 0.18, top * 0.2, top * 0.5, top * 0.5, 'rgba(34,211,238,.07)'); oval(ctx, W * 0.86, top * 0.7, top * 0.6, top * 0.6, 'rgba(244,114,182,.07)')
      person(ctx, FOLK[who], x, y, r, Object.assign(pose(cur), { swap: forged[cur] ? other() : null }))
      ctx.restore()
      if (bad) { ctx.strokeStyle = PINK; ctx.lineWidth = 3; ctx.strokeRect(x - r * 0.72, y - r * 0.58, r * 1.44, r * 1.5) }
      ctx.fillStyle = INK; ctx.fillRect(0, top, W, band)
      const max = Math.max(...score, LIMIT * 2)
      for (let i = 0; i < F; i++) {
        const cx = 12 + cell * (i + 0.5), hot = score[i] > LIMIT, h = Math.max(3, score[i] / max * bh), ty = H - 10 - th
        ctx.globalAlpha = i === cur ? 1 : 0.65
        ctx.drawImage(thumbs[i], cx - th / 2, ty, th, th)
        ctx.fillStyle = hot ? PINK : CYAN; ctx.fillRect(cx - th / 2, ty - 5 - h, th, h)
        ctx.strokeStyle = i === cur ? '#fff' : hot ? PINK : 'rgba(255,255,255,.25)'; ctx.lineWidth = i === cur ? 3 : 1.5
        ctx.strokeRect(cx - th / 2, ty, th, th)
        ctx.globalAlpha = 1
      }
      const z = W < 480 ? 13 : 15
      text(ctx, 'Frame ' + (cur + 1) + (cur ? bad ? ': does not match' : ': consistent' : ': reference'), 14, top + 22, bad ? PINK : TEXT, z)
      if (W > 520) text(ctx, count(), W - 14, top + 22, '#a9b4cc', z, 'right')
    }, { tap: (s, x) => { const i = Math.min(F - 1, Math.floor(x / s.W * F)); flip(i); s.hold((i + 0.5) / F) } })
    act('forge', () => {
      const free = forged.map((v, i) => v || !i ? 0 : i).filter(Boolean)
      if (!free.length) return 'Every frame after the first is already forged.'
      const i = free[Math.floor(Math.random() * free.length)]
      flip(i); main.hold((i + 0.5) / F); main.paint(); return main.say + '. ' + count()
    })
    act('unforge', () => { forged = forged.map(() => 0); measure(); main.paint(); return 'All forgeries removed. ' + count() })
    act('person', () => { who = (who + 1) % FOLK.length; measure(); main.paint(); return 'New person. ' + count() })
  })()

  /* ----- Face detection: a small working detector on a drawn street. Flat areas are dropped first,
     a tiny neural network checks the rest, coarsely and then closely where it looks promising, and overlapping matches become one box.
     The network was trained only on these drawn people, so it is not the published one. ----- */
  ;(function () {
    const N = 12, HID = 14, SIZES = [9, 12, 15], SIDE = 1.5, MATCH = 2, FLAT = 350, HINT = -4, SHARP = 4
    const work = document.createElement('canvas'), wx = work.getContext('2d', { willReadFrequently: true })
    const street = document.createElement('canvas'), small = document.createElement('canvas')
    const gray = d => { const g = new Float32Array(d.length / 4); for (let i = 0; i < g.length; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; return g }
    // 144 inputs, 14 hidden units, 1 output, stored as whole numbers from -127 to 127.
    const net = Int8Array.from(atob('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'), q => q.charCodeAt(0)), [S1, S2, S3, S4] = [0.0054655, 0.0064746, 0.020138, 0.0033849]
    const D = N * N, A1 = new Float32Array(D * HID), B1 = [], A2 = []
    for (let h = 0; h < HID; h++) { for (let i = 0; i < D; i++) A1[h * D + i] = net[i * HID + h] * S1; B1.push(net[D * HID + h] * S2); A2.push(net[(D + 1) * HID + h] * S3) }
    const last = net[(D + 2) * HID] * S4
    const face = q => {
      let out = last
      for (let h = 0, k = 0; h < HID; h++) { let v = B1[h]; for (let i = 0; i < D; i++, k++) v += q[i] * A1[k]; if (v > 0) out += v * A2[h] }
      return out
    }
    let folk = [], blurred = false, seed = 5, wide = 0, res = null, main = null
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    function cast () {
      const n = Math.max(3, Math.min(6, Math.round(wide / 32))), from = Math.floor(rnd() * 6)
      folk = Array.from({ length: n }, (_, i) => {
        const r = SIZES[Math.floor(rnd() * 3)]
        return { p: FOLK[(from + i) % 6], x: (i + 0.5 + (rnd() - 0.5) * 0.25) / n * wide, y: 24 + r * 1.6 + rnd() * 8, r, open: rnd() < 0.3 ? 0.5 : 0 }
      })
    }
    /* Units: the picture is 100 high. */
    const towns = {}
    function paintTown (c) {
      const g = c.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, '#131d3d'); g.addColorStop(1, '#3a2a63'); c.fillStyle = g; c.fillRect(0, 0, wide, 100)
      oval(c, wide * 0.84, 15, 7, 7, '#e9e4d0') // the moon: round, and not a face
      for (let i = 0, x = -4; x < wide; i++) {
        const w = 15 + (i * 7) % 9, h = 38 + (i * 23) % 34
        c.fillStyle = i % 2 ? '#1c2850' : '#22305c'; c.fillRect(x, 88 - h, w, h)
        for (let a = x + 3; a < x + w - 3; a += 5) for (let b = 92 - h; b < 84; b += 7) { c.fillStyle = (Math.round(a * 3 + b * 5 + i)) % 4 ? '#2b3a6b' : '#b9924a'; c.fillRect(a, b, 2.4, 3.4) }
        x += w + 1
      }
      c.fillStyle = '#4a5b86'; c.fillRect(wide * 0.06, 30, 1.4, 60); oval(c, wide * 0.06 + 0.7, 28, 6.5, 6.5, '#e8edf7') // a street clock
      c.strokeStyle = '#20141a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(wide * 0.06 + 0.7, 24); c.lineTo(wide * 0.06 + 0.7, 28); c.lineTo(wide * 0.06 + 3.7, 29.5); c.stroke()
      c.fillStyle = '#141c36'; c.fillRect(0, 86, wide, 14)
    }
    // The buildings never change, so they are drawn once for each size and reused.
    function paintStreet (c, h) {
      let q = towns[h]
      if (!q || q.wide !== wide) {
        q = towns[h] = document.createElement('canvas'); q.wide = wide; q.height = h; q.width = Math.round(wide / 100 * h)
        const x = q.getContext('2d', { willReadFrequently: h === 160 }); x.setTransform(h / 100, 0, 0, h / 100, 0, 0); paintTown(x)
      }
      c.drawImage(q, 0, 0, q.width * 100 / h, 100)
      folk.slice().sort((a, b) => a.r - b.r).forEach(f => person(c, f.p, f.x, f.y, f.r, { open: f.open }))
    }
    function render (cv, h) {
      cv.height = h; cv.width = Math.round(wide / 100 * h)
      const c = cv === work ? wx : cv.getContext('2d')
      if (blurred) {
        // Shrinking and enlarging loses the detail, like a poor camera.
        small.height = 26; small.width = Math.round(wide * 0.26); const q = small.getContext('2d'); q.setTransform(0.26, 0, 0, 0.26, 0, 0); paintStreet(q, 26)
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(small, 0, 0, cv.width, cv.height)
      } else { c.setTransform(h / 100, 0, 0, h / 100, 0, 0); paintStreet(c, h) }
      c.setTransform(1, 0, 0, 1, 0, 0)
    }
    function detect () {
      render(work, 160)
      const w = work.width, h = 160, g = gray(wx.getImageData(0, 0, w, h).data), A = new Float64Array((w + 1) * (h + 1)), B = new Float64Array(A.length)
      let edge = 0
      for (let y = 0; y < h; y++) for (let x = 0, a = 0, b = 0; x < w; x++) {
        const i = y * w + x, v = g[i]; a += v; b += v * v
        A[(y + 1) * (w + 1) + x + 1] = A[y * (w + 1) + x + 1] + a; B[(y + 1) * (w + 1) + x + 1] = B[y * (w + 1) + x + 1] + b
        if (x && y && x < w - 1 && y < h - 1) edge += Math.abs(4 * v - g[i - 1] - g[i + 1] - g[i - w] - g[i + w])
      }
      const box = (T, x, y, k) => T[(y + k) * (w + 1) + x + k] - T[y * (w + 1) + x + k] - T[(y + k) * (w + 1) + x] + T[y * (w + 1) + x]
      const wins = [], hits = [], buf = new Float32Array(N * N)
      let run = 0
      const sharp = edge / (w * h)
      const check = (x, y, k, cut) => {
        // Each window is shrunk to 12 by 12, then evened out so skin tone and light do not decide the answer.
        run++
        let mean = 0, vs = 0
        for (let a = 0; a < N; a++) {
          const r0 = (y + cut[a]) * (w + 1) + x, r1 = (y + cut[a + 1]) * (w + 1) + x
          for (let b = 0; b < N; b++) { const l = cut[b], n = cut[b + 1], q = (A[r1 + n] - A[r0 + n] - A[r1 + l] + A[r0 + l]) / ((n - l) * (cut[a + 1] - cut[a])); buf[a * N + b] = q; mean += q }
        }
        mean /= N * N
        for (let a = 0; a < N * N; a++) { buf[a] -= mean; vs += buf[a] * buf[a] }
        vs = Math.sqrt(vs / (N * N)) || 1
        for (let a = 0; a < N * N; a++) buf[a] /= vs
        return face(buf)
      }
      if (sharp >= SHARP) for (const r of SIZES) {
        const k = Math.round(r * SIDE * 1.6), step = Math.max(2, Math.round(k * 0.11)), cut = Array.from({ length: N + 1 }, (_, i) => Math.floor(i * k / N + 0.5))
        const cols = Math.ceil((w - k) / step), rows = Math.ceil((h * 0.9 - k) / step), like = new Float32Array(cols * rows).fill(NaN)
        // Every second window each way is tried first. Only its neighbours are tried if it looks at all like a face.
        for (let y = 0; y < rows; y += 2) for (let x = 0; x < cols; x += 2) {
          const X = x * step, Y = y * step, m = box(A, X, Y, k) / (k * k)
          if (box(B, X, Y, k) / (k * k) - m * m < FLAT) continue
          if ((like[y * cols + x] = check(X, Y, k, cut)) < HINT) continue
          for (let b = Math.max(0, y - 1); b <= Math.min(rows - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(cols - 1, x + 1); a++) if (isNaN(like[b * cols + a])) like[b * cols + a] = check(a * step, b * step, k, cut)
        }
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const q = like[y * cols + x], o = { x: x * step / 1.6, y: y * step / 1.6, k: k / 1.6, like: q }
          wins.push([o.x, o.y, o.k])
          if (q > MATCH) { o.i = wins.length; hits.push(o) }
        }
      }
      const faces = []
      hits.slice().sort((a, b) => b.like - a.like).forEach(q => {
        const near = faces.find(f => { const ox = Math.min(f.x + f.k, q.x + q.k) - Math.max(f.x, q.x), oy = Math.min(f.y + f.k, q.y + q.k) - Math.max(f.y, q.y); return ox > 0 && oy > 0 && ox * oy > 0.25 * Math.min(f.k, q.k) ** 2 })
        if (!near) faces.push(q)
      })
      res = { wins, hits, faces, skipped: wins.length - run, poor: sharp < SHARP, sharp }
    }
    let cost = 0, done = 0
    const redo = s => { const a = performance.now(); detect(); done = performance.now(); cost = done - a; render(street, Math.round(s.H * s.d)) }
    // While someone is dragged, the search runs as often as the device can manage. Between searches the box moves along.
    const nudge = (s, f, x, y) => {
      if (performance.now() - done > cost * 4) return redo(s)
      res.faces.forEach(q => { if (Math.hypot(q.x + q.k / 2 - x, q.y + q.k / 2 - y - 0.15 * f.r) < q.k * 0.45) { q.x += f.x - x; q.y += f.y - y } })
      render(street, Math.round(s.H * s.d))
    }
    const summary = () => res.poor ? 'Too blurred to use, so it is not searched' : res.faces.length + (res.faces.length === 1 ? ' face' : ' faces') + ' found'
    // A finger picks people up by the head only, so a swipe over a body still scrolls the page.
    const hit = (s, x, y, kind) => { const k = 100 / s.H; return folk.slice().sort((a, b) => b.r - a.r).find(f => Math.abs(x * k - f.x) < f.r * 1.5 && y * k > f.y - f.r * 1.4 && y * k < f.y + f.r * (kind === 'mouse' ? 4 : 1.4)) }
    main = scene('p-face', s => {
      const { ctx, W, H } = s, k = H / 100, bar = H < 330 ? 42 : 56
      const T = s.v !== null ? s.v * 6 : s.t % 9, n = res.poor ? 0 : Math.floor(clamp(T / 4.6) * res.wins.length), end = res.poor || T >= 4.6, merge = res.poor ? 0 : ease((T - 4.6) / 0.9)
      s.out = clamp(T / 6)
      s.say = end ? summary() : n + ' windows passed'
      ctx.drawImage(street, 0, 0, W, H)
      if (!end) {
        ctx.fillStyle = 'rgba(7,11,20,.35)'; ctx.fillRect(0, 0, W, H)
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5
        for (let a = 0; a < 7; a++) { const q = res.wins[n - a * 9]; if (!q) break; ctx.globalAlpha = (1 - a / 7) * 0.9; ctx.strokeRect(q[0] * k, q[1] * k, q[2] * k, q[2] * k) }
      }
      ctx.strokeStyle = CYAN; ctx.lineWidth = 1.5
      if (merge < 1) res.hits.forEach(q => { if (q.i > n) return; ctx.globalAlpha = 0.7 * (1 - merge); ctx.strokeRect(q.x * k, q.y * k, q.k * k, q.k * k) })
      ctx.lineWidth = 3.5; ctx.globalAlpha = merge
      if (merge > 0) res.faces.forEach(q => ctx.strokeRect((q.x - q.k * 0.04) * k, (q.y - q.k * 0.12) * k, q.k * 1.08 * k, q.k * 1.2 * k))
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(7,11,20,.92)'; ctx.fillRect(0, H - bar, W, bar)
      const z = W < 700 ? 14 : 16, y = H - bar / 2 + 6
      text(ctx, end ? summary() : n.toLocaleString('en') + ' windows passed', 18, y, res.poor ? AMBER : end ? CYAN : TEXT, z)
      if (end && !res.poor && W > 430) text(ctx, res.skipped.toLocaleString('en') + ' windows skipped early', W - 18, y, '#a9b4cc', z - 1, 'right')
    }, {
      scrub: false,
      size: s => { const a = s.W / s.H * 100; if (Math.abs(a - wide) > 0.5) { const k = wide ? a / wide : 0; wide = a; if (!k || k > 1.3 || k < 0.75) cast(); else folk.forEach(f => { f.x *= k }) } redo(s) },
      grab: (s, x, y, kind) => { const f = hit(s, x, y, kind); return f && { f, dx: f.x - x * 100 / s.H, dy: f.y - y * 100 / s.H } },
      move: (s, x, y) => { const { f, dx, dy } = s.drag, k = 100 / s.H, x0 = f.x, y0 = f.y; f.x = Math.max(f.r, Math.min(wide - f.r, x * k + dx)); f.y = Math.max(f.r * 1.3, Math.min(80 - f.r, y * k + dy)); nudge(s, f, x0, y0); s.hold(1) },
      drop: s => redo(s)
    })
    const again = () => { redo(main); if (still()) main.v = 1; else { main.v = null; main.t = 0 } main.paint(); return summary() }
    act('crowd', () => { cast(); return again() })
    act('blur', b => { blurred = press(b, !blurred); return again() })
  })()

  /* ----- NeuralFit: 33 landmarks, a live knee angle and a repetition counter ----- */
  let reps = 0, down = false, depth = 0, curl = false, poor = false
  const R = Math.PI / 180
  const coach = scene('p-fit', s => {
    const { ctx, W, H } = s
    const goal = s.v !== null ? s.v : 0.5 - 0.5 * Math.cos(s.t * 1.7)
    depth += (goal - depth) * (still() ? 1 : 0.16)
    s.out = goal
    s.say = Math.round(goal * 100) + (curl ? '% of a full curl' : '% of full depth')
    const k = curl ? 0 : depth, bend = depth, u = Math.min(H * 0.195, W * 0.3), fx = W * 0.5, fy = H * 0.87
    const add = (p, a, l) => [p[0] + Math.sin(a) * l, p[1] - Math.cos(a) * l]
    const body = side => {
      const ankle = [fx + side * u * 0.13 - u * 0.1, fy - side * u * 0.06]
      const knee = add(ankle, (3 + 30 * k) * R, u), hip = add(knee, -(2 + 84 * k) * R, u)
      const lean = (3 + (poor ? 68 : 38) * k) * R, sh = add(hip, lean, u * 1.28)
      const arm = (curl ? 178 - (poor ? 48 * bend : 0) : 172 - 84 * k) * R, fore = curl ? arm - (8 + 132 * bend) * R : arm - 6 * R
      const el = add(sh, arm, u * 0.62), wr = add(el, fore, u * 0.56)
      return { ankle, knee, hip, sh, el, wr, heel: [ankle[0] - u * 0.13, ankle[1] + u * 0.09], toe: [ankle[0] + u * 0.32, ankle[1] + u * 0.1],
        hand: [[0.13, -0.06], [0.17, 0], [0.1, 0.07]].map(h => curl ? [wr[0] + Math.sin(fore) * h[0] * u + Math.cos(fore) * h[1] * u, wr[1] - Math.cos(fore) * h[0] * u + Math.sin(fore) * h[1] * u] : [wr[0] + h[0] * u, wr[1] + h[1] * u]) }
    }
    const far = body(1), near = body(-1)
    const head = add([(far.sh[0] + near.sh[0]) / 2, (far.sh[1] + near.sh[1]) / 2], (5 + 18 * k) * R, u * 0.52)
    // The angle is measured at the knee for squats and at the elbow for curls.
    const mid = curl ? near.el : near.knee, a = curl ? near.sh : near.hip, z = curl ? near.wr : near.ankle
    const v1 = [a[0] - mid[0], a[1] - mid[1]], v2 = [z[0] - mid[0], z[1] - mid[1]]
    const ang = Math.acos((v1[0] * v2[0] + v1[1] * v2[1]) / Math.hypot(...v1) / Math.hypot(...v2)) / R
    if (ang < (curl ? 60 : 85)) down = true
    if (down && ang > 155) { down = false; reps++ }
    const off = curl ? Math.abs(near.el[0] - near.sh[0]) > u * 0.2 : Math.atan2(near.sh[0] - near.hip[0], near.hip[1] - near.sh[1]) / R > 48
    ctx.strokeStyle = '#24314f'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, fy + u * 0.12); ctx.lineTo(W, fy + u * 0.12); ctx.stroke()
    const limb = (b, col, w) => {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'
      ctx.beginPath()
      ;[b.wr, b.el, b.sh, b.hip, b.knee, b.ankle, b.toe].forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]))
      ctx.moveTo(b.ankle[0], b.ankle[1]); ctx.lineTo(b.heel[0], b.heel[1])
      b.hand.forEach(h => { ctx.moveTo(b.wr[0], b.wr[1]); ctx.lineTo(h[0], h[1]) })
      ctx.stroke()
    }
    limb(far, '#4a5b86', u * 0.07)
    ctx.lineWidth = u * 0.07
    ctx.beginPath(); ctx.moveTo(...far.sh); ctx.lineTo(...near.sh); ctx.moveTo(...far.hip); ctx.lineTo(...near.hip); ctx.stroke()
    limb(near, VIOLET, u * 0.09)
    ctx.beginPath(); ctx.arc(head[0], head[1], u * 0.25, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = VIOLET; ctx.stroke()
    if (off) { ctx.strokeStyle = PINK; ctx.lineWidth = u * 0.11; ctx.beginPath(); ctx.moveTo(...(curl ? near.el : near.hip)); ctx.lineTo(...near.sh); ctx.stroke() }
    const pts = []
    // Ears, eyes, nose and mouth: the eleven face points of a 33-point body model.
    for (const [a, b] of [[-0.17, 0], [-0.02, -0.07], [0.03, -0.085], [0.08, -0.07], [0.14, -0.07], [0.175, -0.08], [0.205, -0.065], [0.14, 0.03], [0.05, 0.12], [0.16, 0.115], [0.235, -0.01]]) pts.push([head[0] + a * u, head[1] + b * u])
    for (const b of [far, near]) pts.push(b.sh, b.el, b.wr, b.hip, b.knee, b.ankle, b.heel, b.toe, ...b.hand)
    pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(p[0], p[1], i < 11 ? Math.max(1.6, u * 0.02) : Math.max(3, u * 0.032), 0, 7); ctx.fillStyle = TEXT; ctx.fill(); if (i < 11) return; ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke() })
    const a1 = Math.atan2(v1[1], v1[0]), a2 = Math.atan2(v2[1], v2[0])
    ctx.beginPath(); ctx.arc(mid[0], mid[1], u * (curl ? 0.24 : 0.36), curl ? a1 : a2, curl ? a2 : a1, curl); ctx.strokeStyle = AMBER; ctx.lineWidth = 5; ctx.stroke()
    text(ctx, Math.round(ang) + '\u00b0', mid[0] + u * (curl ? -0.42 : 0.5), mid[1] + u * 0.08, AMBER, Math.max(20, u * 0.2), curl ? 'right' : undefined)
    // In a small picture both labels stack on the left, clear of the head.
    const tight = W < 440, rep = reps + (reps === 1 ? ' repetition' : ' repetitions')
    text(ctx, pts.length + ' body points', tight ? 14 : 24, tight ? 26 : 40, TEXT, tight ? 13 : 15)
    if (tight) text(ctx, rep, 14, 46, TEXT, 13); else text(ctx, rep, W - 24, 40, TEXT, 15, 'right')
    text(ctx, off ? curl ? 'Keep your elbow still' : 'Keep your back straighter' : 'Good form', tight ? 14 : 24, H - (tight ? 12 : 16), off ? PINK : CYAN, tight ? 13 : 15)
  }, { map: (x, y) => curl ? 1.15 - y * 1.3 : y * 1.3 - 0.15 })
  const pick = (b, on) => {
    curl = on; reps = 0; down = false
    document.querySelectorAll('[data-act="squat"],[data-act="curl"]').forEach(x => press(x, x === b))
    document.querySelector('label[for="p-fit-r"]').textContent = on ? 'Curl height' : 'Squat depth'
    coach.paint(); return on ? 'Arm curl' : 'Squat'
  }
  act('squat', b => pick(b, false)); act('curl', b => pick(b, true))
  act('poor', b => { poor = press(b, !poor); if (still()) coach.hold(1); coach.paint(); return poor ? 'Poor form shown. The part to correct turns pink.' : 'Good form' })

  /* ----- Tuning: a population searches a made-up loss surface and keeps only moves that improve ----- */
  ;(function () {
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    const WELLS = [[0.7, 0.6, 1, 0.2], [0.24, 0.3, 0.62, 0.15], [0.3, 0.8, 0.5, 0.13], [0.82, 0.18, 0.45, 0.13]]
    const loss = (x, y) => 1 - WELLS.reduce((m, w) => Math.max(m, w[2] * Math.exp(-((x - w[0]) ** 2 + (y - w[1]) ** 2) / (2 * w[3] ** 2))), 0)
    const N = 24, G = 30, M = 150, map = document.createElement('canvas'); map.width = map.height = M
    const mx = map.getContext('2d'), d = mx.createImageData(M, M)
    let hist = [], best = []
    function build () {
      let pop = Array.from({ length: N }, () => [0.04 + rnd() * 0.92, 0.04 + rnd() * 0.92])
      hist = [pop]; best = []
      for (let g = 0; g <= G; g++) {
        const b = pop.reduce((p, q) => loss(...q) < loss(...p) ? q : p)
        best.push(loss(...b))
        if (g === G) break
        const reach = 0.16 * (1 - g / G)
        pop = pop.map(p => {
          const pull = rnd() * 0.45, q = [0, 1].map(k => clamp(p[k] + (b[k] - p[k]) * pull + (rnd() - 0.5) * 2 * reach))
          return loss(...q) < loss(...p) ? q : p
        })
        hist.push(pop)
      }
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
        const v = 1 - loss(x / M, y / M), band = Math.floor(v * 9) / 9, i = (y * M + x) * 4
        d.data[i] = 15 + 95 * band; d.data[i + 1] = 23 + 62 * band; d.data[i + 2] = 42 + 150 * band; d.data[i + 3] = 255
      }
      mx.putImageData(d, 0, 0)
    }
    build()
    const main = scene('p-tune', s => {
      const { ctx, W, H } = s
      const f = s.v !== null ? s.v * G : Math.min(G, (s.t * 4.5) % (G + 9)), g = Math.min(G - 1, Math.floor(f)), e = ease(f - g)
      s.out = f / G
      s.say = 'Round ' + Math.round(f) + ', lowest error ' + best[Math.round(f)].toFixed(3)
      ctx.imageSmoothingEnabled = true; ctx.drawImage(map, 0, 0, W, H)
      for (let i = 0; i < N; i++) {
        const at = k => hist[Math.max(0, Math.min(G, k))][i]
        const a = at(g), b = at(g + 1), x = (a[0] + (b[0] - a[0]) * e) * W, y = (a[1] + (b[1] - a[1]) * e) * H
        ctx.strokeStyle = 'rgba(232,237,247,.4)'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(x, y); for (let k = g; k > g - 4; k--) ctx.lineTo(at(k)[0] * W, at(k)[1] * H); ctx.stroke()
        ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = AMBER; ctx.fill(); ctx.strokeStyle = INK; ctx.stroke()
      }
      // The cross marks the lowest point, which the visitor can move.
      const cx = WELLS[0][0] * W, cy = WELLS[0][1] * H
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 7); ctx.moveTo(cx - 22, cy); ctx.lineTo(cx - 8, cy); ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 22, cy); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx, cy - 8); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy + 22); ctx.stroke()
      ctx.fillStyle = 'rgba(7,11,20,.92)'; ctx.fillRect(0, H - 56, W, 56)
      const z = W < 700 ? 14 : 16
      text(ctx, 'Round ' + Math.round(f), 22, H - 22, TEXT, z)
      text(ctx, 'Lowest error ' + best[Math.round(f)].toFixed(3), W - 22, H - 22, AMBER, z, 'right')
    }, { scrub: false, cursor: 'crosshair', grab: (s, x, y, kind) => kind === 'mouse', move: (s, x, y) => put(s, x / s.W, y / s.H), tap: (s, x, y) => put(s, x / s.W, y / s.H) })
    // Moving the lowest point starts the search again. When paused, the finished search is shown.
    function put (s, x, y) { WELLS[0][0] = Math.max(0.07, Math.min(0.93, x)); WELLS[0][1] = Math.max(0.1, Math.min(0.74, y)); build(); s.v = null; s.t = still() ? G / 4.5 : 0 }
    act('map', () => { put(main, 0.1 + rnd() * 0.8, 0.12 + rnd() * 0.6); main.paint(); return 'The lowest point has moved. After ' + G + ' rounds the lowest error is ' + best[G].toFixed(3) })
  })()

  /* ----- Prediction: least squares on example marks ----- */
  ;(function () {
    const start = Array.from({ length: 34 }, (_, i) => {
      const x = 32 + (i * 37 % 34) * 1.9, n = Math.sin(i * 12.9) * 43758.5453
      return [x, Math.min(98, 14 + x * 0.82 + ((n - Math.floor(n)) - 0.5) * 22)]
    })
    let P = [], ax, ay, m
    const refit = () => {
      ax = P.reduce((t, p) => t + p[0], 0) / P.length; ay = P.reduce((t, p) => t + p[1], 0) / P.length
      m = P.reduce((t, p) => t + (p[0] - ax) * (p[1] - ay), 0) / (P.reduce((t, p) => t + (p[0] - ax) ** 2, 0) || 1)
    }
    const fit = x => Math.max(0, Math.min(100, ay + m * (x - ax)))
    const px = (s, x) => 46 + (x - 28) / 72 * (s.W - 76), py = (s, y) => s.H - 84 - (y - 28) / 72 * (s.H - 132)
    const reset = () => { P = start.map(p => p.slice()); refit() }
    reset()
    const main = scene('p-pred', s => {
      const { ctx, W, H } = s, X = x => px(s, x), Y = y => py(s, y), v = s.v !== null ? s.v : 0.5 - 0.5 * Math.cos(s.t * 0.7), mark = 32 + v * 63
      s.out = v
      s.say = 'Earlier marks ' + Math.round(mark) + ', predicted ' + Math.round(fit(mark))
      ctx.strokeStyle = 'rgba(97,112,154,.35)'; ctx.lineWidth = 1
      for (let q = 40; q <= 100; q += 20) {
        ctx.beginPath(); ctx.moveTo(46, Y(q)); ctx.lineTo(W - 24, Y(q)); ctx.stroke()
        text(ctx, String(q), 38, Y(q) + 5, '#a9b4cc', 13, 'right')
      }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H - 56); ctx.clip() // a dragged line never runs over the caption
      P.forEach(p => {
        const near = Math.max(0, 1 - Math.abs(p[0] - mark) / 9)
        ctx.strokeStyle = 'rgba(244,114,182,' + near * 0.7 + ')'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[1])); ctx.lineTo(X(p[0]), Y(fit(p[0]))); ctx.stroke()
        ctx.globalAlpha = 0.45 + 0.55 * near; ctx.fillStyle = p[2] ? PINK : VIOLET
        ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), 5 + 2 * near + (s.drag && s.drag.p === p ? 4 : 0), 0, 7); ctx.fill(); ctx.globalAlpha = 1
      })
      ctx.strokeStyle = CYAN; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(30), Y(fit(30))); ctx.lineTo(X(97), Y(fit(97))); ctx.stroke()
      const y = fit(mark)
      ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5; ctx.strokeStyle = TEXT
      ctx.beginPath(); ctx.moveTo(X(mark), H - 60); ctx.lineTo(X(mark), Y(y)); ctx.lineTo(46, Y(y)); ctx.stroke(); ctx.setLineDash([])
      ctx.beginPath(); ctx.arc(X(mark), Y(y), 9, 0, 7); ctx.fillStyle = CYAN; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = TEXT; ctx.stroke()
      ctx.restore()
      ctx.fillStyle = 'rgba(7,11,20,.92)'; ctx.fillRect(0, H - 56, W, 56)
      const z = W < 480 ? 13 : W < 700 ? 14 : 16
      text(ctx, 'Earlier marks ' + Math.round(mark), 22, H - 22, TEXT, z)
      text(ctx, 'Predicted ' + Math.round(y), W - 22, H - 22, CYAN, z, 'right')
    }, {
      grab: (s, x, y, kind) => { let b = null, d = kind === 'mouse' ? 14 : 26; P.forEach(p => { const q = Math.hypot(px(s, p[0]) - x, py(s, p[1]) - y); if (q < d) { d = q; b = p } }); return b && { p: b } },
      move: (s, x, y) => { const p = s.drag.p; p[0] = Math.max(30, Math.min(97, 28 + (x - 46) / (s.W - 76) * 72)); p[1] = Math.max(30, Math.min(100, 28 + (s.H - 84 - y) / (s.H - 132) * 72)); refit(); s.hold((p[0] - 32) / 63) }
    })
    const told = () => 'Earlier marks of 80 now predict ' + Math.round(fit(80))
    act('outlier', () => { P.push([95 - (P.length - start.length) % 6 * 2.5, 34, 1]); refit(); main.paint(); return told() })
    act('points', () => { reset(); main.paint(); return told() })
  })()

  /* ----- Tracking graph: hidden targets are estimated from their neighbours ----- */
  ;(function () {
    const c = document.getElementById('graph-canvas')
    if (!c) return
    const ctx = c.getContext('2d'), W = c.width, range = document.getElementById('graph-canvas-r')
    // The drawing takes the shape of its frame, so nothing is stretched.
    const shape = () => Math.round(W * c.clientHeight / c.clientWidth) || 675
    let H = c.height = shape()
    let T = [], cloud = { x: W * 0.52, y: H * 0.5, r: 130 }, visible = false, last = 0, clock = 0, linked = true, big = false
    const label = document.getElementById('graph-stats').closest('.readout')
    let TOP = 30, mark = 1, SWING = 117
    // Targets stay below the label, and the boxes stay large enough to see on a phone.
    const fit = () => {
      const k = W / (c.clientWidth || W)
      document.getElementById('graph-stats').textContent = '10 of 16 hidden, estimates off by 10.0 px' // longest text, replaced by the next draw
      mark = Math.min(1.8, Math.max(1, k / 1.9))
      TOP = 10 + 14 * mark + (label.offsetTop + label.offsetHeight) * k
      SWING = Math.min(117, (H - TOP - 30) * 0.45) // short pictures get a gentler swing
      cloud.r = Math.min(130, H * 0.3) * (big ? 1.45 : 1)
    }
    fit()
    const room = () => Math.max(40, H - TOP - 30 - SWING)
    const spawn = (x, b) => ({ x, b, y: b,  ex: x, ey: b, vx: 1.1 + Math.random() * 0.5, vy: (Math.random() - 0.5) * 0.35, mx: 1.3, my: 0, hid: false })
    for (let i = 0; i < 16; i++) T.push(spawn(40 + (i * 157) % W, TOP + (i * 83) % room()))

    function neighbours (i) {
      return T.map((t, j) => [Math.hypot(t.ex - T[i].ex, t.ey - T[i].ey), j]).filter(d => d[1] !== i && d[0] < 230).sort((a, b) => a[0] - b[0]).slice(0, 3).map(d => d[1])
    }
    function update () {
      clock++
      // The group turns together, so a hidden target cannot be followed by its last velocity alone.
      const flow = SWING / 2 * (1 - Math.cos(clock / 45))
      T.forEach(t => {
        const oy = t.y
        t.x += t.vx; t.b += t.vy
        if ((t.b < TOP && t.vy < 0) || (t.b > TOP + room() && t.vy > 0)) t.vy *= -1
        t.y = t.b + flow
        t.sy = t.y - oy
        if (t.x > W + 20) { t.x = t.ex = -20; t.b = TOP + Math.random() * room(); t.y = t.ey = t.b + flow; t.sy = 0 }
        t.hid = Math.hypot(t.x - cloud.x, t.y - cloud.y) < cloud.r
      })
      const links = T.map((_, i) => neighbours(i))
      // Mean aggregation over neighbours, as in one GraphSAGE layer without learned weights.
      const agg = T.map((t, i) => {
        const n = links[i].filter(j => !T[j].hid)
        return n.length ? [n.reduce((s, j) => s + T[j].mx, 0) / n.length, n.reduce((s, j) => s + T[j].my, 0) / n.length] : [t.mx, t.my]
      })
      T.forEach((t, i) => {
        if (t.hid && !linked) { t.ex += t.mx; t.ey += t.my } else if (t.hid) { t.ex += 0.7 * t.mx + 0.3 * agg[i][0]; t.ey += 0.1 * t.my + 0.9 * agg[i][1] } else {
          t.ex = t.x; t.ey = t.y; t.mx = t.vx; t.my = t.sy
        }
      })
      return links
    }
    function draw (links) {
      ctx.clearRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(34,211,238,.32)'; ctx.lineWidth = 1.5
      ctx.beginPath()
      links.forEach((l, i) => l.forEach(j => { ctx.moveTo(T[i].ex, T[i].ey); ctx.lineTo(T[j].ex, T[j].ey) }))
      if (linked) ctx.stroke()
      ctx.fillStyle = 'rgba(169,180,204,.14)'; ctx.strokeStyle = 'rgba(169,180,204,.6)'
      ctx.beginPath(); ctx.arc(cloud.x, cloud.y, cloud.r, 0, 7); ctx.fill(); ctx.stroke()
      let err = 0, n = 0
      T.forEach(t => {
        ctx.lineWidth = 2.5 * mark
        if (t.hid) {
          n++; err += Math.hypot(t.x - t.ex, t.y - t.ey)
          ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(t.x, t.y, 3 * mark, 0, 7); ctx.fill()
        }
        ctx.strokeStyle = t.hid ? AMBER : CYAN
        ctx.setLineDash(t.hid ? [5, 4] : [])
        ctx.strokeRect(t.ex - 13 * mark, t.ey - 13 * mark, 26 * mark, 26 * mark)
        ctx.setLineDash([])
        if (!t.hid) { ctx.fillStyle = TEXT; ctx.beginPath(); ctx.arc(t.x, t.y, 3.5 * mark, 0, 7); ctx.fill() }
      })
      document.getElementById('graph-stats').textContent = n + ' of ' + T.length + ' hidden' + (n ? ', estimates off by ' + (err / n).toFixed(1) + ' px' : '')
      if (document.activeElement !== range) range.value = Math.round(cloud.x / W * 100)
    }
    function loop (t) {
      requestAnimationFrame(loop)
      if (still() || !visible || document.hidden || t - last < 16) return
      last = t
      draw(update())
    }
    const place = e => {
      if (!e.isPrimary) return
      const r = c.getBoundingClientRect()
      cloud.x = (e.clientX - r.left) / r.width * W; cloud.y = (e.clientY - r.top) / r.height * H
      if (still()) draw(update())
    }
    c.addEventListener('pointermove', place)
    c.addEventListener('pointerdown', place)
    range.addEventListener('input', () => { cloud.x = range.value / 100 * W; range.setAttribute('aria-valuetext', T.filter(t => t.hid).length + ' of ' + T.length + ' targets hidden'); if (still()) draw(update()) })
    act('links', b => { linked = press(b, !linked); draw(update()); return linked ? 'Hidden targets are estimated from their neighbours' : 'Hidden targets are estimated from their own last movement' })
    act('cloud', b => { big = press(b, !big); fit(); draw(update()); return document.getElementById('graph-stats').textContent })
    new IntersectionObserver(e => { visible = e[0].isIntersecting }).observe(c)
    new ResizeObserver(() => {
      const h = shape()
      if (h === H) return
      const k = h / H
      cloud.y *= k; H = c.height = h; fit()
      T.forEach((t, i) => { t.b = TOP + (i * 83) % room() })
      draw(update())
    }).observe(c)
    draw(update())
    requestAnimationFrame(loop)
  })()

})()