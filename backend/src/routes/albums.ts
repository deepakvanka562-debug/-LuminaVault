import { Router, Response } from 'express';
import prisma from '../config/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

// Get all albums belonging to the user
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const albums = await prisma.album.findMany({
      where: { userId: req.user!.id },
      include: {
        photos: {
          where: {
            trashItems: {
              none: {}, // Only count photos NOT in trash
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 1, // To dynamically get the cover image
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formattedAlbums = albums.map((album) => {
      // Use coverImage field, or fallback to the image of the latest photo in the album
      const fallbackCover = album.photos.length > 0 ? album.photos[0].imageUrl : null;
      return {
        id: album.id,
        albumName: album.albumName,
        coverImage: album.coverImage || fallbackCover,
        photoCount: album.photos.length,
        createdAt: album.createdAt,
      };
    });

    return res.json(formattedAlbums);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Create Album
router.post('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { albumName, coverImage } = req.body;
    if (!albumName) {
      return res.status(400).json({ error: 'Album name is required' });
    }

    const album = await prisma.album.create({
      data: {
        userId: req.user!.id,
        albumName,
        coverImage: coverImage || null,
      },
    });

    return res.status(201).json(album);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Rename Album
router.put('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { albumName, coverImage } = req.body;

    const album = await prisma.album.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    const updatedAlbum = await prisma.album.update({
      where: { id },
      data: {
        albumName: albumName !== undefined ? albumName : album.albumName,
        coverImage: coverImage !== undefined ? coverImage : album.coverImage,
      },
    });

    return res.json(updatedAlbum);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Delete Album (SetNull is handled by Prisma database schema cascade rules, so photos stay safe!)
router.delete('/:id', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const album = await prisma.album.findFirst({
      where: { id, userId: req.user!.id },
    });

    if (!album) {
      return res.status(404).json({ error: 'Album not found' });
    }

    await prisma.album.delete({ where: { id } });

    return res.json({ message: 'Album deleted successfully. Associated photos are kept.' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
