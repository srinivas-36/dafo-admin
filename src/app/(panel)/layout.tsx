import { Shell } from "@/components/shell";

// Pages keep their filters in the address. A page built ahead of time does not know them,
// and after a refresh the filter buttons would then do nothing.
export const dynamic = "force-dynamic";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
