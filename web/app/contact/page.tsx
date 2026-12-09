'use client'

import { useState } from 'react'
import Link from 'next/link'
import api from '@/lib/api'
import Button from '@/components/ui/Button'
import Logo from '@/components/Logo'
import { showToast } from '@/lib/toast'

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await api.post('/contact', form)
      showToast('Message sent. We will get back to you.', 'success')
      setForm({ name: '', email: '', company: '', message: '' })
    } catch (error: any) {
      showToast(
        error?.response?.data?.detail || 'Could not send that message. Try again or email us directly.',
        'error'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 py-4">
      <div className="space-y-3 text-center">
        <div className="flex justify-center">
          <Logo className="h-9" />
        </div>
        <h1 className="text-3xl font-bold text-[#ececec]">Talk to ProcureX</h1>
        <p className="text-[#b4b4b4]">
          Sales, enterprise onboarding, or vendor partnerships. No mock demo inbox — this goes to the ProcureX team when email is configured.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-3 bg-[#2f2f2f] border border-[#3d3d3d] rounded-2xl p-5">
        <label className="block text-sm text-[#b4b4b4]">
          Name
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="block text-sm text-[#b4b4b4]">
          Work email
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="block text-sm text-[#b4b4b4]">
          Company
          <input
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="mt-1 w-full min-h-11 rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 text-[#ececec]"
          />
        </label>
        <label className="block text-sm text-[#b4b4b4]">
          How can we help?
          <textarea
            required
            rows={6}
            minLength={10}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="mt-1 w-full rounded-lg bg-[#171717] border border-[#3d3d3d] px-3 py-2 text-[#ececec]"
          />
        </label>
        <Button type="submit" isLoading={busy} className="w-full">
          Send message
        </Button>
      </form>

      <p className="text-center text-sm text-[#8e8e8e]">
        Prefer chat?{' '}
        <Link href="/chat" className="text-[#19C37D] hover:underline">
          Ask ProcureX
        </Link>
      </p>
    </div>
  )
}
