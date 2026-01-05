import { useState, useEffect } from 'react';
import axios from 'axios';
import { useLanguage } from '../context/LanguageContext';

const ConsultationModal = ({ appointment, onClose, onSave }) => {
  const { t } = useLanguage();
  const [consultation, setConsultation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    diagnosis: '',
    treatment: '',
    price: ''
  });
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    fetchConsultation();
  }, [appointment.id]);

  const fetchConsultation = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`/api/consultations/appointment/${appointment.id}`);
      setConsultation(response.data);
      setFormData({
        diagnosis: response.data.diagnosis || '',
        treatment: response.data.treatment || '',
        price: response.data.price || ''
      });
      setIsEditing(true);
    } catch (error) {
      if (error.response?.status === 404) {
        // Consultation doesn't exist yet - allow creating
        setIsEditing(false);
      } else {
        console.error('Error fetching consultation:', error);
        alert('Error loading consultation');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setSubmitting(true);

    try {
      if (isEditing) {
        await axios.put(`/api/consultations/${consultation.id}`, formData);
      } else {
        await axios.post('/api/consultations', {
          appointment_id: appointment.id,
          ...formData
        });
      }
      onSave();
      onClose();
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

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6">
          <div>{t('loading')}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold">{t('consultation')}</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 text-2xl"
          >
            ×
          </button>
        </div>

        <div className="mb-4 p-4 bg-gray-50 rounded">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="font-medium">{t('patient')}:</span> {appointment.patient_first_name} {appointment.patient_last_name}
            </div>
            <div>
              <span className="font-medium">{t('doctor')}:</span> Dr. {appointment.doctor_first_name} {appointment.doctor_last_name}
            </div>
            <div>
              <span className="font-medium">{t('date')}:</span> {new Date(appointment.appointment_datetime).toLocaleDateString()}
            </div>
            <div>
              <span className="font-medium">{t('time')}:</span> {new Date(appointment.appointment_datetime).toLocaleTimeString()}
            </div>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            <ul className="list-disc list-inside">
              {errors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('diagnosis')}
              </label>
              <textarea
                name="diagnosis"
                value={formData.diagnosis}
                onChange={handleInputChange}
                rows="4"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('diagnosisPlaceholder')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('treatment')}
              </label>
              <textarea
                name="treatment"
                value={formData.treatment}
                onChange={handleInputChange}
                rows="4"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('treatmentPlaceholder')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('price')} (MAD) *
              </label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleInputChange}
                step="0.01"
                min="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? t('saving') : isEditing ? t('updateConsultation') : t('createConsultation')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ConsultationModal;

