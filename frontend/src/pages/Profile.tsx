import React, { useState, useRef } from 'react';
import {
  User as UserIcon,
  Loader2,
  Download,
  AlertTriangle,
  Camera,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export const Profile: React.FC = () => {
  const { user, updateProfile, uploadAvatar, deleteAccount } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile forms state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: '', text: '' });

  // Password change form state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({ type: '', text: '' });

  // Avatar states
  const [avatarLoading, setAvatarLoading] = useState(false);

  // Backup states
  const [backupLoading, setBackupLoading] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage({ type: '', text: '' });
    setProfileLoading(true);

    try {
      await updateProfile(name, email);
      setProfileMessage({ type: 'success', text: 'Profile details updated successfully' });
    } catch (err: any) {
      setProfileMessage({ type: 'error', text: err.response?.data?.error || 'Profile update failed' });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage({ type: '', text: '' });

    if (newPassword !== confirmPassword) {
      return setPasswordMessage({ type: 'error', text: 'New passwords do not match' });
    }

    if (newPassword.length < 6) {
      return setPasswordMessage({ type: 'error', text: 'Password must be at least 6 characters' });
    }

    setPasswordLoading(true);

    try {
      await api.put('/auth/change-password', { oldPassword, newPassword });
      setPasswordMessage({ type: 'success', text: 'Password changed successfully' });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordMessage({ type: 'error', text: err.response?.data?.error || 'Password update failed' });
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAvatarLoading(true);
      try {
        await uploadAvatar(e.target.files[0]);
      } catch (err) {
        console.error(err);
      } finally {
        setAvatarLoading(false);
      }
    }
  };

  const handleDownloadBackup = async () => {
    setBackupLoading(true);
    try {
      const response = await api.get('/auth/backup', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `photovault-backup-${user?.id}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Backup download failed:', error);
    } finally {
      setBackupLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const text = 'DELETE';
    const confirmInput = window.prompt(
      `WARNING: This will permanently delete your account and all associated photos. This action is IRREVERSIBLE. To confirm, type "${text}":`
    );

    if (confirmInput === text) {
      try {
        await deleteAccount();
      } catch (error) {
        console.error(error);
        alert('Failed to delete account.');
      }
    }
  };

  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getAvatarUrl = (avatarPath?: string) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    return `${backendUrl}${avatarPath}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Upper Profile Box */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center gap-6 shadow-sm">
        {/* Avatar Area */}
        <div className="relative shrink-0">
          <div className="w-24 h-24 rounded-2xl overflow-hidden border-2 border-brand-500 bg-brand-50 dark:bg-brand-950 flex items-center justify-center relative">
            {getAvatarUrl(user?.avatar) ? (
              <img src={getAvatarUrl(user?.avatar)!} alt={user?.name} className="w-full h-full object-cover" />
            ) : (
              <UserIcon className="w-10 h-10 text-brand-500" />
            )}
            {avatarLoading && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-white" />
              </div>
            )}
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-2 -right-2 p-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl shadow-lg border border-white dark:border-slate-900 transition-all"
            title="Upload Avatar"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarChange}
            accept="image/*"
            className="hidden"
          />
        </div>

        <div className="text-center md:text-left">
          <h2 className="text-xl font-bold">{user?.name}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-semibold">{user?.email}</p>
          <span className="inline-block bg-brand-100 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 font-bold text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider mt-3">
            {user?.role} Vault
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Update Details form */}
        <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-base">Account Information</h3>
          {profileMessage.text && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold ${
                profileMessage.type === 'success'
                  ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/30 text-green-600 dark:text-green-400'
                  : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400'
              }`}
            >
              {profileMessage.text}
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={profileLoading}
              className="bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {profileLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Details
            </button>
          </form>
        </div>

        {/* Change Password form */}
        <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <h3 className="font-bold text-base">Change Password</h3>
          {passwordMessage.text && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold ${
                passwordMessage.type === 'success'
                  ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/30 text-green-600 dark:text-green-400'
                  : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400'
              }`}
            >
              {passwordMessage.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                New Password
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={passwordLoading}
              className="bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {passwordLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Update Password
            </button>
          </form>
        </div>
      </div>

      {/* Advanced operations block */}
      <div className="glass-panel p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <h3 className="font-bold text-base text-red-500 dark:text-red-400">Vault Maintenance & Privacy</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Download Backup Box */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/40 dark:border-slate-850 flex flex-col justify-between items-start gap-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold flex items-center gap-2">
                <Download className="w-4.5 h-4.5 text-brand-500" />
                Export Vault Backup
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                Download a fully portable JSON file containing your user details, photos meta structure, lists of albums, and favorites.
              </p>
            </div>
            <button
              onClick={handleDownloadBackup}
              disabled={backupLoading}
              className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md disabled:opacity-50"
            >
              {backupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Download JSON Backup
            </button>
          </div>

          {/* Delete Account Box */}
          <div className="p-5 rounded-2xl bg-red-500/5 dark:bg-red-500/[0.02] border border-red-500/10 dark:border-red-500/5 flex flex-col justify-between items-start gap-4">
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-red-500 dark:text-red-400 flex items-center gap-2">
                <AlertTriangle className="w-4.5 h-4.5" />
                Delete Storage Account
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                Permanently purge your account details, photo files, albums, and logs from the cloud vault. This is non-recoverable.
              </p>
            </div>
            <button
              onClick={handleDeleteAccount}
              className="bg-red-500 hover:bg-red-600 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Purge My Vault Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
