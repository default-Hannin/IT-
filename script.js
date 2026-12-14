
// 現在の入力状態
let canInputOperator = false;
let canInputUnit = false;
let currentNumberHasUnit = false;

// 直前の計算結果を保存する
let lastCalculationResult = null;


const display = document.getElementById("display");
const modeSelect = document.getElementById("calculator-mode");




function updateInputAvailability() {

    const expression =
        display.value.replace(/,/g, "").trim();

    // 実際に数値が入力されているか判定
    const hasOperand =
        hasCompletedOperandAtEnd(expression);

    // AND・OR・XOR
    document.querySelectorAll(".bitwise-operator").forEach(button => {

        button.disabled =
            modeSelect.value !== "programmer" ||
            !hasOperand;
    });

    // 左シフト・右シフト
    document.querySelectorAll(".shift-operator").forEach(button => {

        button.disabled =
            modeSelect.value !== "programmer" ||
            !hasOperand;
    });

    // 現在入力中の数値部分
    const currentPart =
        expression.split(/<<|>>|[+\-*/%&|^()]/).pop().trim();

    // bit・byteの入力状態
    currentNumberHasUnit =
        /\b(bit|bits|byte|bytes)$/i.test(currentPart);

    canInputUnit =
        /\d$/.test(currentPart) &&
        !currentNumberHasUnit;

    document.querySelectorAll(".unit-button").forEach(button => {
        button.disabled = !canInputUnit;
    });
}




function appendUnit(unit) {
    updateInputAvailability();

    if (!canInputUnit) {
        return;
    }

    updateDisplay(display.value + " " + unit);

    updateInputAvailability();
}

// 一時的な進数入力状態
let temporaryBase = null;

// 現在入力中の数値に進数指定があるか
let currentNumberHasPrefix = false;


// 一時的な進数を設定




// =====================================
// 一時的な進数入力を設定
// =====================================

function setTemporaryBase(base) {

    // プログラマモード以外では使用不可
    if (modeSelect.value !== "programmer") {
        return;
    }

    const prefixes = {
        10: "",
        2: "0b",
        8: "0o",
        16: "0x"
    };

    const names = {
        10: "10進数",
        2: "2進数",
        8: "8進数",
        16: "16進数"
    };

    if (!Object.prototype.hasOwnProperty.call(prefixes, base)) {
        return;
    }

    let expression = display.value.replace(/,/g, "");

    // 現在の入力末尾に、数字のない進数接頭辞だけがあるか確認
    const prefixOnlyMatch = expression.match(/0[bBoOxX]$/);

    if (prefixOnlyMatch) {

        // 進数接頭辞だけを取り除く
        // 例：12+0b → 12+
        expression = expression.slice(0, -2);
    }

    // 新しい数値を入力できる位置か確認
    const canStartNumber =
        expression === "" ||
        /(?:<<|>>|[+\-*/%&|^(])$/.test(expression);

    if (!canStartNumber) {

        // 数字がすでに入力されている場合は変更しない
        alert("数字が入力されていない位置で進数を変更してください。");

        display.focus();
        return;
    }

    // 一時進数を設定
    temporaryBase = base;

    currentNumberHasPrefix = base !== 10;

    // 入力状態の字幕を変更
    document.getElementById("input-base-status").textContent =
        names[base] + "入力中";

    // 数字ボタンの使用可能状態を変更
    updateDigitButtons(base);

    // 接頭辞を付け直す
    updateDisplay(expression + prefixes[base]);

    // 入力状態を更新
    updateInputAvailability();

    // ★重要：入力欄にフォーカスを戻す
    display.focus();
}



// 一時的な進数入力を解除
function resetTemporaryBase() {

    temporaryBase = null;
    currentNumberHasPrefix = false;

    document.getElementById("input-base-status").textContent =
        "通常の進数入力";

    updateDigitButtons(getCurrentBase());
}


// 数字ボタンの有効・無効と表示を設定
function updateDigitButtons(base) {

    document.querySelectorAll("[data-digit]").forEach(button => {

        const digit = button.dataset.digit;
        const value = parseInt(digit, 16);

        // 現在の進数で使用できない数字を無効化
        button.disabled = value >= base;

        // A～Fは16進数入力時だけ表示
        if (/^[A-F]$/i.test(digit)) {

            button.hidden = base !== 16;

            // 16進数入力時以外は使用不可
            button.disabled = base !== 16;
        }
    });
}



// 進数設定
let calculatorMode = "decimal";

// 2つのモードに統合
const numberBases = {
    decimal: 10,
    programmer: 10
};

// 現在の基本進数を取得
function getCurrentBase() {

    const mode = modeSelect.value;

    // プログラマモードの通常入力も10進数
    return numberBases[mode] || 10;
}

// 進数を指定して数値をBigIntに変換
// 進数を指定して数値をBigIntに変換
function parseBigIntNumber(value, defaultBase) {

    let base = defaultBase;
    let number = value;

    // 接頭辞から進数を判定
    const lower = number.toLowerCase();

    if (lower.startsWith("0b")) {
        base = 2;
        number = number.slice(2);

    } else if (lower.startsWith("0o")) {
        base = 8;
        number = number.slice(2);

    } else if (lower.startsWith("0x")) {
        base = 16;
        number = number.slice(2);
    }

    const validDigits = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^[0-9]+$/,
    16: /^[0-9a-fA-F]+$/
    };

    if (!number || !validDigits[base].test(number)) {
        throw new Error("進数に合わない数字が入力されています");
    }

    let result = 0n;

    for (const digit of number.toUpperCase()) {
        result =
            result * BigInt(base) +
            BigInt(parseInt(digit, base));
    }

    return result;
}

// 式全体を解析して計算する

