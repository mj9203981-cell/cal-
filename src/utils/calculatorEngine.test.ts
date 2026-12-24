import test from 'node:test';
import assert from 'node:assert/strict';
import {
  backspace,
  clearAll,
  createInitialState,
  formatDisplayValue,
  inputDecimal,
  inputDigit,
  inputEquals,
  inputOperator,
  inputPercent,
  toggleSign,
  validatePin,
} from './calculatorEngine';

function typeDigits(state = createInitialState(), digits: string) {
  let next = state;
  for (const ch of digits) {
    next = inputDigit(next, ch);
  }
  return next;
}

test('performs basic arithmetic accurately', () => {
  let s = typeDigits(createInitialState(), '12');
  s = inputOperator(s, '+');
  s = typeDigits(s, '8');
  assert.equal(inputEquals(s, '1402').state.displayValue, '20');

  let sub = typeDigits(createInitialState(), '9');
  sub = inputOperator(sub, '-');
  sub = typeDigits(sub, '14');
  assert.equal(inputEquals(sub, '1402').state.displayValue, '-5');

  let mul = typeDigits(createInitialState(), '7');
  mul = inputOperator(mul, '×');
  mul = typeDigits(mul, '8');
  assert.equal(inputEquals(mul, '1402').state.displayValue, '56');

  let div = typeDigits(createInitialState(), '45');
  div = inputOperator(div, '÷');
  div = typeDigits(div, '9');
  assert.equal(inputEquals(div, '1402').state.displayValue, '5');
});

test('chains calculations and repeats equals', () => {
  let s = typeDigits(createInitialState(), '2');
  s = inputOperator(s, '+');
  s = typeDigits(s, '3');
  s = inputOperator(s, '+');
  assert.equal(s.displayValue, '5');
  s = typeDigits(s, '4');
  const res = inputEquals(s, '1402');
  assert.equal(res.state.displayValue, '9');
  assert.equal(res.shouldUnlock, false);

  // Repeat equals adds last operand (4)
  const repeat = inputEquals(res.state, '1402');
  assert.equal(repeat.state.displayValue, '13');
});

test('handles decimals cleanly and prevents floating-point noise', () => {
  let s = typeDigits(createInitialState(), '0');
  s = inputDecimal(s);
  s = inputDigit(s, '1');
  s = inputDecimal(s); // ignored duplicate dot
  assert.equal(s.displayValue, '0.1');
  s = inputOperator(s, '+');
  s = inputDecimal(s);
  s = inputDigit(s, '2');
  assert.equal(inputEquals(s, '1402').state.displayValue, '0.3');
});

test('handles percent both standalone and relative to + / -', () => {
  let standalone = typeDigits(createInitialState(), '50');
  standalone = inputPercent(standalone);
  assert.equal(standalone.displayValue, '0.5');

  let relative = typeDigits(createInitialState(), '200');
  relative = inputOperator(relative, '+');
  relative = typeDigits(relative, '10');
  relative = inputPercent(relative);
  assert.equal(relative.displayValue, '20');
  assert.equal(inputEquals(relative, '1402').state.displayValue, '220');
});

test('toggles sign and handles division by zero gracefully', () => {
  let s = typeDigits(createInitialState(), '5');
  s = toggleSign(s);
  assert.equal(s.displayValue, '-5');
  s = toggleSign(s);
  assert.equal(s.displayValue, '5');

  s = inputOperator(s, '÷');
  s = inputDigit(s, '0');
  const errResult = inputEquals(s, '1402');
  assert.equal(errResult.state.displayValue, 'Error');
  assert.equal(errResult.state.isError, true);
  assert.equal(errResult.shouldUnlock, false);

  // Recovers on next digit entry
  const recovered = inputDigit(errResult.state, '7');
  assert.equal(recovered.displayValue, '7');
  assert.equal(recovered.isError, false);
});

test('triggers vault unlock only on exact direct 4-digit PIN entry', () => {
  const pinEntry = typeDigits(createInitialState(), '1402');
  const unlock = inputEquals(pinEntry, '1402');
  assert.equal(unlock.shouldUnlock, true);
  assert.equal(unlock.state.displayValue, '0');

  // Wrong PIN evaluates silently as a normal number
  const wrongEntry = typeDigits(createInitialState(), '1234');
  const wrongRes = inputEquals(wrongEntry, '1402');
  assert.equal(wrongRes.shouldUnlock, false);
  assert.equal(wrongRes.state.displayValue, '1234');
  assert.equal(wrongRes.state.isError, false);

  // Arithmetic resulting in 1402 must NOT unlock
  let mathEntry = typeDigits(createInitialState(), '1400');
  mathEntry = inputOperator(mathEntry, '+');
  mathEntry = inputDigit(mathEntry, '2');
  const mathRes = inputEquals(mathEntry, '1402');
  assert.equal(mathRes.shouldUnlock, false);
  assert.equal(mathRes.state.displayValue, '1402');
});

test('supports leading-zero PINs and PIN validation', () => {
  assert.equal(validatePin('1402'), true);
  assert.equal(validatePin('0412'), true);
  assert.equal(validatePin('140'), false);
  assert.equal(validatePin('14022'), false);
  assert.equal(validatePin('14a2'), false);

  const leadingZero = typeDigits(createInitialState(), '0412');
  assert.equal(inputEquals(leadingZero, '0412').shouldUnlock, true);
});

test('formats display values and supports backspace and clear', () => {
  assert.equal(formatDisplayValue('1402'), '1402');
  assert.equal(formatDisplayValue('10000'), '10,000');
  assert.equal(formatDisplayValue('12345.67'), '12,345.67');
  assert.equal(formatDisplayValue('Error'), 'Error');

  let s = typeDigits(createInitialState(), '123');
  s = backspace(s);
  assert.equal(s.displayValue, '12');
  assert.equal(clearAll().displayValue, '0');
});
