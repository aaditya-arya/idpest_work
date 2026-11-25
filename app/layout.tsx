import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title:'ID Pest | CRM', description:'Your fumigation sales workspace.' };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
