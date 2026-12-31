// 利用ログ（Google アナリティクス 4）の読み込みと、記録を止める仕組み。
// 何を記録しているかは privacy/index.html に書いてある。ここを変えたら、必ずそちらもそろえて直す。

(() => {
  // GA4 の測定ID。サイトのどこから送られた記録かを表す番号で、公開されても問題のない値
  const MEASUREMENT_ID = "G-RY1ENZ8BHM";

  // 「記録しない」を選んだことを、その人のブラウザに覚えておくための名前
  const OPT_OUT_KEY = "shuku-analytics-off";

  // 公開サイトでだけ記録する。手元での確認や自動点検のアクセスが数字に混ざるのを防ぐため
  const isPublicSite = location.hostname === "shuku-inc.github.io";

  // 記録を止めているかを返す。
  // ブラウザの設定で保存領域が使えないと例外になる。その場合は本人の希望を確かめられないので、記録しない側に倒す
  function isOptedOut() {
    try {
      return localStorage.getItem(OPT_OUT_KEY) === "1";
    } catch {
      return true;
    }
  }

  // GA4 に渡す命令をためる関数。Google の決まった書き方で、arguments をそのまま渡す必要がある
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }

  let isStarted = false;

  // 記録を始める。2回呼ばれても二重に数えないよう、最初の1回だけ動かす
  function startAnalytics() {
    if (isStarted || !isPublicSite) return;
    isStarted = true;

    // 中高生が見るサイトなので、広告に使うための保存と送信はすべて断り、利用状況の分析だけを許す
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    document.head.append(script);
  }

  // GA4 のクッキー（_ga で始まるもの）を消す。止めたあとに、これまでの番号を残さないため
  function deleteAnalyticsCookies() {
    document.cookie.split("; ").forEach((pair) => {
      const name = pair.split("=")[0];
      if (!name.startsWith("_ga")) return;
      // 保存されたときの範囲（ドメイン）と同じ指定でないと消えないので、両方の書き方で消す
      ["", `; domain=${location.hostname}`].forEach((domain) => {
        document.cookie = `${name}=; path=/; max-age=0${domain}`;
      });
    });
  }

  // 押されたリンクが、数えたいものなら出来事の名前を返す。それ以外は null
  function getClickEventName(url) {
    if (url.protocol === "mailto:") return "mail_click";
    if (url.hostname === "forms.gle") return "apply_click";
    if (url.hostname === "docs.google.com" && url.pathname.startsWith("/forms/"))
      return "apply_click";
    if (url.hostname === "lin.ee") return "line_click";
    if (url.hostname === "www.instagram.com") return "instagram_click";
    return null;
  }

  // 申込・LINE・Instagram・メールが押されたら記録する。
  // リンクごとに仕掛けると追加のたびに漏れるので、ページ全体で1回だけ受け取る
  document.addEventListener("click", (event) => {
    if (!isStarted || isOptedOut()) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    const eventName = getClickEventName(new URL(link.href));
    if (!eventName) return;
    // 同じリンクが本文とページ下部にあるので、どちらが押されたかも残す
    gtag("event", eventName, { link_place: link.closest("footer") ? "footer" : "main" });
  });

  // プライバシーポリシーの「記録を止める」ボタン。ほかのページにはないので、なければ何もしない
  function initOptOutButton() {
    const button = document.querySelector("[data-analytics-toggle]");
    const status = document.querySelector("[data-analytics-status]");
    if (!button || !status) return;

    // いまの状態に合わせて、文とボタンの名前をそろえる
    const render = () => {
      const isOff = isOptedOut();
      status.textContent = isOff ? "記録していません" : "記録しています";
      button.textContent = isOff ? "記録を再開する" : "記録を止める";
    };

    button.addEventListener("click", () => {
      try {
        if (isOptedOut()) {
          localStorage.removeItem(OPT_OUT_KEY);
          window[`ga-disable-${MEASUREMENT_ID}`] = false;
          startAnalytics();
        } else {
          localStorage.setItem(OPT_OUT_KEY, "1");
          // GA4 が用意している停止の合図。読み込み済みのページでも、この先の送信が止まる
          window[`ga-disable-${MEASUREMENT_ID}`] = true;
          deleteAnalyticsCookies();
        }
      } catch {
        // 保存領域が使えないブラウザでは、もともと記録していないので、することがない
      }
      render();
    });

    render();
    // JavaScript が動かないときはボタンも記録も働かないため、動くときだけ見せる
    button.closest("[hidden]")?.removeAttribute("hidden");
  }

  if (!isOptedOut()) startAnalytics();
  document.addEventListener("DOMContentLoaded", initOptOutButton);
})();
