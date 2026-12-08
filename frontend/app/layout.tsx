import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import Shell from "@/components/Shell";
import { AuthProvider } from "@/lib/auth";

export const metadata = { title: "Sentinel | Student risk AI", description: "Early-warning system that finds students who need help before they fall behind." };
const themeBootScript = `try { const theme = localStorage.getItem("sentinel-theme"); document.documentElement.dataset.theme = theme === "light" ? "light" : "dark"; } catch { document.documentElement.dataset.theme = "dark"; }`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootScript }} /></head>
      <body><AuthProvider><Shell>{children}</Shell></AuthProvider></body>
    </html>
  );
}
