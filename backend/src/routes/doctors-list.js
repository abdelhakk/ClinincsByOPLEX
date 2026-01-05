import express from 'express';
import { dbAll } from '../database.js';
import { enforceClinicScope } from '../middleware/auth.js';

const router = express.Router();

// Apply clinic scope to all routes
router.use(enforceClinicScope);

// Get doctors list (for dropdowns - accessible to all authenticated users, filtered by clinic)
router.get('/', async (req, res) => {
  try {
    let query = 'SELECT id, first_name, last_name, specialty FROM doctors WHERE 1=1';
    const params = [];

    // Add clinic filter if not SUPER_ADMIN
    if (req.clinicFilter !== null) {
      query += ' AND clinic_id = ?';
      params.push(req.clinicFilter);
    }

    query += ' ORDER BY last_name, first_name';
    const doctors = await dbAll(query, params);
    res.json({ doctors });
  } catch (error) {
    console.error('Get doctors list error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

