import { catalogImageProps } from '../../lib/responsiveImages';
import { useState } from 'react';
import { Camera } from 'lucide-react';

const tones = {
  ochre: 'from-[#624734] via-[#9b765b] to-[#d5af82]',
  graphite: 'from-[#222726] via-[#444f4b] to-[#85928b]',
  silver: 'from-[#46524c] via-[#76877d] to-[#a5b5aa]',
  black: 'from-[#171919] via-[#323c39] to-[#626d68]',
};

export default function MaterialArtwork({ material, className = '' }) {
  const [failedImage, setFailedImage] = useState(null);
  const image = material.images?.[0];
  return (
    <div className={`relative isolate overflow-hidden bg-gradient-to-br ${tones[material.tone] || tones.graphite} ${className}`}>
      {image && image !== failedImage ? <>
        <img src={image} {...catalogImageProps(image, "(max-width: 639px) 94vw, (max-width: 1023px) 46vw, 28vw")} alt={`${material.name} ${material.referenceMedia ? 'reference photo' : 'sample'}`} loading="lazy" decoding="async" onError={() => setFailedImage(image)} className="absolute inset-0 size-full object-cover" />
        {material.referenceMedia && <span className="absolute bottom-3 left-3 bg-[#172820]/90 px-2 py-1 text-xs font-semibold text-white">Reference image</span>}
      </> : (
        <>
          <div aria-hidden="true" className="absolute -right-[11%] -top-[35%] h-[155%] w-[66%] rotate-[28deg] border-x border-white/20 bg-white/10" />
          <div aria-hidden="true" className="absolute -bottom-[68%] left-[19%] aspect-square w-[72%] rotate-45 border border-white/35 bg-black/15" />
          <div aria-hidden="true" className="absolute -bottom-[55%] left-[32%] aspect-square w-[64%] rotate-45 border border-white/35" />
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 bg-[#172820] px-3 py-2 text-[.66rem] font-semibold uppercase tracking-widest text-white"><Camera size={13} aria-hidden="true" /> Stock photos on request</span>
        </>
      )}
    </div>
  );
}
