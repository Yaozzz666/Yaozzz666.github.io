(() => {
  "use strict";

  const scene = document.querySelector("#scene");
  const view = scene.querySelector(".landscape");
  const shutter = scene.querySelector(".window-shutter");
  const error = scene.querySelector(".shutter-error");
  const dialog = scene.querySelector(".postcard-dialog");
  const photo = dialog.querySelector(".postcard-photo");
  const save = dialog.querySelector(".postcard-save");
  const seasons = ["春 · 春融水暖百花开", "夏 · 映日荷花别样红", "秋 · 最是橙黄橘绿时", "冬 · 最爱东山晴后雪"];
  const durationLimit = 3000;
  const buttonText = shutter.textContent;
  let exposure = null;
  let developing = false;
  let photoURL;

  function sceneCaption(night) {
    if (!night) return "晴日货轮";
    const lights = view.getAnimations().find(animation => animation.animationName === "riverside-colors");
    const progress = lights?.effect.getComputedTiming().progress ?? 0;
    const phase = progress * seasons.length;
    const index = Math.floor(phase) % seasons.length;
    if (phase % 1 > .8) return seasons[index][0] + "至" + seasons[(index + 1) % seasons.length][0] + " · 换季灯色";
    return seasons[index];
  }

  // Resolve the live palette once; preserve the inherited paints inside SVG <use>.
  function freezeView() {
    const copy = view.cloneNode(true);
    const palette = getComputedStyle(view);
    for (const name of palette) {
      if (name.startsWith("--")) copy.style.setProperty(name, palette.getPropertyValue(name));
    }
    const targets = copy.querySelectorAll("[class]");
    view.querySelectorAll("[class]").forEach((element, i) => {
      const style = getComputedStyle(element);
      const target = targets[i];
      target.style.opacity = style.opacity;
      target.style.visibility = style.visibility;
      if (style.transform !== "none") {
        target.style.transform = style.transform;
        target.style.transformOrigin = style.transformOrigin;
        target.style.transformBox = style.transformBox;
      }
      if (style.getPropertyValue("--deck-paint")) target.style.setProperty("--deck-paint", "url(#upper-pearl)");
    });
    copy.setAttribute("width", "1440");
    copy.setAttribute("height", "840");
    return copy;
  }

  // Anchor the strokes to this boat's stern. Exposure compresses its wake into a ribbon.
  function addTrail(copy, night, seconds, offset) {
    if (seconds < .35) return;
    const boat = copy.querySelector(night ? ".cruise" : ".day-only .river-traffic");
    const backwards = offset < 0;
    const x = night ? (backwards ? 419 : 296) : (backwards ? 213 : 111);
    const y = night ? 344 : 345;
    const reach = Math.max(Math.abs(offset), seconds * 20) * (backwards ? 1 : -1);
    const ns = "http://www.w3.org/2000/svg";
    const gradient = document.createElementNS(ns, "linearGradient");
    gradient.id = "shutter-trail";
    gradient.setAttribute("gradientUnits", "userSpaceOnUse");
    gradient.setAttribute("x1", x);
    gradient.setAttribute("x2", x + reach);
    const color = night ? "#ffbb93" : "#faf6d9";
    for (const [at, opacity] of [[0, .92], [.55, .52], [1, 0]]) {
      const stop = document.createElementNS(ns, "stop");
      stop.setAttribute("offset", at);
      stop.setAttribute("stop-color", color);
      stop.setAttribute("stop-opacity", opacity);
      gradient.append(stop);
    }
    copy.querySelector("defs").append(gradient);
    const trail = document.createElementNS(ns, "g");
    trail.setAttribute("fill", "none");
    trail.setAttribute("stroke", "url(#shutter-trail)");
    trail.setAttribute("stroke-linecap", "round");
    const levels = night ? [-19, -11, -4, 5, 8] : [0, 3, 6];
    for (const level of levels) {
      const path = document.createElementNS(ns, "path");
      const startY = y + level;
      const endY = startY + (level > 0 ? seconds : 0);
      path.setAttribute("d", 'M' + x + ' ' + startY + ' Q' + (x + reach * .56) + ' ' + startY + ' ' + (x + reach) + ' ' + endY);
      path.setAttribute("stroke-width", night && level < 0 ? 2.5 : 1.7);
      trail.append(path);
    }
    boat.prepend(trail);
  }

  async function makeCard(copy, caption, label, night) {
    const source = new Blob([new XMLSerializer().serializeToString(copy)], {type: "image/svg+xml;charset=utf-8"});
    const url = URL.createObjectURL(source);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1488;
      canvas.height = 976;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = night ? "#1a2840" : "#faf7ec";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 24, 24, 1440, 840);
      ctx.fillStyle = night ? "#e9e4d7" : "#354f57";
      ctx.font = '40px "PingFang SC", sans-serif';
      ctx.fillText("黄浦江  /  " + caption, 30, 933);
      ctx.textAlign = "right";
      ctx.font = '28px "PingFang SC", sans-serif';
      ctx.fillText(label, 1452, 932);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("PNG encoding failed");
      return blob;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function begin(owner) {
    if (developing || exposure || dialog.open) return;
    error.hidden = true;
    const night = document.documentElement.dataset.theme === "night";
    const boat = view.querySelector(night ? ".cruise" : ".day-only .river-traffic");
    const shot = {
      owner, night, boat, start: performance.now(),
      startX: boat.getCTM().e, scale: view.getCTM().a
    };
    exposure = shot;
    shot.tick = setInterval(() => {
      const seconds = Math.min(durationLimit, performance.now() - shot.start) / 1000;
      shutter.classList.add("exposing");
      shutter.textContent = "曝光 " + seconds.toFixed(1) + " 秒";
    }, 100);
  }

  function end(owner, cancel = false) {
    if (!exposure || exposure.owner !== owner) return;
    const shot = exposure;
    exposure = null;
    clearInterval(shot.tick);
    shutter.textContent = buttonText;
    shutter.classList.remove("exposing");
    if (!cancel) develop(shot);
  }

  async function develop(shot) {
    developing = true;
    try {
      const seconds = Math.min(durationLimit, performance.now() - shot.start) / 1000;
      const caption = sceneCaption(shot.night);
      const label = seconds < .35 ? "瞬时快门" : "慢门 " + seconds.toFixed(1) + " 秒";
      const copy = freezeView();
      addTrail(copy, shot.night, seconds, (shot.boat.getCTM().e - shot.startX) / shot.scale);
      const blob = await makeCard(copy, caption, label, shot.night);
      if (photoURL) URL.revokeObjectURL(photoURL);
      photoURL = URL.createObjectURL(blob);
      photo.src = photoURL;
      photo.alt = "黄浦江窗景明信片，" + caption + "，" + label;
      save.href = photoURL;
      save.download = "黄浦江-" + caption.replaceAll(" · ", "-") + "-" + label + ".png";
      dialog.querySelector(".postcard-description").textContent = caption + " · " + label;
      dialog.showModal();
    } catch {
      error.textContent = "这张照片未能生成，请再按一次快门。";
      error.hidden = false;
    } finally {
      developing = false;
    }
  }

  shutter.hidden = false;
  shutter.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    shutter.setPointerCapture(event.pointerId);
    begin(event.pointerId);
  });
  shutter.addEventListener("pointerup", event => end(event.pointerId));
  shutter.addEventListener("pointercancel", event => end(event.pointerId, true));
  shutter.addEventListener("lostpointercapture", event => end(event.pointerId, true));
  shutter.addEventListener("contextmenu", event => event.preventDefault());
  shutter.addEventListener("keydown", event => {
    if (![" ", "Enter"].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) begin(event.key);
  });
  shutter.addEventListener("keyup", event => {
    if ([" ", "Enter"].includes(event.key)) {
      event.preventDefault();
      end(event.key);
    }
  });
  shutter.addEventListener("click", event => {
    if (event.detail === 0 && !exposure && !developing && !dialog.open) {
      begin("assistive");
      end("assistive");
    }
  });
  function cancelExposure() {
    if (exposure) end(exposure.owner, true);
  }
  shutter.addEventListener("blur", cancelExposure);
  window.addEventListener("blur", cancelExposure);
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelExposure(); });
  scene.querySelector("#light").addEventListener("click", cancelExposure);
  shutter.addEventListener("keydown", event => { if (event.key === "Escape") cancelExposure(); });
})();
