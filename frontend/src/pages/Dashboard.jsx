import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { motion } from 'framer-motion';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import {
  CalendarCheck,
  CircleDollarSign,
  UsersRound,
  Stethoscope,
  CalendarX,
  UserRoundX,
  Activity,
  DollarSign,
  Calendar
} from 'lucide-react';
import MonthPicker from '../components/MonthPicker';

const Dashboard = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [graphData, setGraphData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState('');

  useEffect(() => {
    fetchStats();
  }, [selectedMonth]);

  const fetchStats = async () => {
    try {
      const dashboardPromise = axios.get('/api/stats/dashboard');
      const monthlyPromise = axios.get('/api/stats/monthly', {
        params: selectedMonth ? { month: selectedMonth } : {}
      });

      const [dashboardRes, monthlyRes] = await Promise.all([
        dashboardPromise,
        monthlyPromise
      ]);

      setStats(dashboardRes.data);
      setGraphData(monthlyRes.data);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (datetimeString) => {
    const date = new Date(datetimeString);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    };
  };

  const formatMonthDisplay = (monthStr) => {
    if (!monthStr) return t('last6Months');
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const getColorClasses = (color) => {
    const classes = {
      primary: {
        text: 'text-primary-600 dark:text-primary-400',
        bgGradient: 'from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20',
        iconBg: 'bg-primary-100 dark:bg-primary-900/30',
        iconColor: 'text-primary-600 dark:text-primary-400',
      },
      success: {
        text: 'text-success-600 dark:text-success-400',
        bgGradient: 'from-success-50 to-success-100 dark:from-success-900/20 dark:to-success-800/20',
        iconBg: 'bg-success-100 dark:bg-success-900/30',
        iconColor: 'text-success-600 dark:text-success-400',
      },
      secondary: {
        text: 'text-secondary-600 dark:text-secondary-400',
        bgGradient: 'from-secondary-50 to-secondary-100 dark:from-secondary-900/20 dark:to-secondary-800/20',
        iconBg: 'bg-secondary-100 dark:bg-secondary-900/30',
        iconColor: 'text-secondary-600 dark:text-secondary-400',
      },
      accent: {
        text: 'text-accent-600 dark:text-accent-400',
        bgGradient: 'from-accent-50 to-accent-100 dark:from-accent-900/20 dark:to-accent-800/20',
        iconBg: 'bg-accent-100 dark:bg-accent-900/30',
        iconColor: 'text-accent-600 dark:text-accent-400',
      },
    };
    return classes[color] || classes.primary;
  };

  const statCards = [
    {
      label: t('todayAppointments'),
      value: stats?.todayAppointments?.length || 0,
      icon: <CalendarCheck className="w-8 h-8" />,
      color: 'primary',
      path: '/appointments',
    },
    {
      label: t('totalRevenue'),
      value: `${parseFloat(stats?.revenue || 0).toFixed(2)} MAD`,
      icon: <CircleDollarSign className="w-8 h-8" />,
      color: 'success',
      path: '/invoices',
    },
    {
      label: t('totalPatients'),
      value: stats?.totalPatients || 0,
      icon: <UsersRound className="w-8 h-8" />,
      color: 'secondary',
      path: '/patients',
    },
    {
      label: t('topDoctors'),
      value: stats?.topDoctors?.length || 0,
      icon: <Stethoscope className="w-8 h-8" />,
      color: 'accent',
      path: '/doctors',
    },
  ];

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="card p-6 animate-pulse">
            <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, index) => {
          const colors = getColorClasses(stat.color);
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate(stat.path)}
              className={`card p-6 bg-gradient-to-br ${colors.bgGradient} hover:shadow-large cursor-pointer transition-all duration-300`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-text-muted dark:text-gray-400 mb-2">
                    {stat.label}
                  </p>
                  <p className={`text-3xl font-bold ${colors.text}`}>
                    {stat.value}
                  </p>
                </div>
                <div className={`w-14 h-14 ${colors.iconBg} rounded-2xl flex items-center justify-center ${colors.iconColor} shadow-md`}>
                  {stat.icon}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Filter Header */}
      <div className="flex justify-end">
        <MonthPicker
          value={selectedMonth}
          onChange={setSelectedMonth}
          placeholder={t('filterByMonth')}
        />
      </div>

      {/* Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Graph */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="card p-6"
        >
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-success-100 dark:bg-success-900/30 rounded-xl flex items-center justify-center text-success-600 dark:text-success-400">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary dark:text-white">{t('revenueOverview')}</h2>
              <p className="text-sm text-text-muted dark:text-gray-400">{formatMonthDisplay(selectedMonth)}</p>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={graphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  tickFormatter={(value) => `${value / 1000}k`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value) => [`${value} MAD`, 'Revenue']}
                  labelFormatter={(label) => selectedMonth ? `${formatMonthDisplay(selectedMonth)} ${label}` : label}
                />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  barSize={selectedMonth ? 10 : 40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Appointments Graph */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="card p-6"
        >
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center text-primary-600 dark:text-primary-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary dark:text-white">{t('appointmentsTrend')}</h2>
              <p className="text-sm text-text-muted dark:text-gray-400">{formatMonthDisplay(selectedMonth)}</p>
            </div>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={graphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  labelFormatter={(label) => selectedMonth ? `${formatMonthDisplay(selectedMonth)} ${label}` : label}
                />
                <Area
                  type="monotone"
                  dataKey="appointments"
                  name="Appointments"
                  stroke="#00A9A4"
                  fill="url(#colorAppointments)"
                  strokeWidth={3}
                  activeDot={{ r: 6 }}
                />
                <defs>
                  <linearGradient id="colorAppointments" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00A9A4" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#00A9A4" stopOpacity={0} />
                  </linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Appointments */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          onClick={() => navigate('/appointments')}
          className="card overflow-hidden cursor-pointer hover:shadow-xl transition-all duration-300"
        >
          <div className="px-6 py-4 bg-gradient-to-r from-primary-500 to-primary-600">
            <h2 className="text-xl font-bold text-white">{t('todayAppointments')}</h2>
            <p className="text-sm text-primary-100 mt-1">
              {stats?.todayAppointments?.length || 0} {t('appointmentScheduled')}
            </p>
          </div>
          <div className="p-6">
            {stats?.todayAppointments?.length === 0 ? (
              <div className="text-center py-12 flex flex-col items-center justify-center">
                <CalendarX className="w-16 h-16 mb-4 text-gray-300 dark:text-gray-600" />
                <p className="text-text-muted dark:text-gray-400">{t('noAppointmentsToday')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats?.todayAppointments?.map((appointment, index) => {
                  const { time } = formatDateTime(appointment.appointment_datetime);
                  return (
                    <motion.div
                      key={appointment.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 + index * 0.1 }}
                      className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 border border-border dark:border-gray-700 transition-all duration-300"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4 flex-1">
                          <div className="text-2xl font-bold text-primary-600 dark:text-primary-400 min-w-[60px]">
                            {time}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-text-primary dark:text-white truncate">
                              {appointment.patient_first_name} {appointment.patient_last_name}
                            </div>
                            <div className="text-sm text-text-muted dark:text-gray-400 truncate">
                              Dr. {appointment.doctor_first_name} {appointment.doctor_last_name}
                            </div>
                            <div className="text-xs text-text-muted dark:text-gray-500 mt-1">
                              {appointment.doctor_specialty} • {appointment.patient_phone}
                            </div>
                          </div>
                        </div>
                        <span className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${appointment.status === 'scheduled'
                          ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400'
                          : appointment.status === 'completed'
                            ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400'
                            : 'bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-400'
                          }`}>
                          {appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>

        {/* Top Doctors */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          onClick={() => navigate('/doctors')}
          className="card overflow-hidden cursor-pointer hover:shadow-xl transition-all duration-300"
        >
          <div className="px-6 py-4 bg-gradient-to-r from-accent-500 to-accent-600">
            <h2 className="text-xl font-bold text-white">{t('topDoctors')}</h2>
            <p className="text-sm text-accent-100 mt-1">
              {t('byConsultationCount')}
            </p>
          </div>
          <div className="p-6">
            {stats?.topDoctors?.length === 0 ? (
              <div className="text-center py-12 flex flex-col items-center justify-center">
                <UserRoundX className="w-16 h-16 mb-4 text-gray-300 dark:text-gray-600" />
                <p className="text-text-muted dark:text-gray-400">No data available</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats?.topDoctors?.map((doctor, index) => (
                  <motion.div
                    key={doctor.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.6 + index * 0.1 }}
                    className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/50 hover:bg-gray-100 dark:hover:bg-gray-800 border border-border dark:border-gray-700 transition-all duration-300"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="font-semibold text-text-primary dark:text-white">
                          Dr. {doctor.first_name} {doctor.last_name}
                        </div>
                        <div className="text-sm text-text-muted dark:text-gray-400 mt-1">
                          {doctor.specialty}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-success-600 dark:text-success-400">
                          {doctor.consultation_count || 0}
                        </div>
                        <div className="text-xs text-text-muted dark:text-gray-500">{t('consultationCount')}</div>
                        <div className="text-sm font-semibold text-primary-600 dark:text-primary-400 mt-1">
                          {parseFloat(doctor.total_revenue || 0).toFixed(2)} MAD
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Dashboard;
