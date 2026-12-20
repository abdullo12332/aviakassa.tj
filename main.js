const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const today = new Date();
const toDateValue = (date) => date.toISOString().split("T")[0];
const departureDate = $("#departureDate");
const returnDate = $("#returnDate");
departureDate.min = toDateValue(today);
departureDate.value = toDateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7));
returnDate.min = departureDate.value;
returnDate.value = toDateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14));

departureDate.addEventListener("change", () => {
  returnDate.min = departureDate.value;
  if (returnDate.value && returnDate.value < departureDate.value) returnDate.value = departureDate.value;
});

$("#menuBtn").addEventListener("click", () => {
  const nav = $("#mainNav");
  const open = nav.classList.toggle("open");
  $("#menuBtn").setAttribute("aria-expanded", open);
});

$$("[data-scroll]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = button.dataset.scroll;
    const element = target === "top" ? document.body : document.getElementById(target);
    element?.scrollIntoView({ behavior:"smooth", block:"start" });
    $("#mainNav").classList.remove("open");
  });
});

$$(".search-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".search-tab").forEach((item) => item.classList.remove("active"));
    tab.classList.add("active");
    $("#returnField").style.display = tab.dataset.trip === "oneway" ? "none" : "flex";
    $("#returnField").hidden = tab.dataset.trip === "oneway";
    if (tab.dataset.trip === "multi") showToast("Сложный маршрут — выберите основной сегмент перелёта");
  });
});

$("#swapBtn").addEventListener("click", () => {
  const from = $("#fromInput");
  const to = $("#toInput");
  [from.value, to.value] = [to.value, from.value];
  showToast("Направления поменяли местами");
});

const counters = { adult:1, child:0, infant:0 };
const passengerBtn = $("#passengerBtn");
const passengerPopover = $("#passengerPopover");

passengerBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  const rect = passengerBtn.getBoundingClientRect();
  passengerPopover.hidden = false;
  passengerPopover.style.left = `${Math.min(rect.left, window.innerWidth - 292)}px`;
  passengerPopover.style.top = `${rect.bottom + window.scrollY + 8}px`;
});

$$("[data-counter]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.counter;
    const change = Number(button.dataset.change);
    counters[key] = Math.max(key === "adult" ? 1 : 0, counters[key] + change);
    $(`#${key}Count`).textContent = counters[key];
    const total = counters.adult + counters.child + counters.infant;
    passengerBtn.innerHTML = `${total} ${total === 1 ? "пассажир" : "пассажира"} <b>⌄</b>`;
  });
});

document.addEventListener("click", (event) => {
  if (!passengerPopover.contains(event.target) && event.target !== passengerBtn) passengerPopover.hidden = true;
});

const backdrop = $("#modalBackdrop");
const modalContent = $("#modalContent");

function openModal(html) {
  modalContent.innerHTML = html;
  backdrop.hidden = false;
  backdrop.classList.add("open");
  document.body.style.overflow = "hidden";
}
function closeModal() {
  backdrop.classList.remove("open");
  backdrop.hidden = true;
  document.body.style.overflow = "";
}
$("#modalClose").addEventListener("click", closeModal);
backdrop.addEventListener("click", (event) => { if (event.target === backdrop) closeModal(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeModal(); });

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

$("#flightForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const from = $("#fromInput").value.trim();
  const to = $("#toInput").value.trim();
  if (!from || !to) {
    showToast("Укажите города отправления и назначения");
    return;
  }
  if (from.toLowerCase() === to.toLowerCase()) {
    showToast("Город отправления и назначения должны отличаться");
    $("#toInput").focus();
    return;
  }
  if (departureDate.value && returnDate.value && !$("#returnField").hidden && returnDate.value < departureDate.value) {
    showToast("Дата возвращения раньше даты вылета");
    returnDate.focus();
    return;
  }
  const button = $("#flightForm .search-btn");
  button.classList.add("loading");
  button.disabled = true;
  setTimeout(() => {
    button.classList.remove("loading");
    button.disabled = false;
    showSearchResults();
  }, 650);
});

function showSearchResults() {
  const from = $("#fromInput").value.trim();
  const to = $("#toInput").value.trim();
  if (!from || !to) {
    showToast("Укажите города отправления и назначения");
    return;
  }
  saveSearchHistory(from, to);
  openModal(`
    <span class="eyebrow dark">Тестовые результаты поиска</span>
    <h2>${escapeHtml(from)} <span style="color:#c9a45c">→</span> ${escapeHtml(to)}</h2>
    <p style="color:#6d7480;font-size:12px;margin:-10px 0 16px">Демо-данные. Бронирование и оплата не выполняются.</p>
    ${flightResult("Somon Air", "SZ 204", "08:45", "11:20", "1 860 TJS", "Прямой", "12 кг")}
    ${flightResult("Turkish Airlines", "TK 245", "13:15", "16:55", "2 240 TJS", "Прямой", "20 кг")}
    ${flightResult("Uzbekistan Airways", "HY 481", "18:30", "22:05", "1 780 TJS", "1 пересадка", "20 кг")}
  `);
  $$(".flight-result .primary-btn").forEach((button) => button.addEventListener("click", () => openBooking(button.dataset.flight)));
  $$(".favorite-flight").forEach((button) => button.addEventListener("click", () => {
    toggleFavoriteFlight(button.dataset.flight);
    button.textContent = "♥";
  }));
  $$(".compare-flight").forEach((checkbox) => checkbox.addEventListener("change", () => openCompareIfReady()));
}

