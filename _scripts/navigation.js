// Desktop: separate link and arrow. Mobile: the labelled button toggles subpages.
document.addEventListener("DOMContentLoaded", () => {
  const mobile = matchMedia("(max-width: 700px)");
  const menus = [...document.querySelectorAll(".nav-team")].map(element => ({
    element, button: element.querySelector(".nav-team-toggle"), byHover: false,
  }));
  function setOpen(menu, open) {
    menu.element.classList.toggle("is-open", open);
    menu.button.setAttribute("aria-expanded", String(open));
    menu.byHover = false;
  }
  function closeOthers(except) {
    menus.forEach(menu => { if (menu !== except) setOpen(menu, false); });
  }
  for (const menu of menus) {
    const expanded = () => menu.button.getAttribute("aria-expanded") === "true";
    menu.button.addEventListener("click", () => {
      closeOthers(menu);
      if (menu.byHover) menu.byHover = false;
      else setOpen(menu, !expanded());
    });
    menu.element.addEventListener("pointerenter", event => {
      if (mobile.matches || event.pointerType !== "mouse" || expanded()) return;
      closeOthers(menu);
      setOpen(menu, true);
      menu.byHover = true;
    });
    menu.element.addEventListener("pointerleave", event => {
      if (event.pointerType === "mouse" && menu.byHover) setOpen(menu, false);
    });
    menu.element.addEventListener("focusout", event => {
      if (event.relatedTarget && !menu.element.contains(event.relatedTarget)) setOpen(menu, false);
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !expanded()) return;
      const inside = menu.element.contains(document.activeElement);
      setOpen(menu, false);
      if (inside) menu.button.focus();
    });
  }
  document.addEventListener("pointerdown", event => {
    if (!event.target.closest(".nav-team")) closeOthers();
  });
  document.querySelectorAll(".nav-toggle").forEach(toggle => {
    toggle.addEventListener("change", () => closeOthers());
  });
  document.querySelector(".mini-nav")?.addEventListener("navigationhide", event => {
    menus.forEach(menu => { if (event.currentTarget.contains(menu.element)) setOpen(menu, false); });
  });
  mobile.addEventListener("change", () => closeOthers());
});
