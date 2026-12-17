import { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CreditCard,
  KeyRound,
  Laptop,
  Package,
  Shirt,
  Watch,
} from 'lucide-react';

interface ItemImageProps {
  src?: string;
  alt: string;
  category: string;
  className?: string;
}

function CategoryIcon({ category }: { category: string }) {
  const iconClass = 'w-10 h-10 text-blue-600/70';
  switch (category) {
    case 'Electronics':
      return <Laptop className={iconClass} />;
    case 'ID & Cards':
      return <CreditCard className={iconClass} />;
    case 'Bags & Luggage':
      return <Briefcase className={iconClass} />;
    case 'Keys':
      return <KeyRound className={iconClass} />;
    case 'Books & Stationery':
      return <BookOpen className={iconClass} />;
    case 'Accessories':
      return <Watch className={iconClass} />;
    case 'Clothing':
      return <Shirt className={iconClass} />;
    default:
      return <Package className={iconClass} />;
  }
}

export function ItemImage({ src, alt, category, className = 'w-full h-48' }: ItemImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-blue-50 via-slate-50 to-violet-100/70 flex flex-col items-center justify-center gap-2 border-b border-slate-200/80 px-4 text-center`}
      >
        <div className="w-16 h-16 rounded-2xl bg-white/90 border border-blue-100 flex items-center justify-center shadow-xs">
          <CategoryIcon category={category} />
        </div>
        <span className="text-xs font-medium text-slate-500">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} object-cover bg-slate-100`}
    />
  );
}
