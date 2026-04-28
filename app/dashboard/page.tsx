import { Slot } from "@/builder/Slot";
import { CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <main className="container mx-auto py-12">
      <Slot id="dashboard-page" className="space-y-8">
        <header>
          <h1 className="text-4xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-2">An empty page to play in.</p>
        </header>

        <Slot id="dashboard-top" className="mr-auto text-left">
          <CardTitle>Test</CardTitle>
        </Slot>
        <Slot id="dashboard-main" className="space-y-4">
        <Slot id="section-moj0a7su-1">
      </Slot>
      </Slot>
      </Slot>
    </main>
  );
}
