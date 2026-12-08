import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { divineLightDetails, relaxDetails } from './lesson-details.js';

const byId = id => document.getElementById(id);
const auth = byId('auth');
const status = byId('status');
let linkCode;
let account;
let selected;
const query = new URLSearchParams(location.search);
const demo = query.get('demo') === '1';
const demoEmail = 'demo@example.com';
const demoLessons = [
  { id: 'divine', title: 'Divine Light', ...divineLightDetails },
  { id: 'sleep', title: 'Relax', ...relaxDetails },
];
const demoMemberAudio = [
  { id: 'i-am-enough-long', title: 'I am worthy, I am enough', minutes: 28, file: '/media/Paid/i-am-enough-long.mp3', name: 'Divine-Light-I-Am-Enough-Long.mp3', size: '40 MB' },
  { id: 'building-patience-long', title: 'Building patience', minutes: 30, file: '/media/Paid/building-patience-long.mp3', name: 'Divine-Light-Building-Patience-Long.mp3', size: '42 MB' },
];
const demoProgressKey = 'divine-light-demo-progress';

function demoAccount() {
  const completed = JSON.parse(sessionStorage.getItem(demoProgressKey) || '[]');
  return { firstName: 'Alex', active: true, hasBilling: false, lessons: demoLessons, completed, memberAudio: demoMemberAudio };
}


function message(text = '') {
  status.textContent = text;
  status.hidden = !text;
}

