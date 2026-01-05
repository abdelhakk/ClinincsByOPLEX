import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDatabase } from './database.js';
import authRoutes from './routes/auth.js';
import patientRoutes from './routes/patients.js';
import doctorRoutes from './routes/doctors.js';
import userRoutes from './routes/users.js';
import appointmentRoutes from './routes/appointments.js';
import doctorsListRoutes from './routes/doctors-list.js';
import consultationRoutes from './routes/consultations.js';
import paymentRoutes from './routes/payments.js';
import statsRoutes from './routes/stats.js';
import reportsRoutes from './routes/reports.js';
import clinicsRoutes from './routes/clinics.js';
import { authenticateToken, requireAdmin } from './middleware/auth.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/patients', authenticateToken, patientRoutes);
app.use('/api/doctors', authenticateToken, doctorRoutes);
app.use('/api/users', authenticateToken, userRoutes);
app.use('/api/appointments', authenticateToken, appointmentRoutes);
app.use('/api/doctors-list', authenticateToken, doctorsListRoutes);
app.use('/api/consultations', authenticateToken, consultationRoutes);
app.use('/api/payments', authenticateToken, paymentRoutes);
app.use('/api/stats', authenticateToken, statsRoutes);
app.use('/api/reports', authenticateToken, reportsRoutes);
app.use('/api/clinics', authenticateToken, clinicsRoutes);

// Protected route example
app.get('/api/user/profile', authenticateToken, (req, res) => {
  res.json({ user: req.user });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Initialize database and start server
initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});


