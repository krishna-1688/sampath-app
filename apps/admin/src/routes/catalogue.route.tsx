import { createRoute, useParams } from '@tanstack/react-router';
import { t, type Lang } from "@sampath/shared";
import { Route as rootRoute } from './__root';
import { ProductsPage } from './products';
import { ProductFormPage } from './products.form';
import { CategoriesPage } from './categories';
import { SuppliersPage } from './suppliers';
import { PricesPage } from './prices';
import { ImportPage } from './import';
import { PhotoUploader } from '../components/PhotoUploader';
import { useCategories, useImport, usePrices, useProductForm, useProducts, useSuppliers } from '../features/catalogue/useCatalogue';
import { getCatalogueService, getUploadPorts } from '../boardService';
import { uploadProductPhoto } from '../lib/upload';
import { useLang } from '../lang';

const no = () => Promise.reject(new Error('no service'));
// Without a connected service every call fails and each screen shows its own load error.
const NO = new Proxy({}, { get: () => no }) as never;
const svc = () => getCatalogueService() ?? NO;

export function ProductsRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const p = useProducts({ api: svc() });
  const nav = t(lang).admin.catalogue.nav;
  return <ProductsPage lang={lang} categories={p.categories} suppliers={p.suppliers} rows={p.rows} total={p.total} filter={p.filter} categoryId={p.categoryId} supplierId={p.supplierId} q={p.q} error={p.error}
    onFilter={p.setFilter} onCategory={p.setCategoryId} onSupplier={p.setSupplierId} onSearch={p.setQ} onMore={() => void p.more()} onRetry={() => void p.reload()}
    openHref={(id) => `/products/${id}`} newHref="/products/new" moreLinks={[{ href: "/categories", label: nav.categories }, { href: "/prices", label: nav.prices }, { href: "/import", label: nav.import }]} />;
}

export function ProductFormRoute({ lang: given, id }: { lang?: Lang; id: string | null }) {
  const lang = useLang(given);
  const f = useProductForm({ api: svc(), id });
  const ports = getUploadPorts();
  const savedImages = f.data?.images ?? [];
  const photoSlot = (
    <PhotoUploader lang={lang} productId={id} images={savedImages as never} sizes={(f.data?.variants ?? []).map((v) => ({ id: v.id, size_label: v.size_label }))}
      upload={(file) => (ports ? uploadProductPhoto(file, id!, ports) : Promise.reject(new Error('no upload')))}
      onAdd={(variantId, thumb, detail) => f.addPhoto(variantId, thumb, detail).then(() => undefined)}
      onDelete={(rowId) => f.deletePhoto(rowId).then(() => undefined)} onReorder={(ids) => f.reorderPhotos(ids).then(() => undefined)} />
  );
  // A new product is saved first; then the page for it opens so photos can be added.
  const onSave = (input: Parameters<typeof f.save>[0]) => void f.save(input).then((pid) => { if (pid && !id) window.location.assign(`/products/${pid}`); });
  return <ProductFormPage key={`${f.data?.product.id ?? 'new'}-${f.version}`} lang={lang} data={f.data} photos={f.photos} categories={f.categories} suppliers={f.suppliers} busy={f.busy} error={f.error} saved={f.saved} onSave={onSave} backHref="/products" photoSlot={photoSlot} />;
}

export function CategoriesRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const c = useCategories({ api: svc() });
  return <CategoriesPage lang={lang} categories={c.categories} error={c.error} busy={c.busy} onSave={(x) => c.save(x)} onDelete={(id) => void c.remove(id)} onMove={(id, d) => void c.move(id, d)} />;
}

export function SuppliersRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const s = useSuppliers({ api: svc() });
  return <SuppliersPage lang={lang} suppliers={s.suppliers} error={s.error} note={s.note} busy={s.busy} onSave={(x) => s.save(x)} onDelayed={(id, d) => void s.setDelayed(id, d)} />;
}

export function PricesRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const p = usePrices({ api: svc() });
  const latest = p.rows.map((r) => r.updated_at).sort().at(-1);
  const setAt = latest ? new Date(latest).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : null;
  return <PricesPage lang={lang} rows={p.rows} setAt={setAt} error={p.error} note={p.note} busy={p.busy} onSave={(c) => p.save(c)} />;
}

export function ImportRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const i = useImport({ api: svc() });
  return <ImportPage lang={lang} categories={i.categories} suppliers={i.suppliers.map((s) => ({ id: s.id, name: s.name }))} error={i.error} doneCount={i.done} busy={i.busy} onImport={(p) => void i.run(p as never)} templateHref="/import-template.csv" />;
}

function FormFromParams() {
  const { id } = useParams({ strict: false }) as { id: string };
  return <ProductFormRoute id={id === 'new' ? null : id} />;
}
export const ProductsIndexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/products', component: () => <ProductsRoute /> });
export const ProductFormRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/products/$id', component: FormFromParams });
export const CategoriesRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/categories', component: () => <CategoriesRoute /> });
export const SuppliersRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/suppliers', component: () => <SuppliersRoute /> });
export const PricesRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/prices', component: () => <PricesRoute /> });
export const ImportRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/import', component: () => <ImportRoute /> });
