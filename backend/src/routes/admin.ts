import { Router, Response } from 'express';
import prisma from '../config/prisma';
import { authenticateToken, requireAdmin, AuthRequest } from '../middleware/auth';
import { deleteStoredImage } from '../services/storage';

const router = Router();

// Apply admin authentication to all routes here
router.use(authenticateToken);
router.use(requireAdmin);

// Get all users with photo counts, album counts, and storage usage
router.get('/users', async (req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
        photos: {
          select: { size: true },
        },
        _count: {
          select: { albums: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formattedUsers = users.map((user) => {
      const photoCount = user.photos.length;
      const totalStorage = user.photos.reduce((sum, photo) => sum + photo.size, 0);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt,
        photoCount,
        albumCount: user._count.albums,
        storageUsed: totalStorage,
      };
    });

    return res.json(formattedUsers);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Update user role (e.g., ADMIN <-> USER)
router.put('/users/:id/role', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (role !== 'USER' && role !== 'ADMIN' && role !== 'BLOCKED') {
      return res.status(400).json({ error: 'Invalid role. Must be USER, ADMIN, or BLOCKED.' });
    }

    // Prevent blocking oneself
    if (id === req.user!.id) {
      return res.status(400).json({ error: 'You cannot change your own role.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, name: true, email: true, role: true },
    });

    return res.json(updatedUser);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Delete user permanently along with their photos and folder files
router.delete('/users/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (id === req.user!.id) {
      return res.status(400).json({ error: 'You cannot delete your own admin account.' });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      include: { photos: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete user files from storage
    if (user.avatar) {
      await deleteStoredImage(user.avatar);
    }
    for (const photo of user.photos) {
      await deleteStoredImage(photo.imageUrl);
    }

    // Delete user from DB (cascade delete will clean up albums, photos, favorites, notifications, etc.)
    await prisma.user.delete({ where: { id } });

    return res.json({ message: 'User and all user files deleted successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Get admin analytics
router.get('/analytics', async (req: AuthRequest, res: Response) => {
  try {
    const totalUsers = await prisma.user.count();
    const totalPhotos = await prisma.photo.count();
    const totalAlbums = await prisma.album.count();

    const allPhotos = await prisma.photo.findMany({ select: { size: true } });
    const totalStorageUsed = allPhotos.reduce((sum, photo) => sum + photo.size, 0);

    // Active users: count users who logged in or did actions recently,
    // let's estimate active users by count of users who have notifications or photos
    const activeUsersCount = await prisma.user.count({
      where: {
        OR: [{ photos: { some: {} } }, { notifications: { some: {} } }],
      },
    });

    // Recent photo uploads (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentPhotos = await prisma.photo.count({
      where: {
        createdAt: {
          gte: sevenDaysAgo,
        },
      },
    });

    return res.json({
      totalUsers,
      totalPhotos,
      totalAlbums,
      totalStorageUsed, // in bytes
      activeUsers: activeUsersCount,
      recentUploads7Days: recentPhotos,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
