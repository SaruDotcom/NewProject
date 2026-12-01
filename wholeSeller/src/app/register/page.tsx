import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ArrowRight,
  Lock,
  Mail,
  User,
  Phone,
  AlertCircle,
  Eye,
  EyeOff,
  ImagePlus,
  X,
} from 'lucide-react';
import { WholesalerProvider, useWholesaler } from '@/context/WholesalerContext';
import api from '@/lib/api';
import { BRAND_NAME } from '@/config/brand';
import ThokStoreBrand from '@/components/ThokStoreBrand';

type RegisterFormProps = {
  onGoToLogin?: (email: string) => void;
  inviteToken?: string;
  embedded?: boolean;
};

function readUtmAttribution() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const utmSource = searchParams.get('utm_source') || localStorage.getItem('wholesaler_utm_source') || '';
    const utmMedium = searchParams.get('utm_medium') || localStorage.getItem('wholesaler_utm_medium') || '';
    const utmCampaign = searchParams.get('utm_campaign') || localStorage.getItem('wholesaler_utm_campaign') || '';
    return {
      utmSource,
      utmMedium,
      utmCampaign,
    };
  } catch (error) {
    console.error('Unable to read campaign attribution from local storage.', error);
    return { utmSource: '', utmMedium: '', utmCampaign: '' };
  }
}

