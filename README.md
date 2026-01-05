# Medical and Dental Clinics Management System

A full-stack web application for managing medical and dental clinics in Morocco.

## Tech Stack

- **Backend**: Node.js + Express + SQLite + JWT Authentication
- **Frontend**: React (Vite) + Tailwind CSS + React Router

## Features (MVP)

- ✅ User roles: Admin, Doctor, Receptionist
- ✅ Login / Logout functionality
- ✅ Protected routes with JWT authentication
- ✅ Basic layout with sidebar navigation
- ✅ Dashboard page

## Project Structure

```
Clinincs/
├── backend/
│   └── src/
│       ├── server.js          # Express server setup
│       ├── database.js        # SQLite database initialization
│       ├── middleware/
│       │   └── auth.js        # JWT authentication middleware
│       └── routes/
│           └── auth.js        # Authentication routes
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── Layout.jsx     # Main layout with sidebar
│       │   └── ProtectedRoute.jsx
│       ├── context/
│       │   └── AuthContext.jsx  # Authentication context
│       ├── pages/
│       │   ├── Login.jsx
│       │   └── Dashboard.jsx
│       ├── App.jsx
│       └── main.jsx
├── .env.example              # Environment variables template
└── README.md
```

## Setup Instructions

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

### 3. Environment Configuration

Copy the `.env.example` file to `.env` in the root directory (optional for development, defaults work):

```bash
# From the root directory
cp .env.example .env
```

Edit `.env` if needed (defaults work for development).

### 4. Initialize Database

The database will be automatically created when you start the backend server for the first time.

## Running the Application

### Option 1: Run Backend and Frontend Separately (Recommended for Development)

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```
Backend will run on `http://localhost:5000`

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```
Frontend will run on `http://localhost:5173`

### Option 2: Run with npm start

**Backend:**
```bash
cd backend
npm start
```

**Frontend:**
```bash
cd frontend
npm run dev
```

## Default User Accounts

The system comes with three pre-configured user accounts:

| Role | Username | Password |
|------|----------|----------|
| Admin | `admin` | `admin123` |
| Doctor | `doctor` | `doctor123` |
| Receptionist | `receptionist` | `receptionist123` |

**⚠️ Important**: Change these passwords in production!

## API Endpoints

### Authentication

- `POST /api/auth/login` - Login with username and password
- `GET /api/auth/verify` - Verify JWT token (protected)

### Protected Routes

- `GET /api/user/profile` - Get user profile (requires authentication)
- `GET /api/health` - Health check endpoint

## Development Notes

- The SQLite database file (`clinics.db`) will be created in the `backend` directory on first run
- JWT tokens expire after 24 hours
- CORS is enabled for `http://localhost:5173` by default
- The frontend uses Vite's proxy to forward API requests to the backend

## Next Steps (Future Features)

- Patient management
- Appointment scheduling
- Medical records
- Clinic management
- Reports and analytics
- Multi-language support (Arabic/French)
- And more...

## License

ISC