function evaluateBitwiseExpression(expression, defaultBase, divisions = []) {

    let position = 0;

    function skipSpaces() {
        while (/\s/.test(expression[position] || "")) {
            position++;
        }
    }

    // 数値を読み取る
    function parseNumber() {
        skipSpaces();

        const start = position;

        // 進数接頭辞を確認
        const prefix = expression.slice(position, position + 2).toLowerCase();

        if (
            prefix === "0b" ||
            prefix === "0o" ||
            prefix === "0x"
        ) {
            position += 2;

            while (/[0-9a-f]/i.test(expression[position] || "")) {
                position++;
            }

        } else {
            while (/[0-9a-f]/i.test(expression[position] || "")) {
                position++;
            }
        }

        const token = expression.slice(start, position);

        if (!token) {
            throw new Error("数値を入力してください");
        }

        return parseBigIntNumber(token, defaultBase);
    }

    // 数値または括弧
    function parsePrimary() {
        skipSpaces();

        if (expression[position] === "(") {
            position++;

            const value = parseOr();

            skipSpaces();

            if (expression[position] !== ")") {
                throw new Error("閉じ括弧がありません");
            }

            position++;

            return value;
        }

        return parseNumber();
    }

    // 正負の符号
    function parseUnary() {
        skipSpaces();

        if (expression[position] === "+") {
            position++;
            return parseUnary();
        }

        if (expression[position] === "-") {
            position++;
            return -parseUnary();
        }

        return parsePrimary();
    }

    // 掛け算・割り算・余り
    function parseMultiply() {
        let value = parseUnary();

        while (true) {
            skipSpaces();

            const op = expression[position];

            if (
                op !== "*" &&
                op !== "/" &&
                op !== "%"
            ) {
                break;
            }

            position++;

            const right = parseUnary();

            if (op === "*") {

                value *= right;

            } else {

                if (right === 0n) {
                    throw new Error("0で割ることはできません");
                }

                const quotient = value / right;
                const remainder = value % right;

                divisions.push({
                    quotient: quotient,
                    remainder: remainder
                });

                if (op === "/") {
                    value = quotient;
                } else {
                    value = remainder;
                }
            }
        }

        return value;
    }

    // 足し算・引き算
    function parseAdd() {
        let value = parseMultiply();

        while (true) {
            skipSpaces();

            const op = expression[position];

            if (op !== "+" && op !== "-") {
                break;
            }

            position++;

            const right = parseMultiply();

            if (op === "+") {
                value += right;
            } else {
                value -= right;
            }
        }

        return value;
    }

    // 左シフト・右シフト
    function parseShift() {
        let value = parseAdd();

        while (true) {
            skipSpaces();

            const op = expression.slice(position, position + 2);

            if (op !== "<<" && op !== ">>") {
                break;
            }

            position += 2;

            const right = parseAdd();

            value = calculateShift(value, op, right);
        }

        return value;
    }

    // AND
    function parseAnd() {
        let value = parseShift();

        while (true) {
            skipSpaces();

            if (expression[position] !== "&") {
                break;
            }

            position++;

            value &= parseShift();
        }

        return value;
    }

    // XOR
    function parseXor() {
        let value = parseAnd();

        while (true) {
            skipSpaces();

            if (expression[position] !== "^") {
                break;
            }

            position++;

            value ^= parseAnd();
        }

        return value;
    }

    // OR
    function parseOr() {
        let value = parseXor();

        while (true) {
            skipSpaces();

            if (expression[position] !== "|") {
                break;
            }

            position++;

            value |= parseXor();
        }

        return value;
    }

    // 計算開始
    const result = parseOr();

    skipSpaces();

    if (position !== expression.length) {
        throw new Error(
            "式に認識できない文字があります：" +
            expression.slice(position)
        );
    }

    return result;
}


// ===================================
// モード切り替え
// ===================================

function changeCalculatorMode(mode) {

    if (!numberBases.hasOwnProperty(mode)) {
        return;
    }

    calculatorMode = mode;

    // 非表示のセレクトボックスにも現在のモードを反映
    modeSelect.value = mode;

    const isProgrammer = mode === "programmer";

    // プログラマモード専用の機能
    document.querySelectorAll(".non-decimal-only").forEach(element => {
        element.classList.toggle("active", isProgrammer);
    });

    document.querySelectorAll(".programmer-only").forEach(element => {
        element.classList.toggle("active", isProgrammer);
    });

    // 10進数モード専用の機能
    document.querySelectorAll(".decimal-only").forEach(element => {
        element.classList.toggle("active", !isProgrammer);
    });

    // 一時進数入力を解除
    temporaryBase = null;
    currentNumberHasPrefix = false;

    document.getElementById("input-base-status").textContent =
        "通常の進数入力";

    // 数字ボタンの状態を初期化
    updateDigitButtons(10);

    // モード表示
    document.getElementById("result-base-label").textContent =
        isProgrammer
            ? "入力モード：プログラマ"
            : "入力モード：10進数";

    // モード切り替えボタンの選択状態
    document.getElementById("decimal-mode-button")
        .classList.toggle("selected", !isProgrammer);

    document.getElementById("programmer-mode-button")
        .classList.toggle("selected", isProgrammer);

    updateInputAvailability();

    if (typeof updateBitwiseControls === "function") {
        updateBitwiseControls();
    }

    // モード切り替え後は入力欄にフォーカスを戻す
    display.focus();
}

// セレクトボックスから変更された場合にも対応
modeSelect.addEventListener("change", function() {
    changeCalculatorMode(this.value);
    display.focus();
});


// 入力処理

