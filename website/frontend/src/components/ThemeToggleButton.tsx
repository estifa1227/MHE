import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

interface ThemeToggleButtonProps {
  showLabel?: boolean;
  className?: string;
}

/**
 * Toggles light/dark mode with strict single-language accessibility labels.
 */
export function ThemeToggleButton({
  showLabel = false,
  className = '',
}: ThemeToggleButtonProps) {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const ariaLabel = isDark
    ? t('Switch to light mode', 'ወደ ብርሃን ገጽታ ቀይር')
    : t('Switch to dark mode', 'ወደ ጨለማ ገጽታ ቀይር');

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`inline-flex items-center justify-center gap-1.5 border border-parchment-300 bg-white text-burgundy-900 hover:bg-parchment-200 dark:border-[#2E2925] dark:bg-[#25211E] dark:text-[#F5F0E8] dark:hover:bg-[#2E2925] transition-colors ${className}`}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-sacredGold-400 shrink-0" />
      ) : (
        <Moon className="h-4 w-4 text-sacredGold-600 shrink-0" />
      )}
      {showLabel && (
        <span>{isDark ? t('Light', 'ብርሃን') : t('Dark', 'ጨለማ')}</span>
      )}
    </button>
  );
}
