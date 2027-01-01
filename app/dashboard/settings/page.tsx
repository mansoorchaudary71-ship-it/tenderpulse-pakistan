import AppShell from "@/components/AppShell";import {SettingsClient} from "@/components/WorkspaceClient";import MfaPanel from "@/components/MfaPanel";
export const metadata={title:"Settings & Profile",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Settings & Profile"><div className="grid gap-4"><SettingsClient/><MfaPanel/></div></AppShell>}
