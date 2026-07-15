import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Image as ImageIcon,
  FolderHeart,
  Trash2,
  User as UserIcon,
  Shield,
  LogOut,
  Bell,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';

interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [storageUsed, setStorageUsed] = useState(0); // in bytes



  const fetchLayoutData = async () => {
    if (!user) return;
    try {
      // Get notifications
      const notifRes = await api.get('/notifications');
      setNotifications(notifRes.data);
      setUnreadCount(notifRes.data.filter((n: Notification) => !n.isRead).length);

      // Get photos to compute storage used
      const photosRes = await api.get('/photos');
      const totalSize = photosRes.data.reduce((sum: number, photo: any) => sum + photo.size, 0);
      setStorageUsed(totalSize);
    } catch (error) {
      console.error('Error fetching layout data:', error);
    }
  };

  useEffect(() => {
    fetchLayoutData();
    // Poll notifications/storage every 20 seconds
    const interval = setInterval(fetchLayoutData, 20000);
    return () => clearInterval(interval);
  }, [user, location.pathname]); // Re-fetch on route change

  const handleMarkAllRead = async () => {
    try {
      await api.post('/notifications/read');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  };

  const handleClearNotif = async () => {
    try {
      await api.delete('/notifications');
      setNotifications([]);
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Gallery', path: '/gallery', icon: ImageIcon },
    { name: 'Albums', path: '/albums', icon: FolderHeart },
    { name: 'Trash', path: '/trash', icon: Trash2 },
    { name: 'Profile', path: '/profile', icon: UserIcon },
  ];

  if (user?.role === 'ADMIN') {
    navItems.push({ name: 'Admin panel', path: '/admin', icon: Shield });
  }

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };



  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getAvatarUrl = (avatarPath?: string) => {
    if (!avatarPath) return null;
    if (avatarPath.startsWith('http')) return avatarPath;
    return `${backendUrl}${avatarPath}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors duration-300">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-72 glass-panel border-r border-slate-200 dark:border-slate-800 p-6 fixed h-full z-20">
        {/* Brand Logo */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-brand-500/25">
            <ImageIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-brand-500 to-indigo-500 bg-clip-text text-transparent">
              PhotoVault <span className="text-sm font-semibold px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">AI</span>
            </h1>
          </div>
        </div>

        {/* User Mini Profile */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/40 dark:bg-slate-900/40 border border-white/60 dark:border-slate-800/60 mb-6">
          <div className="relative">
            {getAvatarUrl(user?.avatar) ? (
              <img
                src={getAvatarUrl(user?.avatar)!}
                alt={user?.name}
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-800"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-brand-100 dark:bg-brand-950/50 flex items-center justify-center border border-brand-200 dark:border-brand-900/30 text-brand-600 dark:text-brand-400 font-bold text-lg">
                {user?.name.charAt(0).toUpperCase()}
              </div>
            )}
            {user?.role === 'ADMIN' && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white shadow">
                A
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold truncate leading-tight">{user?.name}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{user?.email}</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-brand-500 text-white shadow-md shadow-brand-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Storage usage gauge */}
        <div className="mt-auto pt-6 border-t border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center justify-between text-xs font-semibold mb-1">
            <span className="text-slate-500 dark:text-slate-400">Cloud Storage</span>
            <span className="text-emerald-500 font-bold">Unlimited</span>
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
            {formatSize(storageUsed)} used
          </p>
        </div>

        {/* Sign Out Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all duration-200 mt-4 text-left w-full"
        >
          <LogOut className="w-5 h-5" />
          Sign Out
        </button>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 md:pl-72 flex flex-col min-w-0">
        {/* Top Header navbar */}
        <header className="h-16 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between px-6 sticky top-0 bg-slate-50/80 dark:bg-slate-950/80 backdrop-blur-md z-10 transition-colors">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900"
            >
              <Menu className="w-6 h-6" />
            </button>
            <h1 className="text-lg font-bold tracking-tight md:block hidden">
              {navItems.find((item) => item.path === location.pathname)?.name || 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Dark Mode toggle */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              title="Toggle Theme"
            >
              {theme === 'light' ? <Moon className="w-5 h-5 text-slate-600" /> : <Sun className="w-5 h-5 text-slate-400" />}
            </button>

            {/* Notification trigger button */}
            <button
              onClick={() => setNotifOpen(true)}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 relative transition-colors"
            >
              <Bell className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-slate-50 dark:ring-slate-950 animate-pulse"></span>
              )}
            </button>
          </div>
        </header>

        {/* Content Outlet */}
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet context={{ fetchLayoutData }} />
        </main>
      </div>

      {/* Notifications Drawer */}
      {notifOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 transition-opacity"
            onClick={() => setNotifOpen(false)}
          ></div>
          <div className="fixed top-0 right-0 h-full w-96 max-w-[calc(100vw-3rem)] glass-panel-heavy border-l border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col p-6 transition-transform duration-300">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-brand-500" />
                <h3 className="font-bold text-lg">Notifications</h3>
              </div>
              <button
                onClick={() => setNotifOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between py-2.5 text-xs border-b border-slate-100 dark:border-slate-900 text-slate-500 font-medium">
              <span>{unreadCount} Unread notifications</span>
              <div className="flex gap-2">
                <button onClick={handleMarkAllRead} className="text-brand-500 hover:underline">
                  Mark all read
                </button>
                <span>•</span>
                <button onClick={handleClearNotif} className="text-red-500 hover:underline">
                  Clear all
                </button>
              </div>
            </div>

            {/* Notification logs List */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-900">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                  <Bell className="w-8 h-8 opacity-40 mb-2" />
                  <p className="text-sm font-medium">No notifications yet</p>
                </div>
              ) : (
                notifications.map((item) => (
                  <div key={item.id} className={`py-4 ${!item.isRead ? 'bg-brand-500/5 -mx-6 px-6' : ''}`}>
                    <div className="flex justify-between items-start gap-2">
                      <h4 className={`text-sm font-bold ${!item.isRead ? 'text-brand-600 dark:text-brand-400' : ''}`}>
                        {item.title}
                      </h4>
                      <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                        {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Mobile Drawer Navigation Menu */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          ></div>
          <aside className="fixed top-0 left-0 h-full w-72 glass-panel-heavy border-r border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col p-6 md:hidden">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center shadow-lg">
                  <ImageIcon className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-brand-500 to-indigo-500 bg-clip-text text-transparent">
                  PhotoVault AI
                </h1>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.name}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-brand-500 text-white shadow-md'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/60 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>

            <div className="pt-6 border-t border-slate-200/60 dark:border-slate-800/60">
              <div className="flex items-center justify-between text-xs font-semibold mb-1">
                <span className="text-slate-500 dark:text-slate-400">Cloud Storage</span>
                <span className="text-emerald-500 font-bold">Unlimited</span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">
                {formatSize(storageUsed)} used
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all duration-200 mt-4 text-left w-full"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </aside>
        </>
      )}
    </div>
  );
};
