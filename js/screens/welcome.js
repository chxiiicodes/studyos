import * as store from '../db.js';
import * as D from '../domain.js';
import { esc, I, haptic } from '../ui.js';

/** Écran « Prénom » (premier lancement). */
export function nameScreen(onDone) {
  return {
    nav: false, cls: 'nonav', noRerender: true,
    render() {
      return `<div style="padding-top:48px"><div class="head" style="font-size:14px;letter-spacing:6px;color:var(--accent);font-weight:600">STUDYOS</div>
        <h1 class="title" style="font-size:34px;margin-top:20px">Comment t’appelles-tu ?</h1>
        <p class="sub" style="font-size:16px">Ton prénom reste sur ce téléphone. Rien n’est envoyé nulle part.</p>
        <input class="field" id="nm" autofocus autocomplete="given-name" autocapitalize="words" maxlength="24" placeholder="Ton prénom" style="margin-top:28px;font-size:30px;min-height:72px;font-family:var(--font-head);font-weight:var(--head-w);border-radius:24px" aria-label="Prénom"></div>
        <div class="fixed-bottom" style="bottom:calc(20px + env(safe-area-inset-bottom,0px))"><button class="btn" id="go" data-act="go" disabled>Commencer</button></div>`;
    },
    actions: { go: () => { const v = document.getElementById('nm').value.trim(); if (!v) return; haptic(15); store.setSetting('name', v); store.flush().then(onDone); } },
    setup(root) {
      const inp = root.querySelector('#nm'), btn = root.querySelector('#go');
      inp.addEventListener('input', () => { btn.disabled = !inp.value.trim(); });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
      setTimeout(() => inp.focus(), 120);
    },
  };
}

/** Écran de bienvenue plein écran (~1,8 s, skippable d'un tap). */
export function showWelcome(host, { name, ready }) {
  return new Promise((resolve) => {
    const now = Date.now();
    const el = document.createElement('div');
    el.className = 'splash';
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Continuer'); el.tabIndex = 0;
    el.innerHTML = `<div class="halo"></div>
      <svg class="circle" width="320" height="320" viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="140" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="2"/><circle cx="160" cy="160" r="140" fill="none" stroke="var(--splash-kicker)" stroke-width="3" stroke-linecap="round" stroke-dasharray="520 880" transform="rotate(-70 160 160)"/></svg>
      <div class="content"><div class="kick">STUDYOS</div><div class="hi">${D.greeting(now)},</div><h1 class="nm">${esc(name)}</h1><div class="bar"></div><div class="q">Prêt pour une bonne session ?</div></div>
      <div class="tap">Touche l’écran pour continuer</div>`;
    host.appendChild(el);
    let done = false;
    const finish = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); resolve(); }, 340); };
    el.addEventListener('click', finish);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') finish(); });
    // la base et les données de l'accueil se préparent pendant ce temps
    Promise.all([new Promise((r) => setTimeout(r, 1800)), ready?.() ?? Promise.resolve()]).then(finish);
  });
}
