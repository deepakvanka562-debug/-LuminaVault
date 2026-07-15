import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import {
  Upload,
  Image as ImageIcon,
  FolderPlus,
  ArrowRight,
  HardDrive,
  Folders,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import axios from 'axios';

interface Photo {
  id: string;
  title: string;
  imageUrl: string;
  size: number;
  createdAt: string;
  isFavorite: boolean;
}

interface Album {
  id: string;
  albumName: string;
  coverImage: string | null;
  photoCount: number;
}

interface UploadQueueItem {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'failed';
  cancelTokenSource?: any;
}

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { fetchLayoutData } = useOutletContext<{ fetchLayoutData: () => void }>();

  const [recentPhotos, setRecentPhotos] = useState<Photo[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [stats, setStats] = useState({ photos: 0, albums: 0, size: 0 });
  const [loading, setLoading] = useState(true);

  // File Upload states
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [photosRes, albumsRes] = await Promise.all([
        api.get('/photos'),
        api.get('/albums'),
      ]);

      const photos = photosRes.data;
      setRecentPhotos(photos.slice(0, 4));

      // Calculate general stats
      const totalSize = photos.reduce((sum: number, p: any) => sum + p.size, 0);
      setStats({
        photos: photos.length,
        albums: albumsRes.data.length,
        size: totalSize,
      });

      setAlbums(albumsRes.data);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Upload Logic with simulated Pause/Resume progress
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragActive(true);
    } else if (e.type === 'dragleave') {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      addFilesToQueue(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      addFilesToQueue(Array.from(e.target.files));
    }
  };

  const updateQueueItemStatus = (id: string, status: UploadQueueItem['status'], progress?: number, extra?: Partial<UploadQueueItem>) => {
    setUploadQueue((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            status,
            progress: progress !== undefined ? progress : item.progress,
            ...extra,
          };
        }
        return item;
      })
    );
  };

  const startRealUpload = async (id: string, file: File) => {
    const cancelTokenSource = axios.CancelToken.source();
    
    // Update the item to indicate upload has started with the cancel source
    updateQueueItemStatus(id, 'uploading', 0, { cancelTokenSource });

    try {
      const formData = new FormData();
      formData.append('photos', file);

      await api.post('/photos/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        cancelToken: cancelTokenSource.token,
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            updateQueueItemStatus(id, 'uploading', Math.min(percentCompleted, 99));
          }
        },
      });

      updateQueueItemStatus(id, 'completed', 100);
      fetchDashboardData();
      fetchLayoutData(); // update storage gauge in sidebar
    } catch (error) {
      if (axios.isCancel(error)) {
        console.log('Upload cancelled:', id);
      } else {
        console.error('Upload error:', error);
        updateQueueItemStatus(id, 'failed');
      }
    }
  };

  const addFilesToQueue = (files: File[]) => {
    const validFormats = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'image/gif'];
    const newItems: UploadQueueItem[] = files
      .filter((file) => validFormats.includes(file.type))
      .map((file) => ({
        id: Math.random().toString(36).substr(2, 9),
        file,
        progress: 0,
        status: 'pending',
      }));

    if (newItems.length > 0) {
      setUploadQueue((prev) => [...prev, ...newItems]);
      setShowUploadModal(true);

      // Start all uploads in parallel immediately
      newItems.forEach((item) => {
        startRealUpload(item.id, item.file);
      });
    }
  };

  const cancelUpload = (id: string) => {
    setUploadQueue((prev) => {
      const item = prev.find((i) => i.id === id);
      if (item && item.cancelTokenSource) {
        item.cancelTokenSource.cancel('User cancelled upload');
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getImageUrl = (imagePath: string) => {
    if (imagePath.startsWith('http')) return imagePath;
    return `${backendUrl}${imagePath}`;
  };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-tr from-brand-600 via-indigo-600 to-indigo-500 p-8 text-white shadow-xl shadow-brand-500/10 animate-fade-in">
        {/* Subtle decorative elements */}
        <div className="absolute right-0 bottom-0 top-0 w-1/3 opacity-15 pointer-events-none flex items-center justify-center">
          <Sparkles className="w-48 h-48 text-white" />
        </div>
        <div className="relative z-10 max-w-2xl">
          <span className="bg-white/20 text-white font-semibold text-xs px-3 py-1.5 rounded-full backdrop-blur-sm border border-white/10 uppercase tracking-wider">
            100% Free Secure Vault
          </span>
          <h2 className="text-3xl font-extrabold tracking-tight mt-4">
            Welcome back, {user?.name}!
          </h2>
          <p className="text-white/80 font-medium text-sm mt-2 leading-relaxed">
            Your photos are encrypted, private, and fully isolated. You have used {formatSize(stats.size)} of your unlimited vault storage.
          </p>
          <div className="flex gap-4 mt-6">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="bg-white hover:bg-slate-50 text-slate-900 font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-md flex items-center gap-2"
            >
              <Upload className="w-4.5 h-4.5 text-brand-600" />
              Upload Photos
            </button>
            <button
              onClick={() => navigate('/gallery')}
              className="bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all flex items-center gap-2"
            >
              Open Gallery
              <ArrowRight className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
        <input
          type="file"
          multiple
          accept="image/*"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Stats Dashboard Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="p-3 bg-brand-100 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 rounded-xl">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Total Photos</span>
            <h3 className="text-2xl font-extrabold mt-0.5">{stats.photos}</h3>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="p-3 bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl">
            <Folders className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Albums</span>
            <h3 className="text-2xl font-extrabold mt-0.5">{stats.albums}</h3>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center gap-4">
          <div className="p-3 bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <HardDrive className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">Vault size</span>
            <h3 className="text-2xl font-extrabold mt-0.5">{formatSize(stats.size)}</h3>
          </div>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center transition-all ${
          isDragActive
            ? 'border-brand-500 bg-brand-500/5'
            : 'border-slate-300 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-500/60'
        }`}
      >
        <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-500 mb-4">
          <Upload className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold mb-1">Drag and drop your photos here</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 font-medium text-center">
          Supports PNG, JPG, JPEG, WEBP and GIF formats
        </p>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="bg-slate-950 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-bold px-4 py-2 rounded-xl shadow-md"
        >
          Select Files
        </button>
      </div>

      {/* Recent Uploads Section */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">Recent Uploads</h3>
          <button
            onClick={() => navigate('/gallery')}
            className="text-xs font-bold text-brand-500 hover:underline flex items-center gap-1"
          >
            See all photos <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-square rounded-2xl bg-slate-200 dark:bg-slate-900 animate-pulse"></div>
            ))}
          </div>
        ) : recentPhotos.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-slate-400 border border-slate-200 dark:border-slate-800">
            <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium">Your private gallery is empty. Upload your first photo!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {recentPhotos.map((photo) => (
              <div
                key={photo.id}
                onClick={() => navigate('/gallery')}
                className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 cursor-pointer shadow-sm hover:shadow-lg transition-all"
              >
                <img
                  src={getImageUrl(photo.imageUrl)}
                  alt={photo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{photo.title}</p>
                    <p className="text-[10px] text-white/80 font-medium mt-0.5">{formatSize(photo.size)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Albums Section Preview */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold">Albums</h3>
          <button
            onClick={() => navigate('/albums')}
            className="text-xs font-bold text-brand-500 hover:underline flex items-center gap-1"
          >
            Manage albums <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-900 animate-pulse"></div>
            ))}
          </div>
        ) : albums.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-slate-400 border border-slate-200 dark:border-slate-800">
            <FolderPlus className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium">No albums created yet. Group your photos in folders!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {albums.slice(0, 4).map((album) => (
              <div
                key={album.id}
                onClick={() => navigate(`/gallery?albumId=${album.id}`)}
                className="group relative h-36 rounded-2xl overflow-hidden border border-slate-200/60 dark:border-slate-800/80 cursor-pointer shadow-sm hover:shadow-lg transition-all"
              >
                {album.coverImage ? (
                  <img
                    src={getImageUrl(album.coverImage)}
                    alt={album.albumName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-400 group-hover:bg-slate-200/80 dark:group-hover:bg-slate-800/80 transition-colors">
                    <ImageIcon className="w-8 h-8 opacity-45" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-4">
                  <div>
                    <h4 className="text-xs font-extrabold text-white">{album.albumName}</h4>
                    <p className="text-[10px] text-white/80 font-semibold mt-0.5">
                      {album.photoCount} photos
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Queue Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-3xl flex flex-col p-6 max-h-[85vh]">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="font-bold text-lg">Upload Queue</h3>
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadQueue([]);
                }}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List of files in queue */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {uploadQueue.map((item) => (
                <div key={item.id} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/40 dark:border-slate-800/40 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between items-center text-xs font-bold mb-1">
                      <span className="truncate">{item.file.name}</span>
                      <span className="text-slate-500">{item.progress}%</span>
                    </div>

                    <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden mb-1">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.status === 'completed'
                            ? 'bg-green-500'
                            : item.status === 'failed'
                            ? 'bg-red-500'
                            : 'bg-brand-500'
                        }`}
                        style={{ width: `${item.progress}%` }}
                      ></div>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      {formatSize(item.file.size)} • status: {item.status}
                    </span>
                  </div>

                  <div className="flex gap-1.5">
                    {item.status !== 'completed' && item.status !== 'failed' && (
                      <button
                        onClick={() => cancelUpload(item.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-850 text-red-500"
                        title="Cancel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-4 flex justify-end">
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadQueue([]);
                }}
                className="bg-brand-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-md"
              >
                Close Queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
