import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MonthPicker = ({ value, onChange, placeholder = "Select Month" }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [viewYear, setViewYear] = useState(new Date().getFullYear());
    const containerRef = useRef(null);

    // Parse initial value or default to today
    useEffect(() => {
        if (value) {
            setViewYear(parseInt(value.split('-')[0]));
        }
    }, [value]);

    // Handle click outside to close
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
    ];

    const handleMonthSelect = (monthIndex) => {
        const monthStr = String(monthIndex + 1).padStart(2, '0');
        onChange(`${viewYear}-${monthStr}`);
        setIsOpen(false);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onChange('');
    };

    const formatDisplay = () => {
        if (!value) return placeholder;
        const [year, month] = value.split('-');
        const date = new Date(parseInt(year), parseInt(month) - 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    };

    return (
        <div className="relative" ref={containerRef}>
            {/* Trigger Button */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className={`
          flex items-center space-x-2 px-4 py-2 bg-white dark:bg-gray-800 
          border border-gray-200 dark:border-gray-700 rounded-xl cursor-pointer
          hover:border-primary-500 dark:hover:border-primary-500 transition-colors
          min-w-[180px] justify-between group shadow-sm
        `}
            >
                <div className="flex items-center space-x-2 text-sm text-text-primary dark:text-gray-200">
                    <Calendar className="w-4 h-4 text-primary-500" />
                    <span className={!value ? 'text-text-muted dark:text-gray-400' : 'font-medium'}>
                        {formatDisplay()}
                    </span>
                </div>
                {value ? (
                    <div
                        onClick={handleClear}
                        className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
                    >
                        <X className="w-3.5 h-3.5 text-text-muted hover:text-danger-500" />
                    </div>
                ) : (
                    <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`} />
                )}
            </div>

            {/* Dropdown Popup */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-4 z-50 origin-top-right"
                    >
                        {/* Header: Year Navigation */}
                        <div className="flex items-center justify-between mb-4 px-2">
                            <button
                                onClick={() => setViewYear(viewYear - 1)}
                                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <span className="text-base font-bold text-text-primary dark:text-white">
                                {viewYear}
                            </span>
                            <button
                                onClick={() => setViewYear(viewYear + 1)}
                                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Grid of Months */}
                        <div className="grid grid-cols-3 gap-2">
                            {months.map((month, index) => {
                                const isSelected = value === `${viewYear}-${String(index + 1).padStart(2, '0')}`;
                                const isCurrentMonth =
                                    new Date().getFullYear() === viewYear &&
                                    new Date().getMonth() === index;

                                return (
                                    <button
                                        key={month}
                                        onClick={() => handleMonthSelect(index)}
                                        className={`
                      py-2 rounded-lg text-sm font-medium transition-all duration-200
                      ${isSelected
                                                ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30'
                                                : isCurrentMonth
                                                    ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800'
                                                    : 'text-text-secondary dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-primary-600 dark:hover:text-primary-400'
                                            }
                    `}
                                    >
                                        {month}
                                    </button>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default MonthPicker;
