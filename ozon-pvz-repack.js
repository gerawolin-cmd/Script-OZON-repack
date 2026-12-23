
// ==UserScript==
// @name         REPACK
// @namespace    ozon-pvz-repack
// @version      1.3.0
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

    const VERSION = '1.3.0';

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
    let originalTarget = null;
    let timer = null;

    console.log(`[REPACK ${VERSION}] Скрипт запущен`);

    // Проверяем, открыто ли окно переупаковки
    function isPackingWindowOpen() {
        const text = document.body?.innerText || '';

        return Object.values(ACTIONS).some(action =>
            text.includes(action)
        );
    }

    // Проверяем, может ли строка быть началом специального кода
    function isPossibleCode(value) {
        return CODES.some(code => code.startsWith(value));
    }

    // Проверяем, что элемент принимает текст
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

        const value = buffer;
        buffer = '';

        const target = originalTarget;
        originalTarget = null;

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

            target.setSelectionRange(
                start + value.length,
                start + value.length
            );

        } else if (target.isContentEditable) {
            target.focus();
            document.execCommand('insertText', false, value);
        }

        console.log('[REPACK] Обычный ввод восстановлен:', value);
    }

    // Сбрасываем таймер буфера
    function resetTimer() {
        clearTimeout(timer);

        timer = setTimeout(() => {
            restoreBuffer();
            lastTime = 0;
        }, 700);
    }

    // Очищаем состояние
    function resetBuffer() {
        clearTimeout(timer);
        buffer = '';
        lastTime = 0;
        originalTarget = null;
    }

    // Выбор нужного варианта упаковки
    function chooseOption(action) {
        const labels = [...document.querySelectorAll('label')];

        const target = labels.find(label => {
            return (label.innerText || '')
                .replace(/\s+/g, ' ')
                .trim() === action;
        });

        if (!target) {
            console.error('[REPACK] Пункт не найден:', action);
            return;
        }

        const radio = target.querySelector(
            'input[type="radio"]'
        );

        if (!radio) {
            console.error('[REPACK] Radio не найден:', action);
            return;
        }

        if (radio.checked) {
            console.log('[REPACK] Уже выбран:', action);
            return;
        }

        // Используем штатное событие выбора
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
            if (buffer) restoreBuffer();
            resetBuffer();
            return;
        }

        // Игнорируем служебные комбинации
        if (e.ctrlKey || e.altKey || e.metaKey) {
            if (buffer) restoreBuffer();
            resetBuffer();
            return;
        }

        const now = performance.now();

        // Если между символами большая пауза,
        // возвращаем накопленный обычный ввод
        if (buffer && now - lastTime > 700) {
            restoreBuffer();
        }

        lastTime = now;

        // Обработка Enter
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

            } else if (buffer) {
                // Неизвестный или обычный штрихкод
                restoreBuffer();
            }

            return;
        }

        // Обрабатываем только одиночные символы
        if (e.key.length !== 1) {
            return;
        }

        const next = buffer + e.key.toUpperCase();

        // Символ может быть частью специального кода
        if (isPossibleCode(next)) {

            if (!buffer) {
                originalTarget = isEditable(e.target)
                    ? e.target
                    : null;
            }

            buffer = next;

            // Не даём символам попасть в Ozon
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            resetTimer();
            return;
        }

        // Это не специальный код.
        // Возвращаем ранее перехваченные символы,
        // текущий символ пропускаем штатно.
        if (buffer) {
            restoreBuffer();
        }

    }, true);

    console.log(`[REPACK ${VERSION}] Готов к работе`);

})();
