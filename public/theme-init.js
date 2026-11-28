try {
  var t = localStorage.getItem("scholarscout.theme");
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
} catch (e) {}
