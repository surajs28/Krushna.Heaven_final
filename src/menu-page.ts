// Menu page ("carte"): chapter scroll-spy, gelato size switch and in-page search.
// The complete, priced menu is already in the HTML; this file only enhances it.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const nav = document.querySelector<HTMLElement>("[data-carte-nav]");
const linkBar = document.querySelector<HTMLElement>("[data-carte-links]");
const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-carte-link]"));
const spyTargets = Array.from(document.querySelectorAll<HTMLElement>("[data-carte-chapter], [data-carte-alias]"));

/* ---------- Scroll-spy: the pill follows the chapter being read ---------- */
let active = "";
const moveIndicator = () => {
  if (!linkBar) return;
  const link = links.find((item) => item.dataset.carteLink === active);
  if (!link) {
    linkBar.style.setProperty("--indicator-width", "0px");
    return;
  }
  // Measure the row in one pass, before any indicator styles change.
  const x = link.offsetLeft;
  const width = link.offsetWidth;
  const viewport = linkBar.clientWidth;
  const room = linkBar.scrollWidth - viewport;
  linkBar.style.setProperty("--indicator-x", `${x}px`);
  linkBar.style.setProperty("--indicator-width", `${width}px`);
  // Phones scroll the bar sideways: keep the current chapter in view.
  if (room > 0) {
    const target = x - (viewport - width) / 2;
    linkBar.scrollTo({ left: Math.max(0, Math.min(room, target)), behavior: reducedMotion.matches ? "auto" : "smooth" });
  }
};
const setActive = (id: string) => {
  if (id === active) return;
  active = id;
  moveIndicator();
  links.forEach((link) => {
    if (link.dataset.carteLink === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
};
const inBand = new Set<HTMLElement>();
const spy = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    const target = entry.target as HTMLElement;
    if (entry.isIntersecting) inBand.add(target);
    else inBand.delete(target);
  });
  const current = spyTargets.find((target) => inBand.has(target) && !target.hidden);
  setActive(current ? current.dataset.carteAlias ?? current.id : "");
}, { rootMargin: "-38% 0px -58% 0px" });
spyTargets.forEach((target) => spy.observe(target));
if (linkBar) {
  const sizes = new ResizeObserver(moveIndicator);
  sizes.observe(linkBar);
  // A webfont swap can change the labels even if the bar stays the same width.
  links.forEach((link) => sizes.observe(link));
}

/* ---------- The sticky bar gains a backdrop once it is pinned ---------- */
const intro = document.querySelector<HTMLElement>(".carte-hero");
if (nav && intro) {
  // The intro ends where the bar starts. Watch this boundary instead of measuring
  // the sticky element and its computed style on every frame of a long scroll.
  let inset = -1;
  let pin: IntersectionObserver | undefined;
  new ResizeObserver(() => {
    const top = parseFloat(getComputedStyle(nav).top) || 0;
    if (inset === top) return;
    inset = top;
    pin?.disconnect();
    pin = new IntersectionObserver(([entry]) => {
      nav.classList.toggle("is-stuck", !entry.isIntersecting);
    }, { rootMargin: `-${top + 1}px 0px 0px` });
    pin.observe(intro);
  }).observe(nav);
}

/* ---------- Gelato: one tap shows every flavour's price for a size ---------- */
const boards = document.querySelector<HTMLElement>("[data-flavour-boards]");
const sizeSwitch = boards?.querySelector<HTMLElement>("[data-size-switch]");
if (boards && sizeSwitch) {
  const buttons = Array.from(sizeSwitch.querySelectorAll<HTMLButtonElement>("[data-size-option]"));
  const applySize = (size: string, remember = true) => {
    if (boards.dataset.size === size) return;
    boards.dataset.size = size;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.sizeOption === size)));
    if (!remember) return;
    try { localStorage.setItem("kh-gelato-size", size); } catch { /* Private mode: the choice simply isn't kept. */ }
  };
  let initial = "single";
  try { initial = localStorage.getItem("kh-gelato-size") ?? "single"; } catch { /* Storage unavailable. */ }
  if (!buttons.some((button) => button.dataset.sizeOption === initial)) initial = "single";
  sizeSwitch.hidden = false;
  applySize(initial, false);
  buttons.forEach((button) => button.addEventListener("click", () => applySize(button.dataset.sizeOption ?? "single")));
}