function flightResult(airline, number, depart, arrive, price, route, baggage) {
  return `<article class="flight-result">
    <div><strong>${airline}</strong><br><small>${number}</small></div>
    <div class="flight-time"><div><b>${depart}</b><br><small>DYU</small></div><span class="flight-line"></span><div><b>${arrive}</b><br><small>IST</small></div></div>
    <div class="flight-price"><b>${price}</b><small>${route} · багаж ${baggage}</small><br>
      <label class="compare-check"><input type="checkbox" class="compare-flight" value="${escapeHtml(airline)}|${escapeHtml(number)}|${escapeHtml(price)}"> Сравнить</label>
      <div class="flight-actions"><button class="secondary-btn favorite-flight" data-flight="${escapeHtml(airline)}|${escapeHtml(number)}|${escapeHtml(price)}" aria-label="В избранное">♡</button><button class="primary-btn" data-flight="${escapeHtml(airline)}|${escapeHtml(number)}|${escapeHtml(price)}">Выбрать</button></div>
    </div>
  </article>`;
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function openBooking(flightData) {
  const [airline, number, price] = flightData ? flightData.split("|") : ["Somon Air", "SZ 204", "1 860 TJS"];
  window.demoOrderSubmitted = false;
  const basePrice = Number(price.replace(/[^0-9]/g,"")) || 1860;
  window.currentDemoBooking = { airline, number, price:basePrice };
  openModal(`
    <span class="eyebrow dark">Оформление заказа</span>
    <h2 id="modalTitle">Данные пассажира</h2>
    <div class="summary-box"><div class="summary-row"><span>${airline} · ${number}</span><b>${price}</b></div></div>
    <form id="bookingForm">
      <div class="modal-grid">
        <label>Имя и фамилия<input name="name" required autocomplete="name" placeholder="Например: Фарид Каримов"></label>
        <label>Дата рождения<input name="birth" type="date" required></label>
        <label>Телефон<input name="phone" type="tel" required placeholder="+992 90 000-00-00"></label>
        <label>Email<input name="email" type="email" required autocomplete="email" placeholder="name@example.com"></label>
        <label>Дополнительный багаж<select name="baggage"><option value="0">Без дополнительного багажа</option><option value="250">+10 кг — 250 TJS</option><option value="450">+20 кг — 450 TJS</option></select></label>
        <label>Выбор места<select name="seat"><option value="0">Место не выбрано</option><option value="120">Стандартное место — 120 TJS</option><option value="350">Место с доп. пространством — 350 TJS</option></select></label>
      </div>
      <div class="summary-box"><div class="summary-row"><span>Билет</span><b>${price}</b></div><div class="summary-row"><span>Дополнительные опции</span><b id="optionsTotal">0 TJS</b></div><div class="summary-row"><span>Итого</span><b id="bookingTotal">${price}</b></div></div>
      <label>Промокод<input name="promo" id="bookingPromo" maxlength="20" placeholder="Например: WINTER20"></label>
      <label style="flex-direction:row;align-items:center"><input type="checkbox" required style="width:18px;height:18px"> Я принимаю правила возврата и согласен на обработку данных</label>
      <div class="modal-actions"><button type="button" class="secondary-btn" id="backResultsBtn">Назад</button><button type="submit" class="primary-btn">Перейти к оплате</button></div>
    </form>
  `);
  $("#backResultsBtn").addEventListener("click", showSearchResults);
  $("#bookingForm").addEventListener("change", updateBookingTotal);
  $("#bookingForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!event.target.checkValidity()) {
      event.target.reportValidity();
      return;
    }
    const formData = new FormData(event.target);
    window.currentDemoBooking.passenger = formData.get("name");
    window.currentDemoBooking.phone = formData.get("phone");
    window.currentDemoBooking.email = formData.get("email");
    const total = $("#bookingTotal").textContent;
    openPayment(total);
  });
}

function updateBookingTotal() {
  const baggage = Number($("#bookingForm [name='baggage']").value);
  const seat = Number($("#bookingForm [name='seat']").value);
  const promo = $("#bookingPromo")?.value.trim().toUpperCase();
  let discount = promo === "WINTER20" ? 20 : 0;
  const base = window.currentDemoBooking?.price || 1860;
  $("#optionsTotal").textContent = `${baggage + seat} TJS`;
  const total = Math.round((base + baggage + seat) * (1 - discount / 100));
  $("#bookingTotal").textContent = `${total} TJS`;
}

