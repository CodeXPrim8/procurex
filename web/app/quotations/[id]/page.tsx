'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Download, Eye, FileCheck, LayoutList, Mail, Plus, Receipt, Trash2, UserPlus } from 'lucide-react'
import { useRequireAuth } from '@/lib/auth'
import { businessAPI, quotationAPI } from '@/lib/api'
import { formatPrice } from '@/lib/currency'
import { documentKind, documentNoun, downloadQuotationPdf } from '@/components/QuotationCard'
import QuotePdfCanvas from '@/components/QuotePdfCanvas'
import QuoteDealPanel from '@/components/QuoteDealPanel'
import { showToast } from '@/lib/toast'
import Button from '@/components/ui/Button'

function parseEmails(value: string) {
  return value
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes('@'))
}

function naira(value: any) {
  return Math.round(Number(value) || 0)
}

function roundPct(value: number) {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 100) / 100
}

function parsePercent(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed || trimmed === '-' || trimmed === '.') return 0
  return roundPct(Number(trimmed) || 0)
}

function lineCost(item: any) {
  return naira(item?.cost_price ?? item?.unit_price)
}

function pctFromPrices(cost: number, sell: number) {
  const costNaira = naira(cost)
  if (!costNaira) return 0
  return roundPct(((naira(sell) - costNaira) / costNaira) * 100)
}

function sellFromCost(cost: number, percent: number) {
  return Math.round(naira(cost) * (1 + roundPct(percent) / 100))
}

function pricedLine(item: any, patch: Record<string, any> = {}) {
  const next = { ...item, ...patch }
  const cost = lineCost(next)
  const sell = naira(next.unit_price)
  return {
    ...next,
    cost_price: cost,
    unit_price: sell,
    profit_percent: pctFromPrices(cost, sell),
  }
}

function lineFromPercent(item: any, percent: number) {
  const cost = lineCost(item)
  const pct = roundPct(percent)
  return {
    ...item,
    cost_price: cost,
    profit_percent: pct,
    unit_price: sellFromCost(cost, pct),
  }
}

function itemsTotals(items: any[]) {
  const rows = items || []
  const cost = rows.reduce((sum, item) => sum + lineCost(item) * (Number(item.quantity) || 1), 0)
  const sell = rows.reduce((sum, item) => sum + naira(item.unit_price) * (Number(item.quantity) || 1), 0)
  return { cost, sell, profit: sell - cost, percent: pctFromPrices(cost, sell) }
}

function quoteMoney(items: any[], vatPct: number) {
  const internals = itemsTotals(items)
  const rate = Number.isFinite(vatPct) ? vatPct : 7.5
  const vat = Math.round(internals.sell * (rate || 0) / 100)
  return { ...internals, subtotal: internals.sell, vat, total: internals.sell + vat }
}

function quoteWithItems(prev: any, items: any[]) {
  const totals = itemsTotals(items)
  return { ...prev, items, profit_percent: totals.percent }
}

const emptyCustomer = { name: '', email: '', phone: '', company: '', address: '' }
const COVERS = {
  quote: 'Please find the attached quotation for your kind review.',
  invoice: 'Please find the attached invoice.',
  receipt: 'Please find the attached receipt. Thank you for your payment.',
}

function coverNote(notes?: string, kind = 'quote') {
  const text = (notes || '').trim()
  const key = documentKind({ document_kind: kind })
  if (!text || text.toLowerCase().startsWith('issued from procurex chat')) return COVERS[key]
  return text
}

