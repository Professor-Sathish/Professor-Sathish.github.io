/* Opening: a small neural network that fires behind the text, and a Python-style prompt that fires it.
   The photograph is never touched. The shared Pause buttons (projects.js) set html.paused. */
(function () {
  'use strict'
  const paused = () => document.documentElement.classList.contains('paused')
  let fire = () => {}

  /* ----- Network ----- */
  const c = document.getElementById('hero-net')
  if (c && c.getContext) {
    const ctx = c.getContext('2d'), COL = ['#22d3ee', '#a78bfa', '#f472b6']
    let W = 0, H = 0, nodes = [], layers = [], pulses = [], mouse = null, visible = true, last = 0, wait = 0
    const rand = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
    const build = () => {
      W = c.clientWidth; H = c.clientHeight
      const d = Math.min(devicePixelRatio || 1, 1.5)
      c.width = W * d; c.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0)
      nodes = []; layers = []; pulses = []
      const L = Math.max(4, Math.round(W / 190)), R = Math.max(4, Math.round(H / 125))
      for (let l = 0; l < L; l++) {
        layers.push([])
        for (let r = 0; r < R; r++) {
          const i = nodes.length
          layers[l].push(i)
          nodes.push({ x: (l + 0.5 + (rand(i, 1) - 0.5) * 0.5) * W / L, y: (r + 0.5 + (rand(i, 2) - 0.5) * 0.7) * H / R, a: 0, to: [], col: COL[Math.min(2, Math.floor(l / L * 3))] })
        }
      }
      for (let l = 0; l < L - 1; l++) {
        layers[l].forEach(i => {
          nodes[i].to = layers[l + 1].slice().sort((p, q) => Math.abs(nodes[p].y - nodes[i].y) - Math.abs(nodes[q].y - nodes[i].y)).slice(0, 3)
        })
      }
      // Behind the words the network stays faint, so nothing bright crosses the text.
      const o = c.getBoundingClientRect(), r = document.querySelector('.hero__text').getBoundingClientRect()
      const calm = (x, y) => x > r.left - o.left - 20 && x < r.right - o.left && y > r.top - o.top - 20 && y < r.bottom - o.top + 10
      nodes.forEach(n => { n.calm = calm(n.x, n.y) })
      draw()
    }
    const send = i => {
      const n = nodes[i]
      n.a = 1
      if (pulses.length < 90) n.to.forEach((j, k) => { if (k === 0 || Math.random() < 0.35) pulses.push({ i, j, p: 0 }) })
    }
    const draw = () => {
      ctx.clearRect(0, 0, W, H)
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(120,150,215,.17)'
      ctx.beginPath()
      nodes.forEach(n => n.to.forEach(j => { ctx.moveTo(n.x, n.y); ctx.lineTo(nodes[j].x, nodes[j].y) }))
      ctx.stroke()
      pulses.forEach(q => {
        const a = nodes[q.i], b = nodes[q.j], t0 = Math.max(0, q.p - 0.22)
        ctx.strokeStyle = b.col; ctx.globalAlpha = a.calm || b.calm ? 0.16 : 0.75; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0); ctx.lineTo(a.x + (b.x - a.x) * q.p, a.y + (b.y - a.y) * q.p); ctx.stroke()
      })
      nodes.forEach(n => {
        const near = mouse ? Math.max(0, 1 - Math.hypot(n.x - mouse[0], n.y - mouse[1]) / 170) : 0, a = Math.max(n.a, near)
        ctx.globalAlpha = n.calm ? 0.2 : 0.3 + 0.6 * a; ctx.fillStyle = a > 0.05 ? n.col : '#7f93c4'
        ctx.beginPath(); ctx.arc(n.x, n.y, 2.2 + (n.calm ? 0 : 3 * a), 0, 7); ctx.fill()
      })
      ctx.globalAlpha = 1
    }
    const loop = t => {
      requestAnimationFrame(loop)
      const dt = Math.min(0.05, (t - last) / 1000); last = t
      if (!visible || document.hidden || paused() || !nodes.length) return
      wait -= dt
      if (wait < 0) { wait = 0.7; send(layers[0][Math.floor(Math.random() * layers[0].length)]) }
      nodes.forEach(n => { n.a = Math.max(0, n.a - dt * 1.4) })
      pulses.forEach(q => { q.p += dt * 1.25 })
      const done = pulses.filter(q => q.p >= 1)
      pulses = pulses.filter(q => q.p < 1)
      new Set(done.map(q => q.j)).forEach(send)
      draw()
    }
    fire = () => { if (!paused() && layers.length) layers[0].forEach(send) }
    const hero = c.parentElement
    hero.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return
      const r = c.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]
      if (paused()) draw()
    })
    hero.addEventListener('pointerleave', () => { mouse = null; if (paused()) draw() })
    new ResizeObserver(() => { if (c.clientWidth !== W || c.clientHeight !== H) build() }).observe(c)
    new IntersectionObserver(e => { visible = e[0].isIntersecting }).observe(c)
    build(); requestAnimationFrame(loop)
  }

  /* ----- Prompt. Output is built from text nodes, so typed input is never treated as markup. ----- */
  const out = document.getElementById('term-out'), form = document.getElementById('term-form'), input = document.getElementById('term-in')
  if (!out || !form) return
  document.documentElement.classList.add('prompt')
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
  const link = (text, href) => ({ text, href })
  const REPLY = {
    about: [["role: 'Head, Artificial Intelligence and Data Science'"], ["works_on: 'machine learning, deep learning, graphs, video'"], ["favourite: 'computer vision'"], ["now: 'Ph.D. thesis submitted, two journal papers in 2026'"]],
    projects: [[link('Deepfake detection', '#deepfakes'), ', ', link('face detection', '#faces')], [link('NeuralFit coach', '#fitness'), ', ', link('drone tracking', '#tracking')], [link('ICLO tuning', '#tuning'), ', ', link('result prediction', '#prediction')]],
    papers: [['5 papers, 2025 to 2026'], ['2 journals, 2 conferences, 1 preprint'], [link('Read them all', '#publications')]],
    skills: [["'Python', 'PyTorch', 'TensorFlow', 'Scikit-learn'"], ["'OpenCV', 'MediaPipe', 'Pandas', 'SQL'"], [link('See what each is used for', '#skills')]],
    contact: [[link('r.sathish@kgkite.ac.in', 'mailto:r.sathish@kgkite.ac.in')], [link('Open the contact form', '#contact')]],
    help: [['Try about(), projects(), papers(), skills() or contact()']]
  }
  let run = 0, touched = false, timer = 0
  const sleep = ms => new Promise(r => setTimeout(r, ms))
  const line = (cls, parts) => {
    const p = document.createElement('p'); p.className = cls
    parts.forEach(x => {
      if (typeof x === 'string') { p.append(x); return }
      const a = document.createElement('a'); a.href = x.href; a.textContent = x.text; p.append(a)
    })
    return p
  }
  async function exec (raw, slow) {
    const me = ++run, typed = raw.trim().slice(0, 60)
    const key = typed.toLowerCase().replace(/^sathish\./, '').replace(/\(.*$/, '').trim()
    const cmd = line('term__cmd', ['>>> ']), full = has(REPLY, key) ? 'sathish.' + key + '()' : typed
    out.replaceChildren(cmd)
    if (slow) {
      for (const ch of full) { cmd.append(ch); await sleep(42); if (me !== run) return }
      await sleep(180); if (me !== run) return
    } else cmd.append(full)
    fire()
    const lines = has(REPLY, key) ? REPLY[key] : [["NameError: name '" + key + "' is not defined"], ...REPLY.help]
    for (const l of lines) { out.append(line('', l)); if (slow) { await sleep(110); if (me !== run) return } }
    out.scrollTop = 0
  }
  const own = () => { touched = true; clearTimeout(timer); out.setAttribute('aria-live', 'polite') }
  form.addEventListener('submit', e => { e.preventDefault(); own(); if (input.value.trim()) exec(input.value); input.value = '' })
  document.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => { own(); exec(b.dataset.cmd, !paused()) }))
  out.addEventListener('focusin', own); out.addEventListener('pointerenter', own); input.addEventListener('focus', own)

  /* Until the visitor takes over, the prompt runs its own commands. */
  const tour = ['projects', 'papers', 'skills', 'about']
  let step = 0
  const next = () => {
    if (touched) return
    if (!paused() && !document.hidden && scrollY < innerHeight) exec(tour[step++ % tour.length], true)
    timer = setTimeout(next, 6500)
  }
  timer = setTimeout(next, 3500)
})()
