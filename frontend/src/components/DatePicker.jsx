import { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar, X, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DatePicker = ({ value, onChange, placeholder = "Select Date", minDate, maxDate, showTime = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [viewDate, setViewDate] = useState(value ? new Date(value) : new Date());
    const containerRef = useRef(null);

    // Parse value to Date object
    const selectedDate = value ? new Date(value) : null;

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

    const daysInMonth = (date) => {
        return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    };

    const firstDayOfMonth = (date) => {
        return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    };

    const handlePrevMonth = () => {
        setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1));
    };

    const handleNextMonth = () => {
        setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1));
    };

    const formatDate = (date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const handleDateSelect = (day) => {
        const selected = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);

        if (showTime) {
            // Keep existing time if we have one, otherwise set to current time
            const current = selectedDate || new Date();
            selected.setHours(current.getHours());
            selected.setMinutes(current.getMinutes());

            // Format as YYYY-MM-DDTHH:mm
            const dateStr = formatDate(selected);
            const hours = String(selected.getHours()).padStart(2, '0');
            const minutes = String(selected.getMinutes()).padStart(2, '0');
            onChange(`${dateStr}T${hours}:${minutes}`);
        } else {
            onChange(formatDate(selected));
            setIsOpen(false);
        }
    };

    const handleTimeChange = (type, val) => {
        const current = selectedDate || new Date();
        const newDate = new Date(current);
        if (type === 'hours') newDate.setHours(parseInt(val));
        if (type === 'minutes') newDate.setMinutes(parseInt(val));

        const year = newDate.getFullYear();
        const month = String(newDate.getMonth() + 1).padStart(2, '0');
        const date = String(newDate.getDate()).padStart(2, '0');
        const hours = String(newDate.getHours()).padStart(2, '0');
        const minutes = String(newDate.getMinutes()).padStart(2, '0');
        onChange(`${year}-${month}-${date}T${hours}:${minutes}`);
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onChange('');
    };

    const formatDisplay = () => {
        if (!value) return placeholder;
        const date = new Date(value);

        const options = {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        };

        if (showTime) {
            options.hour = '2-digit';
            options.minute = '2-digit';
            return date.toLocaleString('en-US', options);
        }

        return date.toLocaleDateString('en-US', options);
    };

    const isDateDisabled = (day) => {
        const date = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
        if (minDate) {
            const min = new Date(minDate);
            min.setHours(0, 0, 0, 0);
            date.setHours(0, 0, 0, 0);
            if (date < min) return true;
        }
        if (maxDate) {
            const max = new Date(maxDate);
            max.setHours(23, 59, 59, 999);
            date.setHours(23, 59, 59, 999);
            if (date > max) return true;
        }
        return false;
    };

    const isToday = (day) => {
        const today = new Date();
        return (
            day === today.getDate() &&
            viewDate.getMonth() === today.getMonth() &&
            viewDate.getFullYear() === today.getFullYear()
        );
    };

    const isSelected = (day) => {
        if (!selectedDate) return false;
        return (
            day === selectedDate.getDate() &&
            viewDate.getMonth() === selectedDate.getMonth() &&
            viewDate.getFullYear() === selectedDate.getFullYear()
        );
    };

    const renderCalendar = () => {
        const days = [];
        const totalDays = daysInMonth(viewDate);
        const firstDay = firstDayOfMonth(viewDate);

        // Empty cells for days before month starts
        for (let i = 0; i < firstDay; i++) {
            days.push(<div key={`empty-${i}`} className="h-9" />);
        }

        // Days of the month
        for (let day = 1; day <= totalDays; day++) {
            const disabled = isDateDisabled(day);
            const today = isToday(day);
            const selected = isSelected(day);

            days.push(
                <button
                    key={day}
                    type="button"
                    onClick={() => !disabled && handleDateSelect(day)}
                    disabled={disabled}
                    className={`
                        h-9 rounded-lg text-sm font-medium transition-all duration-200
                        ${selected
                            ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/30 scale-105'
                            : today
                                ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800'
                                : disabled
                                    ? 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                                    : 'text-text-secondary dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-primary-600 dark:hover:text-primary-400'
                        }
                    `}
                >
                    {day}
                </button>
            );
        }

        return days;
    };

    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return (
        <div className="relative" ref={containerRef}>
            {/* Trigger Button */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className={`
                    flex items-center space-x-2 px-4 py-2 bg-white dark:bg-gray-800 
                    border border-gray-200 dark:border-gray-700 rounded-xl cursor-pointer
                    hover:border-primary-500 dark:hover:border-primary-500 transition-colors
                    min-w-[200px] justify-between group shadow-sm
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

            {/* Dropdown Calendar */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className={`absolute ${showTime ? 'right-[-40px]' : 'right-0'} top-full mt-2 ${showTime ? 'w-[450px]' : 'w-80'} bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-4 z-50 origin-top-right`}
                    >
                        <div className={showTime ? 'flex gap-6' : ''}>
                            {/* Calendar Section */}
                            <div className={showTime ? 'flex-1' : 'w-full'}>
                                {/* Header: Month/Year Navigation */}
                                <div className="flex items-center justify-between mb-4 px-2">
                                    <button
                                        type="button"
                                        onClick={handlePrevMonth}
                                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 transition-colors"
                                    >
                                        <ChevronLeft className="w-5 h-5" />
                                    </button>
                                    <span className="text-sm font-bold text-text-primary dark:text-white">
                                        {monthNames[viewDate.getMonth()]} {viewDate.getFullYear()}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleNextMonth}
                                        className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-600 dark:text-gray-400 transition-colors"
                                    >
                                        <ChevronRight className="w-5 h-5" />
                                    </button>
                                </div>

                                {/* Week Days Header */}
                                <div className="grid grid-cols-7 gap-1 mb-2">
                                    {weekDays.map((day) => (
                                        <div
                                            key={day}
                                            className="h-8 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-text-muted dark:text-gray-500"
                                        >
                                            {day}
                                        </div>
                                    ))}
                                </div>

                                {/* Calendar Grid */}
                                <div className="grid grid-cols-7 gap-1">
                                    {renderCalendar()}
                                </div>
                            </div>

                            {/* Time Section */}
                            {showTime && (
                                <div className="w-32 pl-6 border-l border-gray-100 dark:border-gray-700 flex flex-col justify-center space-y-6">
                                    <div className="flex items-center space-x-2 text-primary-500 mb-2">
                                        <Clock className="w-4 h-4" />
                                        <span className="text-xs font-bold uppercase tracking-widest">Time</span>
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-[10px] font-bold uppercase text-text-muted dark:text-gray-500 block mb-1">Hours</label>
                                            <select
                                                value={selectedDate ? selectedDate.getHours() : 12}
                                                onChange={(e) => handleTimeChange('hours', e.target.value)}
                                                className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-500"
                                            >
                                                {Array.from({ length: 24 }).map((_, i) => (
                                                    <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold uppercase text-text-muted dark:text-gray-500 block mb-1">Minutes</label>
                                            <select
                                                value={selectedDate ? selectedDate.getMinutes() : 0}
                                                onChange={(e) => handleTimeChange('minutes', e.target.value)}
                                                className="w-full bg-gray-50 dark:bg-gray-700 border-none rounded-lg text-sm p-2 focus:ring-2 focus:ring-primary-500"
                                            >
                                                {Array.from({ length: 60 }).map((_, i) => (
                                                    <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setIsOpen(false)}
                                        className="w-full py-2 bg-primary-500 text-white text-xs font-bold rounded-xl hover:bg-primary-600 transition-colors shadow-lg shadow-primary-500/20"
                                    >
                                        Apply
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-700">
                            <button
                                type="button"
                                onClick={() => {
                                    const today = new Date();
                                    if (showTime) {
                                        const dateStr = formatDate(today);
                                        const hours = String(today.getHours()).padStart(2, '0');
                                        const minutes = String(today.getMinutes()).padStart(2, '0');
                                        onChange(`${dateStr}T${hours}:${minutes}`);
                                    } else {
                                        onChange(formatDate(today));
                                    }
                                    setIsOpen(false);
                                }}
                                className="w-full py-2 text-xs font-bold text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-xl transition-colors"
                            >
                                Select Today
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default DatePicker;
