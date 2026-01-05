import express from 'express';
import { dbRun, dbGet, dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Validation helper
const validateConsultation = (consultation, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || consultation.appointment_id !== undefined) {
    if (!consultation.appointment_id) {
      errors.push('Appointment ID is required');
    }
  }

  if (!isUpdate || consultation.price !== undefined) {
    if (consultation.price === undefined || consultation.price === null || consultation.price === '') {
      errors.push('Price is required');
    } else {
      const price = parseFloat(consultation.price);
      if (isNaN(price) || price < 0) {
        errors.push('Price must be a valid positive number');
      }
    }
  }

  return errors;
};

// Get all consultations
router.get('/', async (req, res) => {
  try {
    let query = `
      SELECT c.*, 
        a.appointment_datetime, a.status as appointment_status, a.doctor_id,
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone, p.cin as patient_cin,
        cl.name as clinic_name, cl.logo as clinic_logo, cl.email as clinic_email, cl.phone as clinic_phone, cl.address as clinic_address,
        COALESCE(SUM(pay.amount), 0) as total_paid,
        (c.price - COALESCE(SUM(pay.amount), 0)) as remaining_balance
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN clinics cl ON d.clinic_id = cl.id
      LEFT JOIN payments pay ON c.id = pay.consultation_id
      WHERE 1=1
    `;
    const params = [];

    // Add clinic filter if not SUPER_ADMIN (filter through doctors or patients)
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    query += ' GROUP BY c.id ORDER BY c.created_at DESC';
    const consultations = await dbAll(query, params);
    res.json({ consultations });
  } catch (error) {
    console.error('Get consultations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get consultation by appointment ID
router.get('/appointment/:appointmentId', async (req, res) => {
  try {
    const { appointmentId } = req.params;
    let query = `
      SELECT c.*, 
        a.appointment_datetime, a.status as appointment_status,
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone, p.cin as patient_cin, p.email as patient_email, p.address as patient_address,
        cl.name as clinic_name, cl.logo as clinic_logo, cl.email as clinic_email, cl.phone as clinic_phone, cl.address as clinic_address,
        COALESCE(SUM(pay.amount), 0) as total_paid,
        (c.price - COALESCE(SUM(pay.amount), 0)) as remaining_balance
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN clinics cl ON d.clinic_id = cl.id
      LEFT JOIN payments pay ON c.id = pay.consultation_id
      WHERE c.appointment_id = ?
    `;
    const params = [appointmentId];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    query += ' GROUP BY c.id';
    const consultation = await dbGet(query, params);

    if (!consultation) {
      return res.status(404).json({ error: 'Consultation not found' });
    }

    res.json(consultation);
  } catch (error) {
    console.error('Get consultation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single consultation by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let query = `
      SELECT c.*, 
        a.appointment_datetime, a.status as appointment_status,
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone, p.cin as patient_cin, p.email as patient_email, p.address as patient_address,
        cl.name as clinic_name, cl.logo as clinic_logo, cl.email as clinic_email, cl.phone as clinic_phone, cl.address as clinic_address,
        COALESCE(SUM(pay.amount), 0) as total_paid,
        (c.price - COALESCE(SUM(pay.amount), 0)) as remaining_balance
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      LEFT JOIN clinics cl ON d.clinic_id = cl.id
      LEFT JOIN payments pay ON c.id = pay.consultation_id
      WHERE c.id = ?
    `;
    const params = [id];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    query += ' GROUP BY c.id';
    const consultation = await dbGet(query, params);

    if (!consultation) {
      return res.status(404).json({ error: 'Consultation not found' });
    }

    res.json(consultation);
  } catch (error) {
    console.error('Get consultation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new consultation
router.post('/', async (req, res) => {
  try {
    const consultation = req.body;
    const errors = validateConsultation(consultation, false);

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check if appointment exists and belongs to clinic
    let appointmentQuery = `
      SELECT a.id, d.clinic_id as doctor_clinic_id, p.clinic_id as patient_clinic_id
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?
    `;
    const appointmentParams = [consultation.appointment_id];
    if (req.clinicFilter !== null) {
      appointmentQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      appointmentParams.push(req.clinicFilter, req.clinicFilter);
    }
    const appointment = await dbGet(appointmentQuery, appointmentParams);
    if (!appointment) {
      return res.status(400).json({ errors: ['Appointment not found'] });
    }

    // Check if consultation already exists for this appointment
    const existing = await dbGet('SELECT id FROM consultations WHERE appointment_id = ?', [consultation.appointment_id]);
    if (existing) {
      return res.status(400).json({ errors: ['Consultation already exists for this appointment'] });
    }

    const price = parseFloat(consultation.price);

    const result = await dbRun(
      `INSERT INTO consultations (appointment_id, diagnosis, treatment, price)
       VALUES (?, ?, ?, ?)`,
      [
        consultation.appointment_id,
        consultation.diagnosis?.trim() || null,
        consultation.treatment?.trim() || null,
        price
      ]
    );

    const newConsultation = await dbGet(
      `SELECT c.*, 
        a.appointment_datetime, a.status as appointment_status,
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?`,
      [result.lastID]
    );
    res.status(201).json(newConsultation);
  } catch (error) {
    console.error('Create consultation error:', error);
    if (error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Consultation already exists for this appointment'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update consultation
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const consultation = req.body;

    // Check if consultation exists and belongs to clinic
    let checkQuery = `
      SELECT c.*, d.clinic_id as doctor_clinic_id, p.clinic_id as patient_clinic_id
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?
    `;
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      checkParams.push(req.clinicFilter, req.clinicFilter);
    }
    const existing = await dbGet(checkQuery, checkParams);
    if (!existing) {
      return res.status(404).json({ error: 'Consultation not found' });
    }

    const errors = validateConsultation(consultation, true);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const updateFields = [];
    const updateValues = [];

    if (consultation.diagnosis !== undefined) {
      updateFields.push('diagnosis = ?');
      updateValues.push(consultation.diagnosis?.trim() || null);
    }
    if (consultation.treatment !== undefined) {
      updateFields.push('treatment = ?');
      updateValues.push(consultation.treatment?.trim() || null);
    }
    if (consultation.price !== undefined) {
      const price = parseFloat(consultation.price);
      if (isNaN(price) || price < 0) {
        return res.status(400).json({ errors: ['Price must be a valid positive number'] });
      }
      updateFields.push('price = ?');
      updateValues.push(price);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(id);

    await dbRun(
      `UPDATE consultations SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    const updatedConsultation = await dbGet(
      `SELECT c.*, 
        a.appointment_datetime, a.status as appointment_status,
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?`,
      [id]
    );
    res.json(updatedConsultation);
  } catch (error) {
    console.error('Update consultation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete consultation
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Check consultation exists and belongs to clinic
    let checkQuery = `
      SELECT c.id
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?
    `;
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      checkParams.push(req.clinicFilter, req.clinicFilter);
    }

    const consultation = await dbGet(checkQuery, checkParams);
    if (!consultation) {
      return res.status(404).json({ error: 'Consultation not found' });
    }

    await dbRun('DELETE FROM consultations WHERE id = ?', [id]);
    res.json({ message: 'Consultation deleted successfully' });
  } catch (error) {
    console.error('Delete consultation error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

