import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  ChevronDown,
  Trash2,
  Download,
  Heart,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  FolderPlus,
  Loader2,
} from 'lucide-react';
import api from '../services/api';

interface Photo {
  id: string;
  title: string;
  imageUrl: string;
  size: number;
  createdAt: string;
  albumId: string | null;
  isFavorite: boolean;
}

interface Album {
  id: string;
  albumName: string;
}

export const Gallery: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search states
  const searchVal = searchParams.get('search') || '';
  const albumIdVal = searchParams.get('albumId') || 'all';
  const favoriteVal = searchParams.get('favorite') || 'false';
  const sortByVal = searchParams.get('sortBy') || 'date_desc';

  // Selection states
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMoveAlbumOpen, setBulkMoveAlbumOpen] = useState(false);

  // Lightbox / Fullscreen state
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [slideshowPlaying, setSlideshowPlaying] = useState(false);

  const fetchGalleryData = async () => {
    try {
      setLoading(true);
      const paramsObj: any = {};
      if (searchVal) paramsObj.search = searchVal;
      if (albumIdVal !== 'all') paramsObj.albumId = albumIdVal;
      if (favoriteVal === 'true') paramsObj.favorite = 'true';
      paramsObj.sortBy = sortByVal;

      const [photosRes, albumsRes] = await Promise.all([
        api.get('/photos', { params: paramsObj }),
        api.get('/albums'),
      ]);

      setPhotos(photosRes.data);
      setAlbums(albumsRes.data);
    } catch (error) {
      console.error('Error fetching gallery:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGalleryData();
  }, [searchVal, albumIdVal, favoriteVal, sortByVal]);

  // Slideshow Timer
  useEffect(() => {
    let interval: any;
    if (slideshowPlaying && activePhotoIndex !== null) {
      interval = setInterval(() => {
        setActivePhotoIndex((prevIndex) => {
          if (prevIndex === null) return null;
          return (prevIndex + 1) % photos.length;
        });
        setZoomLevel(1); // Reset zoom on transition
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [slideshowPlaying, activePhotoIndex, photos.length]);

  const handleFavoriteToggle = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    try {
      await api.post(`/photos/${id}/favorite`);
      setPhotos((prev) =>
        prev.map((photo) => {
          if (photo.id === id) {
            return { ...photo, isFavorite: !photo.isFavorite };
          }
          return photo;
        })
      );
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeletePhoto = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    if (!window.confirm('Move this photo to trash?')) return;
    try {
      await api.delete(`/photos/${id}`);
      setPhotos((prev) => prev.filter((photo) => photo.id !== id));
      if (activePhotoIndex !== null) {
        setActivePhotoIndex(null);
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Bulk actions handlers
  const toggleSelectPhoto = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Move the ${selectedIds.length} selected photos to trash?`)) return;
    try {
      await api.post('/photos/bulk-delete', { photoIds: selectedIds });
      setPhotos((prev) => prev.filter((p) => !selectedIds.includes(p.id)));
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBulkFavorite = async () => {
    try {
      const favPromises = selectedIds.map((id) => api.post(`/photos/${id}/favorite`));
      await Promise.all(favPromises);
      fetchGalleryData();
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBulkMoveAlbum = async (albumId: string) => {
    try {
      const movePromises = selectedIds.map((id) =>
        api.put(`/photos/${id}`, { albumId: albumId === 'none' ? 'null' : albumId })
      );
      await Promise.all(movePromises);
      fetchGalleryData();
      setSelectedIds([]);
      setBulkMoveAlbumOpen(false);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBulkDownload = () => {
    // Sequentially trigger download endpoints
    selectedIds.forEach((id) => {
      const link = document.createElement('a');
      link.href = `${api.defaults.baseURL}/photos/${id}/download`;
      // Open in blank window to trigger attachment headers
      window.open(link.href, '_blank');
    });
    setSelectedIds([]);
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const backendUrl = import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace('/api', '') : 'http://localhost:5000';
  const getImageUrl = (imagePath: string) => {
    if (imagePath.startsWith('http')) return imagePath;
    return `${backendUrl}${imagePath}`;
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchParams((prev) => {
      if (value) prev.set('search', value);
      else prev.delete('search');
      return prev;
    });
  };

  const handleAlbumFilterChange = (albumId: string) => {
    setSearchParams((prev) => {
      if (albumId !== 'all') prev.set('albumId', albumId);
      else prev.delete('albumId');
      return prev;
    });
  };

  const handleFavoriteToggleFilter = () => {
    setSearchParams((prev) => {
      if (favoriteVal === 'false') prev.set('favorite', 'true');
      else prev.delete('favorite');
      return prev;
    });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const sortVal = e.target.value;
    setSearchParams((prev) => {
      prev.set('sortBy', sortVal);
      return prev;
    });
  };

  return (
    <div className="space-y-6">
      {/* Filtering and search controls */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        {/* Search Input */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchVal}
            onChange={handleSearchChange}
            placeholder="Search by photo name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all dark:text-white"
          />
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap gap-2.5 items-center">
          {/* Albums dropdown */}
          <div className="relative">
            <select
              value={albumIdVal}
              onChange={(e) => handleAlbumFilterChange(e.target.value)}
              className="appearance-none pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm font-semibold focus:outline-none dark:text-white cursor-pointer"
            >
              <option value="all">All Albums</option>
              <option value="null">Unassigned</option>
              {albums.map((album) => (
                <option key={album.id} value={album.id}>
                  {album.albumName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Favorites selector button */}
          <button
            onClick={handleFavoriteToggleFilter}
            className={`px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition-all ${
              favoriteVal === 'true'
                ? 'bg-rose-500/10 border-rose-500 text-rose-500'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Heart className={`w-4.5 h-4.5 ${favoriteVal === 'true' ? 'fill-rose-500' : ''}`} />
            Favorites
          </button>

          {/* Sort selection */}
          <div className="relative">
            <select
              value={sortByVal}
              onChange={handleSortChange}
              className="appearance-none pl-4 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 text-sm font-semibold focus:outline-none dark:text-white cursor-pointer"
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="name_asc">Name A-Z</option>
              <option value="name_desc">Name Z-A</option>
              <option value="size_desc">Size (Large)</option>
              <option value="size_asc">Size (Small)</option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Main Grid View */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
        </div>
      ) : photos.length === 0 ? (
        <div className="glass-panel rounded-3xl p-16 text-center text-slate-400 border border-slate-200 dark:border-slate-800">
          <SlidersHorizontal className="w-12 h-12 mx-auto mb-3 opacity-40 animate-pulse" />
          <h4 className="font-bold text-slate-800 dark:text-white text-lg">No Photos Found</h4>
          <p className="text-sm font-medium mt-1">
            Try adjusting your search queries or filter attributes.
          </p>
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 md:columns-4 gap-4 space-y-4">
          {photos.map((photo, index) => {
            const isSelected = selectedIds.includes(photo.id);
            return (
              <div
                key={photo.id}
                onClick={() => {
                  setActivePhotoIndex(index);
                  setZoomLevel(1);
                }}
                className={`group relative break-inside-avoid rounded-2xl overflow-hidden border cursor-pointer transition-all duration-300 ${
                  isSelected
                    ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-md'
                    : 'border-slate-200/60 dark:border-slate-850 shadow-sm hover:shadow-lg'
                }`}
              >
                {/* Select Checkbox (visible on hover or if already selected) */}
                <button
                  onClick={(e) => toggleSelectPhoto(photo.id, e)}
                  className={`absolute top-3 left-3 z-10 w-5 h-5 rounded-full border flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'bg-black/20 border-white/60 text-transparent group-hover:bg-white/30 group-hover:border-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 fill-current text-white" />
                </button>

                {/* Hover Quick Actions */}
                <div className="absolute top-3 right-3 z-10 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => handleFavoriteToggle(photo.id, e)}
                    className="p-1.5 rounded-lg bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                  >
                    <Heart className={`w-4 h-4 ${photo.isFavorite ? 'text-rose-500 fill-rose-500' : ''}`} />
                  </button>
                  <button
                    onClick={(e) => handleDeletePhoto(photo.id, e)}
                    className="p-1.5 rounded-lg bg-black/45 hover:bg-black/60 text-white backdrop-blur-sm transition-all"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>

                <img
                  src={getImageUrl(photo.imageUrl)}
                  alt={photo.title}
                  loading="lazy"
                  className="w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/70 to-transparent p-4.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <h4 className="text-xs font-bold text-white truncate">{photo.title}</h4>
                  <p className="text-[10px] text-white/80 font-medium mt-0.5">{formatSize(photo.size)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bulk Operations Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 glass-panel-heavy border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl px-6 py-3.5 flex flex-wrap items-center gap-4 animate-float">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {selectedIds.length} Selected
          </span>
          <div className="h-4 w-px bg-slate-200 dark:bg-slate-800"></div>

          <div className="flex gap-2">
            <button
              onClick={handleBulkFavorite}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 transition-colors"
              title="Add Selected to Favorites"
            >
              <Heart className="w-4.5 h-4.5 text-rose-500" />
            </button>
            <button
              onClick={handleBulkDownload}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 transition-colors"
              title="Download Selected"
            >
              <Download className="w-4.5 h-4.5 text-brand-500" />
            </button>

            {/* Move to Album Action */}
            <div className="relative">
              <button
                onClick={() => setBulkMoveAlbumOpen(!bulkMoveAlbumOpen)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 transition-colors"
                title="Move Selected to Album"
              >
                <FolderPlus className="w-4.5 h-4.5 text-purple-500" />
              </button>

              {bulkMoveAlbumOpen && (
                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-48 glass-panel-heavy border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 shadow-xl flex flex-col gap-1 z-40">
                  <span className="text-[10px] text-slate-400 font-bold px-2 py-1 uppercase tracking-wider">Move to album</span>
                  <button
                    onClick={() => handleBulkMoveAlbum('none')}
                    className="w-full text-left text-xs font-semibold px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300"
                  >
                    Unassigned (None)
                  </button>
                  {albums.map((alb) => (
                    <button
                      key={alb.id}
                      onClick={() => handleBulkMoveAlbum(alb.id)}
                      className="w-full text-left text-xs font-semibold px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-700 dark:text-slate-300 truncate"
                    >
                      {alb.albumName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleBulkDelete}
              className="p-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/40 text-red-500 transition-colors"
              title="Delete Selected"
            >
              <Trash2 className="w-4.5 h-4.5" />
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

      {/* Lightbox / Fullscreen Lightroom Modal */}
      {activePhotoIndex !== null && (
        <div className="fixed inset-0 bg-black/95 z-50 flex flex-col select-none">
          {/* Header Bar */}
          <div className="h-16 flex items-center justify-between px-6 bg-gradient-to-b from-black/60 to-transparent absolute top-0 inset-x-0 z-55">
            <div className="min-w-0">
              <h3 className="text-white font-bold text-sm truncate">{photos[activePhotoIndex].title}</h3>
              <p className="text-white/60 text-[10px] mt-0.5">
                {formatSize(photos[activePhotoIndex].size)} • {new Date(photos[activePhotoIndex].createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setSlideshowPlaying(!slideshowPlaying)}
                className={`p-2 rounded-xl backdrop-blur-sm transition-all ${
                  slideshowPlaying ? 'bg-brand-500 text-white' : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title={slideshowPlaying ? 'Pause Slideshow' : 'Play Slideshow'}
              >
                {slideshowPlaying ? <Pause className="w-4.5 h-4.5" /> : <Play className="w-4.5 h-4.5" />}
              </button>

              <button
                onClick={() => setZoomLevel((z) => Math.min(z + 0.5, 3))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all"
                title="Zoom In"
              >
                <ZoomIn className="w-4.5 h-4.5" />
              </button>

              <button
                onClick={() => setZoomLevel((z) => Math.max(z - 0.5, 1))}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all"
                title="Zoom Out"
              >
                <ZoomOut className="w-4.5 h-4.5" />
              </button>

              <button
                onClick={() => handleFavoriteToggle(photos[activePhotoIndex].id)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all"
              >
                <Heart className={`w-4.5 h-4.5 ${photos[activePhotoIndex].isFavorite ? 'text-rose-500 fill-rose-500' : ''}`} />
              </button>

              <a
                href={`${api.defaults.baseURL}/photos/${photos[activePhotoIndex].id}/download`}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all"
              >
                <Download className="w-4.5 h-4.5" />
              </a>

              <button
                onClick={() => handleDeletePhoto(photos[activePhotoIndex].id)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all"
              >
                <Trash2 className="w-4.5 h-4.5 text-red-400" />
              </button>

              <button
                onClick={() => {
                  setActivePhotoIndex(null);
                  setSlideshowPlaying(false);
                }}
                className="p-2 rounded-xl bg-white/20 hover:bg-white/30 text-white transition-all ml-4"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Main Lightroom Display Area */}
          <div className="flex-1 flex items-center justify-between px-4 relative">
            {/* Left navigation arrow */}
            <button
              onClick={() => {
                setActivePhotoIndex((prev) => (prev !== null ? (prev - 1 + photos.length) % photos.length : null));
                setZoomLevel(1);
              }}
              className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all z-20"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            {/* Photo Image with scale transformation */}
            <div className="flex-1 h-full flex items-center justify-center p-8 overflow-hidden z-10">
              <img
                src={getImageUrl(photos[activePhotoIndex].imageUrl)}
                alt={photos[activePhotoIndex].title}
                style={{ transform: `scale(${zoomLevel})` }}
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl transition-transform duration-200"
              />
            </div>

            {/* Right navigation arrow */}
            <button
              onClick={() => {
                setActivePhotoIndex((prev) => (prev !== null ? (prev + 1) % photos.length : null));
                setZoomLevel(1);
              }}
              className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-all z-20"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
