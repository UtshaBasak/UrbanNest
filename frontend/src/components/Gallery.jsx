import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { imageSrc } from '../utils/image';
import { Photo } from './ui';
import { t } from '../i18n';

const Viewer = ({ images, title, start, onClose }) => {
  const [index, setIndex] = useState(start);
  const ref = useRef(null);
  const move = (step) => setIndex((current) => (current + step + images.length) % images.length);
  useEffect(() => ref.current.showModal(), []);

  return (
    <dialog
      ref={ref}
      aria-label={t('Photos of {title}', { title })}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') move(1);
        if (event.key === 'ArrowLeft') move(-1);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between p-4">
          <p aria-live="polite">{t('{n} of {total}', { n: index + 1, total: images.length })}</p>
          <button
            type="button"
            className="icon-btn text-white"
            aria-label={t('Close photos')}
            onClick={() => ref.current.close()}
          >
            <X className="size-6" />
          </button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6">
          <img
            src={imageSrc(images[index], 1600)}
            alt={t('{title}, photo {n}', { title, n: index + 1 })}
            className="max-h-full max-w-full object-contain"
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="icon-btn absolute left-3 bg-black/60 text-white"
                aria-label={t('Previous photo')}
                onClick={() => move(-1)}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                type="button"
                className="icon-btn absolute right-3 bg-black/60 text-white"
                aria-label={t('Next photo')}
                onClick={() => move(1)}
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};

export const Gallery = ({ images, title }) => {
  const [openAt, setOpenAt] = useState(null);
  const shown = images.slice(0, 5);
  const layout =
    shown.length >= 5 ? 'md:grid-cols-4 md:grid-rows-2' : shown.length > 1 ? 'md:grid-cols-2' : '';
  return (
    <div className="relative">
      <div className={`grid gap-2 overflow-hidden rounded-3xl md:h-[30rem] ${layout}`}>
        {(shown.length === 5 ? shown : shown.slice(0, 2)).map((src, index) => (
          <button
            key={src}
            type="button"
            aria-label={t('Open photo {n}', { n: index + 1 })}
            onClick={() => setOpenAt(index)}
            className={`overflow-hidden ${index === 0 ? 'aspect-[4/3] md:aspect-auto' : 'hidden md:block'} ${index === 0 && shown.length === 5 ? 'md:col-span-2 md:row-span-2' : ''}`}
          >
            <Photo
              src={src}
              alt={index === 0 ? title : ''}
              loading={index === 0 ? 'eager' : 'lazy'}
              className="size-full transition duration-300 hover:scale-[1.02]"
            />
          </button>
        ))}
        {!shown.length && <Photo className="aspect-[4/3] w-full md:aspect-auto md:h-full" />}
      </div>
      {images.length > 1 && (
        <button
          type="button"
          className="btn btn-outline btn-sm absolute right-4 bottom-4 shadow-card"
          onClick={() => setOpenAt(0)}
        >
          <Images className="size-4" aria-hidden="true" /> {t('{n} photos', { n: images.length })}
        </button>
      )}
      {openAt !== null && (
        <Viewer images={images} title={title} start={openAt} onClose={() => setOpenAt(null)} />
      )}
    </div>
  );
};