function appendValue(value) {

    const operators = [
        "<<", ">>",
        "+", "-", "*", "/", "%",
        "&", "|", "^"
    ];

    // ビット演算子は、数値入力後にのみ追加可能
    if (
        ["&", "|", "^"].includes(value) &&
        (
            modeSelect.value !== "programmer" ||
            !hasCompletedOperandAtEnd(display.value)
        )
    ) {
        updateInputAvailability();
        return;
    }

    // 計算後に新しい数字を入力したら表示をリセット
    if (display.dataset.calculated === "true") {

        if (!operators.includes(value) && value !== ")") {
            clearDisplay();
        }

        display.dataset.calculated = "false";
    }

    const base = getCurrentBase();
    const activeBase = temporaryBase || base;

    // 10進数モードではシフト演算を禁止
    if (
        (value === "<<" || value === ">>") &&
         modeSelect.value !== "programmer"
    ) {
         return;
    }

    let expression = display.value.replace(/,/g, "");

    // 数字の入力制限
    if (/^[0-9A-F]$/i.test(value)) {

        const digit = parseInt(value, 16);

        if (digit >= activeBase) {
            return;
        }
    }

    // 小数点は10進数モードのみ
    if (value === ".") {

        if (modeSelect.value !== "decimal") {
            return;
        }

        if (activeBase !== 10) {
            return;
        }

        const currentNumber =
            expression.split(/<<|>>|[+\-*/%&|^()]/).pop();

        if (currentNumber.includes(".")) {
            return;
        }

        if (currentNumber === "") {
            value = "0.";
        }
    }

    // 演算子の入力
    if (operators.includes(value)) {

        if (expression === "" && value !== "-") {
            return;
        }

        // 直前の演算子を取得（2文字演算子を優先）
        const lastOperator = operators.find(op =>
            expression.endsWith(op)
        );

        if (lastOperator) {

            // 演算子の後に負数を入力する場合
            if (value === "-" && lastOperator !== "-") {
                updateDisplay(expression + value);
                resetTemporaryBase();
                return;
            }

            // 直前の演算子を削除
            expression = expression.slice(
                0,
                -lastOperator.length
            );
        }

        updateDisplay(expression + value);

        resetTemporaryBase();

        updateInputAvailability();

        return;
    }

    // 閉じ括弧の簡易制限
    if (value === ")") {

        if (!expression.includes("(")) {
            return;
        }

        if (!/[0-9A-F)]$/i.test(expression.slice(-1))) {
            return;
        }
    }

    updateDisplay(expression + value);

    updateInputAvailability();
}


// 全消去

function clearDisplay() {

    // 表示を全消去
    display.value = "";

    display.dataset.calculated = "false";

    // 一時進数入力を解除
    resetTemporaryBase();

    // 表示を更新
    renderDisplay();

    delete display.dataset.resultBase;

    // 数字ボタンを10進数入力状態に戻す
    updateDigitButtons(10);

    // 入力状態を更新
    updateInputAvailability();

    // 入力欄にフォーカスを戻す
    display.focus();
}



function deleteLast() {
    if (display.dataset.calculated === "true") {
        display.dataset.calculated = "false";
    }

    let expression = display.value.replace(/,/g, "");

    expression = expression.slice(0, -1);

    display.value = expression;

    renderDisplay();

    // 現在の数値部分を確認
    const current = expression.split(/[+\-*/%&|^()]/).pop();

    currentNumberHasPrefix =
        /^0[bBoOxX]/.test(current);

    // 接頭辞が残っている場合は進数設定を維持
    if (currentNumberHasPrefix) {
        if (/^0b/i.test(current)) {
            temporaryBase = 2;
        } else if (/^0o/i.test(current)) {
            temporaryBase = 8;
        } else if (/^0x/i.test(current)) {
            temporaryBase = 16;
        }
    } else {
        temporaryBase = null;
        document.getElementById("input-base-status").textContent =
            "通常の進数入力";

        updateDigitButtons(getCurrentBase());
    }

    updateInputAvailability();
}


// ===================================
// 計算式を解析するメイン処理
// ===================================

function evaluateExpression(expression) {

    const base = getCurrentBase();

    let position = 0;

    // 空白を除去
    expression = expression.replace(/\s+/g, "");

    // 数字として使用できる文字
    const digitPatterns = {
        2: /^[01]$/,
        8: /^[0-7]$/,
        10: /^[0-9]$/,
        16: /^[0-9A-F]$/i
    };

    // 現在位置の文字
    function peek() {
        return expression[position];
    }

    // 文字を読み進める
    function consume() {
        return expression[position++];
    }

    // 数字を読み取る
    function parseNumber() {

        let number = "";

        let decimalPoint = false;

        while (position < expression.length) {

            const char = peek();

            if (char === "." && base === 10) {

                if (decimalPoint) {
                    throw new Error("小数点が重複しています");
                }

                decimalPoint = true;
                number += consume();
                continue;
            }

            if (!digitPatterns[base].test(char)) {
                break;
            }

            number += consume();
        }

        if (number === "" || number === ".") {
            throw new Error("数値が正しくありません");
        }

        if (base === 10) {
            return Number(number);
        }

        // BigIntへの変換
        if (base === 2) {
            return BigInt("0b" + number);
        }

        if (base === 8) {
            return BigInt("0o" + number);
        }

        return BigInt("0x" + number);
    }

    // 括弧・数値を読み取る
    function parsePrimary() {

        if (peek() === "(") {

            consume();

            const value = parseAddition();

            if (peek() !== ")") {
                throw new Error("閉じ括弧がありません");
            }

            consume();

            return value;
        }

        return parseNumber();
    }

    // 正負の符号
    function parseUnary() {

        if (peek() === "-") {
            consume();
            return -parseUnary();
        }

        if (peek() === "+") {
            consume();
            return parseUnary();
        }

        return parsePrimary();
    }

    // 掛け算・割り算
    function parseMultiplication() {

        let value = parseUnary();

        while (
            peek() === "*" ||
            peek() === "/" ||
            peek() === "%"
        ) {

            const operator = consume();

            const right = parseUnary();

            if (operator === "*") {

                value *= right;

            } else {

               if (right === 0) {
                   throw new Error("0では割れません");
               }

               if (operator === "/") {

                   // 商のみを返す
                   value /= right;

               } else if (operator === "%") {

                     // 余りのみを返す
                     value %= right;
               }
            }
}

        return value;
    }

    // 足し算・引き算
    function parseAddition() {

        let value = parseMultiplication();

        while (peek() === "+" || peek() === "-") {

            const operator = consume();

            const right = parseMultiplication();

            if (operator === "+") {
                value += right;
            } else {
                value -= right;
            }
        }

        return value;
    }

    // 式全体を計算
    const result = parseAddition();

    // 読み残しがないか確認
    if (position !== expression.length) {
        throw new Error("計算式に不正な文字があります");
    }

    return result;
}

// 割り算方式
let selectedDivisionMode = "normal";

