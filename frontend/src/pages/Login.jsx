import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const result = await login(username, password);

    if (result.success) {
      navigate('/');
    } else {
      setError(t('loginError'));
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-background to-secondary-50 dark:from-gray-900 dark:via-gray-900 dark:to-gray-800 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="card w-full max-w-md p-8 shadow-large"
      >
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
            className="w-20 h-20 bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl flex items-center justify-center mx-auto mb-4 text-white shadow-lg"
          >
            <Activity className="w-10 h-10" />
          </motion.div>
          <h1 className="text-3xl font-bold text-text-primary dark:text-white mb-2">
            {t('systemTitle')}
          </h1>
          <p className="text-text-muted dark:text-gray-400">
            {t('loginSubtitle')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="bg-danger-50 dark:bg-danger-900/20 border border-danger-200 dark:border-danger-800 text-danger-700 dark:text-danger-400 px-4 py-3 rounded-2xl"
            >
              {error}
            </motion.div>
          )}

          <div>
            <label htmlFor="username" className="label-field">
              {t('username')}
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field"
              placeholder={t('enterUsername')}
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="label-field">
              {t('password')}
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              placeholder={t('enterPassword')}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
          >
            {loading ? t('loggingIn') : t('login')}
          </button>
        </form>

        <div className="mt-8 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-border dark:border-gray-700">
          <p className="text-sm font-semibold text-text-primary dark:text-white mb-3">{t('demoCredentials')}:</p>
          <div className="space-y-2 text-xs text-text-muted dark:text-gray-400">
            <div className="flex justify-between">
              <span className="font-medium">{t('admin')}:</span>
              <span>admin / admin123</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">{t('doctor')}:</span>
              <span>doctor / doctor123</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium">{t('receptionist')}:</span>
              <span>receptionist / receptionist123</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
