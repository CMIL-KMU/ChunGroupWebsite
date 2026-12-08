// Keep the original image URL as a fallback and for opening in another tab.
document.addEventListener("DOMContentLoaded", () => {
  const links = [...document.querySelectorAll("[data-image-viewer]")];
  if (!links.length || typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.className = "image-viewer";
  dialog.setAttribute("aria-labelledby", "image-viewer-title");
  dialog.innerHTML = `<div class="image-viewer-toolbar">
    <h2 id="image-viewer-title">Research diagram</h2>
    <button type="button" class="image-viewer-zoom">Zoom in</button>
    <button type="button" class="image-viewer-close" autofocus>Close</button>
  </div><div class="image-viewer-stage" tabindex="0" aria-label="Diagram; scroll to explore when zoomed"><img alt=""></div>`;
  document.body.append(dialog);
  const title = dialog.querySelector("h2");
  const image = dialog.querySelector("img");
  const stage = dialog.querySelector(".image-viewer-stage");
  const zoom = dialog.querySelector(".image-viewer-zoom");
  let trigger, previousOverflow;
  zoom.addEventListener("click", () => {
    const expanded = dialog.classList.toggle("is-zoomed");
    zoom.textContent = expanded ? "Fit to screen" : "Zoom in";
    zoom.setAttribute("aria-pressed", String(expanded));
  });
  dialog.querySelector(".image-viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = previousOverflow;
    trigger?.focus({ preventScroll: true });
  });
  for (const link of links) link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return;
    event.preventDefault();
    trigger = link;
    image.src = link.href;
    image.alt = link.querySelector("img").alt;
    title.textContent = image.alt;
    dialog.classList.remove("is-zoomed");
    zoom.textContent = "Zoom in";
    zoom.setAttribute("aria-pressed", "false");
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    stage.scrollTo(0, 0);
  });
});
