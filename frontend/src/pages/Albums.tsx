import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderPlus,
  FolderOpen,
  Image as ImageIcon,
  Edit2,
  Trash2,
  X,
  Plus,
  Loader2,
} from 'lucide-react';
import api from '../services/api';

interface Album {
  id: string;
  albumName: string;
  coverImage: string | null;
  photoCount: number;
}

export const Albums: React.FC = () => {
  const navigate = useNavigate();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals / forms states
  const [createOpen, setCreateOpen] = useState(false);
  const [newAlbumName, setNewAlbumName] = useState('');
  
  const [editOpen, setEditOpen] = useState(false);
  const [editAlbumId, setEditAlbumId] = useState('');
  const [editAlbumName, setEditAlbumName] = useState('');

  const fetchAlbums = async () => {
    try {
      setLoading(true);
      const res = await api.get('/albums');
      setAlbums(res.data);
    } catch (error) {
      console.error('Error fetching albums:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlbums();
  }, []);

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumName.trim()) return;

    try {
      await api.post('/albums', { albumName: newAlbumName });
      setNewAlbumName('');
      setCreateOpen(false);
      fetchAlbums();
    } catch (error) {
      console.error(error);
    }
  };

  const handleRenameAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAlbumName.trim()) return;

    try {
      await api.put(`/albums/${editAlbumId}`, { albumName: editAlbumName });
      setEditAlbumName('');
      setEditAlbumId('');
      setEditOpen(false);
      fetchAlbums();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteAlbum = async (id: string, name: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete the album "${name}"? The photos inside will NOT be deleted, they will simply be ungrouped.`
      )
    )
      return;

    try {
      await api.delete(`/albums/${id}`);
      fetchAlbums();
    } catch (error) {
      console.error(error);
    }
  };

  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getImageUrl = (imagePath: string) => {
    if (imagePath.startsWith('http')) return imagePath;
    return `${backendUrl}${imagePath}`;
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold">Your Albums</h2>
          <p className="text-xs text-slate-500 mt-1">Organize your secure vault photos into folders</p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Create Album
        </button>
      </div>

      {/* Albums Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
        </div>
      ) : albums.length === 0 ? (
        <div className="glass-panel rounded-3xl p-16 text-center text-slate-400 border border-slate-200 dark:border-slate-800">
          <FolderPlus className="w-12 h-12 mx-auto mb-3 opacity-40 animate-float" />
          <h4 className="font-bold text-slate-800 dark:text-white text-lg">No Albums Yet</h4>
          <p className="text-sm font-medium mt-1">
            Create folder albums to keep your secure photo vaults sorted.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {albums.map((album) => (
            <div
              key={album.id}
              onClick={() => navigate(`/gallery?albumId=${album.id}`)}
              className="group relative rounded-3xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800/80 shadow-md cursor-pointer hover:shadow-xl transition-all duration-300 flex flex-col h-60"
            >
              {/* Cover Image Area */}
              <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative overflow-hidden">
                {album.coverImage ? (
                  <img
                    src={getImageUrl(album.coverImage)}
                    alt={album.albumName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-slate-600">
                    <ImageIcon className="w-10 h-10 opacity-35" />
                  </div>
                )}
                {/* Actions overlay */}
                <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditAlbumId(album.id);
                      setEditAlbumName(album.albumName);
                      setEditOpen(true);
                    }}
                    className="p-2 rounded-xl bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                    title="Rename"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteAlbum(album.id, album.albumName);
                    }}
                    className="p-2 rounded-xl bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              </div>

              {/* Title Area */}
              <div className="p-4 border-t border-slate-100 dark:border-slate-950 bg-white dark:bg-slate-900 flex justify-between items-center shrink-0">
                <div className="min-w-0">
                  <h4 className="font-bold text-sm truncate leading-tight">{album.albumName}</h4>
                  <p className="text-[10px] text-slate-500 mt-1 font-semibold">
                    {album.photoCount} photos
                  </p>
                </div>
                <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-950 flex items-center justify-center text-slate-500">
                  <FolderOpen className="w-4 h-4" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Album Modal */}
      {createOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-3xl p-6">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="font-bold text-base">Create New Album</h3>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAlbum} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  Album Name
                </label>
                <input
                  type="text"
                  required
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="e.g. Vacation 2026"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-brand-500 text-white font-bold text-xs px-5 py-2 rounded-xl shadow-md"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Album Modal */}
      {editOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-3xl p-6">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <h3 className="font-bold text-base">Rename Album</h3>
              <button
                onClick={() => setEditOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRenameAlbum} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  New Album Name
                </label>
                <input
                  type="text"
                  required
                  value={editAlbumName}
                  onChange={(e) => setEditAlbumName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-brand-500 text-white font-bold text-xs px-5 py-2 rounded-xl shadow-md"
                >
                  Rename
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
