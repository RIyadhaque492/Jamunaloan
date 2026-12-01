import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Member Checker", description: "Upload, validate and search member profiles" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="nav">
          <strong>Member Checker</strong>
          <Link href="/">Search</Link>
          <Link href="/upload">Upload &amp; Check</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
