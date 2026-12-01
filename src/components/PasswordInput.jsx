import React, { forwardRef, useState, useEffect } from 'react';

/**
 * Reusable password input with an accessible eye / eye-off visibility toggle.
 * Defaults to hidden (`false`) and automatically resets to hidden whenever
 * `value` is cleared/empty so secrets do not remain exposed on screen.
 */
const PasswordInput = forwardRef(function PasswordInput(
    {
        value = '',
        onChange,
        placeholder = 'Enter Password',
        className = '',
        wrapperClassName = '',
        ...rest
    },
    ref
) {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (!value) {
            setVisible(false);
        }
    }, [value]);

    return (
        <div className={`relative ${wrapperClassName}`}>
            <input
                ref={ref}
                type={visible ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className={`${className} pr-10`}
                {...rest}
            />
            <button
                type="button"
                tabIndex={-1}
                onClick={() => setVisible(v => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                title={visible ? 'Hide password' : 'Show password'}
                className="cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center p-1"
            >
                <img
                    src={visible ? '/icons/eyecross.png' : '/icons/eye.png'}
                    alt=""
                    width={22}
                    height={22}
                    className="w-5 h-5 object-contain"
                />
            </button>
        </div>
    );
});

export default PasswordInput;
