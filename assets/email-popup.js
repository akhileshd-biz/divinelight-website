// Free meditation email pop-up. Shows once per visitor, after a short pause or
// halfway down the page. Sign-ups go to Netlify Forms ("newsletter").
(() => {
  const KEY = 'dl-email-popup';
  if (localStorage.getItem(KEY) || /^\/members/.test(location.pathname)) return;

  const wrap = document.createElement('div');
  wrap.className = 'dl-pop';
  wrap.hidden = true;
  wrap.innerHTML = `
    <div class="dl-pop-card" role="dialog" aria-modal="true" aria-labelledby="dl-pop-title">
      <button type="button" class="dl-pop-close" aria-label="Close">×</button>
      <div class="dl-pop-art" aria-hidden="true"><img src="/assets/covers/relax.svg" alt=""></div>
      <div class="dl-pop-body">
        <span class="dl-pop-eyebrow">A gift for you</span>
        <h2 id="dl-pop-title">A free guided meditation</h2>
        <p>Get Akhilesh's 23-minute Relax meditation, plus an occasional calming note. Unsubscribe anytime.</p>
        <form class="dl-pop-form" name="newsletter" method="POST" data-netlify="true" netlify-honeypot="bot-field">
          <input type="hidden" name="form-name" value="newsletter">
          <p class="dl-pop-hp" aria-hidden="true"><label>Leave this empty <input name="bot-field" tabindex="-1" autocomplete="off"></label></p>
          <label><span>First name</span><input name="first-name" autocomplete="given-name" placeholder="Your first name"></label>
          <label><span>Email</span><input type="email" name="email" autocomplete="email" required placeholder="you@example.com"></label>
          <button type="submit">Send me the meditation</button>
          <p class="dl-pop-note"><a href="/legal#privacy">Privacy</a></p>
        </form>
        <div class="dl-pop-done" hidden>
          <h2>You're on the list.</h2>
          <p>Your meditation is ready now. Find a quiet spot and press play.</p>
          <a class="dl-pop-listen" href="/library-relax">Listen now</a>
        </div>
      </div>
    </div>`;
  document.body.append(wrap);

  const card = wrap.querySelector('.dl-pop-card');
  const form = wrap.querySelector('form');
  let lastFocus;
  const close = () => { wrap.hidden = true; localStorage.setItem(KEY, 'seen'); lastFocus?.focus?.(); };
  const open = () => {
    if (!wrap.hidden || localStorage.getItem(KEY)) return;
    lastFocus = document.activeElement;
    wrap.hidden = false;
    localStorage.setItem(KEY, 'seen');
    wrap.querySelector('input[name="first-name"]').focus({ preventScroll: true });
    removeEventListener('scroll', onScroll);
  };
  const onScroll = () => {
    if (scrollY > (document.documentElement.scrollHeight - innerHeight) * 0.5) open();
  };

  wrap.querySelector('.dl-pop-close').onclick = close;
  wrap.addEventListener('click', e => { if (!card.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !wrap.hidden) close(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() });
      if (!res.ok) throw new Error(res.status);
      localStorage.setItem(KEY, 'joined');
      form.hidden = true;
      wrap.querySelector('.dl-pop-done').hidden = false;
      wrap.querySelector('.dl-pop-listen').focus();
    } catch {
      button.disabled = false;
      button.textContent = 'Try again';
    }
  });

  setTimeout(open, 15000);
  addEventListener('scroll', onScroll, { passive: true });
})();
