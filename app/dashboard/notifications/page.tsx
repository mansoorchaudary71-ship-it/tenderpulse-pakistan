import AppShell from "@/components/AppShell";import {NotificationsClient} from "@/components/WorkspaceClient";
export const metadata={title:"Notifications",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Notifications"><NotificationsClient/></AppShell>}
