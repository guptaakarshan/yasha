import { useRef, useState } from 'react';

function Photo({ photo, enlarged = false, thumbnail = false }) {
  const [status, setStatus] = useState('loading');
  if (!photo?.src || status === 'failed') {
    return <span className="grid h-full place-items-center px-2 text-center text-xs text-[#715849]">Photo unavailable</span>;
  }
  return (
    <>
      {!thumbnail && status === 'loading' && <span className="absolute inset-0 grid place-items-center text-sm text-[#715849]" role="status">Loading photo…</span>}
      <img src={photo.src} alt={thumbnail ? '' : photo.alt || ''} loading={thumbnail ? 'lazy' : 'eager'}
        onLoad={() => setStatus('ready')} onError={() => setStatus('failed')}
        className={`relative h-full w-full ${enlarged ? 'object-contain' : 'object-cover'} ${status === 'ready' ? '' : 'opacity-0'}`} />
    </>
  );
}

export default function ProductGallery({ images, name }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef(null);
  const touchStart = useRef(null);
  const current = images[index];
  const multiple = images.length > 1;
  const move = direction => {
    if (multiple) setIndex(previous => (previous + direction + images.length) % images.length);
  };
  const keyboard = event => {
    if (!multiple || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  };
  const arrows = multiple && (
    <>
      <button type="button" aria-label="Previous photo" onClick={() => move(-1)} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#EADBCC] bg-[#FFFCF7] text-xl">‹</button>
      <button type="button" aria-label="Next photo" onClick={() => move(1)} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#EADBCC] bg-[#FFFCF7] text-xl">›</button>
    </>
  );

  return (
    <section aria-label="Product gallery" className="min-w-0" onKeyDown={keyboard}>
      <div className="relative aspect-square max-h-[26rem] overflow-hidden rounded-2xl border border-[#EADBCC] bg-[#F4ECE2]"
        onTouchStart={event => { touchStart.current = event.touches[0].clientX; }}
        onTouchEnd={event => {
          const start = touchStart.current;
          touchStart.current = null;
          if (start === null) return;
          const distance = event.changedTouches[0].clientX - start;
          if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1);
        }}>
        <Photo key={current?.src} photo={current} />
        {arrows}
        {current?.src && <button type="button" aria-label="Enlarge product photo" onClick={() => dialog.current.showModal()}
          className="absolute bottom-2 right-2 grid size-11 place-items-center rounded-full border border-[#EADBCC] bg-[#FFFCF7]">
          <span className="material-symbols-outlined" aria-hidden="true">zoom_in</span>
        </button>}
      </div>
      {multiple && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-1" aria-label="Choose a product photo">
          {images.map((image, position) => (
            <button type="button" key={image.src} aria-label={image.label || image.alt || `Photo ${position + 1}`}
              aria-pressed={position === index} onClick={() => setIndex(position)}
              className={`relative size-16 shrink-0 overflow-hidden rounded-lg border bg-[#F4ECE2] sm:size-18 ${position === index ? 'border-[#8C5844] ring-1 ring-[#8C5844]' : 'border-[#EADBCC]'}`}>
              <Photo photo={image} thumbnail />
            </button>
          ))}
        </div>
      )}
      <dialog ref={dialog} aria-label={`${name} enlarged photos`} className="m-auto w-[min(94vw,60rem)] max-w-none rounded-2xl bg-[#FFFCF7] p-3 text-[#5D4336] backdrop:bg-[#3D2C24]/75">
        <button type="button" onClick={() => dialog.current.close()} className="ml-auto block min-h-11 px-3 text-sm font-semibold underline">Close photo</button>
        <div className="relative h-[min(72vh,48rem)] bg-[#F4ECE2]">
          <Photo key={current?.src} photo={current} enlarged />
          {arrows}
        </div>
      </dialog>
    </section>
  );
}