function openDivisionDialog() {
    if (divisionSetting === "ask") {
        document.getElementById("division-dialog").hidden = false;
        return;
    }

    selectedDivisionMode = divisionSetting;
    appendValue("/");
}

function closeDivisionDialog() {
    document.getElementById("division-dialog").hidden = true;
}

function selectDivisionMode(mode) {
    selectedDivisionMode = mode;

    closeDivisionDialog();

    appendValue("/");
}

// ===================================
// 計算結果の表示
// ===================================

// 計算結果の表示形式
function formatResult(result) {

    if (typeof result === "bigint") {
        return result.toString();
    }

    if (!Number.isFinite(result)) {
        throw new Error("計算結果が不正です");
    }

    return String(result);
}


function updateDisplay(value) {

    display.value = String(value);

    // 計算完了状態を解除
    display.dataset.calculated = "false";

    // 前回の結果進数を解除
    delete display.dataset.resultBase;

    renderDisplay();

    display.scrollLeft = display.scrollWidth;

    updateInputAvailability();
}


// =================================
// 画面表示用の式を作成
// =================================


function formatExpressionForDisplay(expression) {

    const defaultBase = getCurrentBase();

    let formatted = expression;

    // プログラマモードだけ進数名を表示する
    if (modeSelect.value === "programmer") {

        formatted = expression.replace(
            /(0[bB][01]+|0[oO][0-7]+|0[xX][0-9a-fA-F]+|[0-9][0-9,]*(?:\.[0-9]+)?)(?=\s*(?:<<|>>|[+\-*\/%&|^]))/g,

            function(token) {

                let base = defaultBase;
                let number = token;

                if (/^0b/i.test(token)) {
                    base = 2;
                    number = token.slice(2);

                } else if (/^0o/i.test(token)) {
                    base = 8;
                    number = token.slice(2);

                } else if (/^0x/i.test(token)) {
                    base = 16;
                    number = token.slice(2);
                }

                return number + "(" + base + "進数)";
            }
        );
    }

    // 接頭辞は画面表示から隠す
    formatted = formatted
        .replace(/0b/gi, "")
        .replace(/0o/gi, "")
        .replace(/0x/gi, "");

    // 演算子の表示変換
    formatted = formatted
        .replace(/\*/g, " × ")
        .replace(/\//g, " ÷ ")
        .replace(/%/g, " % ")
        .replace(/&/g, " AND ")
        .replace(/\|/g, " OR ")
        .replace(/\^/g, " XOR ");

    return formatted;
}



// =================================
// 表示用ディスプレイを更新
// =================================




function renderDisplay() {

    const visual = document.getElementById("display-visual");

    if (!visual) return;

    // 内部計算用の値
    const expression = String(display.value);

    // 画面表示用の値
    let visibleText = expression;

    const isCalculated =
        display.dataset.calculated === "true";

    const calculatorMode =
        document.getElementById("calculator-mode").value;

    const resultBase =
        display.dataset.resultBase || "";

    // =================================
    // カンマ表示
    // =================================

    if (isCalculated) {

        // 計算結果は10進数の場合だけ
        if (resultBase === "10") {
            visibleText = formatWithCommas(expression);
        }

    } else {

        // 入力中は10進数モードの場合だけ
        if (calculatorMode === "decimal") {
            visibleText =
                formatDecimalExpressionWithCommas(expression);
        }
    }

    // =================================
    // 進数名・AND・OR・XORの表示変換
    // =================================

    if (!isCalculated) {
        visibleText =
            formatExpressionForDisplay(visibleText);
    }

    // =================================
    // 画面に表示
    // =================================

    visual.textContent = visibleText;

    // 末尾までスクロール
    visual.scrollLeft = visual.scrollWidth;
}





// ===================================
// イコールボタン
// ===================================

// 10進数専用の通常計算

function calculateDecimal() {

    try {

        const expression = display.value
            .replace(/,/g, "")
            .trim();

        const result = evaluateExpression(expression);

        // 内部にはカンマなしで保存
        display.value = formatResult(result);

        // 10進数の計算結果として保存
        display.dataset.resultBase = "10";
        display.dataset.calculated = "true";

        // 画面表示
        renderDisplay();

        display.scrollLeft = display.scrollWidth;

    } catch (error) {

        alert("計算エラー：" + error.message);

    }
}


// 式の中にある数値から、2進数表示に必要な桁数を求める
function getExpressionBitWidth(expression, defaultBase) {

    const tokens = expression.match(
        /0[bBoOxX][0-9a-fA-F]+|[0-9a-fA-F]+/g
    ) || [];

    let maxWidth = 1;

    for (const token of tokens) {

        const value = parseBigIntNumber(token, defaultBase);

        let width = value < 0n
            ? (-value).toString(2).length
            : value.toString(2).length;

        // 2進数として入力された数字は先頭の0も桁数に含める
        if (token.toLowerCase().startsWith("0b")) {
            width = Math.max(width, token.length - 2);

        } else if (
            defaultBase === 2 &&
            !/^0[oOxX]/i.test(token)
        ) {
            width = Math.max(width, token.length);
        }

        maxWidth = Math.max(maxWidth, width);
    }

    return maxWidth;
}

// 計算ボタン


function calculate() {
    const mode = document.getElementById("calculator-mode").value;

    const expression = display.value
        .replace(/,/g, "")
        .trim();

    if (!expression) return;

    const hasPrefix = /0[bBoOxX]/i.test(expression);
    const hasBitwiseOperator = /[&|^]/.test(expression);
    const hasShiftOperator = /<<|>>/.test(expression);
    const hasDecimalPoint = expression.includes(".");

    try {
        let result;
        let resultText;

        // 計算前の式を保存
        const historyExpression = display.value;

        // 計算時の基本進数を保存
        const historyDefaultBase = getCurrentBase();

        const outputBase = mode === "decimal"
            ? 10
            : Number(document.getElementById("output-base").value);

        // BigInt整数計算を使うかどうか
        const useBigInt =
             hasPrefix ||
             mode !== "decimal" ||
             hasBitwiseOperator ||
             hasShiftOperator ||
             selectedDivisionMode === "remainder";

        if (hasShiftOperator && mode === "decimal") {
            throw new Error("シフト演算はITモードで使用してください");
        }

        if (useBigInt) {
            // 商＋余り方式では小数を扱わない
            if (hasDecimalPoint) {
                throw new Error(
                    "この計算方式では小数を使用できません"
                );
            }

            const divisions = [];

            result = evaluateBitwiseExpression(
                expression,
                getCurrentBase(),
                divisions
            );

            resultText = result
                .toString(outputBase)
                .toUpperCase();

            // 商＋余りの表示
            if (
                selectedDivisionMode === "remainder" &&
                divisions.length > 0
            ) {
                const lastDivision =
                    divisions[divisions.length - 1];

                const quotientText =
                    lastDivision.quotient
                        .toString(outputBase)
                        .toUpperCase();

                const remainderText =
                    lastDivision.remainder
                        .toString(outputBase)
                        .toUpperCase();

                resultText =
                    "商：" + quotientText +
                    "　余り：" + remainderText;
            }

        } else {
            // 通常の10進数計算
            result = evaluateExpression(expression);

            resultText = formatResult(result);
        }

        // =================================
        // 計算履歴を保存
        // =================================

        addCalculationHistory(
           historyExpression,
           resultText,
           historyDefaultBase,
           outputBase
        );


        // 計算結果を内部ディスプレイに保存
        display.value = String(resultText);

        // 次回の計算で再利用できるように保存
        // 計算結果の進数を接頭辞で保持し、別の進数モードでも値を正しく扱う
        if (outputBase === 2) {
            lastCalculationResult = "0b" + result.toString(2);
        } else if (outputBase === 8) {
            lastCalculationResult = "0o" + result.toString(8);
        } else if (outputBase === 16) {
            lastCalculationResult = "0x" + result.toString(16).toUpperCase();
        } else {
            lastCalculationResult = String(result);
        }

        // 計算結果の進数を保存
        display.dataset.resultBase = String(outputBase);

        // 計算完了状態にする
        display.dataset.calculated = "true";

        // 一時進数入力を解除
        resetTemporaryBase();

        // 画面表示を更新
        renderDisplay();


        document.getElementById("result-base-label").textContent =
            "結果：" + outputBase + "進数";

        display.scrollLeft = display.scrollWidth;

        updateInputAvailability();

        // 毎回選択モードでは、次の割り算も再度選択する
        if (divisionSetting === "ask") {
            selectedDivisionMode = "normal";
        }

    } catch (error) {
        alert("計算エラー：" + error.message);
    }
}

// 初期設定
changeCalculatorMode("decimal");

// ==================================
// ビット・バイト単位計算
// ==================================

function evaluateUnitExpression(expression) {

    // 空白を除去せず、トークン単位で読み取る
    const tokens = [];
    const pattern = /\s*(\d+|bits?|bytes?|[()+-])/gy;

    let position = 0;

    while (position < expression.length) {

        pattern.lastIndex = position;

        const match = pattern.exec(expression);

        if (!match) {
            throw new Error(
                "認識できない文字があります：" +
                expression.slice(position)
            );
        }

        tokens.push(match[1].toLowerCase());
        position = pattern.lastIndex;
    }

    let index = 0;

    function peek() {
        return tokens[index];
    }

    function consume() {
        return tokens[index++];
    }

    // 数値と単位をビット数に変換
    function parsePrimary() {

        const token = peek();

        if (token === "(") {

            consume();

            const value = parseExpression();

            if (consume() !== ")") {
                throw new Error("括弧が正しく閉じられていません");
            }

            return value;
        }

        if (!/^\d+$/.test(token || "")) {
            throw new Error("数字を入力してください");
        }

        const number = BigInt(consume());

        let unit = peek();

        if (unit === "bit" || unit === "bits") {
            consume();
            return number;
        }

        if (unit === "byte" || unit === "bytes") {
            consume();
            return number * 8n;
        }

        // 単位が省略された数値はbitとして扱う
        return number;
    }

    // 符号の処理
    function parseUnary() {

        if (peek() === "+") {
            consume();
            return parseUnary();
        }

        if (peek() === "-") {
            consume();
            return -parseUnary();
        }

        return parsePrimary();
    }

    // 加算・減算
    function parseExpression() {

        let value = parseUnary();

        while (peek() === "+" || peek() === "-") {

            const operator = consume();
            const right = parseUnary();

            if (operator === "+") {
                value += right;
            } else {
                value -= right;
            }
        }

        return value;
    }

    const result = parseExpression();

    if (index !== tokens.length) {
        throw new Error("式の形式が正しくありません");
    }

    return result;
}


// 単位計算ボタン
function calculateUnitExpression() {

    let expression = document.getElementById("display").value;

    try {
        const result = evaluateUnitExpression(expression);

        document.getElementById("unit-result").textContent =
            result.toString() + " bit";

    } catch (error) {

        document.getElementById("unit-result").textContent =
            "計算できません";
    }
}

// 上位単位の変換設定
const prefixUnits = {
    k: 1000n,
    M: 1000000n,
    G: 1000000000n
};

// 単位変換
function convertPrefix(prefix) {
    const display = document.getElementById("display");
    const resultArea = document.getElementById("prefix-result");

    // 接頭語ごとの倍率
    const prefixValues = {
        k: 1e3,   // キロ
        M: 1e6,   // メガ
        G: 1e9,   // ギガ
        m: 1e-3,  // ミリ
        "μ": 1e-6, // マイクロ
        n: 1e-9   // ナノ
    };

    // 接頭語の名称
    const prefixNames = {
        k: "キロ",
        M: "メガ",
        G: "ギガ",
        m: "ミリ",
        "μ": "マイクロ",
        n: "ナノ"
    };

    const value = Number(
        display.value.replace(/,/g, "")
    );

    if (!Number.isFinite(value)) {
        resultArea.textContent = "数値を入力してください。";
        return;
    }

    if (!(prefix in prefixValues)) {
        resultArea.textContent = "対応していない単位です。";
        return;
    }

    // 選択した接頭語への変換
    const result = value / prefixValues[prefix];

    resultArea.textContent =
        value + " → " +
        result + " " + prefix +
        "（" + prefixNames[prefix] + "）";
}

function togglePanel(panelId, button) {

    const panel = document.getElementById(panelId);

    panel.hidden = !panel.hidden;

    const title = panelId === "unit-content"
        ? "ビット・バイト計算"
        : "上位単位変換";

    button.textContent =
        (panel.hidden ? "＋ " : "－ ") + title;
}

//--------------------------------------------------------------
//                        オプション
//--------------------------------------------------------------

let divisionSetting = "ask";

function openOptions() {
    document.getElementById("calculator-options").hidden = false;
}

function closeOptions() {
    document.getElementById("calculator-options").hidden = true;
}

document.getElementById("division-setting")
    .addEventListener("change", function() {
        divisionSetting = this.value;
    });

//--------------------------------------------------------------
//                        カンマ
//--------------------------------------------------------------



function formatWithCommas(value) {

    const text = String(value);

    // 整数部分・小数部分・指数部分に分ける
    const match = text.match(
        /^(-?)(\d+)(\.\d+)?([eE][+-]?\d+)?$/
    );

    // 数値以外はそのまま返す
    if (!match) {
        return text;
    }

    const sign = match[1];
    const integerPart = match[2];
    const decimalPart = match[3] || "";
    const exponentPart = match[4] || "";

    // 3桁ごとにカンマを追加
    const formattedInteger = integerPart.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        ","
    );

    return sign + formattedInteger + decimalPart + exponentPart;
}


