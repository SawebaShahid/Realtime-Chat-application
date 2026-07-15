import React, { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { User, Mail, Lock, AlertCircle, Loader2, ArrowRight, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { chatService } from '../services/api.js';
import chatIllustration from '../assets/images/workspace_collab_illustration_1784045444731.jpg';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarPreview, setAvatarPreview] = useState('');
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  
  const [registeredEmail, setRegisteredEmail] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle local image selection & convert to base64
  const handleFile = async (file: File) => {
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
        setAvatar(base64); // send base64 during registration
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
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const clearAvatar = () => {
    setAvatar('');
    setAvatarPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name || !username || !email || !password || !confirmPassword) {
      return setError('Please fill in all fields');
    }

    if (password !== confirmPassword) {
      return setError('Passwords do not match');
    }

    if (password.length < 6) {
      return setError('Password must be at least 6 characters long');
    }

    setLoading(true);

    try {
      await register({
        name,
        username,
        email,
        password,
        avatar: avatar || ''
      });
      setRegisteredEmail(email);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || 'Registration failed. Username or email may already be in use.');
    } finally {
      setLoading(false);
    }
  };

  if (registeredEmail) {
    return (
      <div id="register-container" className="min-h-screen bg-white flex font-sans">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="w-full min-h-screen grid grid-cols-1 lg:grid-cols-12"
        >
          {/* Left Side: Modern Workspace Illustration */}
          <div id="left-illustration" className="hidden lg:flex lg:col-span-6 bg-[#EEF2FC] relative overflow-hidden flex-col justify-between p-12 text-slate-800">
            {/* Soft background glow circles */}
            <div className="absolute top-[-10%] left-[-10%] w-[400px] h-[400px] rounded-full bg-[#E0E7FF]/40 blur-3xl pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-[#DBEAFE]/30 blur-3xl pointer-events-none" />

            {/* Top Header */}
            <div className="z-10 flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white shadow-md">
                W
              </div>
              <span className="font-semibold text-base tracking-wider text-slate-800">Workspace</span>
            </div>

            {/* Illustration image - larger and beautifully styled */}
            <div className="z-10 my-auto flex flex-col items-center justify-center py-6">
              <img 
                src={chatIllustration} 
                alt="Connect. Collaborate." 
                className="w-full max-h-[340px] object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Text content at bottom of card */}
            <div className="z-10 space-y-2 text-left">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                Activate Your Account
              </h1>
              <p className="text-slate-600 text-base leading-relaxed">
                One last step! Please verify your email address to access your secure collaborative corporate workspace.
              </p>
            </div>
          </div>

          {/* Right Side: Verification Screen */}
          <div id="right-form" className="col-span-1 lg:col-span-6 flex flex-col justify-center p-8 md:p-16 bg-white overflow-y-auto">
            <div className="w-full max-w-sm mx-auto text-center">
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100 text-emerald-500 shadow-sm animate-bounce">
                <Mail className="w-8 h-8" />
              </div>

              <h2 className="text-2xl font-bold text-slate-800">Verify Your Email</h2>
              <p className="text-slate-500 text-sm mt-2">
                An email has been sent to you for verification:
              </p>
              <p className="text-slate-800 font-semibold text-sm mt-1 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 inline-block break-all max-w-full">
                {registeredEmail}
              </p>
              <p className="text-slate-400 text-xs mt-3 leading-relaxed">
                Please click the verification link in that email to activate your account. If you don't see it within a few minutes, please also check your <strong className="text-slate-600">spam or junk folder</strong>. Once verified, sign in again to access your workspace.
              </p>

              {error && (
                <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center space-x-2 border border-red-100 mt-4 text-left">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-slate-100">
                <Link
                  to="/login"
                  className="w-full py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl text-sm transition-all flex items-center justify-center"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div id="register-container" className="min-h-screen bg-white flex font-sans">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="w-full min-h-screen grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Side: Modern Workspace Illustration */}
        <div id="left-illustration" className="hidden lg:flex lg:col-span-6 bg-[#EEF2FC] relative overflow-hidden flex-col justify-between p-12 text-slate-800">
          {/* Soft background glow circles */}
          <div className="absolute top-[-10%] left-[-10%] w-[400px] h-[400px] rounded-full bg-[#E0E7FF]/40 blur-3xl pointer-events-none" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-[#DBEAFE]/30 blur-3xl pointer-events-none" />

          {/* Top Header */}
          <div className="z-10 flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center font-bold text-white shadow-md">
              W
            </div>
            <span className="font-semibold text-base tracking-wider text-slate-800">Workspace</span>
          </div>

          {/* Illustration image - larger and beautifully styled */}
          <div className="z-10 my-auto flex flex-col items-center justify-center py-6">
            <img 
              src={chatIllustration} 
              alt="Connect. Collaborate." 
              className="w-full max-h-[340px] object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
          </div>

          {/* Text content at bottom of card */}
          <div className="z-10 space-y-2 text-left">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Connect. Collaborate.
            </h1>
            <p className="text-slate-600 text-base leading-relaxed">
              Communicate in real-time and get things done together.
            </p>
          </div>
        </div>

        {/* Right Side: Register Form */}
        <div id="right-form" className="col-span-1 lg:col-span-6 flex flex-col justify-center p-8 md:p-16 bg-white overflow-y-auto">
          <div className="w-full max-w-sm mx-auto">
            {/* Header */}
            <div className="mb-6 text-center flex flex-col items-center">
              <h2 className="text-2xl font-bold text-slate-800">Create Account</h2>
              <p className="text-slate-500 text-sm mt-1">Get started with your collaborative chat space.</p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl flex items-center space-x-2 border border-red-100">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Profile Picture Upload Zone */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
                  Profile Picture (Avatar) - <span className="text-slate-400 font-normal lowercase italic">optional</span>
                </label>
                
                {avatarPreview ? (
                  <div className="flex items-center space-x-4 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <img 
                      src={avatarPreview} 
                      alt="Avatar Preview" 
                      className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm"
                      referrerPolicy="no-referrer"
                    />
                    <div className="flex-1">
                      <span className="text-xs text-slate-500 block font-medium">Avatar uploaded successfully</span>
                      <button 
                        type="button" 
                        onClick={clearAvatar}
                        className="text-xs text-red-500 hover:underline font-semibold flex items-center space-x-1 mt-0.5"
                      >
                        <X size={12} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all flex flex-col items-center justify-center ${
                      dragActive 
                        ? 'border-[#4F46E5] bg-[#4F46E5]/5' 
                        : 'border-slate-200 hover:border-[#4F46E5] bg-slate-50 hover:bg-slate-50/50'
                    }`}
                  >
                    <Upload size={22} className="text-slate-400 mb-1.5" />
                    <p className="text-xs text-slate-600 font-medium">
                      Drag & drop your picture, or <span className="text-[#4F46E5] underline font-semibold">browse</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">Supports PNG, JPG (Max 5MB)</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleChange}
                      className="hidden"
                    />
                  </div>
                )}
              </div>

              {/* Full Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    id="register-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800"
                    required
                  />
                </div>
              </div>

              {/* Username */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Username</label>
                <div className="relative">
                  <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">@</div>
                  <input
                    id="register-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="johndoe"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800"
                    required
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      id="register-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Confirm</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                      id="register-confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/20 focus:border-[#4F46E5] transition-all text-slate-800"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Submit */}
              <button
                id="register-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#4F46E5] text-white hover:bg-[#4338CA] font-medium rounded-xl text-sm transition-all shadow-md shadow-[#4F46E5]/20 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            {/* Switch link */}
            <div className="text-center text-sm text-slate-500 mt-6">
              Already have an account?{' '}
              <Link to="/login" className="text-[#4F46E5] hover:underline font-semibold">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}