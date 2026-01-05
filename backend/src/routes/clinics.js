import express from 'express';
import { dbGet, dbAll, dbRun } from '../database.js';
import { requireRole } from '../middleware/auth.js';

import multer from 'multer';
import path from 'path';

const router = express.Router();

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `clinic-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only images are allowed'));
  }
});

// Get all clinics (SUPER_ADMIN only)
router.get('/', requireRole('SUPER_ADMIN'), async (req, res) => {
  try {
    const clinics = await dbAll('SELECT * FROM clinics ORDER BY created_at DESC');
    res.json({ clinics });
  } catch (error) {
    console.error('Get clinics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single clinic
router.get('/:id', requireRole('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    const clinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [id]);

    if (!clinic) {
      return res.status(404).json({ error: 'Clinic not found' });
    }

    res.json(clinic);
  } catch (error) {
    console.error('Get clinic error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create clinic (SUPER_ADMIN only)
router.post('/', requireRole('SUPER_ADMIN'), upload.single('logo'), async (req, res) => {
  try {
    const { name, address, phone, email } = req.body;
    const errors = [];

    if (!name || !name.trim()) {
      errors.push('Clinic name is required');
    }

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const result = await dbRun(
      'INSERT INTO clinics (name, address, phone, email, logo) VALUES (?, ?, ?, ?, ?)',
      [name.trim(), address?.trim() || null, phone?.trim() || null, email?.trim() || null, req.file ? `/uploads/${req.file.filename}` : null]
    );

    const clinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [result.lastID]);
    res.status(201).json(clinic);
  } catch (error) {
    console.error('Create clinic error:', error);
    if (error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Clinic name already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update clinic (SUPER_ADMIN only)
router.put('/:id', requireRole('SUPER_ADMIN'), upload.single('logo'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, address, phone, email } = req.body;
    const errors = [];

    const clinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [id]);
    if (!clinic) {
      return res.status(404).json({ error: 'Clinic not found' });
    }

    if (name !== undefined && !name.trim()) {
      errors.push('Clinic name cannot be empty');
    }

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const updateFields = [];
    const updateValues = [];

    if (name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(name.trim());
    }
    if (address !== undefined) {
      updateFields.push('address = ?');
      updateValues.push(address?.trim() || null);
    }
    if (phone !== undefined) {
      updateFields.push('phone = ?');
      updateValues.push(phone?.trim() || null);
    }
    if (email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(email?.trim() || null);
    }
    if (req.file) {
      updateFields.push('logo = ?');
      updateValues.push(`/uploads/${req.file.filename}`);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateValues.push(id);
    await dbRun(
      `UPDATE clinics SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    const updatedClinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [id]);
    res.json(updatedClinic);
  } catch (error) {
    console.error('Update clinic error:', error);
    if (error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Clinic name already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete clinic (SUPER_ADMIN only)
router.delete('/:id', requireRole('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const clinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [id]);
    if (!clinic) {
      return res.status(404).json({ error: 'Clinic not found' });
    }

    await dbRun('DELETE FROM clinics WHERE id = ?', [id]);
    res.json({ message: 'Clinic deleted successfully' });
  } catch (error) {
    console.error('Delete clinic error:', error);
    if (error.message.includes('FOREIGN KEY constraint')) {
      return res.status(400).json({ error: 'Cannot delete clinic with associated data' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get users for a clinic
router.get('/:id/users', requireRole('SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const clinic = await dbGet('SELECT * FROM clinics WHERE id = ?', [id]);
    if (!clinic) {
      return res.status(404).json({ error: 'Clinic not found' });
    }

    const users = await dbAll(
      'SELECT id, username, email, role, clinic_id, created_at FROM users WHERE clinic_id = ? ORDER BY created_at DESC',
      [id]
    );

    res.json({ users });
  } catch (error) {
    console.error('Get clinic users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

