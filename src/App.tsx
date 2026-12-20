import { useEffect } from 'react'
import { Layout } from './components/Layout'
import { useProducts } from './lib/data'
import { useRoute } from './lib/router'
import { SearchPage } from './pages/SearchPage'
import { ProductPage } from './pages/ProductPage'
import { SubmitPage } from './pages/SubmitPage'
import { AboutPage } from './pages/AboutPage'
import { AdminPage } from './pages/AdminPage'
import { ContactPage } from './pages/ContactPage'
import { contactHref } from './lib/contact'

export default function App() {
  const { path, params } = useRoute()
  const data = useProducts()
  const products = data.status === 'ready' ? data.products : []

  useEffect(() => {
    if (!path.startsWith('/product/') && path !== '/') window.scrollTo({ top: 0 })
  }, [path])

  let page: React.ReactNode
  if (path === '/submit') page = <SubmitPage products={products} />
  else if (path === '/about') page = <AboutPage />
  else if (path === '/admin') page = <AdminPage />
  else if (path === '/contact') page = <ContactPage key={params.toString()} params={params} />
  else if (data.status === 'loading') page = <p className="mx-auto max-w-6xl px-4 py-16 text-ink-soft">Loading products…</p>
  else if (data.status === 'error')
    page = (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="font-display text-3xl font-bold">The product list didn’t load</h1>
        <p className="mt-2 text-ink-soft">{data.message} Check your connection and reload the page.</p>
        <p className="mt-2 text-ink-soft">
          Still not working?{' '}
          <a className="underline" href={contactHref(data.message)}>
            Let me know
          </a>
          .
        </p>
      </div>
    )
  else if (path.startsWith('/product/')) {
    const id = decodeURIComponent(path.slice('/product/'.length))
    page = <ProductPage key={id} product={products.find((p) => p.id === id)} openReport={params.get('report') === '1'} />
  } else page = <SearchPage products={products} params={params} />

  const titles: Record<string, string> = { '/submit': 'Add a product', '/about': 'About', '/admin': 'Admin', '/contact': 'Contact' }
  useEffect(() => {
    document.title = titles[path] ? `${titles[path]} | palmfree` : 'palmfree: UK products without palm oil'
  })

  return <Layout path={path}>{page}</Layout>
}
