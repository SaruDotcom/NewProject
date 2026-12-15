import { type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleDollarSign,
  Package,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import ThokStoreBrand from '@/components/ThokStoreBrand';

type PublicInfoPageType = 'terms' | 'privacy' | 'refund' | 'contact' | 'about' | 'faqs';

const faqItems = [
  {
    question: '1. Is my business data and retailer list completely safe?',
    answer: 'Yes, 100%. Your store is completely private. Your product prices, stock details, and retailer network are encrypted and visible only to you and the retailers you approve. We never share or sell your data to third parties or competitors.',
  },
  {
    question: '2. Can competitors see my wholesale prices?',
    answer: 'No. Unlike public marketplaces, your online store works on a private link. You can control who accesses your catalog and views your pricing, keeping your business rates confidential.',
  },
  {
    question: '3. Do I need a GST number to create my store?',
    answer: "No, it is not mandatory to get started. If your business turnover is below the government's GST threshold limit or you deal in GST-exempt products, you can create your store and start taking orders without a GST number. If you are GST-registered, you can easily add your GSTIN to generate tax-compliant invoices.",
  },
  {
    question: '4. How do my retailers place orders?',
    answer: 'Once you add your products, you get a unique store link. Simply share this link with your retailers on WhatsApp, SMS, or email. They can browse your catalog, check live stock, and place orders directly without needing any complex setup.',
  },
  {
    question: '5. How does the Sales & Credit (Udhaar) management work?',
    answer: 'You can record both cash/online sales and credit sales in one place. The platform automatically tracks pending balances for each retailer, helping you monitor outstanding payments and manage credit limits easily.',
  },
  {
    question: '6. How do I receive payments from my retailers?',
    answer: 'You receive payments directly into your account with zero platform deductions. You have full flexibility to accept payments via UPI, bank transfer (NEFT/RTGS), or cash. Once a retailer pays, they simply upload the payment screenshot or receipt on the platform. After you review and approve the payment, the amount is automatically updated in your sales and credit ledger.',
  },
  {
    question: '7. Do I need technical skills or a laptop to run my store?',
    answer: 'Not at all. The platform is designed to be simple and mobile-friendly. You can upload products, manage inventory, and track orders directly from your smartphone or computer without any coding or technical knowledge.',
  },
  {
    question: '8. Is there any commission on my orders?',
    answer: 'No, we do not charge any commission on your sales. You keep 100% of your profits and deal directly with your retailers.',
  },
];

function PageShell({ title, eyebrow, children }: { title: string; eyebrow: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-tradeflow-gray-50 text-tradeflow-navy">
      <header className="sticky top-0 z-40 border-b border-tradeflow-gray-200 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 lg:px-8" aria-label="Public page navigation">
          <Link to="/" className="flex items-center" aria-label="Thok Store home"><ThokStoreBrand /></Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-lg border border-tradeflow-gray-200 px-3 py-2 text-xs font-bold text-tradeflow-navy transition hover:border-tradeflow-green hover:text-tradeflow-green sm:text-sm">
            <ArrowLeft className="size-4" /> Back to Home
          </Link>
        </nav>
      </header>
      <div className="bg-tradeflow-navy px-5 py-12 text-white sm:py-16 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">{eyebrow}</p>
          <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        </div>
      </div>
      {children}
    </main>
  );
}

function PolicyArticle({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="px-5 py-10 sm:py-14 lg:px-8">
      <article className="mx-auto max-w-4xl rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
        <header className="border-b border-tradeflow-gray-200 pb-6">
          <h2 className="font-heading text-3xl font-extrabold tracking-tight text-tradeflow-navy sm:text-4xl">{title}</h2>
          <p className="mt-2 text-sm font-semibold text-gray-500">Last Updated: December 2026</p>
          <p className="mt-5 text-sm leading-7 text-gray-600">{intro}</p>
        </header>
        <div className="divide-y divide-tradeflow-gray-200">{children}</div>
      </article>
    </div>
  );
}

function PolicySection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="py-6">
      <h3 className="font-heading text-lg font-bold text-tradeflow-navy">{heading}</h3>
      {children}
    </section>
  );
}

