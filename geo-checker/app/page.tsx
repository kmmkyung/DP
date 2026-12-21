import Checker from '@/components/Checker';

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-24">
      <h1 className="mb-8 text-3xl font-semibold">GEO/SEO 검사</h1>
      <Checker />
    </main>
  );
}
