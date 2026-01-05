import express from 'express';
import { dbRun, dbGet, dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Validation helper
const validatePatient = (patient, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || patient.cin !== undefined) {
    if (!patient.cin || patient.cin.trim() === '') {
      errors.push('CIN is required');
    }
  }

  if (!isUpdate || patient.first_name !== undefined) {
    if (!patient.first_name || patient.first_name.trim() === '') {
      errors.push('First name is required');
    }
  }

  if (!isUpdate || patient.last_name !== undefined) {
    if (!patient.last_name || patient.last_name.trim() === '') {
      errors.push('Last name is required');
    }
  }

  if (!isUpdate || patient.phone !== undefined) {
    if (!patient.phone || patient.phone.trim() === '') {
      errors.push('Phone is required');
    } else if (!/^(\+212|0)[5-7]\d{8}$/.test(patient.phone.trim())) {
      errors.push('Phone format is invalid (Moroccan format: +212XXXXXXXXX or 0XXXXXXXXX)');
    }
  }

  if (patient.email && patient.email.trim() !== '') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(patient.email.trim())) {
      errors.push('Email format is invalid');
    }
  }

  if (patient.date_of_birth) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(patient.date_of_birth)) {
      errors.push('Date of birth format is invalid (YYYY-MM-DD)');
    }
  }

  return errors;
};

