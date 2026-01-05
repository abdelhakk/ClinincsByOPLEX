import express from 'express';
import bcrypt from 'bcryptjs';
import { dbRun, dbGet, dbAll } from '../database.js';
import { enforceClinicScope, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Validation helper
const validateDoctor = (doctor, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || doctor.first_name !== undefined) {
    if (!doctor.first_name || doctor.first_name.trim() === '') {
      errors.push('First name is required');
    }
  }

  if (!isUpdate || doctor.last_name !== undefined) {
    if (!doctor.last_name || doctor.last_name.trim() === '') {
      errors.push('Last name is required');
    }
  }

  if (!isUpdate || doctor.phone !== undefined) {
    if (!doctor.phone || doctor.phone.trim() === '') {
      errors.push('Phone is required');
    } else if (!/^(\+212|0)[5-7]\d{8}$/.test(doctor.phone.trim())) {
      errors.push('Phone format is invalid (Moroccan format: +212XXXXXXXXX or 0XXXXXXXXX)');
    }
  }

  if (!isUpdate || doctor.specialty !== undefined) {
    if (!doctor.specialty || doctor.specialty.trim() === '') {
      errors.push('Specialty is required');
    }
  }

  if (doctor.email && doctor.email.trim() !== '') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(doctor.email.trim())) {
      errors.push('Email format is invalid');
    }
  }

  if (doctor.user_id !== undefined && doctor.user_id !== null && doctor.user_id !== '') {
    const userId = parseInt(doctor.user_id);
    if (isNaN(userId) || userId <= 0) {
      errors.push('Invalid user ID');
    }
  }

  return errors;
};

