'use client'

import Link from 'next/link'
import { CheckCircle2, Sparkles, ArrowUpRight } from 'lucide-react'
import Button from '@/components/ui/Button'
import Logo from '@/components/Logo'

const plans = [
  {
    name: 'Starter',
    tag: 'Available now',
    price: 'Free',
    billing: '',
    description: 'Full ProcureX workspace while card billing is being wired.',
    features: [
      'Signed-in AI chat against live vendor catalog',
      'Formal quotations, invoices, and receipts',
      'Businesses, clients, and Deal internals after payment',
      'Vendor onboarding and admin KYC review',
    ],
    ctaLabel: 'Open ProcureX',
    ctaHref: '/register',
    highlighted: true,
  },
  {
    name: 'Pro',
    tag: 'Coming soon',
    price: 'Contact sales',
    billing: '',
    description: 'Paid seat billing is not live yet. Talk to us if you need volume seats or SLAs.',
    features: [
      'Seat-based billing (Paystack / card) — not enabled yet',
      'Priority support commitments',
      'Team workspace controls',
      'Usage reporting for procurement teams',
    ],
    ctaLabel: 'Talk to sales',
    ctaHref: '/contact',
    highlighted: false,
  },
  {
    name: 'Enterprise',
    tag: 'Custom',
    price: 'Let’s talk',
    billing: '',
    description: 'Dedicated onboarding, integrations, and compliance for large buying teams.',
    features: [
      'Dedicated account help',
      'Custom integrations & SLAs',
      'Multi-entity vendor management',
      'Advanced compliance controls',
    ],
    ctaLabel: 'Book a conversation',
    ctaHref: '/contact',
    highlighted: false,
  },
]

const faqs = [
  {
    question: 'Is ProcureX free today?',
    answer:
      'Yes. Core chat, catalog, quotes, and vendor tools are available without a paid plan while online billing is unfinished.',
  },
  {
    question: 'Can I pay by card now?',
    answer:
      'Not yet. Customer quote payment is recorded with Mark as paid / receipt after you collect funds outside ProcureX. SaaS subscription billing will use a payment provider next.',
  },
  {
    question: 'How do I reach sales?',
    answer: 'Use the Contact page. Messages go to the ProcureX team when SMTP/Resend is configured.',
  },
]

export default function UpgradePage() {
  return (
    <div className="py-8 sm:py-12 lg:py-16 space-y-12 sm:space-y-16">
      <section className="text-center space-y-6">
        <div className="flex justify-center">
          <Logo className="h-9 sm:h-10" />
        </div>
        <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full border border-[#3d3d3d] text-[#19C37D] bg-[#171717] text-sm font-semibold">
          <Sparkles className="w-4 h-4" />
          Honest pricing
        </span>
        <div className="space-y-4 max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#ececec] tracking-tight">
            Use ProcureX now. Paid plans when billing is real.
          </h1>
          <p className="text-lg text-[#b4b4b4]">
            No fake “$59/month” checkout. Starter is free today; Pro and Enterprise start with a conversation.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/register" className="w-full sm:w-auto">
              <Button className="w-full sm:w-auto flex items-center justify-center gap-2">
                Get started
                <ArrowUpRight className="w-4 h-4" />
              </Button>
            </Link>
            <Link href="/contact" className="w-full sm:w-auto">
              <Button variant="outline" className="w-full sm:w-auto">
                Talk to sales
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`relative rounded-2xl border p-6 bg-[#2f2f2f] flex flex-col ${
              plan.highlighted ? 'border-[#19C37D] ring-1 ring-[#19C37D]/30' : 'border-[#3d3d3d]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm uppercase tracking-wide text-[#8e8e8e]">{plan.name}</p>
                <p className="text-3xl font-bold text-[#ececec] mt-2">{plan.price}</p>
                {plan.billing ? <p className="text-sm text-[#8e8e8e]">{plan.billing}</p> : null}
              </div>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#171717] text-[#19C37D]">
                {plan.tag}
              </span>
            </div>
            <p className="text-sm text-[#b4b4b4] mt-4 flex-1">{plan.description}</p>
            <ul className="mt-6 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-[#b4b4b4]">
                  <CheckCircle2 className="w-4 h-4 text-[#19C37D] mt-0.5 shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
            <Link href={plan.ctaHref} className="mt-8">
              <Button className="w-full" variant={plan.highlighted ? 'primary' : 'outline'}>
                {plan.ctaLabel}
              </Button>
            </Link>
          </div>
        ))}
      </section>

      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="text-2xl font-bold text-[#ececec] text-center">FAQ</h2>
        {faqs.map((item) => (
          <div key={item.question} className="rounded-xl border border-[#3d3d3d] bg-[#2f2f2f] p-4">
            <p className="font-semibold text-[#ececec]">{item.question}</p>
            <p className="text-sm text-[#b4b4b4] mt-2">{item.answer}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
