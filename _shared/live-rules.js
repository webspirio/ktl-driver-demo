/* Правила живого демо-режиму (див. _shared/live.js).
 * Ролі: driver, logist-desk, logist-phone, mechanic, guard, accountant, director.
 *
 * enter: { role, route, send: [{ to, go?, hold?, set?, quiet? }], note, auto: { go, note, who, after?, set? } }
 *   Роль зайшла на екран сама (не через повідомлення) → іншим ролям іде send.
 *   auto — відповідь офісу, коли адресатів немає поруч або ввімкнено «Офіс відповідає сам».
 * click: { role, at?, go, text?, to?, toState?, hold?, send?, note?, auto? }
 *   Кнопка з data-go=go на екрані at (і з текстом text) веде на to (або на маршрут зі змінної toState).
 * alsoRemote: правило входу спрацьовує, навіть коли роль прийшла на екран через повідомлення (QR після дозволу механіка).
 * quiet: адресат оновлюється без сповіщення, і demo.html не перемикає на нього вкладку.
 */
window.LIVE_RULES = {
  names: {
    'driver': 'Водій Микола Г.',
    'logist-desk': 'Логіст Оксана М.',
    'logist-phone': 'Логіст Оксана М.',
    'mechanic': 'Механік Петро С.',
    'guard': 'Охоронець КТП Василь Д.',
    'accountant': 'Бухгалтер Ірина К.',
    'director': 'Керівник'
  },

  start: {
    'driver': '#/home/new',
    'logist-desk': '#/work',
    'logist-phone': '#/queue',
    'mechanic': '#/queue/empty',
    'guard': '#/scan',
    'accountant': '#/work',
    'director': '#/all'
  },

  // Ролі, які на старті ще нічого не отримали: поверх екрана — «поки нічого не чекає».
  idleAtStart: { 'logist-desk': true, 'logist-phone': true, 'accountant': true },
  idle: {
    'logist-desk': { title: 'Поки нічого не чекає', text: 'Щойно водій надішле пакет документів, витрату чи пройде кордон, запис з\'явиться тут.' },
    'logist-phone': { title: 'Поки нічого не чекає', text: 'Щойно водій щось надішле, запис з\'явиться тут.' },
    'accountant': { title: 'Поки нічого не чекає', text: 'Витрати приходять сюди після погодження логіста.' }
  },

  enter: [
    // ── Виїзд з бази перед рейсом (07.12) ──
    { role: 'driver', route: '#/base/out-wait', note: 'Водій просить виїзд з бази',
      send: [{ to: 'mechanic', go: '#/queue' }],
      auto: { go: '#/base/out-qr', who: 'Механік Петро С.', note: 'Виїзд дозволено. Покажи QR-код охоронцю.' } },
    { role: 'mechanic', route: '#/exit/allowed', note: 'Механік дозволив виїзд з бази',
      send: [{ to: 'driver', go: '#/base/out-qr' }] },
    { role: 'driver', route: '#/base/out-qr', alsoRemote: true, note: 'Водій показує QR-код на виїзд',
      send: [{ to: 'guard', go: '#/scan', set: { guardScan: '#/out' } }],
      auto: { go: '#/home/new', who: 'Охоронець КТП Василь Д.', note: 'Виїзд з бази зафіксовано.' } },
    { role: 'guard', route: '#/out', note: 'Охоронець зафіксував виїзд з бази',
      send: [{ to: 'driver', go: '#/home/new' }] },

    // ── Завантаження: СТОП → логіст → «Згоден» ──
    { role: 'driver', route: '#/trip/stop/sent', note: 'Водій надіслав пакет завантаження. У водія СТОП.',
      send: [{ to: 'logist-desk', go: '#/work' }, { to: 'logist-phone', go: '#/package', quiet: true }, { to: 'director', go: '#/all', quiet: true }],
      auto: { go: '#/trip/go', who: 'Логіст Оксана М.', note: '«Згоден». Виїзд дозволено.', after: 4500 } },
    { role: 'driver', route: '#/trip/stop/v2', note: 'Водій надіслав CMR, версію 2',
      send: [{ to: 'logist-desk', go: '#/work/v2' }, { to: 'logist-phone', go: '#/package', quiet: true }],
      auto: { go: '#/trip/go', who: 'Логіст Оксана М.', note: '«Згоден». Виїзд дозволено.' } },
    { role: 'logist-desk', route: '#/approved', note: 'Логіст натиснула «Згоден»: виїзд дозволено',
      send: [{ to: 'driver', go: '#/trip/go' }, { to: 'logist-phone', go: '#/approved', quiet: true }, { to: 'director', go: '#/all/approved', quiet: true }] },
    { role: 'logist-phone', route: '#/approved', note: 'Логіст натиснула «Згоден»: виїзд дозволено',
      send: [{ to: 'driver', go: '#/trip/go' }, { to: 'logist-desk', go: '#/approved', quiet: true }, { to: 'director', go: '#/all/approved', quiet: true }] },

    // ── Вивантаження ──
    { role: 'driver', route: '#/trip/unload/stop', note: 'Водій надіслав пакет вивантаження. У водія СТОП.',
      send: [{ to: 'logist-desk', go: '#/unload' }, { to: 'logist-phone', go: '#/unload', quiet: true }],
      auto: { go: '#/trip/unload/go', who: 'Логіст Оксана М.', note: '«Згоден». Виїзд дозволено.' } },
    { role: 'logist-desk', route: '#/unload/approved', note: 'Логіст погодила вивантаження',
      send: [{ to: 'driver', go: '#/trip/unload/go' }, { to: 'logist-phone', go: '#/unload/approved', quiet: true }] },
    { role: 'logist-phone', route: '#/unload/approved', note: 'Логіст погодила вивантаження',
      send: [{ to: 'driver', go: '#/trip/unload/go' }, { to: 'logist-desk', go: '#/unload/approved', quiet: true }] },

    // ── Технічні питання: шина причепа ──
    { role: 'driver', route: '#/tech/sent', note: 'Нове звернення: шина причепа',
      send: [{ to: 'mechanic', go: '#/queue/new' }],
      auto: { go: '#/tech/open', who: 'Механік Петро С.', note: 'Написав, що робити з шиною.' } },
    { role: 'mechanic', route: '#/request/sent', note: 'Механік написав водієві, що робити',
      send: [{ to: 'driver', go: '#/tech/open' }] },
    { role: 'driver', route: '#/tech/replied', note: 'Водій надіслав фото результату',
      send: [{ to: 'mechanic', go: '#/request' }],
      auto: { go: '#/tech/closed', who: 'Механік Петро С.', note: 'Звернення закрито.' } },
    { role: 'mechanic', route: '#/closed', note: 'Механік закрив звернення',
      send: [{ to: 'driver', go: '#/tech/closed' }] },

    // ── Витрати: логіст погоджує, бухгалтер приймає ──
    { role: 'logist-phone', route: '#/expense/done', note: 'Логіст погодила заправку. Далі — бухгалтер.',
      send: [{ to: 'accountant', go: '#/work' }, { to: 'logist-desk', go: '#/expense/done', quiet: true },
             { to: 'driver', hold: 'Логіст погодила. Очікує рішення бухгалтера.', quiet: true }] },
    { role: 'logist-desk', route: '#/expense/done', note: 'Логіст погодила заправку. Далі — бухгалтер.',
      send: [{ to: 'accountant', go: '#/work' }, { to: 'logist-phone', go: '#/expense/done', quiet: true },
             { to: 'driver', hold: 'Логіст погодила. Очікує рішення бухгалтера.', quiet: true }] },
    { role: 'driver', route: '#/expense/answered', note: 'Водій відповів бухгалтерові',
      send: [{ to: 'accountant', go: '#/comment' }],
      auto: { go: '#/expense/replied', who: 'Бухгалтер Ірина К.', note: 'Прийнято до обліку.' } },
    { role: 'accountant', route: '#/accounted', note: 'Бухгалтер прийняла витрату до обліку',
      send: [{ to: 'driver', go: '#/expense/replied' }] },

    // ── Заїзд на базу ──
    { role: 'driver', route: '#/base/qr', note: 'Водій показує QR-код на заїзд',
      send: [{ to: 'guard', go: '#/scan', set: { guardScan: '#/in' } }],
      auto: { go: '#/base/in-done', who: 'Охоронець КТП Василь Д.', note: 'Заїзд на базу зафіксовано.', set: { driverBase: '#/base/next/out' } } },
    { role: 'guard', route: '#/in', note: 'Охоронець зафіксував заїзд на базу',
      send: [{ to: 'driver', go: '#/base/in-done', set: { driverBase: '#/base/next/out' } }] },

    // ── Наступний виїзд з бази (14.12) ──
    { role: 'driver', route: '#/base/next/wait', note: 'Водій просить виїзд з бази',
      send: [{ to: 'mechanic', go: '#/exit/next' }],
      auto: { go: '#/base/next/qr', who: 'Механік Петро С.', note: 'Виїзд дозволено. Покажи QR-код охоронцю.' } },
    { role: 'mechanic', route: '#/exit/next/allowed', note: 'Механік дозволив виїзд з бази',
      send: [{ to: 'driver', go: '#/base/next/qr' }] },
    { role: 'driver', route: '#/base/next/qr', alsoRemote: true, note: 'Водій показує QR-код на виїзд',
      send: [{ to: 'guard', go: '#/scan', set: { guardScan: '#/out/next' } }],
      auto: { go: '#/home', who: 'Охоронець КТП Василь Д.', note: 'Виїзд з бази зафіксовано.', set: { driverBase: '#/base' } } },
    { role: 'guard', route: '#/out/next', note: 'Охоронець зафіксував виїзд з бази',
      send: [{ to: 'driver', go: '#/home', set: { driverBase: '#/base' } }] }
  ],

  click: [
    // Останній документ завантаження: у живому режимі — «щойно надіслано», а не «чекає 36 хв».
    { role: 'driver', at: '#/trip/docs/next', go: '#/trip/stop', to: '#/trip/stop/sent' },
    // Логіст просить перезняти CMR.
    { role: 'logist-desk', at: '#/retake', go: '#/work/v2', to: '#/work', note: 'Логіст просить перезняти CMR',
      hold: 'Надіслано водієві: перезняти CMR. Чекаємо нову версію.',
      send: [{ to: 'driver', go: '#/trip/retake' }, { to: 'logist-phone', go: '#/queue', quiet: true }] },
    { role: 'logist-phone', at: '#/retake', go: '#/queue', note: 'Логіст просить перезняти CMR',
      hold: 'Надіслано водієві: перезняти CMR. Чекаємо нову версію.',
      send: [{ to: 'driver', go: '#/trip/retake' }, { to: 'logist-desk', go: '#/work', quiet: true }] },
    // Кордон.
    { role: 'driver', at: '#/trip/border', go: '#/trip/import', note: 'Водій пройшов кордон',
      send: [{ to: 'logist-desk', go: '#/border' }] },
    // Механік пише ще раз із запису.
    { role: 'mechanic', at: '#/tool/comment/more', go: '#/request', note: 'Механік написав водієві ще раз',
      hold: 'Надіслано водієві. Чекаємо відповідь.',
      send: [{ to: 'driver', go: '#/tech/open' }] },
    // Заправка: спершу логіст, тоді бухгалтер.
    { role: 'driver', at: '#/expense/fuel', go: '#/expense/status', to: '#/expense', note: 'Водій надіслав чек заправки',
      hold: 'Заправку надіслано. Очікує рішення логіста.',
      send: [{ to: 'logist-desk', go: '#/expense' }, { to: 'logist-phone', go: '#/expense', quiet: true }],
      auto: { go: '#/expense/status', who: 'Бухгалтер Ірина К.', note: 'Логіст погодила. Бухгалтер питає про чек.', after: 5000 } },
    { role: 'accountant', at: '#/asked', go: '#/comment', to: '#/work', note: 'Бухгалтер питає водія про чек',
      hold: 'Питання надіслано водієві. Чекаємо відповідь.',
      send: [{ to: 'driver', go: '#/expense/status' }] },
    { role: 'accountant', at: '#/work', go: '#/work', text: 'Прийняти до обліку', to: '#/accounted' },
    // Охоронець сканує той QR, який показує водій.
    { role: 'guard', at: '#/scan', go: '#/in', toState: 'guardScan' },
    // Після заїзду кнопка «Заїзд на базу» веде на наступний виїзд.
    { role: 'driver', at: '#/home', go: '#/base', toState: 'driverBase' }
  ]
};
