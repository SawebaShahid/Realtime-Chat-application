import React, { useState } from 'react';
import { X, Search, Check, Users, Loader2 } from 'lucide-react';
import { User } from '../types.js';
import { chatService } from '../services/api.js';

interface GroupModalProps {
  onClose: () => void;
  directoryUsers: User[];
  currentUserId: string;
  onGroupCreated: (newGroup: any) => void;
}

export default function GroupModal({
  onClose,
  directoryUsers,
  currentUserId,
  onGroupCreated
}: GroupModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filteredUsers = directoryUsers.filter(user => {
    return user.id !== currentUserId && (
      user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.username.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds(prev => 
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      return setError('Group name is required');
    }

    if (selectedUserIds.length === 0) {
      return setError('Please select at least one other team member');
    }

    setLoading(true);

    try {
      const newGroup = await chatService.createGroup({
        name: name.trim(),
        description: description.trim(),
        members: selectedUserIds
      });

      onGroupCreated(newGroup);
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="group-modal-overlay" className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div 
        id="group-modal"
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-100 font-sans"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/10 text-[#F59E0B] flex items-center justify-center">
              <Users size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm leading-tight">Create Channel Group</h3>
              <p className="text-[10px] text-slate-400 font-semibold uppercase mt-0.5">Start collaborating with coworkers</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center space-x-2 border border-red-100">
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Group Name input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">Group Channel Name</label>
            <input
              id="group-name-input"
              type="text"
              placeholder="e.g. Q3 Launch Logistics"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800 font-medium"
              required
            />
          </div>

          {/* Group Description Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">Description (Optional)</label>
            <textarea
              id="group-description-input"
              rows={2}
              placeholder="e.g. Channel for tracking all release items, timelines, and launch checklist reviews."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800 font-medium resize-none"
            />
          </div>

          {/* Search team members area */}
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
                Add Team Members ({selectedUserIds.length} selected)
              </label>
              <span className="text-[10px] font-bold text-[#4F46E5] uppercase tracking-wider bg-[#4F46E5]/5 px-2 py-0.5 rounded-md border border-[#4F46E5]/10">
                Minimum 1 Required
              </span>
            </div>

            {/* Member search bar */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="group-member-search"
                type="text"
                placeholder="Search teammates by name or username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-700"
              />
            </div>

            {/* Coworker checkbox scroll area */}
            <div className="border border-slate-150 rounded-xl max-h-[160px] overflow-y-auto p-1.5 space-y-1 bg-slate-50/50">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => {
                  const isChecked = selectedUserIds.includes(user.id);
                  return (
                    <button
                      type="button"
                      key={user.id}
                      onClick={() => toggleUserSelection(user.id)}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-all cursor-pointer ${
                        isChecked 
                          ? 'bg-white border border-[#4F46E5]/15 shadow-sm' 
                          : 'hover:bg-slate-100/55 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center space-x-3 overflow-hidden">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-7 h-7 rounded-full object-cover border border-slate-100"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#4F46E5]/10 text-[#4F46E5] flex items-center justify-center text-xs font-bold">
                            {(user?.name || '').charAt(0).toUpperCase() || 'U'}
                          </div>
                        )}
                        <div className="overflow-hidden">
                          <p className="text-xs font-bold text-slate-800 truncate">{user.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">@{user.username}</p>
                        </div>
                      </div>

                      {/* Custom styled checkbox indicator */}
                      <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                        isChecked 
                          ? 'bg-[#4F46E5] border-[#4F46E5] text-white' 
                          : 'border-slate-300 bg-white'
                      }`}>
                        {isChecked && <Check size={12} strokeWidth={3} />}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="text-center py-6">
                  <p className="text-slate-400 text-xs">No team members match your search.</p>
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Modal Footer Controls */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end space-x-3.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            id="create-group-submit-btn"
            type="button"
            onClick={handleSubmit}
            disabled={loading || !name.trim() || selectedUserIds.length === 0}
            className="px-5 py-2.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-[#4F46E5]/20 flex items-center space-x-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin" size={14} />
                <span>Creating Group...</span>
              </>
            ) : (
              <span>Create Channel Group</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