function openPayment(basePrice) {
  openModal(`
    <span class="eyebrow dark">Безопасная оплата · Демонстрация</span>
    <h2 id="modalTitle">Подтверждение заказа</h2>
    <div class="summary-box"><div class="summary-row"><span>Итого к оплате</span><b>${basePrice}</b></div></div>
    <p style="font-size:12px;color:#6d7480">В тестовом режиме платёж не списывается и данные карты не запрашиваются.</p>
    <div class="modal-grid">
      <label>Способ оплаты<select id="paymentMethod"><option>Visa / Mastercard</option><option>DC Visa</option><option>Alif Mobi</option><option>Paying demo</option></select></label>
      <label>Email для подтверждения<input type="email" id="paymentEmail" required placeholder="name@example.com"></label>
    </div>
    <div class="modal-actions"><button class="secondary-btn" id="paymentBack">Назад</button><button class="primary-btn" id="confirmDemo">Подтвердить демо-заказ</button></div>
  `);
  $("#paymentBack").addEventListener("click", () => openBooking());
  $("#confirmDemo").addEventListener("click", confirmDemoOrder);
}

function confirmDemoOrder() {
  const email = $("#paymentEmail");
  if (email && !email.checkValidity()) {
    email.reportValidity();
    return;
  }
  if (window.demoOrderSubmitted) {
    showToast("Повторное оформление заблокировано");
    return;
  }
  window.demoOrderSubmitted = true;
  const orderNumber = `AVIA-${String(Date.now()).slice(-7)}`;
  const existingOrders = getStored("aviakassa_orders", []);
  const duplicate = existingOrders.find((order) => order.email === email.value.trim() && order.pendingPayment);
  if (duplicate) {
    showToast(`Заказ уже оформляется: ${duplicate.number}`);
    return;
  }
  const now = new Date().toISOString();
  const order = {
    number:orderNumber,
    email:window.currentDemoBooking?.email || email.value.trim(),
    phone:window.currentDemoBooking?.phone || "",
    status:"Демо: ожидает подтверждения",
    payment:"Тестовый режим",
    flight:window.currentDemoBooking?.airline || "Somon Air",
    route:`${$("#fromInput")?.value || "Душанбе"} → ${$("#toInput")?.value || "Стамбул"}`,
    total:$("#paymentEmail")?.closest(".modal")?.querySelector(".summary-row b")?.textContent || "Не указано",
    createdAt:now,
    history:[{status:"Заказ создан",time:now}]
  };
  existingOrders.unshift(order);
  setStored("aviakassa_orders", existingOrders);
  setStored("aviakassa_last_order", orderNumber);
  openModal(`
    <div style="text-align:center;padding:14px 10px">
      <div style="width:68px;height:68px;border-radius:50%;background:#071d3a;color:#dfc17a;display:grid;place-items:center;font-size:32px;margin:0 auto 16px">✓</div>
      <span class="eyebrow dark">Демо-бронирование создано</span>
      <h2 id="modalTitle" style="padding:0;margin:8px 0">Спасибо за заказ!</h2>
      <p style="color:#6d7480;font-size:12px">Номер заказа: <b style="color:#071d3a">${orderNumber}</b></p>
      <p style="color:#6d7480;font-size:12px">Реального билета, оплаты и отправки подтверждения не было.</p>
      <div class="modal-actions" style="justify-content:center"><button class="secondary-btn" id="printOrder">Распечатать</button><button class="primary-btn" id="doneOrder">Готово</button></div>
    </div>
  `);
  $("#printOrder").addEventListener("click", () => window.print());
  $("#doneOrder").addEventListener("click", closeModal);
  localStorage.setItem("aviakassa_last_order", orderNumber);
}

$$(".destination-card").forEach((card) => card.addEventListener("click", () => {
  $("#toInput").value = card.dataset.city;
  $("#flights").scrollIntoView({ behavior:"smooth" });
  showToast(`Направление «${card.dataset.city}» выбрано`);
}));

$$(".heart-btn").forEach((button) => button.addEventListener("click", (event) => {
  event.stopPropagation();
  const active = button.textContent === "♥";
  button.textContent = active ? "♡" : "♥";
  showToast(active ? "Удалено из избранного" : "Добавлено в избранное");
}));

$("#accountBtn").addEventListener("click", openAccount);
function openAccount() {
  openModal(`
    <span class="eyebrow dark">Личный кабинет</span><h2 id="modalTitle">Вход или регистрация</h2>
    <form id="accountForm" class="modal-grid full">
      <label>Телефон или Email<input required autocomplete="username" placeholder="+992 или name@example.com"></label>
      <label>Пароль<input type="password" required minlength="6" autocomplete="current-password" placeholder="Минимум 6 символов"></label>
      <div class="modal-actions"><button type="button" class="secondary-btn" id="registerTab">Регистрация</button><button type="submit" class="primary-btn">Войти</button></div>
    </form>
  `);
  $("#accountForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const inputs = event.target.querySelectorAll("input");
    const username = inputs[0].value.trim();
    const password = inputs[1].value;
    let passwordHash = "";
    try {
      if (window.crypto?.subtle) {
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
        passwordHash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2,"0")).join("").slice(0,16);
      }
    } catch {
      passwordHash = "";
    }
    setStored("aviakassa_demo_session", { username, passwordHash, authenticated:true });
    closeModal();
    showToast("Демо-вход выполнен. Пароль не сохранён.");
  });
  $("#registerTab").addEventListener("click", () => showToast("Форма регистрации доступна в демо-режиме"));
}

