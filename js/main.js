// SHUKU サイト共通スクリプト
// ヘッダーの縮小・モバイルナビの開閉・スクロール出現・進捗バー・
// カードフリップに加え、全ページのヒーローに「スクロール連動の3Dカメラ」を付ける。
// 演出（GSAP）はページの読み込みが終わってから動的に読み込み、
// 失敗・非対応・動きを減らす設定のときは静止表示のまま（内容は同じ）にする。

// このスクリプトの場所（…/js/main.js）から、サイトのルートのURLを求める。
// ページの階層（/about/ など）に関係なく、画像の置き場所を指せるようにするため。
// document.currentScript は読み込み中にしか使えないので、ここで先に控えておく。
const SITE_ROOT = document.currentScript
  ? document.currentScript.src.replace(/js\/main\.js.*$/, "")
  : "/";

// 演出に使う外部ライブラリ（版を固定し、SRI（改ざん検知）を付ける）。
// GSAP は gsap.com の Standard "no charge" ライセンス（無料で商用公開に使える）。
const GSAP_VERSION = "3.13.0";
const GSAP_LIBS = [
  {
    src: `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}/dist/gsap.min.js`,
    integrity: "sha384-HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc",
  },
  {
    src: `https://cdn.jsdelivr.net/npm/gsap@${GSAP_VERSION}/dist/ScrollTrigger.min.js`,
    integrity: "sha384-P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh",
  },
];

// カメラの道筋（見本）。姿勢は {x, y, zoom, yaw} だけで、傾き（ロール）は持たない。
// 始点は恒等（0, 0, 1, 0）。x・y は舞台に対する%、yaw は度。
// 安全の上限（1画面あたり ズーム2倍まで・回り込み45度まで）の範囲内に収めている。
const CAMERA_PATHS = {
  push: { x: 0, y: -6, zoom: 1.5, yaw: 0 }, // 寄る
  pan: { x: -8, y: 0, zoom: 1.15, yaw: 0 }, // 横へ進む
  orbit: { x: 0, y: 0, zoom: 1.4, yaw: -18 }, // 回り込み（左回り）
  orbitRight: { x: 0, y: 0, zoom: 1.4, yaw: 18 }, // 回り込み（右回り）
  rise: { x: 0, y: -10, zoom: 1.2, yaw: 0 }, // 上へ昇る
};

// ヒーローに置く場面イラスト（サイトで追跡済みのもの）
const CINE_SCENES = {
  skyline: "assets/illustrations/scenes/city-skyline.svg",
  tree: "assets/illustrations/scenes/growth-tree.svg",
  talk: "assets/illustrations/scenes/illust-ai-conversation.svg",
};

// 動きを止めた・重いと判断した記録（タブを閉じるまで保つ）
const MOTION_KEY = "shuku-motion";

document.addEventListener("DOMContentLoaded", () => {
  initHeaderShrink();
  initMobileNav();
  initScrollReveal();
  initScrollProgress();
  initFlipCards();
  initCinema();
});

// スクロール量に応じてヘッダーの余白を縮める
function initHeaderShrink() {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  };

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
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
// .reveal-stagger の子には、順番（0〜5を繰り返す）を --i として付け、
// CSS側で (--i × 90ms) の遅れをつける。5つ以上の子でも連鎖が続くようにするため。
// prefers-reduced-motion の場合はCSS側で即表示にフォールバックする。
function initScrollReveal() {
  const targets = document.querySelectorAll(".reveal, .reveal-stagger");
  if (!targets.length) return;

  document.querySelectorAll(".reveal-stagger").forEach((group) => {
    Array.from(group.children).forEach((child, index) => {
      child.style.setProperty("--i", String(index % 6));
    });
  });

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

// ページ上部にスクロールの進捗バーを出す。
// 幅ではなく transform: scaleX だけを動かす（再配置が起きず軽いため）。
function initScrollProgress() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);

  let ticking = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
    bar.style.transform = `scaleX(${ratio})`;
    ticking = false;
  };

  // スクロールのたびに計算せず、描画の直前に1回だけ更新する
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

// カードフリップ: ボタンを押す（Enter / Space）たびに表裏を切り替える。
// 反転の見た目はCSS（aria-pressed）が担当する。裏面の文字も常にDOMにあるので、
// 読み上げでも内容が欠けない。
function initFlipCards() {
  document.querySelectorAll(".flip").forEach((card) => {
    card.addEventListener("click", () => {
      const pressed = card.getAttribute("aria-pressed") === "true";
      card.setAttribute("aria-pressed", String(!pressed));
    });
  });
}

