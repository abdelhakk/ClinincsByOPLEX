import { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const Users = () => {
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingClinics, setLoadingClinics] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'RECEPTIONIST',
    clinic_id: '',
    photo: null
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN' || currentUser?.role === 'admin';
  const isClinicAdmin = currentUser?.role === 'CLINIC_ADMIN';
  const isDoctor = currentUser?.role === 'DOCTOR' || currentUser?.role === 'doctor';

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/users');
      setUsers(response.data.users);
    } catch (error) {
      console.error('Error fetching users:', error);
      alert(t('errorLoadingUsers'));
    } finally {
      setLoading(false);
    }
  };

  const fetchClinics = async () => {
    if (isSuperAdmin) {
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
    fetchUsers();
    fetchClinics();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFormData(prev => ({ ...prev, photo: e.target.files[0] }));
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      password: '',
      role: isDoctor ? 'RECEPTIONIST' : 'RECEPTIONIST',
      clinic_id: isDoctor ? currentUser?.clinic_id || '' : (currentUser?.clinic_id || ''),
      photo: null
    });
    setEditingUser(null);
    setErrors([]);
  };

  const handleOpenModal = (userToEdit = null) => {
    if (userToEdit) {
      setEditingUser(userToEdit);
      setFormData({
        username: userToEdit.username,
        email: userToEdit.email,
        password: '',
        role: userToEdit.role,
        clinic_id: userToEdit.clinic_id || '',
        photo: null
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
      dataToSend.append('username', formData.username);
      dataToSend.append('email', formData.email);
      dataToSend.append('role', formData.role);

      if (!isDoctor && formData.clinic_id) {
        dataToSend.append('clinic_id', formData.clinic_id);
      }

      if (formData.photo) {
        dataToSend.append('photo', formData.photo);
      }

      // Only include password for new users or if explicitly provided
      if (!editingUser || formData.password) {
        dataToSend.append('password', formData.password);
      }

      if (editingUser) {
        await axios.put(`/api/users/${editingUser.id}`, dataToSend, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        await axios.post('/api/users', dataToSend, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      }
      handleCloseModal();
      fetchUsers();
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
    if (!window.confirm(t('confirmDeleteUser'))) {
      return;
    }

    try {
      await axios.delete(`/api/users/${id}`);
      fetchUsers();
    } catch (error) {
      console.error('Error deleting user:', error);
      alert(t('errorDeletingUser'));
    }
  };

  const getRoleLabel = (role) => {
    const roleMap = {
      'SUPER_ADMIN': t('superAdmin'),
      'CLINIC_ADMIN': t('clinicAdmin'),
      'DOCTOR': t('doctor'),
      'RECEPTIONIST': t('receptionist')
    };
    return roleMap[role] || role;
  };

  // Determine which roles can be created
  const getAvailableRoles = () => {
    if (isSuperAdmin) {
      return [
        { value: 'SUPER_ADMIN', label: t('superAdmin') },
        { value: 'CLINIC_ADMIN', label: t('clinicAdmin') },
        { value: 'DOCTOR', label: t('doctor') },
        { value: 'RECEPTIONIST', label: t('receptionist') }
      ];
    } else if (isClinicAdmin) {
      return [
        { value: 'DOCTOR', label: t('doctor') },
        { value: 'RECEPTIONIST', label: t('receptionist') }
      ];
    } else if (isDoctor) {
      return [
        { value: 'RECEPTIONIST', label: t('receptionist') }
      ];
    }
    return [];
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
          <h1 className="text-3xl font-bold text-text-primary dark:text-white">
            {isDoctor ? t('receptionists') : t('usersManagement')}
          </h1>
          <p className="text-text-muted dark:text-gray-400 mt-1">
            {isDoctor
              ? t('manageReceptionistsDescription')
              : t('manageUsersDescription')
            }
          </p>
        </div>
        {(isSuperAdmin || isClinicAdmin || isDoctor) && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleOpenModal()}
            className="btn-primary flex items-center space-x-2"
          >
            <span>➕</span>
            <span>{isDoctor ? t('addReceptionist') : t('addUser')}</span>
          </motion.button>
        )}
      </div>

      {/* Users List */}
      <div className="card overflow-hidden">
        {users.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-6xl mb-4">👤</div>
            <h3 className="text-xl font-semibold text-text-primary dark:text-white mb-2">{t('noUsersFound')}</h3>
            <p className="text-text-muted dark:text-gray-400 mb-6">{t('getStartedUser')}</p>
            {(isSuperAdmin || isClinicAdmin || isDoctor) && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleOpenModal()}
                className="btn-primary"
              >
                {t('addUser')}
              </motion.button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('user')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('email')}
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('role')}
                  </th>
                  {isSuperAdmin && (
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                      {t('clinic')}
                    </th>
                  )}
                  <th className="px-6 py-4 text-left text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                    {t('created')}
                  </th>
                  {(isSuperAdmin || isClinicAdmin || isDoctor) && (
                    <th className="px-6 py-4 text-right text-xs font-semibold text-text-muted dark:text-gray-400 uppercase tracking-wider">
                      {t('actions')}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {users.map((user) => (
                  <motion.tr
                    key={user.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-300 font-bold overflow-hidden">
                          {user.photo ? (
                            <img src={user.photo} alt={user.username} className="w-full h-full object-cover" />
                          ) : (
                            user.username.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="font-semibold text-text-primary dark:text-white">{user.username}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400">{user.email}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full border ${user.role === 'SUPER_ADMIN' || user.role === 'admin'
                        ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800'
                        : user.role === 'DOCTOR' || user.role === 'doctor'
                          ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400 border-teal-200 dark:border-teal-800'
                          : user.role === 'RECEPTIONIST' || user.role === 'receptionist'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                            : user.role === 'CLINIC_ADMIN'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                              : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700'
                        }`}>
                        {getRoleLabel(user.role)}
                      </span>
                    </td>
                    {isSuperAdmin && (
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-text-muted dark:text-gray-400 text-sm">
                          {user.clinic_id ? `${t('clinic')} #${user.clinic_id}` : t('noClinic')}
                        </div>
                      </td>
                    )}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-text-muted dark:text-gray-400 text-sm">
                        {new Date(user.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    {(isSuperAdmin || isClinicAdmin || isDoctor) && (
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleOpenModal(user)}
                            className="text-primary-600 dark:text-primary-400 hover:text-primary-800 dark:hover:text-primary-300"
                          >
                            ✏️ {t('edit')}
                          </motion.button>
                          {(isSuperAdmin || isClinicAdmin) && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleDelete(user.id)}
                              className="text-danger-600 dark:text-danger-400 hover:text-danger-800 dark:hover:text-danger-300"
                            >
                              🗑️ {t('delete')}
                            </motion.button>
                          )}
                        </div>
                      </td>
                    )}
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
        title={editingUser ? t('editUser') : (isDoctor ? t('addReceptionist') : t('addUser'))}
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
              {t('profilePhoto')}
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
              disabled={!!editingUser}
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
              {editingUser ? t('newPasswordOptional') : t('password')} *
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              className="input-field"
              required={!editingUser}
              placeholder={editingUser ? t('enterNewPasswordOptional') : t('enterPassword')}
              minLength={editingUser ? 0 : 6}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
              {t('role')} *
            </label>
            <select
              name="role"
              value={formData.role}
              onChange={handleInputChange}
              className="input-field"
              required
              disabled={!!editingUser && !isSuperAdmin}
            >
              {getAvailableRoles().map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
            {isDoctor && (
              <p className="mt-1 text-sm text-text-muted dark:text-gray-400">
                {t('receptionistsAssignmentDescription')}
              </p>
            )}
          </div>

          {isSuperAdmin && formData.role !== 'SUPER_ADMIN' && (
            <div>
              <label className="block text-sm font-medium text-text-primary dark:text-white mb-2">
                {t('clinic')} *
              </label>
              <select
                name="clinic_id"
                value={formData.clinic_id}
                onChange={handleInputChange}
                className="input-field"
                required={formData.role !== 'SUPER_ADMIN'}
                disabled={loadingClinics}
              >
                <option value="">{t('selectClinic')}</option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(isClinicAdmin || isDoctor) && (
            <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-2xl p-4">
              <p className="text-sm text-primary-700 dark:text-primary-300">
                {isDoctor
                  ? t('receptionistAutoAssign')
                  : `${t('userAutoAssign')} (${currentUser?.clinic?.name || t('yourClinic')}).`
                }
              </p>
            </div>
          )}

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
              {submitting ? t('saving') : editingUser ? t('updateUser') : (isDoctor ? t('createReceptionist') : t('createUser'))}
            </motion.button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Users;