$("#ordersFooterBtn").addEventListener("click", openOrders);
function openOrders() {
  openModal(`
    <span class="eyebrow dark">Мои заказы</span><h2 id="modalTitle">Найти бронирование</h2>
    <form id="orderLookup" class="modal-grid full">
      <label>Номер заказа<input id="lookupNumber" required placeholder="AVIA-0000000"></label>
      <label>Email или телефон<input id="lookupContact" required placeholder="Контактные данные"></label>
      <div class="modal-actions"><button type="submit" class="primary-btn">Найти заказ</button></div>
    </form>
  `);
  $("#orderLookup").addEventListener("submit", (event) => {
    event.preventDefault();
    const number = $("#lookupNumber").value.trim();
    const contact = $("#lookupContact").value.trim();
    const saved = getStored("aviakassa_orders", []).find((order) => order.number === number);
    if (saved && contact && saved.email && saved.email !== contact) {
      showToast("Контактные данные не совпадают");
      return;
    }
    openModal(`
      <span class="eyebrow dark">Результат поиска</span><h2 id="modalTitle">Заказ ${escapeHtml(number)}</h2>
      <div class="summary-box"><div class="summary-row"><span>Статус бронирования</span><b>Демо: подтвержден</b></div><div class="summary-row"><span>Оплата</span><b>Тестовый режим</b></div><div class="summary-row"><span>Маршрут</span><b>Душанбе → Стамбул</b></div></div>
      <div class="modal-actions"><button class="secondary-btn" id="cancelOrder">Запросить отмену</button><button class="primary-btn" id="supportOrder">Связаться с поддержкой</button></div>
    `);
    $("#cancelOrder").addEventListener("click", () => showToast("Запрос отмены отправлен в демо-системе"));
    $("#supportOrder").addEventListener("click", openSupport);
  });
}

$("#hotelSearchBtn").addEventListener("click", () => openModal(`
  <span class="eyebrow dark">Поиск отелей</span><h2 id="modalTitle">Найти проживание</h2>
  <form id="hotelForm" class="modal-grid">
    <label>Город или отель<input required value="Стамбул"></label><label>Заезд<input type="date" required></label><label>Выезд<input type="date" required></label><label>Гости<select><option>2 взрослых</option><option>1 взрослый</option><option>Семья</option></select></label>
    <div class="modal-actions" style="grid-column:1/3"><button type="submit" class="primary-btn">Показать отели</button></div>
  </form>
`));
document.addEventListener("submit", (event) => {
  if (event.target.id === "hotelForm") { event.preventDefault(); closeModal(); showToast("Демо-поиск отелей выполнен"); }
});

$$(".service-card").forEach((button) => button.addEventListener("click", () => openService(button.dataset.service)));
function openService(service) {
  openModal(`
    <span class="eyebrow dark">Дополнительная услуга</span><h2 id="modalTitle">${escapeHtml(service)}</h2>
    <form id="serviceForm" class="modal-grid">
      <label>Город или аэропорт<input required placeholder="Например: Душанбе"></label><label>Дата и время<input type="datetime-local" required></label><label>Контактный телефон<input type="tel" required placeholder="+992"></label><label>Email<input type="email" required placeholder="name@example.com"></label>
      <div class="modal-actions" style="grid-column:1/3"><button type="submit" class="primary-btn">Оставить запрос</button></div>
    </form>
  `);
  $("#serviceForm").addEventListener("submit", (event) => { event.preventDefault(); closeModal(); showToast("Запрос сохранён в демонстрационном режиме"); });
}

$$("[data-promo]").forEach((button) => button.addEventListener("click", () => {
  openModal(`
    <span class="eyebrow dark">Акция</span><h2 id="modalTitle">Промокод ${escapeHtml(button.dataset.promo)}</h2>
    <p style="font-size:13px;line-height:1.7">Примените промокод при демонстрационном оформлении заказа. Реальная скидка будет доступна только после подключения тарифов партнёров.</p>
    <div class="summary-box"><div class="summary-row"><span>Промокод</span><b>${escapeHtml(button.dataset.promo)}</b></div></div>
    <div class="modal-actions"><button class="secondary-btn" id="copyPromo">Скопировать</button><button class="primary-btn" id="usePromo">Найти билеты</button></div>
  `);
  $("#copyPromo").addEventListener("click", async () => { try { await navigator.clipboard.writeText(button.dataset.promo); showToast("Промокод скопирован"); } catch { showToast(`Промокод: ${button.dataset.promo}`); } });
  $("#usePromo").addEventListener("click", () => { closeModal(); $("#flights").scrollIntoView({ behavior:"smooth" }); });
}));

