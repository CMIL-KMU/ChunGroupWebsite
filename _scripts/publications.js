// Filter the same, chronologically ordered list by category, year, and topic.
document.addEventListener("DOMContentLoaded", () => {
  const browser = document.querySelector(".publications-browser");
  if (!browser) return;

  const entries = [...browser.querySelectorAll(".publication-entry")];
  const groups = [...browser.querySelectorAll(".publication-year-group")];
  const viewButtons = [...browser.querySelectorAll("[data-publication-view]")];
  const yearButtons = [...browser.querySelectorAll("[data-publication-year]")];
  const topicButtons = [...browser.querySelectorAll("[data-publication-topic]")];
  const count = browser.querySelector(".publication-result-count");
  const empty = browser.querySelector(".publication-empty");
  const reset = browser.querySelector(".publication-reset");
  const authorFilter = browser.querySelector(".publication-author-filter");
  const pagination = browser.querySelector(".publication-pagination");
  const mobile = matchMedia("(max-width: 600px)");
  let pageSize = mobile.matches ? 10 : 20;
  let page = 1;
  // Compare individual author names, not title text or substrings of a citation.
  const normalize = value => String(value).replace(/<[^>]*>/g, "")
    .normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const members = [...browser.querySelectorAll("[data-member-name]")].map(element => ({
    name: element.dataset.memberName,
    aliases: new Set([element.dataset.memberName, ...(JSON.parse(element.dataset.authorAliases || "null") || [])].map(normalize)),
  }));
  const authors = new Map(entries.map(entry => [entry,
    (JSON.parse(entry.dataset.authors || "null") || []).map(normalize)]));
  let author = "";
  let view = "all";
  let year = "all";
  let topic = "all";
  const yearBucket = (value) => /^\d{4}$/.test(value) && Number(value) <= 2023
    ? "2023-and-earlier"
    : value;

  const matchesView = (entry) => view === "selected"
    ? entry.dataset.selected === "true"
    : view === "patents"
      ? entry.dataset.type === "patent"
      : entry.dataset.type !== "patent";

  const render = () => {
    // Keep the archive year tabs stable, even when a category has no matches.
    const availableYears = new Set(entries.map(entry => yearBucket(entry.dataset.year)));
    if (year !== "all" && !availableYears.has(year)) year = "all";
    browser.dataset.view = view;

    const member = members.find(member => member.aliases.has(normalize(author)));
    const aliases = member?.aliases || new Set([normalize(author)]);
    if (member && author) author = member.name;
    // Topic choices reflect the category/year/author, never the current topic
    // or pagination, so selecting a topic does not hide the other choices.
    const eligible = entries.filter(entry => matchesView(entry)
      && (!author || authors.get(entry).some(name => aliases.has(name)))
      && (year === "all" || yearBucket(entry.dataset.year) === year));
    const availableTopics = new Set(eligible.flatMap(entry =>
      (entry.dataset.topics || "").split("|").filter(Boolean)));
    if (topic !== "all" && !availableTopics.has(topic)) topic = "all";
    for (const button of topicButtons) {
      button.hidden = button.dataset.publicationTopic !== "all"
        && !availableTopics.has(button.dataset.publicationTopic);
    }
    browser.querySelector(".publication-topics").closest("[data-filter-scroll]").hidden =
      !topicButtons.some(button => button.dataset.publicationTopic !== "all" && !button.hidden);

    for (const button of viewButtons) {
      const active = button.dataset.publicationView === view;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    for (const button of yearButtons) {
      const value = button.dataset.publicationYear;
      const active = value === year;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    for (const button of topicButtons) {
      const active = button.dataset.publicationTopic === topic;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }

    authorFilter.hidden = !author;
    authorFilter.textContent = author ? `Author: ${author} ×` : "";
    authorFilter.setAttribute("aria-label", `Remove author filter: ${author}`);
    reset.disabled = view === "all" && year === "all" && topic === "all" && !author;
    // Filter the full archive before slicing it into pages.
    const matched = eligible.filter(entry => topic === "all"
      || (entry.dataset.topics || "").split("|").includes(topic));
    const pages = Math.max(1, Math.ceil(matched.length / pageSize));
    page = Math.min(page, pages);
    const start = (page - 1) * pageSize;
    const visible = new Set(matched.slice(start, start + pageSize));
    for (const entry of entries) entry.hidden = !visible.has(entry);
    for (const group of groups) {
      group.hidden = ![...group.querySelectorAll(".publication-entry")].some(entry => !entry.hidden);
    }
    const total = matched.length;
    count.textContent = pages > 1
      ? `${start + 1}–${Math.min(start + pageSize, total)} of ${total} publications`
      : `${total} ${total === 1 ? "publication" : "publications"}`;
    empty.hidden = total > 0;
    pagination.replaceChildren();
    pagination.hidden = pages <= 1;
    const addPage = (label, target) => {
      const link = document.createElement("a");
      link.href = urlForPage(target);
      link.textContent = label;
      if (target === page) link.setAttribute("aria-current", "page");
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (target === page) return;
        page = target;
        history.pushState(null, "", urlForPage(page));
        render();
        browser.querySelector(".publication-results-summary").scrollIntoView({ block: "start" });
        pagination.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
      });
      pagination.append(link);
    };
    if (page > 1) addPage("Previous", page - 1);
    for (let number = 1; number <= pages; number++) addPage(String(number), number);
    if (page < pages) addPage("Next", page + 1);
    requestAnimationFrame(refreshScrollHints);
  };

  const urlForPage = (target) => {
    const url = new URL(location.href);
    url.searchParams.delete("search");
    view === "all" ? url.searchParams.delete("view") : url.searchParams.set("view", view);
    year === "all" ? url.searchParams.delete("year") : url.searchParams.set("year", year);
    topic === "all" ? url.searchParams.delete("topic") : url.searchParams.set("topic", topic);
    author ? url.searchParams.set("author", author) : url.searchParams.delete("author");
    target === 1 ? url.searchParams.delete("page") : url.searchParams.set("page", target);
    return url;
  };
  const updateUrl = () => history.replaceState(null, "", urlForPage(page));

  const readUrl = () => {
    const params = new URLSearchParams(location.search);
    const requestedPage = Number(params.get("page"));
    page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    author = (params.get("author") || "").trim();
    // Support older member links, which used quoted aliases in a search query.
    if (!author && params.has("search")) {
      const phrases = [...params.get("search").matchAll(/"([^"\n]+)"/g)].map(match => normalize(match[1]));
      author = members.find(member => phrases.includes(normalize(member.name)))?.name || "";
    }
    view = ["selected", "patents"].includes(params.get("view")) ? params.get("view") : "all";
    year = yearBucket(params.get("year") || "all");
    topic = topicButtons.some(button => button.dataset.publicationTopic === params.get("topic"))
      ? params.get("topic") : "all";
    render();
    updateUrl();
    revealActiveFilters();
  };

  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      view = button.dataset.publicationView;
      page = 1;
      render();
      updateUrl();
    });
  }
  for (const button of yearButtons) {
    button.addEventListener("click", () => {
      year = button.dataset.publicationYear;
      page = 1;
      render();
      updateUrl();
    });
  }
  for (const button of topicButtons) {
    button.addEventListener("click", () => {
      topic = button.dataset.publicationTopic;
      page = 1;
      render();
      updateUrl();
    });
  }
  const scrollers = [...browser.querySelectorAll("[data-filter-scroll]")].map(wrapper => {
    const row = wrapper.querySelector('[role="group"]');
    const previous = wrapper.querySelector(".filter-scroll-prev");
    const next = wrapper.querySelector(".filter-scroll-next");
    const fit = () => {
      if (!row.classList.contains("publication-years")) return;
      row.classList.remove("is-compact");
      const overflow = row.scrollWidth - row.clientWidth;
      // Keep normal spacing when it fits or when a real scrollable row is needed.
      row.classList.toggle("is-compact", overflow > 1 && overflow <= 28);
    };
    const refresh = () => {
      const maximum = Math.max(0, row.scrollWidth - row.clientWidth);
      const left = Math.max(0, Math.min(maximum, row.scrollLeft));
      const start = left > 1;
      const end = maximum - left > 1;
      previous.hidden = !start;
      next.hidden = !end;
      wrapper.classList.toggle("has-start", start);
      wrapper.classList.toggle("has-end", end);
    };
    for (const [button, direction] of [[previous, -1], [next, 1]]) button.addEventListener("click", () => {
      const maximum = Math.max(0, row.scrollWidth - row.clientWidth);
      const left = Math.max(0, Math.min(maximum, row.scrollLeft + direction * row.clientWidth * 0.7));
      row.scrollTo({ left,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
    row.addEventListener("scroll", refresh, { passive: true });
    new ResizeObserver(() => { fit(); refresh(); }).observe(row);
    return { row, fit, refresh };
  });
  function refreshScrollHints() { scrollers.forEach(({ fit, refresh }) => { fit(); refresh(); }); }
  function revealActiveFilters() {
    requestAnimationFrame(() => scrollers.forEach(({ row }) => {
      const active = row.querySelector('[aria-pressed="true"]');
      if (!active) return;
      const rect = active.getBoundingClientRect(), bounds = row.getBoundingClientRect();
      if (rect.left < bounds.left) row.scrollLeft += rect.left - bounds.left - 36;
      else if (rect.right > bounds.right) row.scrollLeft += rect.right - bounds.right + 36;
    }));
  }
  document.fonts.ready.then(refreshScrollHints);
  reset.addEventListener("click", () => {
    view = year = topic = "all";
    author = "";
    page = 1;
    render(); updateUrl();
    scrollers.forEach(({ row }) => row.scrollTo({ left: 0, behavior: "instant" }));
  });
  authorFilter.addEventListener("click", () => {
    author = "";
    page = 1;
    render(); updateUrl();
    viewButtons.find(button => button.dataset.publicationView === view)?.focus({ preventScroll: true });
  });
  window.addEventListener("popstate", readUrl);
  mobile.addEventListener("change", () => {
    const first = (page - 1) * pageSize;
    pageSize = mobile.matches ? 10 : 20;
    page = Math.floor(first / pageSize) + 1;
    render();
    updateUrl();
  });
  readUrl();
});
