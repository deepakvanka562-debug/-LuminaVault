import React, { useState, useEffect } from 'react';
import {
  Users,
  Image as ImageIcon,
  HardDrive,
  TrendingUp,
  Search,
  Trash2,
  Lock,
  Unlock,
  Loader2,
} from 'lucide-react';
import api from '../services/api';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: string | null;
  createdAt: string;
  photoCount: number;
  albumCount: number;
  storageUsed: number;
}

interface Analytics {
  totalUsers: number;
  totalPhotos: number;
  totalAlbums: number;
  totalStorageUsed: number;
  activeUsers: number;
  recentUploads7Days: number;
}

export const AdminDashboard: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [searchVal, setSearchVal] = useState('');

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [usersRes, analyticsRes] = await Promise.all([
        api.get('/admin/users'),
        api.get('/admin/analytics'),
      ]);
      setUsers(usersRes.data);
      setAnalytics(analyticsRes.data);
    } catch (error) {
      console.error('Error fetching admin dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleRoleChange = async (userId: string, currentRole: string) => {
    const nextRole = currentRole === 'ADMIN' ? 'USER' : currentRole === 'USER' ? 'BLOCKED' : 'USER';
    const confirmMsg =
      nextRole === 'BLOCKED'
        ? 'Are you sure you want to BLOCK this user? They will not be able to log in.'
        : `Change user role to ${nextRole}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      await api.put(`/admin/users/${userId}/role`, { role: nextRole });
      setUsers((prev) =>
        prev.map((user) => (user.id === userId ? { ...user, role: nextRole } : user))
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (
      !window.confirm(
        `DANGER: Are you sure you want to permanently delete the user "${userName}" and ALL of their cloud files? This cannot be undone.`
      )
    )
      return;

    try {
      await api.delete(`/admin/users/${userId}`);
      setUsers((prev) => prev.filter((user) => user.id !== userId));
      fetchAdminData();
    } catch (error) {
      console.error(error);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(searchVal.toLowerCase()) ||
      u.email.toLowerCase().includes(searchVal.toLowerCase())
  );

  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getAvatarUrl = (avatarPath?: string | null) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    return `${backendUrl}${avatarPath}`;
  };

  return (
    <div className="space-y-8">
      {/* Metrics Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-900 animate-pulse"></div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4 shadow-sm">
            <div className="p-3 bg-brand-100 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Total Users</span>
              <h3 className="text-xl font-extrabold mt-0.5">{analytics?.totalUsers}</h3>
            </div>
          </div>

          <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4 shadow-sm">
            <div className="p-3 bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Total Photos</span>
              <h3 className="text-xl font-extrabold mt-0.5">{analytics?.totalPhotos}</h3>
            </div>
          </div>

          <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4 shadow-sm">
            <div className="p-3 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Total Storage</span>
              <h3 className="text-xl font-extrabold mt-0.5">{formatSize(analytics?.totalStorageUsed || 0)}</h3>
            </div>
          </div>

          <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4 shadow-sm">
            <div className="p-3 bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">7D New Uploads</span>
              <h3 className="text-xl font-extrabold mt-0.5">{analytics?.recentUploads7Days}</h3>
            </div>
          </div>
        </div>
      )}

      {/* User Search & Table */}
      <div className="glass-panel rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h3 className="font-bold text-base">User Directory & Status</h3>

          {/* Search bar */}
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchVal}
              onChange={(e) => setSearchVal(e.target.value)}
              placeholder="Search users..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-xs focus:outline-none focus:border-brand-500 transition-all dark:text-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-48">
            <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-35" />
            <p className="text-sm font-semibold">No users match your criteria</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  <th className="pb-3.5 pl-4">User</th>
                  <th className="pb-3.5">Role</th>
                  <th className="pb-3.5">Photos</th>
                  <th className="pb-3.5">Albums</th>
                  <th className="pb-3.5">Storage Used</th>
                  <th className="pb-3.5">Joined</th>
                  <th className="pb-3.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-semibold">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                    <td className="py-3.5 pl-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-950 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200/40 dark:border-slate-850">
                        {getAvatarUrl(u.avatar) ? (
                          <img src={getAvatarUrl(u.avatar)!} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-bold text-slate-500">{u.name.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-slate-800 dark:text-slate-100 leading-tight">{u.name}</p>
                        <p className="truncate text-[10px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {u.email}
                        </p>
                      </div>
                    </td>
                    <td className="py-3.5">
                      <span
                        className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          u.role === 'ADMIN'
                            ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
                            : u.role === 'BLOCKED'
                            ? 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400'
                            : 'bg-brand-100 dark:bg-brand-950/40 text-brand-700 dark:text-brand-400'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{u.photoCount}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{u.albumCount}</td>
                    <td className="py-3.5 text-slate-600 dark:text-slate-300">{formatSize(u.storageUsed)}</td>
                    <td className="py-3.5 text-slate-500 font-medium">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 pr-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => handleRoleChange(u.id, u.role)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                          title={u.role === 'BLOCKED' ? 'Unblock user' : 'Toggle status / Block'}
                        >
                          {u.role === 'BLOCKED' ? <Unlock className="w-4 h-4 text-green-500" /> : <Lock className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(u.id, u.name)}
                          className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-red-500"
                          title="Delete user and all files"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