function openSupport() {
  openModal(`
    <span class="eyebrow dark">Мы готовы помочь</span><h2 id="modalTitle">Поддержка 24/7</h2>
    <div class="modal-grid">
      <a class="service-card" href="tel:+992000000000" style="text-decoration:none"><span class="service-icon">☎</span><b>Позвонить</b><small>+992 00 000 0000</small><i>→</i></a>
      <button class="service-card" id="telegramSupport"><span class="service-icon">T</span><b>Telegram</b><small>Открыть чат</small><i>→</i></button>
      <button class="service-card" id="whatsappSupport"><span class="service-icon">W</span><b>WhatsApp</b><small>Написать менеджеру</small><i>→</i></button>
      <button class="service-card" id="emailSupport"><span class="service-icon">@</span><b>Email</b><small>hello@aviakassa.tj</small><i>→</i></button>
    </div>
  `);
  ["telegramSupport","whatsappSupport","emailSupport"].forEach((id) => $(`#${id}`)?.addEventListener("click", () => showToast("Связь будет доступна после подключения канала поддержки")));
}
$("#chatFab").addEventListener("click", openSupport);
$("#supportBtn").addEventListener("click", openSupport);
$("#contactBtn").addEventListener("click", openSupport);
$("#allPromotionsBtn").addEventListener("click", () => openModal(`
  <span class="eyebrow dark">Акции AVIАКАССА.TJ</span><h2 id="modalTitle">Действующие предложения</h2>
  <div class="summary-box"><div class="summary-row"><b>WINTER20</b><span>Скидка 20% на рейсы в Европу · до 31.12</span></div><div class="summary-row"><b>FAMILY</b><span>Семейное предложение · до 15.01</span></div><div class="summary-row"><b>CASHBACK</b><span>До 5% бонусами · постоянно</span></div></div>
`));

function openInfo(title, text) {
  openModal(`<span class="eyebrow dark">Информация</span><h2 id="modalTitle">${escapeHtml(title)}</h2><p style="font-size:13px;line-height:1.8;color:#6d7480">${text}</p><div class="modal-actions"><button class="primary-btn" id="infoClose">Понятно</button></div>`);
  $("#infoClose").addEventListener("click", closeModal);
}
$("#faqBtn").addEventListener("click", () => openInfo("Частые вопросы", "Как оформить билет? Найдите рейс и заполните данные пассажира. Как изменить бронирование? Обратитесь в поддержку с номером заказа. Сейчас все бронирования находятся в тестовом режиме."));
$("#refundBtn").addEventListener("click", () => openInfo("Возврат и обмен", "Условия зависят от тарифа авиакомпании. Перед покупкой проверьте тариф, сборы и сроки. Запросы на возврат и обмен можно отправить через раздел «Мои заказы»."));
$("#paymentBtn").addEventListener("click", () => openInfo("Способы оплаты", "Планируется поддержка Visa, Mastercard, DC Visa и платёжных систем Таджикистана. Данные банковских карт не хранятся на сайте."));

$("#languageBtn").addEventListener("click", () => openModal(`
  <span class="eyebrow dark">Язык интерфейса</span><h2 id="modalTitle">Выберите язык</h2>
  <div class="modal-grid">
    <button class="secondary-btn lang-choice" data-lang="Русский">Русский</button><button class="secondary-btn lang-choice" data-lang="Тоҷикӣ">Тоҷикӣ</button><button class="secondary-btn lang-choice" data-lang="English">English</button>
  </div>
`));
document.addEventListener("click", (event) => {
  if (event.target.classList.contains("lang-choice")) {
    $("#languageBtn span").textContent = event.target.dataset.lang === "Русский" ? "RU" : event.target.dataset.lang === "Тоҷикӣ" ? "TJ" : "EN";
    closeModal(); showToast(`Выбран язык: ${event.target.dataset.lang}`);
  }
});
$("#currencyBtn").addEventListener("click", () => openModal(`
  <span class="eyebrow dark">Валюта</span><h2 id="modalTitle">Выберите валюту</h2>
  <div class="modal-grid"><button class="secondary-btn currency-choice" data-currency="TJS">TJS</button><button class="secondary-btn currency-choice" data-currency="USD">USD</button><button class="secondary-btn currency-choice" data-currency="EUR">EUR</button></div>
`));
document.addEventListener("click", (event) => {
  if (event.target.classList.contains("currency-choice")) {
    $("#currencyBtn span").textContent = event.target.dataset.currency;
    closeModal(); showToast(`Валюта: ${event.target.dataset.currency}`);
  }
});
$("#favoritesBtn").addEventListener("click", () => {
  const favorites = getStored("aviakassa_flight_favorites", []);
  openModal(`
    <span class="eyebrow dark">Избранное</span><h2 id="modalTitle">Сохранённые рейсы</h2>
    ${favorites.length ? favorites.map((item) => {
      const [airline, number, price] = item.split("|");
      return `<div class="order-card"><div class="order-card__top"><b>${escapeHtml(airline)} · ${escapeHtml(number)}</b><b>${escapeHtml(price)}</b></div></div>`;
    }).join("") : `<div class="summary-box">Избранные рейсы пока не сохранены.</div>`}
  `);
});

