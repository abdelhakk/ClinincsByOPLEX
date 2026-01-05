import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Invoice from '../components/Invoice';

const Invoices = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [consultations, setConsultations] = useState([]);
  const [completedAppointments, setCompletedAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterPatient, setFilterPatient] = useState('');
  const [filterDoctor, setFilterDoctor] = useState('');
  const [showInvoice, setShowInvoice] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedConsultationId, setSelectedConsultationId] = useState(null);
  const [selectedConsultation, setSelectedConsultation] = useState(null);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [showPendingOnly, setShowPendingOnly] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_method: 'cash',
    other_method: '',
    notes: ''
  });
  const [paymentErrors, setPaymentErrors] = useState([]);
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Helper functions to check user roles (handles both old and new role formats)
  const isReceptionist = user?.role === 'receptionist' || user?.role === 'RECEPTIONIST';
  const isAdmin = user?.role === 'admin' || user?.role === 'SUPER_ADMIN' || user?.role === 'CLINIC_ADMIN';

  const fetchConsultations = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/consultations');
      setConsultations(response.data.consultations || []);
    } catch (error) {
      console.error('Error fetching consultations:', error);
      alert('Error loading invoices');
    } finally {
      setLoading(false);
    }
  };

  const fetchCompletedAppointments = async () => {
    try {
      const response = await axios.get('/api/appointments', { params: { status: 'completed' } });
      const appointments = response.data.appointments || [];

      // Get consultation IDs for these appointments
      const consultationIds = new Set(consultations.map(c => c.appointment_id));

      // Filter to show only appointments without consultations
      const pending = appointments.filter(apt => !consultationIds.has(apt.id));
      setCompletedAppointments(pending);
    } catch (error) {
      console.error('Error fetching completed appointments:', error);
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await axios.get('/api/patients', { params: { limit: 1000 } });
      setPatients(response.data.patients || []);
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axios.get('/api/doctors-list');
      setDoctors(response.data.doctors || []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchDoctors();
    fetchConsultations().then(() => {
      fetchCompletedAppointments();
    });
  }, []);

  useEffect(() => {
    if (consultations.length > 0) {
      fetchCompletedAppointments();
    }
  }, [consultations]);

  const filteredConsultations = consultations.filter((consultation) => {
    if (filterPatient) {
      const patientName = `${consultation.patient_first_name} ${consultation.patient_last_name}`.toLowerCase();
      if (!patientName.includes(filterPatient.toLowerCase())) {
        return false;
      }
    }
    if (filterDoctor) {
      if (!consultation.doctor_id || consultation.doctor_id.toString() !== filterDoctor) {
        return false;
      }
    }
    return true;
  });

  const handleOpenInvoice = (consultationId) => {
    setSelectedConsultationId(consultationId);
    setShowInvoice(true);
  };

  const handleOpenPaymentModal = (consultation) => {
    setSelectedConsultation(consultation);
    const remaining = parseFloat(consultation.price || 0) - parseFloat(consultation.total_paid || 0);
    setPaymentForm({
      amount: remaining > 0 ? remaining.toFixed(2) : '',
      payment_method: 'cash',
      other_method: '',
      notes: ''
    });
    setPaymentErrors([]);
    setShowPaymentModal(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setPaymentErrors([]);
    setSubmittingPayment(true);

    try {
      const paymentData = {
        consultation_id: selectedConsultation.id,
        amount: paymentForm.amount,
        payment_method: paymentForm.payment_method,
        notes: paymentForm.payment_method === 'other'
          ? `Other: ${paymentForm.other_method}${paymentForm.notes ? ` - ${paymentForm.notes}` : ''}`
          : paymentForm.notes
      };

      await axios.post('/api/payments', paymentData);
      setShowPaymentModal(false);
      setPaymentForm({ amount: '', payment_method: 'cash', other_method: '', notes: '' });
      setSelectedConsultation(null);
      fetchConsultations();
    } catch (error) {
      if (error.response?.data?.errors) {
        setPaymentErrors(error.response.data.errors);
      } else {
        setPaymentErrors([error.response?.data?.error || 'An error occurred']);
      }
    } finally {
      setSubmittingPayment(false);
    }
  };

  const formatCurrency = (amount) => {
    return parseFloat(amount || 0).toFixed(2);
  };

  const getPaymentStatus = (consultation) => {
    const totalPaid = parseFloat(consultation.total_paid || 0);
    const price = parseFloat(consultation.price || 0);
    const remaining = price - totalPaid;

    if (remaining <= 0) {
      return { status: 'paid', color: 'text-green-600', bg: 'bg-green-100' };
    } else if (totalPaid > 0) {
      return { status: 'partial', color: 'text-orange-600', bg: 'bg-orange-100' };
    } else {
      return { status: 'unpaid', color: 'text-red-600', bg: 'bg-red-100' };
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('invoicesAndBilling')}</h1>
          <p className="text-sm text-gray-600 mt-1">
            {consultations.length} {t('invoicesAvailable')}
            {completedAppointments.length > 0 && ` • ${completedAppointments.length} ${t('pendingConsultationsShort')}`}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('searchByPatient')}
          </label>
          <input
            type="text"
            placeholder={t('enterPatientName')}
            value={filterPatient}
            onChange={(e) => setFilterPatient(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('filterByDoctor')}
          </label>
          <select
            value={filterDoctor}
            onChange={(e) => setFilterDoctor(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">{t('allDoctors')}</option>
            {doctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialty}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pending Consultations Alert */}
      {completedAppointments.length > 0 && !showPendingOnly && (
        <div className="mb-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3 flex-1">
              <h3 className="text-sm font-medium text-yellow-800">
                {completedAppointments.length} {t('completedAppointmentsWaiting')}
              </h3>
              <div className="mt-2 text-sm text-yellow-700">
                <p>
                  {t('pendingConsultationsDescription')}
                </p>
                <button
                  onClick={() => setShowPendingOnly(true)}
                  className="mt-2 text-yellow-800 underline font-medium"
                >
                  {t('viewPendingAppointments')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pending Appointments List */}
      {showPendingOnly && completedAppointments.length > 0 && (
        <div className="mb-6 bg-white rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 bg-yellow-50 border-b border-yellow-200 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900">{t('pendingConsultations')}</h2>
            <button
              onClick={() => setShowPendingOnly(false)}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              {t('hide')}
            </button>
          </div>
          <div className="divide-y divide-gray-200">
            {completedAppointments.map((appointment) => (
              <div key={appointment.id} className="p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-medium text-gray-900">
                      {appointment.patient_first_name} {appointment.patient_last_name}
                    </div>
                    <div className="text-sm text-gray-500">
                      Dr. {appointment.doctor_first_name} {appointment.doctor_last_name} • {new Date(appointment.appointment_datetime).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="text-sm text-gray-500 italic">
                    {t('waitingForConsultation')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Consultations/Invoices List */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">{t('loading')}</div>
        ) : filteredConsultations.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {consultations.length === 0 ? (
              <div>
                <p className="mb-2">{t('noInvoicesFound')}</p>
                <p className="text-sm">
                  {completedAppointments.length > 0
                    ? `${completedAppointments.length} ${t('completedAppointmentsWaiting')}`
                    : t('consultationsNeeded')}
                </p>
              </div>
            ) : (
              t('noInvoicesMatch')
            )}
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('date')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('patient')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('doctor')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('totalAmount')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('paid')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('status')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('actions')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredConsultations.map((consultation) => {
                const paymentStatus = getPaymentStatus(consultation);
                const totalPaid = parseFloat(consultation.total_paid || 0);
                const price = parseFloat(consultation.price || 0);
                const remaining = price - totalPaid;

                return (
                  <tr key={consultation.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(consultation.appointment_datetime).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {consultation.patient_first_name} {consultation.patient_last_name}
                      </div>
                      <div className="text-sm text-gray-500">{consultation.patient_phone}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        Dr. {consultation.doctor_first_name} {consultation.doctor_last_name}
                      </div>
                      <div className="text-sm text-gray-500">{consultation.doctor_specialty}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      {formatCurrency(consultation.price)} MAD
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatCurrency(totalPaid)} MAD
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${paymentStatus.bg} ${paymentStatus.color}`}>
                        {t(paymentStatus.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        {remaining > 0 && (isReceptionist || isAdmin) && (
                          <button
                            onClick={() => handleOpenPaymentModal(consultation)}
                            className="text-blue-600 hover:text-blue-900 font-medium"
                          >
                            {t('addPayment')}
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenInvoice(consultation.id)}
                          className="text-green-600 hover:text-green-900 font-medium"
                        >
                          {t('viewInvoice')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Payment Modal */}
      {showPaymentModal && selectedConsultation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold mb-4">{t('addPayment')}</h3>

            {paymentErrors.length > 0 && (
              <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                <ul className="list-disc list-inside">
                  {paymentErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handlePaymentSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('amount')} (MAD) *
                  </label>
                  <input
                    type="number"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    step="0.01"
                    min="0.01"
                    max={parseFloat(selectedConsultation.price || 0) - parseFloat(selectedConsultation.total_paid || 0)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    {t('remaining')}: {(parseFloat(selectedConsultation.price || 0) - parseFloat(selectedConsultation.total_paid || 0)).toFixed(2)} MAD
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('paymentMethod')} *
                  </label>
                  <select
                    value={paymentForm.payment_method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value, other_method: '' })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  >
                    <option value="cash">{t('cash')}</option>
                    <option value="transfer">{t('transfer')}</option>
                    <option value="card">{t('card')}</option>
                    <option value="other">{t('other')}</option>
                  </select>
                </div>

                {paymentForm.payment_method === 'other' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t('specifyMethod')} *
                    </label>
                    <input
                      type="text"
                      value={paymentForm.other_method}
                      onChange={(e) => setPaymentForm({ ...paymentForm, other_method: e.target.value })}
                      placeholder={t('specifyMethodPlaceholder')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {t('notes')} {t('optional')}
                  </label>
                  <textarea
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    rows="3"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={paymentForm.payment_method === 'other' ? t('additionalNotes') : ''}
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false);
                    setPaymentForm({ amount: '', payment_method: 'cash', other_method: '', notes: '' });
                    setSelectedConsultation(null);
                    setPaymentErrors([]);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment || (paymentForm.payment_method === 'other' && !paymentForm.other_method.trim())}
                  className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingPayment ? t('processing') : t('addPayment')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {showInvoice && selectedConsultationId && (
        <Invoice
          consultationId={selectedConsultationId}
          onClose={() => {
            setShowInvoice(false);
            setSelectedConsultationId(null);
            fetchConsultations(); // Refresh to update payment status
          }}
        />
      )}
    </div>
  );
};

export default Invoices;

