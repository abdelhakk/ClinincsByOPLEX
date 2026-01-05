import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Download, Calendar, DollarSign, Activity } from 'lucide-react';
import MonthPicker from '../components/MonthPicker';
import DatePicker from '../components/DatePicker';
import { useLanguage } from '../context/LanguageContext';

const Reports = () => {
  const { t, language } = useLanguage();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [graphData, setGraphData] = useState([]);
  const [loadingGraph, setLoadingGraph] = useState(true);
  const [error, setError] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');

  useEffect(() => {
    fetchGraphData();
  }, [selectedMonth]);

  const fetchGraphData = async () => {
    setLoadingGraph(true);
    try {
      const response = await axios.get('/api/stats/monthly', {
        params: selectedMonth ? { month: selectedMonth } : {}
      });
      setGraphData(response.data);
    } catch (error) {
      console.error('Error fetching graph data:', error);
    } finally {
      setLoadingGraph(false);
    }
  };

  const formatMonthDisplay = (monthStr) => {
    if (!monthStr) return t('last6Months');
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return date.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { month: 'long', year: 'numeric' });
  };

  const handleExportAppointments = async () => {
    if (!startDate || !endDate) {
      setError(t('selectDatesError'));
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError(t('dateOrderError'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.get('/api/reports/appointments', {
        params: { startDate, endDate },
        responseType: 'blob'
      });

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `appointments_${startDate}_to_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      if (err.response?.status === 404) {
        setError(t('noAppointmentsFoundPeriod'));
      } else {
        setError(t('exportError'));
        console.error('Export error:', err);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleExportPayments = async () => {
    if (!startDate || !endDate) {
      setError(t('selectDatesError'));
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError(t('dateOrderError'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await axios.get('/api/reports/payments', {
        params: { startDate, endDate },
        responseType: 'blob'
      });

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payments_${startDate}_to_${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      if (err.response?.status === 404) {
        setError(t('noPaymentsFoundPeriod'));
      } else {
        setError(t('exportErrorPayments'));
        console.error('Export error:', err);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text-primary dark:text-white mb-2">{t('reportsAnalytics')}</h1>
          <p className="text-text-muted dark:text-gray-400">{t('reportsDescription')}</p>
        </div>

        <MonthPicker
          value={selectedMonth}
          onChange={setSelectedMonth}
          placeholder={t('filterByMonth')}
        />
      </div>

      {/* Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Revenue Graph */}
        <div className="card p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-success-100 dark:bg-success-900/30 rounded-xl flex items-center justify-center text-success-600 dark:text-success-400">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary dark:text-white">{t('revenueOverview')}</h2>
              <p className="text-sm text-text-muted dark:text-gray-400">{formatMonthDisplay(selectedMonth)}</p>
            </div>
          </div>

          <div className="h-[300px] w-full">
            {loadingGraph ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={graphData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                  />
                  <Bar
                    dataKey="revenue"
                    name={`${t('revenue')} (MAD)`}
                    fill="#10B981"
                    radius={[4, 4, 0, 0]}
                    barSize={40}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Appointments Graph */}
        <div className="card p-6">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center text-primary-600 dark:text-primary-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary dark:text-white">{t('appointmentsTrend')}</h2>
              <p className="text-sm text-text-muted dark:text-gray-400">{formatMonthDisplay(selectedMonth)}</p>
            </div>
          </div>

          <div className="h-[300px] w-full">
            {loadingGraph ? (
              <div className="h-full flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={graphData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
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
                    name={t('appointments')}
                    stroke="#00A9A4"
                    fill="url(#colorAppointments)"
                    strokeWidth={3}
                  />
                  <defs>
                    <linearGradient id="colorAppointments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00A9A4" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#00A9A4" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Export Section */}
      <div className="card p-8">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 bg-secondary-100 dark:bg-secondary-900/30 rounded-xl flex items-center justify-center text-secondary-600 dark:text-secondary-400">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-text-primary dark:text-white">{t('exportData')}</h2>
            <p className="text-sm text-text-muted dark:text-gray-400">{t('exportDataDescription')}</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 text-danger-700 dark:text-danger-400 px-4 py-3 rounded-2xl flex items-center space-x-2">
            <Activity className="w-5 h-5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <label className="label-field">{t('startDate')} *</label>
            <DatePicker
              value={startDate}
              onChange={(value) => {
                setStartDate(value);
                setError('');
              }}
              placeholder={t('selectStartDate')}
            />
          </div>

          <div>
            <label className="label-field">{t('endDate')} *</label>
            <DatePicker
              value={endDate}
              onChange={(value) => {
                setEndDate(value);
                setError('');
              }}
              placeholder={t('selectEndDate')}
              minDate={startDate}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <button
            onClick={handleExportAppointments}
            disabled={loading || !startDate || !endDate}
            className="flex-1 btn-secondary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-5 h-5" />
            <span>{loading ? t('exporting') : t('exportAppointmentsCSV')}</span>
          </button>

          <button
            onClick={handleExportPayments}
            disabled={loading || !startDate || !endDate}
            className="flex-1 btn-primary flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-5 h-5" />
            <span>{loading ? t('exporting') : t('exportPaymentsCSV')}</span>
          </button>
        </div>

        <div className="mt-8 pt-8 border-t border-border dark:border-gray-700">
          <h3 className="text-sm font-bold text-text-primary dark:text-white mb-4">{t('exportInfoGuide')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm text-text-muted dark:text-gray-400">
            <div>
              <h4 className="font-semibold text-secondary-600 dark:text-secondary-400 mb-2">{t('appointmentsExport')}</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>{t('appointmentsExportDesc1')}</li>
                <li>{t('appointmentsExportDesc2')}</li>
                <li>{t('appointmentsExportDesc3')}</li>
                <li>{t('appointmentsExportDesc4')}</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-primary-600 dark:text-primary-400 mb-2">{t('paymentsExport')}</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>{t('paymentsExportDesc1')}</li>
                <li>{t('paymentsExportDesc2')}</li>
                <li>{t('paymentsExportDesc3')}</li>
                <li>{t('paymentsExportDesc4')}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reports;
