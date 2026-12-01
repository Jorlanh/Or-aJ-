import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', className = '' }) => {
  const heightClass =
    size === 'lg' ? 'h-14 sm:h-16' : size === 'sm' ? 'h-7' : 'h-8 sm:h-9';

  return (
    <img
      src="/assets/aistudio/orcaja_logo_96d358e0.png"
      alt="OrçaJá — Orçamentos simples para quem trabalha"
      referrerPolicy="no-referrer"
      className={`${heightClass} w-auto object-contain select-none ${className}`}
    />
  );
};
