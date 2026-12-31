import AppShell from "@/components/AppShell";import {SupportClient} from "@/components/WorkspaceClient";
export const metadata={title:"Support",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Support"><SupportClient/></AppShell>}
