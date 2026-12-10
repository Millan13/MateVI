(() => {
  const chapters = new Map([
    ["funciones", "examples"],
    ["estatura", "heights"],
    ["logaritmos", "logs"],
    ["limites", "limits"],
  ]);
  const params = new URLSearchParams(location.search);

  for (const [chapter, tabId] of chapters) {
    const tab = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    tab.addEventListener("click", () => {
      const url = new URL(location.href);
      url.searchParams.set("seccion", chapter);
      history.replaceState(null, "", url);
    });
  }

  const tabId = chapters.get(params.get("seccion"));
  if (!tabId || tabId === "examples") return;

  document.querySelector(`.tab-btn[data-tab="${tabId}"]`).click();
  requestAnimationFrame(() => document.querySelector(".tabbar").scrollIntoView());
})();
