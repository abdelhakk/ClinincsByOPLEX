# MySQL Migration Complete - Backend Setup Guide

## ✅ Migration Status
Your SQLite database has been successfully migrated to MySQL!

**Database Details:**
- Host: localhost
- User: root
- Database: clinic_app
- All data migrated: ✅ Clinics, Users, Patients, Doctors, Appointments, Consultations, Payments

## 🚀 How to Start the Backend Server

### Option 1: Development Mode (Recommended)
```bash
cd backend
npm run dev
```
This will start the server with auto-reload on file changes.

### Option 2: Production Mode
```bash
cd backend
npm start
```

## ⚠️ Important Notes

1. **The backend server must be running** for the frontend to work
2. The server runs on `http://localhost:5000`
3. If you see "Error loading patients" or "Error loading doctors", it means the backend is not running

## 🔍 Troubleshooting

### If you get "EADDRINUSE" error:
This means port 5000 is already in use. Kill the process:

**Windows PowerShell:**
```powershell
Get-Process -Name node | Stop-Process -Force
```

**Windows CMD:**
```cmd
netstat -ano | findstr :5000
taskkill /F /PID <PID_NUMBER>
```

### Check if backend is running:
Open browser and visit: `http://localhost:5000/api/health`

You should see: `{"status":"ok","message":"Server is running"}`

## 📝 Files Changed During Migration

1. **backend/package.json** - Added mysql2 dependency
2. **backend/src/database.js** - Completely rewritten for MySQL
3. **backend/.env** - Created with MySQL credentials
4. **backend/src/migrate-sqlite-to-mysql.js** - Migration script (can be deleted)

## 🎯 Next Steps

1. Start the backend server: `npm run dev`
2. Refresh your frontend browser
3. Everything should work normally!

The old SQLite file (clinics.db) is kept as a backup but is no longer used.
