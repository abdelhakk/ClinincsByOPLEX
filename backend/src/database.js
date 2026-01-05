import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config();

// Create a connection pool instead of a single connection
// This handles reconnection and concurrent requests better
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'clinic_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true // Important to return dates as strings (YYYY-MM-DD HH:mm:ss) to match SQLite behavior and frontend expectations
});

// Wrapper for reading multiple rows (SELECT * FROM ...)
const dbAll = async (sql, params = []) => {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (error) {
    console.error('Database Query Error (dbAll):', error);
    throw error;
  }
};

// Wrapper for reading a single row (SELECT ... LIMIT 1)
const dbGet = async (sql, params = []) => {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows[0];
  } catch (error) {
    console.error('Database Query Error (dbGet):', error);
    throw error;
  }
};

// Wrapper for Write operations (INSERT, UPDATE, DELETE)
// Returns { lastID, changes } to mimic SQLite behavior
const dbRun = async (sql, params = []) => {
  try {
    const [result] = await pool.execute(sql, params);
    return {
      lastID: result.insertId,
      changes: result.affectedRows
    };
  } catch (error) {
    console.error('Database Execute Error (dbRun):', error);
    throw error;
  }
};

const initDatabase = async () => {
  // We reuse the pool, but pool.query works too.
  const created_at_def = "DATETIME DEFAULT CURRENT_TIMESTAMP";

  try {
    console.log('Initializing MySQL Database...');

    await pool.query(`
            CREATE TABLE IF NOT EXISTS clinics (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            address TEXT,
            phone VARCHAR(50),
            email VARCHAR(255),
            logo TEXT,
            created_at ${created_at_def}
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(255) UNIQUE NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            role ENUM('SUPER_ADMIN', 'CLINIC_ADMIN', 'DOCTOR', 'RECEPTIONIST', 'admin', 'doctor', 'receptionist') NOT NULL,
            clinic_id INT,
            photo TEXT,
            created_at ${created_at_def},
            FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE SET NULL
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS patients (
            id INT AUTO_INCREMENT PRIMARY KEY,
            clinic_id INT NOT NULL,
            cin VARCHAR(50) NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            email VARCHAR(255),
            date_of_birth DATE,
            address TEXT,
            cnss_number VARCHAR(50),
            amo_number VARCHAR(50),
            insurance_type VARCHAR(50),
            created_at ${created_at_def},
            updated_at ${created_at_def} ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY unique_clinic_cin (clinic_id, cin),
            INDEX idx_patients_clinic (clinic_id),
            INDEX idx_patients_cin (cin),
            INDEX idx_patients_phone (phone),
            INDEX idx_patients_name (last_name, first_name),
            INDEX idx_patients_created (created_at)
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS doctors (
            id INT AUTO_INCREMENT PRIMARY KEY,
            clinic_id INT NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            phone VARCHAR(50) NOT NULL,
            email VARCHAR(255),
            specialty VARCHAR(100) NOT NULL,
            user_id INT,
            created_at ${created_at_def},
            updated_at ${created_at_def} ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
            INDEX idx_doctors_clinic (clinic_id),
            INDEX idx_doctors_specialty (specialty),
            INDEX idx_doctors_name (last_name, first_name),
            INDEX idx_doctors_created (created_at)
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS appointments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            doctor_id INT NOT NULL,
            patient_id INT NOT NULL,
            appointment_datetime DATETIME NOT NULL,
            status ENUM('scheduled', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
            notes TEXT,
            created_at ${created_at_def},
            updated_at ${created_at_def} ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
            FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
            INDEX idx_appointments_doctor_datetime (doctor_id, appointment_datetime),
            INDEX idx_appointments_patient (patient_id),
            INDEX idx_appointments_datetime (appointment_datetime),
            INDEX idx_appointments_status (status)
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS consultations (
            id INT AUTO_INCREMENT PRIMARY KEY,
            appointment_id INT NOT NULL UNIQUE,
            diagnosis TEXT,
            treatment TEXT,
            price DECIMAL(10, 2) NOT NULL DEFAULT 0,
            created_at ${created_at_def},
            updated_at ${created_at_def} ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
            )
        `);

    await pool.query(`
            CREATE TABLE IF NOT EXISTS payments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            consultation_id INT NOT NULL,
            amount DECIMAL(10, 2) NOT NULL,
            payment_method ENUM('cash', 'card', 'transfer', 'other') NOT NULL,
            payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            notes TEXT,
            created_at ${created_at_def},
            FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
            INDEX idx_payments_consultation (consultation_id),
            INDEX idx_payments_date (payment_date)
            )
        `);

    // Check if SUPER_ADMIN user exists
    const superAdmin = await dbGet("SELECT id FROM users WHERE role = 'SUPER_ADMIN' OR role = 'admin' LIMIT 1");

    if (!superAdmin) {
      // Create default SUPER_ADMIN user (password: admin123)
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await dbRun(
        "INSERT INTO users (username, email, password, role, clinic_id) VALUES (?, ?, ?, ?, ?)",
        ['admin', 'admin@clinics.ma', hashedPassword, 'SUPER_ADMIN', null]
      );

      console.log('Default SUPER_ADMIN user created: admin / admin123');
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database Initialization Error:', error);
  }
};

export { pool as db, dbRun, dbGet, dbAll, initDatabase };
