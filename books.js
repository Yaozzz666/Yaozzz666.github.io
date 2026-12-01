(() => {
  const shelf = document.getElementById("books");
  const playButtons = shelf.querySelectorAll(".shelf-play");
  const smithsonian = "https://humanorigins.si.edu/human-characteristics/humans-change-world";
  const rounds = [
    {
      events: [
        ["西亚居民种植小麦", "距今约 9,500 年", "史密森学会", smithsonian],
        ["两河流域的泥板记录账目", "约公元前 3300 年", "大都会艺术博物馆", "https://www.metmuseum.org/art/collection/search/327385"],
        ["吕底亚人铸造金银合金币", "约公元前 650 年", "大英博物馆", "https://www.britishmuseum.org/sites/default/files/2021-05/Money_Gallery_LPG_2020_Room_68.pdf#page=3"]
      ],
      gap: "从小麦田到泥板账本，中间隔了约四千年。粮仓里有多少存粮，后来可以用符号记下来。"
    },
    {
      events: [
        ["中美洲居民种植南瓜", "距今约 10,000 年", "史密森学会", smithsonian],
        ["南美洲居民种植马铃薯", "距今约 7,000 年", "史密森学会", smithsonian],
        ["秘鲁卡拉尔发展为城市", "距今约 4,400 年", "史密森学会", smithsonian]
      ],
      gap: "南瓜和马铃薯出现在美洲两处不同的种植地。这两张卡之间，已经隔了约三千年。"
    }
  ];
  const historyGame = document.getElementById("history-game");
  const cards = historyGame.querySelector(".history-cards");
  const feedback = historyGame.querySelector(".game-status");
  const answer = historyGame.querySelector(".history-answer");
  const submit = document.getElementById("history-submit");
  let round = 0;
  let order;
  let selected = null;
  let dragged = null;

  function paintCards() {
    cards.replaceChildren();
    for (const [position, eventIndex] of order.entries()) {
      const item = document.createElement("li");
      const card = document.createElement("button");
      const number = document.createElement("small");
      number.textContent = String(position + 1).padStart(2, "0");
      number.setAttribute("aria-hidden", "true");
      card.type = "button";
      card.className = "history-card";
      card.dataset.event = eventIndex;
      card.draggable = answer.hidden;
      card.disabled = !answer.hidden;
      card.setAttribute("aria-pressed", String(eventIndex === selected));
      const title = rounds[round].events[eventIndex][0];
      card.setAttribute("aria-label", "第" + (position + 1) + "位，" + title);
      card.append(number, document.createTextNode(title));
      item.append(card);
      cards.append(item);
    }
  }

  function beginRound() {
    order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    if (order.every((id, i) => id === i)) order.reverse();
    selected = dragged = null;
    answer.hidden = true;
    feedback.textContent = "";
    submit.textContent = "揭晓年代";
    paintCards();
  }

  function swapEvents(first, second) {
    const a = order.indexOf(first);
    const b = order.indexOf(second);
    [order[a], order[b]] = [order[b], order[a]];
    selected = null;
    feedback.textContent = "已交换位置，可以继续调整或揭晓年代。";
    paintCards();
    cards.querySelector('[data-event="' + first + '"]').focus({preventScroll: true});
  }

  cards.addEventListener("click", event => {
    const card = event.target.closest(".history-card");
    if (!card || !answer.hidden) return;
    const id = Number(card.dataset.event);
    if (selected !== null && selected !== id) {
      swapEvents(selected, id);
      return;
    }
    selected = selected === id ? null : id;
    for (const button of cards.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.event) === selected));
    }
    feedback.textContent = selected === null ? "" : "再选一张卡，与它交换位置。";
  });
  cards.addEventListener("dragstart", event => {
    const card = event.target.closest(".history-card");
    if (!card || !answer.hidden) return;
    dragged = Number(card.dataset.event);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.textContent);
  });
  cards.addEventListener("dragover", event => {
    if (dragged !== null && event.target.closest(".history-card")) event.preventDefault();
  });
  cards.addEventListener("drop", event => {
    const card = event.target.closest(".history-card");
    if (!card || dragged === null) return;
    event.preventDefault();
    const target = Number(card.dataset.event);
    if (dragged !== target) swapEvents(dragged, target);
    dragged = null;
  });
  cards.addEventListener("dragend", () => { dragged = null; });

  submit.addEventListener("click", () => {
    if (!answer.hidden) {
      round = (round + 1) % rounds.length;
      beginRound();
      cards.querySelector("button").focus();
      return;
    }
    const solved = order.every((id, i) => id === i);
    feedback.textContent = solved ? "三个位置都排对了。" : "这些事件从早到晚是这样发生的。";
    const list = answer.querySelector("ol");
    list.replaceChildren();
    for (const [label, date, source, url] of rounds[round].events) {
      const item = document.createElement("li");
      const time = document.createElement("strong");
      const link = document.createElement("a");
      time.textContent = date;
      link.href = url;
      link.textContent = source;
      item.append(time, document.createTextNode(label), link);
      list.append(item);
    }
    answer.querySelector(".history-gap").textContent = rounds[round].gap;
    answer.hidden = false;
    selected = null;
    paintCards();
    submit.textContent = "换一组事件";
  });

  const broadcast = document.getElementById("broadcast-game");
  const time = broadcast.querySelector(".radio-time");
  const prompt = broadcast.querySelector(".radio-prompt");
  const choices = broadcast.querySelector(".radio-choices");
  const opening = {
    line: "八点的下班铃快响了。三百张点歌单写着同一首摇篮曲，还有一张只写了“想听听外面的雨”。今晚的开关在你手里。",
    options: [
      {label: "让整座城一起听歌", next: "chorus"},
      {label: "给每间屋子一个调频旋钮", next: "dial"}
    ]
  };
  const broadcasts = {
    chorus: {
      line: "歌声穿过街道，两栋宿舍楼隔窗唱起了和声。一位夜班护士打来电话，她刚哄睡了一个孩子。",
      options: [
        {label: "把下一段副歌放轻", next: "quiet"},
        {label: "接通护士那间房的静音键", next: "switch"}
      ]
    },
    dial: {
      line: "有人听歌，有人听雨。维修工说走廊尽头有个旋钮卡住了。那里坐着一个人，正听着两个频道之间的沙沙声。",
      options: [
        {label: "先问他想听什么", next: "listen"},
        {label: "把这段杂音也留成一个频道", next: "noise"}
      ]
    }
  };
  const signoffs = {
    quiet: "你推低了推子。整条街都安静了一点。副歌最轻的那几秒，顶楼的人第一次听见雨落在铁皮棚上。",
    switch: "总台第一次为一间屋子画了单独的开关。窗外的合唱还在继续，护士把安静留给了熟睡的孩子。",
    listen: "那人把旋钮让给你听。原来沙沙声里混着另一栋楼的口琴。维修工收起工具，搬来两把椅子。",
    noise: "次日的节目单多了一格没有名字的频率。值班员留了一支铅笔，等第一个听众来给它取名。"
  };
  function tuneRadio(channel, moveFocus = true) {
    const scene = channel === "opening" ? opening : broadcasts[channel];
    time.textContent = channel === "opening" ? "19:58 · 试音" : scene ? "20:03 · 听众来电" : "20:10 · 播出记录";
    prompt.textContent = scene ? scene.line : signoffs[channel];
    choices.replaceChildren();
    const options = scene ? scene.options : [{label: "重回播音室", next: "opening"}];
    for (const option of options) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = option.label;
      button.addEventListener("click", () => tuneRadio(option.next));
      choices.append(button);
    }
    if (moveFocus) time.focus();
  }

  function closeGame(panel, returnFocus) {
    panel.hidden = true;
    const trigger = shelf.querySelector('[aria-controls="' + panel.id + '"]');
    trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) trigger.focus();
  }
  for (const button of playButtons) {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      const willOpen = panel.hidden;
      for (const game of shelf.querySelectorAll(".shelf-game")) closeGame(game, false);
      if (!willOpen) return;
      panel.hidden = false;
      button.setAttribute("aria-expanded", "true");
      panel.querySelector("h3").focus();
    });
    panel.querySelector(".shelf-close").addEventListener("click", () => closeGame(panel, true));
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape") closeGame(panel, true);
    });
    button.hidden = false;
  }
  beginRound();
  tuneRadio("opening", false);
})();
