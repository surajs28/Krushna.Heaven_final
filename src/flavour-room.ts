// The Flavour Room: one family at a time fills the section. The Mr Gelato cart rolls along
// the line to the chosen stop. Without JavaScript the four families simply stack.

export const mountFlavourRoom = (section: HTMLElement) => {
  const panels = Array.from(section.querySelectorAll<HTMLElement>("[data-room-panel]"));
  const lights = Array.from(section.querySelectorAll<HTMLElement>("[data-room-light]"));
  const stops = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-room-stop]"));
  const line = section.querySelector<HTMLElement>("[data-room-line]");
  if (!line || panels.length < 2 || panels.length !== stops.length || panels.length !== lights.length) return;

  const show = (chosen: number) => {
    panels.forEach((panel, index) => {
      panel.classList.toggle("is-on", index === chosen);
      panel.inert = index !== chosen;
    });
    lights.forEach((light, index) => light.classList.toggle("is-on", index === chosen));
    stops.forEach((stop, index) => stop.setAttribute("aria-pressed", String(index === chosen)));
    line.style.setProperty("--stop", String(chosen));
  };

  line.hidden = false;
  show(Math.max(0, stops.findIndex((stop) => stop.getAttribute("aria-pressed") === "true")));
  section.classList.add("is-ready");
  stops.forEach((stop, index) => stop.addEventListener("click", () => show(index)));

  // The menu opens in the colour of the room the visitor came from (read once in menu-page.html).
  section.querySelectorAll<HTMLAnchorElement>("[data-room-link]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      try { sessionStorage.setItem("kh-room-glow", `${link.dataset.roomLink}|${Date.now()}`); } catch { /* Storage unavailable: no glow. */ }
    });
  });

  // The cart rolls in from the left once, when the line is first seen.
  const arrive = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    section.classList.add("is-open");
    arrive.disconnect();
  }, { threshold: 0.4 });
  arrive.observe(line);
};
