import React from 'react';
import {
  CalendarCheck2,
  Camera,
  ChefHat,
  Cloud,
  CloudSun,
  Compass,
  FileText,
  FolderHeart,
  GraduationCap,
  HeartPulse,
  Languages,
  Newspaper,
  ScanLine,
  ShieldAlert,
  Sprout,
  Tag,
  Wallet,
} from 'lucide-react';

interface ToolIconProps {
  name: string;
  className?: string;
}

export const ToolIcon: React.FC<ToolIconProps> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'Camera':
      return <Camera className={className} />;
    case 'Languages':
      return <Languages className={className} />;
    case 'FileText':
      return <FileText className={className} />;
    case 'ShieldAlert':
      return <ShieldAlert className={className} />;
    case 'ChefHat':
      return <ChefHat className={className} />;
    case 'Sprout':
      return <Sprout className={className} />;
    case 'Wallet':
      return <Wallet className={className} />;
    case 'HeartPulse':
      return <HeartPulse className={className} />;
    case 'CloudSun':
      return <CloudSun className={className} />;
    case 'Newspaper':
      return <Newspaper className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'CalendarCheck2':
      return <CalendarCheck2 className={className} />;
    case 'FolderHeart':
      return <FolderHeart className={className} />;
    case 'ScanLine':
      return <ScanLine className={className} />;
    case 'Cloud':
      return <Cloud className={className} />;
    case 'Tag':
      return <Tag className={className} />;
    default:
      return <Camera className={className} />;
  }
};
