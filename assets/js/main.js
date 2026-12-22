(function () {
  'use strict'
  document.documentElement.classList.add('js')

  /* Menu */
  const toggle = document.getElementById('nav-toggle'), nav = document.getElementById('nav-menu')
  const setMenu = open => { nav.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)) }
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')))
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false) })
  document.addEventListener('pointerdown', e => { if (nav.classList.contains('is-open') && !e.target.closest('.top')) setMenu(false) })
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus() }
  })

  /* Mark the section being read */
  const links = Array.from(nav.querySelectorAll('a'))
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    const link = links.find(l => l.hash === '#' + e.target.id)
    if (!link) return
    if (e.isIntersecting) link.setAttribute('aria-current', 'true')
    else link.removeAttribute('aria-current')
  }), { rootMargin: '-45% 0px -54% 0px' })
  document.querySelectorAll('main > section').forEach(s => io.observe(s))

  /* Contact form (Google Apps Script). The reply is opaque, so the page never claims delivery
     and keeps the text until the visitor leaves. */
  const form = document.getElementById('contact-form'), msg = document.getElementById('contact-message')
  const topic = document.getElementById('f-topic'), fields = Array.from(form.querySelectorAll('[required]'))
  const HELP = { name: 'Enter your name.', email: 'Enter a full email address, such as name@example.com.', message: 'Write a short message.' }
  form.noValidate = true
  const check = f => {
    const ok = f.checkValidity() && f.value.trim() !== ''
    document.getElementById('e-' + f.name).textContent = ok ? '' : HELP[f.name]
    f.setAttribute('aria-invalid', String(!ok))
    return ok
  }
  fields.forEach(f => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f) }))
  document.querySelectorAll('[data-topic]').forEach(a => a.addEventListener('click', () => { topic.value = a.dataset.topic }))
  const say = text => {
    // Mail apps cut off very long links, and a broken emoji would stop the link being built.
    const safe = t => encodeURIComponent(t.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1'))
    let body = Array.from(form.elements.message.value)
    if (safe(body.join('')).length > 1500) {
      while (safe(body.join('')).length > 1400) body = body.slice(0, Math.floor(body.length * 0.9))
      body.push('\n\n[Paste the rest of your message here]')
    }
    const a = document.createElement('a')
    a.href = 'mailto:r.sathish@kgkite.ac.in?subject=' + safe(topic.value + ' enquiry from ' + form.elements.name.value) + '&body=' + safe(body.join(''))
    a.textContent = 'Send it by email instead'
    msg.replaceChildren(text + ' ', a)
  }
  form.addEventListener('submit', e => {
    e.preventDefault()
    const bad = fields.filter(f => !check(f))
    if (bad.length) { bad[0].focus(); return }
    const btn = form.querySelector('button')
    if (btn.disabled) return
    const data = new FormData(form)
    data.set('message', 'About: ' + topic.value + '\n\n' + form.elements.message.value)
    btn.disabled = true
    msg.textContent = 'Sending...'
    const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 20000)
    fetch(form.action, { method: 'POST', body: data, mode: 'no-cors', signal: stop.signal })
      .then(() => say('Submitted. This page cannot confirm that it arrived, so your text is still here.'))
      .catch(() => say('The message could not be sent. Check your connection and try again.'))
      .finally(() => { clearTimeout(limit); btn.disabled = false })
  })
})()
