import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ASALvest",
  description: "ASALvest feedlot cycle tracker: cooperative and admin portals",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5c3d" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
