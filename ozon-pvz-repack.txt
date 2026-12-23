
// ==UserScript==
// @name         REPACK
// @namespace    ozon-pvz-repack
// @version      1.2.0
// @author       Workggwsllll
// @description  Автоматизация переупаковки OZON_PVZ
// @homepageURL  https://github.com/gerawolin-cmd/QR--OZON
// @updateURL	 https://raw.githubusercontent.com/gerawolin-cmd/QR--OZON/main/ozon-pvz-repack.js
// @downloadURL  https://raw.githubusercontent.com/gerawolin-cmd/QR--OZON/main/ozon-pvz-repack.js
// @match        https://turbo-pvz.ozon.ru/*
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

    const CODES = Object.keys(ACTIONS);

    let buffer = '';
    let lastTime = 0;

    console.log('[ozon-pvz-repack 1.2.0] Скрипт запущен');

    function isPackingWindowOpen() {
        const text = document.body.innerText || '';

        return CODES.some(code => {
            return text.includes(ACTIONS[code]);
        });
    }

    function isPossibleCode(value) {
        return CODES.some(code => code.startsWith(value));
    }

    function clearSpecialCode(code) {
        const inputs = [...document.querySelectorAll('input')];

        inputs.forEach(input => {
            if (input.value.trim().toUpperCase() === code) {
                const setter = Object.getOwnPropertyDescriptor(
                    HTMLInputElement.prototype,
                    'value'
                ).set;

                setter.call(input, '');

                input.dispatchEvent(new Event('input', {
                    bubbles: true
                }));
            }
        });
    }

    window.addEventListener('keydown', function (e) {

        if (!isPackingWindowOpen()) {
            buffer = '';
            return;
        }

        if (e.key === 'Shift' || e.key === 'Control') {
            return;
        }

        const now = performance.now();

        if (now - lastTime > 500) {
            buffer = '';
        }

        lastTime = now;

        if (e.key === 'Enter') {

            const code = buffer;

            buffer = '';

            if (ACTIONS[code]) {
                e.preventDefault();
                e.stopImmediatePropagation();

                clearSpecialCode(code);

                console.log('[OZON V6] Код:', code);

                setTimeout(() => {
                    chooseOption(ACTIONS[code]);
                }, 100);
            }

            return;
        }

        if (e.key.length !== 1) {
            return;
        }

        const next = buffer + e.key.toUpperCase();

        if (isPossibleCode(next)) {
            buffer = next;
        } else {
            buffer = '';
        }

    }, true);

    function chooseOption(action) {

        const labels = [...document.querySelectorAll('label')];

        const target = labels.find(label => {
            return (label.innerText || '')
                .replace(/\s+/g, ' ')
                .trim() === action;
        });

        if (!target) {
            console.error('[OZON V6] Пункт не найден:', action);
            return;
        }

        const radio = target.querySelector(
            'input[type="radio"]'
        );

        if (radio) {
            radio.click();
        } else {
            target.click();
        }

        console.log('[OZON V6] Выбор отправлен:', action);
    }

})();
