# PrompterMind — лендинг AI-курсу для підлітків

**Демо:** https://veronikameln-prog.github.io/promptermind-new/ · [сторінка інтенсиву](https://veronikameln-prog.github.io/promptermind-new/intensive.html)<br>
**Бекенд:** [promptermind-api](https://github.com/veronikameln-prog/promptermind-api) · [документація API (Swagger)](https://promptermind-api.onrender.com/api/docs/) · [адмінка в демо-режимі](https://veronikameln-prog.github.io/promptermind-new/admin.html?demo)

Адаптивний лендинг вигаданої онлайн-школи штучного інтелекту для підлітків 13–17 років і окрема сторінка одноденного офлайн-інтенсиву у Львові. Форми працюють по-справжньому: заявки й реєстрації йдуть на власний бекенд, зберігаються в PostgreSQL, а переглядати їх можна в адмінці. Pet-проєкт для портфоліо: дизайн, верстка, фронтенд і бекенд — мої, без фреймворків і конструкторів на фронтенді.

> *EN: A responsive landing page for a fictional AI school for teens (Ukrainian UI) with a real backend. Vanilla JS with ES modules, a small custom store, pure domain logic, Tailwind CSS build, WCAG AA contrast, works from 320 px. Forms post to my own Node.js + Express + PostgreSQL API (validation, rate limiting, Telegram notifications), and a password-protected admin page lists leads and event registrations.*

![Перший екран на десктопі](docs/screenshots/desktop.jpg)

<p>
  <img src="docs/screenshots/mobile.jpg" alt="Перший екран на телефоні" width="260">
  &nbsp;
  <img src="docs/screenshots/intensive.jpg" alt="Сторінка інтенсиву зі зворотним відліком" width="520">
</p>

## Що можна спробувати на сайті

- **Калькулятор вартості** — вибір модулів, темп навчання, кількість учнів, додаткові опції, знижка для кількох учнів і промокоди (`START10`, `FRIEND15`, `DUO20`, `MINUS500`). Сума й тривалість перераховуються одразу.
- **Планувальник навчання** — степери з межами значень; на телефоні внизу екрана плаває панель із сумою й кнопкою заявки.
- **Форми заявки** — валідація на льоту (ім'я, телефон `+380…`, email, Telegram), автовиправлення номера, лічильник символів, доступні повідомлення про помилки. Заявки надсилаються на власний бекенд ([promptermind-api](https://github.com/veronikameln-prog/promptermind-api)): сервер перевіряє дані ще раз, зберігає в PostgreSQL і надсилає сповіщення в Telegram.
- **Реєстрація на інтенсив** — лічильник вільних місць береться з сервера; коли місця закінчуються, форма закривається, а коли подія починається — ще й усі кнопки «Зареєструватися» стають неактивними. Один контакт — одна реєстрація (перевіряє сервер).
- **Сторінка інтенсиву** — зворотний відлік до події (з окремими станами «триває» і «відбувся»), прогноз погоди на день події з резервним джерелом, вбудовані Google Maps, Google Calendar і YouTube (через `youtube-nocookie`).
- **Анімований перший екран** — ілюстрація зібрана з окремих шарів (робот, кільце, картки), рух лише через `transform`/`opacity`.

- **Сторінка [«Конфіденційність і умови»](https://veronikameln-prog.github.io/promptermind-new/legal.html)** — чесно описано, які дані збирають форми, де вони зберігаються і як їх видалити.

## Як фронтенд працює з бекендом

```
форма на сайті ──► src/js/services/api.js ──► promptermind-api (Render) ──► PostgreSQL (Neon)
                   таймаут, повідомлення         перевірка даних (Zod),          │
                   «сервер прокидається»         ліміт запитів, антиспам         └─► сповіщення в Telegram

admin.html ──► вхід за паролем ──► токен (8 год) ──► заявки, статуси, реєстрації
```

- Сервер перевіряє все повторно — валідація на фронтенді лише для зручності.
- Безкоштовний сервер на Render «засинає»: якщо відповідь затримується, форма пише, що сервер прокидається, а не зависає мовчки.
- **Демо-вхід в адмінку** ([admin.html?demo](https://veronikameln-prog.github.io/promptermind-new/admin.html?demo)) — без пароля, лише перегляд: сервер видає токен з роллю `demo`, знеособлює імена, email, телефони й тексти заявок і відповідає 403 на будь-яку зміну.
- Адмінка — окрема сторінка без посилань із сайту й `noindex`. Без правильного пароля API не віддає жодних даних; токен зберігається лише до закриття вкладки, після 5 невдалих спроб вхід блокується на 15 хвилин.

<p>
  <img src="docs/screenshots/registration.jpg" alt="Форма реєстрації на інтенсив із лічильником вільних місць" width="420">
  &nbsp;
  <img src="docs/screenshots/admin.jpg" alt="Адмінка: список заявок зі статусами й фільтрами" width="420">
</p>

## Технічні рішення

| Що | Як |
|---|---|
| Без фреймворків | Нативні ES-модулі, кожна сторінка — точка входу зі списком компонентів |
| Стан | Власний мінімальний store (`subscribe` / actions): калькулятор, планувальник і вікно заявки не знають одне про одного й спілкуються лише через стан |
| Бізнес-логіка | Чисті функції без DOM у `src/js/domain/` (ціни, промокоди, валідація, відлік) — їх легко тестувати окремо |
| Стилі | Tailwind CSS (CLI, лише використані класи) + власні стилі за секціями; порядок `@import` = порядок каскаду |
| Мережа | Один клієнт API (`services/api.js`): таймаут, зрозумілі помилки українською, підказка про «сплячий» сервер. Погода: Open-Meteo, а якщо він недоступний — MET Norway |
| Доступність | Контраст тексту за WCAG AA, семантична розмітка й ARIA, керування з клавіатури, `prefers-reduced-motion` вимикає анімації |
| Адаптивність | Від 320 px; окремий мобільний перший екран, десктоп не змінюється |
| Швидкість | Першочергове завантаження шарів hero (`preload`), легші картинки для телефона, `content-visibility` для нижніх секцій, без примусових перерахунків розкладки під час старту |
| SEO / прев'ю | `description`, `canonical`, Open Graph і Twitter Card з картинкою 1200×630 |

### Потік даних
```
клік / введення ─► component ─► action (store/course-store.js) ─► новий стан
                                                                   │
            component.render(state) ◄── subscribe ◄────────────────┘
                     │
                     └─► selectPlan(state) → domain/pricing.js (чисті функції)
```

## Структура
```
index.html, intensive.html   розмітка сторінок (без інлайн-скриптів і стилів)
admin.html                   адмінка: заявки й реєстрації (дані — лише після входу)
legal.html                   конфіденційність, умови, cookies
404.html                     сторінка «не знайдено» (GitHub Pages віддає її для будь-якої зайвої адреси)
assets/                      зображення, логотип, картинка для прев'ю посилань
css/main.css                 ЗІБРАНИЙ CSS (не редагувати вручну — npm run build:css)
docs/screenshots/            скриншоти для README
src/
  styles/                    вихідні стилі: base, layout, components, sections, utilities, pages
  js/
    core/                    store, DOM-помічники, запуск компонентів
    domain/                  чиста логіка: каталог і ціни, план навчання, валідація, відлік
    services/                робота з мережею: власний API, API погоди
    store/                   стан «кошика» курсу
    components/              UI-компоненти: читають DOM, викликають дії стору, перемальовують
      admin/                 частини адмінки: сесія, вхід, заявки, реєстрації, підписи
    pages/                   точки входу сторінок
    utils/                   форматування (гривні, відмінювання)
tests/                       юніт-тести чистої логіки (node:test, без залежностей)
scripts/check-imports.mjs    перевірка, що всі import і скрипти сторінок існують
```

## Запуск локально
ES-модулі не працюють при відкритті файлу напряму (`file://`), потрібен локальний сервер:
```
git clone https://github.com/veronikameln-prog/promptermind-new.git
cd promptermind-new
npx serve .
```

Стилі:
```
npm install
npm run build:css   # одноразове збирання src/styles → css/main.css
npm run watch:css   # перезбирання при змінах
npm test            # юніт-тести: ціни й промокоди, валідація, форматування, підписи адмінки
npm run check       # усі import вказують на наявні файли й експорти
```

Сайт, відкритий на `localhost`, сам звертається до локального API (`http://localhost:3000/api`), на будь-якому іншому домені — до робочого сервера. Як запустити API локально — у [README бекенду](https://github.com/veronikameln-prog/promptermind-api#readme).

## Деплой
- **Сайт** — GitHub Pages з гілки `main`. Після зміни CSS чи JS оновлюю мітку версії `?v=…` у HTML, щоб браузери не брали старі файли з кешу.
- **Перевірки** — GitHub Actions (`.github/workflows/ci.yml`) на кожен push і PR: тести, імпорти, чи зібраний CSS.
- **API** — Render (автодеплой після push), база — PostgreSQL на Neon; кожен push перевіряють тести в GitHub Actions.

## Що далі
- ~~Юніт-тести для `src/js/domain/` (розрахунок ціни й промокоди)~~ — готово, `npm test`
- E2E-тести форм (Playwright): заявка, пробний урок, реєстрація на інтенсив
- ~~Бекенд для заявок: збереження, перевірка промокодів на сервері, сповіщення~~ — готово, див. [promptermind-api](https://github.com/veronikameln-prog/promptermind-api)

## Автор
**Вероніка Мельничук** — дизайн, фронтенд і бекенд · [GitHub](https://github.com/veronikameln-prog)

PrompterMind — вигаданий бренд; ціни, розклад і відгуки на сайті демонстраційні, окремих пошти й Telegram-каналу немає — усі звернення йдуть через форми.
