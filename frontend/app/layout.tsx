import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import Shell from "@/components/Shell";

export const metadata = { title: "Sentinel | Student risk AI", description: "Early-warning system that finds students who need help before they fall behind." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Shell>{children}</Shell></body></html>;
}
