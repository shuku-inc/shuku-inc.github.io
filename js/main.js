// SHUKU サイト共通スクリプト
// Apple.com的な「スクロールで少しずつ要素が現れる」演出と、
// 申込の案内の出し分け・モバイルナビの開閉のみを行う軽量スクリプト。

document.addEventListener("DOMContentLoaded", () => {
  initHeaderCta();
  initMobileNav();
  initScrollReveal();
  initCredo();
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

// 組織概要のクレド。各カードで常に1つの説明を見せ、題を押すと同じ場所で入れ替える（ADR 0015）。
// 見た目の切り替えは CSS が aria-expanded を見て行うので、ここでは状態の付け替えだけをする。
// 開いている題をもう一度押しても閉じない（閉じるとカードに空きができるため）。
function initCredo() {
  document.querySelectorAll(".credo__group").forEach((group) => {
    const titles = group.querySelectorAll(".credo__title");
    titles.forEach((title) => {
      title.addEventListener("click", () => {
        titles.forEach((other) => {
          other.setAttribute("aria-expanded", String(other === title));
        });
      });
    });
  });
}
