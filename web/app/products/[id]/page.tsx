'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Package, Phone } from 'lucide-react'
import { useRequireAuth } from '@/lib/auth'
import { productAPI } from '@/lib/api'
import { formatPrice } from '@/lib/currency'
import { productImageList, resolveMediaUrl } from '@/lib/media'
import { availabilityLabel } from '@/components/DeliveryModeToggle'
import { CONTACT_FOR_PRICE_LABEL } from '@/components/PriceText'
import { isContactPriced } from '@/lib/productCategories'
import Button from '@/components/ui/Button'
import { showToast } from '@/lib/toast'

export default function ProductDetailPage() {
  const { user, isAuthenticated } = useRequireAuth()
  const params = useParams()
  const router = useRouter()
  const productId = Number(params?.id)
  const [product, setProduct] = useState<any>(null)
  const [priceLabel, setPriceLabel] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated || !productId) return
    setLoading(true)
    productAPI
      .getProduct(productId)
      .then((row) => {
        setProduct(row)
        if (!isContactPriced(row)) {
          void formatPrice(Number(row.price) || 0).then(setPriceLabel)
        }
      })
      .catch(() => {
        showToast('Product not found in the live catalog.', 'error')
        router.replace('/products')
      })
      .finally(() => setLoading(false))
  }, [isAuthenticated, productId, router])

  if (!user) return null
  if (loading) return <p className="text-[#8e8e8e]">Loading product…</p>
  if (!product) return null

  const cover = productImageList(product)[0]
  const contact = isContactPriced(product)

  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/products" className="inline-flex items-center gap-2 text-sm text-[#b4b4b4] hover:text-[#ececec]">
        <ArrowLeft className="w-4 h-4" />
        Back to catalog
      </Link>

      <div className="grid md:grid-cols-2 gap-6 bg-[#2f2f2f] border border-[#3d3d3d] rounded-2xl p-4 sm:p-6">
        <div className="rounded-xl bg-[#171717] min-h-[16rem] flex items-center justify-center overflow-hidden">
          {cover ? (
            <img
              src={resolveMediaUrl(cover)}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <Package className="w-16 h-16 text-[#19C37D]" />
          )}
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm text-[#8e8e8e]">
              {product.sku} · {product.category}
            </p>
            <h1 className="text-2xl font-bold text-[#ececec] mt-1">{product.name}</h1>
            <p className="text-sm text-[#b4b4b4] mt-2">
              {availabilityLabel(product.category, product.delivery_mode, product.vendor_country)}
            </p>
          </div>

          {contact ? (
            <div className="flex items-center gap-2 text-[#19C37D]">
              <Phone className="w-5 h-5" />
              <span className="font-semibold">{CONTACT_FOR_PRICE_LABEL}</span>
            </div>
          ) : (
            <p className="text-3xl font-bold text-[#19C37D]">{priceLabel || '…'}</p>
          )}

          <div className="text-sm text-[#b4b4b4] space-y-1">
            <p>Stock: {product.stock ?? 0}</p>
            {product.vendor_name && <p>Vendor: {product.vendor_name}</p>}
            {product.vendor_phone && <p>Phone: {product.vendor_phone}</p>}
          </div>

          {product.description && (
            <p className="text-[#ececec] text-sm leading-relaxed">{product.description}</p>
          )}

          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div className="rounded-xl border border-[#3d3d3d] bg-[#171717] p-3 space-y-1">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key} className="flex gap-2 text-sm">
                  <span className="text-[#8e8e8e] min-w-[7rem]">{key}</span>
                  <span className="text-[#ececec]">{String(value)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/chat">
              <Button>Ask ProcureX about this</Button>
            </Link>
            <Link href="/quotations/create">
              <Button variant="outline">Create quote</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
