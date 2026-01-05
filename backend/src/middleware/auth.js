import jwt from 'jsonwebtoken';
import { dbGet } from '../database.js';

export const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', async (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    // Fetch full user data including clinic_id
    try {
      const user = await dbGet('SELECT id, username, email, role, clinic_id FROM users WHERE id = ?', [decoded.id]);
      if (!user) {
        return res.status(403).json({ error: 'User not found' });
      }

      // Map roles for consistency across the application
      const roleMap = {
        'admin': 'SUPER_ADMIN',
        'doctor': 'DOCTOR',
        'receptionist': 'RECEPTIONIST'
      };
      user.role = roleMap[user.role] || user.role;

      req.user = user;
      next();
    } catch (error) {
      console.error('Error fetching user:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });
};

// Require specific roles
export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Map old roles to new roles for backward compatibility
    const roleMap = {
      'admin': 'SUPER_ADMIN',
      'doctor': 'DOCTOR',
      'receptionist': 'RECEPTIONIST'
    };

    const userRole = roleMap[req.user.role] || req.user.role;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ error: `Access denied. Required roles: ${allowedRoles.join(', ')}` });
    }

    next();
  };
};

// Legacy requireAdmin for backward compatibility
export const requireAdmin = requireRole('SUPER_ADMIN', 'CLINIC_ADMIN');

// Enforce clinic scope - adds clinic_id filter to queries
export const enforceClinicScope = (req, res, next) => {
  // SUPER_ADMIN can access all clinics
  const roleMap = {
    'admin': 'SUPER_ADMIN',
    'doctor': 'DOCTOR',
    'receptionist': 'RECEPTIONIST'
  };
  const userRole = roleMap[req.user.role] || req.user.role;

  if (userRole === 'SUPER_ADMIN') {
    // SUPER_ADMIN can access all data - no filtering
    req.clinicFilter = null;
  } else {
    // All other roles must be scoped to their clinic
    if (!req.user.clinic_id) {
      return res.status(403).json({ error: 'User must be assigned to a clinic' });
    }
    req.clinicFilter = req.user.clinic_id;
  }

  next();
};

