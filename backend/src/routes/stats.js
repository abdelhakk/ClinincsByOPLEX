import express from 'express';
import { dbGet, dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Get dashboard statistics
router.get('/dashboard', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    // Today's appointments
    let todayAppointmentsQuery = `
      SELECT a.*, 
        d.first_name as doctor_first_name, d.last_name as doctor_last_name, d.specialty as doctor_specialty,
        p.first_name as patient_first_name, p.last_name as patient_last_name, p.phone as patient_phone
      FROM appointments a
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE DATE(a.appointment_datetime) = DATE(?)
    `;
    const todayAppointmentsParams = [today];
    if (req.clinicFilter !== null) {
      // Use doctor's clinic_id as the primary filter for appointments
      todayAppointmentsQuery += ' AND d.clinic_id = ?';
      todayAppointmentsParams.push(req.clinicFilter);
    }
    todayAppointmentsQuery += ' ORDER BY a.appointment_datetime ASC';
    const todayAppointments = await dbAll(todayAppointmentsQuery, todayAppointmentsParams);

    // Total revenue (sum of all payments) - filtered by clinic through consultations
    let revenueQuery = `
      SELECT COALESCE(SUM(pay.amount), 0) as total 
      FROM payments pay
      JOIN consultations c ON pay.consultation_id = c.id
      JOIN appointments a ON c.appointment_id = a.id
      JOIN doctors d ON a.doctor_id = d.id
      JOIN patients p ON a.patient_id = p.id
      WHERE 1=1
    `;
    const revenueParams = [];
    if (req.clinicFilter !== null) {
      revenueQuery += ' AND d.clinic_id = ?';
      revenueParams.push(req.clinicFilter);
    }
    const revenueResult = await dbGet(revenueQuery, revenueParams);
    const revenue = revenueResult?.total || 0;

    // Total number of patients
    let patientsQuery = 'SELECT COUNT(*) as count FROM patients WHERE 1=1';
    const patientsParams = [];
    if (req.clinicFilter !== null) {
      patientsQuery += ' AND clinic_id = ?';
      patientsParams.push(req.clinicFilter);
    }
    const patientsResult = await dbGet(patientsQuery, patientsParams);
    const totalPatients = patientsResult?.count || 0;

    // Top doctors (by number of consultations) - filtered by clinic
    let topDoctorsQuery = `
      SELECT 
        d.id, d.first_name, d.last_name, d.specialty,
        COUNT(c.id) as consultation_count,
        COALESCE(SUM(c.price), 0) as total_revenue
      FROM doctors d
      LEFT JOIN appointments a ON d.id = a.doctor_id
      LEFT JOIN consultations c ON a.id = c.appointment_id
      WHERE 1=1
    `;
    const topDoctorsParams = [];
    if (req.clinicFilter !== null) {
      topDoctorsQuery += ' AND d.clinic_id = ?';
      topDoctorsParams.push(req.clinicFilter);
    }
    topDoctorsQuery += `
      GROUP BY d.id
      ORDER BY consultation_count DESC, total_revenue DESC
      LIMIT 5
    `;
    const topDoctors = await dbAll(topDoctorsQuery, topDoctorsParams);

    res.json({
      todayAppointments: todayAppointments || [],
      revenue: parseFloat(revenue),
      totalPatients: totalPatients,
      topDoctors: topDoctors || []
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get graph statistics (monthly trend or daily breakdown)
router.get('/monthly', async (req, res) => {
  try {
    const { month } = req.query; // Format: YYYY-MM

    if (month) {
      // --- DAILY STATS FOR SPECIFIC MONTH ---

      // Revenue by day
      let revenueQuery = `
        SELECT DATE_FORMAT(payment_date, '%Y-%m-%d') as day, SUM(amount) as total
        FROM payments p
        JOIN consultations c ON p.consultation_id = c.id
        JOIN appointments a ON c.appointment_id = a.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE payment_date >= ? AND payment_date < DATE_ADD(?, INTERVAL 1 MONTH)
      `;
      // Month format is YYYY-MM. We need to make it YYYY-MM-01 for comparison
      const monthStart = `${month}-01`;
      const revenueParams = [monthStart, monthStart];
      if (req.clinicFilter !== null) {
        revenueQuery += ' AND d.clinic_id = ?';
        revenueParams.push(req.clinicFilter);
      }
      revenueQuery += ' GROUP BY day ORDER BY day ASC';
      const dailyRevenue = await dbAll(revenueQuery, revenueParams);

      // Appointments by day
      let appointmentsQuery = `
        SELECT DATE_FORMAT(appointment_datetime, '%Y-%m-%d') as day, COUNT(*) as count
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE appointment_datetime >= ? AND appointment_datetime < DATE_ADD(?, INTERVAL 1 MONTH)
      `;
      const appointmentsParams = [monthStart, monthStart];
      if (req.clinicFilter !== null) {
        appointmentsQuery += ' AND d.clinic_id = ?';
        appointmentsParams.push(req.clinicFilter);
      }
      appointmentsQuery += ' GROUP BY day ORDER BY day ASC';
      const dailyAppointments = await dbAll(appointmentsQuery, appointmentsParams);

      // Generate all days in month
      const daysInMonth = new Date(month.split('-')[0], month.split('-')[1], 0).getDate();
      const data = [];

      for (let i = 1; i <= daysInMonth; i++) {
        const dayStr = `${month}-${String(i).padStart(2, '0')}`;
        const rev = dailyRevenue.find(r => r.day === dayStr);
        const app = dailyAppointments.find(a => a.day === dayStr);

        data.push({
          name: String(i), // Display day number
          fullDate: dayStr,
          revenue: rev ? parseFloat(rev.total) : 0,
          appointments: app ? app.count : 0
        });
      }

      res.json(data);

    } else {
      // --- LAST 6 MONTHS TREND ---

      // Last 6 months revenue
      let revenueQuery = `
        SELECT DATE_FORMAT(payment_date, '%Y-%m') as month, SUM(amount) as total
        FROM payments p
        JOIN consultations c ON p.consultation_id = c.id
        JOIN appointments a ON c.appointment_id = a.id
        JOIN doctors d ON a.doctor_id = d.id
        WHERE payment_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      `;
      const revenueParams = [];
      if (req.clinicFilter !== null) {
        revenueQuery += ' AND d.clinic_id = ?';
        revenueParams.push(req.clinicFilter);
      }
      revenueQuery += ' GROUP BY month ORDER BY month ASC';
      const monthlyRevenue = await dbAll(revenueQuery, revenueParams);

      // Last 6 months appointments count
      let appointmentsQuery = `
        SELECT DATE_FORMAT(appointment_datetime, '%Y-%m') as month, COUNT(*) as count
        FROM appointments a
        JOIN doctors d ON a.doctor_id = d.id
        WHERE appointment_datetime >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      `;
      const appointmentsParams = [];
      if (req.clinicFilter !== null) {
        appointmentsQuery += ' AND d.clinic_id = ?';
        appointmentsParams.push(req.clinicFilter);
      }
      appointmentsQuery += ' GROUP BY month ORDER BY month ASC';
      const monthlyAppointments = await dbAll(appointmentsQuery, appointmentsParams);

      // Merge data
      const months = [];
      const today = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const monthStr = d.toISOString().slice(0, 7); // YYYY-MM
        months.push(monthStr);
      }

      const data = months.map(month => {
        const rev = monthlyRevenue.find(r => r.month === month);
        const app = monthlyAppointments.find(a => a.month === month);
        // Format month for display (e.g., "Jan 2024")
        const dateObj = new Date(month + '-01');
        const displayMonth = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

        return {
          name: displayMonth,
          revenue: rev ? parseFloat(rev.total) : 0,
          appointments: app ? app.count : 0
        };
      });

      res.json(data);
    }
  } catch (error) {
    console.error('Get monthly stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
