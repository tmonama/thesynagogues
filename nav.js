// ─── Nav scroll behaviour ─────────────────────────────────────────────────
const nav = document.getElementById('nav');
const mobileNav = document.getElementById('mobileNav');
const burger = document.getElementById('burger');
let menuOpen = false;

window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// Trigger on load
if (window.scrollY > 40) nav.classList.add('scrolled');

// Burger menu
burger?.addEventListener('click', () => {
  menuOpen = !menuOpen;
  mobileNav?.classList.toggle('open', menuOpen);
  const spans = burger.querySelectorAll('span');
  if (menuOpen) {
    spans[0].style.transform = 'rotate(45deg) translate(5px,5px)';
    spans[1].style.opacity = '0';
    spans[2].style.transform = 'rotate(-45deg) translate(5px,-5px)';
  } else {
    spans.forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
  }
});

// Close mobile nav on link click
mobileNav?.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    menuOpen = false;
    mobileNav.classList.remove('open');
    burger?.querySelectorAll('span').forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
  });
});

// ─── Active nav link (works with Cloudflare "pretty" URLs: /radio and /radio.html) ──
const norm = p => (p || '').split(/[?#]/)[0].split('/').pop().replace(/\.html$/, '') || 'index';
const currentPage = norm(window.location.pathname);
document.querySelectorAll('.nav__links a, .nav__mobile a').forEach(a => {
  const href = a.getAttribute('href') || '';
  if (/^https?:/.test(href)) return;
  if (norm(href) === currentPage) {
    a.classList.add('active');
    a.closest('.nav__dd')?.querySelector('.nav__dd-btn')?.classList.add('active');
  }
});

// ─── Desktop dropdowns: hover on mouse, tap/click/keyboard everywhere ──────
document.querySelectorAll('.nav__dd').forEach(dd => {
  const btn = dd.querySelector('.nav__dd-btn');
  let t;
  const set = open => { dd.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  dd.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { clearTimeout(t); set(true); } });
  dd.addEventListener('pointerleave', () => { t = setTimeout(() => set(false), 160); });
  btn.addEventListener('click', e => { e.stopPropagation(); set(!dd.classList.contains('open')); });
  dd.addEventListener('focusout', e => { if (!dd.contains(e.relatedTarget)) set(false); });
  dd.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); btn.focus(); } });
});
document.addEventListener('click', e => {
  document.querySelectorAll('.nav__dd.open').forEach(dd => { if (!dd.contains(e.target)) dd.classList.remove('open'); });
});

// ─── Scroll reveal ────────────────────────────────────────────────────────
const revealEls = document.querySelectorAll('.reveal');
const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.12 });
revealEls.forEach(el => observer.observe(el));

// ─── Stagger children ─────────────────────────────────────────────────────
document.querySelectorAll('.stagger > *').forEach((el, i) => {
  el.style.transitionDelay = `${i * 0.1}s`;
  el.classList.add('reveal');
  observer.observe(el);
});