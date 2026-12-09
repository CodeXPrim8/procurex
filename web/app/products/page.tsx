'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { useRequireAuth } from '@/lib/auth'
import { productAPI } from '@/lib/api'
import ProductGrid from '@/components/ProductGrid'
import Button from '@/components/ui/Button'
import { showToast } from '@/lib/toast'

export default function ProductsPage() {
  const { user, isAuthenticated } = useRequireAuth()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [products, setProducts] = useState<any[]>([])
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [loading, setLoading] = useState(false)

  const search = async (q = query, cat = category) => {
    if (!isAuthenticated) return
    const term = (q || '').trim() || 'laptop'
    setLoading(true)
    try {
      const results = await productAPI.search(term, cat || undefined)
      setProducts(Array.isArray(results) ? results : [])
    } catch (error: any) {
      showToast(error?.response?.data?.detail || 'Could not search the live catalog.', 'error')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isAuthenticated) return
    void search('laptop', '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated])

  if (!user) return null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#ececec]">Catalog</h1>
        <p className="text-[#b4b4b4] mt-1">
          Live listings from verified vendors — prices and stock come from the database, not demo data.
        </p>
      </div>

      <form
        className="flex flex-col sm:flex-row gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void search()
        }}
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8e8e8e]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search laptops, phones, software…"
            className="w-full min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] pl-10 pr-3 text-[#ececec]"
          />
        </div>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]"
        >
          <option value="">All categories</option>
          <option value="Laptop">Laptop</option>
          <option value="Phone">Phone</option>
          <option value="Tablet">Tablet</option>
          <option value="Monitor">Monitor</option>
          <option value="Software">Software</option>
          <option value="Service">Service</option>
          <option value="Accessories">Accessories</option>
        </select>
        <Button type="submit" isLoading={loading}>
          Search
        </Button>
      </form>

      {loading ? (
        <p className="text-[#8e8e8e]">Searching verified listings…</p>
      ) : (
        <ProductGrid
          products={products}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onSelect={(product) => router.push(`/products/${product.id}`)}
        />
      )}
    </div>
  )
}
