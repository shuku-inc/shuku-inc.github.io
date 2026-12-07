// ホーム専用：背景と絵を、スクロールに合わせて映画のように動かす。
// HTMLとCSSだけで完成した静止ページにしておき、読み込み後に条件がそろった場合だけ演出を上乗せする。
// 動くのは背景と絵だけで、本文とリンクは動かさない。画面の固定（pin）もしない。

(() => {
  // 版を固定し、integrity（SRI）で改ざんされたファイルを実行しないようにする
  const SCRIPTS = [
    {
      src: "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js",
      integrity: "sha384-HOvlOYPIs/zjoIkWUGXkVmXsjr8GuZLV+Q+rcPwmJOVZVpvTSXQChiN4t9Euv9Vc",
    },
    {
      src: "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/ScrollTrigger.min.js",
      integrity: "sha384-P8VzCVnT9NBUkMrpcIZrJbA7EBjJvh/fJS6PmP+4nLIM284DtsImIv8D0fFjIkeh",
    },
  ];
  // 「止めた」「重かった」を、タブを閉じるまで覚えるためのキー
  const STORE = "shuku-motion";
  // 背景のSVG。CSSの背景画像と同じファイルを使い、演出中だけページ内に差し込む
  const BACKGROUND = "assets/backgrounds/nordic.svg";

  const main = document.querySelector("main[data-motion]");
  const toggle = document.querySelector(".motion-toggle");
  const background = document.querySelector(".site-bg");
  if (!main || !toggle || !background) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  let context = null; // gsap.context。静止に戻すとき、これ1つで全部を元に戻せる
  let stopMonitor = null;
  let loading = null;
  let isStarting = false;

  // sessionStorage はプライベートモードなどで使えないことがあるため、失敗しても続ける
  const remembered = () => {
    try {
      return sessionStorage.getItem(STORE) || "";
    } catch {
      return "";
    }
  };
  const remember = (reason) => {
    try {
      if (reason) sessionStorage.setItem(STORE, reason);
      else sessionStorage.removeItem(STORE);
    } catch {
      // 保存できなくても動作には影響しない
    }
  };

  // ボタンの表示を現在の状態に合わせる。動きを減らす設定では、そもそも動かさないので出さない
  const showButton = () => {
    const isStopped = main.dataset.motion !== "cinema";
    toggle.hidden = reduce.matches;
    toggle.setAttribute("aria-pressed", String(isStopped));
    toggle.textContent = isStopped ? "動きを再開" : "動きを止める";
  };

  // 外部スクリプトを1つ読み込む。失敗（通信断・SRI不一致）は reject にする
  const loadScript = ({ src, integrity }) =>
    new Promise((resolve, reject) => {
      const element = document.createElement("script");
      element.src = src;
      element.integrity = integrity;
      element.crossOrigin = "anonymous";
      element.onload = resolve;
      element.onerror = reject;
      document.head.appendChild(element);
    });

  // 背景の線を描き進められるように、背景SVGをページ内に差し込む。
  // 同じサイトの自作ファイルだけを読む。失敗しても、CSSの背景画像がそのまま残る
  const inlineBackground = async () => {
    if (background.querySelector("svg")) return;
    try {
      const response = await fetch(BACKGROUND);
      if (!response.ok) return;
      const parsed = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
      if (parsed.documentElement.nodeName !== "svg") return;
      background.appendChild(document.importNode(parsed.documentElement, true));
    } catch {
      // 取得できなくても、背景画像の表示はそのまま使える
    }
  };

  // 背景：本文より遅く流し、線を進み具合に合わせて描き足す
  const buildBackground = () => {
    const { gsap } = window;
    const timeline = gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: { start: 0, end: "max", scrub: 0.5, invalidateOnRefresh: true },
    });
    timeline.to(background, { y: () => window.innerHeight - background.offsetHeight }, 0);
    const lines = background.querySelectorAll(".bg-draw");
    if (!lines.length) return;
    gsap.set(lines, { attr: { "stroke-dasharray": 1 } });
    // 最初から半分以上は描いておき、最初の画面が空にならないようにする
    timeline.fromTo(
      lines,
      { attr: { "stroke-dashoffset": 0.45 } },
      { attr: { "stroke-dashoffset": 0 } },
      0
    );
  };

  // 本文の章の絵：位置は動かさず、幕が開き、枠の中でゆっくり寄って横へ流れ、光が一度横切る
  const buildStage = (chapter, stage) => {
    const { gsap } = window;
    gsap.fromTo(
      stage,
      { clipPath: "inset(16% 14% 16% 14% round 24px)" },
      {
        clipPath: "inset(0% 0% 0% 0% round 24px)",
        ease: "power1.out",
        scrollTrigger: { trigger: chapter, start: "top 90%", end: "top 30%", scrub: 0.5 },
      }
    );

    const image = stage.querySelector("img");
    if (!image) return;
    const light = document.createElement("span");
    light.className = "stage-light";
    stage.appendChild(light);
    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: chapter, start: "top bottom", end: "bottom top", scrub: 0.5 },
    });
    // 挿絵は端の近くまで描かれているので、欠けないよう寄りは1.06倍、横の流れは1%までにする
    // （開始を1.02倍にするのは、横に1%ずらしても枠の端にすき間が出ないようにするため）
    timeline.fromTo(
      image,
      { scale: 1.02, xPercent: 1 },
      { scale: 1.06, xPercent: -1, duration: 1 },
      0
    );
    timeline.fromTo(light, { xPercent: -160 }, { xPercent: 520, duration: 0.35 }, 0.3);
  };

  // 3ステップの図：段を1→2→3の順に現し、最後に枝を描き進める。
  // 初めの隠れた状態は、この関数の中（gsap.context 内）でだけ付けるので、
  // 静止に戻すと元の完成した状態に戻る
  const buildStairs = (chapter) => {
    const { gsap } = window;
    const steps = chapter.querySelectorAll(".steps li");
    const lines = chapter.querySelectorAll(".stairs__fan path");
    const dots = chapter.querySelectorAll(".stairs__fan .fan-dot");
    if (!steps.length) return;
    // 図が画面に入ったら、一度だけ再生する（戻りスクロールでは消さない）
    const timeline = gsap.timeline({
      defaults: { ease: "power2.out" },
      scrollTrigger: { trigger: chapter.querySelector(".stairs"), start: "top 80%", once: true },
    });
    timeline.fromTo(
      steps,
      { autoAlpha: 0, y: 24 },
      { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.25 }
    );
    if (!lines.length) return;
    // 線は pathLength=1 なので、破線の長さ1・ずれ1で「まだ描かれていない」状態になる
    gsap.set(lines, { attr: { "stroke-dasharray": "1 1" } });
    timeline.fromTo(
      lines,
      { attr: { "stroke-dashoffset": 1 }, autoAlpha: 0 },
      { attr: { "stroke-dashoffset": 0 }, autoAlpha: 1, duration: 0.9, stagger: 0.08 },
      ">-0.1"
    );
    // 端の丸は、線が着くころに現れる
    timeline.fromTo(
      dots,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.3, stagger: 0.08 },
      "<+0.6"
    );
  };

  // 扉の絵：最初から見えているので隠さず、読み進めると寄りながら奥へ送る。
  // マウスがある環境では、ポインタに合わせてわずかに傾ける。後始末の関数を返す
  const buildHero = (chapter, stage) => {
    const { gsap } = window;
    const image = stage.querySelector("img");
    const timeline = gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: { trigger: chapter, start: "top top", end: "bottom top", scrub: 0.5 },
    });
    timeline.fromTo(stage, { y: 0, scale: 1 }, { y: 70, scale: 1.08 }, 0);
    // 先生の頭が画像の上端に近いので、切れないように寄りは1.08倍までにする
    if (image) timeline.fromTo(image, { scale: 1 }, { scale: 1.08 }, 0);

    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
    gsap.set(stage, { transformPerspective: 1000 });
    const turn = gsap.quickTo(stage, "rotationY", { duration: 0.4 });
    const tilt = gsap.quickTo(stage, "rotationX", { duration: 0.4 });
    // 章の中でのポインタの位置を -0.5〜0.5 にして、最大4度まで傾ける
    const onMove = (event) => {
      const box = chapter.getBoundingClientRect();
      turn(((event.clientX - box.left) / box.width - 0.5) * 8);
      tilt(((event.clientY - box.top) / box.height - 0.5) * -8);
    };
    const onLeave = () => {
      turn(0);
      tilt(0);
    };
    chapter.addEventListener("pointermove", onMove);
    chapter.addEventListener("pointerleave", onLeave);
    return () => {
      chapter.removeEventListener("pointermove", onMove);
      chapter.removeEventListener("pointerleave", onLeave);
    };
  };

  // 静止に戻す。理由が利用者の操作か描画の遅さなら覚えておく
  const toStatic = (reason) => {
    if (reason === "user-stop" || reason === "low-fps") remember(reason);
    main.dataset.motion = "static";
    if (stopMonitor) stopMonitor();
    stopMonitor = null;
    if (context) context.revert();
    context = null;
    main.querySelectorAll(".stage-light").forEach((light) => light.remove());
    showButton();
  };

  // スクロール中の描画が毎秒20コマ未満の状態が2秒続いたら、静止に切り替える
  const watchFrameRate = () => {
    let lastScroll = 0;
    let previous = 0;
    let frames = 0;
    let spent = 0;
    let isAlive = true;
    const onScroll = () => {
      lastScroll = performance.now();
    };
    const loop = (now) => {
      if (!isAlive) return;
      if (previous && !document.hidden && now - lastScroll < 150) {
        frames += 1;
        spent += now - previous;
        if (spent >= 2000) {
          if (frames / (spent / 1000) < 20) {
            toStatic("low-fps");
            return;
          }
          frames = 0;
          spent = 0;
        }
      }
      previous = now;
      requestAnimationFrame(loop);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    requestAnimationFrame(loop);
    return () => {
      isAlive = false;
      window.removeEventListener("scroll", onScroll);
    };
  };

  const toCinema = async () => {
    if (isStarting || context) return;
    isStarting = true;
    try {
      // 2つ目は1つ目に依存するので、順番に読み込む
      loading = loading || loadScript(SCRIPTS[0]).then(() => loadScript(SCRIPTS[1]));
      await loading;
      await inlineBackground();
      // 読み込みを待つ間に「動きを減らす」に変わった場合は始めない
      if (reduce.matches) return;
      const { gsap, ScrollTrigger } = window;
      gsap.registerPlugin(ScrollTrigger);
      remember("");
      main.dataset.motion = "cinema";
      context = gsap.context(() => {
        buildBackground();
        let cleanup = () => {};
        main.querySelectorAll("[data-chapter]").forEach((chapter) => {
          // 3ステップは絵ではなく図なので、専用の演出にする
          if (chapter.id === "steps") {
            buildStairs(chapter);
            return;
          }
          const stage = chapter.querySelector(".story__stage");
          if (!stage) return;
          if (chapter.id === "door") cleanup = buildHero(chapter, stage);
          else buildStage(chapter, stage);
        });
        // context.revert() のときに呼ばれる
        return () => cleanup();
      });
      stopMonitor = watchFrameRate();
      showButton();
    } catch {
      // 外部ライブラリを読めなかった場合は、静止のまま使ってもらう
      loading = null;
      toStatic("load-failed");
    } finally {
      isStarting = false;
    }
  };

  toggle.addEventListener("click", () => {
    if (main.dataset.motion === "cinema") toStatic("user-stop");
    else toCinema();
  });
  reduce.addEventListener("change", () => {
    if (reduce.matches) toStatic("reduced-motion");
    else showButton();
  });

  // 表示を遅らせないよう、読み込みが終わって手が空いてから始める
  window.addEventListener("load", () => {
    const isSaveData = Boolean(navigator.connection && navigator.connection.saveData);
    if (reduce.matches) return;
    if (isSaveData || remembered()) {
      showButton();
      return;
    }
    if ("requestIdleCallback" in window) requestIdleCallback(toCinema, { timeout: 1500 });
    else setTimeout(toCinema, 300);
  });
})();
