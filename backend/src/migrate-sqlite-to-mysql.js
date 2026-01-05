import sqlite3 from 'sqlite3';
import mysql from 'mysql2/promise';
import { promisify } from 'util';

// Configuration
const MYSQL_CONFIG = {
    host: 'localhost',
    user: 'root',
    password: 'Abdo0672@@$$',
    dateStrings: true // Handle dates as strings to avoid messy timezone conversions during migration
};
const DB_NAME = 'clinic_app';
const SQLITE_DB_PATH = './clinics.db';

// Promisify SQLite
const sqliteDb = new sqlite3.Database(SQLITE_DB_PATH);
const sqliteAll = promisify(sqliteDb.all.bind(sqliteDb));

// Helper to format dates for MySQL
const formatDate = (dateStr) => {
    if (!dateStr) return null;
    // If it looks like YYYY-MM-DD HH:MM:SS, assume it's good (simple check)
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(dateStr)) return dateStr;

    // If use dateStrings=true in sqlite config, we get strings.
    // If it's ISO (e.g. 2023-01-01T12:00:00.000Z), convert to MySQL format
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        // Helper to pad
        const pad = (n) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    } catch (e) {
        return dateStr;
    }
};

const formatDateOnly = (dateStr) => {
    if (!dateStr) return null;
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        const pad = (n) => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    } catch (e) {
        return dateStr;
    }
};

async function migrate() {
    console.log('Starting migration from SQLite to MySQL...');

    let connection;
    try {
        // 1. Connect to MySQL Server (no DB yet)
        connection = await mysql.createConnection({
            host: MYSQL_CONFIG.host,
            user: MYSQL_CONFIG.user,
            password: MYSQL_CONFIG.password
        });
        console.log('Connected to MySQL server.');

        // 2. Create Database (Drop first to ensure fresh schema)
        await connection.query(`DROP DATABASE IF EXISTS \`${DB_NAME}\`;`);
        await connection.query(`CREATE DATABASE \`${DB_NAME}\`;`);
        console.log(`Database '${DB_NAME}' created.`);

        // 3. Connect to the new Database
        await connection.end();
        connection = await mysql.createConnection({
            host: MYSQL_CONFIG.host,
            user: MYSQL_CONFIG.user,
            password: MYSQL_CONFIG.password,
            database: DB_NAME,
            dateStrings: true
        });
        console.log(`Connected to database '${DB_NAME}'.`);

        // 4. Create Tables
        await createTables(connection);

        // 5. Migrate Data
        await migrateData(sqliteAll, connection);

        console.log('Migration completed successfully!');

    } catch (error) {
        console.error('Migration failed:', error);
    } finally {
        if (connection) await connection.end();
        sqliteDb.close();
    }
}

async function createTables(conn) {
    console.log('Creating tables...');

    // Clinics
    await conn.query(`
    CREATE TABLE IF NOT EXISTS clinics (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      address TEXT,
      phone VARCHAR(50),
      email VARCHAR(255),
      logo TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

    // Users
    await conn.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(255) UNIQUE NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role ENUM('SUPER_ADMIN', 'CLINIC_ADMIN', 'DOCTOR', 'RECEPTIONIST') NOT NULL,
      clinic_id INT,
      photo TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE SET NULL
    )
  `);

    // Patients
    await conn.query(`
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY unique_clinic_cin (clinic_id, cin)
    )
  `);

    // Doctors
    await conn.query(`
    CREATE TABLE IF NOT EXISTS doctors (
      id INT AUTO_INCREMENT PRIMARY KEY,
      clinic_id INT NOT NULL,
      first_name VARCHAR(100) NOT NULL,
      last_name VARCHAR(100) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      email VARCHAR(255),
      specialty VARCHAR(100) NOT NULL,
      user_id INT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

    // Appointments
    await conn.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      doctor_id INT NOT NULL,
      patient_id INT NOT NULL,
      appointment_datetime DATETIME NOT NULL,
      status ENUM('scheduled', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      INDEX idx_appointments_doctor_datetime (doctor_id, appointment_datetime)
    )
  `);

    // Consultations
    await conn.query(`
    CREATE TABLE IF NOT EXISTS consultations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      appointment_id INT NOT NULL UNIQUE,
      diagnosis TEXT,
      treatment TEXT,
      price DECIMAL(10, 2) NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
    )
  `);

    // Payments
    await conn.query(`
    CREATE TABLE IF NOT EXISTS payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      consultation_id INT NOT NULL,
      amount DECIMAL(10, 2) NOT NULL,
      payment_method ENUM('cash', 'card', 'transfer', 'other') NOT NULL,
      payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE
    )
  `);

    console.log('Tables created.');
}

