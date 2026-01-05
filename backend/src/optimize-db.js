import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'clinic_app'
});

async function addIndex(table, indexName, columns) {
    try {
        console.log(`Adding index ${indexName} to ${table}...`);
        await pool.query(`ALTER TABLE ${table} ADD INDEX ${indexName} (${columns})`);
        console.log(`Success: ${indexName} added.`);
    } catch (error) {
        if (error.code === 'ER_DUP_KEYNAME') {
            console.log(`Index ${indexName} already exists.`);
        } else {
            console.error(`Error adding index ${indexName}:`, error.message);
        }
    }
}

async function run() {
    console.log('Starting optimization...');

    // Patients
    await addIndex('patients', 'idx_patients_clinic', 'clinic_id');
    await addIndex('patients', 'idx_patients_created', 'created_at');

    // Doctors
    await addIndex('doctors', 'idx_doctors_clinic', 'clinic_id');
    await addIndex('doctors', 'idx_doctors_created', 'created_at');

    // Appointments
    await addIndex('appointments', 'idx_appointments_patient', 'patient_id');
    await addIndex('appointments', 'idx_appointments_datetime', 'appointment_datetime');
    await addIndex('appointments', 'idx_appointments_status', 'status');

    // Payments
    await addIndex('payments', 'idx_payments_consultation', 'consultation_id');
    await addIndex('payments', 'idx_payments_date', 'payment_date');

    console.log('Optimization complete.');
    process.exit(0);
}

run();
