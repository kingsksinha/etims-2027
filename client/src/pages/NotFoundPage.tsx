import { Link } from 'react-router-dom';
export default function NotFoundPage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-24 text-center">
      <p className="font-mono text-lg font-bold text-maroon">ETIMS 2027 / 404</p>
      <h1 className="my-5 font-serif text-4xl">Page not found</h1>
      <p className="text-stone-600">
        Check the address or use the search in the navigation bar to find a page.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-6 font-semibold text-maroon">
        <Link className="rounded-xl bg-maroon px-5 py-3 text-white" to="/">
          Back to home
        </Link>
        <Link to="/dates">Important dates</Link>
        <Link to="/contact">Contact us</Link>
      </div>
    </section>
  );
}
