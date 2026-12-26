import type { Metadata } from "next";
import Coach from "@/components/coach/Coach";

export const metadata: Metadata = {
  title: "Train · FormCoach",
};

export default function CoachPage() {
  return (
    <main className="min-h-screen">
      <Coach />
    </main>
  );
}
