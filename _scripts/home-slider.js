// Keep native touch scrolling while making either end of a carousel seamless.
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
    let moving = false;
    let target = null;
    let timer;
    let watchdog;
    let touching = false;
    let jumpVersion = 0;
    let queue = [];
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
        queue = [];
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
      // Forget the sentinel's snap target before relocating its identical card.
      // Otherwise a later layout change can snap back to the old copy.
      const version = ++jumpVersion;
      slider.style.scrollSnapType = 'none';
      slider.style.scrollBehavior = 'auto';
      slider.scrollTo({ left: position * slideWidth(), behavior: 'auto' });
      drawImageMorph();
      requestAnimationFrame(() => {
        if (version !== jumpVersion) return;
        slider.style.scrollSnapType = '';
        slider.style.scrollBehavior = '';
      });
    };
    const settle = (idle = false) => {
      if (touching) return;
      const width = slideWidth();
      // ResizeObserver restores the same item at its new width. Do not interpret
      // the old pixel offset as a different item while that resize is pending.
      if (!width) return;
      const position = Math.round(slider.scrollLeft / width);
      // A previous instant reset can dispatch scrollend after a new move began.
      if (!idle && moving && target !== position) return;
      const offSnap = Math.abs(slider.scrollLeft - position * width) > 1;
      if (!idle && offSnap) return;
      clearTimeout(timer);
      clearTimeout(watchdog);
      const index = indexAt(position);
      updateActive(index);
      if (offSnap || (circular && (position < offset || position >= offset + count))) jump(index + offset);
      moving = false;
      target = null;
      if (queue.length) requestAnimationFrame(() => {
        if (!moving && queue.length) move(queue.shift());
      });
    };
    const move = action => {
      if (!circular) return;
      if (touching || moving) {
        queue.push(action);
        return;
      }
      // A touch gesture can reach a sentinel before its scrollend fires.
      settle(true);
      const position = action.index === undefined
        ? active + offset + Math.sign(action.delta)
        : action.index + offset;
      if (position === active + offset) return;
      target = position;
      moving = true;
      // Acknowledge arrow/dot/keyboard input immediately, before smooth scrolling.
      updateDots(indexAt(position));
      slider.scrollTo({
        left: position * slideWidth(),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
      clearTimeout(timer);
      timer = setTimeout(() => settle(true), 250);
      // Independent of scroll events: an interrupted native smooth scroll must
      // not hold the input queue forever, even if scrollend never arrives.
      clearTimeout(watchdog);
      watchdog = setTimeout(() => settle(true), 1500);
      if (reducedMotion.matches) settle(true);
    };
    slider.moveSlide = move;
    slider.addEventListener('scroll', () => {
      scheduleImageMorph();
      clearTimeout(timer);
      // Native touch/trackpad scrolling follows the nearest slide as it moves.
      // Programmatic moves keep their destination selected throughout animation.
      if (!moving && slideWidth() && slideWidth() === lastWidth) {
        updateDots(indexAt(Math.round(slider.scrollLeft / slideWidth())));
      }
      // scrollend is not available in every supported browser.
      // Release the movement lock even when mobile snapping ends between
      // pixels or at a different target after an interrupted animation.
      timer = setTimeout(() => settle(true), 180);
    }, { passive: true });
    slider.addEventListener('scrollend', () => settle());
    const interrupt = () => {
      clearTimeout(timer);
      clearTimeout(watchdog);
      queue = [];
      moving = false;
      target = null;
    };
    slider.addEventListener('pointerdown', interrupt, { passive: true });
    slider.addEventListener('touchstart', () => {
      interrupt();
      touching = true;
    }, { passive: true });
    const releaseTouch = () => {
      touching = false;
      clearTimeout(timer);
      timer = setTimeout(() => settle(true), 180);
    };
    slider.addEventListener('touchend', releaseTouch, { passive: true });
    slider.addEventListener('touchcancel', releaseTouch, { passive: true });
    slider.addEventListener('wheel', interrupt, { passive: true });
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
      interrupt();
      updateHeight();
      jump(active + offset);
    }).observe(slider);
    slider.querySelectorAll('img').forEach(image => image.addEventListener('load', updateHeight));
    document.fonts.ready.then(updateHeight);
    updateActive(0);
    updateHeight();
    jump(offset);
  });
});
