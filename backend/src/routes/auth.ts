import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import prisma from '../config/prisma';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { processAndStoreImage, deleteStoredImage } from '../services/storage';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-photovault-ai-2026';

// Register User
router.post('/register', async (req: any, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userCount = await prisma.user.count();
    // First user is Admin, others are standard USERS
    const role = userCount === 0 ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
      },
    });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: '7d',
    });

    return res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Login User
router.post('/login', async (req: any, res: Response) => {
  try {
    const { email, password, rememberMe } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const expiresIn = rememberMe ? '30d' : '1d';
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn,
    });

    // Create login success notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Login Success',
        message: `Successfully logged in on ${new Date().toLocaleString()}`,
      },
    });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Google OAuth mock endpoint (accepts googleId, name, email, avatar)
router.post('/google-login', async (req: any, res: Response) => {
  try {
    const { googleId, name, email, avatar } = req.body;

    if (!googleId || !email || !name) {
      return res.status(400).json({ error: 'Google details are incomplete' });
    }

    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      // Create user with dummy password since it's OAuth
      const dummyPassword = await bcrypt.hash(Math.random().toString(36).substring(2), 10);
      const userCount = await prisma.user.count();
      const role = userCount === 0 ? 'ADMIN' : 'USER';

      user = await prisma.user.create({
        data: {
          name,
          email,
          password: dummyPassword,
          googleId,
          avatar,
          role,
        },
      });
    } else if (!user.googleId) {
      // Link googleId if user exists but registered via password
      user = await prisma.user.update({
        where: { email },
        data: { googleId, avatar: user.avatar || avatar },
      });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: '7d',
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Google Login Success',
        message: 'Successfully logged in using Google OAuth',
      },
    });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Get profile
router.get('/profile', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
      },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json(user);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Update profile info
router.put('/profile', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    // Check if email taken by someone else
    const emailOwner = await prisma.user.findUnique({ where: { email } });
    if (emailOwner && emailOwner.id !== req.user!.id) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name, email },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
      },
    });

    return res.json(user);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Upload Avatar
router.post('/profile/avatar', authenticateToken, upload.single('avatar'), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Avatar file is required' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (user && user.avatar) {
      // Delete old avatar
      await deleteStoredImage(user.avatar);
    }

    const { imageUrl } = await processAndStoreImage(req.file, req.user!.id);

    const updatedUser = await prisma.user.update({
      where: { id: req.user!.id },
      data: { avatar: imageUrl },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
      },
    });

    return res.json(updatedUser);
  } catch (error: any) {
    console.error(error);
    return res.status(500).json({ error: error.message || 'Server error' });
  }
});

// Change password
router.put('/change-password', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old password and new password are required' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Incorrect old password' });
    }

    const hashedNewPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: req.user!.id },
      data: { password: hashedNewPassword },
    });

    await prisma.notification.create({
      data: {
        userId: req.user!.id,
        title: 'Password Changed',
        message: 'Your password was successfully updated',
      },
    });

    return res.json({ message: 'Password changed successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Download backup data
router.get('/backup', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        photos: true,
        albums: true,
        favorites: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const backupData = {
      user: {
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        createdAt: user.createdAt,
      },
      photos: user.photos,
      albums: user.albums,
      favorites: user.favorites,
      exportedAt: new Date().toISOString(),
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=photovault-backup-${req.user!.id}.json`);
    return res.send(JSON.stringify(backupData, null, 2));
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// Delete account
router.delete('/delete-account', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { photos: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete all associated files from storage
    if (user.avatar) {
      await deleteStoredImage(user.avatar);
    }
    for (const photo of user.photos) {
      await deleteStoredImage(photo.imageUrl);
    }

    // Cascade delete via Prisma
    await prisma.user.delete({ where: { id: req.user!.id } });

    return res.json({ message: 'Account and all associated photos deleted successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
