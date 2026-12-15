import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Building2,
  Check,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  Link2,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { WholesalerProvider } from '@/context/WholesalerContext';
import { LoginForm } from '@/app/login/page';
import { RegisterForm } from '@/app/register/page';
import { BRAND_NAME } from '@/config/brand';
import ThokStoreBrand from '@/components/ThokStoreBrand';
import { clearAuthToken, getAuthToken, type SubscriptionPlan, default as api } from '@/lib/api';

const landingCopy = {
  hero: {
    label: 'Private B2B Business Platform',
    headline: 'Your Business.\nYour Store.\nYour Way.',
    subtext: 'Create your own online wholesale store, manage your retailers, track orders and simplify your daily business operations.',
    primaryButton: 'Create Your Store',
    secondaryButton: 'See How It Works',
  },
  metadata: {
    title: `${BRAND_NAME} · B2B Wholesale Business Online`,
    description: 'Add retailers online, share your wholesale catalog, and manage B2B orders, stock, payments and bills in one place.',
  },
  features: [
    { icon: Store, title: 'Private Online Store', text: 'Your own business identity and store link.' },
    { icon: Users, title: 'Retailer Management', text: 'Manage your own retailer network.' },
    { icon: Package, title: 'Orders & Inventory', text: 'Track stock and orders in one place.' },
    { icon: CreditCard, title: 'Sales & Credit', text: 'Manage sales, credit and outstanding payments.' },
    { icon: BarChart3, title: 'Business Reports', text: 'Get insights to make better decisions.' },
    { icon: ShieldCheck, title: 'Secure & Private', text: 'Your data stays with you. Always.' },
  ],
  steps: [
    { icon: Users, title: 'Register', text: 'Create your business account.' },
    { icon: Store, title: 'Build Your Store', text: 'Set up your online store with your brand.' },
    { icon: Package, title: 'Add Products', text: 'Upload your products, prices and stock.' },
    { icon: Link2, title: 'Share Your Link', text: 'Share with retailers via WhatsApp, social media or email.' },
    { icon: TrendingUp, title: 'Manage & Grow', text: 'Track orders, sales, payments and more.' },
  ],
};

const steps = landingCopy.steps;
const features = landingCopy.features;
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

function setMeta(name: string, content: string, property = false) {
  const selector = property ? `meta[property="${name}"]` : `meta[name="${name}"]`;
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    if (property) element.setAttribute('property', name);
    else element.name = name;
    document.head.appendChild(element);
  }
  element.content = content;
}

