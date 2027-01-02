document.addEventListener("DOMContentLoaded", () => {
  const mobile = matchMedia("(max-width: 700px)");
  const nav = document.querySelector("header nav");
  if (nav) {
    const updateFloating = () => {
      nav.parentElement.classList.toggle("is-floating", !mobile.matches && window.scrollY > 8);
    };
    window.addEventListener("scroll", updateFloating, { passive: true });
    mobile.addEventListener("change", updateFloating);
    updateFloating();

    const items = [...nav.querySelectorAll(":scope > a, :scope > .nav-team")];
    let hovered;
    const draw = () => {
      if (mobile.matches) return;
      const focus = nav.querySelector(":focus-visible");
      const target = hovered || items.find(item => item.contains(focus))
        || items.find(item => item.hasAttribute("aria-current")
          || item.querySelector('.nav-team-toggle[data-current="true"]'));
      if (!target || target.classList.contains("nav-join")) {
        nav.style.setProperty("--line-visible", "0");
        return;
      }
      const rect = target.getBoundingClientRect();
      nav.style.setProperty("--line-left", (rect.left - nav.getBoundingClientRect().left + 5) + "px");
      nav.style.setProperty("--line-width", (rect.width - 10) + "px");
      nav.style.setProperty("--line-visible", "1");
    };
    for (const item of items) {
      item.addEventListener("pointerenter", () => { hovered = item; draw(); });
    }
    nav.addEventListener("pointerleave", () => { hovered = null; draw(); });
    nav.addEventListener("focusin", draw);
    nav.addEventListener("focusout", () => requestAnimationFrame(draw));
    new ResizeObserver(draw).observe(nav.parentElement);
    document.fonts.ready.then(draw);
    draw();
  }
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
    toggle.addEventListener("change", () => {
      closeOthers();
      // Open below the fixed logo, then let the menu scroll with the page.
      if (toggle.checked) nav.style.setProperty("--menu-origin", Math.max(0, window.scrollY) + "px");
    });
    window.addEventListener("scroll", () => {
      if (!mobile.matches || !toggle.checked) return;
      const rect = nav.getBoundingClientRect();
      const edge = toggle.parentElement.getBoundingClientRect().bottom;
      if (rect.bottom <= edge || rect.top > edge + 1) {
        toggle.checked = false;
        closeOthers();
      }
    }, { passive: true });
  });
  mobile.addEventListener("change", () => closeOthers());
});