/* ---------- Search across every chapter ---------- */
const toggle = document.querySelector<HTMLButtonElement>("[data-carte-search-toggle]");
const panel = document.querySelector<HTMLElement>("[data-carte-search]");
const input = panel?.querySelector<HTMLInputElement>("input");
const statusLine = document.querySelector<HTMLElement>("[data-carte-status]");
const empty = document.querySelector<HTMLElement>("[data-carte-empty]");
const catalogue = document.querySelector<HTMLElement>("[data-menu-catalogue]");
if (toggle && panel && input && statusLine && empty && catalogue) {
  const normalise = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
    // Common spellings of the same thing find each other.
    .replace(/\b(litchi|lychee|lichee)\b/g, "lichi").replace(/\bsitaphal\b/g, "sitafal")
    .replace(/\byoghurt\b/g, "yogurt").replace(/\bfaluda\b/g, "falooda");
  // Visitors who just read the menu never need the search index. Build it once
  // and keep references to each section's rows rather than querying on each key.
  const buildIndex = () => {
    const rows = (root: Element) => Array.from(root.querySelectorAll<HTMLElement>("[data-menu-item]"));
    const items = rows(catalogue).map((item) => ({
      item, text: normalise(item.dataset.search ?? item.textContent ?? ""),
    }));
    const sections = Array.from(catalogue.querySelectorAll<HTMLElement>(
      "[data-flavour-tier], [data-menu-group], .carte-suite, [data-carte-chapter]"
    ), (section) => ({ section, rows: rows(section) }));
    const tiers = Array.from(catalogue.querySelectorAll<HTMLElement>("[data-flavour-tier]"));
    return { items, sections, tiers };
  };
  let index: ReturnType<typeof buildIndex> | undefined;
  const hide = (element: HTMLElement, hidden: boolean) => {
    if (element.hidden !== hidden) element.hidden = hidden;
  };
  let announce = 0;

  const run = () => {
    const query = input.value.trim();
    const terms = normalise(query).split(" ").filter(Boolean);
    const searching = terms.length > 0;
    const { items, sections, tiers } = index ??= buildIndex();
    let count = 0;
    items.forEach(({ item, text }) => {
      const match = terms.every((term) => text.includes(term));
      hide(item, !match);
      if (match) count++;
    });
    sections.forEach(({ section, rows }) => {
      hide(section, searching && rows.every((row) => row.hidden));
    });
    if (sizeSwitch) hide(sizeSwitch, searching && tiers.every((tier) => tier.hidden));
    document.documentElement.classList.toggle("is-menu-searching", searching);
    hide(empty, !searching || count > 0);
    window.clearTimeout(announce);
    announce = window.setTimeout(() => {
      statusLine.textContent = searching
        ? `${count} ${count === 1 ? "dish matches" : "dishes match"} “${query}”`
        : "";
    }, 160);
  };

  const setOpen = (state: boolean) => {
    panel.hidden = !state;
    toggle.setAttribute("aria-expanded", String(state));
    if (state) input.focus();
    else if (input.value) {
      input.value = "";
      run();
    }
  };

  // A section link chosen mid-search would point at something hidden: clear the search, then let the link scroll.
  document.addEventListener("click", (event) => {
    if (!input.value || !(event.target instanceof Element)) return;
    const id = event.target.closest("a[href^='#']")?.getAttribute("href")?.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (target && catalogue.contains(target)) setOpen(false);
  });

  toggle.hidden = false;
  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  input.addEventListener("input", () => {
    // Measure before changing row visibility. Align the first match below the
    // sticky search panel without restarting a smooth scroll on every key.
    if (input.value.trim() && nav) {
      const pinnedTop = parseFloat(getComputedStyle(nav).top) || 0;
      const offset = catalogue.getBoundingClientRect().top - nav.offsetHeight - pinnedTop;
      if (Math.abs(offset) > 1) window.scrollBy({ top: offset, behavior: "instant" });
    }
    run();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    setOpen(false);
    toggle.focus();
  });
}

// A module, so these names never clash with window globals such as `status`.
export {};