// Get all doctors (CLINIC_ADMIN only, filtered by clinic)
router.get('/', requireRole('CLINIC_ADMIN', 'SUPER_ADMIN'), async (req, res) => {
  try {
    let query = `
      SELECT d.*, u.username, u.email as user_email 
      FROM doctors d 
      LEFT JOIN users u ON d.user_id = u.id 
      WHERE 1=1
    `;
    const params = [];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND d.clinic_id = ?';
      params.push(req.clinicFilter);
    }

    query += ' ORDER BY d.created_at DESC';
    const doctors = await dbAll(query, params);
    res.json({ doctors });
  } catch (error) {
    console.error('Get doctors error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single doctor by ID
router.get('/:id', requireRole('CLINIC_ADMIN', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;
    let query = `
      SELECT d.*, u.username, u.email as user_email 
      FROM doctors d 
      LEFT JOIN users u ON d.user_id = u.id 
      WHERE d.id = ?
    `;
    const params = [id];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND d.clinic_id = ?';
      params.push(req.clinicFilter);
    }

    const doctor = await dbGet(query, params);

    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    res.json(doctor);
  } catch (error) {
    console.error('Get doctor error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new doctor
router.post('/', async (req, res) => {
  try {
    const doctor = req.body;
    const errors = validateDoctor(doctor, false);

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Unified role (already normalized in middleware)
    const userRole = req.user.role;

    if (userRole !== 'SUPER_ADMIN' && !req.user.clinic_id) {
      return res.status(403).json({ errors: ['User must be assigned to a clinic'] });
    }

    // Determine clinic_id: SUPER_ADMIN must provide one, 
    // others use their assigned clinic_id.
    let clinicId = userRole === 'SUPER_ADMIN' ? (doctor.clinic_id || req.user.clinic_id) : req.user.clinic_id;

    // Convert to number if it's a string
    if (clinicId && typeof clinicId === 'string') {
      clinicId = parseInt(clinicId);
    }

    if (!clinicId || isNaN(clinicId)) {
      console.log('Clinic ID validation failed. User:', req.user.username, 'Role:', userRole, 'Provided ClinicID:', doctor.clinic_id, 'User ClinicID:', req.user.clinic_id);
      return res.status(400).json({ errors: ['Clinic ID is required'] });
    }

    let userIdToLink = null;

    // Handle user account creation or linking
    if (doctor.create_user_account && doctor.username && doctor.user_password) {
      // Create a new user account for the doctor
      // Check if username exists
      const existingUsername = await dbGet('SELECT id FROM users WHERE username = ?', [doctor.username.trim()]);
      if (existingUsername) {
        return res.status(400).json({ errors: ['Username already exists'] });
      }

      // Email is required for users table, use a generated email if doctor email is not provided
      let userEmail = doctor.email?.trim();
      if (!userEmail) {
        // Generate a unique email if doctor email is not provided
        let counter = 0;
        userEmail = `${doctor.username.trim()}@doctor.local`;
        while (await dbGet('SELECT id FROM users WHERE email = ?', [userEmail])) {
          counter++;
          userEmail = `${doctor.username.trim()}${counter}@doctor.local`;
        }
      } else {
        // Check if email exists
        const existingEmail = await dbGet('SELECT id FROM users WHERE email = ?', [userEmail]);
        if (existingEmail) {
          return res.status(400).json({ errors: ['Email already exists'] });
        }
      }

      // Hash password and create user
      const hashedPassword = await bcrypt.hash(doctor.user_password, 10);
      const userResult = await dbRun(
        'INSERT INTO users (username, email, password, role, clinic_id) VALUES (?, ?, ?, ?, ?)',
        [
          doctor.username.trim(),
          userEmail,
          hashedPassword,
          'DOCTOR',
          clinicId
        ]
      );
      userIdToLink = userResult.lastID;
    } else if (doctor.user_id) {
      // Link to existing user
      const existingUser = await dbGet('SELECT id, role, clinic_id FROM users WHERE id = ?', [doctor.user_id]);
      if (!existingUser) {
        return res.status(400).json({ errors: ['User not found'] });
      }
      // If user belongs to a clinic, it should match the doctor's clinic
      if (existingUser.clinic_id && existingUser.clinic_id !== clinicId) {
        return res.status(400).json({ errors: ['User belongs to a different clinic'] });
      }
      userIdToLink = doctor.user_id;
    }

    const result = await dbRun(
      `INSERT INTO doctors (clinic_id, first_name, last_name, phone, email, specialty, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        clinicId,
        doctor.first_name.trim(),
        doctor.last_name.trim(),
        doctor.phone.trim(),
        doctor.email?.trim() || null,
        doctor.specialty.trim(),
        userIdToLink
      ]
    );

    const newDoctor = await dbGet(
      `SELECT d.*, u.username, u.email as user_email 
       FROM doctors d 
       LEFT JOIN users u ON d.user_id = u.id 
       WHERE d.id = ?`,
      [result.lastID]
    );
    res.status(201).json(newDoctor);
  } catch (error) {
    console.error('Create doctor error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Doctor email or username already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update doctor
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const doctor = req.body;

    // Check if doctor exists and belongs to user's clinic
    let checkQuery = 'SELECT * FROM doctors WHERE id = ?';
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND clinic_id = ?';
      checkParams.push(req.clinicFilter);
    }

    const existing = await dbGet(checkQuery, checkParams);
    if (!existing) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    const errors = validateDoctor(doctor, true);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check if user_id is being changed and if new user exists
    if (doctor.user_id !== undefined && doctor.user_id !== existing.user_id) {
      if (doctor.user_id) {
        const user = await dbGet('SELECT id FROM users WHERE id = ?', [doctor.user_id]);
        if (!user) {
          return res.status(400).json({ errors: ['User not found'] });
        }
      }
    }

    const updateFields = [];
    const updateValues = [];

    if (doctor.first_name !== undefined) {
      updateFields.push('first_name = ?');
      updateValues.push(doctor.first_name.trim());
    }
    if (doctor.last_name !== undefined) {
      updateFields.push('last_name = ?');
      updateValues.push(doctor.last_name.trim());
    }
    if (doctor.phone !== undefined) {
      updateFields.push('phone = ?');
      updateValues.push(doctor.phone.trim());
    }
    if (doctor.email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(doctor.email?.trim() || null);
    }
    if (doctor.specialty !== undefined) {
      updateFields.push('specialty = ?');
      updateValues.push(doctor.specialty.trim());
    }
    if (doctor.user_id !== undefined) {
      updateFields.push('user_id = ?');
      updateValues.push(doctor.user_id || null);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');

    // Build update query with clinic filter
    let updateQuery = `UPDATE doctors SET ${updateFields.join(', ')} WHERE id = ?`;
    const updateQueryParams = [...updateValues, id];
    if (req.clinicFilter !== null) {
      updateQuery += ' AND clinic_id = ?';
      updateQueryParams.push(req.clinicFilter);
    }

    await dbRun(updateQuery, updateQueryParams);

    const updatedDoctor = await dbGet(checkQuery, checkParams);
    res.json(updatedDoctor);
  } catch (error) {
    console.error('Update doctor error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete doctor
router.delete('/:id', requireRole('CLINIC_ADMIN', 'SUPER_ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    // Check doctor exists and belongs to user's clinic
    let checkQuery = 'SELECT id FROM doctors WHERE id = ?';
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND clinic_id = ?';
      checkParams.push(req.clinicFilter);
    }

    const doctor = await dbGet(checkQuery, checkParams);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found' });
    }

    let deleteQuery = 'DELETE FROM doctors WHERE id = ?';
    const deleteParams = [id];
    if (req.clinicFilter !== null) {
      deleteQuery += ' AND clinic_id = ?';
      deleteParams.push(req.clinicFilter);
    }

    await dbRun(deleteQuery, deleteParams);
    res.json({ message: 'Doctor deleted successfully' });
  } catch (error) {
    console.error('Delete doctor error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

