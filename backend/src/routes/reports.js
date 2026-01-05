import express from 'express';
import { dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Get appointments for CSV export
router.get('/appointments', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let query = `
      SELECT 
        a.id as appointment_id,
        a.appointment_datetime,
        a.status as appointment_status,
        a.notes as appointment_notes,
        d.first_name as doctor_first_name,
        d.last_name as doctor_last_name,
        d.specialty as doctor_specialty,
        p.cin as patient_cin,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.phone as patient_phone,
        p.email as patient_email,
        a.created_at
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (startDate) {
      query += ' AND DATE(a.appointment_datetime) >= DATE(?)';
      params.push(startDate);
    }

    if (endDate) {
      query += ' AND DATE(a.appointment_datetime) <= DATE(?)';
      params.push(endDate);
    }

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    query += ' ORDER BY a.appointment_datetime DESC';

    const appointments = await dbAll(query, params);
    
    // Convert to CSV format
    if (appointments.length === 0) {
      return res.status(404).json({ error: 'No appointments found for the specified period' });
    }

    // CSV headers
    const headers = [
      'Appointment ID',
      'Date',
      'Time',
      'Status',
      'Doctor Name',
      'Doctor Specialty',
      'Patient CIN',
      'Patient Name',
      'Patient Phone',
      'Patient Email',
      'Notes',
      'Created At'
    ];

    // CSV rows
    const rows = appointments.map(apt => {
      const datetime = new Date(apt.appointment_datetime);
      return [
        apt.appointment_id,
        datetime.toLocaleDateString(),
        datetime.toLocaleTimeString(),
        apt.appointment_status,
        `Dr. ${apt.doctor_first_name} ${apt.doctor_last_name}`,
        apt.doctor_specialty,
        apt.patient_cin || '',
        `${apt.patient_first_name} ${apt.patient_last_name}`,
        apt.patient_phone || '',
        apt.patient_email || '',
        apt.appointment_notes || '',
        new Date(apt.created_at).toLocaleString()
      ].map(field => `"${String(field).replace(/"/g, '""')}"`).join(',');
    });

    const csv = [headers.map(h => `"${h}"`).join(','), ...rows].join('\n');
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=appointments_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Export appointments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get payments for CSV export (for CNSS)
router.get('/payments', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let query = `
      SELECT 
        pay.id as payment_id,
        pay.amount,
        pay.payment_method,
        pay.payment_date,
        pay.notes as payment_notes,
        c.price as consultation_price,
        d.first_name as doctor_first_name,
        d.last_name as doctor_last_name,
        d.specialty as doctor_specialty,
        p.cin as patient_cin,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.phone as patient_phone,
        p.email as patient_email,
        a.appointment_datetime,
        pay.created_at
      FROM payments pay
      JOIN consultations c ON pay.consultation_id = c.id
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (startDate) {
      query += ' AND DATE(pay.payment_date) >= DATE(?)';
      params.push(startDate);
    }

    if (endDate) {
      query += ' AND DATE(pay.payment_date) <= DATE(?)';
      params.push(endDate);
    }

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND (d.clinic_id = ? OR p.clinic_id = ?)';
      params.push(req.clinicFilter, req.clinicFilter);
    }

    query += ' ORDER BY pay.payment_date DESC';

    const payments = await dbAll(query, params);
    
    if (payments.length === 0) {
      return res.status(404).json({ error: 'No payments found for the specified period' });
    }

    // CSV headers for CNSS
    const headers = [
      'Payment ID',
      'Payment Date',
      'Amount (MAD)',
      'Payment Method',
      'Patient CIN',
      'Patient Name',
      'Patient Phone',
      'Doctor Name',
      'Doctor Specialty',
      'Consultation Price',
      'Appointment Date',
      'Notes',
      'Created At'
    ];

    // CSV rows
    const rows = payments.map(pay => {
      const paymentDate = new Date(pay.payment_date);
      const appointmentDate = new Date(pay.appointment_datetime);
      return [
        pay.payment_id,
        paymentDate.toLocaleDateString(),
        parseFloat(pay.amount).toFixed(2),
        pay.payment_method,
        pay.patient_cin || '',
        `${pay.patient_first_name} ${pay.patient_last_name}`,
        pay.patient_phone || '',
        `Dr. ${pay.doctor_first_name} ${pay.doctor_last_name}`,
        pay.doctor_specialty,
        parseFloat(pay.consultation_price || 0).toFixed(2),
        appointmentDate.toLocaleDateString(),
        pay.payment_notes || '',
        new Date(pay.created_at).toLocaleString()
      ].map(field => `"${String(field).replace(/"/g, '""')}"`).join(',');
    });

    const csv = [headers.map(h => `"${h}"`).join(','), ...rows].join('\n');
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=payments_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  } catch (error) {
    console.error('Export payments error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

