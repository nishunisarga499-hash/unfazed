import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import ChatWindow from '../../components/chat/ChatWindow';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import {
  getConversationsAPI,
  getOrCreateConversationAPI,
} from '../../api/chat';
import { listClientsAPI } from '../../api/client';
import clsx from 'clsx';

const formatChatTimestamp = (dateStr) => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

const ChatPage = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [availableClients, setAvailableClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(false);

  const isTherapist = user?.role === 'therapist';
  const targetClientId = searchParams.get('clientId');
  const targetTherapistId = searchParams.get('therapistId');
  const targetConversationId = searchParams.get('conversationId');

  const openNewChatModal = async () => {
    setIsNewChatModalOpen(true);
    if (availableClients.length === 0) {
      setLoadingClients(true);
      try {
        const res = await listClientsAPI({ limit: 50 });
        setAvailableClients(res.data?.data?.clients || []);
      } catch (err) {
        console.error('Failed to load clients for new chat:', err);
      } finally {
        setLoadingClients(false);
      }
    }
  };

  const handleStartChatWithClient = async (client) => {
    setIsNewChatModalOpen(false);
    await initiateConversationWithPartner({ clientId: client._id });
  };

  const fetchConversations = async () => {
    try {
      setLoading(true);
      const res = await getConversationsAPI();
      const list = res.data?.data?.conversations || [];
      setConversations(list);

      // Resolve initial active conversation
      if (targetConversationId) {
        const found = list.find((c) => c._id === targetConversationId);
        if (found) setActiveConversation(found);
      } else if (targetClientId && isTherapist) {
        // Find or create conversation with this client
        initiateConversationWithPartner({ clientId: targetClientId });
      } else if (targetTherapistId && !isTherapist) {
        // Find or create conversation with this therapist
        initiateConversationWithPartner({ therapistId: targetTherapistId });
      } else if (list.length > 0 && window.innerWidth >= 768 && !activeConversation) {
        // Auto-select first conversation on desktop
        setActiveConversation(list[0]);
      }
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setLoading(false);
    }
  };

  const initiateConversationWithPartner = async (payload) => {
    try {
      const res = await getOrCreateConversationAPI(payload);
      const conv = res.data?.data?.conversation;
      if (conv) {
        setConversations((prev) => {
          if (!prev.some((c) => c._id === conv._id)) {
            return [conv, ...prev];
          }
          return prev;
        });
        setActiveConversation(conv);
      }
    } catch (err) {
      console.error('Failed to initiate conversation:', err);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, []);

  // Socket listener for new message preview in conversation list
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (newMsg) => {
      setConversations((prev) => {
        const index = prev.findIndex((c) => c._id === newMsg.conversation);
        if (index === -1) return prev;

        const updated = { ...prev[index] };
        updated.lastMessage = newMsg.content;
        updated.lastMessageAt = newMsg.createdAt;

        // If not the active conversation, increment unread count
        if (activeConversation?._id !== newMsg.conversation) {
          if (isTherapist) {
            updated.unreadTherapistCount = (updated.unreadTherapistCount || 0) + 1;
          } else {
            updated.unreadClientCount = (updated.unreadClientCount || 0) + 1;
          }
        }

        // Move updated conversation to top
        const rest = prev.filter((c) => c._id !== newMsg.conversation);
        return [updated, ...rest];
      });
    };

    socket.on('new_message', handleNewMessage);

    return () => {
      socket.off('new_message', handleNewMessage);
    };
  }, [socket, activeConversation?._id, isTherapist]);

  const handleSelectConversation = (conv) => {
    setActiveConversation(conv);
    setSearchParams({ conversationId: conv._id });

    // Clear local unread count
    setConversations((prev) =>
      prev.map((c) => {
        if (c._id === conv._id) {
          return {
            ...c,
            unreadTherapistCount: isTherapist ? 0 : c.unreadTherapistCount,
            unreadClientCount: !isTherapist ? 0 : c.unreadClientCount,
          };
        }
        return c;
      })
    );
  };

  const filteredConversations = conversations.filter((c) => {
    const partner = isTherapist ? c.client?.name : c.therapist?.name;
    return (partner || '').toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <DashboardLayout>
      <div className="h-[calc(100vh-140px)] flex flex-col">
        {/* Page Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Messages & Chat</h1>
            <p className="text-xs text-gray-500">
              End-to-end communication with your {isTherapist ? 'clients' : 'therapist'}.
            </p>
          </div>
          {isTherapist && (
            <button
              onClick={openNewChatModal}
              className="btn-primary text-xs flex items-center gap-1.5 py-2 px-3 shadow-sm"
            >
              <span>💬</span>
              <span>New Conversation</span>
            </button>
          )}
        </div>

        {/* Main Chat Container */}
        <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-2xl shadow-sm flex overflow-hidden">
          {/* Left Column: Conversations List */}
          <div
            className={clsx(
              'w-full md:w-80 lg:w-96 border-r border-gray-200 flex flex-col bg-white',
              activeConversation ? 'hidden md:flex' : 'flex'
            )}
          >
            {/* Search */}
            <div className="p-3.5 border-b border-gray-200">
              <input
                type="text"
                placeholder="Search conversations..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3.5 py-2 text-xs focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 bg-gray-50"
              />
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              {loading && conversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">Loading chats...</div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  <span className="text-2xl block mb-2">💬</span>
                  {searchTerm ? 'No matching conversations' : 'No active conversations yet'}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const partner = isTherapist ? conv.client : conv.therapist;
                  const partnerName = partner?.name || (isTherapist ? 'Client' : 'Therapist');
                  const unreadCount = isTherapist
                    ? conv.unreadTherapistCount || 0
                    : conv.unreadClientCount || 0;
                  const isSelected = activeConversation?._id === conv._id;

                  return (
                    <div
                      key={conv._id}
                      onClick={() => handleSelectConversation(conv)}
                      className={clsx(
                        'p-3.5 flex items-center gap-3 cursor-pointer transition-colors relative',
                        isSelected
                          ? 'bg-primary-50/70 border-r-2 border-primary-600'
                          : 'hover:bg-gray-50'
                      )}
                    >
                      <div className="h-10 w-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {partnerName[0] || '?'}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="font-semibold text-xs text-gray-900 truncate">
                            {partnerName}
                          </h4>
                          <span className="text-[10px] text-gray-400 flex-shrink-0">
                            {formatChatTimestamp(conv.lastMessageAt || conv.updatedAt)}
                          </span>
                        </div>

                        <p className="text-xs text-gray-500 truncate mt-0.5">
                          {conv.lastMessage || 'No messages yet'}
                        </p>
                      </div>

                      {unreadCount > 0 && (
                        <span className="flex-shrink-0 bg-primary-600 text-white rounded-full h-5 min-w-[20px] px-1.5 flex items-center justify-center text-[10px] font-bold">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Chat Window */}
          <div
            className={clsx(
              'flex-1 flex flex-col bg-slate-50 min-w-0',
              !activeConversation ? 'hidden md:flex' : 'flex'
            )}
          >
            {activeConversation ? (
              <ChatWindow
                conversation={activeConversation}
                onBack={() => setActiveConversation(null)}
                onMessageSent={(msg) => {
                  // Keep preview updated
                  setConversations((prev) =>
                    prev.map((c) =>
                      c._id === activeConversation._id
                        ? { ...c, lastMessage: msg.content, lastMessageAt: msg.createdAt }
                        : c
                    )
                  );
                }}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400">
                <div className="h-16 w-16 rounded-full bg-primary-50 text-primary-600 flex items-center justify-center text-2xl mb-4">
                  💬
                </div>
                <h3 className="font-semibold text-gray-800 text-base mb-1">
                  Select a Conversation
                </h3>
                <p className="text-xs text-gray-500 max-w-sm">
                  Choose a conversation from the left sidebar to start messaging in real time.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New Conversation Modal for Therapist */}
      {isNewChatModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xl">💬</span>
                <h3 className="text-base font-bold text-gray-900">Start New Conversation</h3>
              </div>
              <button
                onClick={() => setIsNewChatModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-500 mb-3">
              Select a client to initiate or resume an end-to-end conversation:
            </p>

            <div className="max-h-64 overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-xl">
              {loadingClients ? (
                <div className="p-6 text-center text-xs text-gray-400">Loading clients...</div>
              ) : availableClients.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">No active clients found.</div>
              ) : (
                availableClients.map((client) => (
                  <div
                    key={client._id}
                    onClick={() => handleStartChatWithClient(client)}
                    className="p-3 flex items-center justify-between hover:bg-primary-50/60 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                        {client.name?.[0] || 'C'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900 truncate">{client.name}</p>
                        <p className="text-[11px] text-gray-400 truncate">{client.email}</p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-primary-600">Chat →</span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setIsNewChatModalOpen(false)}
                className="btn-secondary text-xs px-4 py-2"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default ChatPage;
