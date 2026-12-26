/** Fixed aurora + grid backdrop. Pure CSS animation, paused for reduced motion. */
export function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="grid-bg absolute inset-0" />
      <div className="aurora-blob left-[-10%] top-[-15%] h-[55vh] w-[55vw] bg-[#5b3cff]" />
      <div
        className="aurora-blob right-[-12%] top-[10%] h-[45vh] w-[45vw] bg-[#0ea5e9]"
        style={{ animationDelay: "-6s", animationDuration: "22s" }}
      />
      <div
        className="aurora-blob bottom-[-20%] left-[25%] h-[45vh] w-[50vw] bg-[#84cc16]"
        style={{ animationDelay: "-11s", opacity: 0.18, animationDuration: "26s" }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(7,8,13,0.85)_100%)]" />
    </div>
  );
}
