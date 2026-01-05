import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Receptionists = () => {
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const [receptionists, setReceptionists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingReceptionist, setEditingReceptionist] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    clinic_id: currentUser?.clinic_id || ''
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchReceptionists = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/users');
      // Filter to only show RECEPTIONIST users
      const receptionistUsers = response.data.users.filter(
        user => user.role === 'RECEPTIONIST' || user.role === 'receptionist'
      );
      setReceptionists(receptionistUsers);
    } catch (error) {
      console.error('Error fetching receptionists:', error);
      alert(t('errorLoadingReceptionists'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceptionists();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      password: '',
      clinic_id: currentUser?.clinic_id || ''
    });
    setEditingReceptionist(null);
    setErrors([]);
  };

  const handleOpenModal = (receptionist = null) => {
    if (receptionist) {
      setEditingReceptionist(receptionist);
      setFormData({
        username: receptionist.username,
        email: receptionist.email,
        password: '',
        clinic_id: receptionist.clinic_id || currentUser?.clinic_id || ''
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
        username: formData.username,
        email: formData.email,
        role: 'RECEPTIONIST',
        // clinic_id is automatically set by backend based on doctor's clinic
      };

      // Only include password for new receptionists or if explicitly provided
      if (!editingReceptionist || formData.password) {
        dataToSend.password = formData.password;
      }

      if (editingReceptionist) {
        await axios.put(`/api/users/${editingReceptionist.id}`, dataToSend);
      } else {
        await axios.post('/api/users', dataToSend);
      }
      handleCloseModal();
      fetchReceptionists();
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
    if (!window.confirm(t('confirmDeleteReceptionist'))) {
      return;
    }

    try {
      await axios.delete(`/api/users/${id}`);
      fetchReceptionists();
    } catch (error) {
      console.error('Error deleting receptionist:', error);
      alert(t('errorDeletingReceptionist'));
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
          <h1 className="text-3xl font-bold text-text-primary dark:text-white">{t('receptionists')}</h1>
          <p className="text-text-muted dark:text-gray-400 mt-1">
            {t('manageReceptionistsDescription')}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleOpenModal()}
          className="btn-primary flex items-center space-x-2"
        >
          <span>➕</span>
          <span>{t('addReceptionist')}</span>
        </motion.button>
      </div>

      {/* Receptionists List */}
      <div className="card overflow-hidden">
        {receptionists.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">👥</div>
            <h3 className="text-xl font-semibold text-text-primary dark:text-white mb-2">{t('noReceptionistsFound')}</h3>
            <p className="text-text-muted dark:text-gray-400 mb-6">{t('getStartedReceptionist')}</p>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleOpenModal()}
              className="btn-primary"
            >
              {t('addReceptionist')}
            </motion.button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('username')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('email')}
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
                {receptionists.map((receptionist) => (
                  <motion.tr
                    key={receptionist.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-semibold text-text-primary dark:text-white">{receptionist.username}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400">{receptionist.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400 text-sm">
                        {new Date(receptionist.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end space-x-2">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleOpenModal(receptionist)}
                          className="text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300"
                        >
                          ✏️ {t('edit')}
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleDelete(receptionist.id)}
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
        title={editingReceptionist ? t('editReceptionist') : t('addReceptionist')}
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

          <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-2xl p-4">
            <p className="text-sm text-primary-700 dark:text-primary-300">
              {t('receptionistAutoAssign')} ({currentUser?.clinic?.name || t('yourClinic')}).
            </p>
          </div>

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
              required
              placeholder={t('enterUsername')}
              disabled={!!editingReceptionist}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('email')} *
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              className="input-field"
              required
              placeholder={t('enterEmail')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {editingReceptionist ? t('newPasswordOptional') : t('password')} *
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              className="input-field"
              required={!editingReceptionist}
              placeholder={editingReceptionist ? t('enterNewPasswordOptional') : t('enterPassword')}
              minLength={editingReceptionist ? 0 : 6}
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
              {submitting ? t('saving') : editingReceptionist ? t('updateReceptionist') : t('createReceptionist')}
            </motion.button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Receptionists;
