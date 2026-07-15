import React, { useState, useEffect } from 'react';
import { Trash2, RotateCcw, CheckCircle2, Loader2 } from 'lucide-react';
import api from '../services/api';

interface TrashItem {
  trashId: string;
  deletedAt: string;
  photo: {
    id: string;
    title: string;
    imageUrl: string;
    size: number;
  };
}

export const Trash: React.FC = () => {
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]); // holds photo ids

  const fetchTrash = async () => {
    try {
      setLoading(true);
      const res = await api.get('/trash');
      setTrashItems(res.data);
    } catch (error) {
      console.error('Error fetching trash:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrash();
  }, []);

  const handleRestore = async (photoId: string) => {
    try {
      await api.post(`/trash/${photoId}/restore`);
      setTrashItems((prev) => prev.filter((item) => item.photo.id !== photoId));
      setSelectedIds((prev) => prev.filter((id) => id !== photoId));
    } catch (error) {
      console.error(error);
    }
  };

  const handlePermanentDelete = async (photoId: string) => {
    if (!window.confirm('Delete this photo permanently? This action CANNOT be undone.')) return;
    try {
      await api.delete(`/trash/${photoId}/permanent`);
      setTrashItems((prev) => prev.filter((item) => item.photo.id !== photoId));
      setSelectedIds((prev) => prev.filter((id) => id !== photoId));
    } catch (error) {
      console.error(error);
    }
  };

  const handleBulkRestore = async () => {
    try {
      await api.post('/trash/bulk-restore', { photoIds: selectedIds });
      setTrashItems((prev) => prev.filter((item) => !selectedIds.includes(item.photo.id)));
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBulkPermanentDelete = async () => {
    if (!window.confirm(`Delete the ${selectedIds.length} selected photos permanently? This action CANNOT be undone.`)) return;
    try {
      await api.post('/trash/bulk-permanent', { photoIds: selectedIds });
      setTrashItems((prev) => prev.filter((item) => !selectedIds.includes(item.photo.id)));
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleEmptyTrash = async () => {
    if (!window.confirm('Empty the entire trash bin? All photos will be permanently deleted.')) return;
    try {
      await api.delete('/trash/empty');
      setTrashItems([]);
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
    }
  };

  const toggleSelect = (photoId: string) => {
    setSelectedIds((prev) =>
      prev.includes(photoId) ? prev.filter((id) => id !== photoId) : [...prev, photoId]
    );
  };



  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getImageUrl = (imagePath: string) => {
    if (imagePath.startsWith('http')) return imagePath;
    return `${backendUrl}${imagePath}`;
  };

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-bold">Trash Bin</h2>
          <p className="text-xs text-slate-500 mt-1">
            Items here are kept temporarily. Deleted items are permanently removed from the server.
          </p>
        </div>
        {trashItems.length > 0 && (
          <button
            onClick={handleEmptyTrash}
            className="bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-500 text-xs font-bold px-4.5 py-2.5 rounded-xl transition-all"
          >
            Empty Trash
          </button>
        )}
      </div>

      {/* Main Grid View */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
        </div>
      ) : trashItems.length === 0 ? (
        <div className="glass-panel rounded-3xl p-16 text-center text-slate-400 border border-slate-200 dark:border-slate-800">
          <Trash2 className="w-12 h-12 mx-auto mb-3 opacity-40 animate-float" />
          <h4 className="font-bold text-slate-800 dark:text-white text-lg">Trash Bin is Empty</h4>
          <p className="text-sm font-medium mt-1">No soft-deleted photos are inside your vault bin.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {trashItems.map((item) => {
            const isSelected = selectedIds.includes(item.photo.id);
            return (
              <div
                key={item.trashId}
                onClick={() => toggleSelect(item.photo.id)}
                className={`group relative aspect-square rounded-2xl overflow-hidden border cursor-pointer transition-all duration-200 ${
                  isSelected
                    ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-md'
                    : 'border-slate-200 dark:border-slate-850 shadow-sm'
                }`}
              >
                {/* Select button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(item.photo.id);
                  }}
                  className={`absolute top-2.5 left-2.5 z-10 w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'bg-black/20 border-white/60 text-transparent group-hover:bg-white/30 group-hover:border-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 fill-current text-white" />
                </button>

                {/* Overlaid Actions */}
                <div className="absolute top-2.5 right-2.5 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRestore(item.photo.id);
                    }}
                    className="p-1.5 rounded-lg bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                    title="Restore Photo"
                  >
                    <RotateCcw className="w-4 h-4 text-green-400" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePermanentDelete(item.photo.id);
                    }}
                    className="p-1.5 rounded-lg bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                    title="Delete Permanently"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>

                <img
                  src={getImageUrl(item.photo.imageUrl)}
                  alt={item.photo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-355"
                />

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <h4 className="text-xs font-bold text-white truncate leading-tight">{item.photo.title}</h4>
                  <p className="text-[9px] text-white/70 font-semibold mt-1">
                    Deleted {new Date(item.deletedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 glass-panel-heavy border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl px-6 py-3 flex items-center gap-4 animate-float">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {selectedIds.length} Selected
          </span>
          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800"></div>

          <div className="flex gap-2">
            <button
              onClick={handleBulkRestore}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-xs font-bold px-3 transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-green-500" />
              Restore
            </button>
            <button
              onClick={handleBulkPermanentDelete}
              className="p-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-500 flex items-center gap-1.5 text-xs font-bold px-3 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete Permanently
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800"></div>
          <button
            onClick={() => setSelectedIds([])}
            className="text-[10px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 uppercase tracking-wider"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};
