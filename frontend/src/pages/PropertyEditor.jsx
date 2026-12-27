import { useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProperty, useSaveProperty } from '../api/queries';
import { Seo } from '../components/Seo';
import { Alert, ErrorState, PageHeader, Photo, Spinner } from '../components/ui';
import { Field, SelectField } from '../components/ui/Field';
import { MAX_IMAGES, compressPhotos } from '../utils/image';
import { AMENITIES, AVAILABILITY, PROPERTY_TYPES } from '../utils/options';

const BLANK = {
  title: '',
  description: '',
  location: '',
  type: 'Apartment',
  availabilityStatus: 'Available',
  price: '',
  size: '',
  bedrooms: '',
  bathrooms: '',
  latitude: '',
  longitude: '',
  amenities: [],
  images: [],
};
const NUMBERS = ['price', 'size', 'bedrooms', 'bathrooms', 'latitude', 'longitude'];
const CLEARABLE = ['size', 'latitude', 'longitude'];

// Empty numbers are left out; the ones that may be cleared are sent as null
const toPayload = (form) => {
  const payload = { ...form };
  for (const name of NUMBERS) {
    if (form[name] !== '') payload[name] = Number(form[name]);
    else payload[name] = CLEARABLE.includes(name) ? null : undefined;
  }
  return payload;
};

