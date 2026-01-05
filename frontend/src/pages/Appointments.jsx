import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import ConsultationModal from '../components/ConsultationModal';
import Invoice from '../components/Invoice';
import DatePicker from '../components/DatePicker';

const Appointments = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [appointments, setAppointments] = useState([]);
  const [consultations, setConsultations] = useState({}); // appointment_id -> consultation
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [selectedConsultationId, setSelectedConsultationId] = useState(null);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [filterDoctor, setFilterDoctor] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [formData, setFormData] = useState({
    doctor_id: '',
    patient_id: '',
    appointment_datetime: '',
    status: 'scheduled',
    notes: ''
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Helper function to check if user is a doctor (handles both old and new role formats)
  const isDoctor = user?.role === 'doctor' || user?.role === 'DOCTOR';
  // Helper function to check if user is an admin (handles all admin types)
  const isAdmin = user?.role === 'admin' || user?.role === 'SUPER_ADMIN' || user?.role === 'CLINIC_ADMIN';
  // Helper function to check if user is a receptionist
  const isReceptionist = user?.role === 'receptionist' || user?.role === 'RECEPTIONIST';

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filterDoctor) params.doctor_id = filterDoctor;
      if (filterDate) params.date = filterDate;

      const response = await axios.get('/api/appointments', { params });
      const apps = response.data.appointments;
      setAppointments(apps);

      // Fetch consultations for completed appointments
      const consultationsMap = {};
      await Promise.all(
        apps
          .filter(apt => apt.status === 'completed')
          .map(async (apt) => {
            try {
              const consultResponse = await axios.get(`/api/consultations/appointment/${apt.id}`);
              consultationsMap[apt.id] = consultResponse.data;
            } catch (error) {
              // Consultation doesn't exist yet - that's fine
            }
          })
      );
      setConsultations(consultationsMap);
    } catch (error) {
      console.error('Error fetching appointments:', error);
      alert('Error loading appointments');
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axios.get('/api/doctors-list');
      setDoctors(response.data.doctors);
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await axios.get('/api/patients', { params: { limit: 1000 } });
      setPatients(response.data.patients);
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  useEffect(() => {
    fetchDoctors();
    fetchPatients();
  }, []);

  useEffect(() => {
    fetchAppointments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterDoctor, filterDate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const resetForm = () => {
    setFormData({
      doctor_id: '',
      patient_id: '',
      appointment_datetime: '',
      status: 'scheduled',
      notes: ''
    });
    setEditingAppointment(null);
    setErrors([]);
  };

  const handleOpenModal = (appointment = null) => {
    if (appointment) {
      setEditingAppointment(appointment);
      // Format datetime for input (YYYY-MM-DDTHH:mm)
      const datetime = new Date(appointment.appointment_datetime);
      const formattedDatetime = datetime.toISOString().slice(0, 16);

      setFormData({
        doctor_id: appointment.doctor_id.toString(),
        patient_id: appointment.patient_id.toString(),
        appointment_datetime: formattedDatetime,
        status: appointment.status,
        notes: appointment.notes || ''
      });
    } else {
      resetForm();
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    resetForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setSubmitting(true);

    try {
      const dataToSend = {
        ...formData,
        doctor_id: parseInt(formData.doctor_id),
        patient_id: parseInt(formData.patient_id)
      };

      if (editingAppointment) {
        await axios.put(`/api/appointments/${editingAppointment.id}`, dataToSend);
      } else {
        await axios.post('/api/appointments', dataToSend);
      }
      handleCloseModal();
      fetchAppointments();
    } catch (error) {
      if (error.response?.data?.errors) {
        setErrors(error.response.data.errors);
      } else {
        setErrors([error.response?.data?.error || 'An error occurred']);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm(t('cancelAppointmentConfirm'))) {
      return;
    }

    try {
      await axios.patch(`/api/appointments/${id}/cancel`);
      fetchAppointments();
    } catch (error) {
      alert('Error cancelling appointment');
      console.error('Error cancelling appointment:', error);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('deleteAppointmentConfirm'))) {
      return;
    }

    try {
      await axios.delete(`/api/appointments/${id}`);
      fetchAppointments();
    } catch (error) {
      alert('Error deleting appointment');
      console.error('Error deleting appointment:', error);
    }
  };

  const handleOpenConsultation = (appointment) => {
    setSelectedAppointment(appointment);
    setShowConsultationModal(true);
  };

  const handleConsultationSaved = () => {
    fetchAppointments();
  };

  const handleOpenInvoice = (appointment) => {
    const consultation = consultations[appointment.id];
    if (consultation) {
      setSelectedConsultationId(consultation.id);
      setShowInvoice(true);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDateTime = (datetimeString) => {
    const date = new Date(datetimeString);
    return {
      date: date.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    };
  };

  // Group appointments by date
  const groupedAppointments = appointments.reduce((acc, apt) => {
    const date = new Date(apt.appointment_datetime).toDateString();
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(apt);
    return acc;
  }, {});

  const sortedDates = Object.keys(groupedAppointments).sort((a, b) => {
    return new Date(a) - new Date(b);
  });

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('appointments')}</h1>
        <button
          onClick={() => handleOpenModal()}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition-colors"
        >
          {t('scheduleAppointment')}
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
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

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('filterByDate')}
          </label>
          <DatePicker
            value={filterDate}
            onChange={setFilterDate}
            placeholder={t('selectDate')}
          />
        </div>
      </div>

      {/* Appointments List - Calendar Style */}
      <div className="space-y-6">
        {loading ? (
          <div className="p-8 text-center">{t('loading')}</div>
        ) : sortedDates.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
            {t('noAppointmentsToday')}
          </div>
        ) : (
          sortedDates.map((date) => (
            <div key={date} className="bg-white rounded-lg shadow overflow-hidden">
              <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">{date}</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {groupedAppointments[date].map((appointment) => {
                  const { date: formattedDate, time } = formatDateTime(appointment.appointment_datetime);
                  return (
                    <div key={appointment.id} className="p-6 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-4 mb-2">
                            <div className="text-2xl font-bold text-blue-600">{time}</div>
                            <div>
                              <div className="font-semibold text-gray-900">
                                Dr. {appointment.doctor_first_name} {appointment.doctor_last_name}
                              </div>
                              <div className="text-sm text-gray-500">{appointment.doctor_specialty}</div>
                            </div>
                          </div>
                          <div className="ml-16">
                            <div className="text-gray-700">
                              <span className="font-medium">{t('patient')}:</span> {appointment.patient_first_name} {appointment.patient_last_name}
                            </div>
                            <div className="text-sm text-gray-500 mt-1">
                              {t('phone')}: {appointment.patient_phone}
                            </div>
                            {appointment.notes && (
                              <div className="text-sm text-gray-600 mt-2 italic">
                                {t('notes')}: {appointment.notes}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="flex flex-col items-end space-y-2">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(appointment.status)}`}>
                              {t(appointment.status)}
                            </span>
                            {appointment.status === 'completed' && consultations[appointment.id] && (
                              <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded">
                                Consultation
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col space-y-2">
                            {appointment.status === 'scheduled' && (
                              <>
                                <div className="flex space-x-2">
                                  <button
                                    onClick={() => handleOpenModal(appointment)}
                                    className="text-blue-600 hover:text-blue-900 text-sm"
                                  >
                                    {t('edit')}
                                  </button>
                                  <button
                                    onClick={() => handleCancel(appointment.id)}
                                    className="text-orange-600 hover:text-orange-900 text-sm"
                                  >
                                    {t('cancel')}
                                  </button>
                                </div>
                                {(isDoctor || isAdmin) && (
                                  <button
                                    onClick={() => handleOpenConsultation(appointment)}
                                    className="text-purple-600 hover:text-purple-900 text-sm font-medium"
                                  >
                                    {t('addConsultation')}
                                  </button>
                                )}
                              </>
                            )}
                            {appointment.status === 'completed' && (
                              <>
                                {consultations[appointment.id] ? (
                                  <>
                                    {(isDoctor || isAdmin) && (
                                      <button
                                        onClick={() => handleOpenConsultation(appointment)}
                                        className="text-purple-600 hover:text-purple-900 text-sm"
                                      >
                                        {t('editConsultation')}
                                      </button>
                                    )}
                                    {(isReceptionist || isAdmin) && (
                                      <button
                                        onClick={() => handleOpenInvoice(appointment)}
                                        className="text-green-600 hover:text-green-900 text-sm font-medium"
                                      >
                                        {t('viewInvoice')}
                                      </button>
                                    )}
                                  </>
                                ) : (
                                  (isDoctor || isAdmin) && (
                                    <button
                                      onClick={() => handleOpenConsultation(appointment)}
                                      className="text-purple-600 hover:text-purple-900 text-sm font-medium"
                                    >
                                      {t('addConsultation')}
                                    </button>
                                  )
                                )}
                              </>
                            )}
                            {appointment.status !== 'scheduled' && appointment.status !== 'completed' && (
                              <button
                                onClick={() => handleOpenModal(appointment)}
                                className="text-blue-600 hover:text-blue-900 text-sm"
                              >
                                {t('view')}
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(appointment.id)}
                              className="text-red-600 hover:text-red-900 text-sm"
                            >
                              {t('delete')}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="bg-white rounded-lg p-8 w-full max-w-3xl shadow-xl relative">
              <h2 className="text-2xl font-bold mb-6 text-gray-900">
                {editingAppointment ? t('updateAppointment') : t('scheduleAppointment')}
              </h2>

              {errors.length > 0 && (
                <div className="mb-6 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg">
                  <ul className="list-disc list-inside">
                    {errors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      {t('doctor')} *
                    </label>
                    <select
                      name="doctor_id"
                      value={formData.doctor_id}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      required
                      disabled={!!editingAppointment}
                    >
                      <option value="">{t('selectDoctor')}</option>
                      {doctors.map((doctor) => (
                        <option key={doctor.id} value={doctor.id}>
                          Dr. {doctor.first_name} {doctor.last_name} - {doctor.specialty}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      {t('patient')} *
                    </label>
                    <select
                      name="patient_id"
                      value={formData.patient_id}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      required
                      disabled={!!editingAppointment}
                    >
                      <option value="">{t('selectPatient')}</option>
                      {patients.map((patient) => (
                        <option key={patient.id} value={patient.id}>
                          {patient.first_name} {patient.last_name} ({patient.phone})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-1 md:col-span-2 relative z-10">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      {t('dateTime')} *
                    </label>
                    <DatePicker
                      value={formData.appointment_datetime}
                      onChange={(value) => setFormData(prev => ({ ...prev, appointment_datetime: value }))}
                      placeholder={t('selectDate')}
                      showTime={true}
                    />
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      {t('status')} *
                    </label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      required
                    >
                      <option value="scheduled">{t('scheduled')}</option>
                      <option value="completed">{t('completed')}</option>
                      <option value="cancelled">{t('cancelled')}</option>
                    </select>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      {t('notes')}
                    </label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      rows="4"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Add any additional notes..."
                    />
                  </div>
                </div>

                <div className="mt-8 flex justify-end space-x-4 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 font-medium transition-colors"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm transition-colors"
                  >
                    {submitting ? t('saving') : editingAppointment ? t('updateAppointment') : t('scheduleAppointment')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Consultation Modal */}
      {showConsultationModal && selectedAppointment && (
        <ConsultationModal
          appointment={selectedAppointment}
          onClose={() => {
            setShowConsultationModal(false);
            setSelectedAppointment(null);
          }}
          onSave={handleConsultationSaved}
        />
      )}

      {/* Invoice Modal */}
      {showInvoice && selectedConsultationId && (
        <Invoice
          consultationId={selectedConsultationId}
          onClose={() => {
            setShowInvoice(false);
            setSelectedConsultationId(null);
            fetchAppointments(); // Refresh to update payment status
          }}
        />
      )}
    </div>
  );
};

export default Appointments;

