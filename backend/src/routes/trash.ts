import { Router, Response } from 'express';
import prisma from '../config/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { deleteStoredImage } from '../services/storage';

const router = Router();

// Get all photos in trash
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const trashItems = await prisma.trash.findMany({
      where: { userId: req.user!.id },
      include: {
        photo: true,
      },
      orderBy: { deletedAt: 'desc' },
    });

    const formattedTrash = trashItems.map((item) => ({
      trashId: item.id,
      deletedAt: item.deletedAt,
      photo: item.photo,
    }));

    return res.json(formattedTrash);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Restore photo from trash
router.post('/:photoId/restore', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { photoId } = req.params;

    const trashItem = await prisma.trash.findUnique({
      where: {
        userId_photoId: {
          userId: req.user!.id,
          photoId,
        },
      },
    });

    if (!trashItem) {
      return res.status(404).json({ error: 'Photo not found in trash' });
    }

    // Delete trash entry to restore photo
    await prisma.trash.delete({
      where: {
        userId_photoId: {
          userId: req.user!.id,
          photoId,
        },
      },
    });

    return res.json({ message: 'Photo restored successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Bulk Restore
router.post('/bulk-restore', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { photoIds } = req.body;
    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return res.status(400).json({ error: 'List of photoIds is required' });
    }

    await prisma.trash.deleteMany({
      where: {
        userId: req.user!.id,
        photoId: { in: photoIds },
      },
    });

    return res.json({ message: `${photoIds.length} photos restored successfully.` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Permanently delete a photo
router.delete('/:photoId/permanent', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { photoId } = req.params;

    const photo = await prisma.photo.findFirst({
      where: {
        id: photoId,
        userId: req.user!.id,
        trashItems: {
          some: {}, // Must be in trash to delete permanently
        },
      },
    });

    if (!photo) {
      return res.status(404).json({ error: 'Photo not found in trash' });
    }

    // Delete photo file from storage (Local / Cloudinary)
    await deleteStoredImage(photo.imageUrl);

    // Delete photo from database (this will cascade delete Favorites and Trash entries)
    await prisma.photo.delete({
      where: { id: photoId },
    });

    return res.json({ message: 'Photo deleted permanently' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Bulk Permanent Delete
router.post('/bulk-permanent', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { photoIds } = req.body;
    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return res.status(400).json({ error: 'List of photoIds is required' });
    }

    // Find valid photos in trash
    const photosToDelete = await prisma.photo.findMany({
      where: {
        id: { in: photoIds },
        userId: req.user!.id,
        trashItems: { some: {} },
      },
    });

    for (const photo of photosToDelete) {
      await deleteStoredImage(photo.imageUrl);
    }

    const deleteIds = photosToDelete.map((p) => p.id);
    await prisma.photo.deleteMany({
      where: { id: { in: deleteIds } },
    });

    return res.json({ message: `${deleteIds.length} photos deleted permanently.` });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Empty Trash
router.delete('/empty', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const trashItems = await prisma.trash.findMany({
      where: { userId: req.user!.id },
      include: { photo: true },
    });

    if (trashItems.length === 0) {
      return res.json({ message: 'Trash is already empty' });
    }

    // Delete physical files
    for (const item of trashItems) {
      await deleteStoredImage(item.photo.imageUrl);
    }

    // Delete from DB (cascade rules will clean up trash records)
    const photoIds = trashItems.map((item) => item.photoId);
    await prisma.photo.deleteMany({
      where: { id: { in: photoIds } },
    });

    return res.json({ message: 'Trash emptied successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
