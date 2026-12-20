"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Crown, Diamond, MessageCircle, Search, Users } from "lucide-react";
import { BUSINESS_RULES, LABELS } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useCheckoutPremium, useMyOrders, useProducts, useSubscription } from "@/hooks/use-billing";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { IconBadge, MenuRow, SOFT } from "@/components/ui/rows";
import { dateLabel, rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

const cta = "w-full h-14 rounded-full bg-[#0B63F6] text-white text-base font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 disabled:opacity-50";

export default function PremiumPage() {
  const router = useRouter();
  const { isPremium } = useAccess();
  const products = useProducts("PREMIUM");
  const sub = useSubscription();
  const orders = useMyOrders();
  const checkout = useCheckoutPremium();
  const [step, setStep] = useState<"info" | "review">("info");
  const [agree, setAgree] = useState(false);
  const [understand, setUnderstand] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const product = products.data?.[0];
  const openOrder = orders.data?.find((o) => o.productType === "PREMIUM" && (o.status === "AWAITING_PAYMENT" || o.status === "AWAITING_VERIFICATION"));
  const s = sub.data;

  const buy = async () => {
    if (!product) return;
    setError(null);
    try {
      const order = await checkout.mutateAsync(product.id);
      router.push(`/orders/${order.id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (products.isLoading) return <LoadingBlock />;

  // ---- Review & confirm ------------------------------------------------
  if (step === "review" && product) {
    const days = product.durationDays ?? BUSINESS_RULES.PREMIUM_PERIOD_DAYS;
    return (
      <div className="pb-6">
        <PageHeader title="Review & confirm" subtitle="Check the details before you pay." />
        <div className="px-4 space-y-3.5">
          {error && <Notice tone="error">{error}</Notice>}
          <div className={`${SOFT} p-4 space-y-3`}>
            <div className="flex items-center gap-3 pb-3 border-b border-[#E6ECF8]">
              <span className="w-14 h-14 rounded-2xl bg-[#FFF0D0] text-[#F59E0B] flex items-center justify-center">
                <Crown className="w-7 h-7 fill-[#F59E0B]" />
              </span>
              <div>
                <p className="text-lg font-extrabold text-[#0B1A7C]">{product.name}</p>
                <p className="text-sm text-[#5B6485]">{days} days per payment</p>
              </div>
            </div>
            {[
              ["Plan", `Premium · Monthly`],
              ["Payment method", "Bank transfer"],
              ["Starts", isPremium ? "After your current period ends" : "After payment is verified"],
              ["Renewal", "Manual — we remind you before it ends"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-sm">
                <span className="text-[#5B6485]">{k}</span>
                <span className="font-extrabold text-[#0B1A7C] text-right">{v}</span>
              </div>
            ))}
          </div>
          <div className={`${SOFT} p-4 space-y-2`}>
            <p className="text-lg font-extrabold text-[#0B1A7C]">Payment summary</p>
            <div className="flex justify-between text-sm">
              <span className="text-[#5B6485]">Membership price</span>
              <span className="font-extrabold text-[#0B1A7C]">{rupiah(product.price)}</span>
            </div>
            <div className="flex justify-between text-sm pt-2 border-t border-[#E6ECF8]">
              <span className="font-extrabold text-[#0B1A7C]">Total due today</span>
              <span className="font-extrabold text-[#0B63F6]">{rupiah(product.price)}</span>
            </div>
            <p className="text-[11px] text-[#8A93B5]">A unique code is added to your transfer so we can match it. You have 24 hours to pay.</p>
          </div>
          <h2 className="text-lg font-extrabold text-[#0B1A7C]">Before you confirm</h2>
          {[
            [agree, setAgree, "I agree to the Terms of Service and the Privacy Policy."],
            [understand, setUnderstand, "I understand Premium Membership does not include Matchmaking packages."],
          ].map(([val, set, text], i) => (
            <label key={i} className={`${SOFT} flex items-start gap-3 p-3.5 text-sm text-[#2E3A63]`}>
              <input type="checkbox" checked={val as boolean} onChange={(e) => (set as (v: boolean) => void)(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#0B63F6]" />
              {text as string}
            </label>
          ))}
          {(process.env.NEXT_PUBLIC_TERMS_URL || process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL) && (
            <div className="flex flex-wrap gap-3 text-xs font-bold text-primary">
              {process.env.NEXT_PUBLIC_TERMS_URL && <a href={process.env.NEXT_PUBLIC_TERMS_URL} target="_blank" rel="noopener noreferrer">Terms of Service</a>}
              {process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL && <a href={process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer">Privacy Policy</a>}
            </div>
          )}
          <button onClick={() => setStep("info")} className="block mx-auto text-sm font-bold text-[#0B63F6]">
            Change plan or payment method
          </button>
          <button className={cta} disabled={!agree || !understand || checkout.isPending} onClick={buy}>
            {checkout.isPending ? "Creating invoice..." : "Confirm and pay"} <ArrowRight className="w-5 h-5" />
          </button>
          <p className="text-center text-xs text-[#8A93B5]">You pay by bank transfer. An admin verifies your proof of payment.</p>
        </div>
      </div>
    );
  }

  // ---- Sudah Premium ----------------------------------------------------
  if (isPremium) {
    return (
      <div className="pb-6 px-4 space-y-3.5">
        <div className="text-center pt-2 space-y-2">
          <span className="w-20 h-20 mx-auto rounded-full bg-[#FFF0D0] flex items-center justify-center">
            <Crown className="w-10 h-10 text-[#F59E0B]" />
          </span>
          <h1 className="font-[family-name:var(--font-playfair)] text-[28px] font-bold text-[#0B1A7C]">You&apos;re a Premium Member</h1>
          <p className="text-[13px] text-[#5B6485]">Member discovery, direct messaging, and official groups are now unlocked.</p>
          <span className="inline-block px-3 py-1 rounded-full bg-[#DDF5E6] text-[#1E9E54] text-xs font-bold">{s?.status === "GRACE" ? "Grace period" : "Premium active"}</span>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <h2 className="text-lg font-extrabold text-[#0B1A7C]">Start here</h2>
        <MenuRow href="/explore/members" icon={Users} tone="blue" title="Discover members" desc="Browse profiles and say hello." />
        <MenuRow href="/chat/new" icon={MessageCircle} tone="purple" title="Start a chat" desc="Pick someone and send a message request." />
        <MenuRow href="/groups" icon={Users} tone="green" title="Join an official group" desc="Groups are created and managed by Chibi staff." />
        {s && (
          <div className={`${SOFT} p-4 space-y-2`}>
            <p className="text-lg font-extrabold text-[#0B1A7C]">Your membership</p>
            {[
              ["Status", s.status === "GRACE" ? `Grace until ${dateLabel(s.graceEndsAt)} — full access` : `Active until ${dateLabel(s.currentPeriodEnd)} (${s.daysLeft} days left)`],
              ["Billing cycle", "Monthly"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-sm">
                <span className="text-[#5B6485]">{k}</span>
                <span className="font-extrabold text-[#0B1A7C] text-right">{v}</span>
              </div>
            ))}
          </div>
        )}
        {openOrder ? (
          <Link href={`/orders/${openOrder.id}`} className={cta}>
            Continue invoice {openOrder.invoiceNo} ({LABELS.orderStatus[openOrder.status]})
          </Link>
        ) : (
          <button className={cta} onClick={() => setStep("review")}>
            Extend 30 days <ArrowRight className="w-5 h-5" />
          </button>
        )}
        {s && s.periods.length > 0 && (
          <div className={`${SOFT} p-4 space-y-2`}>
            <p className="text-sm font-extrabold text-[#0B1A7C]">Riwayat periode</p>
            {s.periods.map((p) => (
              <Link key={p.orderId} href={`/orders/${p.orderId}`} className="flex justify-between text-xs text-[#5B6485] py-1">
                <span>{p.invoiceNo}</span>
                <span>
                  {dateLabel(p.periodStart)} – {dateLabel(p.periodEnd)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ---- Info Premium (belum berlangganan) ---------------------------------
  return (
    <div className="pb-6 px-4 space-y-3.5">
      <div className="relative pr-24">
        <p className="text-[11px] font-bold tracking-[0.2em] text-[#5B6485]">PREMIUM MEMBERSHIP</p>
        <h1 className="font-[family-name:var(--font-playfair)] text-[32px] leading-tight font-bold text-[#0B1A7C]">Connect more with Premium</h1>
        <p className="text-[13px] text-[#5B6485] mt-1">Premium Membership opens up member discovery, direct messaging, and official groups.</p>
        <img src="/art/chibi-girl-heart-hands.jpg" alt="" className="absolute right-0 top-2 w-24 h-28 rounded-2xl object-cover" />
      </div>
      {s?.status === "EXPIRED" && <Notice tone="warning">Premium berakhir. Grup kamu dibekukan sampai Premium diperpanjang.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <Section title="What Premium includes">
        <div className="space-y-2.5">
          <MenuRowStatic icon={Search} tone="blue" title="Discover Members" desc="Browse member profiles. What you see follows each member's privacy settings." />
          <MenuRowStatic icon={MessageCircle} tone="purple" title="Direct Messaging" desc="Message members with message requests and privacy controls." />
          <MenuRowStatic icon={Users} tone="green" title="Official Groups" desc="Join official Chibi groups and take part in group chats." />
        </div>
      </Section>
      <div className="rounded-2xl bg-[#E4EDFB] p-4 space-y-2">
        <p className="text-lg font-extrabold text-[#0B1A7C]">Always included for everyone</p>
        {["Official events and a simple Yes/No attendance", "Your profile, settings, and privacy controls", "Information about Matchmaking services"].map((t) => (
          <p key={t} className="flex items-center gap-2.5 text-sm text-[#2E3A63]">
            <span className="w-6 h-6 rounded-full bg-[#1E9E54] text-white flex items-center justify-center shrink-0">
              <Check className="w-3.5 h-3.5" />
            </span>
            {t}
          </p>
        ))}
      </div>
      <Link href="/matchmaking/packages" className="flex items-center gap-3 rounded-2xl bg-[#FFF4D6] p-3.5">
        <IconBadge icon={Diamond} tone="amber" />
        <span className="flex-1">
          <span className="block text-[15px] font-extrabold text-[#0B1A7C]">Matchmaking is a separate service</span>
          <span className="block text-xs text-[#8A5A00] leading-snug">Packages are not included in Premium Membership. See Basic Assisted and Premium Full-Service.</span>
        </span>
      </Link>
      {product ? (
        openOrder ? (
          <Link href={`/orders/${openOrder.id}`} className={cta}>
            Continue invoice {openOrder.invoiceNo} ({LABELS.orderStatus[openOrder.status]})
          </Link>
        ) : (
          <>
            <button className={cta} onClick={() => setStep("review")}>
              Upgrade to Premium <ArrowRight className="w-5 h-5" />
            </button>
            <p className="text-center text-xs text-[#8A93B5]">
              {rupiah(product.price)} per {product.durationDays ?? 30} days · bank transfer · pricing is shown again before you confirm.
            </p>
          </>
        )
      ) : (
        <Notice tone="warning">Paket Premium belum tersedia.</Notice>
      )}
    </div>
  );
}

function MenuRowStatic({ icon, tone, title, desc }: { icon: typeof Users; tone: "blue" | "purple" | "green"; title: string; desc: string }) {
  return (
    <div className={`${SOFT} flex items-center gap-3 p-3`}>
      <IconBadge icon={icon} tone={tone} />
      <span>
        <span className="block text-[15px] font-extrabold text-[#0B1A7C]">{title}</span>
        <span className="block text-xs text-[#5B6485] leading-snug">{desc}</span>
      </span>
    </div>
  );
}
