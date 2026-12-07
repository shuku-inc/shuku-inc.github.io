// SHUKU サイト共通スクリプト
// Apple.com的な「スクロールで少しずつ要素が現れる」演出と、
// 申込の案内の出し分け・モバイルナビの開閉のみを行う軽量スクリプト。

document.addEventListener("DOMContentLoaded", () => {
  initHeaderCta();
  initMobileNav();
  initScrollReveal();
});

// ヘッダーの申込の案内は、開催日を過ぎたら隠す（終わったイベントへ誘導しないため）。
// data-until は開催日。日本時間でその日の終わりを過ぎたら hidden にする。
function initHeaderCta() {
  const cta = document.querySelector(".header-cta[data-until]");
  if (!cta) return;
  cta.hidden = Date.now() > Date.parse(`${cta.dataset.until}T23:59:59+09:00`);
}

// モバイル幅でのハンバーガーメニュー開閉
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".nav-list");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

// IntersectionObserverでビューポートに入った要素に is-visible を付与する。
// prefers-reduced-motion の場合はCSS側で即表示にフォールバックするため、
// ここでは特別な分岐は設けていない。
function initScrollReveal() {
  const targets = document.querySelectorAll(".reveal, .reveal-stagger");
  if (!targets.length) return;

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -60px 0px" }
  );

  targets.forEach((el) => observer.observe(el));
}
