// GSAP motion for the Homesteader in each story panel. Panels are inline SVGs
// compiled by SVG-Agent; their groups keep their names, prefixed per panel
// (p1__head, p2__mallet…). Every panel gets an idle "alive" layer (breathing,
// blinking, a wagging fox tail) plus the scene's own action.
//
// Two things about SVG-Agent's output shape every tween here:
// 1. Parts already carry transforms (the Homesteader sits at y 0.12, scaled
//    0.8; the letter-bird is tilted -16°). GSAP's x/y/rotation/scale are
//    absolute, so every motion is expressed relative to the part's own pose.
// 2. Drawing space is y-up and flipped at the root, inside scaled groups.
//    Pivots are measured on screen (a fraction of the part's visible box) and
//    mapped into the part's PARENT coordinates, which is the space GSAP reads
//    svgOrigin in (it only inverts the part's own matrix).

export function createPanelMotion(gsap, svg, n) {
  const q = (name) => svg.querySelector(`#p${n}__${name}`);
  const tweens = [];
  const add = (t) => (tweens.push(t), t);
  const loop = { repeat: -1, yoyo: true, ease: 'sine.inOut' };

  // Screen pixels → the part's parent units (y-up, so +y moves a part up).
  const unitsPerPx = (el) => 1 / Math.abs(el.parentNode.getScreenCTM().d);
  const pivot = (el, fx, fy) => {
    const r = el.getBoundingClientRect();
    const p = new DOMPoint(r.left + r.width * fx, r.top + r.height * fy).matrixTransform(el.parentNode.getScreenCTM().inverse());
    return `${p.x} ${p.y}`;
  };
  const base = (el, prop) => Number(gsap.getProperty(el, prop));
  /** Where a limb joins the body: the point of the limb's box nearest the anchor's centre. */
  const joint = (el, anchor) => {
    const r = el.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const ax = a.left + a.width / 2;
    const ay = a.top + a.height / 2;
    const x = Math.min(Math.max(ax, r.left), r.right);
    const y = Math.min(Math.max(ay, r.top), r.bottom);
    return [(x - r.left) / r.width, (y - r.top) / r.height];
  };

  // --- relative motion helpers (all measured before anything moves) --------
  /** Rock a part ±deg around a pivot given as fractions of its visible box. */
  function swing(el, deg, fx, fy, period, extra = {}) {
    if (!el) return;
    const r = base(el, 'rotation');
    const svgOrigin = pivot(el, fx, fy);
    add(gsap.fromTo(el, { rotation: r - deg, svgOrigin }, { rotation: r + deg, svgOrigin, duration: period / 2, ...loop, ...extra }));
  }
  /** Bob a part up by `px` screen pixels and back. */
  function bob(el, px, period, extra = {}) {
    if (!el) return;
    const y = base(el, 'y');
    add(gsap.to(el, { y: y + px * unitsPerPx(el), duration: period / 2, ...loop, ...extra }));
  }
  /** Swell a part vertically by `amount` (0.02 = 2%) from its base. */
  function breathe(el, amount, period) {
    if (!el) return;
    const s = base(el, 'scaleY');
    add(gsap.to(el, { scaleY: s * (1 + amount), svgOrigin: pivot(el, 0.5, 1), duration: period / 2, ...loop }));
  }
  function blink(closed = 0.1) {
    const eyes = q('eyes');
    if (!eyes) return;
    const s = base(eyes, 'scaleY');
    const svgOrigin = pivot(eyes, 0.5, 0.55);
    add(
      gsap
        .timeline({ repeat: -1, repeatRefresh: true, delay: gsap.utils.random(0.5, 2) })
        .to(eyes, { scaleY: s * closed, svgOrigin, duration: 0.07, ease: 'power2.in' })
        .to(eyes, { scaleY: s, svgOrigin, duration: 0.1, ease: 'power2.out' })
        .to({}, { duration: 'random(2.2, 4.8)' })
    );
  }
  // The fox's tail group is translated to its root, so its own (x, y) IS the
  // root in parent coordinates: pivot exactly there, not on a guessed corner.
  function wagTail(deg, period) {
    const tail = q('fox-tail');
    if (!tail) return;
    const r = base(tail, 'rotation');
    const svgOrigin = `${base(tail, 'x')} ${base(tail, 'y')}`;
    add(gsap.fromTo(tail, { rotation: r - deg, svgOrigin }, { rotation: r + deg, svgOrigin, duration: period / 2, ...loop }));
  }
  /** Swing a limb around where it meets the body (torso by default). */
  function limb(el, deg, period, extra = {}, anchor = q('torso')) {
    if (!el || !anchor) return swing(el, deg, 0.5, 0, period, extra);
    const [fx, fy] = joint(el, anchor);
    swing(el, deg, fx, fy, period, extra);
  }

  // --- scenes ----------------------------------------------------------------
  const scenes = {
    // I. Setting out: a walking bob, legs and free arm in stride, the lantern swinging.
    1() {
      const stride = 0.6;
      bob(q('homesteader'), 3, stride);
      limb(q('leg-front'), 5, stride * 2);
      limb(q('leg-back'), 5, stride * 2, { delay: -stride });
      limb(q('arm-back'), 7, stride * 2, { delay: -stride });
      // The lantern hangs from its ring, which sits inside the mitten.
      swing(q('lantern'), 5, 0.5, 0, stride * 2);
      swing(q('head'), 1.5, 0.5, 0.95, stride * 4);
      bob(q('fox-placement'), 2, stride / 2);
      blink();
      wagTail(5, 0.5);
    },

    // II. Raising the frame: wind up, a short chop, impact, recover.
    2() {
      const arm = q('arm-raised');
      const mallet = q('mallet');
      if (arm && mallet) {
        const r = base(arm, 'rotation');
        const shoulder = pivot(arm, 0.5, 1);
        const swingParts = [arm, mallet];
        const body = q('homesteader');
        const bodyY = base(body, 'y');
        const tl = gsap
          .timeline({ repeat: -1, repeatDelay: 0.4 })
          .to(swingParts, { rotation: r + 12, svgOrigin: shoulder, duration: 0.45, ease: 'power2.out' })
          .to(swingParts, { rotation: r - 10, svgOrigin: shoulder, duration: 0.12, ease: 'power3.in' })
          .addLabel('impact')
          .to(body, { y: bodyY - 2 * unitsPerPx(body), duration: 0.06, yoyo: true, repeat: 1 }, 'impact');
        const arcs = q('motion');
        if (arcs) tl.fromTo(arcs, { opacity: 1 }, { opacity: 0.25, duration: 0.5 }, 'impact');
        const peg = q('peg');
        if (peg) tl.fromTo(peg, { x: base(peg, 'x') }, { x: base(peg, 'x') + 1.5 * unitsPerPx(peg), duration: 0.04, yoyo: true, repeat: 3 }, 'impact');
        const sweat = q('sweat');
        if (sweat) tl.fromTo(sweat, { y: base(sweat, 'y') }, { y: base(sweat, 'y') + 4 * unitsPerPx(sweat), duration: 0.12, yoyo: true, repeat: 1 }, 'impact');
        tl.to(swingParts, { rotation: r, svgOrigin: shoulder, duration: 0.5, ease: 'power2.inOut' }, 'impact+=0.15');
        add(tl);
      }
      breathe(q('torso'), 0.02, 1.4);
      blink();
      wagTail(4, 1.2);
    },

    // III. The hearth is lit: a slow drowsy nod, drifting z's, a sleeping fox.
    3() {
      const head = q('head');
      if (head) {
        const r = base(head, 'rotation');
        const neck = pivot(head, 0.5, 0.95);
        add(
          gsap
            .timeline({ repeat: -1, repeatDelay: 1.2 })
            .to(head, { rotation: r - 5, svgOrigin: neck, duration: 2.6, ease: 'sine.in' })
            .to(head, { rotation: r, svgOrigin: neck, duration: 0.35, ease: 'back.out(2)' })
        );
      }
      const zzz = q('zzz');
      if (zzz) {
        const y = base(zzz, 'y');
        const u = unitsPerPx(zzz);
        add(gsap.fromTo(zzz, { y: y - 4 * u, opacity: 0 }, { keyframes: [{ y: y + 2 * u, opacity: 1, duration: 1.2 }, { y: y + 8 * u, opacity: 0, duration: 1.4 }], repeat: -1, ease: 'sine.out' }));
      }
      breathe(q('fox-body'), 0.04, 3.2);
      breathe(q('torso'), 0.02, 3.6);
      const smoke = q('smoke');
      if (smoke) {
        bob(smoke, 5, 4.4);
        add(gsap.to(smoke, { opacity: 0.55, duration: 2.2, ...loop }));
      }
      wagTail(3, 3);
    },

    // IV. Letters by lamplight: a cheerful wave, a hovering letter-bird.
    4() {
      // The waving arm is whichever arm reaches highest.
      const arms = ['arm-left', 'arm-right'].map(q).filter(Boolean);
      const wave = arms.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
      limb(wave, 10, 0.64);
      const arcs = q('wave-arcs');
      if (arcs) add(gsap.fromTo(arcs, { opacity: 0.3 }, { opacity: 1, duration: 0.32, ...loop }));
      const bird = q('letter-bird');
      bob(bird, 5, 2.2);
      swing(bird, 4, 0.5, 0.5, 3.4);
      swing(q('head'), 2, 0.5, 0.95, 2.6);
      breathe(q('torso'), 0.02, 1.6);
      blink();
      wagTail(5, 0.36);
    },
  };

  scenes[n]?.();
  tweens.forEach((t) => t.pause());

  return {
    play: () => tweens.forEach((t) => t.play()),
    pause: () => tweens.forEach((t) => t.pause()),
    revert: () => tweens.forEach((t) => t.revert()),
  };
}
