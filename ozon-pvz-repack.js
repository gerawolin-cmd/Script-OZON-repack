// ==UserScript==
// @name         REPACK
// @namespace    ozon-pvz-repack
// @version      1.5.0
// @author       Workggwsllll
// @description  Автоматизация переупаковки OZON_PVZ
// @homepageURL  https://github.com/gerawolin-cmd/QR--OZON
// @updateURL    https://raw.githubusercontent.com/gerawolin-cmd/QR--OZON/main/ozon-pvz-repack.js
// @downloadURL  https://raw.githubusercontent.com/gerawolin-cmd/QR--OZON/main/ozon-pvz-repack.js
// @match        https://turbo-pvz.ozon.ru/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const VERSION = '1.5.0';

    const ACTIONS = {
        '**PACK-S': 'Сейф-пакет S',
        '**PACK-M': 'Сейф-пакет M',
        '**PACK-XL': 'Сейф-пакет XL',
        '**PACK-NONE': 'Упаковки Ozon нет в наличии',
        '**PACK-BIG': 'Товар слишком большой'
    };

    const CODES = Object.keys(ACTIONS);

    let buffer = '';   // латиница по физическим клавишам, для сравнения с кодами
    let raw = '';      // то, что реально напечатано, для возврата в поле
    let lastTime = 0;
    let originalTarget = null;
    let timer = null;
    let lastKey = 0;   // время предыдущего символа

    console.log(`[REPACK ${VERSION}] Скрипт запущен`);

    // Буква по физической клавише: не зависит от раскладки
    function keyChar(e) {
        const match = /^Key([A-Z])$/.exec(e.code);
        return match ? match[1] : e.key.toUpperCase();
    }

    function isPackingWindowOpen() {
        const text = document.body?.innerText || '';

        return Object.values(ACTIONS).some(action =>
            text.includes(action)
        );
    }

    function isPossibleCode(value) {
        return CODES.some(code => code.startsWith(value));
    }

    function isEditable(element) {
        if (!element) return false;

        return (
            element.tagName === 'INPUT' &&
            !['button', 'submit', 'checkbox', 'radio', 'hidden'].includes(
                element.type
            )
        ) ||
        element.tagName === 'TEXTAREA' ||
        element.isContentEditable;
    }

    // Вставляем накопленный текст обратно в поле
    function restoreBuffer() {
        if (!buffer) return;

        const value = raw;
        const target = originalTarget;
        resetBuffer();

        if (!target || !target.isConnected) {
            console.warn('[REPACK] Не удалось восстановить ввод:', value);
            return;
        }

        if (
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA'
        ) {
            const prototype = target.tagName === 'INPUT'
                ? HTMLInputElement.prototype
                : HTMLTextAreaElement.prototype;

            const setter = Object.getOwnPropertyDescriptor(
                prototype,
                'value'
            ).set;

            const start = target.selectionStart ?? target.value.length;
            const end = target.selectionEnd ?? target.value.length;

            setter.call(
                target,
                target.value.slice(0, start) +
                value +
                target.value.slice(end)
            );

            target.dispatchEvent(new Event('input', {
                bubbles: true
            }));

            // У некоторых типов полей позицию курсора задать нельзя
            if (target.selectionStart !== null) {
                target.setSelectionRange(
                    start + value.length,
                    start + value.length
                );
            }

        } else if (target.isContentEditable) {
            target.focus();
            document.execCommand('insertText', false, value);
        }

        console.log('[REPACK] Обычный ввод восстановлен:', value);
    }

    function resetTimer() {
        clearTimeout(timer);
        timer = setTimeout(restoreBuffer, 700);
    }

    function resetBuffer() {
        clearTimeout(timer);
        buffer = '';
        raw = '';
        lastTime = 0;
        originalTarget = null;
    }

    // Заметное для сотрудника сообщение об ошибке
    function showError(message) {
        console.error('[REPACK]', message);

        const box = document.createElement('div');
        box.textContent = 'REPACK: ' + message;
        box.style.cssText =
            'position:fixed;top:16px;left:50%;transform:translateX(-50%);' +
            'z-index:2147483647;background:#c62828;color:#fff;' +
            'padding:12px 20px;border-radius:8px;font-size:18px';

        document.body.appendChild(box);
        setTimeout(() => box.remove(), 4000);
    }

    function chooseOption(action) {
        const labels = [...document.querySelectorAll('label')];

        const target = labels.find(label => {
            return (label.innerText || '')
                .replace(/\s+/g, ' ')
                .trim() === action;
        });

        if (!target) {
            showError('Пункт не найден: ' + action);
            return;
        }

        const radio = target.querySelector(
            'input[type="radio"]'
        );

        if (!radio) {
            showError('Не удалось выбрать: ' + action);
            return;
        }

        if (radio.checked) {
            console.log('[REPACK] Уже выбран:', action);
            return;
        }

        target.click();

        setTimeout(() => {
            console.log(
                radio.checked
                    ? '[REPACK] Выбор подтверждён:'
                    : '[REPACK] Внимание: выбор не подтверждён:',
                action
            );
        }, 150);
    }

    // Основной обработчик сканера
    window.addEventListener('keydown', function (e) {

        if (!isPackingWindowOpen()) {
            restoreBuffer();
            return;
        }

        if (e.ctrlKey || e.altKey || e.metaKey) {
            restoreBuffer();
            return;
        }

        const now = performance.now();

        if (buffer && now - lastTime > 700) {
            restoreBuffer();
        }

        lastTime = now;

        // Перехватываем только начало скана, а не середину чужого кода
        const scanStart = now - lastKey > 100;
        if (e.key.length === 1) lastKey = now;

        if (e.key === 'Enter') {

            if (ACTIONS[buffer]) {
                const code = buffer;

                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();

                resetBuffer();

                console.log('[REPACK] Распознан код:', code);

                setTimeout(() => {
                    chooseOption(ACTIONS[code]);
                }, 100);

            } else {
                restoreBuffer();
            }

            return;
        }

        if (e.key.length !== 1) {
            return;
        }

        const next = buffer + keyChar(e);

        if ((buffer || scanStart) && isPossibleCode(next)) {

            if (!buffer) {
                originalTarget = isEditable(e.target)
                    ? e.target
                    : null;
            }

            buffer = next;
            raw += e.key;

            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            resetTimer();
            return;
        }

        restoreBuffer();

    }, true);

    console.log(`[REPACK ${VERSION}] Готов к работе`);

})();
