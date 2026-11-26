import React, { useState, useEffect, useRef } from 'react';
import { getAccent } from '../../utils/themeTokens.js';

const secondaryKey = 'bg-gray-300 hover:bg-gray-200 text-gray-900';

function Key({ children, onClick, className = '', color = 'bg-gray-700 hover:bg-gray-600 text-white' }) {
    return (
        <button type="button" onClick={onClick} className={`flex items-center justify-center text-xl font-medium rounded-full active:scale-95 transition-transform select-none cursor-pointer ${color} ${className}`}>
            {children}
        </button>
    );
}

export const CalculatorApp = ({ theme }) => {
    const accentTokens = getAccent(theme);
    const calculator = useRef(null);
    const [currentValue, setCurrentValue] = useState('0');
    const [previousValue, setPreviousValue] = useState(null);
    const [operator, setOperator] = useState(null);
    const [isNewInput, setIsNewInput] = useState(true);

    const handleNum = (numStr) => {
        if (isNewInput) {
            setCurrentValue(numStr);
            setIsNewInput(false);
        } else {
            setCurrentValue(currentValue === '0' && numStr !== '.' ? numStr : currentValue + numStr);
        }
    };

    const handleOp = (op) => {
        if (operator && !isNewInput) {
            setPreviousValue(calculate());
        } else {
            setPreviousValue(currentValue);
        }
        setOperator(op);
        setIsNewInput(true);
    };

    const calculate = () => {
        if (!operator || !previousValue) return;
        
        const prev = parseFloat(previousValue);
        const curr = parseFloat(currentValue);
        let result = 0;
        
        switch (operator) {
            case '+': result = prev + curr; break;
            case '-': result = prev - curr; break;
            case '*': result = prev * curr; break;
            case '/': result = curr === 0 ? 'Error' : prev / curr; break;
            default: return;
        }
        
        setCurrentValue(String(result));
        setPreviousValue(null);
        setOperator(null);
        setIsNewInput(true);
        return String(result);
    };

    const handleClear = () => {
        setCurrentValue('0');
        setPreviousValue(null);
        setOperator(null);
        setIsNewInput(true);
    };

    const handleToggleSign = () => {
        setCurrentValue(String(parseFloat(currentValue) * -1));
    };

    const handlePercent = () => {
        setCurrentValue(String(parseFloat(currentValue) / 100));
    };

    const handleKeyPress = (e) => {
        const key = e.key;
        if (e.ctrlKey || e.metaKey || e.altKey || !/^(\d|\.|\+|-|\*|\/|Enter|=|Backspace|Escape)$/.test(key)) return;
        if (key === 'Enter' && e.target.tagName === 'BUTTON') return;
        e.preventDefault();
        if (/^\d$/.test(key)) handleNum(key);
        if (key === '.') handleNum('.');
        if (key === '+' || key === '-' || key === '*' || key === '/') handleOp(key);
        if (key === 'Enter' || key === '=') calculate();
        if (key === 'Backspace') {
            setCurrentValue(currentValue.length > 1 ? currentValue.slice(0, -1) : '0');
        }
        if (key === 'Escape') handleClear();
    };

    useEffect(() => { calculator.current?.focus({ preventScroll: true }); }, []);

    return (
        <div ref={calculator} tabIndex={0} onKeyDown={handleKeyPress} className="flex flex-col h-full w-full bg-gray-900 p-4">
            {/* Display Area */}
            <div className="flex-1 flex items-end justify-end pb-4 pr-2">
                <span className="text-white text-6xl font-light tracking-tight truncate max-w-full">
                    {currentValue}
                </span>
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-4 gap-3 grid-rows-5 h-2/3 max-h-[400px]">
                <Key onClick={handleClear} color={secondaryKey}>{currentValue === '0' ? 'AC' : 'C'}</Key>
                <Key onClick={handleToggleSign} color={secondaryKey}>+/-</Key>
                <Key onClick={handlePercent} color={secondaryKey}>%</Key>
                <Key onClick={() => handleOp('/')} color={accentTokens.btnPrimary}>÷</Key>

                <Key onClick={() => handleNum('7')}>7</Key>
                <Key onClick={() => handleNum('8')}>8</Key>
                <Key onClick={() => handleNum('9')}>9</Key>
                <Key onClick={() => handleOp('*')} color={accentTokens.btnPrimary}>×</Key>

                <Key onClick={() => handleNum('4')}>4</Key>
                <Key onClick={() => handleNum('5')}>5</Key>
                <Key onClick={() => handleNum('6')}>6</Key>
                <Key onClick={() => handleOp('-')} color={accentTokens.btnPrimary}>-</Key>

                <Key onClick={() => handleNum('1')}>1</Key>
                <Key onClick={() => handleNum('2')}>2</Key>
                <Key onClick={() => handleNum('3')}>3</Key>
                <Key onClick={() => handleOp('+')} color={accentTokens.btnPrimary}>+</Key>

                <Key onClick={() => handleNum('0')} className="col-span-2 justify-start pl-8">0</Key>
                <Key onClick={() => handleNum('.')}>.</Key>
                <Key onClick={calculate} color={accentTokens.btnPrimary}>=</Key>
            </div>
        </div>
    );
};
