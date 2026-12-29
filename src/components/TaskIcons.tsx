import {
  Building2,
  ClipboardCheck,
  FilePenLine,
  FileSearch,
  FileText,
  Home,
  Info,
  LayoutGrid,
  Mail,
  MessageSquareText,
  MoreHorizontal,
  Scale,
  Users,
  Wrench,
} from 'lucide-react';

interface TaskIconProps {
  taskId: string;
  color: string;
  className?: string;
}

export function TaskIcon({ taskId, color, className = 'w-6 h-6' }: TaskIconProps) {
  const props = { className, strokeWidth: 2, style: { color } };

  switch (taskId) {
    case 'monitor':
      return <Building2 {...props} />;
    case 'inquiry':
      return <FileSearch {...props} />;
    case 'report':
      return <FilePenLine {...props} />;
    case 'meeting':
      return <Users {...props} />;
    case 'letter':
      return <Mail {...props} />;
    case 'tech':
      return <Wrench {...props} />;
    case 'asset':
      return <Home {...props} />;
    case 'other':
      return <LayoutGrid {...props} />;
    case 'inq_reg':
      return <FileText {...props} />;
    case 'inq_min':
      return <ClipboardCheck {...props} />;
    case 'inq_com':
      return <Users {...props} />;
    case 'inq_let':
      return <Mail {...props} />;
    case 'inq_note':
      return <MessageSquareText {...props} />;
    case 'inq_dec':
      return <Scale {...props} />;
    case 'inq_info':
      return <Info {...props} />;
    case 'inq_oth':
    default:
      return <MoreHorizontal {...props} />;
  }
}
