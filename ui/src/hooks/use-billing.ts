"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  OrderView,
  ProductType,
  ProductView,
  RefundAccountInput,
  RefundView,
  SubmitProofInput,
  SubscriptionView,
} from "@/contracts";
import { api } from "@/lib/http";
import { authApi } from "@/lib/auth";

export const billingKeys = {
  products: (type?: ProductType) => ["billing", "products", type ?? "all"] as const,
  orders: ["billing", "orders"] as const,
  order: (id: string) => ["billing", "order", id] as const,
  subscription: ["billing", "subscription"] as const,
  refunds: ["billing", "refunds"] as const,
};

export const useProducts = (type?: ProductType) =>
  useQuery({ queryKey: billingKeys.products(type), queryFn: () => api.get<ProductView[]>("/products", { type }) });

export const useMyOrders = () => useQuery({ queryKey: billingKeys.orders, queryFn: () => api.get<OrderView[]>("/me/orders") });

/** Invoice dipantau berkala selama menunggu verifikasi admin. */
export const useOrder = (id: string) =>
  useQuery({
    queryKey: billingKeys.order(id),
    queryFn: () => api.get<OrderView>(`/orders/${id}`),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.status === "AWAITING_VERIFICATION" ? 15_000 : false),
  });

export const useSubscription = () =>
  useQuery({ queryKey: billingKeys.subscription, queryFn: () => api.get<SubscriptionView | null>("/me/subscription") });

export const useMyRefunds = () => useQuery({ queryKey: billingKeys.refunds, queryFn: () => api.get<RefundView[]>("/me/refunds") });

function useBillingMutation<V, D>(fn: (v: V) => Promise<D>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["billing"] });
      await authApi.reloadMe().catch(() => undefined);
    },
  });
}

export const useCheckoutPremium = () =>
  useBillingMutation((productId: string) => api.post<OrderView>("/orders", { productType: "PREMIUM", productId }));
export const useCancelOrder = () => useBillingMutation((id: string) => api.post<OrderView>(`/orders/${id}/cancel`));
export const useSubmitProof = (orderId: string) =>
  useBillingMutation((input: SubmitProofInput) => api.post<OrderView>(`/orders/${orderId}/proofs`, input));
export const useSetRefundAccount = () =>
  useBillingMutation(({ id, input }: { id: string; input: RefundAccountInput }) => api.patch<RefundView>(`/refunds/${id}/account`, input));
