"use strict";
const photos = [
  {
    file: "buns", title: "南翔小笼", question: "蒸笼里是什么？",
    choices: ["生煎馒头", "南翔小笼", "蟹壳黄"],
    clues: ["暖棕色围着几团浅色，画面右边伸进了两条细线。", "浅色的小团子沿着圆边排了一圈。", "一双筷子夹到了其中一只。", "每只顶部都有捏合的面褶。"],
    detail: "上海南翔馒头店。镜头拉开，几只小笼围着蒸笼边缘，只只都能看见顶上的褶子。",
    credit: "Eason Lai", source: "Xiao_Long_Bao_at_Nanxiang_Mantou_Dian_1.jpg", license: "2.0", crop: [.72,.28]
  },
  {
    file: "mansion", title: "武康大楼", question: "这栋街角建筑是哪一座？",
    choices: ["武康大楼", "上海邮政总局", "上海展览中心"],
    clues: ["天空底下，赭色的竖条夹着深色横线。", "这些横线是一层层的窗和阳台。", "两面外墙顺着不同方向的街道展开。", "红砖外墙在路口收成一段窄窄的弧面。"],
    detail: "上海徐汇，武康大楼。局部里叠起来的横线是阳台；退远一些，才看得出整幢楼像船头一样的转角。",
    credit: "钉钉", source: "Wukang_Mansion_1.jpg", license: "4.0", crop: [.53,.46]
  },
  {
    file: "ferry", title: "黄浦江渡轮", question: "画面下方那道黄色属于什么？",
    choices: ["高架上的公交车", "江边的起重机", "黄浦江渡轮"],
    clues: ["灰蓝的背景里，有一道细长的黄白色。", "一排深色的小方块就在黄线旁边。", "黄线下方有水，后面有另一排静止的窗。", "两端收尖的白色轮廓紧贴水面。"],
    detail: "上海黄浦江。黄色来自白色渡轮侧面的一条色带；画面恢复完整后，才看得到船身后方的浦东楼群。",
    credit: "钉钉", source: "上海外滩黄浦江渡轮.jpg", license: "4.0", crop: [.70,.73]
  }
];
const resolutions = [8, 16, 32, 64];
const el = id => document.getElementById(id);
const section = document.querySelector(".quiz-question");
const choices = document.querySelector(".quiz-choices");
let index = 0;
let level = 0;
let correct = 0;
let answered = false;
let photo;

function drawMosaic() {
  const size = resolutions[level];
  const canvas = el("mosaic");
  canvas.width = canvas.height = size;
  const { naturalWidth: w, naturalHeight: h } = photo;
  const side = Math.min(w, h) * .7;
  const [cx, cy] = photos[index].crop;
  const left = Math.max(0, Math.min(w-side, w*cx-side/2));
  const top = Math.max(0, Math.min(h-side, h*cy-side/2));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, left, top, side, side, 0, 0, size, size);
  el("frame-label").textContent = size + " × " + size + " 像素";
  el("clue").textContent = photos[index].clues[level];
  canvas.setAttribute("aria-label", el("frame-label").textContent + "。 " + el("clue").textContent);
  el("more").disabled = level === resolutions.length - 1;
}
function startRound(moveFocus) {
  answered = false;
  level = 0;
  const item = photos[index];
  photo = new Image();
  const pending = photo;
  el("scorecard").hidden = true;
  el("round").hidden = true;
  el("answer").hidden = true;
  el("original").hidden = true;
  el("mosaic").hidden = false;
  choices.hidden = false;
  document.querySelector(".quiz-tools").hidden = false;
  el("question").textContent = item.question;
  el("round-index").textContent = (index + 1) + " / " + photos.length;
  choices.replaceChildren();
  for (const choice of item.choices) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = choice;
    button.addEventListener("click", () => finishRound(choice));
    choices.append(button);
  }
  pending.onload = () => {
    if (photo !== pending) return;
    el("quiz-status").textContent = "";
    el("round").hidden = false;
    drawMosaic();
    if (moveFocus) section.focus();
  };
  pending.onerror = () => {
    el("scorecard").hidden = false;
    el("scorecard").querySelector("h2").textContent = "照片暂时无法加载";
    el("score").textContent = "请重新开始，或刷新页面重试。";
  };
  pending.src = "./assets/" + item.file + ".webp";
}
function finishRound(guess) {
  if (answered) return;
  answered = true;
  const item = photos[index];
  if (guess === item.title) correct++;
  el("mosaic").hidden = true;
  const full = el("original");
  full.src = photo.src;
  full.alt = item.detail;
  full.hidden = false;
  el("frame-label").textContent = "完整照片";
  choices.hidden = true;
  document.querySelector(".quiz-tools").hidden = true;
  el("question").textContent = guess === item.title ? "猜对了，是" + item.title : item.title;
  el("clue").textContent = guess && guess !== item.title ? "你猜的是「" + guess + "」。" : "";
  el("story").textContent = item.detail;
  el("photographer").textContent = item.credit;
  el("source").href = "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(item.source);
  el("license").href = "https://creativecommons.org/licenses/by-sa/" + item.license + "/";
  el("license").textContent = "CC BY-SA " + item.license;
  el("next").textContent = index === photos.length - 1 ? "看本轮结果" : "猜下一张";
  el("answer").hidden = false;
  section.focus();
}
el("more").addEventListener("click", () => {
  if (answered || level === resolutions.length - 1) return;
  level++;
  drawMosaic();
  el("quiz-status").textContent = el("frame-label").textContent + "。 " + el("clue").textContent;
});
el("reveal").addEventListener("click", () => finishRound(null));
el("next").addEventListener("click", () => {
  if (index + 1 < photos.length) {
    index++;
    startRound(true);
  } else {
    el("round").hidden = true;
    el("scorecard").hidden = false;
    el("scorecard").querySelector("h2").textContent = "这一趟猜图结束了";
    el("score").textContent = "三张上海照片，你猜中了 " + correct + " 张。";
    el("scorecard").focus();
  }
});
el("restart").addEventListener("click", () => {
  index = correct = 0;
  startRound(true);
});
startRound(false);
