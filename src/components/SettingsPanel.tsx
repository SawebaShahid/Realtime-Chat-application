import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User as UserIcon, Mail, Upload, CheckCircle, AlertCircle, Loader2, Save, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { userService, chatService } from '../services/api.js';

export default function SettingsPanel() {
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [avatar, setAvatar] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar || '');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return setError('Only image files are allowed');
    }
    if (file.size > 5 * 1024 * 1024) {
      return setError('Image file size must be less than 5MB');
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        const base64 = e.target.result as string;
        setAvatarPreview(base64);
        setAvatar(base64);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const removeAvatar = () => {
    setAvatar('REMOVE_AVATAR'); // Signal removal to API
    setAvatarPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!name || !username) {
      return setError('Name and username are required');
    }

    setSaving(true);

    try {
      let finalAvatarUrl = user?.avatar || '';

      if (avatar === 'REMOVE_AVATAR') {
        finalAvatarUrl = '';
      } else if (avatar) {
        try {
          const uploadRes = await chatService.uploadFile('avatar.png', avatar);
          finalAvatarUrl = uploadRes.url;
        } catch (uploadErr) {
          console.error('Avatar upload failed, falling back to base64 preview:', uploadErr);
          finalAvatarUrl = avatar;
        }
      }

      const res = await userService.updateProfile({
        name,
        username,
        avatar: finalAvatarUrl
      });

      updateUser(res.user);
      setAvatar('');
      setSuccess('Profile updated successfully');
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to update profile. Username may be taken.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div id="settings-panel" className="flex-1 bg-[#F7F8FA] overflow-y-auto p-6 md:p-8 font-sans">
      <div className="max-w-2xl mx-auto space-y-6">
        
        {/* Header Block */}
        <div>
          <h2 className="font-bold text-slate-800 text-xl tracking-tight">Account Settings</h2>
          <p className="text-xs text-slate-500 mt-1">Configure your personal profile and display settings.</p>
        </div>

        {/* Success and Error Alerts */}
        <AnimatePresence mode="wait">
          {success && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 bg-emerald-50 text-emerald-600 text-xs rounded-xl flex items-center space-x-2.5 border border-emerald-100"
            >
              <CheckCircle size={18} className="shrink-0" />
              <span>{success}</span>
            </motion.div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 bg-red-50 text-red-600 text-xs rounded-xl flex items-center space-x-2.5 border border-red-100"
            >
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Workspace Profile Preview Card */}
        <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-6">
          <div className="relative">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt={user.name}
                className="w-20 h-20 rounded-full object-cover border-2 border-white shadow-md"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] flex items-center justify-center font-extrabold text-2xl border-2 border-white shadow-md">
                {(user?.name || '').charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            <span className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#22C55E] border-2 border-white" />
          </div>
          <div className="text-center md:text-left">
            <h3 className="font-bold text-slate-800 text-base leading-tight">{user.name}</h3>
            <p className="text-xs text-slate-400 mt-1">@{user.username}</p>
            <div className="flex flex-wrap gap-2 mt-3 justify-center md:justify-start">
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#4F46E5] bg-[#4F46E5]/5 rounded-md border border-[#4F46E5]/10">
                Workspace Member
              </span>
              <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 rounded-md">
                Active Session
              </span>
            </div>
          </div>
        </div>

        {/* Input Form Fields */}
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Full Name field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Full Name</label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800 font-medium"
                  required
                />
              </div>
            </div>

            {/* Username field */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Username</label>
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">@</div>
                <input
                  id="settings-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800 font-medium"
                  required
                />
              </div>
            </div>
          </div>

          {/* Email Address (Non-editable representation) */}
          <div className="space-y-1.5 opacity-60">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                id="settings-email"
                type="email"
                value={user.email}
                disabled
                className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Avatar Picture Drag & Drop Zone */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Display Avatar</label>
            <div className="flex items-start space-x-5">
              {/* Drag-and-drop Area */}
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`flex-1 border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                  dragActive 
                    ? 'border-[#4F46E5] bg-[#4F46E5]/5' 
                    : 'border-slate-200 hover:border-[#4F46E5] bg-slate-50'
                }`}
              >
                <Upload size={20} className="text-slate-400 mb-1" />
                <p className="text-[11px] text-slate-600 font-medium">
                  Drop new photo, or <span className="text-[#4F46E5] underline">browse</span>
                </p>
                <p className="text-[9px] text-slate-400 mt-0.5">Supports PNG or JPG (Max 5MB)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleChange}
                  className="hidden"
                />
              </div>

              {/* Reset Avatar button */}
              {avatarPreview && (
                <button
                  type="button"
                  onClick={removeAvatar}
                  className="px-3.5 py-2 border border-red-200 hover:bg-red-50 text-red-500 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer self-center"
                >
                  <X size={14} />
                  <span>Reset Picture</span>
                </button>
              )}
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="border-t border-slate-100 pt-5 flex justify-end">
            <button
              id="settings-save-btn"
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#4F46E5]/20 flex items-center space-x-1.5 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  <span>Saving Updates...</span>
                </>
              ) : (
                <>
                  <Save size={14} />
                  <span>Save Profile Updates</span>
                </>
              )}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
