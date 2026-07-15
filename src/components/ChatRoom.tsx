import React, { useState, useEffect, useRef } from 'react';
import { Phone, Video, Smile, Paperclip, Send, Loader2, X, Image, FileText, CheckCheck, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Message, User } from '../types.js';
import { chatService } from '../services/api.js';

interface ChatRoomProps {
  currentUserId: string;
  currentUser: User | null;
  activeChat: { id: string; type: 'private' | 'group'; name: string; avatar?: string; isOnline?: boolean } | null;
  messages: Message[];
  isTyping: boolean;
  typingUser: string | null;
  onSendMessage: (content: string, type?: 'text' | 'image' | 'file', attachmentUrl?: string) => void;
  onTyping: () => void;
  onStopTyping: () => void;
  directoryUsers: User[];
}

export default function ChatRoom({
  currentUserId,
  currentUser,
  activeChat,
  messages,
  isTyping,
  typingUser,
  onSendMessage,
  onTyping,
  onStopTyping,
  directoryUsers
}: ChatRoomProps) {
  const [inputText, setInputText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [callState, setCallState] = useState<'idle' | 'voice' | 'video'>('idle');
  const [callTimer, setCallTimer] = useState(0);

  // File Upload State
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedFileBase64, setAttachedFileBase64] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Handle call timer
  useEffect(() => {
    let timerId: any;
    if (callState !== 'idle') {
      timerId = setInterval(() => {
        setCallTimer((prev) => prev + 1);
      }, 1000);
    } else {
      setCallTimer(0);
    }
    return () => clearInterval(timerId);
  }, [callState]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (e.target.value.trim() !== '') {
      onTyping();
    } else {
      onStopTyping();
    }
  };

  const handleBlur = () => {
    onStopTyping();
  };

  // Emojis for quick selector
  const quickEmojis = ['👋', '👍', '❤️', '😂', '🔥', '🎉', '🚀', '👀', '💯'];

  const insertEmoji = (emoji: string) => {
    setInputText((prev) => prev + emoji);
    setShowEmojiPicker(false);
  };

  // Handle manual file selection & convert to Base64
  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        alert('File size exceeds 10MB limit');
        return;
      }

      setAttachedFile(file);
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setAttachedFileBase64(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const clearAttachment = () => {
    setAttachedFile(null);
    setAttachedFileBase64('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Trigger Send Message
  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    onStopTyping();

    if (inputText.trim() === '' && !attachedFile) return;

    let attachmentUrl = '';
    let type: 'text' | 'image' | 'file' = 'text';

    if (attachedFile) {
      setUploading(true);
      try {
        const uploadRes = await chatService.uploadFile(attachedFile.name, attachedFileBase64);
        attachmentUrl = uploadRes.url;
        type = attachedFile.type.startsWith('image/') ? 'image' : 'file';
      } catch (err) {
        console.error('File upload failed, falling back to base64 preview:', err);
        attachmentUrl = attachedFileBase64;
        type = attachedFile.type.startsWith('image/') ? 'image' : 'file';
      } finally {
        setUploading(false);
      }
    }

    const messageContent = inputText.trim() !== '' 
      ? inputText.trim() 
      : type === 'image' ? 'Sent an image' : `Sent a file: ${attachedFile?.name}`;

    onSendMessage(messageContent, type, attachmentUrl);
    setInputText('');
    clearAttachment();
  };

  // Helper to map sender names in group chat
  const getSenderName = (senderId: string) => {
    if (senderId === currentUserId) return 'You';
    const s = directoryUsers.find(u => u.id === senderId);
    return s ? s.name : 'Coworker';
  };

  // Helper to map sender avatar
  const getSenderAvatar = (senderId: string) => {
    const s = directoryUsers.find(u => u.id === senderId);
    return s ? s.avatar : '';
  };

  if (!activeChat) {
    return (
      <div id="chat-room-empty" className="flex-1 bg-[#F7F8FA] flex flex-col items-center justify-center p-8 text-center select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="max-w-md flex flex-col items-center space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center text-[#4F46E5] border border-slate-100">
            <Send size={28} className="rotate-45" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-base">Your Collaborative Workspace</h3>
            <p className="text-xs text-slate-400 mt-1.5 max-w-sm">
              Select any channels under Chats or Groups, or find members in the Workspace Directory to begin collaborating securely.
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div id="chat-room" className="flex-1 bg-[#F7F8FA] flex flex-col h-full relative">
      {/* Top Header */}
      <div className="px-6 py-4 bg-white border-b border-slate-200/80 flex items-center justify-between shadow-sm z-10 shrink-0">
        <div className="flex items-center space-x-3 min-w-0">
          <div className="relative shrink-0">
            {activeChat.avatar ? (
              <img
                src={activeChat.avatar}
                alt={activeChat.name}
                className="w-10 h-10 rounded-full object-cover border border-slate-100"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                activeChat.type === 'group' 
                  ? 'bg-[#F59E0B]/10 text-[#F59E0B]' 
                  : 'bg-[#4F46E5]/10 text-[#4F46E5]'
              }`}>
                {activeChat.type === 'group' ? '#' : (activeChat?.name || '').charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            {activeChat.type === 'private' && (
              <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                activeChat.isOnline ? 'bg-[#22C55E]' : 'bg-slate-300'
              }`} />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-slate-800 text-sm truncate">{activeChat.name}</h3>
            <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mt-0.5">
              {activeChat.type === 'group' 
                ? 'Collaborative Channel' 
                : activeChat.isOnline ? 'Online' : 'Offline'
              }
            </p>
          </div>
        </div>

        {/* Action Call Buttons */}
        <div className="flex items-center space-x-2">
          <button
            id="voice-call-btn"
            onClick={() => setCallState('voice')}
            className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-[#4F46E5]/10 text-slate-600 hover:text-[#4F46E5] flex items-center justify-center transition-all cursor-pointer border border-slate-100"
            title="Start Voice Call"
          >
            <Phone size={18} />
          </button>
          <button
            id="video-call-btn"
            onClick={() => setCallState('video')}
            className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-[#4F46E5]/10 text-slate-600 hover:text-[#4F46E5] flex items-center justify-center transition-all cursor-pointer border border-slate-100"
            title="Start Video Call"
          >
            <Video size={18} />
          </button>
        </div>
      </div>

      {/* Messages Window Panel */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length > 0 ? (
          messages.map((msg, index) => {
            const isMe = msg.senderId === currentUserId;
            const senderAvatar = getSenderAvatar(msg.senderId);

            return (
              <div
                id={`message-row-${msg.id}`}
                key={msg.id}
                className={`flex items-end space-x-2 ${isMe ? 'justify-end space-x-reverse' : 'justify-start'}`}
              >
                {/* Coworker Avatar for incoming messages */}
                {!isMe && (
                  <div className="shrink-0">
                    {senderAvatar ? (
                      <img
                        src={senderAvatar}
                        alt="Sender"
                        className="w-8 h-8 rounded-full object-cover border border-slate-100"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center text-xs font-bold uppercase">
                        {getSenderName(msg.senderId).charAt(0)}
                      </div>
                    )}
                  </div>
                )}

                {/* Message Core Box */}
                <div className="max-w-[70%] flex flex-col space-y-1">
                  {/* Name banner for incoming Group messages */}
                  {!isMe && activeChat.type === 'group' && (
                    <span className="text-[10px] font-bold text-slate-500 ml-2">
                      {getSenderName(msg.senderId)}
                    </span>
                  )}

                  {/* Speech Bubble */}
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-xs shadow-sm ${
                      isMe
                        ? 'bg-[#4F46E5] text-white rounded-br-none'
                        : 'bg-white border border-slate-100 text-slate-800 rounded-bl-none'
                    }`}
                  >
                    {/* Render Image Attachment */}
                    {msg.type === 'image' && msg.attachmentUrl && (
                      <div className="mb-2 max-w-full rounded-lg overflow-hidden border border-slate-100 bg-slate-50">
                        <img 
                          src={msg.attachmentUrl} 
                          alt="Shared attachment" 
                          className="max-h-[220px] w-auto object-contain mx-auto"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}

                    {/* Render Non-image File Attachment */}
                    {msg.type === 'file' && msg.attachmentUrl && (
                      <a
                        href={msg.attachmentUrl}
                        download
                        target="_blank"
                        rel="noreferrer"
                        className={`flex items-center space-x-2 p-2 rounded-lg mb-2 text-xs font-medium border ${
                          isMe 
                            ? 'bg-white/10 border-white/20 text-white' 
                            : 'bg-slate-50 border-slate-200 text-[#4F46E5] hover:underline'
                        }`}
                      >
                        <FileText size={16} />
                        <span className="truncate flex-1 max-w-[150px]">
                          {msg.content.startsWith('Sent a file:') ? msg.content.substring(13) : 'Download File'}
                        </span>
                      </a>
                    )}

                    {/* Content text */}
                    {(msg.type === 'text' || (msg.content && !msg.content.startsWith('Sent a'))) && (
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>

                  {/* Message details footer */}
                  <div className={`flex items-center space-x-1.5 px-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <span className="text-[9px] text-slate-400 font-medium">
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    
                    {/* Status check icons for outgoing private messages */}
                    {isMe && activeChat.type === 'private' && index === messages.length - 1 && (
                      <span className="text-slate-400">
                        {msg.seen ? (
                          <CheckCheck size={13} className="text-sky-500" />
                        ) : (
                          <Check size={13} />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center select-none py-12">
            <span className="text-xs text-slate-400 font-medium bg-slate-100 rounded-full px-3 py-1.5 border border-slate-200/50">
              No messaging records. Type a message below to start collaborating.
            </span>
          </div>
        )}

        {/* Real-Time Typing indicator block */}
        {isTyping && (
          <div className="flex items-center space-x-2 text-slate-400 justify-start">
            <div className="flex space-x-1 p-2.5 bg-white border border-slate-100 rounded-2xl rounded-bl-none shadow-sm text-xs items-center">
              <span className="font-bold text-slate-600 mr-1.5">
                {activeChat.type === 'group' ? typingUser : activeChat.name}
              </span>
              <span className="text-slate-400 mr-2">is typing</span>
              <span className="flex space-x-0.5">
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1 h-1 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Attachment / File tray preview layer */}
      {attachedFile && (
        <div className="px-6 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
              {attachedFile.type.startsWith('image/') ? (
                <Image className="text-emerald-500" size={18} />
              ) : (
                <FileText className="text-amber-500" size={18} />
              )}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-slate-800 truncate">{attachedFile.name}</p>
              <p className="text-[10px] text-slate-400">{(attachedFile.size / 1024).toFixed(1)} KB</p>
            </div>
          </div>
          <button
            onClick={clearAttachment}
            className="w-7 h-7 rounded-full bg-slate-200/60 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={14} className="text-slate-600" />
          </button>
        </div>
      )}

      {/* Bottom Form Message Input Controls */}
      <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-200 shrink-0">
        <div className="flex items-center space-x-2.5 relative">
          
          {/* Quick Emoji Trigger Button */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 flex items-center justify-center transition-colors border border-slate-100 cursor-pointer"
            >
              <Smile size={18} />
            </button>

            {/* Emoji Quick Picker Sheet */}
            <AnimatePresence>
              {showEmojiPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 15 }}
                  className="absolute bottom-12 left-0 bg-white border border-slate-200 rounded-xl p-2.5 shadow-xl grid grid-cols-3 gap-2.5 z-50 min-w-[120px]"
                >
                  {quickEmojis.map(e => (
                    <button
                      type="button"
                      key={e}
                      onClick={() => insertEmoji(e)}
                      className="text-lg hover:scale-125 transition-transform cursor-pointer"
                    >
                      {e}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Document / Photo File Attachment button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-10 h-10 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-700 flex items-center justify-center transition-colors border border-slate-100 cursor-pointer"
            title="Attach Image or File"
          >
            <Paperclip size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileAttach}
            className="hidden"
          />

          {/* Text Input Box */}
          <input
            id="chat-message-input"
            type="text"
            placeholder={`Message ${activeChat.name}...`}
            value={inputText}
            onChange={handleTextChange}
            onBlur={handleBlur}
            disabled={uploading}
            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800 disabled:opacity-50"
          />

          {/* Send Trigger Button */}
          <button
            id="chat-send-btn"
            type="submit"
            disabled={uploading || (inputText.trim() === '' && !attachedFile)}
            className="w-10 h-10 rounded-xl bg-[#4F46E5] text-white hover:bg-[#4338CA] flex items-center justify-center transition-colors shadow-md shadow-[#4F46E5]/15 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <Send size={18} className="translate-x-[-1px] translate-y-[1px]" />
            )}
          </button>
        </div>
      </form>

      {/* Calling Notification Overlay Dialog */}
      <AnimatePresence>
        {callState !== 'idle' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-[#2C3E50]/90 backdrop-blur-md z-50 flex flex-col items-center justify-center text-white"
          >
            <div className="flex flex-col items-center space-y-6 text-center max-w-xs px-4">
              {/* Profile Image representation */}
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-[#4F46E5] flex items-center justify-center font-bold text-3xl shadow-2xl">
                  {activeChat.avatar ? (
                    <img 
                      src={activeChat.avatar} 
                      alt={activeChat.name} 
                      className="w-24 h-24 rounded-full object-cover border-4 border-white/20"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    activeChat.name.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="absolute inset-0 rounded-full border-4 border-[#22C55E] animate-ping opacity-60" />
              </div>

              <div>
                <h4 className="font-bold text-xl">{activeChat.name}</h4>
                <p className="text-slate-300 text-xs mt-1 capitalize">{callState} Connection Established</p>
              </div>

              <div className="font-mono text-sm tracking-wider px-3 py-1 bg-white/10 rounded-full">
                {formatTimer(callTimer)}
              </div>

              {/* Call Control Center Panel */}
              <div className="flex items-center space-x-6">
                <button
                  type="button"
                  onClick={() => alert('Microphone muted.')}
                  className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
                  title="Mute Call"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </button>

                <button
                  id="end-call-btn"
                  type="button"
                  onClick={() => setCallState('idle')}
                  className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-600 flex items-center justify-center text-white transition-all shadow-lg hover:scale-105 cursor-pointer"
                  title="Hang Up"
                >
                  <Phone size={24} className="rotate-135" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
