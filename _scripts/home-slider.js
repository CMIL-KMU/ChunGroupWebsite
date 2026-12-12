// One owner for horizontal movement: pointer gestures and controls share the same
// animation. Native momentum/snap cannot race the circular position reset.
function scrollSlider(sliderId, direction) {
  document.getElementById(sliderId)?.moveSlide?.({ delta: direction });
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.slider-container').forEach(slider => {
    const wrapper = slider.closest('.slider-wrapper');
    const slides = Array.from(slider.children);
    if (!wrapper || !slides.length) return;

    const count = slides.length;
    // Include the inter-card gutter in every target and wrap calculation.
    const slideWidth = () => slides[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(slider).columnGap) || 0);
    const circular = count > 1;
    // Keep a full cycle on either side so momentum never hits a one-card dead end.
    const offset = circular ? count : 0;
    let active = 0;
    let animation = null;
    let gesture = null;
    let suppressClick = false;
    let lastWheel = 0;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let morphFrame = 0;
    const drawImageMorph = () => {
      morphFrame = 0;
      const stride = slideWidth();
      const position = stride ? slider.scrollLeft / stride : 0;
      const fraction = position - Math.floor(position);
      // Native scrolling can settle on a rounded CSS pixel. Restore the exact
      // resting appearance there, including after a sentinel wrap or resize.
      const atRest = Math.abs(position - Math.round(position)) * stride <= 1;
      const amount = !circular || reducedMotion.matches || atRest
        ? 0 : Math.sin(Math.PI * fraction);
      slider.style.setProperty('--image-scale', String(1 - 0.025 * amount));
      slider.style.setProperty('--image-inset', `${0.7 * amount}%`);
      slider.style.setProperty('--image-radius', `${18 * amount}px`);
    };
    const scheduleImageMorph = () => {
      if (!morphFrame) morphFrame = requestAnimationFrame(drawImageMorph);
    };
    reducedMotion.addEventListener('change', drawImageMorph);
    const label = slider.id === 'research-slider' ? 'Featured publications' : 'Lab life';
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-roledescription', 'carousel');
    wrapper.setAttribute('aria-label', label);
    slider.tabIndex = 0;
    slider.setAttribute('aria-label', `${label} slides`);

    // Sentinels are visual copies only, never additional items or focus targets.
    if (circular) {
      const clone = slide => {
        const copy = slide.cloneNode(true);
        copy.dataset.sliderClone = '';
        copy.setAttribute('aria-hidden', 'true');
        copy.inert = true;
        copy.removeAttribute('id');
        copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        return copy;
      };
      slider.prepend(...slides.map(clone));
      slider.append(...slides.map(clone));
    }

    const dots = document.createElement('div');
    dots.className = 'slider-dots';
    dots.setAttribute('role', 'group');
    dots.setAttribute('aria-label', `${label} navigation`);
    dots.hidden = !circular;
    wrapper.append(dots);
    const buttons = slides.map((slide, index) => {
      slide.setAttribute('role', 'group');
      slide.setAttribute('aria-roledescription', 'slide');
      slide.setAttribute('aria-label', `${index + 1} of ${count}`);
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', `Show item ${index + 1} of ${count}`);
      button.setAttribute('aria-controls', slider.id);
      button.addEventListener('click', () => {
        move({ index });
      });
      dots.append(button);
      return button;
    });
    wrapper.querySelectorAll('.slider-arrow').forEach(button => {
      button.hidden = !circular;
      button.setAttribute('aria-controls', slider.id);
    });

    const indexAt = position => ((position - offset) % count + count) % count;
    const updateDots = index => {
      buttons.forEach((button, i) => {
        if (i === index) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    };
    const updateActive = index => {
      active = index;
      updateDots(index);
      slides.forEach((slide, i) => {
        slide.inert = i !== active;
        slide.setAttribute('aria-hidden', String(i !== active));
      });
    };
    const jump = position => {
      slider.scrollLeft = position * slideWidth();
      drawImageMorph();
    };
    const finish = index => {
      if (animation) cancelAnimationFrame(animation.frame);
      animation = null;
      updateActive(index);
      jump(index + offset);
    };
    const animateTo = position => {
      const index = indexAt(position);
      if (animation) cancelAnimationFrame(animation.frame);
      updateDots(index);
      const from = slider.scrollLeft;
      const to = position * slideWidth();
      if (reducedMotion.matches || Math.abs(to - from) < 1) {
        finish(index);
        return;
      }
      const state = { index, frame: 0, start: null };
      animation = state;
      const step = now => {
        if (animation !== state) return;
        if (state.start === null) state.start = now;
        const t = Math.min(1, (now - state.start) / 280);
        slider.scrollLeft = from + (to - from) * (1 - Math.pow(1 - t, 3));
        drawImageMorph();
        if (t < 1) state.frame = requestAnimationFrame(step);
        else finish(index);
      };
      state.frame = requestAnimationFrame(step);
    };
    const move = action => {
      if (!circular || gesture) return;
      // Rapid controls start from the previous logical destination, never an
      // intermediate pixel or a queue that can outlive a touch gesture.
      if (animation) finish(animation.index);
      animateTo(action.index === undefined
        ? active + offset + Math.sign(action.delta)
        : action.index + offset);
    };
    slider.moveSlide = move;
    slider.addEventListener('scroll', scheduleImageMorph, { passive: true });
    slider.addEventListener('pointerdown', event => {
      if (!circular || !event.isPrimary || event.button !== 0) return;
      if (animation) finish(animation.index);
      suppressClick = false;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY,
        started: performance.now(), dx: 0, horizontal: false, index: active };
    });
    slider.addEventListener('pointermove', event => {
      if (!gesture || gesture.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.horizontal) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx)) { gesture = null; return; }
        gesture.horizontal = true;
        slider.setPointerCapture(event.pointerId);
        slider.classList.add('is-dragging');
      }
      event.preventDefault();
      gesture.dx = dx;
      // Even a long/fast drag is limited to the adjacent item.
      const distance = Math.max(-slideWidth(), Math.min(slideWidth(), dx));
      slider.scrollLeft = (gesture.index + offset) * slideWidth() - distance;
      drawImageMorph();
    });
    const release = (event, cancelled = false) => {
      if (!gesture || gesture.id !== event.pointerId) return;
      const current = gesture;
      gesture = null;
      slider.classList.remove('is-dragging');
      if (slider.hasPointerCapture(event.pointerId)) slider.releasePointerCapture(event.pointerId);
      if (!current.horizontal) return;
      suppressClick = true;
      const distance = Math.abs(current.dx);
      const elapsed = Math.max(1, performance.now() - current.started);
      const commit = !cancelled && (distance >= Math.min(64, slideWidth() * 0.18)
        || (distance >= 20 && distance / elapsed > 0.35));
      animateTo(current.index + offset + (commit ? -Math.sign(current.dx) : 0));
    };
    slider.addEventListener('pointerup', event => release(event));
    slider.addEventListener('pointercancel', event => release(event, true));
    slider.addEventListener('lostpointercapture', event => {
      // Touch starts with implicit capture on a child image/link. Its bubbled
      // loss when capture transfers to this viewport is not a cancelled swipe.
      if (event.target === slider) release(event, true);
    });
    slider.addEventListener('click', event => {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }, true);
    slider.addEventListener('dragstart', event => event.preventDefault());
    slider.addEventListener('wheel', event => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      const now = performance.now();
      const newGesture = now - lastWheel > 180;
      lastWheel = now;
      if (newGesture && !animation && Math.abs(event.deltaX) >= 4) {
        move({ delta: Math.sign(event.deltaX) });
      }
    }, { passive: false });
    slider.addEventListener('keydown', event => {
      if (event.target !== slider) return;
      const action = {
        ArrowLeft: { delta: -1 }, ArrowRight: { delta: 1 },
        Home: { index: 0 }, End: { index: count - 1 }
      }[event.key];
      if (action) {
        event.preventDefault();
        move(action);
      }
    });

    // Equalize natural card heights, including copies, without vertical scrolling.
    const allSlides = Array.from(slider.children);
    const cards = allSlides.map(slide => slide.querySelector('.citation, .post-excerpt'));
    const highlights = slider.id === 'lab-life-slider'
      ? document.querySelector('.home-highlight-list') : null;
    const updateHeight = () => {
      if (!slider.clientWidth) return;
      cards.forEach(card => card.style.height = '');
      if (highlights) highlights.style.height = '';
      let height = Math.max(...cards.map(card => card.getBoundingClientRect().height));
      if (highlights && matchMedia('(min-width: 751px)').matches) {
        height = Math.max(height, highlights.getBoundingClientRect().height);
        highlights.style.height = `${Math.ceil(height)}px`;
      }
      cards.forEach(card => card.style.height = `${Math.ceil(height)}px`);
      const viewportHeight = Math.ceil(Math.max(...allSlides.map(slide => slide.getBoundingClientRect().height)));
      slider.style.height = `${viewportHeight}px`;
      wrapper.style.setProperty('--slider-height', `${viewportHeight}px`);
    };
    let lastWidth = slideWidth();
    new ResizeObserver(() => {
      if (slideWidth() === lastWidth) return;
      lastWidth = slideWidth();
      gesture = null;
      slider.classList.remove('is-dragging');
      const index = animation ? animation.index : active;
      updateHeight();
      finish(index);
    }).observe(slider);
    slider.querySelectorAll('img').forEach(image => image.addEventListener('load', updateHeight));
    document.fonts.ready.then(updateHeight);
    updateActive(0);
    updateHeight();
    jump(offset);
  });
});
