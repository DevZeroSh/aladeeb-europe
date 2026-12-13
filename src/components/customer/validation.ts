import { z } from "zod";

const text = z.string().trim().min(1).max(200);
const address = z.object({
  street: text,
  city: text,
  postcode: text,
  country: z.string().regex(/^[A-Z]{2}$/),
});
export const details = z.object({
  name: text,
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(5).max(40),
  address,
  billing: address.optional(),
  terms: z.boolean().refine((value) => value),
  simulateFailure: z.boolean().optional(),
});
export type Details = z.infer<typeof details>;
export function trackingPath(id: string, token?: string) {
  return encodeURIComponent(id) + (token ? "?token=" + encodeURIComponent(token) : "");
}
