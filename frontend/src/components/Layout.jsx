import { useState } from 'react';
import { Outlet, useNavigate, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDarkMode } from '../context/DarkModeContext';
import { useLanguage } from '../context/LanguageContext';
import { motion } from 'framer-motion';

import {
  LayoutGrid, // Dashboard
  UserRound, // Patients
  CalendarDays, // Appointments
  ReceiptText, // Invoices
  PieChart, // Reports
  Building2, // Clinics
  Stethoscope, // Doctors
  LogOut,
  Sun,
  Moon,
  Activity,
  UserCog, // Users
  Headset, // Receptionists
  Menu,
  ChevronLeft,
  ChevronRight,
  Languages
} from 'lucide-react';

const Layout = () => {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useDarkMode();
  const { language, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'admin':
        return 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30';
      case 'doctor':
        return 'bg-primary-500/20 text-primary-600 dark:text-primary-400 border-primary-500/30';
      case 'receptionist':
        return 'bg-success-500/20 text-success-600 dark:text-success-400 border-success-500/30';
      default:
        return 'bg-gray-500/20 text-gray-600 dark:text-gray-400 border-gray-500/30';
    }
  };

  const menuItems = [
    { path: '/', label: t('dashboard'), icon: LayoutGrid },
    { path: '/patients', label: t('patients'), icon: UserRound },
    { path: '/appointments', label: t('appointments'), icon: CalendarDays },
    { path: '/invoices', label: t('invoices'), icon: ReceiptText },
    { path: '/reports', label: t('reports'), icon: PieChart },
  ];

  const adminMenuItems = [];

  // SUPER_ADMIN menu items
  if (user?.role === 'SUPER_ADMIN' || user?.role === 'admin') {
    adminMenuItems.push(
      { path: '/clinics', label: t('clinics'), icon: Building2 },
      { path: '/users', label: t('users'), icon: UserCog },
      { path: '/doctors', label: t('doctors'), icon: Stethoscope }
    );
  } else if (user?.role === 'CLINIC_ADMIN') {
    adminMenuItems.push(
      { path: '/users', label: t('users'), icon: UserCog },
      { path: '/doctors', label: t('doctors'), icon: Stethoscope }
    );
  } else if (user?.role === 'DOCTOR' || user?.role === 'doctor') {
    adminMenuItems.push(
      { path: '/receptionists', label: t('receptionists'), icon: Headset }
    );
  }

  const pageTitle = location.pathname === '/' ? t('dashboard') :
    location.pathname.split('/')[1].charAt(0).toUpperCase() + location.pathname.split('/')[1].slice(1);

  return (
    <div className="min-h-screen bg-background dark:bg-gray-900 flex">
      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50
        ${isCollapsed ? 'w-20' : 'w-64'}
        bg-gradient-to-b from-gray-900 to-gray-800 dark:from-gray-950 dark:to-gray-900
        text-white shadow-xl
        transform transition-all duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo/Brand */}
        <div className={`p-6 border-b border-gray-700/50 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-center ${isCollapsed ? 'justify-center' : 'space-x-3'}`}
          >
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl flex items-center justify-center text-xl font-bold shadow-lg flex-shrink-0">
              <Activity className="w-6 h-6 text-white" />
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden">
                <h1 className="text-xl font-bold truncate">{t('systemTitle')}</h1>
                <p className="text-xs text-gray-400 truncate">{t('morocco')}</p>
              </div>
            )}
          </motion.div>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden lg:flex p-1.5 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors absolute right-2 top-8"
            style={{ transform: 'translateY(-50%)' }}
          >
          </button>
        </div>

        {/* Toggle Button Container for Desktop */}
        <div className="hidden lg:flex justify-end px-4 py-2">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded-md hover:bg-gray-700 text-gray-400 transition-colors"
          >
            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        {/* User Info */}
        <div className="p-4 border-b border-gray-700/50">
          <div className="flex items-center space-x-3 p-3 rounded-2xl bg-gray-800/50 dark:bg-gray-800/30">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-400 to-secondary-400 rounded-xl flex items-center justify-center text-white font-bold shadow-md overflow-hidden">
              {user?.photo ? (
                <img src={user.photo} alt={user.username} className="w-full h-full object-cover" />
              ) : (
                user?.username?.charAt(0).toUpperCase()
              )}
            </div>
            <div className={`flex-1 min-w-0 ${isCollapsed ? 'hidden' : 'block'}`}>
              <div className="font-semibold text-sm truncate">{user?.username}</div>
              <span className={`text-xs px-2 py-0.5 rounded-lg border ${getRoleBadgeColor(user?.role)} inline-block mt-1`}>
                {user?.role}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {menuItems.map((item, index) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `
                flex items-center space-x-3 px-4 py-3 rounded-2xl
                transition-all duration-300
                ${isActive
                  ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-lg shadow-primary-500/30'
                  : 'text-gray-300 hover:bg-gray-800/50 hover:text-white'
                }
              `}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span className="font-medium truncate">{item.label}</span>}
            </NavLink>
          ))}

          {adminMenuItems.length > 0 && (
            <>
              <div className="pt-4 pb-2">
                <div className={`px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider ${isCollapsed ? 'text-center' : ''}`}>
                  {isCollapsed ? '•••' : t('admin')}
                </div>
              </div>
              {adminMenuItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `
                    flex items-center space-x-3 px-4 py-3 rounded-2xl
                    transition-all duration-300
                    ${isActive
                      ? 'bg-gradient-to-r from-accent-500 to-accent-600 text-white shadow-lg shadow-accent-500/30'
                      : 'text-gray-300 hover:bg-gray-800/50 hover:text-white'
                    }
                  `}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {!isCollapsed && <span className="font-medium truncate">{item.label}</span>}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-gray-700/50 space-y-2">
          <button
            onClick={toggleDarkMode}
            className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'space-x-2'} px-4 py-3 rounded-2xl bg-gray-800/50 hover:bg-gray-800 text-gray-300 hover:text-white transition-all duration-300`}
          >
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            {!isCollapsed && <span className="font-medium">{darkMode ? t('lightMode') : t('darkMode')}</span>}
          </button>
          <button
            onClick={handleLogout}
            className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'space-x-2'} px-4 py-3 rounded-2xl bg-red-600/20 hover:bg-red-600/30 text-red-400 hover:text-red-300 border border-red-600/30 transition-all duration-300`}
          >
            <LogOut className="w-5 h-5" />
            {!isCollapsed && <span className="font-medium">{t('logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${isCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        {/* Header */}
        <header className="sticky top-0 z-30 bg-surface/80 dark:bg-gray-800/80 backdrop-blur-lg border-b border-border dark:border-gray-700 shadow-soft">
          <div className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-2xl font-bold text-text-primary dark:text-white">{pageTitle}</h1>
                <p className="text-sm text-text-muted dark:text-gray-400">
                  {t('welcomeBack')}, {user?.username}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              {/* Language Switcher */}
              <button
                onClick={toggleLanguage}
                className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
              >
                <Languages className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  {language.toUpperCase()}
                </span>
              </button>

              <div className="hidden md:flex items-center space-x-2 px-4 py-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800">
                <div className="w-2 h-2 bg-success-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-primary-700 dark:text-primary-300">{t('online')}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
