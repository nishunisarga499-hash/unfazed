import React from 'react';
import clsx from 'clsx';

const formatMessageTime = (dateStr) => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const MessageBubble = ({ message, isOwn }) => {
  return (
    <div
      className={clsx(
        'flex w-full my-1.5',
        isOwn ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={clsx(
          'max-w-[78%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm text-sm relative break-words',
          isOwn
            ? 'bg-primary-600 text-white rounded-br-none'
            : 'bg-white text-gray-800 border border-gray-100 rounded-bl-none'
        )}
      >
        {!isOwn && message.senderRole && (
          <p className="text-[11px] font-semibold text-primary-600 mb-0.5 capitalize">
            {message.senderRole}
          </p>
        )}

        <p className="leading-relaxed whitespace-pre-wrap">{message.content}</p>

        <div
          className={clsx(
            'flex items-center justify-end gap-1 mt-1 text-[10px]',
            isOwn ? 'text-primary-100' : 'text-gray-400'
          )}
        >
          <span>{formatMessageTime(message.createdAt)}</span>
          {isOwn && (
            <span
              className={clsx(
                'ml-0.5 font-bold',
                message.read ? 'text-teal-200' : 'text-primary-200'
              )}
              title={message.read ? `Read ${formatMessageTime(message.readAt)}` : 'Delivered'}
            >
              {message.read ? '✓✓' : '✓'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
