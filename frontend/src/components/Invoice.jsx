import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Modal from './Modal';
import { Activity, Printer, Wallet, X, Check } from 'lucide-react';

const Invoice = ({ consultationId, onClose }) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [consultation, setConsultation] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_method: 'cash',
    other_method: '',
    notes: ''
  });
  const [paymentErrors, setPaymentErrors] = useState([]);
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // Helper function to check if user is a receptionist (handles both old and new role formats)
  const isReceptionist = user?.role === 'receptionist' || user?.role === 'RECEPTIONIST';
  const isAdmin = user?.role === 'admin' || user?.role === 'SUPER_ADMIN' || user?.role === 'CLINIC_ADMIN';

  useEffect(() => {
    fetchConsultation();
    fetchPayments();
  }, [consultationId]);

  const fetchConsultation = async () => {
    try {
      const response = await axios.get(`/api/consultations/${consultationId}`);
      setConsultation(response.data);
    } catch (error) {
      console.error('Error fetching consultation:', error);
      alert('Error loading consultation');
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    try {
      const response = await axios.get(`/api/payments/consultation/${consultationId}`);
      setPayments(response.data.payments || []);
    } catch (error) {
      console.error('Error fetching payments:', error);
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setPaymentErrors([]);
    setSubmittingPayment(true);

    try {
      const paymentData = {
        consultation_id: consultationId,
        amount: paymentForm.amount,
        payment_method: paymentForm.payment_method,
        notes: paymentForm.payment_method === 'other'
          ? `Other: ${paymentForm.other_method}${paymentForm.notes ? ` - ${paymentForm.notes}` : ''}`
          : paymentForm.notes
      };

      await axios.post('/api/payments', paymentData);
      setShowPaymentModal(false);
      setPaymentForm({ amount: '', payment_method: 'cash', other_method: '', notes: '' });
      fetchConsultation();
      fetchPayments();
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

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
        <div className="card p-8">
          <div className="flex items-center space-x-4">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-500 border-t-transparent"></div>
            <div className="text-text-primary dark:text-white">{t('loadingInvoice')}</div>
          </div>
        </div>
      </div>
    );
  }

  if (!consultation) {
    return null;
  }

  const totalPaid = parseFloat(consultation.total_paid || 0);
  const price = parseFloat(consultation.price || 0);
  const remaining = price - totalPaid;
  const isPaid = remaining <= 0;

  const getPaymentMethodLabel = (method) => {
    const labels = {
      cash: t('cashDetails'),
      transfer: t('transferDetails'),
      card: t('cardDetails'),
      other: t('other')
    };
    return labels[method] || method;
  };

  return (
    <>
      {/* Print Styles */}
      <style>{`
        @media print {
          @page {
            margin: 0;
            size: A4;
          }
          body * {
            visibility: hidden;
          }
          #invoice-print-wrapper,
          #invoice-print-wrapper * {
            visibility: visible;
          }
          #invoice-print-wrapper {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white;
            padding: 0;
            margin: 0;
          }
          #invoice-print-wrapper .no-print {
            display: none !important;
          }
          #invoice-print-wrapper .bg-black\\/50 {
            background: white !important;
          }
          #invoice-print-wrapper > div {
            max-width: 100% !important;
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          #invoice-content {
            padding: 1.5cm !important;
          }
          #invoice-content > div {
            box-shadow: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>

      <div id="invoice-print-wrapper" className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[95vh] overflow-hidden flex flex-col">
          {/* Header with Actions */}
          <div className="no-print flex items-center justify-between p-6 border-b border-border dark:border-gray-700 bg-gradient-to-r from-primary-50 to-secondary-50 dark:from-gray-800 dark:to-gray-800">
            <div>
              <h2 className="text-2xl font-bold text-text-primary dark:text-white">{t('medicalInvoice')}</h2>
              <p className="text-sm text-text-muted dark:text-gray-400">{t('invoice')} #{consultation.id.toString().padStart(6, '0')}</p>
            </div>
            <div className="flex items-center space-x-3">
              {(isReceptionist || isAdmin) && !isPaid && (
                <button
                  onClick={() => setShowPaymentModal(true)}
                  className="btn-secondary flex items-center space-x-2"
                >
                  <Wallet className="w-4 h-4" />
                  <span>{t('addPayment')}</span>
                </button>
              )}
              <button
                onClick={handlePrint}
                className="btn-primary flex items-center space-x-2"
              >
                <Printer className="w-4 h-4" />
                <span>{t('print')}</span>
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-colors text-text-muted hover:text-text-primary dark:text-gray-400 dark:hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          {/* Invoice Content */}
          <div className="flex-1 overflow-y-auto p-8 bg-gray-50 dark:bg-gray-900/50" id="invoice-content">
            <div className="max-w-4xl mx-auto bg-white dark:bg-gray-800 p-12 shadow-sm border border-gray-100 dark:border-gray-700">

              {/* Header: Logo Left, Invoice Check Right */}
              <div className="flex justify-between items-start mb-12">
                <div className="flex flex-col items-start w-1/2">
                  {/* Logo & Clinic Name (Kept on Left as requested) */}
                  <div className="flex items-center space-x-4 mb-4">
                    {consultation.clinic_logo ? (
                      <img src={consultation.clinic_logo} alt={consultation.clinic_name} className="w-16 h-16 object-contain" />
                    ) : (
                      <div className="w-12 h-12 bg-primary-100 text-primary-600 rounded-lg flex items-center justify-center">
                        <Activity className="w-8 h-8" />
                      </div>
                    )}
                    <div>
                      <h1 className="text-xl font-bold text-gray-900 dark:text-white uppercase tracking-wide">
                        {consultation.clinic_name || t('medicalClinic')}
                      </h1>
                    </div>
                  </div>

                  <div className="text-sm text-gray-500 space-y-1">
                    {consultation.clinic_address && <p>{consultation.clinic_address}</p>}
                    {consultation.clinic_phone && <p>{consultation.clinic_phone}</p>}
                    {consultation.clinic_email && <p>{consultation.clinic_email}</p>}
                    <p>Morocco</p>
                  </div>
                </div>

                <div className="text-right">
                  <h2 className="text-4xl font-light text-gray-900 dark:text-white mb-2 tracking-widest">{t('invoice').toUpperCase()}</h2>
                </div>
              </div>

              {/* Bill To & Invoice Info */}
              <div className="flex justify-between items-start mb-12">
                <div className="w-1/2">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">{t('billTo')}</h3>
                  <p className="text-gray-900 dark:text-white font-semibold text-lg mb-1">
                    {consultation.patient_first_name} {consultation.patient_last_name}
                  </p>
                  <div className="text-sm text-gray-500 dark:text-gray-400 space-y-1">
                    <p>{consultation.patient_address || t('noAddress')}</p>
                    {consultation.patient_city && <p>{consultation.patient_city}, Morocco</p>}
                    {consultation.patient_phone && <p>{t('phone')}: {consultation.patient_phone}</p>}
                  </div>
                </div>

                <div className="w-1/3 text-right">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-sm">{t('invoice')} No.:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">#{consultation.id.toString().padStart(6, '0')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-sm">{t('issueDate')}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {new Date(consultation.created_at).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500 text-sm">{t('doctor')}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        Dr. {consultation.doctor_last_name}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice Items Table */}
              <div className="mb-0">
                <table className="w-full mb-8">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-gray-700/50">
                      <th className="py-3 px-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">{t('description')}</th>
                      <th className="py-3 px-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">{t('quantity')}</th>
                      <th className="py-3 px-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">{t('unitPrice')}</th>
                      <th className="py-3 px-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">{t('amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {/* Main Consultation Item */}
                    <tr>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-gray-900 dark:text-white">{t('medicalConsultation')}</p>
                        <p className="text-sm text-gray-500 mt-1">
                          {new Date(consultation.appointment_datetime).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </p>
                        {consultation.diagnosis && (
                          <p className="text-xs text-gray-400 mt-1 italic">{t('diagnosis')}: {consultation.diagnosis}</p>
                        )}
                        {consultation.treatment && (
                          <p className="text-xs text-gray-400 mt-1 italic">{t('treatment')}: {consultation.treatment}</p>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right text-gray-900 dark:text-white">1</td>
                      <td className="py-4 px-4 text-right text-gray-900 dark:text-white">{price.toFixed(2)}</td>
                      <td className="py-4 px-4 text-right font-semibold text-gray-900 dark:text-white">{price.toFixed(2)}</td>
                    </tr>
                    {/* Placeholder for extra items/medicines if needed in future */}
                  </tbody>
                </table>
              </div>

              {/* Totals Section */}
              <div className="flex justify-end mb-12">
                <div className="w-1/2 md:w-1/3">
                  <div className="flex justify-between py-4 bg-gray-50 dark:bg-gray-700/50 px-4 rounded-xl">
                    <span className="font-bold text-gray-900 dark:text-white uppercase self-center">{t('total')} (MAD)</span>
                    <span className="font-bold text-xl text-primary-600 dark:text-primary-400">{price.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Invoice Footer */}
              <div className="mt-auto pt-8 border-t border-gray-100 dark:border-gray-700 text-center text-sm text-gray-500">
                <p className="font-semibold text-gray-900 dark:text-white mb-3">{t('thankYou')}</p>

                <div className="flex flex-col md:flex-row justify-center items-center gap-4 md:gap-8 mb-2">
                  {consultation.clinic_phone && (
                    <div className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-700/30 px-3 py-1.5 rounded-full">
                      <span className="text-primary-500">📞</span>
                      <span className="font-medium text-gray-700 dark:text-gray-300">{consultation.clinic_phone}</span>
                    </div>
                  )}
                  {consultation.clinic_email && (
                    <div className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-700/30 px-3 py-1.5 rounded-full">
                      <span className="text-primary-500">✉️</span>
                      <span className="font-medium text-gray-700 dark:text-gray-300">{consultation.clinic_email}</span>
                    </div>
                  )}
                </div>

                {consultation.clinic_address && (
                  <p className="text-gray-400">{consultation.clinic_address}</p>
                )}
                <p className="text-xs text-gray-400 mt-4">{t('questionsContact')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setPaymentForm({ amount: '', payment_method: 'cash', other_method: '', notes: '' });
          setPaymentErrors([]);
        }}
        title={t('addPayment')}
        size="md"
      >
        {paymentErrors.length > 0 && (
          <div className="mb-6 bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 text-danger-700 dark:text-danger-400 px-4 py-3 rounded-2xl">
            <ul className="list-disc list-inside space-y-1">
              {paymentErrors.map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handlePaymentSubmit} className="space-y-6">
          <div className="bg-gray-50 dark:bg-gray-900/50 rounded-2xl p-4 mb-4">
            <p className="text-sm text-text-muted dark:text-gray-400 mb-1">{t('remainingBalance')}</p>
            <p className="text-2xl font-bold text-danger-600 dark:text-danger-400">{remaining.toFixed(2)} MAD</p>
          </div>

          <div>
            <label className="label-field">{t('amount')} (MAD) *</label>
            <input
              type="number"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
              step="0.01"
              min="0.01"
              max={remaining}
              className="input-field"
              placeholder={t('enterPaymentAmount')}
              required
            />
          </div>

          <div>
            <label className="label-field">{t('paymentMethod')} *</label>
            <select
              value={paymentForm.payment_method}
              onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value, other_method: '' })}
              className="input-field"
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
              <label className="label-field">{t('specifyMethod')} *</label>
              <input
                type="text"
                value={paymentForm.other_method}
                onChange={(e) => setPaymentForm({ ...paymentForm, other_method: e.target.value })}
                placeholder={t('specifyMethodPlaceholder')}
                className="input-field"
                required
              />
            </div>
          )}

          <div>
            <label className="label-field">{t('notes')} {t('optional')}</label>
            <textarea
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
              rows="3"
              className="input-field resize-none"
              placeholder={t('additionalNotes')}
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-border dark:border-gray-700">
            <button
              type="button"
              onClick={() => {
                setShowPaymentModal(false);
                setPaymentForm({ amount: '', payment_method: 'cash', other_method: '', notes: '' });
                setPaymentErrors([]);
              }}
              className="btn-ghost"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={submittingPayment || (paymentForm.payment_method === 'other' && !paymentForm.other_method.trim())}
              className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submittingPayment ? t('processing') : t('addPayment')}
            </button>
          </div>
        </form>
      </Modal>

    </>
  );
};

export default Invoice;
