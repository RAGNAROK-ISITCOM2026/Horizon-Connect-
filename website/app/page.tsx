// The one page, in reading order. Server component: sections that need the browser are client components
// themselves (and the 3D box is loaded client-only inside BoxSection).
import { Nav } from "@/components/sections/Nav";
import { Hero } from "@/components/sections/Hero";
import { BoxSection } from "@/components/sections/BoxSection";
import { HowItWorks } from "@/components/sections/HowItWorks";
import { Dashboard } from "@/components/sections/Dashboard";
import { AgentSection } from "@/components/sections/AgentSection";
import { WhyNotSleep } from "@/components/sections/WhyNotSleep";
import { Finale } from "@/components/sections/Finale";
import { Footer } from "@/components/sections/Footer";

export default function Home() {
  return (
    <>
      <Nav />
      <main id="contenu" tabIndex={-1} className="outline-none">
        <Hero />
        <BoxSection />
        <HowItWorks />
        <Dashboard />
        <AgentSection />
        <WhyNotSleep />
        <Finale />
      </main>
      <Footer />
    </>
  );
}
