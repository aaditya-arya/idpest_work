import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'ID Pest | Business workspace', description:'Connected enquiry intake, CRM, Sales and Operations handoffs.' };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
