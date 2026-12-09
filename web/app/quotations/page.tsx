'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FileText } from 'lucide-react'
import { useRequireAuth } from '@/lib/auth'
import { quotationAPI } from '@/lib/api'
import QuotationCard from '@/components/QuotationCard'
import BusinessSwitcher from '@/components/BusinessSwitcher'
import { showToast } from '@/lib/toast'
import { getActiveBusinessId, subscribeBusiness } from '@/lib/businessContext'

export default function QuotationsPage() {
  const { user, isAuthenticated } = useRequireAuth()
  const [quotations, setQuotations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [businessId, setBusinessId] = useState<number | null>(null)

  useEffect(() => {
    setBusinessId(getActiveBusinessId())
    return subscribeBusiness(() => setBusinessId(getActiveBusinessId()))
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    setLoading(true)
    quotationAPI
      .getQuotations(businessId || undefined)
      .then((rows) => {
        if (!cancelled) setQuotations(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (!cancelled) showToast('Could not load quotations.', 'error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, businessId])

  if (!user) return null

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#ececec]">Quotations</h1>
          <p className="text-[#b4b4b4] mt-1">Edit, brand, and email quotes for the active business.</p>
        </div>
        <div className="w-full sm:w-72">
          <BusinessSwitcher />
        </div>
      </div>

      {loading ? (
        <p className="text-[#8e8e8e]">Loading quotations…</p>
      ) : quotations.length === 0 ? (
        <div className="bg-[#2f2f2f] border border-[#3d3d3d] rounded-lg p-8 text-center">
          <FileText className="w-10 h-10 text-[#19C37D] mx-auto mb-3" />
          <p className="text-[#ececec] font-medium">No quotations yet</p>
          <p className="text-sm text-[#b4b4b4] mt-1">
            Ask ProcureX in chat to generate a quote for a catalog match.
          </p>
          <Link
            href="/chat"
            className="inline-flex mt-4 min-h-11 items-center px-4 py-2 rounded-lg bg-[#19C37D] text-[#0b0b0b] text-sm font-medium"
          >
            Open chat
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {quotations.map((quotation) => (
            <QuotationCard key={quotation.id} quotation={quotation} />
          ))}
        </div>
      )}
    </div>
  )
}
