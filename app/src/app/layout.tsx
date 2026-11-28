import type { Metadata } from "next";
import { Montserrat, Onest } from "next/font/google";
import "./globals.css";

// Montserrat: полный набор казахских букв (Ә Қ Ү Ұ Ң Ө Һ І) в одном стиле с кириллицей — у Unbounded их нет
const display = Montserrat({ variable: "--font-display", subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["700", "800"] });
const text = Onest({ variable: "--font-text", subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "Дәлел — научи Боту и докажи, что понял сам",
  description:
    "Студент объясняет тему упрямому верблюжонку Боте, затем сам решает новую задачу. Преподаватель видит собственные слова студента — каждое доказательство проверено кодом.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${display.variable} ${text.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