const PhotoPicker = ({ images, onChange, error }) => {
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState([]);
  const add = async (event) => {
    const files = [...event.target.files];
    event.target.value = ''; // so the same file can be chosen again
    setBusy(true);
    const result = await compressPhotos(files, images);
    setBusy(false);
    setProblems(result.problems);
    onChange(result.images);
  };
  const move = (index, step) => {
    const next = [...images];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    onChange(next);
  };
  return (
    <fieldset>
      <legend className="text-xl font-bold">Photos</legend>
      <p className="mt-1 mb-4 text-sm text-ink-muted">
        Up to {MAX_IMAGES}. The first one is the cover. They are made smaller on your device before
        they are sent.
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((src, index) => (
          <li key={src} className="relative overflow-hidden rounded-xl border">
            <Photo src={src} alt={`Photo ${index + 1}`} className="aspect-[4/3] w-full" />
            <button
              type="button"
              className="absolute top-1.5 right-1.5 rounded-full bg-black/70 p-1.5 text-white"
              aria-label={`Remove photo ${index + 1}`}
              onClick={() => onChange(images.filter((_, i) => i !== index))}
            >
              <X className="size-4" />
            </button>
            <div className="absolute bottom-1.5 left-1.5 flex gap-1">
              {index > 0 && (
                <button
                  type="button"
                  className="rounded-full bg-black/70 p-1.5 text-white"
                  aria-label={`Move photo ${index + 1} earlier`}
                  onClick={() => move(index, -1)}
                >
                  <ArrowLeft className="size-4" />
                </button>
              )}
              {index < images.length - 1 && (
                <button
                  type="button"
                  className="rounded-full bg-black/70 p-1.5 text-white"
                  aria-label={`Move photo ${index + 1} later`}
                  onClick={() => move(index, 1)}
                >
                  <ArrowRight className="size-4" />
                </button>
              )}
            </div>
          </li>
        ))}
        {images.length < MAX_IMAGES && (
          <li>
            <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong/60 text-ink-muted transition hover:border-brand hover:text-brand has-focus-visible:outline-2 has-focus-visible:outline-brand">
              {busy ? (
                <LoaderCircle className="size-7 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="size-7" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold">{busy ? 'Preparing…' : 'Add photos'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                disabled={busy}
                onChange={add}
              />
            </label>
          </li>
        )}
      </ul>
      {(error || problems.length > 0) && (
        <div className="mt-3">
          <Alert>{[error, ...problems].filter(Boolean).join('. ')}</Alert>
        </div>
      )}
    </fieldset>
  );
};

const PropertyForm = ({ property }) => {
  const navigate = useNavigate();
  const save = useSaveProperty(property?._id);
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      Object.entries(BLANK).map(([name, blank]) => [name, property?.[name] ?? blank])
    )
  );
  const fields = save.error?.fields || {};
  const bind = (name) => ({
    value: form[name],
    error: fields[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });
  const amenities = [...new Set([...AMENITIES, ...form.amenities])];
  const toggleAmenity = (name) =>
    setForm({
      ...form,
      amenities: form.amenities.includes(name)
        ? form.amenities.filter((item) => item !== name)
        : [...form.amenities, name],
    });

  return (
    <form
      className="card space-y-10 p-5 sm:p-8"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(toPayload(form), {
          onSuccess: ({ property: saved }) => navigate(`/properties/${saved._id}`),
        });
      }}
    >
      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 text-xl font-bold">The basics</legend>
        <Field
          label="Title"
          required
          minLength={3}
          maxLength={120}
          className="sm:col-span-2"
          placeholder="Sunny two-bedroom near the park"
          {...bind('title')}
        />
        <Field
          as="textarea"
          label="Description"
          required
          minLength={10}
          maxLength={5000}
          rows={6}
          className="sm:col-span-2"
          hint="The light, the building, what is included, and what is nearby."
          {...bind('description')}
        />
        <Field
          label="Location"
          required
          minLength={2}
          maxLength={200}
          placeholder="Dhanmondi, Dhaka"
          {...bind('location')}
        />
        <Field
          label="Rent a month (৳)"
          required
          type="number"
          min="0"
          inputMode="numeric"
          {...bind('price')}
        />
        <SelectField label="Type" options={PROPERTY_TYPES} {...bind('type')} />
        <SelectField label="Status" options={AVAILABILITY} {...bind('availabilityStatus')} />
      </fieldset>
      <PhotoPicker
        images={form.images}
        error={fields.images}
        onChange={(images) => setForm((current) => ({ ...current, images }))}
      />
      <fieldset className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        <legend className="mb-4 text-xl font-bold">Details</legend>
        <Field
          label="Bedrooms"
          type="number"
          min="0"
          max="50"
          step="1"
          inputMode="numeric"
          {...bind('bedrooms')}
        />
        <Field
          label="Bathrooms"
          type="number"
          min="0"
          max="50"
          step="1"
          inputMode="numeric"
          {...bind('bathrooms')}
        />
        <Field label="Size (sq ft)" type="number" min="0" inputMode="numeric" {...bind('size')} />
        <Field
          label="Latitude"
          type="number"
          step="any"
          min="-90"
          max="90"
          hint="Optional, for the map link"
          {...bind('latitude')}
        />
        <Field
          label="Longitude"
          type="number"
          step="any"
          min="-180"
          max="180"
          {...bind('longitude')}
        />
      </fieldset>
      <fieldset>
        <legend className="mb-4 text-xl font-bold">What it offers</legend>
        <div className="flex flex-wrap gap-2.5">
          {amenities.map((name) => (
            <label
              key={name}
              className="chip cursor-pointer has-checked:border-brand has-checked:bg-brand-tint has-checked:text-brand has-focus-visible:outline-2 has-focus-visible:outline-brand"
            >
              <input
                type="checkbox"
                className="accent-brand"
                checked={form.amenities.includes(name)}
                onChange={() => toggleAmenity(name)}
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      {save.error && <Alert>{save.error.message}</Alert>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={save.isPending || !form.images.length}
        >
          {save.isPending ? 'Saving…' : property ? 'Save changes' : 'Publish listing'}
        </button>
      </div>
    </form>
  );
};

const PropertyEditor = () => {
  const { id } = useParams();
  // Always fresh: editing an old copy would undo newer changes
  const {
    data: property,
    isFetchedAfterMount,
    error,
    refetch,
  } = useProperty(id, {
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const title = id ? 'Edit your listing' : 'Add a listing';
  return (
    <div className="wrap max-w-4xl py-10">
      <Seo title={title} noIndex />
      <PageHeader title={title}>
        {!id && 'It is free, and goes live as soon as you publish it.'}
      </PageHeader>
      {error && <ErrorState error={error} onRetry={refetch} />}
      {id && !isFetchedAfterMount && <Spinner />}
      {!error && (!id || isFetchedAfterMount) && <PropertyForm property={property} />}
    </div>
  );
};

export default PropertyEditor;