function getStored(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}
function setStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    showToast("Не удалось сохранить данные в браузере");
  }
}
function saveSearchHistory(from, to) {
  const history = getStored("aviakassa_search_history", []);
  const item = { from, to, date:departureDate.value, time:new Date().toISOString() };
  setStored("aviakassa_search_history", [item, ...history.filter((entry) => entry.from !== from || entry.to !== to)].slice(0,10));
}
function toggleFavoriteFlight(data) {
  const favorites = getStored("aviakassa_flight_favorites", []);
  const exists = favorites.includes(data);
  setStored("aviakassa_flight_favorites", exists ? favorites.filter((item) => item !== data) : [data, ...favorites]);
  showToast(exists ? "Рейс удалён из избранного" : "Рейс добавлен в избранное");
}
function openCompareIfReady() {
  const selected = $$(".compare-flight:checked").map((item) => item.value);
  if (selected.length < 2) return;
  openModal(`
    <span class="eyebrow dark">Сравнение рейсов</span><h2 id="modalTitle">Выбранные варианты</h2>
    <div class="summary-box">${selected.slice(0,3).map((item) => {
      const [airline, number, price] = item.split("|");
      return `<div class="summary-row"><b>${escapeHtml(airline)} · ${escapeHtml(number)}</b><span>${escapeHtml(price)}</span></div>`;
    }).join("")}</div>
    <div class="modal-actions"><button class="secondary-btn" id="clearCompare">Очистить</button><button class="primary-btn" id="compareClose">Закрыть</button></div>
  `);
  $("#clearCompare").addEventListener("click", () => {
    $$(".compare-flight").forEach((item) => item.checked = false);
    closeModal();
  });
  $("#compareClose").addEventListener("click", closeModal);
}

$("#historyBtn").addEventListener("click", () => {
  const history = getStored("aviakassa_search_history", []);
  openModal(`
    <span class="eyebrow dark">История поиска</span><h2 id="modalTitle">Недавние маршруты</h2>
    ${history.length ? history.map((item) => `<button class="order-card history-route" data-from="${escapeHtml(item.from)}" data-to="${escapeHtml(item.to)}" style="width:100%;text-align:left"><div class="order-card__top"><b>${escapeHtml(item.from)} → ${escapeHtml(item.to)}</b><span>${new Date(item.time).toLocaleDateString("ru-RU")}</span></div></button>`).join("") : `<div class="summary-box">История поиска пока пуста.</div>`}
  `);
  $$(".history-route").forEach((button) => button.addEventListener("click", () => {
    $("#fromInput").value = button.dataset.from;
    $("#toInput").value = button.dataset.to;
    closeModal();
    showSearchResults();
  }));
});

$("#calendarBtn").addEventListener("click", () => {
  const days = ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
  openModal(`
    <span class="eyebrow dark">Календарь выгодных дат</span><h2 id="modalTitle">Демонстрационные цены</h2>
    <p style="color:#6d7480;font-size:12px">Зелёная рамка показывает условно выгодную дату в тестовом календаре.</p>
    <div class="calendar-grid">${days.map((day) => `<div class="calendar-day"><b>${day}</b></div>`).join("")}${Array.from({length:28}, (_, index) => {
      const day = index + 1;
      const good = [3,9,14,21,27].includes(day);
      return `<button class="calendar-day ${good ? "good" : ""}" data-day="${day}"><b>${day}</b><small>${good ? "выгодно" : "от 1 980"}</small></button>`;
    }).join("")}</div>
  `);
  $$(".calendar-day[data-day]").forEach((button) => button.addEventListener("click", () => {
    closeModal();
    showToast(`Для демонстрации выбрана дата ${button.dataset.day}`);
  }));
});

$("#priceAlertBtn").addEventListener("click", () => openModal(`
  <span class="eyebrow dark">Уведомления</span><h2 id="modalTitle">Снизить цену</h2>
  <form id="alertForm" class="modal-grid full">
    <label>Маршрут<input id="alertRoute" required value="${escapeHtml($("#fromInput").value)} — ${escapeHtml($("#toInput").value)}"></label>
    <label>Email для уведомления<input id="alertEmail" type="email" required placeholder="name@example.com"></label>
    <div class="modal-actions"><button type="submit" class="primary-btn">Создать уведомление</button></div>
  </form>
`));
document.addEventListener("submit", (event) => {
  if (event.target.id === "alertForm") {
    event.preventDefault();
    closeModal();
    showToast("Уведомление создано в демо-системе");
  }
});

