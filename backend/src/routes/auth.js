import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { dbGet } from '../database.js';

const router = express.Router();

// Login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find user
    const user = await dbGet('SELECT * FROM users WHERE username = ?', [username]);

    if (!user) {
      console.log(`Login failed: User not found for username: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    console.log(`Login attempt for user: ${username}, role: ${user.role}`);

    // Check password
    const validPassword = await bcrypt.compare(password, user.password);

    if (!validPassword) {
      console.log(`Login failed: Invalid password for username: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Map old roles to new roles for backward compatibility
    const roleMap = {
      'admin': 'SUPER_ADMIN',
      'doctor': 'DOCTOR',
      'receptionist': 'RECEPTIONIST'
    };
    const userRole = roleMap[user.role] || user.role;

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: userRole,
        email: user.email,
        clinic_id: user.clinic_id,
        photo: user.photo
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // Get clinic info if user belongs to a clinic
    let clinic = null;
    if (user.clinic_id) {
      try {
        clinic = await dbGet('SELECT id, name, address, phone FROM clinics WHERE id = ?', [user.clinic_id]);
      } catch (err) {
        console.error('Error fetching clinic info:', err);
        // Don't fail login if clinic lookup fails
        clinic = null;
      }
    }

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: userRole,
        clinic_id: user.clinic_id,
        photo: user.photo,
        clinic: clinic
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Verify token (for frontend to check if user is authenticated)
router.get('/verify', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', async (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }

    // Fetch fresh user data
    try {
      const user = await dbGet('SELECT id, username, email, role, clinic_id, photo FROM users WHERE id = ?', [decoded.id]);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Map roles
      const roleMap = {
        'admin': 'SUPER_ADMIN',
        'doctor': 'DOCTOR',
        'receptionist': 'RECEPTIONIST'
      };
      const userRole = roleMap[user.role] || user.role;
      user.role = userRole;

      res.json({ valid: true, user });
    } catch (error) {
      console.error('Verify token error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
});

export default router;