function TermsPage() {
  return (
    <PolicyArticle
      title="Terms & Conditions"
      intro='Welcome to Thok Store. By registering an account, creating a private online store, or using our platform and services (collectively, the “Service”), you (“User”, “Wholesaler”, or “Merchant”) agree to be bound by these Terms & Conditions.'
    >
      <PolicySection heading="1. Scope of Service">
        <p className="mt-3 text-sm leading-7 text-gray-600">Thok Store provides a B2B software-as-a-service (SaaS) platform that enables wholesalers, distributors, and manufacturers to create private online stores, manage retailer networks, track inventory, record sales and credit ledgers, and generate business reports.</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600"><li>We are strictly a technology service provider. We are not a marketplace, broker, payment aggregator, logistics provider, or party to any transaction between you and your retailers.</li></ul>
      </PolicySection>
      <PolicySection heading="2. Account Registration & Eligibility">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>You must be at least 18 years old and legally capable of entering into binding contracts under the Indian Contract Act, 1872.</li>
          <li>You agree to provide accurate, current, and complete information during registration and keep your login credentials confidential. You are solely responsible for all activity occurring under your account.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="3. Tax & Regulatory Compliance (GST)">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>You are solely responsible for determining whether your business turnover or product category requires Goods and Services Tax (GST) registration under Indian law.</li>
          <li>If you operate without a GST number under applicable exemption limits or for GST-exempt goods, you warrant that your business complies with all relevant government guidelines.</li>
          <li>You are fully responsible for the accuracy of your tax rates, invoices, e-way bills, and statutory filings.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="4. Transactions, Payments & Credit (Udhaar) Ledger">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Direct Settlement:</strong> All payments for orders placed through your private store are settled directly between you and your retailers via offline or external methods (such as UPI, NEFT/RTGS, or cash). Thok Store does not hold, process, or guarantee funds.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Payment Proof & Ledger:</strong> While retailers may upload payment receipts/screenshots for your review, you are solely responsible for verifying actual receipt of funds in your bank account or cash register before approving payments in the system.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Credit Risk:</strong> Our ledger and credit tracking tools are provided strictly for record-keeping convenience. Thok Store bears zero liability for delayed payments, bad debts, or credit disputes between you and your retailers.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="5. Data Ownership & Privacy">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Your Data Belongs to You:</strong> You retain 100% ownership of all business data you upload, including product catalogs, pricing, inventory levels, and retailer contact lists (“User Data”).</li>
          <li>We do not sell, rent, or expose your private store data or pricing to competitors or unauthorized third parties. Your data is handled strictly in accordance with our Privacy Policy.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="6. Acceptable Use & Prohibited Items">
        <p className="mt-3 text-sm leading-7 text-gray-600">You agree not to use the platform to sell, list, or distribute any illegal, counterfeit, restricted, or prohibited goods under Indian law (including narcotics, unlicensed pharmaceuticals, hazardous materials, or infringing products). We reserve the right to suspend or terminate accounts violating this policy without prior notice.</p>
      </PolicySection>
      <PolicySection heading="7. Subscription Fees & Termination">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>If you subscribe to a paid plan, fees are billed in advance as per your selected billing cycle. Unless required by law or stated in our Refund & Cancellation Policy, subscription fees are non-refundable.</li>
          <li>You may stop using the Service at any time. Upon termination, you may request an export of your business data within 30 days before permanent deletion.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="8. Limitation of Liability & Disclaimer">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>The Service is provided on an “as-is” and “as-available” basis. While we strive for high uptime and data security, we do not guarantee uninterrupted or error-free operation.</li>
          <li>To the maximum extent permitted by law, Thok Store shall not be liable for any indirect, incidental, or consequential damages, including loss of profits, lost business data, or disputes with your retailers.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="9. Governing Law & Jurisdiction">
        <p className="mt-3 text-sm leading-7 text-gray-600">These Terms & Conditions shall be governed by and construed in accordance with the laws of India. Any disputes arising out of or relating to these Terms shall be subject to the exclusive jurisdiction of the courts located in Jaipur, Rajasthan.</p>
      </PolicySection>
      <PolicySection heading="10. Contact Us">
        <p className="mt-3 text-sm leading-7 text-gray-600">If you have any questions regarding these Terms & Conditions, please contact us at:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
          <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
          <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
          <li><strong className="font-semibold text-tradeflow-navy">Location:</strong> Jaipur, Rajasthan, India</li>
        </ul>
      </PolicySection>
    </PolicyArticle>
  );
}

