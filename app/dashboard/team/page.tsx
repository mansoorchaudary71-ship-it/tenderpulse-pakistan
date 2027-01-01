import AppShell from "@/components/AppShell";
import TeamClient from "@/components/TeamClient";
export const metadata = { title: "Team & Seats", robots: { index: false, follow: false } };
export default function Page() { return <AppShell title="Team & Seats"><TeamClient /></AppShell>; }