function AuthModal({
  tab,
  setTab,
  inviteToken,
  onClose,
  onSuccess,
}: {
  tab: 'register' | 'login';
  setTab: (value: 'register' | 'login') => void;
  inviteToken: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [registrationEmail, setRegistrationEmail] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.querySelector<HTMLElement>('button, input, a[href], select, textarea')?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const nodes = [...dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled])',
      )];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, tab]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-tradeflow-navy/70 p-3 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-heading"
        className="relative max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-tradeflow-gray-200 bg-white/95 px-5 py-3 pr-14 backdrop-blur">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-tradeflow-green">Welcome to {BRAND_NAME}</p>
            <h2 id="auth-modal-heading" className="text-lg font-extrabold text-tradeflow-navy">
              Sign in or create an account
            </h2>
          </div>
          <div className="relative z-0 mx-auto -mt-px h-2 w-[96%] rounded-b-xl bg-gradient-to-b from-gray-300 to-gray-400 shadow-lg" />
          <div className="landing-float absolute -bottom-7 right-2 z-30 hidden w-40 rounded-[1.8rem] border-[5px] border-tradeflow-navy bg-white p-2 text-tradeflow-navy shadow-2xl sm:block md:right-0 md:w-48">
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-tradeflow-gray-200" />
            <div className="rounded-xl bg-sky-50 p-2.5">
              <div className="flex items-center justify-between"><Store className="size-4 text-tradeflow-green" /><span className="text-[8px] font-bold">Your Store</span><ShoppingBag className="size-3.5" /></div>
              <div className="mt-2 rounded-lg bg-gradient-to-br from-blue-100 to-emerald-100 p-3 text-center"><Package className="mx-auto size-8 text-tradeflow-green" /><span className="mt-1 block text-[8px] font-bold">New arrivals</span></div>
              <div className="mt-2 grid grid-cols-2 gap-1.5"><div className="rounded-md border bg-white p-2"><span className="block h-7 rounded bg-amber-100" /><span className="mt-1 block h-1.5 w-4/5 rounded bg-gray-200" /></div><div className="rounded-md border bg-white p-2"><span className="block h-7 rounded bg-sky-100" /><span className="mt-1 block h-1.5 w-4/5 rounded bg-gray-200" /></div></div>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close sign-in dialog" className="absolute right-3 top-2 z-40 rounded-full p-2 text-tradeflow-navy hover:bg-tradeflow-gray-100">
            <span aria-hidden="true" className="text-2xl leading-5">×</span>
          </button>
        </div>
        <div className="sticky top-[65px] z-[9] flex border-b border-tradeflow-gray-200 bg-white">
          {(['register', 'login'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={`flex-1 border-b-2 px-4 py-3 text-sm font-bold capitalize transition-colors ${
                tab === value ? 'border-tradeflow-green text-tradeflow-navy' : 'border-transparent text-gray-500 hover:text-tradeflow-navy'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="p-2 sm:p-4">
          {tab === 'register'
            ? <RegisterForm embedded inviteToken={inviteToken} onGoToLogin={(email) => {
                setRegistrationEmail(email);
                setTab('login');
              }} />
            : <LoginForm
                embedded
                initialEmail={registrationEmail}
                registrationComplete={Boolean(registrationEmail)}
                onSuccess={onSuccess}
              />}
          <p className="pb-3 text-center text-xs text-gray-500">
            Trouble opening this form? <Link to="/login" className="font-bold text-tradeflow-green underline underline-offset-2">Open the login page</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

function LandingContent() {
  const navigate = useNavigate();
  const [modalTab, setModalTab] = useState<'register' | 'login' | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState<'checking' | 'loggedIn' | 'loggedOut'>(getAuthToken() ? 'checking' : 'loggedOut');
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [subscriptionPlanError, setSubscriptionPlanError] = useState('');
  const [subscriptionPlanLoading, setSubscriptionPlanLoading] = useState(true);
  const loggedIn = authStatus === 'loggedIn';
  const yearlySubscriptionPlans = subscriptionPlans.filter((plan) => plan.billingPeriod === 'YEARLY');
  const inviteToken = new URLSearchParams(window.location.search).get('invite') || '';
  const wholesalerReferralCode = new URLSearchParams(window.location.search).get('wholesaler_ref')?.trim().toUpperCase() || '';

  useEffect(() => {
    let active = true;
    void api.getPublicSubscriptionPlan()
      .then((response) => {
        if (active) setSubscriptionPlans(response.data.plans);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Unable to load subscription plan for the landing page.', error);
        setSubscriptionPlanError('Subscription plan details are temporarily unavailable.');
      })
      .finally(() => {
        if (active) setSubscriptionPlanLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthStatus('loggedOut');
      return;
    }

    let active = true;
    const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '');
    if (!baseUrl) {
      console.error('Cannot validate the saved login: VITE_API_BASE_URL is not configured.');
      setAuthStatus('loggedOut');
      return;
    }

    void fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) {
          clearAuthToken();
          if (active) {
            setAuthStatus('loggedOut');
            navigate(wholesalerReferralCode
              ? `/register?wholesaler_ref=${encodeURIComponent(wholesalerReferralCode)}`
              : '/register', { replace: true });
          }
          return;
        }
        const result = await response.json();
        if (active) {
          if (result?.success && result?.data) setAuthStatus('loggedIn');
          else {
            clearAuthToken();
            setAuthStatus('loggedOut');
            navigate(wholesalerReferralCode
              ? `/register?wholesaler_ref=${encodeURIComponent(wholesalerReferralCode)}`
              : '/register', { replace: true });
          }
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Unable to validate the saved login.', error);
        setAuthStatus('loggedOut');
      });

    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    document.title = landingCopy.metadata.title;
    setMeta('description', landingCopy.metadata.description);
    setMeta('og:title', landingCopy.metadata.title, true);
    setMeta('og:description', landingCopy.metadata.description, true);
    setMeta('og:type', 'website', true);

    const params = new URLSearchParams(window.location.search);
    const values = {
      wholesaler_utm_source: params.get('utm_source')?.slice(0, 100),
      wholesaler_utm_medium: params.get('utm_medium')?.slice(0, 100),
      wholesaler_utm_campaign: params.get('utm_campaign')?.slice(0, 100),
    };
    try {
      for (const [key, value] of Object.entries(values)) {
        if (value) localStorage.setItem(key, value);
      }
    } catch (error) {
      console.error('Unable to save campaign attribution in local storage.', error);
    }
  }, []);

  useEffect(() => {
    const elements = [...document.querySelectorAll<HTMLElement>('.landing-reveal')];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const dismissModal = () => setModalTab(null);

  const authSuccess = () => {
    setModalTab(null);
    navigate('/dashboard', { replace: true });
  };

  const showModal = (tab: 'register' | 'login') => {
    setModalTab(tab);
    setMobileMenuOpen(false);
  };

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
    <main className="min-h-screen bg-white text-tradeflow-navy">
      <style>{`
        html { scroll-behavior: smooth; scroll-padding-top: 4rem; }
        section[id] { scroll-margin-top: 4rem; }
        .landing-reveal { opacity: 0; transform: translateY(14px); transition: opacity .45s ease, transform .45s ease; }
        .landing-reveal.is-visible { opacity: 1; transform: translateY(0); }
        @keyframes landingFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        .landing-float { animation: landingFloat 5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .landing-reveal, .landing-reveal.is-visible { opacity: 1; transform: none; transition: none; }
          .landing-motion, .landing-float { animation: none !important; transition: none !important; }
        }
      `}</style>
      <header className="sticky top-0 z-40 border-b border-tradeflow-gray-200 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 lg:px-8" aria-label="Main navigation">
          <a href="#home" className="flex items-center gap-2.5" aria-label={`${BRAND_NAME} home`}>
            <ThokStoreBrand />
          </a>
          <button type="button" className="rounded-lg p-2 md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileMenuOpen}>
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className={`${mobileMenuOpen ? 'absolute left-0 right-0 top-full flex flex-col border-b bg-white p-4 shadow-lg' : 'hidden'} items-center gap-6 text-sm font-semibold md:static md:flex md:flex-row md:border-0 md:bg-transparent md:p-0 md:shadow-none`}>
            <a onClick={() => setMobileMenuOpen(false)} href="#home" className="hover:text-tradeflow-green">Home</a>
            <a onClick={() => setMobileMenuOpen(false)} href="#features" className="hover:text-tradeflow-green">Features</a>
            <a onClick={() => setMobileMenuOpen(false)} href="#pricing" className="hover:text-tradeflow-green">Pricing</a>
            <a onClick={() => setMobileMenuOpen(false)} href="#how-it-works" className="hover:text-tradeflow-green">How It Works</a>
            <Link onClick={() => setMobileMenuOpen(false)} to="/about" className="hover:text-tradeflow-green">About</Link>
            {loggedIn ? (
              <Link to="/dashboard" className="text-tradeflow-green hover:underline">Go to Dashboard</Link>
            ) : (
              <>
                <button type="button" onClick={() => showModal('login')} className="hover:text-tradeflow-green">Login</button>
                <button type="button" onClick={() => showModal('register')} className="rounded-xl bg-tradeflow-green px-4 py-2.5 font-bold text-tradeflow-navy transition hover:bg-tradeflow-green-hover">Get Started</button>
              </>
            )}
          </div>
        </nav>
      </header>

      <section id="home" className="relative isolate overflow-hidden bg-gradient-to-br from-tradeflow-navy via-[#174a57] to-tradeflow-green text-white">
        <div className="pointer-events-none absolute -right-24 -top-28 size-96 rounded-full bg-sky-300/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-44 left-[38%] size-96 rounded-full bg-tradeflow-green/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,.8) 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
        <div className="pointer-events-none absolute inset-0 hidden overflow-hidden text-white/[0.08] lg:block" aria-hidden="true">
          <Package className="absolute left-[6%] top-1/4 size-9" />
          <Truck className="absolute right-[7%] top-1/4 size-12" />
          <BarChart3 className="absolute bottom-1/4 left-[46%] size-10" />
          <CircleDollarSign className="absolute bottom-1/3 right-[41%] size-8" />
        </div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div className="relative z-10 landing-reveal">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-100 shadow-sm"><ShieldCheck className="size-4" />{landingCopy.hero.label}</span>
            <h1 className="mt-6 max-w-2xl whitespace-pre-line font-heading text-4xl font-extrabold leading-[1.14] tracking-[-0.035em] sm:text-5xl lg:text-[3.61rem]">{landingCopy.hero.headline}</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/80 sm:text-lg">{landingCopy.hero.subtext}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {loggedIn ? (
                <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-tradeflow-navy shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-50">Go to Dashboard <ArrowRight className="size-4" /></Link>
              ) : (
                <>
                  <button type="button" onClick={() => showModal('register')} className="inline-flex items-center gap-2 rounded-xl bg-tradeflow-green px-5 py-3 font-bold text-tradeflow-navy shadow-lg transition hover:-translate-y-0.5 hover:bg-tradeflow-green-hover">{landingCopy.hero.primaryButton} <ArrowRight className="size-4" /></button>
                  <a href="#how-it-works" className="inline-flex items-center rounded-xl border border-white/30 bg-white/10 px-5 py-3 font-bold text-white transition hover:bg-white/20">{landingCopy.hero.secondaryButton}</a>
                </>
              )}
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-white/85">
              {[
                { icon: ShieldCheck, text: 'Private Store' },
                { icon: Package, text: 'Easy Management' },
                { icon: CircleDollarSign, text: 'Affordable Plans' },
              ].map(({ icon: Icon, text }) => <span key={text} className="inline-flex items-center gap-2"><Icon className="size-4 text-emerald-200" />{text}</span>)}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-2xl landing-reveal" aria-label="Laptop product catalogue with mobile storefront preview">
            <div className="relative z-10 w-[91%] pt-4 sm:w-[94%]">
              <div className="rounded-t-[1.25rem] border-[5px] border-b-0 border-slate-800 bg-slate-800 p-[3px] shadow-[0_24px_55px_rgba(4,18,31,0.42)] sm:rounded-t-[1.6rem] sm:border-[7px] sm:p-1">
                <div className="overflow-hidden rounded-t-lg bg-slate-50 text-slate-700 sm:rounded-t-xl">
                  <div className="flex h-7 items-center justify-between border-b border-slate-200 bg-white px-3 sm:h-9 sm:px-4">
                    <span className="flex items-center gap-1.5"><i className="size-1.5 rounded-full bg-rose-400" /><i className="size-1.5 rounded-full bg-amber-300" /><i className="size-1.5 rounded-full bg-emerald-400" /></span>
                    <span className="rounded-md bg-slate-100 px-3 py-1 text-[6px] text-slate-400 sm:px-8 sm:text-[8px]">store.vyapaardwaar.in/collections/ethnic-wear</span>
                    <span className="size-3 rounded-full bg-slate-100 sm:size-4" />
                  </div>
                  <div className="min-h-[225px] bg-[#f7f8fa] p-2 sm:min-h-[300px] sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0"><p className="text-[5px] font-bold uppercase tracking-[0.16em] text-emerald-700 sm:text-[7px]">WHOLESALE COLLECTION</p><h2 className="truncate text-[9px] font-extrabold text-slate-900 sm:text-sm">Ethnic wear catalogue</h2></div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-1 text-[5px] font-bold text-emerald-700 sm:px-2.5 sm:text-[7px]">48 styles</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 sm:mt-3 sm:gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1.5 text-[6px] text-slate-400 shadow-sm sm:gap-2 sm:rounded-lg sm:px-2.5 sm:py-2 sm:text-[8px]"><Search className="size-2.5 shrink-0 sm:size-3.5" /><span className="truncate">Search lehengas, kurtis, suits...</span></div>
                      <div className="flex min-w-0 items-center gap-1 overflow-hidden sm:gap-1.5">
                        {['All Products', 'Lehengas', 'Kurtis', 'Suits'].map((category, index) => <span key={category} className={`shrink-0 rounded-md px-1.5 py-1 text-[5px] font-semibold sm:rounded-lg sm:px-2.5 sm:py-1.5 sm:text-[7px] ${index === 0 ? 'bg-[#102c45] text-white' : 'border border-slate-200 bg-white text-slate-500'}`}>{category}</span>)}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 sm:mt-3 sm:grid-cols-4 sm:gap-2.5">
                      {[
                        { image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=480&q=85', name: 'Royal Lehenga Set', price: '₹2,450', variants: '6 colours', imagePosition: 'center 34%' },
                        { image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=480&q=85', name: 'Festive Kurti Set', price: '₹890', variants: '4 colours', imagePosition: 'center 28%' },
                        { image: '/images/landing/ethnic-suit-collection.webp', name: 'Embroidered Suit', price: '₹1,750', variants: '5 colours', imagePosition: 'center' },
                        { image: '/images/landing/daily-ethnic-wear.webp', name: 'Daily Ethnic Wear', price: '₹1,120', variants: '8 colours', imagePosition: 'center' },
                      ].map(({ image, name, price, variants, imagePosition }) => (
                        <article key={name} className="min-w-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm sm:rounded-lg">
                          <div className="h-[42px] overflow-hidden bg-rose-50 sm:h-[76px]">
                            <img src={image} alt={name} loading="lazy" className="size-full object-cover" style={{ objectPosition: imagePosition }} />
                          </div>
                          <div className="p-1 sm:p-1.5">
                            <p className="truncate text-[6px] font-bold text-slate-800 sm:text-[8px]">{name}</p>
                            <div className="mt-0.5 flex items-center justify-between gap-1">
                              <p className="text-[7px] font-extrabold text-emerald-700 sm:text-[9px]">{price}<span className="ml-0.5 text-[5px] font-medium text-slate-400 sm:text-[6px]">/pc</span></p>
                              <span className="truncate text-[5px] font-medium text-slate-400 sm:text-[6px]">{variants}</span>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="relative -mt-px h-2 w-full rounded-b-[50%] border-t border-slate-500 bg-gradient-to-b from-slate-300 via-slate-400 to-slate-500 shadow-[0_14px_18px_rgba(4,18,31,0.28)] sm:h-3"><div className="mx-auto h-1 w-1/5 rounded-b-md bg-slate-500/60 sm:h-1.5" /></div>
            </div>

            <div className="absolute right-0 top-8 z-20 w-[34%] min-w-[112px] max-w-[190px] rounded-[1.5rem] border-[4px] border-slate-800 bg-slate-800 p-1 shadow-[0_22px_45px_rgba(4,18,31,0.5)] sm:right-0 sm:top-12 sm:w-[33%] sm:min-w-[155px] sm:rounded-[2rem] sm:border-[6px] sm:p-1.5">
              <div className="relative overflow-hidden rounded-[1.15rem] bg-white text-slate-800 sm:rounded-[1.5rem]">
                <div className="flex h-5 items-center justify-between bg-white px-2 text-[6px] font-bold sm:h-7 sm:px-3 sm:text-[8px]"><span>9:41</span><span className="h-1 w-7 rounded-full bg-slate-800 sm:w-9" /><span>● ●</span></div>
                <div className="px-2 pb-2 sm:px-3 sm:pb-3">
                  <div className="flex items-center justify-between"><div className="flex items-center gap-1"><span className="flex size-4 items-center justify-center rounded bg-emerald-500 text-[7px] font-black text-white sm:size-5 sm:text-[9px]">T</span><span className="text-[7px] font-extrabold sm:text-[9px]">ThokStore Store</span></div><ShoppingBag className="size-3 text-slate-600 sm:size-3.5" /></div>
                  <div className="mt-1.5 flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[6px] text-slate-400 sm:mt-2 sm:py-1.5 sm:text-[7px]"><Store className="size-2.5 sm:size-3" />Search products</div>
                  <div className="relative mt-2 overflow-hidden rounded-lg bg-gradient-to-br from-[#0f4c5c] to-emerald-700 px-2 py-2.5 text-white sm:mt-3 sm:rounded-xl sm:px-3 sm:py-4">
                    <p className="relative z-10 text-[6px] font-bold uppercase tracking-wide text-emerald-100 sm:text-[8px]">Wholesale picks</p><p className="relative z-10 mt-0.5 text-[9px] font-extrabold leading-tight sm:text-sm">Fresh styles,<br />better margins</p><span className="relative z-10 mt-1 inline-flex rounded-full bg-white px-1.5 py-0.5 text-[5px] font-bold text-emerald-800 sm:text-[6px]">Explore collection</span>
                    <Package className="absolute -bottom-1 -right-1 size-10 rotate-12 text-white/15 sm:size-14" />
                  </div>
                  <div className="mt-2 flex items-center justify-between sm:mt-3"><p className="text-[7px] font-extrabold sm:text-[9px]">Featured products</p><span className="text-[5px] font-semibold text-emerald-700 sm:text-[6px]">See all</span></div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:mt-2 sm:gap-2">
                    {[
                      { image: '/images/landing/ethnic-suit-collection.webp', name: 'Classic Collection', price: '₹1,250' },
                      { image: '/images/landing/daily-ethnic-wear.webp', name: 'Everyday Essentials', price: '₹890' },
                    ].map(({ image, name, price }) => <article key={image} className="overflow-hidden rounded-md border border-slate-100 bg-white sm:rounded-lg"><div className="h-12 overflow-hidden bg-amber-50 sm:h-16"><img src={image} alt={name} className="size-full object-cover" /></div><div className="p-1 sm:p-1.5"><p className="truncate text-[5px] font-semibold sm:text-[7px]">{name}</p><p className="mt-0.5 text-[6px] font-extrabold text-emerald-700 sm:text-[8px]">{price}</p></div></article>)}
                  </div>
                </div>
                <div className="mx-auto mb-1 h-1 w-8 rounded-full bg-slate-300 sm:w-10" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <div className="landing-reveal mx-auto max-w-2xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">Built for your business</p>
          <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Everything Your Business Needs</h2>
          <p className="mt-3 text-sm leading-5 text-gray-600">Powerful tools to help you grow and manage your wholesale business — all in one place.</p>
        </div>
        <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, text }, index) => (
            <article key={title} className={`landing-reveal landing-motion rounded-2xl border border-tradeflow-gray-200 p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-tradeflow-green/40 hover:shadow-lg ${index % 2 ? 'bg-tradeflow-gray-50' : 'bg-white'}`}>
              <span className="flex size-11 items-center justify-center rounded-full bg-tradeflow-green/10 text-tradeflow-green"><Icon className="size-5" /></span>
              <h3 className="mt-4 font-heading text-base font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-5 text-gray-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="bg-white px-5 py-16">
        <div className="mx-auto max-w-7xl">
          <div className="landing-reveal mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">Get started</p>
            <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight">How It Works</h2>
          </div>
          <div className="relative mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            <div className="pointer-events-none absolute left-[10%] right-[10%] top-7 hidden border-t-2 border-dotted border-tradeflow-green/40 lg:block" />
            {steps.map(({ icon: Icon, title, text }, index) => (
              <article key={title} className="landing-reveal relative z-10 flex flex-col items-center rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-5 text-center shadow-sm">
                <span className="relative flex size-14 items-center justify-center rounded-full bg-white text-tradeflow-green shadow-md ring-4 ring-tradeflow-green/10">
                  <Icon className="size-6" />
                  <span className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-tradeflow-navy text-[10px] font-extrabold text-white">{index + 1}</span>
                </span>
                <h3 className="mt-4 font-heading font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-5 text-gray-600">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="bg-tradeflow-gray-50 px-5 py-16 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="landing-reveal mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">Straightforward plans</p>
            <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight">Simple &amp; Transparent Pricing</h2>
            <p className="mt-3 text-sm leading-5 text-gray-600">Straightforward yearly plans for your business.</p>
          </div>
          <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {yearlySubscriptionPlans.length ? yearlySubscriptionPlans.map((subscriptionPlan) => (
              <article
                key={subscriptionPlan.id}
                className={`landing-reveal is-visible flex h-full flex-col rounded-xl border bg-white p-5 shadow-sm ${subscriptionPlan.recommended ? 'border-tradeflow-green/50' : 'border-tradeflow-gray-200'}`}
              >
                <div className="flex min-h-6 items-start justify-between gap-2">
                  <h3 className="font-heading text-lg font-bold text-tradeflow-navy">{subscriptionPlan.name}</h3>
                  {subscriptionPlan.recommended && (
                    <span className="shrink-0 rounded-full bg-tradeflow-green/10 px-2.5 py-1 text-[10px] font-bold text-tradeflow-green">Best value</span>
                  )}
                </div>
                <p className="mt-3 text-3xl font-extrabold tracking-tight text-tradeflow-navy">
                  ₹{subscriptionPlan.price.toLocaleString('en-IN')}
                  <span className="ml-1 text-sm font-medium text-gray-500">/ year</span>
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-tradeflow-gray-200 py-3 text-xs">
                  <div>
                    <dt className="text-gray-500">Sales limit</dt>
                    <dd className="mt-1 font-bold text-tradeflow-navy">
                      {subscriptionPlan.salesLimit == null ? 'Unlimited' : `${subscriptionPlan.salesLimit.toLocaleString('en-IN')} orders`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Commission %</dt>
                    <dd className="mt-1 font-bold text-tradeflow-navy">
                      {subscriptionPlan.commissionPercentage == null ? '—' : `${subscriptionPlan.commissionPercentage}%`}
                    </dd>
                  </div>
                </dl>
                <ul className="mt-4 space-y-2 text-xs text-gray-700">
                  {subscriptionPlan.features.filter((feature) => feature.enabled).slice(0, 4).map((feature) => (
                    <li key={feature.id} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-tradeflow-green" />
                      <span>{feature.title}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => loggedIn ? navigate('/dashboard/subscription') : showModal('register')}
                  className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-lg bg-tradeflow-green px-4 py-2.5 text-sm font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-green-hover"
                >
                  Choose Plan <ArrowRight className="size-4" />
                </button>
              </article>
            )) : (
              <p role={subscriptionPlanError ? 'alert' : 'status'} className="rounded-xl border border-tradeflow-gray-200 bg-white p-6 text-center text-sm text-gray-600 sm:col-span-2 xl:col-span-3">
                {subscriptionPlanError || (subscriptionPlanLoading ? 'Loading yearly plans...' : 'No yearly subscription plans are currently available.')}
              </p>
            )}
          </div>
        </div>
      </section>

      <section id="about" className="hidden bg-white">
        <div className="bg-tradeflow-navy px-5 py-16 text-white sm:py-20 lg:px-8">
          <div className="landing-reveal mx-auto max-w-5xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">About Us</p>
            <h2 className="mt-4 max-w-4xl font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Built to Empower Wholesale Businesses in the Digital Era
            </h2>
            <div className="mt-6 max-w-3xl space-y-4 text-sm leading-7 text-white/80 sm:text-base">
              <p>Wholesale trade is the backbone of commerce, yet most wholesalers still face a tough choice: stick to time-consuming phone calls, WhatsApp messages, and manual registers—or join crowded public marketplaces that expose their pricing and customer lists to competitors.</p>
              <p>We started with a simple belief: technology should help you grow your business, not take control away from you.</p>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl space-y-8 px-5 py-12 sm:space-y-10 sm:py-16 lg:px-8">
          <section className="landing-reveal rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-6 sm:p-8">
            <h3 className="font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">Who We Are</h3>
            <p className="mt-4 max-w-5xl text-sm leading-7 text-gray-600 sm:text-base">
              We are a dedicated B2B platform built specifically for wholesalers, distributors, and manufacturers. Our all-in-one digital system gives you your own private online store, helping you manage your retailer network, track inventory, streamline orders, and keep your sales and credit (udhaar) ledger organized—all from one simple dashboard.
            </p>
          </section>

          <section className="landing-reveal">
            <div className="mb-5">
              <h3 className="font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">What Makes Us Different</h3>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  icon: Store,
                  title: 'Your Brand, Your Store',
                  text: 'You get your own private store link to share directly with your trusted retailers. No middlemen, no marketplace clutter.',
                },
                {
                  icon: ShieldCheck,
                  title: '100% Data Privacy',
                  text: 'Your product rates, stock levels, and retailer relationships belong strictly to you. We never share or expose your data to third parties or competitors.',
                },
                {
                  icon: CircleDollarSign,
                  title: 'Built for Real Wholesale Workflows',
                  text: 'From flexible offline payments (UPI, bank transfer, cash) with instant ledger updates to easy retailer credit tracking, every feature is designed around how wholesale businesses actually operate.',
                },
                {
                  icon: Users,
                  title: 'Simple & Accessible',
                  text: 'No technical skills or heavy setup required. Whether you run a growing distribution agency or an established wholesale enterprise, you can go live in minutes.',
                },
              ].map(({ icon: Icon, title, text }) => (
                <article key={title} className="flex gap-4 rounded-xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-6">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tradeflow-green/10 text-tradeflow-green">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h4 className="font-heading text-base font-bold text-tradeflow-navy">{title}</h4>
                    <p className="mt-2 text-sm leading-6 text-gray-600">{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="landing-reveal rounded-2xl border border-tradeflow-green/20 bg-tradeflow-green/5 p-6 sm:p-8">
            <h3 className="font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy">Our Mission</h3>
            <p className="mt-4 max-w-5xl text-sm leading-7 text-gray-600 sm:text-base">
              Our mission is to make digital commerce simple, private, and profitable for every wholesaler—giving you complete control over your business operations so you can focus on building stronger retailer relationships and scaling faster.
            </p>
          </section>
        </div>
      </section>

      <section id="faq" className="hidden bg-tradeflow-gray-50 px-5 py-14 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="landing-reveal mb-7 text-center sm:mb-9">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-tradeflow-navy sm:text-4xl">
              Frequently Asked Questions (FAQs)
            </h2>
          </div>
          <div className="space-y-3">
            {faqItems.map(({ question, answer }) => (
              <details key={question} className="landing-reveal group rounded-xl border border-tradeflow-gray-200 bg-white shadow-sm open:border-tradeflow-green/30">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-4 font-heading text-sm font-bold text-tradeflow-navy outline-none focus-visible:ring-2 focus-visible:ring-tradeflow-green sm:px-5 sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{question}</span>
                  <ChevronDown className="size-4 shrink-0 text-tradeflow-green transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="border-t border-tradeflow-gray-200 px-4 py-4 text-sm leading-6 text-gray-600 sm:px-5">
                  <p>{answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="hidden scroll-mt-16 bg-white">
        <div className="bg-tradeflow-navy px-5 py-14 text-white sm:py-16 lg:px-8">
          <div className="landing-reveal mx-auto max-w-5xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-tradeflow-green">Contact Us / Book a Free Demo — Thok Store</p>
            <h1 className="mt-4 max-w-4xl font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Let’s Take Your Wholesale Business Online — Together
            </h1>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-white/80 sm:text-base">
              Have questions about how Thok Store works, or want a quick 10-minute walkthrough before creating your private store? Our team is here to help you get started smoothly.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-5 py-10 sm:py-14 lg:px-8">
          <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_0.8fr]">
            <article className="landing-reveal rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="font-heading text-xl font-extrabold tracking-tight text-tradeflow-navy sm:text-2xl">Option 1: Book a Free 1-on-1 Demo</h2>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                See how easily you can set up your private catalog, share links with retailers on WhatsApp, and manage your credit (udhaar) ledger.
              </p>
              <form onSubmit={handleDemoBooking} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-bold text-tradeflow-navy">
                    Your Name
                    <input
                      name="name"
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="e.g., Rajesh Sharma"
                      className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-tradeflow-navy">
                    Business / Firm Name
                    <input
                      name="businessName"
                      type="text"
                      required
                      autoComplete="organization"
                      placeholder="e.g., Sharma Traders"
                      className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-tradeflow-navy">
                    Phone / WhatsApp Number
                    <input
                      name="phone"
                      type="tel"
                      required
                      autoComplete="tel-national"
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      minLength={10}
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-tradeflow-navy">
                    City / Market
                    <input
                      name="city"
                      type="text"
                      required
                      autoComplete="address-level2"
                      placeholder="e.g., Jaipur"
                      className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-tradeflow-navy sm:col-span-2">
                    Business Category
                    <span className="ml-1 font-normal text-gray-500">(Optional: FMCG, Garments, Electronics, Kirana, Hardware, etc.)</span>
                    <input
                      name="businessCategory"
                      type="text"
                      placeholder="Optional: FMCG, Garments, Electronics, Kirana, Hardware, etc."
                      className="mt-2 w-full rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                  <label className="block text-xs font-bold text-tradeflow-navy sm:col-span-2">
                    Client say
                    <textarea
                      name="clientSay"
                      rows={3}
                      className="mt-2 w-full resize-y rounded-lg border border-tradeflow-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-800 outline-none transition focus:border-tradeflow-green focus:ring-2 focus:ring-tradeflow-green/15"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-tradeflow-green px-5 py-3 text-sm font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-green-hover sm:w-auto"
                >
                  Book My Free Demo <ArrowRight className="size-4" />
                </button>
                <p className="text-xs leading-5 text-gray-500">No pressure, no technical jargon — just a simple walkthrough tailored to your business.</p>
              </form>
            </article>

            <aside className="landing-reveal rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-5 sm:p-7">
              <h2 className="font-heading text-xl font-extrabold tracking-tight text-tradeflow-navy sm:text-2xl">Option 2: Talk to Us Directly</h2>
              <p className="mt-3 text-sm leading-6 text-gray-600">
                Prefer chatting on WhatsApp or calling directly? Reach out to our onboarding &amp; support team anytime during business hours.
              </p>
              <div className="mt-6 space-y-4 text-sm">
                <p>
                  <span className="block text-xs font-bold text-gray-500">WhatsApp &amp; Call Support:</span>
                  <a href="tel:+919461923285" className="mt-1 inline-block font-bold text-tradeflow-navy hover:text-tradeflow-green">+91 9461923285</a>
                </p>
                <a
                  href="https://wa.me/919461923285"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-tradeflow-green px-4 py-3 text-sm font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-green-hover"
                >
                  Chat on WhatsApp <ArrowRight className="size-4" />
                </a>
                <p>
                  <span className="block text-xs font-bold text-gray-500">Email Support:</span>
                  <a href="mailto:support@thokstore.com" className="mt-1 inline-block break-all font-bold text-tradeflow-navy hover:text-tradeflow-green">support@thokstore.com</a>
                </p>
                <p>
                  <span className="block text-xs font-bold text-gray-500">Support Hours:</span>
                  <span className="mt-1 inline-block text-gray-700">Monday – Saturday | 10:00 AM – 7:00 PM IST</span>
                </p>
                <p>
                  <span className="block text-xs font-bold text-gray-500">Location:</span>
                  <span className="mt-1 inline-block text-gray-700">Jaipur, Rajasthan, India</span>
                </p>
              </div>
            </aside>
          </div>

          <section className="landing-reveal mt-10 sm:mt-12">
            <h2 className="text-center font-heading text-2xl font-extrabold tracking-tight text-tradeflow-navy sm:text-3xl">Why Book a Demo?</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Package,
                  title: 'Fast Setup Help',
                  text: 'We help you understand how to upload your first products in minutes.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Privacy Walkthrough',
                  text: 'See how your wholesale rates and retailer list stay 100% private.',
                },
                {
                  icon: Wallet,
                  title: 'Ledger & Order Flow',
                  text: 'Learn how retailer payment proofs and credit tracking work in real time.',
                },
              ].map(({ icon: Icon, title, text }) => (
                <article key={title} className="flex gap-4 rounded-xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-tradeflow-green/10 text-tradeflow-green">
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-heading text-sm font-bold text-tradeflow-navy">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-gray-600">{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </section>

      <section className="bg-tradeflow-navy px-5 py-14 text-white sm:py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-[1fr_1.2fr_0.9fr]">
          <div className="landing-reveal relative flex min-h-52 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-sky-900 via-slate-800 to-tradeflow-navy p-6">
            <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-slate-950/60" />
            <div className="relative flex h-32 w-full max-w-xs items-end justify-center gap-2 rounded-t-lg border border-white/20 bg-white/10 px-4 pt-5">
              <span className="absolute left-3 top-3 flex items-center gap-1.5 text-[9px] font-bold text-white/80"><Building2 className="size-3.5 text-emerald-300" /> WHOLESALE</span>
              {[36, 58, 44, 76, 54].map((height, index) => <span key={index} className="w-1/6 rounded-t bg-gradient-to-t from-tradeflow-green/80 to-sky-200/80" style={{ height: `${height}%` }} />)}
              <span className="absolute -bottom-2 left-0 right-0 h-2 rounded bg-slate-950" />
            </div>
            <span className="absolute right-5 top-5 flex size-12 items-center justify-center rounded-xl bg-white/10 text-emerald-200"><Boxes className="size-6" /></span>
            <span className="absolute bottom-5 left-5 flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold"><Truck className="size-4 text-emerald-300" />Built for wholesale</span>
          </div>
          <div className="landing-reveal">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-300">Take your business online</p>
            <h2 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">Start Your Private B2B Store Today</h2>
            <p className="mt-3 text-sm leading-6 text-white/75">Take your wholesale business online and manage your retailers easily with {BRAND_NAME}.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {loggedIn ? (
                <Link to="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-tradeflow-green px-5 py-3 font-bold text-tradeflow-navy shadow-lg transition hover:-translate-y-0.5">Go to Dashboard <ArrowRight className="size-4" /></Link>
              ) : (
                <>
                  <button type="button" onClick={() => showModal('register')} className="inline-flex items-center gap-2 rounded-xl bg-tradeflow-green px-5 py-3 font-bold text-tradeflow-navy shadow-lg transition hover:-translate-y-0.5 hover:bg-tradeflow-green-hover">Create Your Store <ArrowRight className="size-4" /></button>
                  <button type="button" onClick={() => showModal('login')} className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 font-bold text-white hover:bg-white/20">Login</button>
                </>
              )}
            </div>
          </div>
          <div className="landing-reveal space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="flex items-start gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-300" /><span><strong className="block text-xl">100%</strong><span className="text-sm text-white/70">Private &amp; Secure</span></span></p>
            <p className="flex items-start gap-3"><Building2 className="mt-0.5 size-5 shrink-0 text-emerald-300" /><span><strong className="block text-sm">All Business Types</strong><span className="text-xs leading-5 text-white/70">Manufacturers, Wholesalers, Distributors, Stockists</span></span></p>
            <p className="flex items-start gap-3"><Check className="mt-0.5 size-5 shrink-0 text-emerald-300" /><span><strong className="block text-sm">Trusted Platform</strong><span className="text-xs text-white/70">Built for Indian Businesses</span></span></p>
          </div>
        </div>
      </section>

      <section id="terms" className="hidden scroll-mt-16 bg-tradeflow-gray-50 px-5 py-12 sm:py-16 lg:px-8">
        <article className="mx-auto max-w-4xl rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
          <header className="border-b border-tradeflow-gray-200 pb-6">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-tradeflow-navy sm:text-4xl">Terms &amp; Conditions</h2>
            <p className="mt-2 text-sm font-semibold text-gray-500">Last Updated: December 2026</p>
            <p className="mt-5 text-sm leading-7 text-gray-600">
              Welcome to Thok Store. By registering an account, creating a private online store, or using our platform and services (collectively, the “Service”), you (“User”, “Wholesaler”, or “Merchant”) agree to be bound by these Terms &amp; Conditions.
            </p>
          </header>

          <div className="divide-y divide-tradeflow-gray-200">
            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">1. Scope of Service</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                Thok Store provides a B2B software-as-a-service (SaaS) platform that enables wholesalers, distributors, and manufacturers to create private online stores, manage retailer networks, track inventory, record sales and credit ledgers, and generate business reports.
              </p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>We are strictly a technology service provider. We are not a marketplace, broker, payment aggregator, logistics provider, or party to any transaction between you and your retailers.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">2. Account Registration &amp; Eligibility</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>You must be at least 18 years old and legally capable of entering into binding contracts under the Indian Contract Act, 1872.</li>
                <li>You agree to provide accurate, current, and complete information during registration and keep your login credentials confidential. You are solely responsible for all activity occurring under your account.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">3. Tax &amp; Regulatory Compliance (GST)</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>You are solely responsible for determining whether your business turnover or product category requires Goods and Services Tax (GST) registration under Indian law.</li>
                <li>If you operate without a GST number under applicable exemption limits or for GST-exempt goods, you warrant that your business complies with all relevant government guidelines.</li>
                <li>You are fully responsible for the accuracy of your tax rates, invoices, e-way bills, and statutory filings.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">4. Transactions, Payments &amp; Credit (Udhaar) Ledger</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Direct Settlement:</strong> All payments for orders placed through your private store are settled directly between you and your retailers via offline or external methods (such as UPI, NEFT/RTGS, or cash). Thok Store does not hold, process, or guarantee funds.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Payment Proof &amp; Ledger:</strong> While retailers may upload payment receipts/screenshots for your review, you are solely responsible for verifying actual receipt of funds in your bank account or cash register before approving payments in the system.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Credit Risk:</strong> Our ledger and credit tracking tools are provided strictly for record-keeping convenience. Thok Store bears zero liability for delayed payments, bad debts, or credit disputes between you and your retailers.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">5. Data Ownership &amp; Privacy</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Your Data Belongs to You:</strong> You retain 100% ownership of all business data you upload, including product catalogs, pricing, inventory levels, and retailer contact lists (“User Data”).</li>
                <li>We do not sell, rent, or expose your private store data or pricing to competitors or unauthorized third parties. Your data is handled strictly in accordance with our Privacy Policy.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">6. Acceptable Use &amp; Prohibited Items</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                You agree not to use the platform to sell, list, or distribute any illegal, counterfeit, restricted, or prohibited goods under Indian law (including narcotics, unlicensed pharmaceuticals, hazardous materials, or infringing products). We reserve the right to suspend or terminate accounts violating this policy without prior notice.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">7. Subscription Fees &amp; Termination</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>If you subscribe to a paid plan, fees are billed in advance as per your selected billing cycle. Unless required by law or stated in our Refund &amp; Cancellation Policy, subscription fees are non-refundable.</li>
                <li>You may stop using the Service at any time. Upon termination, you may request an export of your business data within 30 days before permanent deletion.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">8. Limitation of Liability &amp; Disclaimer</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>The Service is provided on an “as-is” and “as-available” basis. While we strive for high uptime and data security, we do not guarantee uninterrupted or error-free operation.</li>
                <li>To the maximum extent permitted by law, Thok Store shall not be liable for any indirect, incidental, or consequential damages, including loss of profits, lost business data, or disputes with your retailers.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">9. Governing Law &amp; Jurisdiction</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                These Terms &amp; Conditions shall be governed by and construed in accordance with the laws of India. Any disputes arising out of or relating to these Terms shall be subject to the exclusive jurisdiction of the courts located in Jaipur, Rajasthan.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">10. Contact Us</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">If you have any questions regarding these Terms &amp; Conditions, please contact us at:</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
                <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
                <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
                <li><strong className="font-semibold text-tradeflow-navy">Location:</strong> Jaipur, Rajasthan, India</li>
              </ul>
            </section>
          </div>
        </article>
      </section>

      <section id="privacy" className="hidden scroll-mt-16 bg-tradeflow-gray-50 px-5 py-12 sm:py-16 lg:px-8">
        <article className="mx-auto max-w-4xl rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
          <header className="border-b border-tradeflow-gray-200 pb-6">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-tradeflow-navy sm:text-4xl">Privacy Policy — Thok Store</h2>
            <p className="mt-2 text-sm font-semibold text-gray-500">Last Updated: December 2026</p>
            <p className="mt-5 text-sm leading-7 text-gray-600">
              At Thok Store, your business privacy is our top priority. This Privacy Policy explains in simple terms what information we collect, how we use it, and how we keep it safe.
            </p>
          </header>

          <div className="divide-y divide-tradeflow-gray-200">
            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">1. Information We Collect</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">To run your private online store and manage your wholesale business, we only collect essential information:</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Account Details:</strong> Your name, business name, phone number, email address, and optional GST details.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Business Data:</strong> Products, pricing, stock levels, retailer lists, orders, payment proofs, and credit ledger entries that you or your retailers upload.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Basic Technical Data:</strong> Device type, browser info, and login activity to keep your account secure and improve app performance.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">2. How We Use Your Information</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">We use your data strictly to provide and improve Thok Store services:</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>To set up and run your private online store link.</li>
                <li>To help you track orders, inventory, sales, and credit (udhaar) ledgers.</li>
                <li>To send important updates, order alerts, or customer support messages.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">3. Strict Data Privacy (No Selling or Sharing)</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Your Data Stays Yours:</strong> We never sell, rent, or trade your business data, product rates, or retailer network to third parties, advertisers, or competitors.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Private Store Access:</strong> Your catalog and pricing are visible only to you and the retailers you share your store link with or approve.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Trusted Service Providers:</strong> We only use secure cloud hosting and essential communication tools (like SMS/email/WhatsApp APIs) under strict confidentiality to run the platform smoothly.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">4. Data Security</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                We use standard encryption and secure servers to protect your account and business records from unauthorized access. However, please keep your login password and OTPs confidential on your end.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">5. Your Control Over Your Data</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                You have complete control over your business information. You can edit, update, or delete your products and retailer records anytime from your dashboard. If you ever wish to close your account and delete your data permanently, simply contact our support team.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">6. Policy Updates</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                As Thok Store grows and adds new features, we may update this Privacy Policy. Any major changes will be shared on our website or via email/WhatsApp.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">7. Contact Us</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">If you have any questions about your data or privacy, feel free to contact us directly:</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
                <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
                <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
                <li><strong className="font-semibold text-tradeflow-navy">Location:</strong> Jaipur, Rajasthan, India</li>
              </ul>
            </section>
          </div>
        </article>
      </section>

      <section id="refund" className="hidden scroll-mt-16 bg-tradeflow-gray-50 px-5 py-12 sm:py-16 lg:px-8">
        <article className="mx-auto max-w-4xl rounded-2xl border border-tradeflow-gray-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
          <header className="border-b border-tradeflow-gray-200 pb-6">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-tradeflow-navy sm:text-4xl">Refund &amp; Cancellation Policy — Thok Store</h2>
            <p className="mt-2 text-sm font-semibold text-gray-500">Last Updated: December 2026</p>
            <p className="mt-5 text-sm leading-7 text-gray-600">
              Thank you for choosing Thok Store. Please read our Refund and Cancellation Policy carefully before subscribing to any paid plan or service on our platform.
            </p>
          </header>

          <div className="divide-y divide-tradeflow-gray-200">
            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">1. Free Trial / Early Access</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">
                If you are using Thok Store under a free plan or free trial period, no charges apply, and you may stop using the service at any time without any cancellation fee.
              </p>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">2. Subscription Cancellation</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>You can cancel your paid subscription anytime from your account dashboard or by contacting our support team at <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a> or WhatsApp at +91 97271 57676.</li>
                <li>Once cancelled, your plan will remain active until the end of your current billing cycle, and you will not be billed for the next cycle.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">3. Refund Policy for Subscriptions</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">No Partial Refunds:</strong> Subscription fees paid for monthly or annual plans are generally non-refundable once the plan is activated. We do not provide pro-rata refunds for unused days after cancellation.</li>
                <li><strong className="font-semibold text-tradeflow-navy">Duplicate or Failed Transactions:</strong> If your account was charged twice by mistake, or if money was deducted for a failed payment without plan activation, we will verify the transaction and issue a 100% refund within 5–7 business days to your original payment method.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">4. Order &amp; Payment Refunds Between Wholesalers and Retailers</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li>Thok Store is strictly a B2B software platform and does not collect, hold, or process payments for goods ordered between wholesalers and retailers.</li>
                <li>Any product returns, order cancellations, or payment refunds between a wholesaler and their retailer must be settled directly between both parties. Thok Store is not responsible for issuing refunds for trade transactions.</li>
              </ul>
            </section>

            <section className="py-6">
              <h3 className="font-heading text-lg font-bold text-tradeflow-navy">5. Need Help?</h3>
              <p className="mt-3 text-sm leading-7 text-gray-600">For any billing, cancellation, or refund-related questions, please contact us:</p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-gray-600">
                <li><strong className="font-semibold text-tradeflow-navy">Brand / Company Name:</strong> Thok Store</li>
                <li><strong className="font-semibold text-tradeflow-navy">Email:</strong> <a className="text-tradeflow-green underline underline-offset-2" href="mailto:support@thokstore.com">support@thokstore.com</a></li>
                <li><strong className="font-semibold text-tradeflow-navy">Phone / WhatsApp:</strong> +91 9461923285</li>
              </ul>
            </section>
          </div>
        </article>
      </section>

      <footer className="border-t border-white/10 bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
          <div className="grid gap-10 md:grid-cols-[1.25fr_2fr]">
            <div>
              <Link to="/" className="inline-flex items-center"><ThokStoreBrand /></Link>
              <p className="mt-4 max-w-xs text-sm leading-6 text-white/65">Your wholesale business, online.</p>
              <p className="mt-3 text-xs text-white/45">Private B2B business platform for India</p>
            </div>
            <nav className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3" aria-label="Footer navigation">
              <Link to="/" className="font-semibold text-white/80 transition hover:text-tradeflow-green">Home</Link>
              <a href="#features" className="text-white/75 transition hover:text-tradeflow-green">Features</a>
              <a href="#pricing" className="text-white/75 transition hover:text-tradeflow-green">Pricing</a>
              <a href="#how-it-works" className="text-white/75 transition hover:text-tradeflow-green">How It Works</a>
              <Link to="/about" className="text-white/75 transition hover:text-tradeflow-green">About Us</Link>
              <Link to="/faqs" className="text-white/75 transition hover:text-tradeflow-green">FAQs</Link>
              <Link to="/terms" className="text-white/75 transition hover:text-tradeflow-green">Terms &amp; Conditions</Link>
              <Link to="/privacy" className="text-white/75 transition hover:text-tradeflow-green">Privacy Policy</Link>
              <Link to="/refund" className="text-white/75 transition hover:text-tradeflow-green">Refund &amp; Cancellation Policy</Link>
              <Link to="/contact" className="text-white/75 transition hover:text-tradeflow-green">Contact Us</Link>
              {loggedIn ? <Link to="/dashboard" className="font-semibold text-tradeflow-green transition hover:text-emerald-300">Go to Dashboard</Link> : <button type="button" onClick={() => showModal('login')} className="text-left text-tradeflow-green transition hover:text-emerald-300">Login</button>}
            </nav>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</span>
            <span>Terms apply as stated on this platform.</span>
          </div>
        </div>
      </footer>

      {modalTab && !loggedIn && authStatus === 'loggedOut' && (
        <WholesalerProvider>
          <AuthModal
            tab={modalTab}
            setTab={setModalTab}
            inviteToken={inviteToken}
            onClose={dismissModal}
            onSuccess={authSuccess}
          />
        </WholesalerProvider>
      )}
    </main>
  );
}

export default function LandingPage() {
  return <LandingContent />;
}
