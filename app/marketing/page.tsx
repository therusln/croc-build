import { Slot } from "@/builder/Slot";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CardTitle } from "@/components/ui/card";

export default function MarketingPage() {
  return (
    <main className="container mx-auto py-12">
      <Slot id="marketing-page" className="space-y-12">
        <header>
          <h1 className="text-4xl font-bold">Marketing v2</h1>
          <p className="text-muted-foreground mt-2">
            Pre-seeded landing page. Try editing existing components or dropping
            new ones in.
          </p>
        </header>

        <Button className="mx-auto text-center">Button</Button>
      <section>
          <h2 className="text-lg font-semibold mb-3">Hero</h2>
          <Slot id="marketing-hero">
            <Badge variant="secondary">New</Badge>
            <Badge>Badge</Badge>
      <Button variant="default" size="lg">Try it now</Button>
          </Slot>
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-3">Features</h2>
          <Slot id="marketing-features" className="space-y-3">
                        <CardTitle>Card titleerwerwer</CardTitle>
      </Slot>
        </section>
      </Slot>
    </main>
  );
}