export function RegisterForm({ onGoToLogin, inviteToken: inviteTokenProp, embedded = false }: RegisterFormProps) {
  const navigate = useNavigate();
  const { registerWholesaler } = useWholesaler();
  const searchParams = new URLSearchParams(window.location.search);
  const inviteToken = inviteTokenProp || searchParams.get('invite') || '';
  const refCode = searchParams.get('ref') || '';
  const wholesalerReferralCode = searchParams.get('wholesaler_ref')?.trim().toUpperCase() || '';
  const [inviteError, setInviteError] = useState('');
  const [refValid, setRefValid] = useState(false);
  const [refError, setRefError] = useState('');
  const [wholesalerRefValid, setWholesalerRefValid] = useState(false);
  const [wholesalerRefChecked, setWholesalerRefChecked] = useState(!wholesalerReferralCode);
  const [wholesalerReferrerName, setWholesalerReferrerName] = useState('');
  const [wholesalerRefError, setWholesalerRefError] = useState('');

  // Form Fields State
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessLogo, setBusinessLogo] = useState<File | null>(null);
  const [businessLogoPreview, setBusinessLogoPreview] = useState('');

  // Password & Confirm Password
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Inline Validation Errors State
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationResult, setRegistrationResult] = useState<{ businessName: string; email: string } | null>(null);
  const submissionInProgress = useRef(false);

  useEffect(() => {
    if (!businessLogo) {
      setBusinessLogoPreview('');
      return;
    }
    const preview = URL.createObjectURL(businessLogo);
    setBusinessLogoPreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [businessLogo]);

  useEffect(() => {
    if (!refCode) return;
    let active = true;
    api.validateAdminRef(refCode)
      .then((res) => {
        if (!active) return;
        if (res?.data?.valid) {
          setRefValid(true);
          setRefError('');
        } else {
          setRefValid(false);
          setRefError(res?.data?.message || 'This registration link is not valid or has expired.');
        }
      })
      .catch((err: any) => {
        if (!active) return;
        setRefValid(false);
        setRefError(err?.message || 'This registration link is not valid or has expired.');
      });
    return () => { active = false; };
  }, [refCode]);

  useEffect(() => {
    if (!wholesalerReferralCode) return;
    let active = true;
    setWholesalerRefChecked(false);
    api.validateWholesalerReferralCode(wholesalerReferralCode)
      .then((response) => {
        if (!active) return;
        setWholesalerRefValid(Boolean(response?.data?.valid));
        setWholesalerReferrerName(response?.data?.businessName || '');
        setWholesalerRefError(response?.data?.valid ? '' : 'This wholesaler referral link is not valid.');
      })
      .catch((error: Error) => {
        if (!active) return;
        setWholesalerRefValid(false);
        setWholesalerRefError(error.message || 'This wholesaler referral link is not valid.');
      })
      .finally(() => {
        if (active) setWholesalerRefChecked(true);
      });
    return () => { active = false; };
  }, [wholesalerReferralCode]);

  useEffect(() => {
    if (!inviteToken) return;
    let active = true;
    api.getWholesalerInvite(inviteToken).then(({ data }) => {
      if (!active) return;
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setBusinessName(data.businessName || '');
      setOwnerName(data.contactName || '');
      setInviteError('');
    }).catch((error: Error) => {
      if (active) setInviteError(error.message || 'This invitation is invalid or has expired.');
    });
    return () => { active = false; };
  }, [inviteToken]);

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    // 1. Email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    // 2. Mobile number: exactly 10 digits numeric
    if (!/^[0-9]{10}$/.test(phone.trim())) {
      newErrors.phone = 'Mobile number must be exactly 10 numeric digits (e.g. 9820011990).';
    }

    // 3. Business Name & Owner Name
    if (!businessName.trim()) newErrors.businessName = 'Business/Shop name is required.';
    if (!ownerName.trim()) newErrors.ownerName = 'Owner full name is required.';

    // 4. Password: min 6 chars with at least one letter and one number
    if (!/^(?=.*[A-Za-z])(?=.*\d).{6,}$/.test(password)) {
      newErrors.password = 'Password must be at least 6 characters long and contain at least 1 letter and 1 number.';
    }

    // 5. Confirm Password match
    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const onlyDigits = (value: string, maxLength: number) => value.replace(/\D/g, '').slice(0, maxLength);
  const onlyLettersSpaces = (value: string, maxLength: number) =>
    value.replace(/[^a-zA-Z\s]/g, '').replace(/\s{2,}/g, ' ').slice(0, maxLength);
  const limitedText = (value: string, maxLength: number) => value.replace(/\s{2,}/g, ' ').slice(0, maxLength);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submissionInProgress.current) return;
    if (!validateForm()) {
      return;
    }

    if (refCode && refError) {
      setErrors((prev) => ({ ...prev, form: refError }));
      return;
    }
    if (wholesalerReferralCode && (!wholesalerRefChecked || !wholesalerRefValid)) {
      setErrors((prev) => ({
        ...prev,
        form: wholesalerRefError || 'Please wait while we validate the wholesaler referral link.',
      }));
      return;
    }

    submissionInProgress.current = true;
    setIsSubmitting(true);
    try {
      const attribution = readUtmAttribution();
      await registerWholesaler({
        businessName,
        businessType,
        registrationNumber: registrationNumber.trim(),
        businessLogo: businessLogo || undefined,
        ownerName,
        email,
        phone,
        inviteToken: inviteToken || undefined,
        wholesalerReferralCode: wholesalerRefValid ? wholesalerReferralCode : undefined,
        ref: refValid && refCode ? refCode : undefined,
        ...attribution,
      }, password);
      setRegistrationResult({ businessName, email });
    } catch (err: any) {
      const msg = err?.message || 'Registration failed.';
      if (msg.toLowerCase().includes('mobile') || msg.toLowerCase().includes('phone')) {
        setErrors((prev) => ({ ...prev, phone: msg, form: msg }));
      } else if (msg.toLowerCase().includes('email')) {
        setErrors((prev) => ({ ...prev, email: msg, form: msg }));
      } else {
        setErrors((prev) => ({ ...prev, form: msg }));
      }
    } finally {
      submissionInProgress.current = false;
      setIsSubmitting(false);
    }
  };

  const selectBusinessLogo = (file?: File) => {
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const allowedExtensions = /\.(jpe?g|png|webp)$/i;
    if (!allowedTypes.includes(file.type) || !allowedExtensions.test(file.name)) {
      setBusinessLogo(null);
      setErrors((previous) => ({ ...previous, businessLogo: 'Choose a JPG, JPEG, PNG, or WebP image.' }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setBusinessLogo(null);
      setErrors((previous) => ({ ...previous, businessLogo: 'Business logo must be 5 MB or smaller.' }));
      return;
    }
    setErrors((previous) => ({ ...previous, businessLogo: '' }));
    setBusinessLogo(file);
  };

  if (registrationResult) {
    const goToLogin = () => {
      if (onGoToLogin) onGoToLogin(registrationResult.email);
      else navigate(`/login?registered=1&email=${encodeURIComponent(registrationResult.email)}`, { replace: true });
    };

    return (
      <div className={`${embedded ? 'bg-white text-tradeflow-navy' : 'min-h-screen bg-tradeflow-gray-50 text-tradeflow-navy'} flex flex-col justify-center px-4 py-10 sm:px-6 lg:px-8`}>
        <div className="mx-auto w-full max-w-lg rounded-3xl border border-tradeflow-gray-200 bg-white p-8 text-center shadow-xl sm:p-10">
          <CheckCircle2 className="mx-auto size-16 text-tradeflow-green" />
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-tradeflow-navy">Registration Successful</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">Your account has been created. Please log in to continue.</p>
          <div className="mt-6 rounded-2xl bg-tradeflow-gray-50 p-4 text-left text-sm">
            <p className="font-bold text-tradeflow-navy">{registrationResult.businessName}</p>
            <p className="mt-1 text-gray-600">{registrationResult.email}</p>
          </div>
          <button
            type="button"
            onClick={goToLogin}
            className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-tradeflow-green px-5 py-3 text-sm font-bold text-tradeflow-navy shadow-md transition hover:bg-tradeflow-green-hover"
          >
            Go to Login <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${embedded ? 'bg-white text-tradeflow-navy' : 'min-h-screen bg-tradeflow-gray-50 text-tradeflow-navy'} flex flex-col justify-center py-4 px-4 sm:px-6 lg:px-8`}>
      <div className="sm:mx-auto sm:w-full sm:max-w-2xl text-center">
        <ThokStoreBrand className="justify-center" />
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-tradeflow-navy sm:text-3xl">
          Registration
        </h1>
      </div>

      <div className="mt-4 sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="bg-white px-6 py-6 shadow-xl rounded-3xl border border-tradeflow-gray-200 sm:p-8">
          {refCode && refValid && (
            <div className="mb-5 rounded-xl border border-tradeflow-green/30 bg-tradeflow-green/10 p-3 text-xs text-tradeflow-navy flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-tradeflow-green shrink-0" />
              <p className="font-bold">You are invited by {BRAND_NAME}</p>
            </div>
          )}

          {refCode && refError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Invalid or Inactive Registration Link</p>
                <p className="mt-0.5">{refError}</p>
              </div>
            </div>
          )}

          {wholesalerReferralCode && (
            <div className={`mb-5 rounded-xl border p-3 text-xs ${wholesalerRefValid ? 'border-tradeflow-green/30 bg-tradeflow-green/10 text-tradeflow-navy' : wholesalerRefError ? 'border-red-200 bg-red-50 text-red-700' : 'border-gray-200 bg-gray-50 text-gray-600'}`}>
              {wholesalerRefValid
                ? `You are referred by ${wholesalerReferrerName || 'a ThokStore wholesaler'}.`
                : wholesalerRefError || 'Validating wholesaler referral link...'}
            </div>
          )}

          {inviteToken && (
            <div className="mb-5 rounded-xl border border-tradeflow-green/30 bg-tradeflow-green/10 p-3 text-xs text-tradeflow-navy">
              <p className="font-bold">You are invited by {BRAND_NAME}</p>
              {inviteError && <p className="mt-1 text-red-700">{inviteError}</p>}
            </div>
          )}
          {errors.form && (
            <div className="mb-6 p-4 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                <span>{errors.form}</span>
              </div>
              {errors.form.toLowerCase().includes('already registered') && (
                <Link
                  to={`/login?email=${encodeURIComponent(email)}&mobile=${encodeURIComponent(phone)}`}
                  className="px-3 py-1.5 bg-white border border-red-300 text-red-700 rounded-xl hover:bg-red-700 hover:text-white transition-all font-bold shrink-0 text-xs shadow-xs"
                >
                  Already have an account? Log in
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Section 1: Basic Contact Information */}
            <div>
              <h2 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider pb-2 border-b border-tradeflow-gray-200 mb-4">
                Contact Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Email <span className="required-marker" aria-hidden="true">*</span></label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                    <input
                      type="email"
                      required
                      inputMode="email"
                      autoComplete="email"
                      maxLength={80}
                      value={email}
                      onChange={(e) => setEmail(e.target.value.trim().toLowerCase())}
                      placeholder="Enter email"
                      className={`w-full pl-10 pr-3.5 py-2.5 bg-tradeflow-gray-50 border rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                        errors.email ? 'border-red-500' : 'border-tradeflow-gray-200'
                      }`}
                    />
                  </div>
                  {errors.email && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.email}</span>}
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Mobile No. <span className="required-marker" aria-hidden="true">*</span></label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(onlyDigits(e.target.value, 10))}
                      placeholder="Enter mobile number"
                      className={`w-full pl-10 pr-3.5 py-2.5 bg-tradeflow-gray-50 border rounded-xl font-mono focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                        errors.phone ? 'border-red-500' : 'border-tradeflow-gray-200'
                      }`}
                    />
                  </div>
                  {errors.phone && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.phone}</span>}
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-dashed border-tradeflow-gray-300 bg-tradeflow-gray-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-tradeflow-gray-200 bg-white text-tradeflow-green">
                    {businessLogoPreview ? (
                      <img src={businessLogoPreview} alt="Business logo preview" className="h-full w-full object-contain" />
                    ) : (
                      <Building2 className="h-7 w-7" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <label htmlFor="business-logo" className="block font-bold text-gray-700">Business Logo</label>
                    <p className="mt-1 text-[10.5px] text-gray-500">JPG, JPEG, PNG, or WebP · up to 5 MB</p>
                    {businessLogo && <p className="mt-1 truncate text-[10.5px] font-semibold text-tradeflow-navy">{businessLogo.name}</p>}
                    {errors.businessLogo && <p className="mt-1 text-[10.5px] font-semibold text-red-600">{errors.businessLogo}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <label htmlFor="business-logo" className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-tradeflow-gray-200 bg-white px-3 py-2 text-xs font-bold text-tradeflow-navy hover:bg-tradeflow-gray-50">
                      <ImagePlus className="h-4 w-4" /> {businessLogo ? 'Change' : 'Choose logo'}
                    </label>
                    {businessLogo && (
                      <button
                        type="button"
                        onClick={() => setBusinessLogo(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-tradeflow-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100"
                      >
                        <X className="h-4 w-4" /> Remove
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="business-logo"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    selectBusinessLogo(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </div>
            </div>

            {/* Section 2: Business & Owner Profile */}
            <div>
              <h2 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider pb-2 border-b border-tradeflow-gray-200 mb-4">
                Business Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Business Name <span className="required-marker" aria-hidden="true">*</span></label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={businessName}
                    onChange={(e) => setBusinessName(limitedText(e.target.value, 80))}
                    placeholder="Enter business name"
                    className={`w-full px-3.5 py-2.5 bg-tradeflow-gray-50 border rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                      errors.businessName ? 'border-red-500' : 'border-tradeflow-gray-200'
                    }`}
                  />
                  {errors.businessName && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.businessName}</span>}
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Registration Type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-tradeflow-gray-50 border border-tradeflow-gray-200 rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green"
                  >
                    <option value="">Select registration type</option>
                    <option value="Proprietorship">Sole proprietorship</option>
                    <option value="Partnership">Partnership</option>
                    <option value="LLP">Limited liability partnership (LLP)</option>
                    <option value="Private Limited">Private limited company</option>
                    <option value="Public Limited">Public limited company</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Registration Number</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(limitedText(e.target.value, 100))}
                    placeholder="Enter CIN, LLPIN, or other registration number"
                    className="w-full px-3.5 py-2.5 bg-tradeflow-gray-50 border border-tradeflow-gray-200 rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Name <span className="required-marker" aria-hidden="true">*</span></label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={ownerName}
                    onChange={(e) => setOwnerName(onlyLettersSpaces(e.target.value, 60))}
                    placeholder="Enter name"
                    className={`w-full px-3.5 py-2.5 bg-tradeflow-gray-50 border rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                      errors.ownerName ? 'border-red-500' : 'border-tradeflow-gray-200'
                    }`}
                  />
                  {errors.ownerName && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.ownerName}</span>}
                </div>
              </div>
            </div>

            {/* Section 3: Password & Confirm Password */}
            <div>
              <h2 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider pb-2 border-b border-tradeflow-gray-200 mb-4">
                Account Security
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Password (Min 6 chars, Letter + Number) <span className="required-marker" aria-hidden="true">*</span></label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create password"
                      className={`w-full pl-10 pr-11 py-2.5 bg-tradeflow-gray-50 border rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                        errors.password ? 'border-red-500' : 'border-tradeflow-gray-200'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 hover:bg-white hover:text-green-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.password}</span>}
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Confirm Password <span className="required-marker" aria-hidden="true">*</span></label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={64}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password to confirm"
                      className={`w-full pl-10 pr-11 py-2.5 bg-tradeflow-gray-50 border rounded-xl focus:border-tradeflow-green focus:ring-1 focus:ring-tradeflow-green ${
                        errors.confirmPassword ? 'border-red-500' : 'border-tradeflow-gray-200'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((value) => !value)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 hover:bg-white hover:text-green-700"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && <span className="text-[10.5px] text-red-600 mt-1 block font-semibold">{errors.confirmPassword}</span>}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-tradeflow-gray-200">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 py-3 bg-tradeflow-green text-tradeflow-navy text-sm font-bold rounded-xl hover:bg-tradeflow-green-hover shadow-md transition-all disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
                {!isSubmitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </form>
        </div>

        {!embedded && (
          <div className="text-center mt-6">
            <p className="text-xs text-gray-500">
              Already registered?{' '}
              <Link to="/login" className="text-green-700 font-bold hover:underline">
                Log in to Wholesaler Portal
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <WholesalerProvider>
      <RegisterForm />
    </WholesalerProvider>
  );
}
