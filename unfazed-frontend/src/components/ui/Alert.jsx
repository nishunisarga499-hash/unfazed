import React from 'react';
import clsx from 'clsx';

const variants = {
  error:   'bg-red-50 border-red-300 text-red-800',
  success: 'bg-green-50 border-green-300 text-green-800',
  info:    'bg-blue-50 border-blue-300 text-blue-800',
  warning: 'bg-yellow-50 border-yellow-300 text-yellow-800',
};

const Alert = ({ type = 'info', message, className = '' }) => {
  if (!message) return null;
  return (
    <div className={clsx('rounded-xl border px-4 py-3 text-sm', variants[type], className)}>
      {message}
    </div>
  );
};

export default Alert;
