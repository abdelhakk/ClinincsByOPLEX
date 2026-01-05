import express from 'express';
import { dbRun, dbGet, dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Validation helper
const validateAppointment = (appointment, isUpdate = false) => {
  const errors = [];

  if (!isUpdate || appointment.doctor_id !== undefined) {
    if (!appointment.doctor_id) {
      errors.push('Doctor is required');
    }
  }

  if (!isUpdate || appointment.patient_id !== undefined) {
    if (!appointment.patient_id) {
      errors.push('Patient is required');
    }
  }

  if (!isUpdate || appointment.appointment_datetime !== undefined) {
    if (!appointment.appointment_datetime) {
      errors.push('Appointment date and time is required');
    } else {
      const datetime = new Date(appointment.appointment_datetime);
      if (isNaN(datetime.getTime())) {
        errors.push('Invalid date and time format');
      } else {
        // Check if appointment is in the past (allow for updates)
        if (!isUpdate && datetime < new Date()) {
          errors.push('Appointment cannot be scheduled in the past');
        }
      }
    }
  }

  if (appointment.status !== undefined) {
    const validStatuses = ['scheduled', 'completed', 'cancelled'];
    if (!validStatuses.includes(appointment.status)) {
      errors.push('Invalid status. Must be: scheduled, completed, or cancelled');
    }
  }

  return errors;
};

// Get all appointments with filters
router.get('/', async (req, res) => {
  try {
    const { doctor_id, date, status } = req.query;

    let query = `
      SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const params = [];

    // Add clinic filter if not SUPER_ADMIN (filter through doctors or patients)
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    if (doctor_id) {
      query += ' AND a.doctor_id = ?';
      params.push(doctor_id);
    }

    if (date) {
      // Filter by date (ignore time)
      query += ' AND DATE(a.appointment_datetime) = DATE(?)';
      params.push(date);
    }

    if (status) {
      query += ' AND a.status = ?';
      params.push(status);
    }

    query += ' ORDER BY a.appointment_datetime ASC';

    const appointments = await dbAll(query, params);
    res.json({ appointments });
  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single appointment by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let query = `
      SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone, p.cin as patient_cin
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?
    `;
    const params = [id];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    const appointment = await dbGet(query, params);

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    res.json(appointment);
  } catch (error) {
    console.error('Get appointment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new appointment
router.post('/', async (req, res) => {
  try {
    const appointment = req.body;
    const errors = validateAppointment(appointment, false);

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check if doctor exists and belongs to clinic
    let doctorQuery = 'SELECT id, clinic_id FROM doctors WHERE id = ?';
    const doctorParams = [appointment.doctor_id];
    if (req.clinicFilter !== null) {
      doctorQuery += ' AND clinic_id = ?';
      doctorParams.push(req.clinicFilter);
    }
    const doctor = await dbGet(doctorQuery, doctorParams);
    if (!doctor) {
      return res.status(400).json({ errors: ['Doctor not found'] });
    }

    // Check if patient exists and belongs to clinic
    let patientQuery = 'SELECT id, clinic_id FROM patients WHERE id = ?';
    const patientParams = [appointment.patient_id];
    if (req.clinicFilter !== null) {
      patientQuery += ' AND clinic_id = ?';
      patientParams.push(req.clinicFilter);
    }
    const patient = await dbGet(patientQuery, patientParams);
    if (!patient) {
      return res.status(400).json({ errors: ['Patient not found'] });
    }

    // Check for double booking (same doctor + same datetime + status != cancelled)
    // We allow multiple cancelled appointments at same time, but only one scheduled/completed
    const existing = await dbGet(
      `SELECT id FROM appointments 
       WHERE doctor_id = ? 
       AND appointment_datetime = ? 
       AND status != 'cancelled'`,
      [appointment.doctor_id, appointment.appointment_datetime]
    );

    if (existing) {
      return res.status(400).json({ errors: ['Doctor is already booked at this time'] });
    }

    const result = await dbRun(
      `INSERT INTO appointments (doctor_id, patient_id, appointment_datetime, status, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [
        appointment.doctor_id,
        appointment.patient_id,
        appointment.appointment_datetime,
        appointment.status || 'scheduled',
        appointment.notes?.trim() || null
      ]
    );

    const newAppointment = await dbGet(
      `SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?`,
      [result.lastID]
    );
    res.status(201).json(newAppointment);
  } catch (error) {
    console.error('Create appointment error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Doctor is already booked at this time'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update appointment
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const appointment = req.body;

    // Check if appointment exists and belongs to clinic
    let checkQuery = `
      SELECT a.*, d.clinic_id as doctor_clinic_id, p.clinic_id as patient_clinic_id
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?
    `;
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      checkParams.push(req.clinicFilter, req.clinicFilter);
    }
    const existing = await dbGet(checkQuery, checkParams);
    if (!existing) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    const errors = validateAppointment(appointment, true);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check for double booking if datetime or doctor is being changed
    if (appointment.appointment_datetime !== undefined || appointment.doctor_id !== undefined) {
      const newDoctorId = appointment.doctor_id !== undefined ? appointment.doctor_id : existing.doctor_id;
      const newDateTime = appointment.appointment_datetime !== undefined ? appointment.appointment_datetime : existing.appointment_datetime;

      // Check if another appointment (not this one, not cancelled) exists at same time
      const conflicting = await dbGet(
        `SELECT id FROM appointments 
         WHERE doctor_id = ? 
         AND appointment_datetime = ? 
         AND id != ?
         AND status != 'cancelled'`,
        [newDoctorId, newDateTime, id]
      );

      if (conflicting) {
        return res.status(400).json({ errors: ['Doctor is already booked at this time'] });
      }
    }

    // Check if doctor exists (if being changed)
    if (appointment.doctor_id !== undefined) {
      const doctor = await dbGet('SELECT id FROM doctors WHERE id = ?', [appointment.doctor_id]);
      if (!doctor) {
        return res.status(400).json({ errors: ['Doctor not found'] });
      }
    }

    // Check if patient exists (if being changed)
    if (appointment.patient_id !== undefined) {
      const patient = await dbGet('SELECT id FROM patients WHERE id = ?', [appointment.patient_id]);
      if (!patient) {
        return res.status(400).json({ errors: ['Patient not found'] });
      }
    }

    const updateFields = [];
    const updateValues = [];

    if (appointment.doctor_id !== undefined) {
      updateFields.push('doctor_id = ?');
      updateValues.push(appointment.doctor_id);
    }
    if (appointment.patient_id !== undefined) {
      updateFields.push('patient_id = ?');
      updateValues.push(appointment.patient_id);
    }
    if (appointment.appointment_datetime !== undefined) {
      updateFields.push('appointment_datetime = ?');
      updateValues.push(appointment.appointment_datetime);
    }
    if (appointment.status !== undefined) {
      updateFields.push('status = ?');
      updateValues.push(appointment.status);
    }
    if (appointment.notes !== undefined) {
      updateFields.push('notes = ?');
      updateValues.push(appointment.notes?.trim() || null);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(id);

    await dbRun(
      `UPDATE appointments SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    const updatedAppointment = await dbGet(
      `SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?`,
      [id]
    );
    res.json(updatedAppointment);
  } catch (error) {
    console.error('Update appointment error:', error);
    if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry') || error.message.includes('UNIQUE constraint')) {
      return res.status(400).json({ errors: ['Doctor is already booked at this time'] });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cancel appointment (special endpoint for cancellation)
router.patch('/:id/cancel', async (req, res) => {
  try {
    const { id } = req.params;

    // Check if appointment exists and belongs to clinic
    let checkQuery = `
      SELECT a.*, d.clinic_id as doctor_clinic_id, p.clinic_id as patient_clinic_id
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?
    `;
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      checkParams.push(req.clinicFilter, req.clinicFilter);
    }
    const appointment = await dbGet(checkQuery, checkParams);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    await dbRun(
      'UPDATE appointments SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['cancelled', id]
    );

    const cancelledAppointment = await dbGet(
      `SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE a.id = ?`,
      [id]
    );
    res.json(cancelledAppointment);
  } catch (error) {
    console.error('Cancel appointment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete appointment
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const appointment = await dbGet('SELECT id FROM appointments WHERE id = ?', [id]);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    await dbRun('DELETE FROM appointments WHERE id = ?', [id]);
    res.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    console.error('Delete appointment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

