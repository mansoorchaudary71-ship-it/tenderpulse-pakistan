import AppShell from "@/components/AppShell";
import TrackingClient from "@/components/TrackingClient";
export const metadata = { title: "Organization Tracking — TenderPulse Pakistan", robots: { index: false } };
export default function Page() {
  return <AppShell title="Organization Tracking"><TrackingClient /></AppShell>;
}