function formatDecimalExpressionWithCommas(expression) {

    // 進数接頭辞付きの数字は変更しない
    return String(expression).replace(
        /0[bB][01]+|0[oO][0-7]+|0[xX][0-9a-fA-F]+|\d+(?:\.\d*)?/g,

        function(token) {

            // 2進数・8進数・16進数の数字はそのまま
            if (/^0[bBoOxX]/.test(token)) {
                return token;
            }

            // 10進数の数字だけカンマを付ける
            return formatWithCommas(token);
        }
    );
}


/* =================================
   計算履歴の保存設定
================================= */

// localStorageに保存する名前
const HISTORY_STORAGE_KEY = "itCalculatorHistory";


/* =================================
   履歴を読み込む
================================= */

function getCalculationHistory() {

    try {

        const saved =
            localStorage.getItem(HISTORY_STORAGE_KEY);

        if (!saved) {
            return [];
        }

        const history = JSON.parse(saved);

        return Array.isArray(history) ? history : [];

    } catch (error) {

        console.error("履歴の読み込みに失敗しました", error);

        return [];
    }
}


/* =================================
   履歴を保存する
================================= */

function saveCalculationHistory(history) {

    try {

        localStorage.setItem(
            HISTORY_STORAGE_KEY,
            JSON.stringify(history)
        );

    } catch (error) {

        console.error("履歴の保存に失敗しました", error);

        alert("履歴を保存できませんでした。ブラウザの保存容量を確認してください。");
    }
}


