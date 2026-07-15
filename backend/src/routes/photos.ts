import { Router, Response } from 'express';
import multer from 'multer';
import axios from 'axios';
import prisma from '../config/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { processAndStoreImage } from '../services/storage';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Get all photos (not in trash)
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { albumId, favorite, search, sortBy } = req.query;

    const whereClause: any = {
      userId: req.user!.id,
      trashItems: {
        none: {}, // Exclude photos in trash
      },
    };

    if (albumId) {
      whereClause.albumId = albumId === 'null' ? null : (albumId as string);
    }

    if (favorite === 'true') {
      whereClause.favorites = {
        some: {
          userId: req.user!.id,
        },
      };
    }

    if (search) {
      whereClause.title = {
        contains: search as string,
      };
    }

    // Sorting
    let orderBy: any = { createdAt: 'desc' };
    if (sortBy === 'name_asc') orderBy = { title: 'asc' };
    if (sortBy === 'name_desc') orderBy = { title: 'desc' };
    if (sortBy === 'size_asc') orderBy = { size: 'asc' };
    if (sortBy === 'size_desc') orderBy = { size: 'desc' };
    if (sortBy === 'date_asc') orderBy = { createdAt: 'asc' };
    if (sortBy === 'date_desc') orderBy = { createdAt: 'desc' };

    const photos = await prisma.photo.findMany({
      where: whereClause,
      include: {
        favorites: {
          where: {
            userId: req.user!.id,
          },
        },
      },
      orderBy,
    });

    // Format output to include isFavorite flag
    const formattedPhotos = photos.map((photo) => ({
      ...photo,
      isFavorite: photo.favorites.length > 0,
    }));

    return res.json(formattedPhotos);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Upload single or multiple photos
// Can accept field `albumId` to upload directly into an album
router.post('/upload', authenticateToken, upload.array('photos', 20), async (req: AuthRequest, res: Response) => {
  try {
    const files = req.files as Express.Multer.File[];
    const { albumId } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No photo files uploaded' });
    }

    const createdPhotos = [];

    for (const file of files) {
      const { imageUrl, size } = await processAndStoreImage(file, req.user!.id);
      
      // Clean title from file name
      const title = file.originalname.substring(0, file.originalname.lastIndexOf('.')) || file.originalname;

      const photo = await prisma.photo.create({
        data: {
          userId: req.user!.id,
          albumId: albumId || null,
          title,
          imageUrl,
          size,
        },
      });

      createdPhotos.push(photo);
    }

    // Send success notification
    await prisma.notification.create({
      data: {
        userId: req.user!.id,
        title: 'Upload Success',
        message: `Successfully uploaded ${createdPhotos.length} photo(s).`,
      },
    });

    return res.status(201).json(createdPhotos);
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Upload failed' });
  }
});

// Rename photo
router.put('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { title, albumId } = req.body;

    const photo = await prisma.photo.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    const updatedPhoto = await prisma.photo.update({
      where: { id },
      data: {
        title: title !== undefined ? title : photo.title,
        albumId: albumId !== undefined ? (albumId === 'null' ? null : albumId) : photo.albumId,
      },
    });

    return res.json(updatedPhoto);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Soft Delete photo (Move to Trash)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const photo = await prisma.photo.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    // Check if already in trash
    const inTrash = await prisma.trash.findUnique({
      where: {
        userId_photoId: {
          userId: req.user!.id,
          photoId: id,
        },
      },
    });

    if (inTrash) {
      return res.status(400).json({ error: 'Photo is already in trash' });
    }

    // Add to trash
    await prisma.trash.create({
      data: {
        userId: req.user!.id,
        photoId: id,
      },
    });

    // Create delete success notification
    await prisma.notification.create({
      data: {
        userId: req.user!.id,
        title: 'Moved to Trash',
        message: `Photo "${photo.title}" was moved to trash.`,
      },
    });

    return res.json({ message: 'Photo moved to trash successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Bulk Soft Delete
router.post('/bulk-delete', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { photoIds } = req.body;
    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return res.status(400).json({ error: 'List of photoIds is required' });
    }

    // Filter photoIds belonging to user
    const validPhotos = await prisma.photo.findMany({
      where: {
        id: { in: photoIds },
        userId: req.user!.id,
      },
      select: { id: true },
    });

    const validIds = validPhotos.map((p) => p.id);

    // Create trash items in bulk
    const trashOperations = validIds.map((id) =>
      prisma.trash.upsert({
        where: { userId_photoId: { userId: req.user!.id, photoId: id } },
        update: {},
        create: { userId: req.user!.id, photoId: id },
      })
    );

    await prisma.$transaction(trashOperations);

    return res.json({ message: `${validIds.length} photos moved to trash.` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Toggle Favorite photo
router.post('/:id/favorite', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const photo = await prisma.photo.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    const existingFav = await prisma.favorite.findUnique({
      where: {
        userId_photoId: {
          userId: req.user!.id,
          photoId: id,
        },
      },
    });

    let favorited = false;
    if (existingFav) {
      await prisma.favorite.delete({
        where: {
          userId_photoId: {
            userId: req.user!.id,
            photoId: id,
          },
        },
      });
    } else {
      await prisma.favorite.create({
        data: {
          userId: req.user!.id,
          photoId: id,
        },
      });
      favorited = true;
    }

    return res.json({ favorited });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Download Photo File (Proxy to bypass CORS/CSP and send attachment headers)
router.get('/:id/download', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const photo = await prisma.photo.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found' });
    }

    const imgUrl = photo.imageUrl;

    if (imgUrl.startsWith('/uploads/')) {
      // Local file download
      const path = require('path');
      const fs = require('fs');
      const uploadDir = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
      const filename = imgUrl.replace('/uploads/', '');
      const filePath = path.join(uploadDir, filename);

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found on server' });
      }

      res.setHeader('Content-Disposition', `attachment; filename="${photo.title}${path.extname(filename)}"`);
      return res.sendFile(filePath);
    } else {
      // Cloudinary URL download proxy
      const response = await axios({
        url: imgUrl,
        method: 'GET',
        responseType: 'stream',
      });

      const extension = imgUrl.substring(imgUrl.lastIndexOf('.'));
      res.setHeader('Content-Disposition', `attachment; filename="${photo.title}${extension}"`);
      return response.data.pipe(res);
    }
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Download failed' });
  }
});

export default router;
