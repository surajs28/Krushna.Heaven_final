// "Open now" badge. Hours come from the page's own search data (src/site/seo.json), and the
// clock is always Pune's, wherever the visitor is. The badge stays hidden without JavaScript.

export type OpenState = { state: "open" | "closing" | "closed"; text: string };

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const label = (total: number) =>
  `${Math.floor(total / 60) % 12 || 12}:${String(total % 60).padStart(2, "0")} ${total % 1440 < 720 ? "AM" : "PM"}`;

export const openState = (opens: string, closes: string, now: Date): OpenState => {
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(now);
  const start = minutes(opens);
  const length = (minutes(closes) - start + 1440) % 1440;
  // Minutes since opening, so a closing time after midnight needs no special case.
  const since = (minutes(clock) - start + 1440) % 1440;
  if (since >= length) return { state: "closed", text: `Closed now, opens at ${label(start)}` };
  if (length - since <= 30) return { state: "closing", text: `Closing soon, at ${label(minutes(closes))}` };
  return { state: "open", text: `Open now, until ${label(minutes(closes))}` };
};

export const mountOpenNow = () => {
  const badges = Array.from(document.querySelectorAll<HTMLElement>("[data-open-now]"));
  if (!badges.length) return;
  let hours: { opens?: string; closes?: string } | undefined;
  document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    try { hours ??= JSON.parse(script.textContent ?? "").openingHoursSpecification?.[0]; } catch { /* Not the café's data. */ }
  });
  if (!hours?.opens || !hours.closes) return;
  const { opens, closes } = hours;

  const update = () => {
    const { state, text } = openState(opens, closes, new Date());
    badges.forEach((badge) => {
      if (badge.textContent !== text) badge.textContent = text;
      badge.dataset.openNow = state;
      badge.hidden = false;
    });
  };
  update();
  window.setInterval(update, 30_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) update(); });
};