function PrivacyPage() {
  return (
    <PolicyArticle title="Privacy Policy — Thok Store" intro="At Thok Store, your business privacy is our top priority. This Privacy Policy explains in simple terms what information we collect, how we use it, and how we keep it safe.">
      <PolicySection heading="1. Information We Collect">
        <p className="mt-3 text-sm leading-7 text-gray-600">To run your private online store and manage your wholesale business, we only collect essential information:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Account Details:</strong> Your name, business name, phone number, email address, and optional GST details.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Business Data:</strong> Products, pricing, stock levels, retailer lists, orders, payment proofs, and credit ledger entries that you or your retailers upload.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Basic Technical Data:</strong> Device type, browser info, and login activity to keep your account secure and improve app performance.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="2. How We Use Your Information">
        <p className="mt-3 text-sm leading-7 text-gray-600">We use your data strictly to provide and improve Thok Store services:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>To set up and run your private online store link.</li>
          <li>To help you track orders, inventory, sales, and credit (udhaar) ledgers.</li>
          <li>To send important updates, order alerts, or customer support messages.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="3. Strict Data Privacy (No Selling or Sharing)">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Your Data Stays Yours:</strong> We never sell, rent, or trade your business data, product rates, or retailer network to third parties, advertisers, or competitors.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Private Store Access:</strong> Your catalog and pricing are visible only to you and the retailers you share your store link with or approve.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Trusted Service Providers:</strong> We only use secure cloud hosting and essential communication tools (like SMS/email/WhatsApp APIs) under strict confidentiality to run the platform smoothly.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="4. Data Security"><p className="mt-3 text-sm leading-7 text-gray-600">We use standard encryption and secure servers to protect your account and business records from unauthorized access. However, please keep your login password and OTPs confidential on your end.</p></PolicySection>
      <PolicySection heading="5. Your Control Over Your Data"><p className="mt-3 text-sm leading-7 text-gray-600">You have complete control over your business information. You can edit, update, or delete your products and retailer records anytime from your dashboard. If you ever wish to close your account and delete your data permanently, simply contact our support team.</p></PolicySection>
      <PolicySection heading="6. Policy Updates"><p className="mt-3 text-sm leading-7 text-gray-600">As Thok Store grows and adds new features, we may update this Privacy Policy. Any major changes will be shared on our website or via email/WhatsApp.</p></PolicySection>
      <PolicySection heading="7. Contact Us">
        <p className="mt-3 text-sm leading-7 text-gray-600">If you have any questions about your data or privacy, feel free to contact us directly:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
          <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
          <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
          <li><strong className="font-semibold text-tradeflow-navy">Location:</strong> Jaipur, Rajasthan, India</li>
        </ul>
      </PolicySection>
    </PolicyArticle>
  );
}

