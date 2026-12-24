export type Operator = '+' | '-' | '×' | '÷';

export interface CalculatorState {
  displayValue: string;
  previousValue: number | null;
  operator: Operator | null;
  waitingForOperand: boolean;
  expression: string;
  lastOperator: Operator | null;
  lastOperand: number | null;
  rawPinBuffer: string;
  isError: boolean;
}

export interface CalculatorActionResult {
  state: CalculatorState;
  shouldUnlock: boolean;
}

const MAX_INPUT_DIGITS = 12;

export function createInitialState(): CalculatorState {
  return {
    displayValue: '0',
    previousValue: null,
    operator: null,
    waitingForOperand: false,
    expression: '',
    lastOperator: null,
    lastOperand: null,
    rawPinBuffer: '',
    isError: false,
  };
}

export function validatePin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function formatNumericResult(value: number): string {
  if (!Number.isFinite(value)) {
    return 'Error';
  }
  const normalized = Object.is(value, -0) || Math.abs(value) === 0 ? 0 : value;
  const abs = Math.abs(normalized);

  if (abs !== 0 && (abs >= 1e12 || abs < 1e-7)) {
    return normalized.toExponential(6).replace(/\.?0+e/, 'e');
  }

  // Strip IEEE-754 artifacts such as 0.1 + 0.2 = 0.30000000000000004
  const rounded = Number(normalized.toPrecision(12));
  return String(rounded);
}

export function formatDisplayValue(raw: string): string {
  if (raw === 'Error' || raw === 'NaN' || raw === 'Infinity' || raw === '-Infinity') {
    return 'Error';
  }
  if (raw.includes('e') || raw.includes('E')) {
    return raw;
  }

  const isNegative = raw.startsWith('-');
  const unsigned = isNegative ? raw.slice(1) : raw;
  const hasDecimal = unsigned.includes('.');
  const [intPart, decPart] = hasDecimal ? unsigned.split('.') : [unsigned, ''];

  // Keep 4-digit numbers unpunctuated so entries like 1402 stay clean
  const formattedInt =
    intPart.length >= 5
      ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      : intPart;

  const prefix = isNegative ? '-' : '';
  return hasDecimal ? `${prefix}${formattedInt}.${decPart}` : `${prefix}${formattedInt}`;
}

export function computeOperation(left: number, operator: Operator, right: number): number | null {
  switch (operator) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      if (right === 0) return null;
      return left / right;
  }
}

export function clearAll(): CalculatorState {
  return createInitialState();
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (!/^\d$/.test(digit)) return state;

  if (state.isError) {
    return {
      ...createInitialState(),
      displayValue: digit,
      rawPinBuffer: digit,
    };
  }

  if (state.waitingForOperand) {
    // Only allow raw PIN buffer when starting fresh (no pending arithmetic op)
    const nextPinBuffer = state.operator === null ? digit : '';
    return {
      ...state,
      displayValue: digit,
      waitingForOperand: false,
      expression: state.operator === null ? '' : state.expression,
      rawPinBuffer: nextPinBuffer,
    };
  }

  const currentUnsignedDigits = state.displayValue.replace('-', '').replace('.', '');
  if (currentUnsignedDigits.length >= MAX_INPUT_DIGITS) {
    return state;
  }

  const nextDisplay =
    state.displayValue === '0'
      ? digit
      : state.displayValue === '-0'
        ? `-${digit}`
        : `${state.displayValue}${digit}`;

  const nextPinBuffer =
    state.operator === null ? `${state.rawPinBuffer}${digit}`.slice(-12) : '';

  return {
    ...state,
    displayValue: nextDisplay,
    rawPinBuffer: nextPinBuffer,
  };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.isError) {
    return {
      ...createInitialState(),
      displayValue: '0.',
      rawPinBuffer: '',
    };
  }

  if (state.waitingForOperand) {
    return {
      ...state,
      displayValue: '0.',
      waitingForOperand: false,
      expression: state.operator === null ? '' : state.expression,
      rawPinBuffer: '',
    };
  }

  if (state.displayValue.includes('.')) {
    return { ...state, rawPinBuffer: '' };
  }

  return {
    ...state,
    displayValue: `${state.displayValue}.`,
    rawPinBuffer: '',
  };
}

export function toggleSign(state: CalculatorState): CalculatorState {
  if (state.isError) return state;

  if (state.displayValue === '0' || state.displayValue === '0.') {
    return { ...state, rawPinBuffer: '' };
  }

  const nextDisplay = state.displayValue.startsWith('-')
    ? state.displayValue.slice(1)
    : `-${state.displayValue}`;

  return {
    ...state,
    displayValue: nextDisplay,
    waitingForOperand: false,
    rawPinBuffer: '',
  };
}

export function inputPercent(state: CalculatorState): CalculatorState {
  if (state.isError) return state;

  const currentValue = parseFloat(state.displayValue);
  if (!Number.isFinite(currentValue)) return state;

  // Authentic mobile calculator percent behavior: relative to left operand for + and -
  const percentValue =
    state.previousValue !== null && (state.operator === '+' || state.operator === '-')
      ? (state.previousValue * currentValue) / 100
      : currentValue / 100;

  return {
    ...state,
    displayValue: formatNumericResult(percentValue),
    waitingForOperand: false,
    rawPinBuffer: '',
  };
}

