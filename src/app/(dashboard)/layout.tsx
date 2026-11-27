import { Providers } from "@/components/Providers";
import { TopNav } from "@/components/layout/Navigation";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RYTA Collection — Tableau de bord",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Providers>
      <div className="app-layout">
        <TopNav />
        <div className="main-area">
          {children}
        </div>
      </div>
    </Providers>
  );
}