function openMyBookings() {
  const orders = getStored("aviakassa_orders", []);
  openModal(`
    <span class="eyebrow dark">Мои бронирования</span><h2 id="modalTitle">История заказов</h2>
    ${orders.length ? orders.map((order) => `<article class="order-card"><div class="order-card__top"><b>${escapeHtml(order.number)}</b><span class="order-status">${escapeHtml(order.status)}</span></div><p style="font-size:11px;color:#6d7480">${escapeHtml(order.route)}</p><div class="summary-row"><span>${escapeHtml(order.createdAt ? new Date(order.createdAt).toLocaleString("ru-RU") : "")}</span><b>${escapeHtml(order.total)}</b></div><div class="modal-actions"><button class="secondary-btn repeat-order" data-number="${escapeHtml(order.number)}">Повторить</button><button class="primary-btn details-order" data-number="${escapeHtml(order.number)}">Подробнее</button></div></article>`).join("") : `<div class="summary-box">Сохранённых демо-заказов нет.</div>`}
  `);
  $$(".details-order").forEach((button) => button.addEventListener("click", () => openOrderDetails(button.dataset.number)));
  $$(".repeat-order").forEach((button) => button.addEventListener("click", () => {
    closeModal();
    openBooking("Somon Air|SZ 204|1 860 TJS");
  }));
}
$("#myBookingsBtn").addEventListener("click", openMyBookings);

function openOrderDetails(number) {
  const order = getStored("aviakassa_orders", []).find((item) => item.number === number);
  if (!order) return;
  openModal(`
    <span class="eyebrow dark">Детали заказа</span><h2 id="modalTitle">${escapeHtml(order.number)}</h2>
    <div class="summary-box"><div class="summary-row"><span>Маршрут</span><b>${escapeHtml(order.route)}</b></div><div class="summary-row"><span>Статус</span><b>${escapeHtml(order.status)}</b></div><div class="summary-row"><span>Оплата</span><b>${escapeHtml(order.payment)}</b></div><div class="summary-row"><span>Стоимость</span><b>${escapeHtml(order.total)}</b></div></div>
    <h3 style="font-size:13px;color:#071d3a">История изменений</h3>
    ${(order.history || []).map((entry) => `<div class="summary-row"><span>${escapeHtml(entry.status)}</span><small>${new Date(entry.time).toLocaleString("ru-RU")}</small></div>`).join("")}
    <div class="modal-actions"><button class="secondary-btn" id="refundRequest">Запросить возврат</button><button class="primary-btn" id="printConfirmation">Скачать / печать PDF</button></div>
  `);
  $("#refundRequest").addEventListener("click", () => showToast("Запрос на возврат сохранён в демо-системе"));
  $("#printConfirmation").addEventListener("click", () => window.print());
}

$("#newsletterForm").addEventListener("submit", (event) => {
  event.preventDefault();
  setStored("aviakassa_newsletter", $("#newsletterEmail").value.trim());
  event.target.reset();
  showToast("Вы подписаны на демо-рассылку");
});

$$("[data-guide]").forEach((button) => button.addEventListener("click", () => openInfo(button.dataset.guide,
  button.dataset.guide === "Часто задаваемые вопросы"
    ? "Здесь собраны ответы об оформлении билетов, багажных правилах, возврате и оплате."
    : "Раздел содержит общие советы. Актуальные правила перевозчика и визовые требования следует проверять перед поездкой."
)));
$("#allHelpBtn").addEventListener("click", () => openInfo("Раздел помощи", "Подготовьте документы, проверьте правила багажа, сохраните номер заказа и следите за уведомлениями об изменении рейса."));
$("#partnersBtn").addEventListener("click", () => { closeModal(); $("#partners").scrollIntoView({behavior:"smooth"}); });

$("#privacyBtn").addEventListener("click", () => openInfo("Политика конфиденциальности", "Демо-сайт хранит только технические данные в localStorage браузера. Данные банковских карт не запрашиваются и не сохраняются."));
$("#termsBtn").addEventListener("click", () => openInfo("Условия использования", "Это демонстрационная версия туристической платформы. Результаты поиска, бронирования и оплаты являются тестовыми."));

