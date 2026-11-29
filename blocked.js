const MESSAGES = [
  "Доступ закрыт. Закройте вкладку и вернитесь к своим делам.",
  "Вы сами поставили эту блокировку. Не тратьте время на ленту.",
  "Короткие ролики никуда не денутся, а время не вернёшь.",
  "Закройте вкладку — здесь нет ничего, что стоит вашего внимания."
];

document.addEventListener("DOMContentLoaded", () => {
  const quoteEl = document.getElementById("quote");
  const todayEl = document.getElementById("today-count");
  const totalEl = document.getElementById("blocked-count");
  const closeBtn = document.getElementById("close-tab-btn");
  const backBtn = document.getElementById("go-back-btn");

  quoteEl.textContent = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

  chrome.runtime.sendMessage({ type: "INCREMENT_BLOCKED" }, (res) => {
    if (res && typeof res.blockedCount === "number") {
      totalEl.textContent = String(res.blockedCount);
      todayEl.textContent = String(res.todayCount ?? res.blockedCount);
    }
  });

  closeBtn.addEventListener("click", () => {
    chrome.tabs.getCurrent((tab) => {
      if (tab && tab.id) {
        chrome.tabs.remove(tab.id);
      } else {
        window.close();
      }
    });
  });

  backBtn.addEventListener("click", () => {
    if (window.history.length > 2) {
      window.history.go(-2);
    } else {
      window.location.href = "about:blank";
    }
  });
});
