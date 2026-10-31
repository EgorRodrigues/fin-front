import { createElement } from 'react';
import { getCategoryIcon } from '@/lib/category-icons';

interface CategoryIconProps {
  iconKey?: string | null;
  size?: number;
  strokeWidth?: number;
}

export function CategoryIcon({ iconKey, size = 16, strokeWidth = 1.8 }: CategoryIconProps) {
  return createElement(getCategoryIcon(iconKey), {
    size,
    strokeWidth,
    'aria-hidden': true,
  });
}