function openAdmin() {
  openModal(`
    <span class="eyebrow dark">Защищённая зона · Демо-доступ</span><h2 id="modalTitle">Административная панель</h2>
    <form id="adminLogin" class="modal-grid full">
      <label>Логин администратора<input autocomplete="username" required placeholder="Демо: admin"></label>
      <label>Пароль<input type="password" autocomplete="current-password" required minlength="6"></label>
      <div class="modal-actions"><button type="submit" class="primary-btn">Войти</button></div>
    </form>
  `);
  $("#adminLogin").addEventListener("submit", (event) => {
    event.preventDefault();
    openAdminDashboard();
  });
}
function openAdminDashboard() {
  const orders = getStored("aviakassa_orders", []);
  openModal(`
    <span class="eyebrow dark">Администратор · Демонстрационный режим</span><h2 id="modalTitle">Панель управления</h2>
    <div class="stats-grid">
      <article class="stat-card"><small>Заказы</small><b>${orders.length}</b></article>
      <article class="stat-card"><small>Пользователи</small><b>—</b></article>
      <article class="stat-card"><small>Подтверждено</small><b>0</b></article>
      <article class="stat-card"><small>Доход</small><b>0 TJS</b></article>
    </div>
    <div class="modal-grid" style="margin-top:12px">
      <button class="secondary-btn" data-admin-action="orders">Управление заказами</button>
      <button class="secondary-btn" data-admin-action="promos">Акции и промокоды</button>
      <button class="secondary-btn" data-admin-action="content">Управление контентом</button>
      <button class="secondary-btn" data-admin-action="requests">Обращения клиентов</button>
      <button class="secondary-btn" data-admin-action="users">Пользователи</button>
      <button class="secondary-btn" data-admin-action="log">Журнал действий</button>
    </div>
  `);
  $$("[data-admin-action]").forEach((button) => button.addEventListener("click", () => openInfo("Раздел администрирования", `${button.textContent}: функция готова к подключению к серверной базе данных и роли администратора.`)));
}
$("#adminBtn").addEventListener("click", openAdmin);

document.addEventListener("click", (event) => {
  if (event.target.classList.contains("lang-choice")) {
    setStored("aviakassa_language", event.target.dataset.lang);
  }
  if (event.target.classList.contains("currency-choice")) {
    setStored("aviakassa_currency", event.target.dataset.currency);
  }
});

const savedLanguage = getStored("aviakassa_language", "Русский");
const savedCurrency = getStored("aviakassa_currency", "TJS");
if ($("#languageBtn")) $("#languageBtn span").textContent = savedLanguage === "Русский" ? "RU" : savedLanguage === "Тоҷикӣ" ? "TJ" : "EN";
if ($("#currencyBtn")) $("#currencyBtn span").textContent = savedCurrency;

$$(".faq-question").forEach((button) => button.addEventListener("click", () => {
  const answer = button.nextElementSibling;
  const open = answer.classList.toggle("open");
  button.setAttribute("aria-expanded", String(open));
  button.querySelector("span").textContent = open ? "−" : "+";
}));

const travelInfo = {
  baggage:"Включённый багаж зависит от тарифа и авиакомпании. Точные нормы ручной клади и зарегистрированного багажа показываются перед оплатой.",
  entry:"Перед поездкой проверьте действительность паспорта, визовые требования и правила въезда в выбранную страну. Информация зависит от гражданства.",
  insurance:"Страховка путешественника может включать медицинскую помощь, задержку рейса и потерю багажа. Условия зависят от программы.",
  transfer:"Выберите аэропорт, время прилёта и место назначения. Водитель встречает пассажира в указанном терминале.",
  hotels:"Подбор отеля доступен по городу, датам заезда и количеству гостей.",
  routes:"Популярные направления: Стамбул, Дубай, Москва, Ташкент, Бишкек и Алматы."
};
$$("[data-travel-info]").forEach((button) => button.addEventListener("click", () => openInfo(button.querySelector("b").textContent, travelInfo[button.dataset.travelInfo])));

$("#contactForm")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  const requestNumber = `SUP-${String(Date.now()).slice(-7)}`;
  const requests = getStored("aviakassa_support_requests", []);
  setStored("aviakassa_support_requests", [{number:requestNumber, data:Object.fromEntries(new FormData(form)), time:new Date().toISOString()}, ...requests].slice(0,20));
  form.reset();
  showToast(`Обращение отправлено: ${requestNumber}`);
});

const chatPanel = $("#chatPanel");
$("#chatFab").addEventListener("click", () => {
  chatPanel.hidden = false;
  $("#chatClose").focus();
});
$("#chatClose").addEventListener("click", () => chatPanel.hidden = true);
const chatAnswers = {
  search:"Выберите города отправления и назначения, даты и пассажиров. Нажмите «Найти билеты».",
  order:"Выберите рейс, заполните данные пассажира, проверьте итог и подтвердите демо-заказ.",
  cancel:"Отмену можно запросить в «Мои бронирования» из страницы деталей заказа.",
  faq:"Частые вопросы собраны в разделе FAQ ниже на странице."
};
$$("[data-chat]").forEach((button) => button.addEventListener("click", () => {
  const messages = $("#chatMessages");
  messages.insertAdjacentHTML("beforeend", `<div class="chat-message user">${escapeHtml(button.textContent)}</div>`);
  messages.insertAdjacentHTML("beforeend", `<div class="chat-message">${escapeHtml(chatAnswers[button.dataset.chat])}</div>`);
  messages.scrollTop = messages.scrollHeight;
}));

const backTop = $("#backTop");
window.addEventListener("scroll", () => backTop.classList.toggle("show", window.scrollY > 700), {passive:true});
backTop.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));

window.addEventListener("online", () => showToast("Соединение восстановлено"));
window.addEventListener("offline", () => showToast("Нет подключения к сети"));