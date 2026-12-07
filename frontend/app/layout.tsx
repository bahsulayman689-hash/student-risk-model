import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import Shell from "@/components/Shell";
import { AuthProvider } from "@/lib/auth";

export const metadata = { title: "Sentinel | Student risk AI", description: "Early-warning system that finds students who need help before they fall behind." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><AuthProvider><Shell>{children}</Shell></AuthProvider></body></html>;
}
