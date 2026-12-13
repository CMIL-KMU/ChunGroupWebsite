// News tag colors are stable across filters, item labels, and future additions.
document.addEventListener('DOMContentLoaded', () => {
  for (const tag of document.querySelectorAll('[data-news-tag]')) {
    if (tag.style.getPropertyValue('--news-tag-color')) continue;
    let hash = 0;
    for (const character of tag.dataset.newsTag) hash = (hash * 31 + character.codePointAt(0)) >>> 0;
    tag.style.setProperty('--news-tag-color', `hsl(${hash % 360} 45% 43%)`);
  }

  const params = new URLSearchParams(location.search);
  for (const link of document.querySelectorAll('.post-nav a')) {
    const target = new URL(link.href);
    const back = link.classList.contains('post-list-link');
    for (const [key, listKey] of [['newsSearch', 'search'], ['newsPage', 'page']]) {
      if (params.has(key)) target.searchParams.set(back ? listKey : key, params.get(key));
    }
    link.href = target.href;
  }

  const wrapper = document.querySelector('.news-filters');
  if (!wrapper) return;
  const row = wrapper.querySelector('.tags');
  if (!row) return;
  const previous = wrapper.querySelector('.news-filter-prev');
  const next = wrapper.querySelector('.news-filter-next');
  const refresh = () => {
    const maximum = Math.max(0, row.scrollWidth - row.clientWidth);
    const left = Math.max(0, Math.min(maximum, row.scrollLeft));
    previous.hidden = left <= 1;
    next.hidden = maximum - left <= 1;
    wrapper.classList.toggle('has-start', !previous.hidden);
    wrapper.classList.toggle('has-end', !next.hidden);
  };
  const reveal = element => {
    if (!element) return;
    const bounds = row.getBoundingClientRect(), rect = element.getBoundingClientRect();
    if (rect.left < bounds.left + 38) row.scrollLeft += rect.left - bounds.left - 38;
    else if (rect.right > bounds.right - 38) row.scrollLeft += rect.right - bounds.right + 38;
    refresh();
  };
  for (const [button, direction] of [[previous, -1], [next, 1]]) {
    button.addEventListener('click', () => {
      row.scrollBy({ left: direction * row.clientWidth * 0.7,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
  }
  row.addEventListener('scroll', refresh, { passive: true });
  row.addEventListener('focusin', event => reveal(event.target.closest('.tag')));
  new ResizeObserver(refresh).observe(row);
  new MutationObserver(() => {
    refresh();
    reveal(row.querySelector('[data-active]'));
  }).observe(row, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-active'] });
  document.querySelector('.news-reset')?.addEventListener('click', () => row.scrollTo({ left: 0, behavior: 'instant' }));
  document.fonts.ready.then(() => { refresh(); reveal(row.querySelector('[data-active]')); });
  refresh();
});
