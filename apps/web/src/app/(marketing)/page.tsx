import { ArchitectureSection } from "@/app/(marketing)/_components/architecture-section";
import { CitedAnswerSection } from "@/app/(marketing)/_components/cited-answer-section";
import { ClosingCta } from "@/app/(marketing)/_components/closing-cta";
import { FaqSection } from "@/app/(marketing)/_components/faq-section";
import { FeaturesBento } from "@/app/(marketing)/_components/features-bento";
import { Hero } from "@/app/(marketing)/_components/hero";
import { UseCasesSection } from "@/app/(marketing)/_components/use-cases-section";

export default function Home() {
  return (
    <main>
      <Hero />
      <CitedAnswerSection />
      <UseCasesSection />
      <FeaturesBento />
      <ArchitectureSection />
      <FaqSection />
      <ClosingCta />
    </main>
  );
}