export default function QuotationDetailPage() {
  const { user, isAuthenticated } = useRequireAuth()
  const params = useParams()
  const quotationId = Number(params?.id)
  const [quotation, setQuotation] = useState<any>(null)
  const [businesses, setBusinesses] = useState<any[]>([])
  const [totalLabel, setTotalLabel] = useState('')
  const [to, setTo] = useState('')
  const [cc, setCc] = useState('')
  const [busy, setBusy] = useState<'save' | 'pdf' | 'view' | 'send' | 'customer' | 'convert' | 'paid' | null>(null)
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [newCustomer, setNewCustomer] = useState(emptyCustomer)
  const [pdfView, setPdfView] = useState(true)
  const [dealOpen, setDealOpen] = useState(false)

  const load = async () => {
    const row = await quotationAPI.getQuotation(quotationId)
    const items = (row.items || []).map((item: any) => pricedLine(item))
    const vat = row.vat_percent == null || row.vat_percent === '' ? 7.5 : Number(row.vat_percent)
    setQuotation(
      quoteWithItems(
        {
          ...row,
          notes: coverNote(row.notes, row.document_kind),
          vat_percent: Number.isFinite(vat) ? vat : 7.5,
          valid_days: Number(row.valid_days) || 14,
          template_kind: row.template_kind || 'modern',
        },
        items
      )
    )
    const recipients = Array.isArray(row.recipient_emails) ? row.recipient_emails : []
    setTo(
      [row.customer_email, ...recipients]
        .filter(Boolean)
        .filter((item, index, all) => all.indexOf(item) === index)
        .join(', ')
    )
    setCc((row.cc_emails || []).join(', '))
  }

  const reloadBusinesses = async () => {
    const rows = await businessAPI.list()
    setBusinesses(Array.isArray(rows) ? rows : [])
  }

  useEffect(() => {
    if (!isAuthenticated || !quotationId) return
    void load().catch(() => showToast('Quotation not found.', 'error'))
    void reloadBusinesses().catch(() => {})
  }, [isAuthenticated, quotationId])

  const internals = useMemo(() => itemsTotals(quotation?.items || []), [quotation])
  const money = useMemo(
    () => quoteMoney(quotation?.items || [], Number(quotation?.vat_percent)),
    [quotation]
  )

  useEffect(() => {
    setTotalLabel(`₦${money.total.toLocaleString('en-NG')}`)
    void formatPrice(money.total).then(setTotalLabel)
  }, [money.total])

  useEffect(() => {
    if (!quotation) return
    const paid = Boolean(quotation.paid_at)
    if (paid || (typeof window !== 'undefined' && window.location.hash === '#deal')) {
      setDealOpen(true)
    }
  }, [quotation?.id, quotation?.paid_at, quotation?.document_kind])

  if (!user) return null
  if (!quotation) return <p className="text-[#8e8e8e]">Loading quotation…</p>

  const activeBusiness = businesses.find((item) => item.id === quotation.business_id) || businesses[0]
  const customers = activeBusiness?.clients || []

  const fillCustomer = (customer: any) => {
    if (!customer) return
    setQuotation((prev: any) => ({
      ...prev,
      client_id: customer.id,
      customer_name: customer.company || customer.name,
      customer_email: customer.email || prev.customer_email,
      customer_phone: customer.phone || '',
      customer_address: customer.address || prev.customer_address || '',
    }))
    if (customer.email) setTo(customer.email)
  }

  const persist = async () => {
    const emails = parseEmails(to)
    const kind = documentKind(quotation)
    const saved = await quotationAPI.update(quotation.id, {
      customer_name: quotation.customer_name,
      customer_email: emails[0] || quotation.customer_email || undefined,
      customer_phone: quotation.customer_phone,
      customer_address: quotation.customer_address,
      notes: coverNote(quotation.notes, kind),
      template_kind: quotation.template_kind,
      vat_percent: Number(quotation.vat_percent) || 0,
      valid_days: Number(quotation.valid_days) || 14,
      profit_percent: internals.percent,
      business_id: quotation.business_id || activeBusiness?.id || undefined,
      client_id: quotation.client_id || undefined,
      recipient_emails: emails,
      cc_emails: parseEmails(cc),
      items: (quotation.items || []).map((item: any) => {
        const priced = pricedLine(item)
        return {
          id: item.id,
          product_id: item.product_id,
          vendor_product_id: item.vendor_product_id,
          product_name: item.product_name,
          quantity: Number(item.quantity) || 1,
          cost_price: priced.cost_price,
          profit_percent: priced.profit_percent,
          unit_price: priced.unit_price,
          specifications: item.specifications,
          vendor: item.vendor || undefined,
        }
      }),
    })
    const next = quoteWithItems(
      {
        ...saved,
        vat_percent: saved.vat_percent == null ? Number(quotation.vat_percent) || 0 : Number(saved.vat_percent),
        valid_days: Number(saved.valid_days) || Number(quotation.valid_days) || 14,
      },
      (saved.items || []).map((item: any) => pricedLine(item))
    )
    setQuotation(next)
    return next
  }

  const save = async () => {
    setBusy('save')
    try {
      await persist()
      showToast(`${documentNoun(quotation) === 'quote' ? 'Quote' : documentNoun(quotation)[0].toUpperCase() + documentNoun(quotation).slice(1)} saved. PDF updated.`, 'success')
    } catch (error: any) {
      showToast(error?.response?.data?.detail || `Could not save that ${documentNoun(quotation)}.`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const onView = async () => {
    setPdfView(true)
    setBusy('view')
    try {
      await persist()
    } catch (error: any) {
      showToast(error?.response?.data?.detail || `Could not open that ${documentNoun(quotation)} PDF.`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const onDownload = async () => {
    setBusy('pdf')
    try {
      const latest = await persist()
      await downloadQuotationPdf(latest)
    } catch {
      showToast(`Could not download that ${documentNoun(quotation)} PDF.`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const onSend = async () => {
    const emails = parseEmails(to)
    if (!emails.length) {
      showToast('Add at least one recipient email.', 'error')
      return
    }
    setBusy('send')
    try {
      const latest = await persist()
      await quotationAPI.send(latest.id, { to: emails, cc: parseEmails(cc) })
      setQuotation((prev: any) => (prev && prev.status === 'draft' ? { ...prev, status: 'sent' } : prev))
      showToast(`${documentNoun(latest) === 'quote' ? 'Quote' : documentNoun(latest)[0].toUpperCase() + documentNoun(latest).slice(1)} emailed.`, 'success')
    } catch (error: any) {
      showToast(error?.response?.data?.detail || `Could not send that ${documentNoun(quotation)}.`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const onConvert = async (kind: 'invoice' | 'receipt') => {
    setBusy('convert')
    try {
      await persist()
      const converted = await quotationAPI.convert(quotation.id, kind)
      const items = (converted.items || []).map((item: any) => pricedLine(item))
      setQuotation(quoteWithItems({ ...converted, notes: coverNote(converted.notes, converted.document_kind) }, items))
      showToast(
        kind === 'receipt'
          ? 'Converted to receipt and marked paid.'
          : 'Converted to invoice. Mark paid after the customer pays.',
        'success'
      )
    } catch (error: any) {
      showToast(error?.response?.data?.detail || `Could not convert this quote to an ${kind}.`, 'error')
    } finally {
      setBusy(null)
    }
  }

  const onMarkPaid = async () => {
    setBusy('paid')
    try {
      await persist()
      const paid = await quotationAPI.markPaid(quotation.id)
      const items = (paid.items || []).map((item: any) => pricedLine(item))
      setQuotation(quoteWithItems({ ...paid, notes: coverNote(paid.notes, paid.document_kind) }, items))
      setDealOpen(true)
      showToast('Marked as paid. Vendor details are unlocked in Deal.', 'success')
    } catch (error: any) {
      showToast(error?.response?.data?.detail || 'Could not mark that invoice as paid.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const createCustomer = async () => {
    if (!newCustomer.name.trim()) {
      showToast('Enter the customer name.', 'error')
      return
    }
    const businessId = quotation.business_id || activeBusiness?.id
    if (!businessId) {
      showToast('Choose a business first.', 'error')
      return
    }
    setBusy('customer')
    try {
      const created = await businessAPI.createClient(businessId, {
        name: newCustomer.name.trim(),
        email: newCustomer.email.trim() || undefined,
        phone: newCustomer.phone.trim() || undefined,
        company: newCustomer.company.trim() || undefined,
        address: newCustomer.address.trim() || undefined,
      })
      await reloadBusinesses()
      fillCustomer({ ...newCustomer, ...created })
      setAddingCustomer(false)
      setNewCustomer(emptyCustomer)
      showToast('Customer saved and filled on this quote.', 'success')
    } catch (error: any) {
      showToast(error?.response?.data?.detail || 'Could not save that customer.', 'error')
    } finally {
      setBusy(null)
    }
  }

  const updateItem = (index: number, patch: any) => {
    setQuotation((prev: any) => {
      const items = [...(prev.items || [])]
      items[index] = { ...items[index], ...patch }
      return quoteWithItems(prev, items)
    })
  }

  const updateLinePrices = (index: number, kind: 'percent' | 'sell', raw: string) => {
    setQuotation((prev: any) => {
      const items = [...(prev.items || [])]
      const current = items[index] || {}
      if (kind === 'percent') {
        items[index] = lineFromPercent(current, parsePercent(raw))
      } else {
        items[index] = pricedLine(current, { unit_price: naira(raw) })
      }
      return quoteWithItems(prev, items)
    })
  }

  const kind = documentKind(quotation)
  const noun = documentNoun(quotation)
  const titleNoun = noun === 'quote' ? 'quotation' : noun

  return (
    <div className={`${pdfView ? 'max-w-5xl' : 'max-w-4xl'} mx-auto space-y-6`}>
      <Link href="/quotations" className="text-sm text-[#19C37D] hover:underline">
        ← All quotations
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#8e8e8e]">Formal {titleNoun}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#ececec]">{quotation.quotation_number}</h1>
          <p className="text-[#b4b4b4] mt-1 capitalize">
            {kind !== 'quote' ? kind : quotation.status} · {quotation.business_name || activeBusiness?.name || 'Your business'}
            {quotation.source_number && kind !== 'quote' ? ` · from ${quotation.source_number}` : ''}
          </p>
        </div>
        <p className="text-2xl font-bold text-[#ececec]">{totalLabel || '…'}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()} isLoading={busy === 'save'}>
          Save {noun}
        </Button>
        <Button
          variant={pdfView ? 'primary' : 'secondary'}
          onClick={() => void onView()}
          isLoading={busy === 'view'}
        >
          <Eye className="w-4 h-4 mr-2" />
          View {noun}
        </Button>
        <Button variant={pdfView ? 'secondary' : 'outline'} onClick={() => setPdfView(false)}>
          <LayoutList className="w-4 h-4 mr-2" />
          Form
        </Button>
        <Button variant="secondary" onClick={() => void onDownload()} isLoading={busy === 'pdf'}>
          <Download className="w-4 h-4 mr-2" />
          Download PDF
        </Button>
        <Button variant="secondary" onClick={() => void onSend()} isLoading={busy === 'send'}>
          <Mail className="w-4 h-4 mr-2" />
          Email {noun}
        </Button>
        <Button variant="outline" onClick={() => setDealOpen((value) => !value)}>
          Deal
        </Button>
      </div>

      {pdfView ? (
        <QuotePdfCanvas
          quotation={quotation}
          business={activeBusiness}
          money={money}
          onPatch={(patch) => setQuotation({ ...quotation, ...patch })}
          onUpdateItem={updateItem}
          onUpdateUnitPrice={(index, raw) => updateLinePrices(index, 'sell', raw)}
          onRemoveLine={(index) =>
            setQuotation((prev: any) =>
              quoteWithItems(
                prev,
                (prev.items || []).filter((_: any, i: number) => i !== index)
              )
            )
          }
          onAddLine={() =>
            setQuotation((prev: any) =>
              quoteWithItems(prev, [
                ...(prev.items || []),
                pricedLine({ product_name: 'New item', quantity: 1, cost_price: 0, unit_price: 0 }),
              ])
            )
          }
        />
      ) : (
      <div className="bg-[#2f2f2f] border border-[#3d3d3d] rounded-lg overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-[#171717] text-[#b4b4b4]">
            <tr>
              <th className="text-left px-3 py-3 font-medium">Description</th>
              <th className="text-right px-3 py-3 font-medium w-20">Qty</th>
              <th className="text-right px-3 py-3 font-medium w-32">Unit price</th>
              <th className="text-right px-3 py-3 font-medium w-32">Amount</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {(quotation.items || []).map((item: any, index: number) => (
              <tr key={item.id || index} className="border-t border-[#3d3d3d]">
                <td className="px-3 py-2">
                  <input
                    value={item.product_name || ''}
                    onChange={(event) => updateItem(index, { product_name: event.target.value })}
                    className="w-full bg-transparent text-[#ececec]"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    type="number"
                    min={1}
                    value={item.quantity}
                    onChange={(event) => updateItem(index, { quantity: Math.max(1, naira(event.target.value) || 1) })}
                    className="w-full bg-transparent text-right text-[#ececec] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </td>
                <td className="px-3 py-2">
                  <label className="flex items-center justify-end gap-1">
                    <span className="text-[#8e8e8e]">₦</span>
                    <input
                      inputMode="numeric"
                      value={naira(item.unit_price).toLocaleString('en-NG')}
                      onChange={(event) => updateLinePrices(index, 'sell', event.target.value.replace(/[^\d]/g, ''))}
                      className="w-full bg-transparent text-right text-[#ececec] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </label>
                </td>
                <td className="px-3 py-2 text-right text-[#ececec]">
                  <LineMoney amount={naira(item.unit_price) * (Number(item.quantity) || 1)} />
                </td>
                <td className="px-2">
                  <button
                    type="button"
                    aria-label="Remove line"
                    onClick={() =>
                      setQuotation((prev: any) =>
                        quoteWithItems(
                          prev,
                          (prev.items || []).filter((_: any, i: number) => i !== index)
                        )
                      )
                    }
                    className="text-[#8e8e8e] hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="w-full text-left px-4 py-3 text-sm text-[#19C37D] inline-flex items-center gap-2"
          onClick={() =>
            setQuotation((prev: any) =>
              quoteWithItems(prev, [
                ...(prev.items || []),
                pricedLine({ product_name: 'New item', quantity: 1, cost_price: 0, unit_price: 0 }),
              ])
            )
          }
        >
          <Plus className="w-4 h-4" />
          Add line
        </button>
        <div className="grid grid-cols-3 gap-2 px-4 py-3 border-t border-[#3d3d3d] text-sm">
          <MoneyStat label="Subtotal" amount={money.subtotal} />
          <div>
            <label className="text-[#8e8e8e]">
              VAT %
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={Number.isFinite(Number(quotation.vat_percent)) ? Number(quotation.vat_percent) : 7.5}
                onChange={(event) => setQuotation({ ...quotation, vat_percent: Number(event.target.value) || 0 })}
                className="mt-1 w-full bg-transparent text-[#ececec] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </label>
            <p className="text-[#ececec] font-medium mt-1">
              <LineMoney amount={money.vat} />
            </p>
          </div>
          <MoneyStat label="Total" amount={money.total} />
        </div>
      </div>
      )}

      <QuoteDealPanel
        quotation={quotation}
        paid={Boolean(quotation.paid_at)}
        open={dealOpen}
        onToggle={() => setDealOpen((value) => !value)}
        internals={internals}
        onUpdateLinePrices={updateLinePrices}
      />

      <div className="grid sm:grid-cols-2 gap-3 bg-[#2f2f2f] border border-[#3d3d3d] rounded-lg p-4">
        <label className="text-sm text-[#b4b4b4]">
          Business
          <select
            value={quotation.business_id || activeBusiness?.id || ''}
            onChange={(event) => {
              const id = Number(event.target.value) || null
              const business = businesses.find((item) => item.id === id)
              const vat = business?.vat_percent
              setQuotation({
                ...quotation,
                business_id: id,
                client_id: null,
                vat_percent: vat == null || vat === '' ? quotation.vat_percent : Number(vat),
              })
            }}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          >
            {businesses.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-[#b4b4b4]">
          Template
          <select
            value={quotation.template_kind || 'modern'}
            onChange={(event) => setQuotation({ ...quotation, template_kind: event.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          >
            <option value="modern">Modern</option>
            <option value="classic">Classic</option>
            <option value="compact">Compact</option>
          </select>
        </label>

        <div className="sm:col-span-2 space-y-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm text-[#b4b4b4] flex-1 min-w-[16rem]">
              Customer
              <select
                value={quotation.client_id || ''}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === '__new') {
                    setAddingCustomer(true)
                    return
                  }
                  const customer = customers.find((item: any) => String(item.id) === value)
                  fillCustomer(customer)
                }}
                className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
              >
                <option value="">Choose a saved customer</option>
                {customers.map((item: any) => (
                  <option key={item.id} value={item.id}>
                    {item.company ? `${item.name} · ${item.company}` : item.name}
                  </option>
                ))}
                <option value="__new">+ New customer</option>
              </select>
            </label>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddingCustomer(true)}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              New customer
            </Button>
          </div>
          {addingCustomer && (
            <div className="grid sm:grid-cols-2 gap-2 rounded-lg border border-[#3d3d3d] bg-[#171717] p-3">
              <p className="sm:col-span-2 text-sm text-[#ececec]">New customer details fill this quote automatically.</p>
              <input className="min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]" placeholder="Name" value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} />
              <input className="min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]" placeholder="Company" value={newCustomer.company} onChange={(e) => setNewCustomer({ ...newCustomer, company: e.target.value })} />
              <input className="min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]" placeholder="Email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} />
              <input className="min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]" placeholder="Phone" value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} />
              <input className="sm:col-span-2 min-h-11 rounded-lg bg-[#2f2f2f] border border-[#3d3d3d] px-3 text-[#ececec]" placeholder="Address" value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} />
              <div className="sm:col-span-2 flex gap-2">
                <Button onClick={() => void createCustomer()} isLoading={busy === 'customer'}>Save customer</Button>
                <Button variant="ghost" onClick={() => { setAddingCustomer(false); setNewCustomer(emptyCustomer) }}>Cancel</Button>
              </div>
            </div>
          )}
        </div>

        {!pdfView && (
        <>
        <label className="text-sm text-[#b4b4b4]">
          Customer name
          <input
            value={quotation.customer_name || ''}
            onChange={(event) => setQuotation({ ...quotation, customer_name: event.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="text-sm text-[#b4b4b4]">
          Phone
          <input
            value={quotation.customer_phone || ''}
            onChange={(event) => setQuotation({ ...quotation, customer_phone: event.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="text-sm text-[#b4b4b4] sm:col-span-2">
          Address
          <input
            value={quotation.customer_address || ''}
            onChange={(event) => setQuotation({ ...quotation, customer_address: event.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        </>
        )}
        <label className="text-sm text-[#b4b4b4] sm:col-span-2">
          Send to (comma-separated emails)
          <input
            value={to}
            onChange={(event) => setTo(event.target.value)}
            placeholder="client@company.com, finance@company.com"
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="text-sm text-[#b4b4b4] sm:col-span-2">
          Cc
          <input
            value={cc}
            onChange={(event) => setCc(event.target.value)}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="text-sm text-[#b4b4b4] sm:col-span-2">
          Message
          <textarea
            value={quotation.notes || ''}
            onChange={(event) => setQuotation({ ...quotation, notes: event.target.value })}
            rows={8}
            placeholder={COVERS[kind]}
            className="mt-1 w-full rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 py-2 text-[#ececec]"
          />
          <span className="block mt-1 text-xs text-[#8e8e8e]">This is the body of the email sent with the PDF.</span>
        </label>
      </div>

      {kind !== 'receipt' && (
        <div className="flex flex-wrap items-center gap-2">
          {kind === 'quote' && (
            <>
              <Button variant="outline" onClick={() => void onConvert('invoice')} isLoading={busy === 'convert'}>
                <FileCheck className="w-4 h-4 mr-2" />
                Convert to invoice
              </Button>
              <Button variant="outline" onClick={() => void onConvert('receipt')} isLoading={busy === 'convert'}>
                <Receipt className="w-4 h-4 mr-2" />
                Convert to receipt (paid)
              </Button>
              <p className="text-sm text-[#8e8e8e]">
                Invoice = unpaid bill. Receipt or Mark paid unlocks vendor contacts in Deal.
              </p>
            </>
          )}
          {kind === 'invoice' && (
            <>
              {!quotation.paid_at && (
                <Button onClick={() => void onMarkPaid()} isLoading={busy === 'paid'}>
                  <FileCheck className="w-4 h-4 mr-2" />
                  Mark as paid
                </Button>
              )}
              <Button variant="outline" onClick={() => void onConvert('receipt')} isLoading={busy === 'convert'}>
                <Receipt className="w-4 h-4 mr-2" />
                Convert to receipt
              </Button>
              <p className="text-sm text-[#8e8e8e]">
                {quotation.paid_at
                  ? 'Payment recorded. You can still issue a receipt PDF.'
                  : 'Mark paid after the customer pays, or issue a receipt.'}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function LineMoney({ amount }: { amount: number }) {
  const [text, setText] = useState(`₦${amount.toLocaleString('en-NG')}`)
  useEffect(() => {
    setText(`₦${amount.toLocaleString('en-NG')}`)
    void formatPrice(amount).then(setText)
  }, [amount])
  return <span>{text}</span>
}

function MoneyStat({ label, amount }: { label: string; amount: number }) {
  const [text, setText] = useState('')
  useEffect(() => {
    setText(`₦${amount.toLocaleString('en-NG')}`)
    void formatPrice(amount).then(setText)
  }, [amount])
  return (
    <div>
      <p className="text-[#8e8e8e]">{label}</p>
      <p className="text-[#ececec] font-medium">{text || '…'}</p>
    </div>
  )
}
