import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import MaterialArtwork from './MaterialArtwork';

export default function StoneCard({ stone, headingLevel = 2 }) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <article className="group min-w-0 overflow-hidden rounded-2xl bg-white ring-1 ring-[#d8dfd3] transition-shadow hover:shadow-[0_16px_38px_-20px_#34483b85]">
      <Link to={`/stones/${stone.slug}`} className="block h-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2" aria-label={`Explore ${stone.name}`}>
        <MaterialArtwork material={stone} className="aspect-[16/11]" />
        <div className="flex justify-between gap-3 px-5 py-5 sm:p-6">
          <div>
            <p className="type-eyebrow text-[#3c6454]">{stone.materialFamily}</p>
            <Heading className="mt-2 text-balance font-serif text-2xl leading-tight text-[#192d24]">{stone.name}</Heading>
            <p className="mt-2 text-sm leading-6 text-stone-600">{stone.shortDescription}</p>
          </div>
          <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full border border-[#c8d3c9] text-[#264c3b] group-hover:bg-[#18382a] group-hover:text-white" aria-hidden="true"><ArrowUpRight size={16} /></span>
        </div>
      </Link>
    </article>
  );
}
