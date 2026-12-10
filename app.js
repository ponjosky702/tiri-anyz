(() => {
  const video = document.querySelector(".illustration video");
  const labels = {
    kk: [video ? "Көру" : "Тыңдау", "Тоқтату"],
    ru: [video ? "Смотреть" : "Слушать", "Стоп"],
    en: [video ? "Watch" : "Listen", "Stop"]
  };
  const articles = [...document.querySelectorAll("article")];
  const buttons = [...document.querySelectorAll("[data-lang]")];
  const listen = document.querySelector(".listen");
  const synth = window.speechSynthesis;
  let lang;
  let audio;
  let mediaReady = false;
  let playing = false;
  let speaking = false;
  let serial = 0;

  function voice() {
    return synth && window.SpeechSynthesisUtterance &&
      synth.getVoices().find(item => item.lang.toLowerCase().startsWith(lang));
  }

  function update() {
    listen.hidden = !playing && !mediaReady && !voice();
    listen.textContent = labels[lang][playing ? 1 : 0];
    listen.setAttribute("aria-pressed", String(playing));
  }

  function stop() {
    serial++;
    playing = false;
    speaking = false;
    if (audio) {
      audio.pause();
      try { audio.currentTime = 0; } catch (_) {}
    }
    if (video) {
      video.pause();
      try { video.currentTime = 0; } catch (_) {}
    }
    if (synth) synth.cancel();
    update();
  }

  function speak(token) {
    if (token !== serial || speaking) return;
    const selectedVoice = voice();
    if (!selectedVoice) {
      stop();
      return;
    }
    audio.pause();
    const article = articles.find(item => item.lang === lang);
    const utterance = new SpeechSynthesisUtterance(
      [...article.querySelectorAll("h1, p")].map(item => item.textContent).join("\n\n")
    );
    utterance.voice = selectedVoice;
    utterance.lang = selectedVoice.lang;
    utterance.onend = utterance.onerror = () => {
      if (token === serial) stop();
    };
    speaking = true;
    try { synth.speak(utterance); } catch (_) { stop(); }
  }

  function selectLanguage(next) {
    if (lang) stop();
    if (audio) {
      audio.removeAttribute("src");
      audio.load();
    }
    lang = next;
    document.documentElement.lang = lang;
    try { localStorage.setItem("tiri-anyz-lang", lang); } catch (_) {}
    buttons.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });
    articles.forEach(article => { article.hidden = article.lang !== lang; });
    mediaReady = true; // assume the mp3 exists; iOS may never preload it, onerror turns this off
    const player = new Audio();
    audio = player;
    player.preload = "metadata";
    player.onloadedmetadata = () => {
      if (audio !== player) return;
      mediaReady = true;
      update();
    };
    player.onerror = () => {
      if (audio !== player) return;
      mediaReady = false;
      if (playing) speak(serial);
      update();
    };
    player.onended = () => {
      if (audio === player && !speaking) stop();
    };
    player.src = `audio/${document.body.dataset.slug}-${lang}.mp3`;
    player.load();
    update();
  }

  listen.addEventListener("click", async () => {
    if (playing) {
      stop();
      return;
    }
    const token = ++serial;
    playing = true;
    update();
    if (video) {
      try { video.play().catch(() => {}); } catch (_) {}
    }
    // no mp3 loaded: speak right inside the tap, iOS blocks speech started later
    if (!mediaReady && voice()) { speak(token); return; }
    try {
      await audio.play();
    } catch (_) {
      if (token !== serial) return;
      mediaReady = false;
      speak(token);
      update();
    }
  });

  buttons.forEach(button => {
    button.addEventListener("click", () => selectLanguage(button.dataset.lang));
  });
  if (synth && synth.addEventListener) synth.addEventListener("voiceschanged", update);
  else if (synth) synth.onvoiceschanged = update;
  window.addEventListener("pagehide", stop);

  let saved;
  try { saved = localStorage.getItem("tiri-anyz-lang"); } catch (_) {}
  const browserLang = (navigator.language || "").toLowerCase().split("-")[0];
  selectLanguage(labels[saved] ? saved :
    (browserLang === "kk" || browserLang === "ru" ? browserLang : "en"));
})();
