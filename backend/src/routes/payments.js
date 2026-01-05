import express from 'express';
import { dbRun, dbGet, dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Validation helper
const validatePayment = (payment) => {
  const errors = [];

  if (!payment.consultation_id) {
    errors.push('Consultation ID is required');
  }

  if (!payment.amount || payment.amount === '' || payment.amount === null) {
    errors.push('Amount is required');
  } else {
    const amount = parseFloat(payment.amount);
    if (isNaN(amount) || amount <= 0) {
      errors.push('Amount must be a valid positive number');
    }
  }

  if (!payment.payment_method) {
    errors.push('Payment method is required');
  } else {
    const validMethods = ['cash', 'card', 'transfer', 'other'];
    if (!validMethods.includes(payment.payment_method)) {
      errors.push('Payment method must be: cash, card, transfer, or other');
    }
  }

  return errors;
};

// Get all payments for a consultation
router.get('/consultation/:consultationId', async (req, res) => {
  try {
    const { consultationId } = req.params;
    
    // Verify consultation belongs to clinic first
    let consultQuery = `
      SELECT c.id
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?
    `;
    const consultParams = [consultationId];
    if (req.clinicFilter !== null) {
      consultQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      consultParams.push(req.clinicFilter, req.clinicFilter);
    }
    
    const consultation = await dbGet(consultQuery, consultParams);
    if (!consultation) {
      return res.status(404).json({ error: 'Consultation not found' });
    }
    
    const payments = await dbAll(
      'SELECT * FROM payments WHERE consultation_id = ? ORDER BY payment_date DESC',
      [consultationId]
    );
    res.json({ payments });
  } catch (error) {
    console.error('Get payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single payment by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Verify payment belongs to clinic through consultation -> appointment -> doctor/patient
    let query = `
      SELECT p.*
      FROM payments p
      JOIN consultations c ON p.consultation_id = c.id
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients pt ON a.patient_id = pt.id
      WHERE p.id = ?
    `;
    const params = [id];
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR pt.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }
    
    const payment = await dbGet(query, params);
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    res.json(payment);
  } catch (error) {
    console.error('Get payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new payment
router.post('/', async (req, res) => {
  try {
    const payment = req.body;
    const errors = validatePayment(payment);

    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    // Check if consultation exists and belongs to clinic
    let consultQuery = `
      SELECT c.id, c.price
      FROM consultations c
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE c.id = ?
    `;
    const consultParams = [payment.consultation_id];
    if (req.clinicFilter !== null) {
      consultQuery += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      consultParams.push(req.clinicFilter, req.clinicFilter);
    }
    
    const consultation = await dbGet(consultQuery, consultParams);
    if (!consultation) {
      return res.status(400).json({ errors: ['Consultation not found'] });
    }

    // Get total paid so far
    const totalPaidResult = await dbGet(
      'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE consultation_id = ?',
      [payment.consultation_id]
    );
    const totalPaid = totalPaidResult.total || 0;
    const amount = parseFloat(payment.amount);
    const newTotal = totalPaid + amount;

    // Check if payment exceeds consultation price (optional - you might want to allow overpayment)
    if (newTotal > consultation.price * 1.1) { // Allow 10% tolerance
      return res.status(400).json({ errors: ['Payment amount exceeds consultation price'] });
    }

    const result = await dbRun(
      `INSERT INTO payments (consultation_id, amount, payment_method, payment_date, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [
        payment.consultation_id,
        amount,
        payment.payment_method,
        payment.payment_date || new Date().toISOString(),
        payment.notes?.trim() || null
      ]
    );

    const newPayment = await dbGet('SELECT * FROM payments WHERE id = ?', [result.lastID]);
    res.status(201).json(newPayment);
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete payment
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Verify payment belongs to clinic
    let checkQuery = `
      SELECT p.id
      FROM payments p
      JOIN consultations c ON p.consultation_id = c.id
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients pt ON a.patient_id = pt.id
      WHERE p.id = ?
    `;
    const checkParams = [id];
    if (req.clinicFilter !== null) {
      checkQuery += ' AND (d.clinic_id = ? OR pt.clinic_id = ?)';
      checkParams.push(req.clinicFilter, req.clinicFilter);
    }
    
    const payment = await dbGet(checkQuery, checkParams);
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    await dbRun('DELETE FROM payments WHERE id = ?', [id]);
    res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    console.error('Delete payment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

