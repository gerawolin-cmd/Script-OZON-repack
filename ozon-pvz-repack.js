// ==UserScript==
// @name         REPACK
// @namespace    ozon-pvz-repack
// @version      2.1.0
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

    const VERSION = '2.1.0';

    const ACTIONS = {
        '**PACK-S': 'Сейф-пакет S',
        '**PACK-M': 'Сейф-пакет M',
        '**PACK-XL': 'Сейф-пакет XL',
        '**PACK-NONE': 'Упаковки Ozon нет в наличии',
        '**PACK-BIG': 'Товар слишком большой'
    };

    // Пакеты на экране выдачи: размер и направление (0 = «+», 1 = «−»)
    const BAGS = {
        '**BAG-M': ['M', 0],
        '**BAG-L': ['L', 0],
        '**DEL-M': ['M', 1],
        '**DEL-L': ['L', 1]
    };

    const CLEAR_ALL = '**DEL-ALL';   // убрать все пакеты M и L

    const CODES = [...Object.keys(ACTIONS), ...Object.keys(BAGS), CLEAR_ALL];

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
        ) || /Пакет\s+[ML]\s*[•·∙]?\s*доступно/.test(text);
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

    let toast = null;
    let toastTimer = null;

    // Крупное сообщение для сотрудника; новое заменяет предыдущее
    function showMessage(text, color) {
        clearTimeout(toastTimer);
        toast?.remove();

        toast = document.createElement('div');
        toast.textContent = text;
        toast.style.cssText =
        'position:fixed;top:16px;left:50%;transform:translateX(-50%);' +
        'z-index:2147483647;color:#fff;pointer-events:none;' +
        'width:max-content;min-width:190px;min-height:40px;box-sizing:border-box;' +
        'display:flex;align-items:center;justify-content:center;' +
        'padding:9px 16px;border-radius:7px;font-size:15px;' +
        'line-height:1.2;text-align:center;white-space:nowrap;' +
        'font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.2);' +
        'background:' + color;

        document.body.appendChild(toast);
        toastTimer = setTimeout(() => toast.remove(), 1500);
    }

    function showError(message) {
        console.error('[REPACK]', message);
        showMessage('⚠ ' + message, '#c62828');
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
            showMessage('Уже выбрано: ' + action, '#005bff');
            return;
        }

        target.click();

        setTimeout(() => {
            if (radio.checked) {
                showMessage('✓ Выбрали: ' + action, '#005bff');
            } else {
                showError('Проверьте выбор: ' + action);
            }
        }, 150);
    }

    function findBag(size) {
        const title = new RegExp('^Пакет\\s+' + size + '\\s*[•·∙]?\\s*доступно');
        const matches = [...document.querySelectorAll('body *')].filter(el =>
            title.test((el.textContent || '').trim())
        );
        // Берём самый вложенный элемент с этим названием
        let box = matches.find(el => !matches.some(x => x !== el && el.contains(x)));

        // Поднимаемся до блока с одним полем и двумя кнопками
        while (box && !(box.querySelectorAll('input').length === 1 &&
                        box.querySelectorAll('button').length >= 2)) {
            box = box.parentElement;
        }

        if (!box) {
            showError('Не найдены кнопки для пакета ' + size);
            return null;
        }

        const input = box.querySelector('input');
        // «+» и «−» стоят в самой правой колонке; крестик очистки левее
        const all = [...box.querySelectorAll('button')];
        const edge = Math.max(...all.map(x => x.getBoundingClientRect().right));
        const buttons = all
            .filter(x => edge - x.getBoundingClientRect().right < 8)
            .sort((a, b) =>
                a.getBoundingClientRect().top - b.getBoundingClientRect().top
            );

        if (buttons.length !== 2) {
            showError('Не найдены кнопки для пакета ' + size);
            return null;
        }

        return { input, buttons };
    }

    function changeBag([size, direction], silent = false) {
        const bag = findBag(size);
        if (!bag) return;

        const { input, buttons } = bag;
        const button = buttons[direction];

        if (button.disabled) {
            showError('Пакет ' + size + ': изменить количество нельзя');
            return;
        }

        const before = input.value;
        button.click();
        document.activeElement?.blur(); // снимаем выделение с поля

        setTimeout(() => {
            if (input.value === before) {
                showError('Пакет ' + size + ': количество не изменилось');
            } else if (!silent) {
                showMessage(
                    (direction === 0 ? '+ Добавили' : '− Удалили') +
                    ' пакет ' + size + ' (всего ' + input.value + ')',
                    direction === 0 ? '#1e8e3e' : '#c62828'
                );
            }
        }, 300);
    }

    async function clearBags() {
        let removed = 0;
        let failed = false;

        for (const size of ['M', 'L']) {
            // Жмём «−», пока не станет 0 (не больше 30 раз)
            for (let i = 0; i < 30; i++) {
                const bag = findBag(size);
                if (!bag) failed = true;
                if (!bag || !(Number(bag.input.value) > 0)) break;

                const before = bag.input.value;
                changeBag([size, 1], true);
                await new Promise(resolve => setTimeout(resolve, 350));

                if (bag.input.value === before) {
                    failed = true;
                    break;
                }
                removed++;
            }
        }

        if (!failed) {
            showMessage(
                removed ? '− Удалили все пакеты' : 'Пакеты не выбраны',
                '#c62828'
            );
        }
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

            if (ACTIONS[buffer] || BAGS[buffer] || buffer === CLEAR_ALL) {
                const code = buffer;

                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();

                resetBuffer();

                console.log('[REPACK] Распознан код:', code);

                setTimeout(() => {
                    if (code === CLEAR_ALL) {
                        clearBags();
                    } else if (BAGS[code]) {
                        changeBag(BAGS[code]);
                    } else {
                        chooseOption(ACTIONS[code]);
                    }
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
