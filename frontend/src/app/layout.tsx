import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "1on1 Mentor Student Platform — Live Coding & Mentoring",
  description:
    "Real-time collaborative code editor, WebRTC video calling, and session chat for 1-on-1 mentor-student sessions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