function RefundPage() {
  return (
    <PolicyArticle title="Refund & Cancellation Policy — Thok Store" intro="Thank you for choosing Thok Store. Please read our Refund and Cancellation Policy carefully before subscribing to any paid plan or service on our platform.">
      <PolicySection heading="1. Free Trial / Early Access"><p className="mt-3 text-sm leading-7 text-gray-600">If you are using Thok Store under a free plan or free trial period, no charges apply, and you may stop using the service at any time without any cancellation fee.</p></PolicySection>
      <PolicySection heading="2. Subscription Cancellation">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>You can cancel your paid subscription anytime from your account dashboard or by contacting our support team at <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a> or WhatsApp at +91 97271 57676.</li>
          <li>Once cancelled, your plan will remain active until the end of your current billing cycle, and you will not be billed for the next cycle.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="3. Refund Policy for Subscriptions">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">No Partial Refunds:</strong> Subscription fees paid for monthly or annual plans are generally non-refundable once the plan is activated. We do not provide pro-rata refunds for unused days after cancellation.</li>
          <li><strong className="font-semibold text-tradeflow-navy">Duplicate or Failed Transactions:</strong> If your account was charged twice by mistake, or if money was deducted for a failed payment without plan activation, we will verify the transaction and issue a 100% refund within 5–7 business days to your original payment method.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="4. Order & Payment Refunds Between Wholesalers and Retailers">
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li>Thok Store is strictly a B2B software platform and does not collect, hold, or process payments for goods ordered between wholesalers and retailers.</li>
          <li>Any product returns, order cancellations, or payment refunds between a wholesaler and their retailer must be settled directly between both parties. Thok Store is not responsible for issuing refunds for trade transactions.</li>
        </ul>
      </PolicySection>
      <PolicySection heading="5. Need Help?">
        <p className="mt-3 text-sm leading-7 text-gray-600">For any billing, cancellation, or refund-related questions, please contact us:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
          <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
          <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
          <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
        </ul>
      </PolicySection>
    </PolicyArticle>
  );
}

function AboutPage() {
  return (
    <PageShell title="Built to Empower Wholesale Businesses in the Digital Era" eyebrow="About Us">
      <div className="bg-tradeflow-navy px-5 pb-12 text-white lg:px-8">
        <div className="mx-auto max-w-5xl space-y-4 text-sm leading-7 text-white/80 sm:text-base">
          <p>Wholesale trade is the backbone of commerce, yet most wholesalers still face a tough choice: stick to time-consuming phone calls, WhatsApp messages, and manual registers—or join crowded public marketplaces that expose their pricing and customer lists to competitors.</p>
          <p>We started with a simple belief: technology should help you grow your business, not take control away from you.</p>
        </div>
      </div>
      <div className="mx-auto max-w-7xl space-y-8 px-5 py-12 sm:space-y-10 sm:py-16 lg:px-8">
        <section className="rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-6 sm:p-8">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">Who We Are</h2>
          <p className="mt-4 max-w-5xl text-sm leading-7 text-gray-600 sm:text-base">We are a dedicated B2B platform built specifically for wholesalers, distributors, and manufacturers. Our all-in-one digital system gives you your own private online store, helping you manage your retailer network, track inventory, streamline orders, and keep your sales and credit (udhaar) ledger organized—all from one simple dashboard.</p>
        </section>
        <section>
          <h2 className="mb-5 font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">What Makes Us Different</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Store, title: 'Your Brand, Your Store', text: 'You get your own private store link to share directly with your trusted retailers. No middlemen, no marketplace clutter.' },
              { icon: ShieldCheck, title: '100% Data Privacy', text: 'Your product rates, stock levels, and retailer relationships belong strictly to you. We never share or expose your data to third parties or competitors.' },
              { icon: CircleDollarSign, title: 'Built for Real Wholesale Workflows', text: 'From flexible offline payments (UPI, bank transfer, cash) with instant ledger updates to easy retailer credit tracking, every feature is designed around how wholesale businesses actually operate.' },
              { icon: Users, title: 'Simple & Accessible', text: 'No technical skills or heavy setup required. Whether you run a growing distribution agency or an established wholesale enterprise, you can go live in minutes.' },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title} className="flex gap-4 rounded-xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-6">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tradeflow-green/10 text-tradeflow-green"><Icon className="size-5" /></span>
                <div><h3 className="font-heading text-base font-bold text-tradeflow-navy">{title}</h3><p className="mt-2 text-sm leading-6 text-gray-600">{text}</p></div>
              </article>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-tradeflow-green/20 bg-tradeflow-green/5 p-6 sm:p-8">
          <h2 className="font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">Our Mission</h2>
          <p className="mt-4 max-w-5xl text-sm leading-7 text-gray-600 sm:text-base">Our mission is to make digital commerce simple, private, and profitable for every wholesaler—giving you complete control over your business operations so you can focus on building stronger retailer relationships and scaling faster.</p>
        </section>
      </div>
    </PageShell>
  );
}

