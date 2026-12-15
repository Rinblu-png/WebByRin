import { CalendarDays, Clock, FolderKanban, Globe, Layers, Wallet } from 'lucide-react';
import type { AppIconName } from '../../config/apps';

interface AppIconProps {
  name: AppIconName;
  className?: string;
}

export function AppIcon({ name, className = 'h-5 w-5' }: AppIconProps) {
  switch (name) {
    case 'wallet':
      return <Wallet className={className} aria-hidden="true" />;
    case 'calendar':
      return <CalendarDays className={className} aria-hidden="true" />;
    case 'folder':
      return <FolderKanban className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'clock':
    default:
      return <Clock className={className} aria-hidden="true" />;
  }
}
