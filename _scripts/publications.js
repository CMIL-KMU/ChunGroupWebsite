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

    let visible = 0;
    for (const entry of entries) {
      entry.hidden = !matchesView(entry)
        || (year !== "all" && yearBucket(entry.dataset.year) !== year)
        || (topic !== "all" && !(entry.dataset.topics || "").split("|").includes(topic));
      if (!entry.hidden) visible++;
    }
    for (const group of groups) {
      group.hidden = ![...group.querySelectorAll(".publication-entry")].some(entry => !entry.hidden);
    }
    count.textContent = `${visible} ${visible === 1 ? "publication" : "publications"}`;
    empty.hidden = visible > 0;
  };

  const updateUrl = () => {
    const url = new URL(location.href);
    url.searchParams.delete("search");
    view === "all" ? url.searchParams.delete("view") : url.searchParams.set("view", view);
    year === "all" ? url.searchParams.delete("year") : url.searchParams.set("year", year);
    topic === "all" ? url.searchParams.delete("topic") : url.searchParams.set("topic", topic);
    history.replaceState(null, "", url);
  };

  const readUrl = () => {
    const params = new URLSearchParams(location.search);
    view = ["selected", "patents"].includes(params.get("view")) ? params.get("view") : "all";
    year = yearBucket(params.get("year") || "all");
    topic = topicButtons.some(button => button.dataset.publicationTopic === params.get("topic"))
      ? params.get("topic") : "all";
    render();
  };

  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      view = button.dataset.publicationView;
      render();
      updateUrl();
    });
  }
  for (const button of yearButtons) {
    button.addEventListener("click", () => {
      year = button.dataset.publicationYear;
      render();
      updateUrl();
    });
  }
  for (const button of topicButtons) {
    button.addEventListener("click", () => {
      topic = button.dataset.publicationTopic;
      render();
      updateUrl();
    });
  }
  browser.addEventListener("click", (event) => {
    const tag = event.target.closest("[data-publication-tag]");
    if (!tag || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    topic = tag.dataset.publicationTag;
    render();
    updateUrl();
    browser.querySelector(".publication-topics").scrollIntoView({ block: "nearest" });
    topicButtons.find(button => button.dataset.publicationTopic === topic)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  window.addEventListener("popstate", readUrl);
  readUrl();
});