function FaqsPage() {
  return (
    <PageShell title="Frequently Asked Questions (FAQs)" eyebrow="FAQs">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:py-16 lg:px-8">
        <div className="space-y-3">
          {faqItems.map(({ question, answer }) => (
            <details key={question} className="group rounded-xl border border-tradeflow-gray-200 bg-white shadow-sm open:border-tradeflow-green/30">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-4 font-heading text-sm font-bold text-tradeflow-navy outline-none focus-visible:ring-2 focus-visible:ring-tradeflow-green sm:px-5 sm:text-base [&::-webkit-details-marker]:hidden">
                <span>{question}</span><ChevronDown className="size-4 shrink-0 text-tradeflow-green transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="border-t border-tradeflow-gray-200 px-4 py-4 text-sm leading-6 text-gray-600 sm:px-5"><p>{answer}</p></div>
            </details>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

function ContactPage() {
  const handleDemoBooking = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const phone = String(formData.get('phone') || '').trim();
    if (!/^\d{10}$/.test(phone)) return;
    const businessCategory = String(formData.get('businessCategory') || '').trim();
    const clientSay = String(formData.get('clientSay') || '').trim();
    const message = [
      'Contact Us / Book a Free Demo — Thok Store',
      `Your Name: ${String(formData.get('name') || '').trim()}`,
      `Business / Firm Name: ${String(formData.get('businessName') || '').trim()}`,
      `Phone / WhatsApp Number: ${phone}`,
      `City / Market: ${String(formData.get('city') || '').trim()}`,
      ...(businessCategory ? [`Business Category: ${businessCategory}`] : []),
      ...(clientSay ? [`Client say: ${clientSay}`] : []),
    ].join('\n');
    window.location.assign(`https://wa.me/919461923285?text=${encodeURIComponent(message)}`);
  };

  return (
    <PageShell title="Let’s Take Your Wholesale Business Online — Together" eyebrow="Contact Us / Book a Free Demo — Thok Store">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:py-14 lg:px-8">
        <p className="-mt-4 mb-8 max-w-3xl text-sm leading-7 text-gray-600 sm:text-base">Have questions about how Thok Store works, or want a quick 10-minute walkthrough before creating your private store? Our team is here to help you get started smoothly.</p>
        <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_0.8fr]">
          <article className="rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-heading text-xl font-extrabold tracking-tight text-tradeflow-navy sm:text-2xl">Option 1: Book a Free 1-on-1 Demo</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">See how easily you can set up your private catalog, share links with retailers on WhatsApp, and manage your credit (udhaar) ledger.</p>
            <form onSubmit={handleDemoBooking} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-bold text-tradeflow-navy">Your Name<input name="name" type="text" required autoComplete="name" placeholder="e.g., Rajesh Sharma" className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
                <label className="block text-xs font-bold text-tradeflow-navy">Business / Firm Name<input name="businessName" type="text" required autoComplete="organization" placeholder="e.g., Sharma Traders" className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
                <label className="block text-xs font-bold text-tradeflow-navy">Phone / WhatsApp Number<input name="phone" type="tel" required autoComplete="tel-national" inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} placeholder="10-digit mobile number" className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
                <label className="block text-xs font-bold text-tradeflow-navy">City / Market<input name="city" type="text" required autoComplete="address-level2" placeholder="e.g., Jaipur" className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
                <label className="block text-xs font-bold text-tradeflow-navy sm:col-span-2">Business Category<span className="ml-1 font-normal text-gray-500">(Optional: FMCG, Garments, Electronics, Kirana, Hardware, etc.)</span><input name="businessCategory" type="text" placeholder="Optional: FMCG, Garments, Electronics, Kirana, Hardware, etc." className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
                <label className="block text-xs font-bold text-tradeflow-navy sm:col-span-2">Client say<textarea name="clientSay" rows={3} className="mt-2 w-full resize-y rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15" /></label>
              </div>
              <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-tradeflow-green px-5 py-3 text-sm font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-green-hover sm:w-auto">Book My Free Demo <ArrowRight className="size-4" /></button>
              <p className="text-xs leading-5 text-gray-500">No pressure, no technical jargon — just a simple walkthrough tailored to your business.</p>
            </form>
          </article>
          <aside className="rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-5 sm:p-7">
            <h2 className="font-heading text-xl font-extrabold tracking-tight text-tradeflow-navy sm:text-2xl">Option 2: Talk to Us Directly</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">Prefer chatting on WhatsApp or calling directly? Reach out to our onboarding & support team anytime during business hours.</p>
            <div className="mt-6 space-y-4 text-sm">
              <p><span className="block text-xs font-bold text-gray-500">WhatsApp & Call Support:</span><a href="tel:+919461923285" className="mt-1 inline-block font-bold text-tradeflow-navy hover:text-tradeflow-green">+91 9461923285</a></p>
              <a href="https://wa.me/919461923285" target="_blank" rel="noopener noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-tradeflow-green px-4 py-3 text-sm font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-green-hover">Chat on WhatsApp <ArrowRight className="size-4" /></a>
              <p><span className="block text-xs font-bold text-gray-500">Email Support:</span><a href="mailto:support@thokstore.com" className="mt-1 inline-block break-all font-bold text-tradeflow-navy hover:text-tradeflow-green">support@thokstore.com</a></p>
              <p><span className="block text-xs font-bold text-gray-500">Support Hours:</span><span className="mt-1 inline-block text-gray-700">Monday – Saturday | 10:00 AM – 7:00 PM IST</span></p>
              <p><span className="block text-xs font-bold text-gray-500">Location:</span><span className="mt-1 inline-block text-gray-700">Jaipur, Rajasthan, India</span></p>
            </div>
          </aside>
        </div>
        <section className="mt-10 sm:mt-12">
          <h2 className="text-center font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy sm:text-3xl">Why Book a Demo?</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Package, title: 'Fast Setup Help', text: 'We help you understand how to upload your first products in minutes.' },
              { icon: ShieldCheck, title: 'Privacy Walkthrough', text: 'See how your wholesale rates and retailer list stay 100% private.' },
              { icon: Wallet, title: 'Ledger & Order Flow', text: 'Learn how retailer payment proofs and credit tracking work in real time.' },
            ].map(({ icon: Icon, title, text }) => (
              <article key={title} className="flex gap-4 rounded-xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-tradeflow-green/10 text-tradeflow-green"><Icon className="size-5" /></span>
                <div><h3 className="font-heading text-sm font-bold text-tradeflow-navy">{title}</h3><p className="mt-2 text-sm leading-6 text-gray-600">{text}</p></div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

export default function PublicInfoPage({ page }: { page: PublicInfoPageType }) {
  if (page === 'terms') return <PageShell title="Terms & Conditions" eyebrow="Thok Store Legal"><TermsPage /></PageShell>;
  if (page === 'privacy') return <PageShell title="Privacy Policy" eyebrow="Thok Store Privacy"><PrivacyPage /></PageShell>;
  if (page === 'refund') return <PageShell title="Refund & Cancellation Policy" eyebrow="Thok Store Billing"><RefundPage /></PageShell>;
  if (page === 'contact') return <ContactPage />;
  if (page === 'about') return <AboutPage />;
  return <FaqsPage />;
}
