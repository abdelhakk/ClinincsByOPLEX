import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Clinics = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingClinic, setEditingClinic] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    email: '',
    logo: null
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchClinics = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/clinics');
      setClinics(response.data.clinics);
    } catch (error) {
      console.error('Error fetching clinics:', error);
      alert(t('errorLoadingClinics'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClinics();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFormData(prev => ({ ...prev, logo: e.target.files[0] }));
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      address: '',
      phone: '',
      email: '',
      logo: null
    });
    setEditingClinic(null);
    setErrors([]);
  };

  const handleOpenModal = (clinic = null) => {
    if (clinic) {
      setEditingClinic(clinic);
      setFormData({
        name: clinic.name,
        address: clinic.address || '',
        phone: clinic.phone || '',
        email: clinic.email || '',
        logo: null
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
      const dataToSend = new FormData();
      dataToSend.append('name', formData.name);
      dataToSend.append('address', formData.address);
      dataToSend.append('phone', formData.phone);
      dataToSend.append('email', formData.email);

      if (formData.logo) {
        dataToSend.append('logo', formData.logo);
      }

      if (editingClinic) {
        await axios.put(`/api/clinics/${editingClinic.id}`, dataToSend, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await axios.post('/api/clinics', dataToSend, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }
      handleCloseModal();
      fetchClinics();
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
    if (!window.confirm(t('confirmDeleteClinic'))) {
      return;
    }

    try {
      await axios.delete(`/api/clinics/${id}`);
      fetchClinics();
    } catch (error) {
      console.error('Error deleting clinic:', error);
      alert(t('errorDeletingClinic'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-text-muted dark:text-gray-400">{t('loading')}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text-primary dark:text-white">{t('clinicsManagement')}</h1>
          <p className="text-text-muted dark:text-gray-400 mt-1">
            {t('manageClinicsDescription')}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleOpenModal()}
          className="btn-primary flex items-center space-x-2"
        >
          <span>➕</span>
          <span>{t('addClinic')}</span>
        </motion.button>
      </div>

      {/* Clinics List */}
      <div className="card overflow-hidden">
        {clinics.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">🏥</div>
            <h3 className="text-xl font-semibold text-text-primary dark:text-white mb-2">{t('noClinicsFound')}</h3>
            <p className="text-text-muted dark:text-gray-400 mb-6">{t('getStartedClinic')}</p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleOpenModal()}
              className="btn-primary"
            >
              {t('addClinic')}
            </motion.button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('clinic')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('address')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('phoneAndEmail')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('created')}
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {clinics.map((clinic) => (
                  <motion.tr
                    key={clinic.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-300 font-bold overflow-hidden shadow-sm">
                          {clinic.logo ? (
                            <img src={clinic.logo} alt={clinic.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xl">🏥</span>
                          )}
                        </div>
                        <div className="font-semibold text-text-primary dark:text-white">{clinic.name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-text-muted dark:text-gray-400">{clinic.address || '-'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400">{clinic.phone || '-'}</div>
                      <div className="text-xs text-text-muted dark:text-gray-500">{clinic.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400 text-sm">
                        {new Date(clinic.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleOpenModal(clinic)}
                          className="text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300"
                        >
                          ✏️ {t('edit')}
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleDelete(clinic.id)}
                          className="text-danger-600 dark:text-danger-400 hover:text-danger-800 dark:hover:text-danger-300"
                        >
                          🗑️ {t('delete')}
                        </motion.button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title={editingClinic ? t('editClinic') : t('addClinic')}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errors.length > 0 && (
            <div className="bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 rounded-2xl p-4">
              <ul className="list-disc list-inside space-y-1">
                {errors.map((error, index) => (
                  <li key={index} className="text-danger-600 dark:text-danger-400 text-sm">{error}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('clinicLogo')}
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="block w-full text-sm text-gray-500
                file:mr-4 file:py-2 file:px-4
                file:rounded-full file:border-0
                file:text-sm file:font-semibold
                file:bg-primary-50 file:text-primary-700
                hover:file:bg-primary-100
                dark:file:bg-primary-900/20 dark:file:text-primary-300
              "
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('clinicName')} *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              className="input-field"
              required
              placeholder={t('enterClinicName')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('address')}
            </label>
            <textarea
              name="address"
              value={formData.address}
              onChange={handleInputChange}
              className="input-field"
              rows="3"
              placeholder={t('enterClinicAddress')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('phone')}
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleInputChange}
              className="input-field"
              placeholder={t('enterClinicPhone')}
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
              placeholder={t('enterClinicEmail')}
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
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
              {submitting ? t('saving') : editingClinic ? t('updateClinic') : t('createClinic')}
            </motion.button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Clinics;

