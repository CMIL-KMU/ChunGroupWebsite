/*
  filters elements on page based on url or search box.
  syntax: term1 term2 "full phrase 1" "full phrase 2" "tag: tag 1"
  match if: all terms AND at least one phrase AND at least one tag
*/
{
  // elements to filter
  const elementSelector = ":is(.card, .citation, .post-excerpt):not([data-slider-clone] *)";
  // search box element
  const searchBoxSelector = ".search-box";
  // results info box element
  const infoBoxSelector = ".search-info";
  const newsMobile = matchMedia("(max-width: 600px)");

  // split search query into terms, phrases, and tags
  const splitQuery = (query) => {
    // split into parts, preserve quotes
    const parts = query.match(/"[^"]*"|\S+/g) || [];

    // bins
    const terms = [];
    const phrases = [];
    const tags = [];

    // put parts into bins
    for (let part of parts) {
      if (part.startsWith('"')) {
        part = part.replaceAll('"', "").trim();
        if (part.startsWith("tag:"))
          tags.push(normalizeTag(part.replace(/tag:\s*/, "")));
        else phrases.push(part.toLowerCase());
      } else terms.push(part.toLowerCase());
    }

    return { terms, phrases, tags };
  };

  // normalize tag string for comparison
  window.normalizeTag = (tag) =>
    tag.trim().toLowerCase().replaceAll(/\s+/g, "-");

  // get data attribute contents of element and children
  const getAttr = (element, attr) =>
    [element, ...element.querySelectorAll(`[data-${attr}]`)]
      .map((element) => element.dataset[attr])
      .join(" ");

  // determine if element should show up in results based on query
  const elementMatches = (element, { terms, phrases, tags }) => {
    // tag elements within element
    const tagElements = [...element.querySelectorAll(".tag")];

    // check if text content exists in element
    const hasText = (string) =>
      (
        element.textContent +
        getAttr(element, "tooltip") +
        getAttr(element, "search")
      )
        .toLowerCase()
        .includes(string);
    // check if text matches a tag in element
    const hasTag = (string) =>
      tagElements.some((tag) => normalizeTag(tag.textContent) === string);

    // match logic
    return (
      (terms.every(hasText) || !terms.length) &&
      (phrases.some(hasText) || !phrases.length) &&
      (tags.some(hasTag) || !tags.length)
    );
  };

  // loop through elements, hide/show based on query, and return results info
  const filterElements = (parts) => {
    let elements = document.querySelectorAll(elementSelector);

    // results info
    let x = 0;
    let n = elements.length;
    let tags = parts.tags;
    const matched = [];

    // filter elements
    for (const element of elements) {
      if (elementMatches(element, parts)) {
        element.style.display = "";
        x++;
        matched.push(element);
      } else element.style.display = "none";
    }

    return [x, n, tags, matched];
  };

  // News paginates the filtered results, so search still includes every post.
  const paginateNews = (matched, query) => {
    const list = document.querySelector('.news-list[data-page-size]');
    if (!list) return;
    const nav = document.querySelector('.news-pagination');
    const status = document.querySelector('.news-page-status');
    const posts = matched.filter(element => list.contains(element));
    const size = Number(newsMobile.matches ? list.dataset.mobilePageSize || list.dataset.pageSize : list.dataset.pageSize);
    const pages = Math.max(1, Math.ceil(posts.length / size));
    const url = new URL(location.href);
    const requested = Number(url.searchParams.get('page'));
    const page = Math.min(pages, Number.isInteger(requested) && requested > 0 ? requested : 1);
    if (url.searchParams.has('page') && String(page) !== url.searchParams.get('page')) {
      page === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', page);
      history.replaceState(null, '', url);
    }
    const visible = new Set(posts.slice((page - 1) * size, page * size));
    list.querySelectorAll('.post-excerpt').forEach(post => {
      post.closest('.post-excerpt-container').hidden = !visible.has(post);
    });
    // Carry only list filters to post pages, including when opened in a new tab.
    list.querySelectorAll('.post-excerpt-image, .post-excerpt-text > a').forEach(link => {
      const post = new URL(link.href);
      if (query) post.searchParams.set('newsSearch', query);
      else post.searchParams.delete('newsSearch');
      if (page > 1) post.searchParams.set('newsPage', page);
      else post.searchParams.delete('newsPage');
      link.href = post.href;
    });
    const first = posts.length ? (page - 1) * size + 1 : 0;
    const last = Math.min(page * size, posts.length);
    status.textContent = `${first}–${last} of ${posts.length} news items`;
    nav.replaceChildren();
    nav.hidden = pages <= 1;
    nav.setAttribute('aria-label', 'News pages');
    const addLink = (label, target, current = false, arrow = null, disabled = false) => {
      const link = document.createElement(disabled ? 'span' : 'a');
      const destination = new URL(location.href);
      target === 1 ? destination.searchParams.delete('page') : destination.searchParams.set('page', target);
      if (!disabled) link.href = destination.href;
      link.setAttribute('aria-label', arrow ? label : `Page ${label}`);
      if (arrow) {
        link.classList.add('news-page-arrow');
        const paths = {
          first: 'M11 5l-7 7 7 7M20 5l-7 7 7 7',
          previous: 'M15 5l-7 7 7 7',
          next: 'M9 5l7 7-7 7',
          last: 'M4 5l7 7-7 7M13 5l7 7-7 7',
        };
        link.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[arrow]}"/></svg>`;
      } else link.textContent = label;
      if (disabled) {
        link.classList.add('news-page-disabled');
        link.setAttribute('aria-disabled', 'true');
        nav.append(link);
        return;
      }
      if (current) link.setAttribute('aria-current', 'page');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState(null, '', destination);
        runSearch(query);
        list.scrollIntoView({block: 'start'});
        // Re-rendering replaces the links: keep keyboard focus on the new page.
        nav.querySelector('[aria-current="page"]')?.focus({preventScroll: true});
      });
      nav.append(link);
    };
    addLink('First page', 1, false, 'first', page === 1);
    addLink('Previous page', page - 1, false, 'previous', page === 1);
    // Keep the controls on one row even as the news archive grows.
    const start = Math.max(1, Math.min(page - 2, pages - 4));
    for (let number = start; number <= Math.min(pages, start + 4); number++) {
      addLink(String(number), number, number === page);
    }
    addLink('Next page', page + 1, false, 'next', page === pages);
    addLink('Last page', pages, false, 'last', page === pages);
  };

  // highlight search terms
  const highlightMatches = async ({ terms, phrases }) => {
    // make sure Mark library available
    if (typeof Mark === "undefined") return;

    // reset
    new Mark(document.body).unmark();

    // limit number of highlights to avoid slowdown
    let counter = 0;
    const filter = () => counter++ < 100;

    // highlight terms and phrases
    new Mark(elementSelector)
      .mark(terms, { separateWordSearch: true, filter })
      .mark(phrases, { separateWordSearch: false, filter });
  };

  // update search box based on query
  const updateSearchBox = (query = "") => {
    const boxes = document.querySelectorAll(searchBoxSelector);

    for (const box of boxes) {
      const input = box.querySelector("input");
      const button = box.querySelector("button");
      const icon = box.querySelector("button i");
      input.value = query;
      icon.className = input.value.length
        ? "icon fa-solid fa-xmark"
        : "icon fa-solid fa-magnifying-glass";
      button.disabled = input.value.length ? false : true;
    }
  };

  // update info box based on query and results
  const updateInfoBox = (query, x, n) => {
    const boxes = document.querySelectorAll(infoBoxSelector);
    const reset = document.querySelector(".news-reset");
    if (reset) reset.disabled = !query.trim();

    if (query.trim()) {
      // show all info boxes
      boxes.forEach((info) => (info.style.display = ""));

      let info = `Showing ${x.toLocaleString()} of ${n.toLocaleString()} results<br>`;
      info += "<a href='./'>Reset filters</a>";

      // set info HTML string
      boxes.forEach((el) => (el.innerHTML = info));
    }
    // if nothing searched
    else {
      // hide all info boxes
      boxes.forEach((info) => (info.style.display = "none"));
    }
  };

  // update tags based on query
  const updateTags = (query) => {
    const { tags } = splitQuery(query);
    document.querySelectorAll('a.tag').forEach(tag => {
      const active = tag.hasAttribute('data-all-tags')
        ? !query.trim() : tags.includes(normalizeTag(tag.innerText));
      tag.toggleAttribute('data-active', active);
      if (active) tag.setAttribute('aria-current', 'true');
      else tag.removeAttribute('aria-current');
    });
  };

  // run search with query
  const runSearch = (query = "") => {
    const parts = splitQuery(query);
    const [x, n, tags, matched] = filterElements(parts);
    paginateNews(matched, query);
    updateSearchBox(query);
    updateInfoBox(query, x, n);
    updateTags(query);
    highlightMatches(parts);
  };

  // update url based on query
  const updateUrl = (query = "") => {
    const url = new URL(window.location);
    let params = new URLSearchParams(url.search);
    params.set("search", query);
    params.delete("page");
    url.search = params.toString();
    window.history.replaceState(null, null, url);
  };

  // search based on url param
  const searchFromUrl = () => {
    const query =
      new URLSearchParams(window.location.search).get("search") || "";
    runSearch(query);
  };

  // return func that runs after delay
  const debounce = (callback, delay = 250) => {
    let timeout;
    return (...args) => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => callback(...args), delay);
    };
  };

  // when user types into search box
  const debouncedRunSearch = debounce(runSearch, 1000);
  window.onSearchInput = (target) => {
    debouncedRunSearch(target.value);
    updateUrl(target.value);
  };

  // when user clears search box with button
  window.onSearchClear = () => {
    updateUrl();
    runSearch();
  };

  // after page loads
  window.addEventListener("load", searchFromUrl);
  window.addEventListener("popstate", searchFromUrl);
  // after tags load
  window.addEventListener("tagsfetched", searchFromUrl);
  // Preserve the first visible item's position when the page size changes.
  newsMobile.addEventListener("change", () => {
    const list = document.querySelector('.news-list[data-mobile-page-size]');
    if (!list) return;
    const desktop = Number(list.dataset.pageSize);
    const mobile = Number(list.dataset.mobilePageSize);
    const url = new URL(location.href);
    const current = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const previousSize = newsMobile.matches ? desktop : mobile;
    const nextSize = newsMobile.matches ? mobile : desktop;
    const next = Math.floor((current - 1) * previousSize / nextSize) + 1;
    next === 1 ? url.searchParams.delete('page') : url.searchParams.set('page', next);
    history.replaceState(null, '', url);
    searchFromUrl();
  });
}
