import { defaultLocale, messages } from "@/src/i18n";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f9] px-6 text-[#17202a]">
      <section className="max-w-md rounded-md border border-[#d8dee6] bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#5b6675]">
          {messages[defaultLocale]["network.offline"]}
        </p>
        <h1 className="mt-2 text-xl font-semibold">
          {messages[defaultLocale]["network.noCachedDataTitle"]}
        </h1>
        <p className="mt-3 text-sm text-[#5b6675]">
          {messages[defaultLocale]["network.noCachedDataDescription"]}
        </p>
      </section>
    </main>
  );
}
