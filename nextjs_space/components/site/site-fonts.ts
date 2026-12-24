import { Fraunces, Inter } from 'next/font/google';

/**
 * Atelier typography — one vetted pairing, self-hosted through next/font
 * (open-source Google Fonts, zero external requests at runtime).
 */
export const atelierDisplay = Fraunces({
  subsets: ['latin'],
  variable: '--at-font-display',
  display: 'swap',
});

export const atelierBody = Inter({
  subsets: ['latin'],
  variable: '--at-font-body',
  display: 'swap',
});

export const atelierFontClass = `${atelierDisplay.variable} ${atelierBody.variable}`;
