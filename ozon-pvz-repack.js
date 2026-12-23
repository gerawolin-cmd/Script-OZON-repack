
// ==UserScript==
// @name         Переупаковка OZON_PVZ
// @namespace    ozon-pvz-repack
// @version      1.0.0
// @description  Автоматизация переупаковки OZON_PVZ
// @match        https://turbo-pvz.ozon.ru/*
// @updateURL	 https://github.com/gerawolin-cmd/QR--OZON/blob/main/ozon-pvz-repack.js
// @downloadURL  https://github.com/gerawolin-cmd/QR--OZON/blob/main/ozon-pvz-repack.js
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const ACTIONS = {
        'OZONS': 'Сейф-пакет S',
        'OZONM': 'Сейф-пакет M',
        'OZONXL': 'Сейф-пакет XL',
        'OZONNO': 'Упаковки Ozon нет в наличии',
        'OZONBIG': 'Товар слишком большой'
    };

    let buffer = '';
    let scanning = false;
    let lastTime = 0;
    let scanId = 0;

    console.log('[OZON V5] Скрипт запущен');

    window.addEventListener('keydown', function (e) {

        const now = performance.now();

        // Игнорируем служебные клавиши сканера
        if (e.key === 'Shift' || e.key === 'Control') {
            return;
        }

        // Сброс незавершённого сканирования
        if (now - lastTime > 500) {
            buffer = '';
            scanning = false;
        }

        lastTime = now;

        // Начало специального кода
        if (!scanning) {

            if (e.key.toUpperCase() !== 'O') {
                return;
            }

            scanning = true;
            buffer = 'O';

            e.preventDefault();
            e.stopImmediatePropagation();

            return;
        }

        // Перехватываем оставшуюся часть кода
        e.preventDefault();
        e.stopImmediatePropagation();

        // Конец сканирования
        if (e.key === 'Enter') {

            const code = buffer.toUpperCase();

            buffer = '';
            scanning = false;

            if (ACTIONS[code]) {
                runAction(code);
            } else {
                console.log('[OZON V5] Неизвестный код:', code);
            }

            return;
        }

        if (e.key.length === 1) {
            buffer += e.key.toUpperCase();
        }

    }, true);


    // ВЫБОР УПАКОВКИ
    function runAction(code) {

        const action = ACTIONS[code];
        const currentId = ++scanId;

        console.log('[OZON V5] Сканирован код:', code);
        console.log('[OZON V5] Новый выбор:', action);

        let attempts = 0;

        function findOption() {

            if (currentId !== scanId) return;

            const labels = [
                ...document.querySelectorAll('label')
            ];

            const target = labels.find(label => {

                const text = (label.innerText || '')
                    .replace(/\s+/g, ' ')
                    .trim();

                return text === action;
            });

            if (target) {

                const radio = target.querySelector(
                    'input[type="radio"]'
                );

                if (radio) {
                    radio.click();
                } else {
                    target.click();
                }

                console.log(
                    '[OZON V5] Команда выбора отправлена:',
                    action
                );

                return;
            }

            attempts++;

            if (attempts < 15) {
                setTimeout(findOption, 150);
            } else {
                console.error(
                    '[OZON V5] Не найден пункт:',
                    action
                );
            }
        }

        setTimeout(findOption, 100);
    }

})();
