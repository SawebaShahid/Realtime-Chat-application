import { useState } from 'react';
import { Search, Plus, Sparkles, MessageSquareCode, Globe, Radio } from 'lucide-react';
import { User, ChatSession } from '../types.js';

interface ChatPanelProps {
  activeTab: 'home' | 'chats' | 'groups' | 'settings';
  sessions: ChatSession[];
  directoryUsers: User[];
  selectedSessionId: string | null;
  onSelectSession: (session: ChatSession | { id: string; type: 'private'; name: string; avatar?: string; isOnline?: boolean }) => void;
  onCreateGroupClick: () => void;
  currentUserId: string;
}

export default function ChatPanel({
  activeTab,
  sessions,
  directoryUsers,
  selectedSessionId,
  onSelectSession,
  onCreateGroupClick,
  currentUserId
}: ChatPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtering based on tab and search
  const filteredSessions = sessions.filter(session => {
    // Tab filter
    if (activeTab === 'chats' && session.type !== 'private') return false;
    if (activeTab === 'groups' && session.type !== 'group') return false;
    
    // Search query filter
    if (searchQuery.trim() !== '') {
      return session.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
             (session.lastMessage?.content || '').toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const filteredDirectoryUsers = directoryUsers.filter(user => {
    if (searchQuery.trim() !== '') {
      return user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
             user.username.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  return (
    <div id="chat-panel" className="w-full md:w-[320px] bg-white border-r border-slate-200/80 flex flex-col h-full shrink-0">
      {/* Panel Header */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="font-bold text-slate-800 text-lg leading-tight capitalize">
            {activeTab === 'home' ? 'Workspace Directory' : activeTab}
          </h2>
          <p className="text-xs text-slate-400 font-medium mt-0.5">
            {activeTab === 'home' 
              ? `${directoryUsers.length} members registered` 
              : `${filteredSessions.length} active channels`
            }
          </p>
        </div>
        
        {/* Create Group / Start Conversation Trigger */}
        {(activeTab === 'groups' || activeTab === 'chats') && (
          <button
            id="panel-action-btn"
            onClick={onCreateGroupClick}
            className="w-8 h-8 rounded-lg bg-[#4F46E5]/10 hover:bg-[#4F46E5]/20 text-[#4F46E5] flex items-center justify-center transition-colors cursor-pointer group"
            title="Create Group Chat"
          >
            <Plus size={18} className="transition-transform group-hover:rotate-90" />
          </button>
        )}
      </div>

      {/* Search Input Bar */}
      <div className="p-3 border-b border-slate-100/60">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            id="panel-search-input"
            type="text"
            placeholder={activeTab === 'home' ? "Search coworkers..." : "Search messages & chats..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-100/80 border border-transparent rounded-xl text-xs focus:outline-none focus:bg-white focus:border-slate-200 transition-all text-slate-700"
          />
        </div>
      </div>

      {/* Main Panel Content Area */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {activeTab === 'home' ? (
          // RENDER REGISTERED COWORKERS (DIRECTORY)
          filteredDirectoryUsers.length > 0 ? (
            filteredDirectoryUsers.map((user) => (
              <button
                id={`directory-user-${user.id}`}
                key={user.id}
                onClick={() => onSelectSession({
                  id: user.id,
                  type: 'private',
                  name: user.name,
                  avatar: user.avatar,
                  isOnline: user.isOnline
                })}
                className={`w-full flex items-center p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  selectedSessionId === user.id
                    ? 'bg-[#4F46E5]/5 border border-[#4F46E5]/10'
                    : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                {/* Avatar with Status indicator */}
                <div className="relative shrink-0 mr-3">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-100 shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] flex items-center justify-center font-bold text-sm">
                      {(user?.name || '').charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                    user.isOnline ? 'bg-[#22C55E]' : 'bg-slate-300'
                  }`} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800 text-xs truncate block">{user.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">@{user.username}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block truncate mt-0.5">{user.email}</span>
                </div>
              </button>
            ))
          ) : (
            <div className="py-12 px-4 text-center">
              <p className="text-slate-400 text-xs">No registered coworkers found.</p>
            </div>
          )
        ) : (
          // RENDER CHATS & GROUPS SESSIONS
          filteredSessions.length > 0 ? (
            filteredSessions.map((session) => {
              const isSelected = selectedSessionId === session.id;
              const hasUnread = session.unreadCount > 0;
              return (
                <button
                  id={`chat-session-${session.id}`}
                  key={session.id}
                  onClick={() => onSelectSession(session)}
                  className={`w-full flex items-center p-2.5 rounded-xl text-left transition-all cursor-pointer relative group ${
                    isSelected
                      ? 'bg-[#4F46E5]/5 border border-[#4F46E5]/10 shadow-sm'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  {/* Chat Avatar */}
                  <div className="relative shrink-0 mr-3">
                    {session.avatar ? (
                      <img
                        src={session.avatar}
                        alt={session.name}
                        className="w-10 h-10 rounded-full object-cover border border-slate-100 shadow-sm"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                        session.type === 'group' 
                          ? 'bg-[#F59E0B]/10 text-[#F59E0B]' 
                          : 'bg-[#4F46E5]/10 text-[#4F46E5]'
                      }`}>
                        {session.type === 'group' ? '#' : (session?.name || '').charAt(0).toUpperCase() || 'S'}
                      </div>
                    )}
                    {session.type === 'private' && (
                      <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                        session.isOnline ? 'bg-[#22C55E]' : 'bg-slate-300'
                      }`} />
                    )}
                  </div>

                  {/* Info Area */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className={`text-xs truncate block ${hasUnread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                        {session.name}
                      </span>
                      {session.lastMessage && (
                        <span className="text-[9px] text-slate-400 font-medium shrink-0">
                          {new Date(session.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    
                    {session.lastMessage && (
                      <div className="flex items-center justify-between">
                        <p className={`text-[11px] truncate block ${hasUnread ? 'text-slate-950 font-medium' : 'text-slate-400'}`}>
                          {session.lastMessage.senderId === currentUserId ? 'You: ' : ''}
                          {session.lastMessage.content}
                        </p>
                        
                        {/* Unread badge */}
                        {hasUnread && (
                          <span className="ml-1.5 px-1.5 py-0.5 text-[9px] font-bold text-white bg-[#4F46E5] rounded-full shrink-0 min-w-[18px] text-center shadow-sm">
                            {session.unreadCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="py-12 px-4 text-center flex flex-col items-center justify-center space-y-3">
              <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                <Globe size={18} />
              </div>
              <div>
                <p className="text-slate-400 text-xs font-semibold">No active channels.</p>
                <p className="text-[10px] text-slate-300 mt-0.5">
                  {activeTab === 'chats' 
                    ? 'Start one from the workspace directory.' 
                    : 'Create a group to begin collaborating.'
                  }
                </p>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
