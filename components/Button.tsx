import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

const Button: React.FC<ButtonProps> = ({ children, variant = 'primary', className = '', ...props }) => {
  const baseStyle = "px-6 py-2 rounded-lg font-bold shadow-lg transition-transform transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed font-fantasy";
  const variants = {
    primary: "bg-gradient-to-r from-yellow-500 to-amber-600 text-white hover:from-yellow-400 hover:to-amber-500 border-2 border-amber-300",
    secondary: "bg-slate-700 text-slate-200 hover:bg-slate-600 border-2 border-slate-500",
    danger: "bg-red-600 text-white hover:bg-red-500 border-2 border-red-400"
  };

  return (
    <button className={`${baseStyle} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

export default Button;