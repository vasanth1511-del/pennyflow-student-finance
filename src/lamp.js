// PennyFlow Interactive Hanging Orb Lamp Controller
// Pure SVG + Pointer Events + Damped Spring Physics (mouse, touch, and keyboard accessible)

(() => {
  const PULL_THRESHOLD = 38;
  const MAX_PULL = 72;
  const REST_CORD_Y = 182;
  const CORD_X = 130;
  const CORD_TOP_Y = 131;

  const COMMENTS = {
    sleeping: '↓ Pull the cord to light up',
    lit: "Welcome back — the light's on for you.",
    default: "Welcome back — the light's on for you.",
    username: 'Checking your account...',
    password: 'Keeping your password safe 🤫',
    'password-visible': 'Careful, password is visible 👀',
    signup: "Let's create your PennyFlow account ✨",
    forgot: "No worries — let's reset it!",
    recovery: 'Choose a strong new password 🔐',
    error: "Hmm, that didn't match — try again",
    success: 'All set! Opening your dashboard...',
  };

  const DUST_SPECS = [
    [18, 22, 3, 7.5, 0.0], [82, 18, 2.5, 8.2, 0.8], [28, 62, 2, 6.8, 1.4],
    [74, 58, 3.2, 9.0, 0.4], [12, 42, 2.2, 8.5, 2.1], [88, 40, 2.8, 7.2, 1.1],
    [40, 14, 2, 9.5, 1.8], [62, 16, 2.6, 8.0, 2.6], [34, 78, 2.4, 7.8, 0.6],
    [66, 80, 2.2, 8.6, 1.9], [22, 86, 3, 9.2, 2.4], [78, 88, 2.5, 7.4, 0.3],
    [48, 30, 1.8, 6.5, 1.2], [54, 72, 2.2, 8.4, 2.8],
  ];

  function prefersReducedMotion() {
    return typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  class PennyFlowLampController {
    constructor() {
      this.bgEl = null;
      this.zoneEl = null;
      this.knobEl = null;
      this.cordPathEl = null;
      this.cordBeadEl = null;
      this.lampBodyEl = null;
      this.hintEl = null;
      this.lit = false;
      this.mood = 'default';
      this.onLightChange = null;

      this.dragging = false;
      this.hasTriggeredThisDrag = false;
      this.startY = 0;
      this.startX = 0;
      this.pullOffset = 0;
      this.pullSwayX = 0;
      this.velocity = 0;
      this.swayVelocity = 0;
      this.rafId = 0;
      this.lastTime = 0;
      this.ac = null;
      this.bounceTimer = 0;
    }

    mount({ bgEl, zoneEl, initialLit = false, initialMood = 'default', onLightChange = null } = {}) {
      this.unmount();
      if (!bgEl || !zoneEl) return false;

      this.bgEl = bgEl;
      this.zoneEl = zoneEl;
      this.lit = Boolean(initialLit);
      this.mood = initialMood || 'default';
      this.onLightChange = typeof onLightChange === 'function' ? onLightChange : null;
      this.pullOffset = 0;
      this.pullSwayX = 0;
      this.velocity = 0;
      this.swayVelocity = 0;
      this.dragging = false;

      const dustHtml = DUST_SPECS.map(
        ([x, y, s, d, del]) =>
          `<span class="pf-dust" style="--x:${x}%;--y:${y}%;--s:${s}px;--d:${d}s;--del:-${del}s"></span>`
      ).join('');

      zoneEl.innerHTML = `
        <div class="pf-lamp-glow-outer" aria-hidden="true"></div>
        <div class="pf-lamp-glow-inner" aria-hidden="true"></div>
        <div class="pf-lamp-rays" aria-hidden="true"></div>
        <div class="pf-lamp-particles" aria-hidden="true">${dustHtml}</div>

        <svg class="pf-lamp-svg" viewBox="0 0 260 218" width="260" height="218" aria-hidden="true">
          <defs>
            <!-- Dim / Sleepy 3D orb shading -->
            <radialGradient id="pf-orb-off" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stop-color="#766d5e"/>
              <stop offset="48%" stop-color="#4e463b"/>
              <stop offset="85%" stop-color="#2c261f"/>
              <stop offset="100%" stop-color="#1e1914"/>
            </radialGradient>
            <!-- Warm Cream / Golden Lit 3D orb shading -->
            <radialGradient id="pf-orb-on" cx="44%" cy="38%" r="64%">
              <stop offset="0%" stop-color="#fffef5"/>
              <stop offset="32%" stop-color="#fef3c7"/>
              <stop offset="68%" stop-color="#fcd34d"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </radialGradient>
            <!-- Top screw cap -->
            <linearGradient id="pf-cap-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#3a3128"/>
              <stop offset="45%" stop-color="#6b5c4c"/>
              <stop offset="100%" stop-color="#2a221b"/>
            </linearGradient>
            <!-- Pearl / Gold Pull Bead -->
            <radialGradient id="pf-bead-grad" cx="36%" cy="30%" r="68%">
              <stop offset="0%" stop-color="#fffbeb"/>
              <stop offset="55%" stop-color="#fde68a"/>
              <stop offset="100%" stop-color="#b45309"/>
            </radialGradient>
          </defs>

          <!-- Top hanging wire -->
          <line x1="130" y1="0" x2="130" y2="41" stroke="#3f362c" stroke-width="2.2" stroke-linecap="round"/>

          <!-- Hanging Orb Group (pendulum pivot at 130, 41) -->
          <g id="pf-lamp-body" class="pf-lamp-body">
            <!-- Screw cap -->
            <rect x="120" y="39" width="20" height="10" rx="3" fill="url(#pf-cap-grad)"/>
            <line x1="121" y1="43" x2="139" y2="43" stroke="#1f1914" stroke-width="1"/>
            <line x1="121" y1="46.5" x2="139" y2="46.5" stroke="#1f1914" stroke-width="1"/>

            <!-- Zzz sleeping indicator -->
            <g class="pf-lamp-zz" fill="#9c8f7a" font-family="system-ui, sans-serif" font-weight="700">
              <text x="174" y="65" font-size="11" opacity="0.85">z</text>
              <text x="182" y="56" font-size="13" opacity="0.65">z</text>
            </g>

            <!-- 3D Rounded Spherical / Egg Orb -->
            <ellipse class="pf-orb-off" cx="130" cy="90" rx="40" ry="43" fill="url(#pf-orb-off)"/>
            <ellipse class="pf-orb-on" cx="130" cy="90" rx="40" ry="43" fill="url(#pf-orb-on)"/>

            <!-- Soft specular highlight -->
            <ellipse cx="116" cy="70" rx="14" ry="8" transform="rotate(-24 116 70)" fill="#ffffff" opacity="0.16"/>

            <!-- Cute Expressive Face -->
            <g id="pf-lamp-face" class="pf-lamp-face" transform="translate(130, 91)">
              <!-- Soft rosy blush -->
              <ellipse class="pf-cheek" cx="-19" cy="6" rx="5.8" ry="3.2" fill="#fb7185"/>
              <ellipse class="pf-cheek" cx="19" cy="6" rx="5.8" ry="3.2" fill="#fb7185"/>

              <!-- Sleeping / Password-closed eyes -->
              <g class="pf-eyes-closed">
                <line x1="-17" y1="-1" x2="-9" y2="-1" stroke="#231b14" stroke-width="2.2" stroke-linecap="round"/>
                <line x1="9" y1="-1" x2="17" y2="-1" stroke="#231b14" stroke-width="2.2" stroke-linecap="round"/>
              </g>

              <!-- Glossy open eyes with white catchlights (blinks naturally) -->
              <g class="pf-eyes-open">
                <g class="pf-eye-blink">
                  <circle cx="-13" cy="-2" r="4.3" fill="#1c130b"/>
                  <circle class="pf-catchlight" cx="-11.6" cy="-3.4" r="1.45" fill="#ffffff"/>
                  <circle cx="-14.2" cy="-0.6" r="0.65" fill="#ffffff" opacity="0.7"/>

                  <circle cx="13" cy="-2" r="4.3" fill="#1c130b"/>
                  <circle class="pf-catchlight" cx="14.4" cy="-3.4" r="1.45" fill="#ffffff"/>
                  <circle cx="11.8" cy="-0.6" r="0.65" fill="#ffffff" opacity="0.7"/>
                </g>
              </g>

              <!-- Happy ^ ^ eyes -->
              <g class="pf-eyes-happy">
                <path d="M-17 0 Q-13 -6 -9 0" fill="none" stroke="#2c1808" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M9 0 Q13 -6 17 0" fill="none" stroke="#2c1808" stroke-width="2.4" stroke-linecap="round"/>
              </g>

              <!-- Mouth variants -->
              <path class="pf-mouth-smile" d="M-5.5 6.5 Q0 12.5 5.5 6.5" fill="none" stroke="#2c1808" stroke-width="2.2" stroke-linecap="round"/>
              <line class="pf-mouth-flat" x1="-3.5" y1="8" x2="3.5" y2="8" stroke="#231b14" stroke-width="1.9" stroke-linecap="round"/>
              <circle class="pf-mouth-oh" cx="0" cy="8.5" r="2.6" fill="none" stroke="#2c1808" stroke-width="2"/>
            </g>

            <!-- Center Pull Cord & Pearl Bead -->
            <path id="pf-cord-path" d="M${CORD_X} ${CORD_TOP_Y} Q${CORD_X} ${(CORD_TOP_Y + REST_CORD_Y) / 2} ${CORD_X} ${REST_CORD_Y}" fill="none" stroke="#a89984" stroke-width="1.8" stroke-linecap="round"/>
            <circle id="pf-cord-bead" cx="${CORD_X}" cy="${REST_CORD_Y}" r="5.5" fill="url(#pf-bead-grad)" stroke="#fef3c7" stroke-width="0.9"/>
          </g>
        </svg>

        <!-- Accessible interactive pull knob overlay -->
        <button
          type="button"
          id="pf-lamp-knob"
          class="pf-lamp-knob"
          aria-pressed="${this.lit ? 'true' : 'false'}"
          aria-label="${this.lit ? 'Lamp is on. Pull or press to turn off.' : 'Pull the cord down or press Enter to turn on the lamp and reveal login.'}"
          title="Pull down or click to switch lamp"
        >
          <span class="pf-lamp-knob-ring" aria-hidden="true"></span>
        </button>

        <div id="pf-lamp-hint" class="pf-lamp-hint" aria-live="polite"></div>
      `;

      this.knobEl = zoneEl.querySelector('#pf-lamp-knob');
      this.cordPathEl = zoneEl.querySelector('#pf-cord-path');
      this.cordBeadEl = zoneEl.querySelector('#pf-cord-bead');
      this.lampBodyEl = zoneEl.querySelector('#pf-lamp-body');
      this.hintEl = zoneEl.querySelector('#pf-lamp-hint');

      this.syncVisuals();
      this.bindEvents();
      return true;
    }

    bindEvents() {
      if (!this.knobEl) return;
      this.ac = new AbortController();
      const { signal } = this.ac;

      let movedDuringPointer = false;

      this.knobEl.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        this.stopSpring();
        this.dragging = true;
        this.hasTriggeredThisDrag = false;
        movedDuringPointer = false;
        this.startY = e.clientY;
        this.startX = e.clientX;
        this.knobEl.classList.add('dragging');
        try {
          this.knobEl.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }, { signal });

      this.knobEl.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const rawDy = Math.max(0, e.clientY - this.startY);
        const rawDx = e.clientX - this.startX;
        if (rawDy > 4 || Math.abs(rawDx) > 4) movedDuringPointer = true;

        const pull = rawDy <= PULL_THRESHOLD
          ? rawDy
          : PULL_THRESHOLD + (rawDy - PULL_THRESHOLD) * 0.42;
        this.pullOffset = Math.min(MAX_PULL, pull);
        this.pullSwayX = Math.max(-14, Math.min(14, rawDx * 0.24));
        this.applyPullVisuals();

        if (!this.hasTriggeredThisDrag && this.pullOffset >= PULL_THRESHOLD) {
          this.hasTriggeredThisDrag = true;
          this.toggleLit();
        }
      }, { signal });

      const endDrag = (e) => {
        if (!this.dragging) return;
        this.dragging = false;
        this.knobEl?.classList.remove('dragging');
        if (e?.pointerId !== undefined) {
          try {
            this.knobEl?.releasePointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        }
        if (!movedDuringPointer && !this.hasTriggeredThisDrag) {
          this.animateClickPull();
          return;
        }
        this.startSpringBack();
      };

      this.knobEl.addEventListener('pointerup', endDrag, { signal });
      this.knobEl.addEventListener('pointercancel', endDrag, { signal });

      this.knobEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault();
          this.animateClickPull();
        }
      }, { signal });
    }

    animateClickPull() {
      if (prefersReducedMotion()) {
        this.toggleLit();
        this.pullOffset = 0;
        this.pullSwayX = 0;
        this.applyPullVisuals();
        return;
      }
      this.stopSpring();
      this.pullOffset = PULL_THRESHOLD + 8;
      this.pullSwayX = 0;
      this.applyPullVisuals();
      this.toggleLit();
      setTimeout(() => {
        if (this.zoneEl) this.startSpringBack();
      }, 95);
    }

    toggleLit() {
      this.setLit(!this.lit);
    }

    setLit(nextLit) {
      const wasLit = this.lit;
      this.lit = Boolean(nextLit);
      if (!wasLit && this.lit && !prefersReducedMotion()) {
        this.triggerSwitchBounce();
      }
      if (this.lit && (this.mood === 'sleeping' || !this.mood)) {
        this.mood = 'lit';
      }
      this.syncVisuals();
      if (this.onLightChange) {
        this.onLightChange(this.lit);
      }
    }

    triggerSwitchBounce() {
      if (!this.zoneEl) return;
      this.zoneEl.classList.remove('pf-lamp-bounce');
      void this.zoneEl.offsetWidth;
      this.zoneEl.classList.add('pf-lamp-bounce');
      clearTimeout(this.bounceTimer);
      this.bounceTimer = setTimeout(() => {
        this.zoneEl?.classList.remove('pf-lamp-bounce');
      }, 520);
    }

    setReaction(mood, customComment = '') {
      this.mood = mood || 'default';
      this.syncVisuals(customComment);
    }

    syncVisuals(customComment = '') {
      const effectiveMood = this.lit ? (this.mood || 'default') : 'sleeping';
      if (this.bgEl) {
        this.bgEl.classList.toggle('pf-lamp-lit', this.lit);
      }
      if (this.zoneEl) {
        this.zoneEl.setAttribute('data-mood', effectiveMood);
      }
      if (this.knobEl) {
        this.knobEl.setAttribute('aria-pressed', this.lit ? 'true' : 'false');
        this.knobEl.setAttribute(
          'aria-label',
          this.lit
            ? 'Lamp is on. Pull or press to turn off.'
            : 'Pull the cord down or press Enter to turn on the lamp and reveal login.'
        );
      }
      if (this.hintEl) {
        const nextText = customComment || COMMENTS[effectiveMood] || COMMENTS.default;
        if (this.hintEl.textContent !== nextText) {
          this.hintEl.textContent = nextText;
        }
      }
    }

    applyPullVisuals() {
      const endY = REST_CORD_Y + this.pullOffset;
      const endX = CORD_X + this.pullSwayX;
      const midY = (CORD_TOP_Y + endY) / 2;
      const ctrlX = CORD_X + this.pullSwayX * 0.45;
      if (this.cordPathEl) {
        this.cordPathEl.setAttribute('d', `M${CORD_X} ${CORD_TOP_Y} Q${ctrlX.toFixed(1)} ${midY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`);
      }
      if (this.cordBeadEl) {
        this.cordBeadEl.setAttribute('cx', endX.toFixed(1));
        this.cordBeadEl.setAttribute('cy', endY.toFixed(1));
      }
      if (this.knobEl) {
        this.knobEl.style.setProperty('--pf-pull-x', `${this.pullSwayX.toFixed(1)}px`);
        this.knobEl.style.setProperty('--pf-pull-y', `${this.pullOffset.toFixed(1)}px`);
      }
      if (this.lampBodyEl) {
        const bob = Math.min(3.5, this.pullOffset * 0.045);
        const tilt = Math.max(-2.5, Math.min(2.5, this.pullSwayX * 0.14));
        this.lampBodyEl.style.transform = `translateY(${bob.toFixed(2)}px) rotate(${tilt.toFixed(2)}deg)`;
      }
    }

    startSpringBack() {
      if (prefersReducedMotion()) {
        this.pullOffset = 0;
        this.pullSwayX = 0;
        this.velocity = 0;
        this.swayVelocity = 0;
        this.applyPullVisuals();
        return;
      }
      this.stopSpring();
      this.lastTime = performance.now();

      const step = (now) => {
        const dt = Math.min((now - this.lastTime) / 1000, 0.033);
        this.lastTime = now;

        const stiffness = 260;
        const damping = 15;
        const accelY = -stiffness * this.pullOffset - damping * this.velocity;
        const accelX = -stiffness * this.pullSwayX - damping * this.swayVelocity;

        this.velocity += accelY * dt;
        this.swayVelocity += accelX * dt;
        this.pullOffset += this.velocity * dt;
        this.pullSwayX += this.swayVelocity * dt;

        if (
          Math.abs(this.pullOffset) < 0.25 && Math.abs(this.velocity) < 1.5
          && Math.abs(this.pullSwayX) < 0.25 && Math.abs(this.swayVelocity) < 1.5
        ) {
          this.pullOffset = 0;
          this.pullSwayX = 0;
          this.velocity = 0;
          this.swayVelocity = 0;
          this.applyPullVisuals();
          this.rafId = 0;
          return;
        }

        this.applyPullVisuals();
        this.rafId = requestAnimationFrame(step);
      };

      this.rafId = requestAnimationFrame(step);
    }

    stopSpring() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    unmount() {
      this.stopSpring();
      clearTimeout(this.bounceTimer);
      if (this.ac) {
        this.ac.abort();
        this.ac = null;
      }
      this.bgEl = null;
      this.zoneEl = null;
      this.knobEl = null;
      this.cordPathEl = null;
      this.cordBeadEl = null;
      this.lampBodyEl = null;
      this.hintEl = null;
    }
  }

  window.PennyFlowLamp = new PennyFlowLampController();
  window.dispatchEvent(new CustomEvent('pflamp-ready'));
})();
