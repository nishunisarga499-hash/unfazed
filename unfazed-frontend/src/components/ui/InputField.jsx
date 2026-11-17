import React from 'react';
import clsx from 'clsx';

const InputField = ({ label, error, className = '', ...props }) => (
  <div className="flex flex-col gap-1">
    {label && <label className="text-sm font-medium text-gray-700">{label}</label>}
    <input
      className={clsx(
        'input-field',
        error && 'border-red-400 focus:border-red-400 focus:ring-red-400',
        className
      )}
      {...props}
    />
    {error && <p className="text-xs text-red-600">{error}</p>}
  </div>
);

export default InputField;
