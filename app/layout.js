import "./globals.css";
import Header from "../components/Header";

export const metadata = { title: "Member Checker", description: "Upload, validate and search member profiles" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