/* =================================
   計算式を履歴用に変換
================================= */

function formatHistoryExpression(expression, defaultBase) {

    let formatted = String(expression);

    // 数値ごとに進数を判定して表示
    formatted = formatted.replace(
        /0[bB][01]+|0[oO][0-7]+|0[xX][0-9a-fA-F]+|[0-9A-Fa-f]+(?:\.[0-9]+)?/g,

        function(token) {

            let base = defaultBase;
            let number = token;

            if (/^0b/i.test(token)) {

                base = 2;
                number = token.slice(2);

            } else if (/^0o/i.test(token)) {

                base = 8;
                number = token.slice(2);

            } else if (/^0x/i.test(token)) {

                base = 16;
                number = token.slice(2);
            }

            const baseNames = {
                2: "2進数",
                8: "8進数",
                10: "10進数",
                16: "16進数"
            };

            return number + "(" + baseNames[base] + ")";
        }
    );

    // 演算子を見やすく変換
    formatted = formatted
        .replace(/\*/g, " × ")
        .replace(/\//g, " ÷ ")
        .replace(/%/g, " % ")
        .replace(/\+/g, " + ")
        .replace(/-/g, " - ")
        .replace(/&/g, " AND ")
        .replace(/\|/g, " OR ")
        .replace(/\^/g, " XOR ");

    return formatted;
}


/* =================================
   計算履歴を追加
================================= */

function addCalculationHistory(
    expression,
    result,
    defaultBase,
    resultBase
) {

    const baseNames = {
        2: "2進数",
        8: "8進数",
        10: "10進数",
        16: "16進数"
    };

    const formattedExpression =
        formatHistoryExpression(expression, defaultBase);

    const formattedResult =
        String(result);

    const resultText =
        formattedResult + "(" +
        (baseNames[resultBase] || resultBase + "進数") +
        ")";

    const historyItem = {
        expression: expression,
        result: formattedResult,
        defaultBase: defaultBase,
        resultBase: resultBase,
        displayText: formattedExpression + " = " + resultText,
        date: new Date().toLocaleString("ja-JP")
    };

    const history = getCalculationHistory();

    // 配列の最後に追加する
    history.push(historyItem);

    saveCalculationHistory(history);
}


/* =================================
   履歴一覧を表示
================================= */

function renderCalculationHistory() {

    const historyList =
        document.getElementById("history-list");

    if (!historyList) return;

    const history = getCalculationHistory();

    // いったん一覧を空にする
    historyList.replaceChildren();

    if (history.length === 0) {

        const emptyMessage =
            document.createElement("p");

        emptyMessage.className = "history-empty";
        emptyMessage.textContent =
            "まだ計算履歴はありません。";

        historyList.appendChild(emptyMessage);

        return;
    }

    // 古い履歴から新しい履歴の順番で表示
    history.forEach(function(item) {

        const historyElement =
            document.createElement("div");

        historyElement.className = "history-item";

        const formula =
            document.createElement("div");

        formula.textContent = item.displayText;

        const date =
            document.createElement("small");

        date.textContent = item.date || "";

        historyElement.appendChild(formula);
        historyElement.appendChild(date);

        historyList.appendChild(historyElement);
    });

    // 一番新しい履歴が見える位置まで移動
    historyList.scrollTop = historyList.scrollHeight;
}


/* =================================
   履歴ページを開く
================================= */

function openHistory() {

    renderCalculationHistory();

    document.getElementById("history-modal").hidden = false;
}


/* =================================
   履歴ページを閉じる
================================= */

function closeHistory() {

    document.getElementById("history-modal").hidden = true;
}


/* =================================
   履歴をすべて削除
================================= */

function clearHistory() {

    const confirmed = confirm(
        "すべての計算履歴を削除しますか？"
    );

    if (!confirmed) return;

    localStorage.removeItem(HISTORY_STORAGE_KEY);

    renderCalculationHistory();
}

// =====================================
// 計算結果の出力進数選択
// =====================================

function setOutputBase(base) {
    const outputBaseSelect =
        document.getElementById("output-base");

    if (!outputBaseSelect) return;

    // 既存のセレクトボックスの値を変更
    outputBaseSelect.value = String(base);

    // 選択中のボタンを更新
    updateOutputBaseButtons();
}


// ボタンの選択状態を更新
function updateOutputBaseButtons() {
    const outputBaseSelect =
        document.getElementById("output-base");

    if (!outputBaseSelect) return;

    const selectedBase = outputBaseSelect.value;

    document.querySelectorAll(".output-base-button")
        .forEach(button => {

            const isSelected =
                button.dataset.outputBase === selectedBase;

            button.classList.toggle("active", isSelected);

            button.setAttribute(
                "aria-pressed",
                String(isSelected)
            );
        });
}


// 初期表示時に選択状態を反映
document.addEventListener("DOMContentLoaded", function() {
    updateOutputBaseButtons();
});


/* =========================================
   キーボード専用入力機能
   画面上の数字・演算子ボタンに依存しない
========================================= */

function handleCalculatorKeyboard(event) {

    // IME変換中は処理しない
    if (event.isComposing) return;

    const target = event.target;

    // セレクトボックスなどの操作中は、ブラウザ標準の動作を優先する
    // モード選択中に矢印キーや数字キーを横取りしない
    if (
        target.matches(
            "select, textarea, input:not(#display), button"
        ) ||
        target.isContentEditable
    ) {
        return;
    }

    // Ctrl・Alt・Metaとの組み合わせはブラウザに任せる
    if (event.ctrlKey || event.altKey || event.metaKey) {
        return;
    }

    const key = event.key;

    // Tabキーまたは上矢印キーで前回の計算結果を呼び出す
    if (
        key === "Tab" ||
        key === "ArrowUp"
    ) {
        if (lastCalculationResult !== null) {
            event.preventDefault();
            event.stopImmediatePropagation();
            recallLastCalculationResult();
            return;
        }
    }

    // 数字
    const isNumber = /^[0-9]$/.test(key);

    // 16進数のA～F
    const isHexLetter = /^[a-f]$/i.test(key);

    // 演算子・括弧・小数点
    const operatorMap = {
        "+": "+",
        "-": "-",
        "*": "*",
        "/": "/",
        "%": "%",
        ".": ".",
        ",": ".",
        "(": "(",
        ")": ")",
        "&": "&",
        "|": "|",
        "^": "^",

        // シフト演算
        "<": "<<",
        ">": ">>"
    };

    const isOperator =
        Object.prototype.hasOwnProperty.call(operatorMap, key);

    // 操作キー
    const isEnter = key === "Enter";
    const isDelete = key === "Backspace";
    const isClear = key === "Escape";
    const isEquals = key === "=";

    // 電卓で使用しないキーは通常動作に任せる
    if (
        !isNumber &&
        !isHexLetter &&
        !isOperator &&
        !isEnter &&
        !isDelete &&
        !isClear &&
        !isEquals
    ) {
        return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    if (isNumber) {
        appendValue(key);
        return;
    }

    if (isHexLetter) {
        appendValue(key.toUpperCase());
        return;
    }

    if (isOperator) {
        appendValue(operatorMap[key]);
        return;
    }

    if (isDelete) {
        deleteLast();
        return;
    }

    if (isClear) {
        clearDisplay();
        return;
    }

    if (isEnter || isEquals) {
        calculate();
        return;
    }
}

// イベント登録
document.addEventListener(
    "keydown",
    handleCalculatorKeyboard,
    true
);


/* =====================================
   モードレスヘルプウィンドウ
===================================== */

const helpWindow = document.getElementById("help-window");
const helpOpenButton = document.getElementById("help-open-button");
const helpCloseButton = document.getElementById("help-close-button");
const helpHeader = document.getElementById("help-header");


// ヘルプを開く
function openHelp() {

    if (!helpWindow) return;

    helpWindow.hidden = false;

    helpWindow.setAttribute(
        "aria-hidden",
        "false"
    );
}


// ヘルプを閉じる
function closeHelp() {

    if (!helpWindow) return;

    helpWindow.hidden = true;

    helpWindow.setAttribute(
        "aria-hidden",
        "true"
    );
}


// ヘルプの開閉切り替え
function toggleHelp() {

    if (!helpWindow) return;

    if (helpWindow.hidden) {
        openHelp();
    } else {
        closeHelp();
    }
}


// 画面上の？ボタン
if (helpOpenButton) {

    helpOpenButton.addEventListener("click", function() {
        toggleHelp();
    });

}


// 画面上の×ボタン
if (helpCloseButton) {

    helpCloseButton.addEventListener("click", function() {
        closeHelp();
    });

}


// キーボードの ? または F1 で開閉
document.addEventListener("keydown", function(event) {

    if (event.isComposing) return;

    const target = event.target;

    // 文字入力中のフォームではヘルプショートカットを無効にする
    if (
        target.matches("textarea, input:not(#display)") ||
        target.isContentEditable
    ) {
        return;
    }

    // ? または F1
    if (
        event.key === "?" ||
        event.key === "F1"
    ) {

        event.preventDefault();
        event.stopPropagation();

        if (!event.repeat) {
            toggleHelp();
        }
    }

}, false);



// =====================================
// タイトルバーをドラッグして移動
// =====================================

let helpDragging = false;
let helpDragOffsetX = 0;
let helpDragOffsetY = 0;

helpHeader.addEventListener("pointerdown", function(event) {

    // 閉じるボタンを押した場合は移動しない
    if (event.target.closest("button")) return;

    helpDragging = true;

    const rect = helpWindow.getBoundingClientRect();

    helpDragOffsetX = event.clientX - rect.left;
    helpDragOffsetY = event.clientY - rect.top;

    helpHeader.setPointerCapture(event.pointerId);

    event.preventDefault();
});


helpHeader.addEventListener("pointermove", function(event) {

    if (!helpDragging) return;

    const maxLeft = window.innerWidth - helpWindow.offsetWidth;
    const maxTop = window.innerHeight - helpWindow.offsetHeight;

    const newLeft = Math.max(
        0,
        Math.min(
            event.clientX - helpDragOffsetX,
            maxLeft
        )
    );

    const newTop = Math.max(
        0,
        Math.min(
            event.clientY - helpDragOffsetY,
            maxTop
        )
    );

    helpWindow.style.left = newLeft + "px";
    helpWindow.style.top = newTop + "px";
});


function stopHelpDragging() {
    helpDragging = false;
}

helpHeader.addEventListener("pointerup", stopHelpDragging);
helpHeader.addEventListener("pointercancel", stopHelpDragging);

// 直前の計算結果を入力欄に呼び出す
function recallLastCalculationResult() {

    if (lastCalculationResult === null) {
        return;
    }

    // 現在の入力式を取得
    const expression = display.value.replace(/,/g, "");

    // 直前の文字を取得
    const lastChar = expression.slice(-1);

    // 入力欄が空、または計算直後なら結果だけを代入
    if (
        expression === "" ||
        display.dataset.calculated === "true"
    ) {
        updateDisplay(lastCalculationResult);
    }

    // 演算子または開き括弧の後なら、式の末尾に結果を追加
    else if (/(?:<<|>>|[+\-*/%&|^(])$/.test(expression)) {
        updateDisplay(expression + lastCalculationResult);
    }

    // 数値などの入力途中なら、結果で置き換える
    else {
        updateDisplay(lastCalculationResult);
    }

    // 計算結果ではなく、入力中の式として扱う
    display.dataset.calculated = "false";

    // 進数入力状態を通常に戻す
    resetTemporaryBase();

    renderDisplay();

    display.scrollLeft = display.scrollWidth;

    updateInputAvailability();
}

// シフト演算
function calculateShift(left, operator, right) {
    // シフト演算はBigIntで処理する
    const shiftCount = BigInt(right);

    if (shiftCount < 0n) {
        throw new Error("シフト数に負の値は指定できません");
    }

    if (operator === "<<") {
        return left << shiftCount;
    }

    if (operator === ">>") {
        return left >> shiftCount;
    }

    throw new Error("未対応のシフト演算子です");
}



function appendShiftOperator(operator) {

    // 対応する演算子だけ受け付ける
    if (operator !== "<<" && operator !== ">>") {
        return;
    }

    // プログラマモード以外では使用不可
    if (modeSelect.value !== "programmer") {
        return;
    }

    // 実際の数値が入力されていなければ拒否
    if (!hasCompletedOperandAtEnd(display.value)) {
        updateInputAvailability();
        return;
    }

    const expression =
        display.value.replace(/,/g, "").trim();

    // 空欄では入力できない
    if (expression === "") {
        return;
    }

    // 数字または閉じ括弧の直後だけ許可
    if (!/[0-9A-F)]$/i.test(expression)) {
        return;
    }

    // シフト演算子を追加
    updateDisplay(expression + operator);

    // 一時進数指定を解除
    temporaryBase = null;
    currentNumberHasPrefix = false;

    document.getElementById("input-base-status").textContent =
        "通常の進数入力";

    // 入力状態を更新
    updateDigitButtons(10);
    updateInputAvailability();
}


// =====================================
// ボタンクリック後のフォーカス管理
// =====================================

document.addEventListener("click", function(event) {

    const clickedButton = event.target.closest(
        ".buttons button, " +
        ".base-input-buttons button, " +
        ".mode-switch button"
    );

    if (!clickedButton) {
        return;
    }

    // ダイアログやヘルプ内のボタンは対象外
    if (
        clickedButton.closest("#help-window") ||
        clickedButton.closest("#division-dialog") ||
        clickedButton.closest("#history-modal")
    ) {
        return;
    }

    // ボタンのクリック処理が終わってから入力欄へ戻す
    requestAnimationFrame(() => {
        display.focus();
    });

});


/* =====================================
   数値が実際に入力されているか判定
===================================== */

function hasCompletedOperandAtEnd(expression) {

    expression = String(expression || "")
        .replace(/,/g, "")
        .trim();

    // 空欄なら false
    if (expression === "") {
        return false;
    }

    // 閉じ括弧で終わっていれば計算対象が存在する
    if (expression.endsWith(")")) {
        return true;
    }

    // 最後の演算子以降を取り出す
    const parts = expression.split(
        /<<|>>|[+\-*/%&|^()]/
    );

    const lastToken = parts[parts.length - 1].trim();

    if (lastToken === "") {
        return false;
    }

    // 進数接頭辞だけの場合は未入力と判定
    if (/^0[bBoOxX]$/.test(lastToken)) {
        return false;
    }

    // 2進数
    if (/^0b/i.test(lastToken)) {
        return /^0b[01]+$/i.test(lastToken);
    }

    // 8進数
    if (/^0o/i.test(lastToken)) {
        return /^0o[0-7]+$/i.test(lastToken);
    }

    // 16進数
    if (/^0x/i.test(lastToken)) {
        return /^0x[0-9a-f]+$/i.test(lastToken);
    }

    // 接頭辞がない数値
    return /^[0-9A-F]+$/i.test(lastToken);
}
