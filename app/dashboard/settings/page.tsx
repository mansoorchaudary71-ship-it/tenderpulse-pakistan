import AppShell from "@/components/AppShell";import {SettingsClient} from "@/components/WorkspaceClient";
export const metadata={title:"Settings & Profile",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Settings & Profile"><SettingsClient/></AppShell>}
