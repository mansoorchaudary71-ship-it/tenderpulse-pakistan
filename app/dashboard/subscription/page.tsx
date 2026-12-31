import AppShell from "@/components/AppShell";import {SubscriptionClient} from "@/components/WorkspaceClient";
export const metadata={title:"Subscription",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Subscription"><SubscriptionClient/></AppShell>}
