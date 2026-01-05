import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import DatePicker from '../components/DatePicker';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Patients = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [patients, setPatients] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingClinics, setLoadingClinics] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 10 });
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [formData, setFormData] = useState({
    cin: '',
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    date_of_birth: '',
    address: '',
    cnss_number: '',
    amo_number: '',
    insurance_type: '',
    clinic_id: user?.clinic_id || ''
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/patients', {
        params: { search, page, limit: 10 }
      });
      setPatients(response.data.patients);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error('Error fetching patients:', error);
      alert('Error loading patients');
    } finally {
      setLoading(false);
    }
  };

  const fetchClinics = async () => {
    // Only fetch clinics for SUPER_ADMIN or admins
    if (user?.role?.toUpperCase() === 'SUPER_ADMIN' || user?.role?.toUpperCase() === 'ADMIN' || user?.role?.toUpperCase() === 'CLINIC_ADMIN') {
      try {
        setLoadingClinics(true);
        const response = await axios.get('/api/clinics');
        setClinics(response.data.clinics);
      } catch (error) {
        console.error('Error fetching clinics:', error);
      } finally {
        setLoadingClinics(false);
      }
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchClinics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, user]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (page === 1) {
        fetchPatients();
      } else {
        setPage(1);
      }
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({
      cin: '',
      first_name: '',
      last_name: '',
      phone: '',
      email: '',
      date_of_birth: '',
      address: '',
      cnss_number: '',
      amo_number: '',
      insurance_type: '',
      clinic_id: user?.clinic_id || ''
    });
    setEditingPatient(null);
    setErrors([]);
  };

  const handleOpenModal = (patient = null) => {
    if (patient) {
      setEditingPatient(patient);
      setFormData({
        cin: patient.cin,
        first_name: patient.first_name,
        last_name: patient.last_name,
        phone: patient.phone,
        email: patient.email || '',
        date_of_birth: patient.date_of_birth || '',
        address: patient.address || '',
        cnss_number: patient.cnss_number || '',
        amo_number: patient.amo_number || '',
        insurance_type: patient.insurance_type || '',
        clinic_id: patient.clinic_id || ''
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
      if (editingPatient) {
        await axios.put(`/api/patients/${editingPatient.id}`, formData);
      } else {
        await axios.post('/api/patients', formData);
      }
      handleCloseModal();
      fetchPatients();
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

  const handleDelete = async (id) => {
    if (!window.confirm(t('deletePatientConfirm'))) return;
    try {
      await axios.delete(`/api/patients/${id}`);
      fetchPatients();
    } catch (error) {
      alert('Error deleting patient');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text-primary dark:text-white">{t('patients')}</h1>
          <p className="text-text-muted dark:text-gray-400 mt-1">
            {t('patientsDescription')}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleOpenModal()}
          className="btn-primary flex items-center justify-center space-x-2 shadow-lg shadow-primary-500/20"
        >
          <span>{t('addNewPatient')}</span>
        </motion.button>
      </div>

      {/* Filters and Search */}
      <div className="bg-surface dark:bg-gray-800 p-4 rounded-3xl shadow-soft border border-border dark:border-gray-700 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <input
            type="text"
            placeholder={t('searchPatientsPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field px-4"
          />
        </div>
      </div>

      {/* Patients List */}
      <div className="bg-surface dark:bg-gray-800 rounded-3xl shadow-soft border border-border dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="animate-spin w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-text-muted">{t('loading')}</p>
          </div>
        ) : patients.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-5xl mb-4 text-text-muted/30">👥</div>
            <h3 className="text-lg font-medium text-text-primary dark:text-white">{t('noPatientsFound')}</h3>
            <p className="text-text-muted">{t('tryAdjustingSearch')}</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border dark:divide-gray-700">
                <thead className="bg-gray-50/50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-bold text-text-muted uppercase tracking-wider">{t('patient')}</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-text-muted uppercase tracking-wider">{t('contact')}</th>
                    <th className="px-6 py-4 text-left text-xs font-bold text-text-muted uppercase tracking-wider">{t('cin')}</th>
                    {(user?.role?.toUpperCase() === 'SUPER_ADMIN' || user?.role?.toUpperCase() === 'ADMIN') && (
                      <th className="px-6 py-4 text-left text-xs font-bold text-text-muted uppercase tracking-wider">{t('clinic')}</th>
                    )}
                    <th className="px-6 py-4 text-right text-xs font-bold text-text-muted uppercase tracking-wider">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border dark:divide-gray-700">
                  {patients.map((patient) => (
                    <motion.tr
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      key={patient.id}
                      className="hover:bg-gray-50/50 dark:hover:bg-gray-900/50 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center font-bold">
                            {patient.first_name[0]}{patient.last_name[0]}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-text-primary dark:text-white">
                              {patient.first_name} {patient.last_name}
                            </div>
                            <div className="text-xs text-text-muted">{patient.date_of_birth || t('none')}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-text-primary dark:text-white">{patient.phone}</div>
                        <div className="text-xs text-text-muted">{patient.email || t('none')}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-3 py-1 bg-gray-100 dark:bg-gray-900 text-text-primary dark:text-white rounded-lg text-xs font-bold tracking-wider">
                          {patient.cin}
                        </span>
                      </td>
                      {(user?.role?.toUpperCase() === 'SUPER_ADMIN' || user?.role?.toUpperCase() === 'ADMIN') && (
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-text-muted italic">{patient.clinic_name || 'N/A'}</span>
                        </td>
                      )}
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={() => handleOpenModal(patient)}
                            className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-xl transition-colors"
                          >
                            {t('edit')}
                          </button>
                          <button
                            onClick={() => handleDelete(patient.id)}
                            className="p-2 text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-900/20 rounded-xl transition-colors"
                          >
                            {t('delete')}
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-border dark:border-gray-700 flex items-center justify-between">
                <p className="text-sm text-text-muted">
                  {t('showingPage')} {page} {t('of')} {pagination.totalPages}
                </p>
                <div className="flex space-x-2">
                  <button
                    disabled={page === 1}
                    onClick={() => setPage(p => p - 1)}
                    className="btn-ghost py-1 px-3 text-sm disabled:opacity-50"
                  >
                    {t('previous')}
                  </button>
                  <button
                    disabled={page === pagination.totalPages}
                    onClick={() => setPage(p => p + 1)}
                    className="btn-ghost py-1 px-3 text-sm disabled:opacity-50"
                  >
                    {t('next')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title={editingPatient ? t('editPatient') : t('addNewPatient')}
        size="md"
      >
        {errors.length > 0 && (
          <div className="mb-6 bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 text-danger-700 dark:text-danger-400 px-4 py-3 rounded-2xl">
            <ul className="list-disc list-inside space-y-1">
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Clinic selection for admins */}
          {(user?.role?.toUpperCase() === 'SUPER_ADMIN' ||
            user?.role?.toUpperCase() === 'ADMIN' ||
            user?.role?.toUpperCase() === 'CLINIC_ADMIN') && (
              <div className="pb-4 mb-4 border-b border-border dark:border-gray-700">
                <label className="label-field font-bold text-primary-600 dark:text-primary-400">{t('targetClinic')} *</label>
                <select
                  name="clinic_id"
                  value={formData.clinic_id}
                  onChange={handleInputChange}
                  className="input-field border-primary-200 dark:border-primary-800 focus:ring-primary-500"
                  required
                  disabled={loadingClinics}
                >
                  <option value="">{t('selectClinic')}</option>
                  {clinics.map((clinic) => (
                    <option key={clinic.id} value={clinic.id}>
                      {clinic.name}
                    </option>
                  ))}
                </select>
                {loadingClinics && <span className="text-xs text-text-muted">{t('loading')}</span>}
              </div>
            )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="label-field">{t('cin')} *</label>
              <input
                type="text"
                name="cin"
                value={formData.cin}
                onChange={handleInputChange}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label-field">{t('phone')} *</label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="+212XXXXXXXXX or 0XXXXXXXXX"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label-field">{t('firstName')} *</label>
              <input
                type="text"
                name="first_name"
                value={formData.first_name}
                onChange={handleInputChange}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label-field">{t('lastName')} *</label>
              <input
                type="text"
                name="last_name"
                value={formData.last_name}
                onChange={handleInputChange}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="label-field">{t('email')}</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">{t('dateOfBirth')}</label>
              <DatePicker
                value={formData.date_of_birth}
                onChange={(value) => setFormData(prev => ({ ...prev, date_of_birth: value }))}
                placeholder={t('selectDate')}
                maxDate={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>

          {/* Insurance Information Section */}
          <div className="pt-4 border-t border-border dark:border-gray-700">
            <h3 className="text-sm font-semibold text-text-primary dark:text-white mb-4">
              {t('insuranceInfo')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className={formData.insurance_type ? '' : 'md:col-span-2'}>
                <label className="label-field">{t('insuranceType')}</label>
                <select
                  name="insurance_type"
                  value={formData.insurance_type}
                  onChange={handleInputChange}
                  className="input-field"
                >
                  <option value="">{t('none')} / Self-Pay</option>
                  <option value="CNSS">CNSS (Caisse Nationale de Sécurité Sociale)</option>
                  <option value="CNOPS">CNOPS (Caisse Nationale des Organismes de Prévoyance Sociale)</option>
                  <option value="AMO">AMO (Assurance Maladie Obligatoire)</option>
                  <option value="RAMED">RAMED (Régime d'Assistance Médicale)</option>
                  <option value="PRIVATE">Private Insurance</option>
                </select>
              </div>

              {/* Show CNSS Number only for CNSS or CNOPS */}
              {(formData.insurance_type === 'CNSS' || formData.insurance_type === 'CNOPS') && (
                <div>
                  <label className="label-field">{t('cnssNumber')} *</label>
                  <input
                    type="text"
                    name="cnss_number"
                    value={formData.cnss_number}
                    onChange={handleInputChange}
                    placeholder="e.g., 123456789"
                    className="input-field"
                  />
                </div>
              )}

              {/* Show AMO Number only for AMO */}
              {formData.insurance_type === 'AMO' && (
                <div>
                  <label className="label-field">{t('amoNumber')} *</label>
                  <input
                    type="text"
                    name="amo_number"
                    value={formData.amo_number}
                    onChange={handleInputChange}
                    placeholder="e.g., 123456789"
                    className="input-field"
                  />
                </div>
              )}

              {/* Show RAMED Number only for RAMED */}
              {formData.insurance_type === 'RAMED' && (
                <div>
                  <label className="label-field">{t('ramedNumber')} *</label>
                  <input
                    type="text"
                    name="cnss_number"
                    value={formData.cnss_number}
                    onChange={handleInputChange}
                    placeholder="e.g., 123456789"
                    className="input-field"
                  />
                </div>
              )}

              {/* Show Insurance Provider for Private */}
              {formData.insurance_type === 'PRIVATE' && (
                <div>
                  <label className="label-field">{t('insuranceProvider')} *</label>
                  <input
                    type="text"
                    name="cnss_number"
                    value={formData.cnss_number}
                    onChange={handleInputChange}
                    placeholder="e.g., Saham, AXA, RMA"
                    className="input-field"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-border dark:border-gray-700">
            <label className="label-field">{t('address')}</label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleInputChange}
              className="input-field min-h-[100px]"
              placeholder="Enter full address"
            />
          </div>

          <div className="mt-8 flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={handleCloseModal}
              className="btn-ghost"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? t('saving') : editingPatient ? t('updatePatient') : t('createPatient')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Patients;
