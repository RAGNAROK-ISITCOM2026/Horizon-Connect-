// STUB — to be built by the Hero builder (see the spec, "HÉROS / HISTOIRE"). Owns the page's only <h1>.
// Contract: export `Hero`; root is <section id="histoire" aria-labelledby="histoire-titre"> containing the
// pinned "22:00" story (640vh desktop / 480vh under 720px) and its reduced-motion flat version.
export function Hero() {
  return (
    <section id="histoire" aria-labelledby="histoire-titre" className="shell flex min-h-svh flex-col justify-center pt-16">
      <h1 id="histoire-titre" className="text-h2 font-medium">
        L&apos;école est vide. <span className="text-oled">Sept ordinateurs sont encore allumés.</span>
      </h1>
    </section>
  );
}
