import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 sm:left-4 sm:right-auto z-50 flex items-center gap-2 rounded-xl bg-[#071426] border border-[#d4af37]/60 px-3.5 py-2 text-xs font-semibold text-white shadow-xl no-print"
    >
      <WifiOff className="w-4 h-4 text-[#f0d77b] shrink-0" />
      <span>Offline Mode — Viewing cached coach data.</span>
    </div>
  );
}
