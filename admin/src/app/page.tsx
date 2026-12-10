// A Server Component (the App Router default): rendered to HTML on the server,
// no JavaScript shipped for it. Staff pages will call the API from the server too.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">
        Pocket Bank Admin
      </h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        Staff portal. Sign-in arrives in Milestone 5.
      </p>
    </main>
  );
}
