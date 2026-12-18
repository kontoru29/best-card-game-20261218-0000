// Lantern Duel — Nine Tides: motion and flourish.
//
// CSS keyframes in index.html do the heavy lifting (deal-in stagger,
// hover lift, clash flash, banner pop, lantern confetti, tide flood).
// This module is the conductor: it spawns floating damage numbers,
// combo banners and lantern particles into the overlay layer, and
// shakes elements that refuse an action. In screenshot mode everything
// is placed frozen instead of animated, so shots are deterministic.

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A floating "-4" over a life total or lane. `frozen` pins it in place
// for screenshots; live play lets it rise and fade.
export function floatText(layer, text, x, y, kind = 'damage', frozen = false) {
  const el = document.createElement('div');
  el.className = `floater floater-${kind}${frozen ? ' frozen' : ''}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  if (!frozen) setTimeout(() => el.remove(), 1500);
  return el;
}

// The big centre banner: "FLUSH +4", "ROUND 3", "ANCHOR HOLDS".
// One at a time; a new banner replaces the old.
export function showBanner(layer, text, sub = '', kind = 'combo', frozen = false) {
  layer.querySelectorAll('.banner').forEach((el) => el.remove());
  const el = document.createElement('div');
  el.className = `banner banner-${kind}${frozen ? ' frozen' : ''}`;
  const title = document.createElement('div');
  title.className = 'banner-title';
  title.textContent = text;
  el.appendChild(title);
  if (sub) {
    const subEl = document.createElement('div');
    subEl.className = 'banner-sub';
    subEl.textContent = sub;
    el.appendChild(subEl);
  }
  layer.appendChild(el);
  if (!frozen) setTimeout(() => el.remove(), 1900);
  return el;
}

export function clearBanners(layer) {
  layer.querySelectorAll('.banner').forEach((el) => el.remove());
}

// Refusal shake: unaffordable card, full lane, wrong phase.
export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  // Restart the animation even if the class was already applied.
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 450);
}

// Flash a lane column when its clash lands; colour says who won it.
export function flashLane(laneEl, winner) {
  if (!laneEl) return;
  laneEl.classList.add(`clash-flash-${winner}`);
  setTimeout(() => laneEl.classList.remove(`clash-flash-${winner}`), 900);
}

// Victory: paper lanterns released over the harbour, drifting up with
// warm glows. Positions come from a seeded generator in shot mode so
// the win screenshot never changes between captures.
export function releaseLanterns(layer, count = 26, rng = Math.random, frozen = false) {
  const hues = ['#ffb347', '#ff8a5c', '#ffd97a', '#ff7a9e', '#9be7c4'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = `lantern-particle${frozen ? ' frozen' : ''}`;
    const size = 14 + rng() * 26;
    el.style.width = `${size}px`;
    el.style.height = `${size * 1.18}px`;
    el.style.left = `${rng() * 96}%`;
    el.style.background = `radial-gradient(circle at 50% 42%, #fff6dd 0%, ${hues[i % hues.length]} 58%, rgba(120,40,0,0.55) 100%)`;
    if (frozen) {
      el.style.top = `${4 + rng() * 62}%`;
    } else {
      el.style.bottom = '-60px';
      el.style.animationDelay = `${rng() * 1.6}s`;
      el.style.animationDuration = `${4.5 + rng() * 3.5}s`;
      setTimeout(() => el.remove(), 9000);
    }
    layer.appendChild(el);
  }
}

// Defeat: the tide comes over the table. A translucent blue sheet with
// a wavy crest rises and stays; cards behind it tilt in the current
// (the .flooded class on the stage handles the tilt).
export function floodTable(layer, frozen = false) {
  const el = document.createElement('div');
  el.className = `flood${frozen ? ' frozen' : ''}`;
  el.innerHTML = '<div class="flood-crest"></div><div class="flood-body"></div>';
  layer.appendChild(el);
  return el;
}

// Stagger helper: add the deal-in class to freshly drawn hand cards
// with a per-card delay, then clean up so re-renders stay still.
export function dealIn(cardEls) {
  cardEls.forEach((el, i) => {
    el.style.animationDelay = `${i * 90}ms`;
    el.classList.add('deal-in');
    setTimeout(() => {
      el.classList.remove('deal-in');
      el.style.animationDelay = '';
    }, 700 + i * 90);
  });
}

// Centre coordinates of an element inside the stage, for floaters.
export function stagePoint(stage, el) {
  const stageRect = stage.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const scaleX = 1280 / stageRect.width;
  const scaleY = 720 / stageRect.height;
  return {
    x: (rect.left + rect.width / 2 - stageRect.left) * scaleX,
    y: (rect.top + rect.height / 2 - stageRect.top) * scaleY,
  };
}