// Get all patients with search and pagination
router.get('/', async (req, res) => {
  try {
    const { search = '', page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const offset = (pageNum - 1) * limitNum;

    let query = 'SELECT p.*, c.name as clinic_name FROM patients p LEFT JOIN clinics c ON p.clinic_id = c.id';
    let countQuery = 'SELECT COUNT(*) as total FROM patients p';
    const whereConditions = [];
    const params = [];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      whereConditions.push('p.clinic_id = ?');
      params.push(req.clinicFilter);
    }

    // Add search conditions
    if (search.trim()) {
      const searchCondition = '(p.first_name LIKE ? OR p.last_name LIKE ? OR p.phone LIKE ? OR p.cin LIKE ?)';
      whereConditions.push(searchCondition);
      const searchTerm = `%${search.trim()}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    if (whereConditions.length > 0) {
      const whereClause = ' WHERE ' + whereConditions.join(' AND ');
      query += whereClause;
      countQuery += whereClause;
    }

    // Use direct integer values for LIMIT and OFFSET instead of placeholders
    query += ` ORDER BY p.created_at DESC LIMIT ${limitNum} OFFSET ${offset}`;

    const patients = await dbAll(query, params);

    // Count query (without LIMIT/OFFSET)
    const totalResult = await dbGet(countQuery, params);
    const total = totalResult.total;

    res.json({
      patients,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get patients error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single patient by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let query = 'SELECT * FROM patients WHERE id = ?';
    const params = [id];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND clinic_id = ?';
      params.push(req.clinicFilter);
    }

    const patient = await dbGet(query, params);

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    res.json(patient);
  } catch (error) {
    console.error('Get patient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new patient
router.post('/', async (req, res) => {
  try {
    const patient = req.body;
    const errors = validatePatient(patient, false);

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
    let clinicId = userRole === 'SUPER_ADMIN' ? (patient.clinic_id || req.user.clinic_id) : req.user.clinic_id;

    // Convert to number if it's a string
    if (clinicId && typeof clinicId === 'string') {
      clinicId = parseInt(clinicId);
    }

    if (!clinicId || isNaN(clinicId)) {
      console.log('Clinic ID validation failed. User:', req.user.username, 'Role:', userRole, 'Provided ClinicID:', patient.clinic_id, 'User ClinicID:', req.user.clinic_id);
      return res.status(400).json({ errors: ['Clinic ID is required'] });
    }

    // Check if CIN already exists in this clinic
    const existing = await dbGet('SELECT id FROM patients WHERE clinic_id = ? AND cin = ?', [clinicId, patient.cin.trim()]);
    if (existing) {
      return res.status(400).json({ errors: ['CIN already exists in this clinic'] });
    }

    const result = await dbRun(
      `INSERT INTO patients (clinic_id, cin, first_name, last_name, phone, email, date_of_birth, address, cnss_number, amo_number, insurance_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clinicId,
        patient.cin.trim(),
        patient.first_name.trim(),
        patient.last_name.trim(),
        patient.phone.trim(),
        patient.email?.trim() || null,
        patient.date_of_birth || null,
        patient.address?.trim() || null,
        patient.cnss_number?.trim() || null,
        patient.amo_number?.trim() || null,
        patient.insurance_type || null
      ]
    );

    const newPatient = await dbGet('SELECT * FROM patients WHERE id = ?', [result.lastID]);
    res.status(201).json(newPatient);
  } catch (error) {
    console.error('Create patient error:', error);
    // MySQL unique constraint error check (code: ER_DUP_ENTRY or message contains Duplicate entry)
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['CIN already exists in this clinic'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update patient
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const patient = req.body;

    // Check patient exists and belongs to user's clinic
    let checkQuery = 'SELECT * FROM patients WHERE id = ?';
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND clinic_id = ?';
      checkParams.push(req.clinicFilter);
    }

    const existingPatient = await dbGet(checkQuery, checkParams);
    if (!existingPatient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    // Check if patient exists
    const existing = await dbGet('SELECT * FROM patients WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    const errors = validatePatient(patient, true);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check if CIN is being changed and if new CIN exists (within same clinic)
    if (patient.cin && patient.cin.trim() !== existing.cin) {
      const cinExistsQuery = req.clinicFilter !== null
        ? 'SELECT id FROM patients WHERE clinic_id = ? AND cin = ? AND id != ?'
        : 'SELECT id FROM patients WHERE cin = ? AND id != ?';
      const cinExistsParams = req.clinicFilter !== null
        ? [req.clinicFilter, patient.cin.trim(), id]
        : [patient.cin.trim(), id];
      const cinExists = await dbGet(cinExistsQuery, cinExistsParams);
      if (cinExists) {
        return res.status(400).json({ errors: ['CIN already exists'] });
      }
    }

    const updateFields = [];
    const updateValues = [];

    if (patient.cin !== undefined) {
      updateFields.push('cin = ?');
      updateValues.push(patient.cin.trim());
    }
    if (patient.first_name !== undefined) {
      updateFields.push('first_name = ?');
      updateValues.push(patient.first_name.trim());
    }
    if (patient.last_name !== undefined) {
      updateFields.push('last_name = ?');
      updateValues.push(patient.last_name.trim());
    }
    if (patient.phone !== undefined) {
      updateFields.push('phone = ?');
      updateValues.push(patient.phone.trim());
    }
    if (patient.email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(patient.email?.trim() || null);
    }
    if (patient.date_of_birth !== undefined) {
      updateFields.push('date_of_birth = ?');
      updateValues.push(patient.date_of_birth || null);
    }
    if (patient.address !== undefined) {
      updateFields.push('address = ?');
      updateValues.push(patient.address?.trim() || null);
    }
    if (patient.cnss_number !== undefined) {
      updateFields.push('cnss_number = ?');
      updateValues.push(patient.cnss_number?.trim() || null);
    }
    if (patient.amo_number !== undefined) {
      updateFields.push('amo_number = ?');
      updateValues.push(patient.amo_number?.trim() || null);
    }
    if (patient.insurance_type !== undefined) {
      updateFields.push('insurance_type = ?');
      updateValues.push(patient.insurance_type || null);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');

    // Allow SUPER_ADMIN to change clinic
    const roleMap = {
      'admin': 'SUPER_ADMIN',
      'doctor': 'DOCTOR',
      'receptionist': 'RECEPTIONIST'
    };
    const userRole = roleMap[req.user.role] || req.user.role;

    if (patient.clinic_id !== undefined && userRole === 'SUPER_ADMIN') {
      updateFields.push('clinic_id = ?');
      updateValues.push(patient.clinic_id);
    }

    let updateQuery = `UPDATE patients SET ${updateFields.join(', ')} WHERE id = ?`;
    const updateQueryParams = [...updateValues, id];

    // Add clinic filter for non-SUPER_ADMIN
    if (req.clinicFilter !== null) {
      updateQuery += ' AND clinic_id = ?';
      updateQueryParams.push(req.clinicFilter);
    }

    await dbRun(updateQuery, updateQueryParams);

    const updatedPatient = await dbGet(checkQuery, checkParams);
    res.json(updatedPatient);
  } catch (error) {
    console.error('Update patient error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['CIN already exists'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete patient
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Check patient exists and belongs to user's clinic
    let checkQuery = 'SELECT * FROM patients WHERE id = ?';
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND clinic_id = ?';
      checkParams.push(req.clinicFilter);
    }

    const patient = await dbGet(checkQuery, checkParams);
    if (!patient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    let deleteQuery = 'DELETE FROM patients WHERE id = ?';
    const deleteParams = [id];
    if (req.clinicFilter !== null) {
      deleteQuery += ' AND clinic_id = ?';
      deleteParams.push(req.clinicFilter);
    }

    await dbRun(deleteQuery, deleteParams);
    res.json({ message: 'Patient deleted successfully' });
  } catch (error) {
    console.error('Delete patient error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

