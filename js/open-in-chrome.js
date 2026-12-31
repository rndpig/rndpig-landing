/*
 * "Chrome" button on each card, only when this page runs from an iPhone Home
 * Screen icon. There, links open in an in-app browser that cannot add a page
 * to the Home Screen; Chrome can (Share > Add to Home Screen). iOS offers web
 * pages no install button of their own, so this is the shortest route.
 *
 * googlechromes:// is Chrome for iOS's own scheme for https links. A card's
 * data-install is the path to install from, for apps with a separate /app/.
 */
(function () {
  "use strict";

  // navigator.standalone exists only in Apple's WebKit.
  if (!("standalone" in navigator)) return;
  if (!navigator.standalone && !window.matchMedia("(display-mode: standalone)").matches) return;

  document.querySelectorAll(".apps a.app").forEach(function (card) {
    var url = new URL(card.dataset.install || "/", card.href);
    var link = document.createElement("a");
    link.className = "btn open-chrome";
    link.href = url.href.replace(/^https:/, "googlechromes:");
    link.textContent = "Chrome";
    link.setAttribute("aria-label", "Open " + card.querySelector(".app-name").textContent + " in Chrome");
    card.parentNode.classList.add("has-chrome");
    card.parentNode.appendChild(link);
  });
})();
