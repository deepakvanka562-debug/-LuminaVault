import { Router, Response } from 'express';
import prisma from '../config/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth';

const router = Router();

// Get user notifications
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return res.json(notifications);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Mark notifications as read (either single id or all)
router.post('/read', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.body;

    if (id) {
      // Mark single notification as read
      await prisma.notification.updateMany({
        where: { id, userId: req.user!.id },
        data: { isRead: true },
      });
    } else {
      // Mark all user notifications as read
      await prisma.notification.updateMany({
        where: { userId: req.user!.id },
        data: { isRead: true },
      });
    }

    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Clear all notifications
router.delete('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.notification.deleteMany({
      where: { userId: req.user!.id },
    });
    return res.json({ success: true, message: 'All notifications cleared' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
