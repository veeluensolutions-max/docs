// This layout overrides the dashboard shell for the preview route,
// giving the PDF viewer a full-screen, uncluttered canvas.
"use client";
export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
