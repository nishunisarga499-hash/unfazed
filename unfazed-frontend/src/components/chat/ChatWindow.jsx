import React, { useState, useEffect, useRef } from 'react';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';
import MessageBubble from './MessageBubble';
import {
  getMessagesAPI,
  sendMessageRestAPI,
  markMessagesReadAPI,
} from '../../api/chat';

const ChatWindow = ({
  conversation,
  onBack,
  onMessageSent,
}) => {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();

  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [typingUsers, setTypingUsers] = useState({});
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const conversationId = conversation?._id;

  // Participant details
  const isTherapist = user?.role === 'therapist';
  const partnerName = isTherapist
    ? conversation?.client?.name || 'Client'
    : conversation?.therapist?.name || 'Therapist';
  const partnerRole = isTherapist ? 'Client' : 'Therapist';

  // Load message history
  useEffect(() => {
    if (!conversationId) return;

    let isMounted = true;
    setLoading(true);

    getMessagesAPI(conversationId, { limit: 50 })
      .then((res) => {
        if (!isMounted) return;
        const fetched = res.data?.data?.messages || [];
        // Server returns in ascending order
        setMessages(fetched);
        // Mark messages as read
        markMessagesReadAPI(conversationId).catch(() => {});
      })
      .catch((err) => {
        console.error('Failed to load messages:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [conversationId]);

  // Join/leave conversation room and listen for socket events
  useEffect(() => {
    if (!socket || !conversationId) return;

    // Join room
    socket.emit('join_conversation', { conversationId }, (ack) => {
      if (ack?.error) {
        console.warn('Socket join room error:', ack.error);
      }
    });

    // Notify partner that messages have been read
    socket.emit('mark_read', { conversationId });

    // Handle incoming message
    const handleNewMessage = (newMsg) => {
      if (newMsg.conversation === conversationId) {
        setMessages((prev) => {
          // Avoid duplicate by _id or tempId
          if (prev.some((m) => m._id === newMsg._id)) return prev;
          return [...prev, newMsg];
        });

        // If from partner, mark read immediately
        if (newMsg.sender?._id !== user?._id && newMsg.sender !== user?._id) {
          socket.emit('mark_read', { conversationId });
          markMessagesReadAPI(conversationId).catch(() => {});
        }

        if (onMessageSent) onMessageSent(newMsg);
      }
    };

    // Handle read receipt updates
    const handleMessagesRead = ({ conversationId: cId, readAt, readerId }) => {
      if (cId === conversationId) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.sender === user?._id || m.sender?._id === user?._id) {
              return { ...m, read: true, readAt };
            }
            return m;
          })
        );
      }
    };

    // Handle typing events
    const handleTypingStart = ({ conversationId: cId, userId: typerId, userName }) => {
      if (cId === conversationId && typerId !== user?._id) {
        setTypingUsers((prev) => ({ ...prev, [typerId]: userName || 'Typing...' }));
      }
    };

    const handleTypingStop = ({ conversationId: cId, userId: typerId }) => {
      if (cId === conversationId) {
        setTypingUsers((prev) => {
          const next = { ...prev };
          delete next[typerId];
          return next;
        });
      }
    };

    socket.on('new_message', handleNewMessage);
    socket.on('messages_read', handleMessagesRead);
    socket.on('user_typing:start', handleTypingStart);
    socket.on('user_typing:stop', handleTypingStop);

    return () => {
      socket.emit('leave_conversation', { conversationId });
      socket.off('new_message', handleNewMessage);
      socket.off('messages_read', handleMessagesRead);
      socket.off('user_typing:start', handleTypingStart);
      socket.off('user_typing:stop', handleTypingStop);
    };
  }, [socket, conversationId, user?._id]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  // Handle typing indicator dispatch
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInputText(val);

    if (socket && conversationId) {
      socket.emit('typing_start', { conversationId });

      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing_stop', { conversationId });
      }, 2000);
    }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    const content = inputText.trim();
    if (!content || isSending || !conversationId) return;

    setIsSending(true);
    setInputText('');

    if (socket) {
      socket.emit('typing_stop', { conversationId });
    }

    const tempId = `temp_${Date.now()}`;
    const optimisticMsg = {
      _id: tempId,
      conversation: conversationId,
      sender: user?._id,
      senderRole: user?.role,
      content,
      read: false,
      createdAt: new Date().toISOString(),
    };

    // Optimistically show message
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      if (socket && isConnected) {
        // Send via socket
        socket.emit(
          'send_message',
          { conversationId, content, tempId },
          (ack) => {
            setIsSending(false);
            if (ack?.success && ack.message) {
              setMessages((prev) =>
                prev.map((m) => (m._id === tempId ? ack.message : m))
              );
              if (onMessageSent) onMessageSent(ack.message);
            } else if (ack?.error) {
              console.error('Socket send error:', ack.error);
            }
          }
        );
      } else {
        // Fallback to REST API
        const res = await sendMessageRestAPI(conversationId, { content });
        const confirmedMsg = res.data?.data?.message;
        setMessages((prev) =>
          prev.map((m) => (m._id === tempId ? confirmedMsg : m))
        );
        setIsSending(false);
        if (onMessageSent) onMessageSent(confirmedMsg);
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      setIsSending(false);
    }
  };

  const isTyping = Object.keys(typingUsers).length > 0;
  const typingNames = Object.values(typingUsers).join(', ');

  return (
    <div className="flex flex-col h-full bg-slate-50 border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-gray-200">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="md:hidden p-1.5 -ml-1.5 text-gray-500 hover:text-gray-800 rounded-lg hover:bg-gray-100"
              aria-label="Back to conversations"
            >
              ←
            </button>
          )}
          <div className="h-10 w-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm">
            {partnerName?.[0] || '?'}
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">{partnerName}</h3>
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="capitalize">{partnerRole}</span>
              <span>•</span>
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  isConnected ? 'bg-green-500' : 'bg-gray-400'
                }`}
                title={isConnected ? 'Real-time connected' : 'Connecting...'}
              />
              <span className="text-[11px] text-gray-400">
                {isConnected ? 'Real-time' : 'Reconnecting...'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-1">
        {loading ? (
          <div className="h-full flex items-center justify-center text-sm text-gray-400">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 text-sm">
            <span className="text-3xl mb-2">💬</span>
            <p>No messages yet.</p>
            <p className="text-xs text-gray-400 mt-1">
              Send a message to start communicating with {partnerName}.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn =
              msg.sender === user?._id ||
              msg.sender?._id === user?._id ||
              msg.senderModel === (user?.role === 'therapist' ? 'Therapist' : 'User');
            return (
              <MessageBubble
                key={msg._id || msg.createdAt}
                message={msg}
                isOwn={isOwn}
              />
            );
          })
        )}

        {/* Typing indicator */}
        {isTyping && (
          <div className="flex items-center gap-2 text-xs text-gray-500 italic py-1 px-2 animate-pulse">
            <span className="flex gap-1 items-center">
              <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce" />
              <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.4s]" />
            </span>
            <span>{typingNames} is typing...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSendMessage}
        className="p-3 bg-white border-t border-gray-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={handleInputChange}
          placeholder={`Type a message to ${partnerName}...`}
          className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default ChatWindow;