export function inputOperator(state: CalculatorState, nextOperator: Operator): CalculatorState {
  if (state.isError) return state;

  const inputValue = parseFloat(state.displayValue);
  if (!Number.isFinite(inputValue)) return state;

  if (state.operator && state.waitingForOperand) {
    return {
      ...state,
      operator: nextOperator,
      expression: `${formatNumericResult(state.previousValue ?? inputValue)} ${nextOperator}`,
      rawPinBuffer: '',
    };
  }

  if (state.previousValue === null) {
    return {
      ...state,
      previousValue: inputValue,
      operator: nextOperator,
      waitingForOperand: true,
      expression: `${formatNumericResult(inputValue)} ${nextOperator}`,
      lastOperator: null,
      lastOperand: null,
      rawPinBuffer: '',
    };
  }

  if (state.operator) {
    const computed = computeOperation(state.previousValue, state.operator, inputValue);
    if (computed === null || !Number.isFinite(computed)) {
      return {
        ...createInitialState(),
        displayValue: 'Error',
        expression: `${formatNumericResult(state.previousValue)} ${state.operator} ${formatNumericResult(inputValue)}`,
        isError: true,
      };
    }

    const formatted = formatNumericResult(computed);
    return {
      ...state,
      displayValue: formatted,
      previousValue: computed,
      operator: nextOperator,
      waitingForOperand: true,
      expression: `${formatted} ${nextOperator}`,
      lastOperator: null,
      lastOperand: null,
      rawPinBuffer: '',
    };
  }

  return {
    ...state,
    previousValue: inputValue,
    operator: nextOperator,
    waitingForOperand: true,
    expression: `${formatNumericResult(inputValue)} ${nextOperator}`,
    rawPinBuffer: '',
  };
}

export function inputEquals(state: CalculatorState, secretPin: string): CalculatorActionResult {
  if (state.isError) {
    return { state: createInitialState(), shouldUnlock: false };
  }

  // Trigger vault only on a clean, direct 4-digit PIN entry with no pending operator
  if (
    state.operator === null &&
    !state.waitingForOperand &&
    validatePin(secretPin) &&
    state.rawPinBuffer === secretPin
  ) {
    return {
      state: createInitialState(),
      shouldUnlock: true,
    };
  }

  const inputValue = parseFloat(state.displayValue);
  if (!Number.isFinite(inputValue)) {
    return { state: { ...state, rawPinBuffer: '' }, shouldUnlock: false };
  }

  if (state.operator !== null && state.previousValue !== null) {
    const computed = computeOperation(state.previousValue, state.operator, inputValue);
    const expr = `${formatNumericResult(state.previousValue)} ${state.operator} ${formatNumericResult(inputValue)} =`;

    if (computed === null || !Number.isFinite(computed)) {
      return {
        state: {
          ...createInitialState(),
          displayValue: 'Error',
          expression: expr,
          isError: true,
        },
        shouldUnlock: false,
      };
    }

    return {
      state: {
        displayValue: formatNumericResult(computed),
        previousValue: null,
        operator: null,
        waitingForOperand: true,
        expression: expr,
        lastOperator: state.operator,
        lastOperand: inputValue,
        rawPinBuffer: '',
        isError: false,
      },
      shouldUnlock: false,
    };
  }

  // Support repeating the previous operation when pressing '=' repeatedly
  if (state.lastOperator !== null && state.lastOperand !== null) {
    const computed = computeOperation(inputValue, state.lastOperator, state.lastOperand);
    const expr = `${formatNumericResult(inputValue)} ${state.lastOperator} ${formatNumericResult(state.lastOperand)} =`;

    if (computed === null || !Number.isFinite(computed)) {
      return {
        state: {
          ...createInitialState(),
          displayValue: 'Error',
          expression: expr,
          isError: true,
        },
        shouldUnlock: false,
      };
    }

    return {
      state: {
        ...state,
        displayValue: formatNumericResult(computed),
        waitingForOperand: true,
        expression: expr,
        rawPinBuffer: '',
      },
      shouldUnlock: false,
    };
  }

  // Wrong PIN or plain number: silently evaluate as a normal number with zero hints
  return {
    state: {
      ...state,
      displayValue: formatNumericResult(inputValue),
      waitingForOperand: true,
      expression: '',
      rawPinBuffer: '',
    },
    shouldUnlock: false,
  };
}

export function backspace(state: CalculatorState): CalculatorState {
  if (state.isError) return createInitialState();
  if (state.waitingForOperand) return state;

  const trimmed =
    state.displayValue.length <= 1 || (state.displayValue.startsWith('-') && state.displayValue.length === 2)
      ? '0'
      : state.displayValue.slice(0, -1);

  return {
    ...state,
    displayValue: trimmed,
    rawPinBuffer: state.operator === null ? state.rawPinBuffer.slice(0, -1) : '',
  };
}
