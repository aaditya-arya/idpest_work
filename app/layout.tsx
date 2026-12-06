import type { Metadata } from 'next';
import './globals.css';
import './workspace-theme.css';
import './record-workspace.css';
import './workspace-controls.css';
import './quotation.css';
import './workspace-motion.css';
export const metadata: Metadata = { title:'ID Pest | Business workspace', description:'Connected enquiry intake, CRM, Sales and Operations handoffs.' };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en" suppressHydrationWarning><head><script src="/workspace-theme.js"/></head><body>{children}</body></html>}
