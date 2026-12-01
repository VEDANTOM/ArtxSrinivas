/* Search overlay and share button. No libraries. */
(function () {
  var overlay = document.getElementById("search");
  var input = document.getElementById("q");
  var list = document.getElementById("results");
  var openBtn = document.getElementById("open-search");
  var index = null;
  var lastFocus = null;

  function load() {
    if (index) return Promise.resolve(index);
    return fetch("/search.json")
      .then(function (r) { return r.json(); })
      .then(function (data) { index = data; return data; })
      .catch(function () { index = []; return index; });
  }

  function openSearch() {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.documentElement.classList.add("no-scroll");
    input.value = "";
    list.innerHTML = "";
    input.focus();
    load();
  }

  function closeSearch() {
    overlay.hidden = true;
    document.documentElement.classList.remove("no-scroll");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function render(q) {
    list.innerHTML = "";
    q = q.trim().toLowerCase();
    if (!q || !index) return;
    var terms = q.split(/\s+/);
    var hits = index.filter(function (a) {
      var hay = (a.t + " " + a.s + " " + a.g.join(" ") + " " + a.x).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) !== -1; });
    }).slice(0, 8);

    if (!hits.length) {
      var none = document.createElement("li");
      none.className = "none";
      none.textContent = "Nothing found for “" + input.value.trim() + "”.";
      list.appendChild(none);
      return;
    }
    hits.forEach(function (a) {
      var li = document.createElement("li");
      var link = document.createElement("a");
      var t = document.createElement("span");
      var d = document.createElement("span");
      link.href = a.u;
      t.className = "rt"; t.textContent = a.t;
      d.className = "rd"; d.textContent = a.d;
      link.appendChild(t); link.appendChild(d);
      li.appendChild(link);
      list.appendChild(li);
    });
  }

  if (openBtn && overlay) {
    openBtn.addEventListener("click", openSearch);
    input.addEventListener("input", function () { load().then(function () { render(input.value); }); });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSearch(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        var first = list.querySelector("a");
        if (first) { e.preventDefault(); first.focus(); }
      }
    });
    list.addEventListener("keydown", function (e) {
      var links = Array.prototype.slice.call(list.querySelectorAll("a"));
      var i = links.indexOf(document.activeElement);
      if (e.key === "ArrowDown" && i < links.length - 1) { e.preventDefault(); links[i + 1].focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); (i > 0 ? links[i - 1] : input).focus(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !overlay.hidden) closeSearch();
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (e.key === "/" && overlay.hidden && !/INPUT|TEXTAREA|SELECT/.test(tag)) {
        e.preventDefault();
        openSearch();
      }
    });
  }

  document.querySelectorAll("[data-share]").forEach(function (btn) {
    var label = btn.querySelector("span");
    var original = label ? label.textContent : "";

    function flash(msg) {
      if (!label) return;
      label.textContent = msg;
      setTimeout(function () { label.textContent = original; }, 2000);
    }

    btn.addEventListener("click", function () {
      var url = location.href.split("#")[0];
      if (navigator.share) {
        navigator.share({ title: document.title, url: url }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { flash("Link copied"); },
          function () { window.prompt("Copy this link", url); });
      } else {
        window.prompt("Copy this link", url);
      }
    });
  });

  // Animated article: fade the animation back as you read, show progress, tap the opening to bloom again.
  var stage = document.querySelector(".stage");
  if (stage) {
    var root = document.documentElement;
    var ticking = false;
    function onScroll() {
      ticking = false;
      var h = window.innerHeight || 1;
      var y = window.scrollY || 0;
      var max = (document.documentElement.scrollHeight - h) || 1;
      root.style.setProperty("--veil", Math.min(0.8, (y / (h * 0.9)) * 0.8).toFixed(3));
      root.style.setProperty("--p", Math.min(1, Math.max(0, y / max)).toFixed(4));
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
    }, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    stage.addEventListener("click", function (e) {
      if (e.target.closest("a, button")) return;
      if (window.bakulaBloom) window.bakulaBloom();
    });
  }
})();
