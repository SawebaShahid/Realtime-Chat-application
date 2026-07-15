import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { User, Message, ChatSession } from '../types.js';
import { chatService, userService } from '../services/api.js';
import Sidebar from '../components/Sidebar.js';
import ChatPanel from '../components/ChatPanel.js';
import ChatRoom from '../components/ChatRoom.js';
import SettingsPanel from '../components/SettingsPanel.js';
import GroupModal from '../components/GroupModal.js';

export default function Dashboard() {
  const { user, socket } = useAuth();

  const [activeTab, setActiveTab] = useState<'home' | 'chats' | 'groups' | 'settings'>('home');
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<User[]>([]);
  const [selectedSession, setSelectedSession] = useState<any | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  
  // Real-Time States
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [isPartnerTyping, setIsPartnerTyping] = useState(false);
  const [typingPartnerName, setTypingPartnerName] = useState<string | null>(null);

  // 1. Initial Load of Directories and Recent Chats
  const loadInitialData = async () => {
    try {
      const usersData = await userService.getUsers();
      setDirectoryUsers(usersData);

      const sessionsData = await chatService.getRecentChats();
      setSessions(sessionsData);
    } catch (err) {
      console.error('Error loading initial workspace data:', err);
    }
  };

  useEffect(() => {
    if (user) {
      loadInitialData();
    }
  }, [user, activeTab]);

  // 2. Fetch messages whenever the active conversation changes
  useEffect(() => {
    const fetchChatMessages = async () => {
      if (!selectedSession) return;

      // Clear typing indicator for safety
      setIsPartnerTyping(false);
      setTypingPartnerName(null);

      try {
        const history = await chatService.getMessages({
          receiverId: selectedSession.type === 'private' ? selectedSession.id : undefined,
          groupId: selectedSession.type === 'group' ? selectedSession.id : undefined
        });
        setMessages(history);

        // Mark messages as seen
        if (socket) {
          socket.emit('mark_seen', {
            senderId: user?.id,
            receiverId: selectedSession.type === 'private' ? selectedSession.id : undefined,
            groupId: selectedSession.type === 'group' ? selectedSession.id : undefined
          });
        }

        // Optimistically clear local unread count
        setSessions(prev =>
          prev.map(s => s.id === selectedSession.id ? { ...s, unreadCount: 0 } : s)
        );
      } catch (err) {
        console.error('Error loading chat history:', err);
      }
    };

    fetchChatMessages();

    // Socket Room Joining
    if (socket && selectedSession) {
      socket.emit('join_chat', selectedSession.id);

      return () => {
        socket.emit('leave_chat', selectedSession.id);
      };
    }
  }, [selectedSession, socket, user]);

  // 3. Establish Real-Time WebSocket Listeners
  useEffect(() => {
    if (!socket || !user) return;

    // Handle incoming messages
    const handleReceiveMessage = (msg: Message) => {
      // Check if message belongs to the currently active room
      const isCurrentPrivate = selectedSession && selectedSession.type === 'private' && 
                               ((msg.senderId === selectedSession.id && msg.receiverId === user.id) ||
                                (msg.senderId === user.id && msg.receiverId === selectedSession.id));
      
      const isCurrentGroup = selectedSession && selectedSession.type === 'group' && msg.groupId === selectedSession.id;

      if (isCurrentPrivate || isCurrentGroup) {
        setMessages(prev => {
          // Prevent duplicates
          if (prev.some(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });

        // Trigger seen receipt back to sender immediately
        socket.emit('mark_seen', {
          senderId: user.id,
          receiverId: selectedSession?.type === 'private' ? selectedSession.id : undefined,
          groupId: selectedSession?.type === 'group' ? selectedSession.id : undefined
        });
      }

      // Re-fetch chat sessions list to update the sidebar unreads/ordering
      chatService.getRecentChats().then(updatedSessions => {
        setSessions(updatedSessions);
      });
    };

    // Handle update in messages read status
    const handleConversationSeen = (data: { senderId: string; receiverId?: string; groupId?: string }) => {
      // If we are looking at the same conversation, update visual checks
      if (selectedSession && selectedSession.type === 'private' && data.senderId === selectedSession.id) {
        setMessages(prev => prev.map(m => m.senderId === user.id ? { ...m, seen: true } : m));
      }
    };

    // Typing activity trackers
    const handleUserTyping = (data: { senderId: string; receiverId?: string; groupId?: string; senderName: string }) => {
      if (selectedSession) {
        if (selectedSession.type === 'private' && data.senderId === selectedSession.id) {
          setIsPartnerTyping(true);
        } else if (selectedSession.type === 'group' && data.groupId === selectedSession.id && data.senderId !== user.id) {
          setIsPartnerTyping(true);
          setTypingPartnerName(data.senderName);
        }
      }
    };

    const handleUserStopTyping = (data: { senderId: string; receiverId?: string; groupId?: string }) => {
      if (selectedSession) {
        if (selectedSession.type === 'private' && data.senderId === selectedSession.id) {
          setIsPartnerTyping(false);
        } else if (selectedSession.type === 'group' && data.groupId === selectedSession.id) {
          setIsPartnerTyping(false);
          setTypingPartnerName(null);
        }
      }
    };

    // Handle online/offline switches in workspace
    const handleUserStatusChanged = (data: { userId: string; isOnline: boolean }) => {
      setDirectoryUsers(prev =>
        prev.map(u => u.id === data.userId ? { ...u, isOnline: data.isOnline } : u)
      );

      setSessions(prev =>
        prev.map(s => s.id === data.userId ? { ...s, isOnline: data.isOnline } : s)
      );

      if (selectedSession && selectedSession.id === data.userId) {
        setSelectedSession((prev: any) => prev ? { ...prev, isOnline: data.isOnline } : null);
      }
    };

    // Profile configurations changed
    const handleUserProfileUpdated = (data: { userId: string; name: string; username: string; avatar: string }) => {
      setDirectoryUsers(prev =>
        prev.map(u => u.id === data.userId ? { ...u, name: data.name, username: data.username, avatar: data.avatar } : u)
      );

      setSessions(prev =>
        prev.map(s => s.id === data.userId ? { ...s, name: data.name, avatar: data.avatar } : s)
      );

      if (selectedSession && selectedSession.id === data.userId) {
        setSelectedSession((prev: any) => prev ? { ...prev, name: data.name, avatar: data.avatar } : null);
      }
    };

    // New group creation notification
    const handleGroupCreated = () => {
      chatService.getRecentChats().then(updatedSessions => {
        setSessions(updatedSessions);
      });
    };

    // Subscriptions
    socket.on('receive_message', handleReceiveMessage);
    socket.on('conversation_seen', handleConversationSeen);
    socket.on('user_typing', handleUserTyping);
    socket.on('user_stop_typing', handleUserStopTyping);
    socket.on('user_status_changed', handleUserStatusChanged);
    socket.on('user_profile_updated', handleUserProfileUpdated);
    socket.on('group_created', handleGroupCreated);
    socket.on('group_updated', handleGroupCreated);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('conversation_seen', handleConversationSeen);
      socket.off('user_typing', handleUserTyping);
      socket.off('user_stop_typing', handleUserStopTyping);
      socket.off('user_status_changed', handleUserStatusChanged);
      socket.off('user_profile_updated', handleUserProfileUpdated);
      socket.off('group_created', handleGroupCreated);
      socket.off('group_updated', handleGroupCreated);
    };
  }, [socket, selectedSession, user]);

  // --- Send Message Handler ---
  const handleSendMessage = (content: string, type: 'text' | 'image' | 'file' = 'text', attachmentUrl = '') => {
    if (!socket || !user || !selectedSession) return;

    socket.emit('send_message', {
      senderId: user.id,
      receiverId: selectedSession.type === 'private' ? selectedSession.id : undefined,
      groupId: selectedSession.type === 'group' ? selectedSession.id : undefined,
      content,
      type,
      attachmentUrl
    });
  };

  // --- Typing indicator emit events ---
  const handleTyping = () => {
    if (!socket || !user || !selectedSession) return;

    socket.emit('typing', {
      senderId: user.id,
      senderName: user.name,
      receiverId: selectedSession.type === 'private' ? selectedSession.id : undefined,
      groupId: selectedSession.type === 'group' ? selectedSession.id : undefined
    });
  };

  const handleStopTyping = () => {
    if (!socket || !user || !selectedSession) return;

    socket.emit('stop_typing', {
      senderId: user.id,
      receiverId: selectedSession.type === 'private' ? selectedSession.id : undefined,
      groupId: selectedSession.type === 'group' ? selectedSession.id : undefined
    });
  };

  const handleSelectSession = (session: any) => {
    setSelectedSession(session);
    // Automatically switch tabs if they clicked a direct member from Directory tab
    if (activeTab === 'home') {
      setActiveTab('chats');
    }
  };

  const handleGroupCreated = (newGroup: any) => {
    // Select the newly created group instantly
    setSelectedSession({
      id: newGroup.id,
      type: 'group',
      name: newGroup.name,
      avatar: newGroup.avatar
    });
    setActiveTab('groups');
  };

  return (
    <div id="dashboard-stage" className="flex h-screen w-screen overflow-hidden bg-[#F7F8FA] text-slate-700 font-sans">
      {/* Sidebar - Navigation */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={(tab) => {
          setActiveTab(tab);
          // Don't deselect current chat unless moving to settings
          if (tab === 'settings') {
            setSelectedSession(null);
          }
        }} 
      />

      {/* Main Workspace split panel layout */}
      <div className="flex-1 flex overflow-hidden">
        {activeTab !== 'settings' ? (
          <>
            {/* Chats/Channels list panel (middle) */}
            <ChatPanel
              activeTab={activeTab}
              sessions={sessions}
              directoryUsers={directoryUsers}
              selectedSessionId={selectedSession?.id || null}
              onSelectSession={handleSelectSession}
              onCreateGroupClick={() => setShowGroupModal(true)}
              currentUserId={user?.id || ''}
            />

            {/* Chat Room window stream (right) */}
            <ChatRoom
              currentUserId={user?.id || ''}
              currentUser={user}
              activeChat={selectedSession}
              messages={messages}
              isTyping={isPartnerTyping}
              typingUser={typingPartnerName}
              onSendMessage={handleSendMessage}
              onTyping={handleTyping}
              onStopTyping={handleStopTyping}
              directoryUsers={directoryUsers}
            />
          </>
        ) : (
          /* Profile and Accounts settings panel */
          <SettingsPanel />
        )}
      </div>

      {/* Group creations popover modal overlay */}
      {showGroupModal && (
        <GroupModal
          onClose={() => setShowGroupModal(false)}
          directoryUsers={directoryUsers}
          currentUserId={user?.id || ''}
          onGroupCreated={handleGroupCreated}
        />
      )}
    </div>
  );
}