async function api(payload, endpoint = '/api/membership') {
  const response = await fetch(endpoint, payload ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  } : { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Membership is temporarily unavailable.');
  return data;
}

const signInApi = payload => api(payload, '/api/member-auth');

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function renderLibraryProgress() {
  const lessons = account.lessons;
  const completed = lessons.filter(lesson => account.completed.includes(lesson.id)).length;
  byId('course-library').hidden = lessons.length === 0;
  if (!lessons.length) return;

  byId('course-progress').textContent = `${completed} of ${lessons.length} lessons complete`;
  const progress = byId('library-progress');
  progress.max = lessons.length;
  progress.value = completed;
  const next = lessons.find(lesson => !account.completed.includes(lesson.id)) || lessons[0];
  const resume = byId('resume');
  resume.textContent = completed === lessons.length ? 'Revisit the library' : completed ? 'Continue learning' : 'Start first lesson';
  resume.onclick = () => showLesson(next);
}

function renderLessonOutline() {
  byId('lesson-list').replaceChildren(...account.lessons.map(lesson => {
    const row = element('li', '');
    const complete = account.completed.includes(lesson.id);
    const button = element('button', 'lesson-link', lesson.title);
    button.type = 'button';
    if (lesson.id === selected.id) button.setAttribute('aria-current', 'step');
    button.append(element('span', 'lesson-state', complete ? 'Complete' : 'To do'));
    button.onclick = () => showLesson(lesson);
    row.append(button);
    return row;
  }));
}

function renderCards() {
  renderLibraryProgress();
  byId('lessons').replaceChildren(...account.lessons.map(lesson => {
    const card = element('article', 'course-card');
    const cover = lessonCover(lesson);
    const body = element('div', 'card-body');
    const progress = element('progress', '');
    progress.max = 1;
    progress.value = account.completed.includes(lesson.id) ? 1 : 0;
    progress.setAttribute('aria-label', `${lesson.title} completion`);
    const button = element('button', 'cta', progress.value ? 'Revisit lesson' : 'Open lesson');
    button.type = 'button';
    button.addEventListener('click', () => showLesson(lesson));
    body.append(element('h3', 'card-title', lesson.title), progress, element('p', 'card-description', lesson.description), button);
    card.append(cover, body);
    return card;
  }), ...recordingCards(), ...comingSoonCards());
}

// Cover art shared with the public Library, so both areas look like one site.
const coverArt = {
  divine: '/assets/covers/divine-light.svg',
  'relaxation-long': '/assets/covers/relaxation.svg',
  sleep: '/assets/covers/relax.svg',
  'i-am-enough-long': '/assets/covers/i-am-enough.svg',
  'building-patience-long': '/assets/covers/building-patience.svg',
};

function lessonCover(item, tag) {
  const art = coverArt[item.id];
  const cover = element('div', art ? 'cover cover-art-wrap' : 'cover cover-divine');
  cover.setAttribute('aria-hidden', 'true');
  if (art) {
    const img = element('img', 'cover-art');
    img.src = art;
    img.alt = '';
    img.loading = 'lazy';
    cover.append(img);
  } else {
    cover.innerHTML = '<svg viewBox="0 0 64 48"><path d="M32 6c6 7 8 15 0 30C24 21 26 13 32 6z"/><path d="M32 36C25 30 14 26 6 26c3 9 14 14 26 10z"/><path d="M32 36c7-6 18-10 26-10-3 9-14 14-26 10z"/><path d="M10 43h44"/></svg>';
  }
  if (tag) cover.append(element('span', 'cover-tag', tag));
  return cover;
}

// Recordings whose folders in the Members audio folder are still empty. Remove one once its audio is added.
const comingSoon = [
  { motif: 'mist', type: 'Course', title: 'Chakra Balance Journey', description: 'Explore each energy center with guided practices and reflections.' },
  { motif: 'deep', type: 'Meditation', title: 'Soften Into Sleep', description: 'Let go of the day and ease gently toward rest.' },
  { id: 'relaxation-long', type: 'Meditation', title: 'Relaxation', description: 'A longer, deeper guided relaxation for members.' },
  { motif: 'contour', type: 'Course', title: 'Calm for Anxious Days', description: 'Simple, repeatable tools for moments when anxiety rises.' },
  { motif: 'dawn', type: 'Meditation', title: 'Morning Light Intention', description: 'A short practice to begin the day grounded and clear.' },
  { motif: 'release', type: 'Healing tool', title: 'Emotional Release Practice', description: "A guided way to notice, name, and let go of what you've been carrying." },
];

function comingSoonCards() {
  if (!account.lessons.length) return [];
  return comingSoon.map(item => {
    const card = element('article', 'course-card is-soon');
    const body = element('div', 'card-body');
    body.append(element('span', 'card-meta', item.type), element('h3', 'card-title', item.title), element('p', 'card-description', item.description), element('span', 'soon-pill', 'Coming soon'));
    const cover = item.motif ? element('div', `cover lib-cover lib-cover--${item.motif}`) : lessonCover(item);
    if (item.motif) cover.setAttribute('aria-hidden', 'true');
    card.append(cover, body);
    return card;
  });
}

// Full-length recordings from /media/Paid/, shown as cards beside the lessons.
function recordingCards() {
  return (account.memberAudio || []).map(item => {
    const card = element('article', 'course-card');
    const body = element('div', 'card-body');
    const audio = element('audio', 'card-audio');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = item.file;
    audio.setAttribute('aria-label', `Play ${item.title}, full length`);
    const actions = element('div', 'card-actions');
    const link = element('a', 'cta secondary', 'Download');
    link.href = item.file;
    link.setAttribute('download', item.name);
    link.setAttribute('aria-label', `Download ${item.title}, full length (${item.size})`);
    actions.append(link);
    body.append(element('h3', 'card-title', item.title), element('p', 'card-meta', `Full length · ${item.minutes} min · Guided by Akhilesh`), audio, actions);
    card.append(lessonCover(item, `${item.minutes} min`), body);
    return card;
  });
}

function showLesson(lesson) {
  selected = lesson;
  byId('account').hidden = true;
  byId('lesson').hidden = false;
  byId('lesson-title').textContent = lesson.title;
  byId('lesson-copy').textContent = lesson.content;
  byId('lesson-meta').textContent = lesson.meta || '';
  byId('lesson-meta').hidden = !lesson.meta;
  byId('lesson-notes').hidden = !lesson.notes?.length;
  byId('lesson-notes-list').replaceChildren(...(lesson.notes || []).map(note => element('li', '', note)));
  byId('lesson-audio').hidden = !lesson.audio;
  if (lesson.audio) byId('lesson-audio').href = lesson.audio;
  const player = byId('lesson-player');
  const recording = lesson.audio === '/library-relax' ? '/media/relax.mp3' : '';
  if ((player.getAttribute('src') || '') !== recording) {
    player.pause();
    if (recording) player.src = recording;
    else player.removeAttribute('src');
    player.load();
  }
  player.hidden = !recording;
  const next = account.lessons[account.lessons.indexOf(lesson) + 1];
  byId('next-lesson').hidden = !next;
  byId('next-lesson').onclick = next ? () => showLesson(next) : null;
  renderLessonOutline();
  byId('complete').textContent = account.completed.includes(lesson.id) ? 'Mark incomplete' : 'Mark complete';
  byId('lesson-title').focus();
}

function renderMemberAudio() {
  const items = account.memberAudio || [];
  byId('member-audio').hidden = !items.length || account.lessons.length > 0;
  byId('member-audio-list').replaceChildren(...items.map(item => {
    const row = element('li', 'download-item member-audio-item');
    const info = element('div', 'member-audio-info');
    info.append(element('span', 'download-title', item.title), element('span', 'member-audio-meta', `${item.minutes} min · ${item.size}`));
    const audio = element('audio', 'member-audio-player');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = item.file;
    audio.setAttribute('aria-label', `Play ${item.title}, full length`);
    const link = element('a', 'cta download-btn', 'Download');
    link.href = item.file;
    link.setAttribute('download', item.name);
    link.setAttribute('aria-label', `Download ${item.title}, full length (${item.size})`);
    info.append(audio);
    row.append(info, link);
    return row;
  }));
}

function renderLibraryOffer() {
  const owns = Boolean(account.ownsLibrary);
  byId('library-offer').hidden = demo || owns || !account.libraryForSale;
  byId('downloads').hidden = !owns;
  byId('download-list').replaceChildren(...(account.downloads || []).map(item => {
    const row = element('li', 'download-item');
    const link = element('a', 'cta download-btn', 'Download');
    link.href = item.file;
    link.setAttribute('download', item.name);
    link.setAttribute('aria-label', `Download ${item.title} (${item.size})`);
    row.append(element('span', 'download-title', `${item.title} · ${item.size}`), link);
    return row;
  }));
  if (new URLSearchParams(location.search).get('purchase') === 'complete') {
    message(owns ? 'Payment received. Your downloads are ready below.'
      : 'Payment received. Your downloads will appear in a moment. Refresh the page if they do not.');
  }
}

async function openAccount() {
  byId('login').hidden = true;
  byId('sign-out').hidden = false;
  account = demo ? demoAccount() : await api();
  byId('account').hidden = false;
  const showPreview = !demo && !account.active;
  byId('account-title').textContent = showPreview ? 'Personal member library' : 'Your member library';
  if (!showPreview && account.firstName) byId('account-title').textContent = `Welcome back, ${account.firstName}`;
  byId('member-preview').hidden = !showPreview;
  byId('member-preview-copy').hidden = !showPreview;
  byId('subscription-status').textContent = account.active ? 'Your membership is active.' :
    account.hasBilling ? 'Manage billing to restore access.' : 'Join to unlock your member library and save lesson progress.';
  if (account.billingReady === false) {
    byId('subscription-status').textContent = 'You’re signed in. Membership billing is being set up.';
    byId('billing').closest('.membership').hidden = true;
  }
  if (demo) {
    byId('subscription-status').textContent = 'Demo account · progress is saved in this tab.';
    byId('billing').closest('.membership').hidden = true;
  }
  byId('billing').textContent = account.hasBilling ? 'Manage membership' : 'Join membership';
  renderLibraryOffer();
  renderMemberAudio();
  renderCards();
}

async function run(button, action) {
  button.disabled = true;
  message();
  try { await action(); }
  catch (error) { message(error.message || 'Something went wrong. Please try again.'); }
  finally { button.disabled = false; }
}

auth.addEventListener('submit', event => {
  event.preventDefault();
  void run(byId('auth-submit'), async () => {
    if (demo) {
      await openAccount();
    } else if (linkCode) {
      const code = linkCode;
      try {
        await signInApi({ action: 'redeem', code });
        await openAccount();
      } finally {
        linkCode = null;
        byId('email-field').hidden = false;
        auth.email.required = true;
        byId('auth-submit').textContent = 'Send sign-in link';
      }
    } else {
      const result = await signInApi({ action: 'send', email: auth.email.value });
      message(result.message);
    }
  });
});

const passkeyButtons = [byId('create-passkey'), byId('sign-in-passkey')];
for (const button of passkeyButtons) {
  button.onclick = () => {
    const other = passkeyButtons.find(item => item !== button);
    other.disabled = true;
    void run(button, async () => {
      const kind = button.id === 'create-passkey' ? 'register' : 'login';
      const endpoint = '/api/member-passkey';
      const { flow, options } = await api({ action: 'begin', kind }, endpoint);
      const verify = kind === 'register' ? startRegistration : startAuthentication;
      const response = await verify({ optionsJSON: options });
      await api({ action: 'finish', kind, flow, response }, endpoint);
      await openAccount();
    }).finally(() => { other.disabled = false; });
  };
}

byId('sign-out').onclick = event => void run(event.currentTarget, async () => {
  if (!demo) await signInApi({ action: 'logout' });
  location.replace(demo ? '/members?demo=1' : '/members');
});
byId('billing').onclick = event => void run(event.currentTarget, async () => {
  const { url } = await api({ action: account.hasBilling ? 'manage' : 'checkout' });
  location.assign(url);
});
byId('buy-library').onclick = event => void run(event.currentTarget, async () => {
  const { url } = await api({ action: 'buy-library' });
  location.assign(url);
});
byId('back').onclick = () => {
  byId('lesson-player').pause();
  byId('lesson').hidden = true;
  byId('account').hidden = false;
  renderCards();
  byId('account-title').focus();
};
byId('complete').onclick = event => void run(event.currentTarget, async () => {
  const lesson = selected;
  const complete = !account.completed.includes(lesson.id);
  if (!demo) await api({ action: 'complete', lesson: lesson.id, complete });
  account.completed = account.completed.filter(id => id !== lesson.id);
  if (complete) account.completed.push(lesson.id);
  if (demo) sessionStorage.setItem(demoProgressKey, JSON.stringify(account.completed));
  if (selected === lesson && !byId('lesson').hidden) showLesson(lesson);
  else renderCards();
});

void run(byId('auth-submit'), async () => {
  try { await startPage(); } finally { byId('login').removeAttribute('data-checking'); }
});

async function startPage() {
  if (demo) {
    byId('login-demo-link').hidden = true;
    if (query.get('view') === 'library') {
      await openAccount();
    }
    byId('auth-title').textContent = 'Try the demo library.';
    byId('auth-copy').textContent = 'Sample sign-in details only. This demo uses sample lessons and has no billing.';
    auth.email.value = demoEmail;
    auth.autocomplete = 'off';
    auth.email.readOnly = true;
    byId('auth-submit').textContent = 'Sign in to demo';
    return;
  }
  linkCode = new URLSearchParams(location.hash.slice(1)).get('member_link');
  if (linkCode) {
    history.replaceState(null, '', location.pathname + location.search);
    byId('auth-title').textContent = 'Finish signing in.';
    byId('auth-copy').textContent = 'Continue to your Divine Light account.';
    byId('email-field').hidden = true;
    auth.email.required = false;
    byId('auth-submit').textContent = 'Continue to account';
  } else if ((await signInApi()).signedIn) {
    await openAccount();
  } else if (browserSupportsWebAuthn()) {
    byId('passkey-actions').hidden = false;
    byId('auth-copy').textContent = 'Use your device or password manager to create a passkey.';
  } else {
    byId('auth-copy').textContent = 'This browser does not support passkeys. A supported device can create an account.';
  }
}
