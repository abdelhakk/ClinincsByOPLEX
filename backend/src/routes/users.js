import express from 'express';
import bcrypt from 'bcryptjs';
import { dbAll, dbGet, dbRun } from '../database.js';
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
    cb(null, `user-${Date.now()}${path.extname(file.originalname)}`);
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

// Helper to map roles
const mapRole = (role) => {
  const roleMap = {
    'admin': 'SUPER_ADMIN',
    'doctor': 'DOCTOR',
    'receptionist': 'RECEPTIONIST'
  };
  return roleMap[role] || role;
};

// Get all users (SUPER_ADMIN sees all, CLINIC_ADMIN sees clinic users, DOCTOR sees clinic receptionists)
router.get('/', async (req, res) => {
  try {
    const userRole = req.user.role;

    let query = 'SELECT id, username, email, role, clinic_id, photo, created_at FROM users';
    const params = [];

    if (userRole === 'SUPER_ADMIN') {
      // SUPER_ADMIN sees all users
      query += ' ORDER BY created_at DESC';
    } else if (userRole === 'CLINIC_ADMIN') {
      // CLINIC_ADMIN sees users in their clinic
      query += ' WHERE clinic_id = ? ORDER BY created_at DESC';
      params.push(req.user.clinic_id);
    } else if (userRole === 'DOCTOR') {
      // DOCTOR sees only RECEPTIONIST users in their clinic
      query += ' WHERE clinic_id = ? AND role IN (?, ?) ORDER BY created_at DESC';
      params.push(req.user.clinic_id, 'RECEPTIONIST', 'receptionist');
    } else {
      // RECEPTIONIST cannot see other users
      return res.status(403).json({ error: 'Access denied' });
    }

    const users = await dbAll(query, params);
    res.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create user (SUPER_ADMIN can create any user, CLINIC_ADMIN can create clinic users, DOCTOR can create receptionists)
router.post('/', upload.single('photo'), async (req, res) => {
  try {
    const { username, email, password, role, clinic_id } = req.body;
    const errors = [];

    const userRole = req.user.role;

    if (!username || !username.trim()) {
      errors.push('Username is required');
    }
    if (!email || !email.trim()) {
      errors.push('Email is required');
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        errors.push('Email format is invalid');
      }
    }
    if (!password || password.length < 6) {
      errors.push('Password is required and must be at least 6 characters');
    }
    if (!role) {
      errors.push('Role is required');
    } else {
      const validRoles = ['SUPER_ADMIN', 'CLINIC_ADMIN', 'DOCTOR', 'RECEPTIONIST'];
      if (!validRoles.includes(role)) {
        errors.push('Invalid role');
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Role-based permissions
    let targetClinicId = clinic_id;

    if (userRole === 'SUPER_ADMIN') {
      // SUPER_ADMIN can create any user, but SUPER_ADMIN cannot have clinic_id
      if (role === 'SUPER_ADMIN') {
        targetClinicId = null;
      } else if (!targetClinicId) {
        errors.push('Clinic ID is required for non-SUPER_ADMIN users');
      }
    } else if (userRole === 'CLINIC_ADMIN') {
      // CLINIC_ADMIN can only create users in their clinic (not SUPER_ADMIN)
      if (role === 'SUPER_ADMIN') {
        return res.status(403).json({ errors: ['Cannot create SUPER_ADMIN users'] });
      }
      targetClinicId = req.user.clinic_id;
    } else if (userRole === 'DOCTOR') {
      // DOCTOR can only create RECEPTIONIST users in their clinic
      if (role !== 'RECEPTIONIST') {
        return res.status(403).json({ errors: ['Doctors can only create receptionist users'] });
      }
      targetClinicId = req.user.clinic_id;
    } else {
      return res.status(403).json({ errors: ['Access denied'] });
    }

    // Check if username exists
    const existingUsername = await dbGet('SELECT id FROM users WHERE username = ?', [username.trim()]);
    if (existingUsername) {
      return res.status(400).json({ errors: ['Username already exists'] });
    }

    // Check if email exists
    const existingEmail = await dbGet('SELECT id FROM users WHERE email = ?', [email.trim()]);
    if (existingEmail) {
      return res.status(400).json({ errors: ['Email already exists'] });
    }

    // Check clinic exists if clinic_id provided
    if (targetClinicId) {
      const clinic = await dbGet('SELECT id FROM clinics WHERE id = ?', [targetClinicId]);
      if (!clinic) {
        return res.status(400).json({ errors: ['Clinic not found'] });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await dbRun(
      'INSERT INTO users (username, email, password, role, clinic_id, photo) VALUES (?, ?, ?, ?, ?, ?)',
      [username.trim(), email.trim(), hashedPassword, role, targetClinicId, req.file ? `/uploads/${req.file.filename}` : null]
    );

    const newUser = await dbGet(
      'SELECT id, username, email, role, clinic_id, photo, created_at FROM users WHERE id = ?',
      [result.lastID]
    );

    res.status(201).json(newUser);
  } catch (error) {
    console.error('Create user error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Username or email already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user
router.put('/:id', upload.single('photo'), async (req, res) => {
  try {
    const { id } = req.params;
    const { username, email, role, clinic_id, password } = req.body;
    const errors = [];

    const userRole = req.user.role;

    // Get existing user
    const existingUser = await dbGet('SELECT * FROM users WHERE id = ?', [id]);
    if (!existingUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existingUserRole = mapRole(existingUser.role);

    // Permission checks
    if (userRole === 'DOCTOR') {
      // DOCTOR can only update RECEPTIONIST users in their clinic
      if (existingUserRole !== 'RECEPTIONIST' || existingUser.clinic_id !== req.user.clinic_id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      // DOCTOR cannot change role or clinic_id
      if (role && role !== 'RECEPTIONIST') {
        return res.status(403).json({ errors: ['Cannot change user role'] });
      }
    } else if (userRole === 'CLINIC_ADMIN') {
      // CLINIC_ADMIN can only update users in their clinic (not SUPER_ADMIN)
      if (existingUserRole === 'SUPER_ADMIN' || existingUser.clinic_id !== req.user.clinic_id) {
        return res.status(403).json({ error: 'Access denied' });
      }
      // CLINIC_ADMIN cannot create SUPER_ADMIN
      if (role === 'SUPER_ADMIN') {
        return res.status(403).json({ errors: ['Cannot change user to SUPER_ADMIN'] });
      }
    } else if (userRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Validation
    if (email && email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        errors.push('Email format is invalid');
      }
    }

    if (role) {
      const validRoles = ['SUPER_ADMIN', 'CLINIC_ADMIN', 'DOCTOR', 'RECEPTIONIST'];
      if (!validRoles.includes(role)) {
        errors.push('Invalid role');
      }
      // SUPER_ADMIN cannot have clinic_id
      if (role === 'SUPER_ADMIN' && clinic_id) {
        errors.push('SUPER_ADMIN cannot be assigned to a clinic');
      }
    }

    if (password && password.length < 6) {
      errors.push('Password must be at least 6 characters');
    }

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Build update query
    const updateFields = [];
    const updateValues = [];

    if (username !== undefined) {
      // Check username uniqueness
      const existingUsername = await dbGet('SELECT id FROM users WHERE username = ? AND id != ?', [username.trim(), id]);
      if (existingUsername) {
        return res.status(400).json({ errors: ['Username already exists'] });
      }
      updateFields.push('username = ?');
      updateValues.push(username.trim());
    }

    if (email !== undefined) {
      // Check email uniqueness
      const existingEmail = await dbGet('SELECT id FROM users WHERE email = ? AND id != ?', [email.trim(), id]);
      if (existingEmail) {
        return res.status(400).json({ errors: ['Email already exists'] });
      }
      updateFields.push('email = ?');
      updateValues.push(email.trim());
    }

    if (role !== undefined) {
      updateFields.push('role = ?');
      updateValues.push(role);

      // If changing to SUPER_ADMIN, remove clinic_id
      if (role === 'SUPER_ADMIN') {
        updateFields.push('clinic_id = NULL');
      }
    }

    if (clinic_id !== undefined && role !== 'SUPER_ADMIN') {
      // Check clinic exists
      if (clinic_id) {
        const clinic = await dbGet('SELECT id FROM clinics WHERE id = ?', [clinic_id]);
        if (!clinic) {
          return res.status(400).json({ errors: ['Clinic not found'] });
        }
      }
      updateFields.push('clinic_id = ?');
      updateValues.push(clinic_id);
    }

    if (password !== undefined) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updateFields.push('password = ?');
      updateValues.push(hashedPassword);
    }

    if (req.file) {
      updateFields.push('photo = ?');
      updateValues.push(`/uploads/${req.file.filename}`);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateValues.push(id);
    await dbRun(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    const updatedUser = await dbGet(
      'SELECT id, username, email, role, clinic_id, photo, created_at FROM users WHERE id = ?',
      [id]
    );

    res.json(updatedUser);
  } catch (error) {
    console.error('Update user error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Username or email already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete user
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const userRole = req.user.role;

    const existingUser = await dbGet('SELECT * FROM users WHERE id = ?', [id]);
    if (!existingUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const existingUserRole = mapRole(existingUser.role);

    // Permission checks
    if (userRole === 'DOCTOR') {
      // DOCTOR can only delete RECEPTIONIST users in their clinic
      if (existingUserRole !== 'RECEPTIONIST' || existingUser.clinic_id !== req.user.clinic_id) {
        return res.status(403).json({ error: 'Access denied' });
      }
    } else if (userRole === 'CLINIC_ADMIN') {
      // CLINIC_ADMIN can only delete users in their clinic (not SUPER_ADMIN)
      if (existingUserRole === 'SUPER_ADMIN' || existingUser.clinic_id !== req.user.clinic_id) {
        return res.status(403).json({ error: 'Access denied' });
      }
    } else if (userRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Prevent deleting yourself
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    await dbRun('DELETE FROM users WHERE id = ?', [id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
