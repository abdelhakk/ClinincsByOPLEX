import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Doctors = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [doctors, setDoctors] = useState([]);
  const [users, setUsers] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingClinics, setLoadingClinics] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    specialty: '',
    user_id: '',
    clinic_id: '',
    create_user_account: false,
    username: '',
    user_password: ''
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [customSpecialty, setCustomSpecialty] = useState('');

  // Common specialties in Morocco
  const specialties = [
    'General Medicine',
    'Cardiology',
    'Dermatology',
    'Endocrinology',
    'Gastroenterology',
    'Neurology',
    'Oncology',
    'Ophthalmology',
    'Orthopedics',
    'Pediatrics',
    'Psychiatry',
    'Pulmonology',
    'Rheumatology',
    'Urology',
    'Dentistry',
    'Oral Surgery',
    'Orthodontics',
    'Periodontics',
    'Endodontics',
    'Prosthodontics',
    'Other'
  ];

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/doctors');
      setDoctors(response.data.doctors);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      if (error.response?.status === 403) {
        alert(t('accessDenied'));
      } else {
        alert(t('errorLoadingDoctors'));
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      setLoadingUsers(true);
      const response = await axios.get('/api/users');
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error fetching users:', error);
      // Silently fail - user linking is optional
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchClinics = async () => {
    // Only fetch clinics for SUPER_ADMIN
    if (user?.role === 'SUPER_ADMIN' || user?.role === 'admin') {
      try {
        setLoadingClinics(true);
        const response = await axios.get('/api/clinics');
        setClinics(response.data.clinics);
      } catch (error) {
        console.error('Error fetching clinics:', error);
        // Silently fail
      } finally {
        setLoadingClinics(false);
      }
    }
  };

  useEffect(() => {
    fetchDoctors();
    fetchUsers();
    fetchClinics();
  }, [user]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const resetForm = () => {
    setFormData({
      first_name: '',
      last_name: '',
      phone: '',
      email: '',
      specialty: '',
      user_id: '',
      clinic_id: user?.clinic_id || '',
      create_user_account: false,
      username: '',
      user_password: ''
    });
    setEditingDoctor(null);
    setErrors([]);
    setCustomSpecialty('');
  };

  const handleOpenModal = (doctor = null) => {
    if (doctor) {
      setEditingDoctor(doctor);

      const isCustomSpecialty = !specialties.includes(doctor.specialty);
      setCustomSpecialty(isCustomSpecialty ? doctor.specialty : '');

      setFormData({
        first_name: doctor.first_name,
        last_name: doctor.last_name,
        phone: doctor.phone,
        email: doctor.email || '',
        specialty: isCustomSpecialty ? 'Other' : doctor.specialty,
        user_id: doctor.user_id || '',
        clinic_id: doctor.clinic_id || '',
        create_user_account: false,
        username: '',
        user_password: ''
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
      const finalSpecialty = formData.specialty === 'Other' ? customSpecialty : formData.specialty;

      if (!finalSpecialty || finalSpecialty.trim() === '') {
        setErrors([t('specialtyRequired')]);
        setSubmitting(false);
        return;
      }

      const dataToSend = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        phone: formData.phone,
        email: formData.email,
        specialty: finalSpecialty,
        user_id: formData.create_user_account ? null : (formData.user_id || null),
        clinic_id: (user?.role === 'SUPER_ADMIN' || user?.role === 'admin') ? (formData.clinic_id || null) : undefined,
        create_user_account: formData.create_user_account,
        username: formData.create_user_account ? formData.username : undefined,
        user_password: formData.create_user_account ? formData.user_password : undefined
      };

      if (editingDoctor) {
        await axios.put(`/api/doctors/${editingDoctor.id}`, dataToSend);
      } else {
        await axios.post('/api/doctors', dataToSend);
      }
      handleCloseModal();
      fetchDoctors();
    } catch (error) {
      if (error.response?.data?.errors) {
        setErrors(error.response.data.errors);
      } else {
        setErrors([error.response?.data?.error || t('error')]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('confirmDeleteDoctor'))) {
      return;
    }

    try {
      await axios.delete(`/api/doctors/${id}`);
      fetchDoctors();
    } catch (error) {
      alert(t('errorDeletingDoctor'));
      console.error('Error deleting doctor:', error);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">{t('doctors')}</h1>
        <button
          onClick={() => handleOpenModal()}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition-colors"
        >
          {t('addDoctor')}
        </button>
      </div>

      {/* Doctors Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">{t('loading')}</div>
        ) : doctors.length === 0 ? (
          <div className="p-8 text-center text-gray-500">{t('noDoctorsFound')}</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('name')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('specialty')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('phone')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('email')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('linkedUser')}
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  {t('actions')}
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {doctors.map((doctor) => (
                <tr key={doctor.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {doctor.first_name} {doctor.last_name}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
                      {doctor.specialty}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {doctor.phone}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {doctor.email || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {doctor.username ? (
                      <span className="text-blue-600">{doctor.username}</span>
                    ) : (
                      <span className="text-gray-400">{t('notLinked')}</span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleOpenModal(doctor)}
                      className="text-blue-600 hover:text-blue-900 mr-4"
                    >
                      {t('edit')}
                    </button>
                    <button
                      onClick={() => handleDelete(doctor.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      {t('delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title={editingDoctor ? t('editDoctor') : t('addDoctor')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('firstName')} *
              </label>
              <input
                type="text"
                name="first_name"
                value={formData.first_name}
                onChange={handleInputChange}
                className="input-field"
                required
                placeholder={t('enterFirstName')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('lastName')} *
              </label>
              <input
                type="text"
                name="last_name"
                value={formData.last_name}
                onChange={handleInputChange}
                className="input-field"
                required
                placeholder={t('enterLastName')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('phone')} *
              </label>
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
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('email')}
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                className="input-field"
                placeholder={t('enterEmail')}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('specialty')} *
              </label>
              <select
                name="specialty"
                value={formData.specialty}
                onChange={handleInputChange}
                className="input-field"
                required
              >
                <option value="">{t('selectSpecialty')}</option>
                {specialties.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>

            {formData.specialty === 'Other' && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                  {t('specifySpecialty')} *
                </label>
                <input
                  type="text"
                  value={customSpecialty}
                  onChange={(e) => setCustomSpecialty(e.target.value)}
                  className="input-field"
                  required
                  placeholder={t('enterSpecialty')}
                />
              </div>
            )}

            {(user?.role === 'SUPER_ADMIN' || user?.role === 'admin') && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                  {t('clinic')} *
                </label>
                <select
                  name="clinic_id"
                  value={formData.clinic_id}
                  onChange={handleInputChange}
                  className="input-field"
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
                <p className="mt-1 text-sm text-text-muted dark:text-gray-400">
                  {t('selectClinicDescription')}
                </p>
              </div>
            )}

            {!editingDoctor && (
              <>
                <div className="md:col-span-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="create_user_account"
                      checked={formData.create_user_account}
                      onChange={(e) => setFormData(prev => ({ ...prev, create_user_account: e.target.checked, user_id: e.target.checked ? '' : prev.user_id }))}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 dark:focus:ring-primary-400"
                    />
                    <span className="text-sm font-medium text-text-primary dark:text-white">
                      {t('createUserAccount')}
                    </span>
                  </label>
                  <p className="mt-1 text-sm text-text-muted dark:text-gray-400 ml-6">
                    {t('createUserAccountDescription')}
                  </p>
                </div>

                {formData.create_user_account && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                        {t('username')} *
                      </label>
                      <input
                        type="text"
                        name="username"
                        value={formData.username}
                        onChange={handleInputChange}
                        className="input-field"
                        required={formData.create_user_account}
                        placeholder={t('enterUsername')}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                        {t('password')} *
                      </label>
                      <input
                        type="password"
                        name="user_password"
                        value={formData.user_password}
                        onChange={handleInputChange}
                        className="input-field"
                        required={formData.create_user_account}
                        placeholder={t('enterPassword')}
                        minLength={6}
                      />
                    </div>
                  </>
                )}

                {!formData.create_user_account && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                      {t('linkUserAccount')}
                    </label>
                    <select
                      name="user_id"
                      value={formData.user_id}
                      onChange={handleInputChange}
                      className="input-field"
                    >
                      <option value="">{t('noUserAccount')}</option>
                      {users.map((userItem) => (
                        <option key={userItem.id} value={userItem.id}>
                          {userItem.username} ({userItem.email}) - {userItem.role}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-sm text-text-muted dark:text-gray-400">
                      {t('linkUserAccountDescription')}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {errors.length > 0 && (
            <div className="bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 rounded-2xl p-4">
              <ul className="list-disc list-inside space-y-1">
                {errors.map((error, index) => (
                  <li key={index} className="text-danger-600 dark:text-danger-400 text-sm">{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex justify-end space-x-3 pt-4">
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleCloseModal}
              className="btn-secondary"
              disabled={submitting}
            >
              {t('cancel')}
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="btn-primary"
              disabled={submitting}
            >
              {submitting ? t('saving') : editingDoctor ? t('updateDoctor') : t('createDoctor')}
            </motion.button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Doctors;