// ------------------------------------------------------------
// 映画的なヒーロー（スクロール連動の3Dカメラ）
// ------------------------------------------------------------

// ヒーローに「舞台」（画面に張り付く背景の層）を差し込み、演出を開始する準備をする。
// 舞台はJSで差し込むが、本文の位置は変えない（CSSのgridで同じマスに重ねているため）。
function initCinema() {
  const hero = document.querySelector(".hero[data-cine]");
  if (!hero) return;

  // 動きを減らす設定の人には、舞台自体を出さない（CSSでも非表示にしている）
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const stage = buildStage(hero);

  // データ節約・読み込み失敗の記録がある・止めた記録があるときは、静止のまま。
  const connection = navigator.connection;
  if (connection && connection.saveData) return;
  const stored = safeSessionGet(MOTION_KEY);

  const toggle = buildMotionToggle(stored === "stopped");

  const controller = {
    hero,
    stage,
    toggle,
    timeline: null,
    stopWatch: null,
  };

  toggle.addEventListener("click", () => {
    const stopped = toggle.getAttribute("aria-pressed") === "true";
    if (stopped) {
      // 再開する
      toggle.setAttribute("aria-pressed", "false");
      safeSessionSet(MOTION_KEY, "");
      startCinema(controller);
    } else {
      // 止める。同じ訪問の間、止めたままにする
      toggle.setAttribute("aria-pressed", "true");
      safeSessionSet(MOTION_KEY, "stopped");
      stopCinema(controller);
    }
  });

  if (stored === "stopped" || stored === "lowfps") return;

  // 演出の開始は、ページの load の後のアイドル時間。
  // それまでは静止のまま（最初の表示の速さを悪化させないため）。
  const begin = () => {
    loadGsap()
      .then(() => startCinema(controller))
      .catch(() => {
        // 読み込み失敗（ネットワーク・SRI不一致など）は静止のまま残す
        document.documentElement.dataset.motion = "static";
      });
  };
  const whenLoaded = () => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(begin, { timeout: 1500 });
    } else {
      window.setTimeout(begin, 300);
    }
  };
  if (document.readyState === "complete") {
    whenLoaded();
  } else {
    window.addEventListener("load", whenLoaded, { once: true });
  }
}

// 舞台（背景・輪・場面イラスト・スクロールの合図）を作ってヒーローの先頭に入れる。
// 飾りなので、支援技術には見せない（aria-hidden）。
function buildStage(hero) {
  const stage = document.createElement("div");
  stage.className = "cine__stage";
  stage.setAttribute("aria-hidden", "true");

  const cam = document.createElement("div");
  cam.className = "cine__cam";

  // 奥ほど depth を小さくする（カメラが動いたとき、奥の層ほど少ししか動かない＝奥行きに見える）
  const pattern = makeLayer("cine__layer--pattern", 0.25);
  const rings = makeLayer("cine__layer--rings", 0.6);
  for (let i = 0; i < 3; i++) {
    const ring = document.createElement("span");
    ring.className = "cine__ring";
    rings.appendChild(ring);
  }
  cam.append(pattern, rings);

  const sceneName = hero.dataset.cineScene;
  if (sceneName && CINE_SCENES[sceneName]) {
    const scene = makeLayer("cine__layer--scene", 1);
    const img = document.createElement("img");
    img.className = "cine__scene";
    img.src = SITE_ROOT + CINE_SCENES[sceneName];
    img.alt = "";
    scene.appendChild(img);
    cam.appendChild(scene);
  }

  const hint = document.createElement("span");
  hint.className = "cine__hint en";
  hint.textContent = "SCROLL";

  stage.append(cam, hint);
  hero.prepend(stage);
  return stage;
}

// 深さ（0〜1）を持つ層を1枚作る
function makeLayer(modifier, depth) {
  const layer = document.createElement("div");
  layer.className = `cine__layer ${modifier}`;
  layer.dataset.depth = String(depth);
  return layer;
}

// 「動きを止める」ボタン。aria-pressed が true のとき、止めている状態
function buildMotionToggle(isStopped) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "motion-toggle";
  button.textContent = "動きを止める";
  button.setAttribute("aria-pressed", String(isStopped));
  document.body.appendChild(button);
  return button;
}

// GSAP と ScrollTrigger を順に読み込む（SRI付き）。どちらかが失敗したら reject する。
function loadGsap() {
  if (window.gsap && window.ScrollTrigger) return Promise.resolve();
  return GSAP_LIBS.reduce(
    (chain, lib) =>
      chain.then(
        () =>
          new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = lib.src;
            script.integrity = lib.integrity;
            script.crossOrigin = "anonymous";
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
          })
      ),
    Promise.resolve()
  );
}

