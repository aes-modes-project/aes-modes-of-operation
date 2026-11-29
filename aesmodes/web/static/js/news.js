/* news.js - the News page: recent AES research and headlines.
   static/news.json is written by tools/fetch_news.py when the site is published
   (and once a day), so this page only reads a small file: no tracking, no API keys. */
"use strict";

App.pages.news = (() => {
  let data = null, filter = "all";

  function init() {
    segmented("news-filter", (v) => { filter = v; render(); });
  }

  async function run() {
    try {
      const r = await fetch("static/news.json", { cache: "no-cache" });
      data = r.ok ? await r.json() : null;
    } catch (e) { data = null; }
    render();
  }

  const fmtDate = (d) => {
    if (!d) return "";
    const dt = new Date(d + "T00:00:00Z");
    return dt.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  };

  function render() {
    const list = $("#news-list"), meta = $("#news-meta");
    list.innerHTML = "";
    const items = (data && data.items) || [];
    meta.textContent = data && data.updated ? `Updated ${fmtDate(data.updated.slice(0, 10))} · refreshed every day` : "";
    if (!items.length) {
      list.append(el("div", { class: "news-empty paper" },
        el("p", { html: "News is collected automatically every day on the published website." }),
        el("p", {}, el("a", { class: "btn primary", href: "https://aes-modes-project.github.io/aes-modes-of-operation/#news", target: "_blank", rel: "noopener" }, "Open the live News page →"))));
      return;
    }
    const shown = items.filter((i) => filter === "all" || i.kind === filter);
    shown.forEach((i) => list.append(el("a", { class: "news-item", href: i.link, target: "_blank", rel: "noopener" },
      el("span", { class: `news-kind k-${i.kind}` }, i.kind === "research" ? "Research" : "News"),
      el("div", {}, el("b", {}, i.title), el("span", { class: "news-src" }, `${i.source}${i.date ? " · " + fmtDate(i.date) : ""}`)),
      el("span", { class: "news-go", html: icon("back") }))));
    if (!shown.length) list.append(el("p", { class: "muted" }, "Nothing in this category right now."));
  }

  return { init, run };
})();
