import type { Metadata } from "next";
import { Toaster } from "sonner";
import { themeInitScript } from "@/components/admin/theme";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Qasar Laban Admin" } };

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="admin-theme min-h-[100dvh] bg-canvas text-ink">
      <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      {children}
      <Toaster position="bottom-right" toastOptions={{ className: "!rounded-xl !border-line !text-[13.5px]" }} />
    </div>
  );
}
