
import React, { ReactNode } from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary';
}

export const Button = ({ children, variant = 'primary', ...props }: ButtonProps) => {
  const baseClasses = 'px-4 py-2 rounded-lg font-semibold text-white transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-dark-bg disabled:opacity-50 disabled:cursor-not-allowed';
  const variantClasses = {
    primary: 'bg-gradient-to-r from-brand-primary to-brand-secondary hover:from-brand-primary/90 hover:to-brand-secondary/90',
    secondary: 'bg-dark-card border border-dark-border hover:bg-dark-border',
  };
  return (
    <button className={`${baseClasses} ${variantClasses[variant]}`} {...props}>
      {children}
    </button>
  );
};

interface CardProps {
  children: ReactNode;
  className?: string;
}

export const Card = ({ children, className = '' }: CardProps) => (
  <div className={`bg-dark-card border border-dark-border rounded-xl p-6 ${className}`}>
    {children}
  </div>
);

export const Spinner = () => (
  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-primary"></div>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
}

export const Input = ({ label, ...props }: InputProps) => (
  <div>
    <label className="block text-sm font-medium text-medium-text mb-1">{label}</label>
    <input 
      className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary"
      {...props}
    />
  </div>
);

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    label: string;
}

export const Textarea = ({ label, ...props }: TextareaProps) => (
    <div>
      <label className="block text-sm font-medium text-medium-text mb-1">{label}</label>
      <textarea
        className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2 text-light-text focus:ring-brand-primary focus:border-brand-primary"
        rows={4}
        {...props}
      ></textarea>
    </div>
  );
