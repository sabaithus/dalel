import type { Metadata } from "next";
import { PT_Sans, PT_Serif } from "next/font/google";
import "./globals.css";

const sans = PT_Sans({ variable: "--font-pt-sans", subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "700"] });
const serif = PT_Serif({ variable: "--font-pt-serif", subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: "Дәлел — понимание, подтверждённое собственными словами",
  description: "Ученик объясняет тему ИИ-новичку, затем сам решает новую задачу. Преподаватель видит реплики-доказательства, а не вердикт детектора.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
