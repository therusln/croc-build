import { Slot } from "@/builder/Slot";
import { Alert } from "@/components/ui/alert";

export default function HomePage() {
  return (
    <main className="container mx-auto py-12">
      <Slot id="home-page" className="space-y-12">
        <header>
          <h1 className="text-4xl font-bold">Croc Build</h1>
          <p className="text-muted-foreground mt-2">
            A tiny in-browser builder for shadcn-style React component libraries.
          </p>
        </header>

        <section>
          <h2 className="text-lg font-semibold mb-3">Hero</h2>
          <Slot id="home-hero">
            {/* drop components here */}
          <Alert variant="default" />
      </Slot>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Body</h2>
          <Slot id="home-body" className="space-y-4">
            {/* drop components here */}
          </Slot>
        </section>
      </Slot>
    </main>
  );
}
