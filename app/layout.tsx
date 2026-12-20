import './globals.css';
import { SonoraProvider } from '@/components/sonora';
export const metadata = { title: 'SONORA — Listen beyond boundaries', description: 'Upload your music, everyone listens. Ad-free community music by @clutchy_fx.' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-theme="dark"><body><SonoraProvider>{children}</SonoraProvider></body></html>;
}