async function migrateData(sqliteGet, mysqlConn) {
    console.log('Migrating data...');

    // Disable Foreign Key checks for bulk insert
    await mysqlConn.query('SET FOREIGN_KEY_CHECKS = 0');

    try {
        // 1. Clinics
        const clinics = await sqliteGet('SELECT * FROM clinics');
        if (clinics.length > 0) {
            console.log(`Migrating ${clinics.length} clinics...`);
            for (const row of clinics) {
                await mysqlConn.query(
                    `INSERT INTO clinics (id, name, address, phone, email, logo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name=VALUES(name), address=VALUES(address)`,
                    [row.id, row.name, row.address, row.phone, row.email, row.logo, formatDate(row.created_at)]
                );
            }
        }

        // 2. Users
        const users = await sqliteGet('SELECT * FROM users');
        if (users.length > 0) {
            console.log(`Migrating ${users.length} users...`);
            for (const row of users) {
                let role = row.role;
                // Normalize role
                if (role === 'admin') role = 'SUPER_ADMIN';
                if (role === 'doctor') role = 'DOCTOR';
                if (role === 'receptionist') role = 'RECEPTIONIST';

                await mysqlConn.query(
                    `INSERT INTO users (id, username, email, password, role, clinic_id, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE email=VALUES(email)`,
                    [row.id, row.username, row.email, row.password, role, row.clinic_id, row.photo, formatDate(row.created_at)]
                );
            }
        }

        // 3. Patients
        const patients = await sqliteGet('SELECT * FROM patients');
        if (patients.length > 0) {
            console.log(`Migrating ${patients.length} patients...`);
            for (const row of patients) {
                await mysqlConn.query(
                    `INSERT INTO patients (id, clinic_id, cin, first_name, last_name, phone, email, date_of_birth, address, cnss_number, amo_number, insurance_type, created_at, updated_at) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE phone=VALUES(phone)`,
                    [
                        row.id,
                        row.clinic_id,
                        row.cin,
                        row.first_name,
                        row.last_name,
                        row.phone,
                        row.email,
                        formatDateOnly(row.date_of_birth),
                        row.address,
                        row.cnss_number,
                        row.amo_number,
                        row.insurance_type,
                        formatDate(row.created_at),
                        formatDate(row.updated_at)
                    ]
                );
            }
        }

        // 4. Doctors
        const doctors = await sqliteGet('SELECT * FROM doctors');
        if (doctors.length > 0) {
            console.log(`Migrating ${doctors.length} doctors...`);
            for (const row of doctors) {
                await mysqlConn.query(
                    `INSERT INTO doctors (id, clinic_id, first_name, last_name, phone, email, specialty, user_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE specialty=VALUES(specialty)`,
                    [
                        row.id,
                        row.clinic_id,
                        row.first_name,
                        row.last_name,
                        row.phone,
                        row.email,
                        row.specialty,
                        row.user_id,
                        formatDate(row.created_at),
                        formatDate(row.updated_at)
                    ]
                );
            }
        }

        // 5. Appointments
        const appointments = await sqliteGet('SELECT * FROM appointments');
        if (appointments.length > 0) {
            console.log(`Migrating ${appointments.length} appointments...`);
            for (const row of appointments) {
                await mysqlConn.query(
                    `INSERT INTO appointments (id, doctor_id, patient_id, appointment_datetime, status, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status=VALUES(status)`,
                    [
                        row.id,
                        row.doctor_id,
                        row.patient_id,
                        formatDate(row.appointment_datetime),
                        row.status,
                        row.notes,
                        formatDate(row.created_at),
                        formatDate(row.updated_at)
                    ]
                );
            }
        }

        // 6. Consultations
        const consultations = await sqliteGet('SELECT * FROM consultations');
        if (consultations.length > 0) {
            console.log(`Migrating ${consultations.length} consultations...`);
            for (const row of consultations) {
                await mysqlConn.query(
                    `INSERT INTO consultations (id, appointment_id, diagnosis, treatment, price, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE price=VALUES(price)`,
                    [
                        row.id,
                        row.appointment_id,
                        row.diagnosis,
                        row.treatment,
                        row.price,
                        formatDate(row.created_at),
                        formatDate(row.updated_at)
                    ]
                );
            }
        }

        // 7. Payments
        const payments = await sqliteGet('SELECT * FROM payments');
        if (payments.length > 0) {
            console.log(`Migrating ${payments.length} payments...`);
            for (const row of payments) {
                await mysqlConn.query(
                    `INSERT INTO payments (id, consultation_id, amount, payment_method, payment_date, notes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE amount=VALUES(amount)`,
                    [
                        row.id,
                        row.consultation_id,
                        row.amount,
                        row.payment_method,
                        formatDate(row.payment_date),
                        row.notes,
                        formatDate(row.created_at)
                    ]
                );
            }
        }

    } catch (error) {
        console.error('Error migrating data:', error);
        throw error;
    } finally {
        // Re-enable Foreign Key checks
        await mysqlConn.query('SET FOREIGN_KEY_CHECKS = 1');
    }
}

migrate();