// カメラを動かす。進み具合 p（0〜1）だけで姿勢が決まり、時間では動かない。
// 上へ戻せば同じ道筋で戻る。scrub=0.5 で、スクロールを止めた0.5秒後には止まる。
function startCinema(controller) {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return;
  if (controller.timeline) return;

  const { hero, stage } = controller;

  // 行程（章の高さ − 舞台の高さ）が0.8画面未満の章は演出しない
  const travel = hero.offsetHeight - stage.offsetHeight;
  if (travel < window.innerHeight * 0.8) return;

  gsap.registerPlugin(ScrollTrigger);
  const camera = CAMERA_PATHS[hero.dataset.cinePath] || CAMERA_PATHS.push;

  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: hero,
      start: "top top",
      end: "bottom bottom",
      scrub: 0.5,
    },
  });

  // 変形を受けるのは層だけ。深さ d の層は、位置・拡大・回り込みを d 倍で受ける。
  // 使う回転は rotateY（rotationY）だけ。傾き（rotateX・rotateZ）と preserve-3d は使わない。
  stage.querySelectorAll(".cine__layer").forEach((layer) => {
    const depth = Number(layer.dataset.depth);
    timeline.to(
      layer,
      {
        xPercent: camera.x * depth,
        yPercent: camera.y * depth,
        scale: 1 + (camera.zoom - 1) * depth,
        rotationY: camera.yaw * depth,
      },
      0
    );
  });

  // スクロールの合図は、動き出したらすぐ消す
  timeline.to(stage.querySelector(".cine__hint"), { autoAlpha: 0, duration: 0.08 }, 0);

  controller.timeline = timeline;
  document.documentElement.dataset.motion = "cinema";
  controller.stopWatch = watchFrameRate(() => {
    // 描画が遅い端末では、静止表示へ切り替えて、同じ訪問の間そのままにする
    safeSessionSet(MOTION_KEY, "lowfps");
    stopCinema(controller);
  });
}

// 静止に切り替える。トリガー・監視を破棄し、transform と will-change を外す。
function stopCinema(controller) {
  const { gsap } = window;
  if (controller.stopWatch) {
    controller.stopWatch();
    controller.stopWatch = null;
  }
  if (controller.timeline) {
    // timeline.kill() だけではスクロールのトリガーが残るため、先にトリガーも破棄する
    if (controller.timeline.scrollTrigger) controller.timeline.scrollTrigger.kill();
    controller.timeline.kill();
    controller.timeline = null;
  }
  if (gsap) {
    gsap.set(controller.stage.querySelectorAll(".cine__layer, .cine__hint"), {
      clearProps: "all",
    });
  }
  document.documentElement.dataset.motion = "static";
}

// スクロール中のフレームレートを見て、遅ければ onSlow を呼ぶ。
// スクロールしている間だけ rAF の間隔を測り、2秒ぶん貯まったら平均を判定する
// （しきい値は暫定。20fps 未満を「遅い」とする）。戻り値は監視をやめる関数。
function watchFrameRate(onSlow) {
  let lastScrollAt = 0;
  let looping = false;
  let frames = 0;
  let elapsed = 0;
  let previous = 0;
  let disposed = false;

  const loop = (now) => {
    if (disposed) return;
    // タブが見えていない間は測らない
    if (document.visibilityState === "visible" && previous) {
      frames += 1;
      elapsed += now - previous;
    }
    previous = now;

    // 開始直後の1秒は除き、2秒ぶん貯まったら判定する
    if (elapsed >= 2000) {
      const fps = (frames / elapsed) * 1000;
      frames = 0;
      elapsed = 0;
      if (fps < 20) {
        onSlow();
        return;
      }
    }

    if (performance.now() - lastScrollAt < 200) {
      window.requestAnimationFrame(loop);
    } else {
      // スクロールが止まったら測るのをやめる（次のスクロールで再開）
      looping = false;
      previous = 0;
    }
  };

  const onScroll = () => {
    lastScrollAt = performance.now();
    if (!looping) {
      looping = true;
      window.requestAnimationFrame(loop);
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    disposed = true;
    window.removeEventListener("scroll", onScroll);
  };
}

// sessionStorage は、プライベートモードなどで例外になることがあるため包んで使う
function safeSessionGet(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // 保存できないときは、そのページの間だけ有効にする（何もしない）
  }
}
