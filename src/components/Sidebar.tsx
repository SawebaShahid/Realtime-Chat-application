import { motion } from 'motion/react';
import { Home, MessageSquare, Users, Settings, LogOut, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

interface SidebarProps {
  activeTab: 'home' | 'chats' | 'groups' | 'settings';
  setActiveTab: (tab: 'home' | 'chats' | 'groups' | 'settings') => void;
}

export default function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const { user, logout } = useAuth();

  const navItems = [
    { id: 'home' as const, label: 'Home', icon: Home },
    { id: 'chats' as const, label: 'Chats', icon: MessageSquare },
    { id: 'groups' as const, label: 'Groups', icon: Users },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  return (
    <div id="workspace-sidebar" className="w-[72px] md:w-[240px] bg-[#2C3E50] text-slate-300 flex flex-col justify-between h-full border-r border-[#1E2B38] shrink-0 select-none">
      {/* Top Brand Block */}
      <div className="p-4 md:p-6 flex items-center space-x-3 border-b border-[#1E2B38]/50">
        <div className="w-10 h-10 rounded-xl bg-[#4F46E5] flex items-center justify-center font-extrabold text-white shadow-md text-lg shrink-0">
          W
        </div>
        <div className="hidden md:block">
          <h2 className="font-bold text-white text-sm tracking-tight">Workspace</h2>
          <span className="text-[10px] text-[#22C55E] font-semibold flex items-center space-x-1 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse block"></span>
            <span>Live Server</span>
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              id={`sidebar-tab-${item.id}`}
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-center md:justify-start px-3 py-3 rounded-xl text-sm font-medium transition-all relative group cursor-pointer ${
                isActive 
                  ? 'text-white bg-[#4F46E5]' 
                  : 'text-slate-400 hover:text-white hover:bg-[#34495E]/40'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="active-indicator"
                  className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-white rounded-r-md hidden md:block"
                />
              )}
              <Icon size={20} className={`shrink-0 md:mr-3 transition-colors ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
              <span className="hidden md:block font-medium">{item.label}</span>
              
              {/* Tooltip for desktop icon-only mode */}
              <span className="absolute left-[80px] bg-slate-900 text-white text-xs px-2.5 py-1.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none md:hidden z-50 shadow-md">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile / Logout Action */}
      <div className="p-3 border-t border-[#1E2B38]/50 flex flex-col space-y-3">
        {/* Logout button */}
        <button
          id="logout-btn"
          onClick={logout}
          className="w-full flex items-center justify-center md:justify-start px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all cursor-pointer group"
        >
          <LogOut size={18} className="shrink-0 md:mr-3 text-rose-400 group-hover:text-rose-300" />
          <span className="hidden md:block">Logout</span>
        </button>

        {/* Small profile status */}
        {user && (
          <div className="flex items-center space-x-3 p-1 rounded-xl bg-[#1E2B38]/30 md:p-2">
            <div className="relative shrink-0 mx-auto md:mx-0">
              {user.avatar ? (
                <img 
                  src={user.avatar} 
                  alt={user.name} 
                  className="w-9 h-9 rounded-full object-cover border border-[#4F46E5]/30"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#4F46E5] flex items-center justify-center font-bold text-white text-sm">
                  {(user?.name || '').charAt(0).toUpperCase() || 'U'}
                </div>
              )}
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#2C3E50]" />
            </div>
            <div className="hidden md:block overflow-hidden">
              <p className="text-xs font-semibold text-white truncate leading-tight">{user.name}</p>
              <p className="text-[10px] text-slate-400 truncate mt-0.5">@{user.username}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
