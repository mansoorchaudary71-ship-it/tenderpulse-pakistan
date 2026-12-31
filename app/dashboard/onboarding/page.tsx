import AppShell from "@/components/AppShell";import {OnboardingClient} from "@/components/WorkspaceClient";
export const metadata={title:"Onboarding",robots:{index:false,follow:false}};
export default function Page(){return <AppShell title="Onboarding"><OnboardingClient/></AppShell>}
