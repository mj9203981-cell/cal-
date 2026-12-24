import { useEffect, useRef } from 'react';
import {
  CalculatorState,
  Operator,
  formatDisplayValue,
} from '../utils/calculatorEngine';

interface CalculatorShellProps {
  state: CalculatorState;
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onToggleSign: () => void;
  onPercent: () => void;
  onOperator: (operator: Operator) => void;
  onEquals: () => void;
  onClear: () => void;
  onBackspace: () => void;
}

type KeyVariant = 'number' | 'util' | 'operator';

interface CalcKey {
  label: string;
  ariaLabel: string;
  variant: KeyVariant;
  wide?: boolean;
  action: () => void;
  operatorValue?: Operator;
}

function getDisplayFontClass(formatted: string): string {
  const len = formatted.length;
  if (len <= 6) return 'text-[clamp(2.5rem,min(13vw,9dvh),4.5rem)]';
  if (len <= 9) return 'text-[clamp(2.1rem,min(10.5vw,7.5dvh),3.5rem)]';
  if (len <= 12) return 'text-[clamp(1.75rem,min(8.5vw,6dvh),2.75rem)]';
  return 'text-[clamp(1.45rem,min(7vw,5dvh),2.2rem)]';
}

export function CalculatorShell({
  state,
  onDigit,
  onDecimal,
  onToggleSign,
  onPercent,
  onOperator,
  onEquals,
  onClear,
  onBackspace,
}: CalculatorShellProps) {
  const formattedDisplay = formatDisplayValue(state.displayValue);
  const displayFontClass = getDisplayFontClass(formattedDisplay);

  const handlersRef = useRef({
    onDigit,
    onDecimal,
    onToggleSign,
    onPercent,
    onOperator,
    onEquals,
    onClear,
    onBackspace,
  });
  handlersRef.current = {
    onDigit,
    onDecimal,
    onToggleSign,
    onPercent,
    onOperator,
    onEquals,
    onClear,
    onBackspace,
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key;
      const h = handlersRef.current;

      if (/^\d$/.test(key)) {
        event.preventDefault();
        h.onDigit(key);
        return;
      }
      if (key === '.') {
        event.preventDefault();
        h.onDecimal();
        return;
      }
      if (key === '+') {
        event.preventDefault();
        h.onOperator('+');
        return;
      }
      if (key === '-') {
        event.preventDefault();
        h.onOperator('-');
        return;
      }
      if (key === '*') {
        event.preventDefault();
        h.onOperator('×');
        return;
      }
      if (key === '/') {
        event.preventDefault();
        h.onOperator('÷');
        return;
      }
      if (key === '%') {
        event.preventDefault();
        h.onPercent();
        return;
      }
      if (key === 'Enter' || key === '=' || event.code === 'NumpadEnter') {
        event.preventDefault();
        h.onEquals();
        return;
      }
      if (key === 'Backspace') {
        event.preventDefault();
        h.onBackspace();
        return;
      }
      if (key === 'Escape' || key.toLowerCase() === 'c') {
        event.preventDefault();
        h.onClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const keys: CalcKey[] = [
    { label: 'C', ariaLabel: 'Clear', variant: 'util', action: onClear },
    { label: '±', ariaLabel: 'Toggle sign', variant: 'util', action: onToggleSign },
    { label: '%', ariaLabel: 'Percent', variant: 'util', action: onPercent },
    { label: '÷', ariaLabel: 'Divide', variant: 'operator', operatorValue: '÷', action: () => onOperator('÷') },

    { label: '7', ariaLabel: '7', variant: 'number', action: () => onDigit('7') },
    { label: '8', ariaLabel: '8', variant: 'number', action: () => onDigit('8') },
    { label: '9', ariaLabel: '9', variant: 'number', action: () => onDigit('9') },
    { label: '×', ariaLabel: 'Multiply', variant: 'operator', operatorValue: '×', action: () => onOperator('×') },

    { label: '4', ariaLabel: '4', variant: 'number', action: () => onDigit('4') },
    { label: '5', ariaLabel: '5', variant: 'number', action: () => onDigit('5') },
    { label: '6', ariaLabel: '6', variant: 'number', action: () => onDigit('6') },
    { label: '-', ariaLabel: 'Subtract', variant: 'operator', operatorValue: '-', action: () => onOperator('-') },

    { label: '1', ariaLabel: '1', variant: 'number', action: () => onDigit('1') },
    { label: '2', ariaLabel: '2', variant: 'number', action: () => onDigit('2') },
    { label: '3', ariaLabel: '3', variant: 'number', action: () => onDigit('3') },
    { label: '+', ariaLabel: 'Add', variant: 'operator', operatorValue: '+', action: () => onOperator('+') },

    { label: '0', ariaLabel: '0', variant: 'number', wide: true, action: () => onDigit('0') },
    { label: '.', ariaLabel: 'Decimal point', variant: 'number', action: onDecimal },
    { label: '=', ariaLabel: 'Equals', variant: 'operator', action: onEquals },
  ];

  return (
    <main
      className="mx-auto flex h-dvh w-full max-w-[360px] flex-col justify-between overflow-hidden bg-[#0D0D0F] px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] select-none"
      aria-label="Calculator"
    >
      {/* Display region scales cleanly to keep all 5 rows visible on short viewports */}
      <div
        className="flex min-h-[64px] flex-1 flex-col items-end justify-end pb-3 pr-1.5"
        role="region"
        aria-label="Calculator display"
      >
        <div
          className="min-h-[1.5rem] w-full truncate text-right font-mono text-[clamp(0.95rem,2.6dvh,1.25rem)] font-normal tracking-wide text-zinc-500 tabular-nums"
          aria-live="off"
          data-testid="calculator-expression"
        >
          {state.expression}
        </div>
        <output
          className={`mt-1 block w-full truncate text-right font-mono font-medium leading-[1.05] tracking-tight text-white tabular-nums transition-opacity duration-100 ${displayFontClass}`}
          aria-live="polite"
          data-testid="calculator-display"
        >
          {formattedDisplay}
        </output>
      </div>

      {/* 4-column × 5-row responsive button grid constrained to <= 72px per row */}
      <div
        className="grid shrink-0 grid-cols-4 gap-[clamp(8px,1.4dvh,12px)]"
        role="group"
        aria-label="Calculator keypad"
      >
        {keys.map((key) => {
          const isOperatorActive =
            Boolean(key.operatorValue) &&
            state.operator === key.operatorValue &&
            state.waitingForOperand;

          let colorClasses =
            'bg-[#1C1C1E] text-white hover:bg-[#27272A] active:bg-[#343438]';
          if (key.variant === 'util') {
            colorClasses =
              'bg-[#2C2C2E] text-zinc-100 hover:bg-[#3A3A3D] active:bg-[#48484B]';
          } else if (key.variant === 'operator') {
            colorClasses = isOperatorActive
              ? 'bg-white text-[#FF9F0A] hover:bg-zinc-100'
              : 'bg-[#FF9F0A] text-[#0D0D0F] hover:bg-[#FFB033] active:bg-[#FFC15C]';
          }

          return (
            <button
              key={key.ariaLabel}
              type="button"
              aria-label={key.ariaLabel}
              aria-pressed={key.operatorValue ? isOperatorActive : undefined}
              onClick={key.action}
              className={`flex min-h-[44px] h-[clamp(44px,10.4dvh,72px)] max-h-[72px] cursor-pointer items-center rounded-full font-mono text-[clamp(1.3rem,3.3dvh,1.85rem)] font-medium leading-none transition-transform duration-100 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                key.wide
                  ? 'col-span-2 w-full justify-start pl-[clamp(1.4rem,6vw,2rem)]'
                  : 'aspect-square w-full max-w-[72px] justify-self-center justify-center'
              } ${colorClasses}`}
            >
              {key.label}
            </button>
          );
        })}
      </div>
    </main>
  );
}
