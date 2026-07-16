import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
      <span className="text-sm tracking-widest uppercase text-accent mb-4">Lumen</span>
      <h1 className="font-display text-5xl md:text-6xl font-medium max-w-2xl leading-tight">
        Any PDF, turned into a course you'll actually finish.
      </h1>
      <p className="mt-6 max-w-lg text-lg text-ink/70">
        Upload a textbook, paper, or manual. Lumen structures it into chapters and lessons,
        tracks your progress, and gives you an AI companion to ask questions and quiz yourself along the way.
      </p>
      <div className="mt-10 flex gap-4">
        <Link
          href="/login"
          className="px-6 py-3 rounded-full bg-ink text-paper font-medium hover:bg-accent transition-colors"
        >
          Get started
        </Link>
      </div>
    </main>
  );
}
