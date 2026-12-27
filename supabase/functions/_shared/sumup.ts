export interface SumUpCheckout {
  id: string;
  status: string;
  amount: number;
  currency: string;
  checkout_reference: string;
  hosted_checkout_url?: string;
  transaction_code?: string;
  transactions?: { transaction_code?: string; status?: string }[];
}

export interface CreateCheckoutInput {
  checkoutReference: string;
  amountPence: number;
  description: string;
  redirectUrl: string;
  returnUrl: string;
}

export interface SumUpClient {
  createCheckout(input: CreateCheckoutInput): Promise<SumUpCheckout>;
  getCheckout(id: string): Promise<SumUpCheckout | null>;
}

export function createSumUpClient(options: {
  apiKey: string;
  merchantCode: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): SumUpClient {
  const baseUrl = options.baseUrl ?? "https://api.sumup.com";
  const doFetch = options.fetchImpl ?? fetch;

  function assertConfigured() {
    if (!options.apiKey || !options.merchantCode) throw new Error("SumUp is not configured");
  }

  return {
    async createCheckout(input) {
      assertConfigured();
      const response = await doFetch(`${baseUrl}/v0.1/checkouts`, {
        method: "POST",
        headers: { Authorization: `Bearer ${options.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          checkout_reference: input.checkoutReference,
          amount: Number((input.amountPence / 100).toFixed(2)),
          currency: "GBP",
          merchant_code: options.merchantCode,
          description: input.description,
          redirect_url: input.redirectUrl,
          return_url: input.returnUrl,
          hosted_checkout: { enabled: true }
        })
      });
      if (!response.ok) {
        throw new Error(`SumUp checkout creation failed with ${response.status}: ${await response.text()}`);
      }
      const checkout = (await response.json()) as SumUpCheckout;
      if (!checkout.id || !checkout.hosted_checkout_url) {
        throw new Error("SumUp did not return a hosted checkout URL");
      }
      return checkout;
    },

    async getCheckout(id) {
      assertConfigured();
      const response = await doFetch(`${baseUrl}/v0.1/checkouts/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${options.apiKey}` }
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`SumUp checkout lookup failed with ${response.status}`);
      return (await response.json()) as SumUpCheckout;
    }
  };
}

export function paidTransactionCode(checkout: SumUpCheckout): string {
  if (checkout.transaction_code) return checkout.transaction_code;
  const successful = checkout.transactions?.find((item) => item.status === "SUCCESSFUL");
  return successful?.transaction_code ?? "";
}
