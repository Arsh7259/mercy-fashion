// ============================================================
// MERCY — Interactive 3D Card Space & Specular Glare Engine
// ============================================================

const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function bindTiltCards(root = document) {
  if (reducedMotion) return;
  const cards = root.querySelectorAll('.product-card-3d, .genre-card-3d');
  cards.forEach(card => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = '1';
    const maxTilt = card.classList.contains('genre-card-3d') ? 11 : 9;

    let rafId = null;
    const glare = card.querySelector('.card-glare');

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 2 * maxTilt;
      const ry = (px - 0.5) * 2 * maxTilt;

      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        card.classList.remove('resetting');
        card.style.transform = `perspective(1150px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(10px) scale3d(1.018, 1.018, 1.018)`;
        if (glare) {
          glare.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255, 251, 244, 0.52) 0%, rgba(255, 251, 244, 0) 62%)`;
        }
      });
    };

    const onLeave = () => {
      if (rafId) cancelAnimationFrame(rafId);
      card.classList.add('resetting');
      card.style.transform = 'perspective(1150px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale3d(1,1,1)';
    };

    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);
  });
}

export function bindPDP3DStage(cardEl, sliderEl) {
  if (!cardEl || reducedMotion) return;
  const glare = cardEl.querySelector('.card-glare');
  let dragging = false;
  let startX = 0, startY = 0, rotY = 0, rotX = 0;

  const apply = (ry, rx) => {
    cardEl.style.transform = `perspective(1400px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.01,1.01,1.01)`;
    if (sliderEl) sliderEl.value = String(Math.round(ry));
    if (glare) {
      const gx = 50 + (ry / 25) * 40;
      const gy = 50 - (rx / 18) * 40;
      glare.style.opacity = '1';
      glare.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255, 250, 240, 0.45) 0%, rgba(255, 250, 240, 0) 60%)`;
    }
  };

  cardEl.addEventListener('pointerdown', (e) => {
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    cardEl.setPointerCapture(e.pointerId);
  });
  cardEl.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      rotY = Math.max(-24, Math.min(24, dx * 0.14));
      rotX = Math.max(-14, Math.min(14, -dy * 0.1));
      apply(rotY, rotX);
    } else {
      const rect = cardEl.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      apply((px - 0.5) * 18, (0.5 - py) * 12);
    }
  });
  cardEl.addEventListener('pointerup', () => { dragging = false; });
  cardEl.addEventListener('pointerleave', () => {
    if (dragging) return;
    cardEl.style.transform = 'perspective(1400px) rotateX(0deg) rotateY(0deg)';
    if (glare) glare.style.opacity = '0';
    if (sliderEl) sliderEl.value = '0';
  });

  if (sliderEl) {
    sliderEl.addEventListener('input', () => {
      apply(Number(sliderEl.value), 0);
    });
  }
}
