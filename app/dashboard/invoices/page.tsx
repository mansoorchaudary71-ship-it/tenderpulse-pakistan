import AppShell from "@/components/AppShell";import {InvoicesClient} from "@/components/WorkspaceClient";
export const metadata={title:"Invoices & Receipts",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Invoices & Receipts"><InvoicesClient/></AppShell>}
