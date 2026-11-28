import { z } from "zod";

export const ORDER_NUMBER_RE = /^HT-\d{5}$/;
export const TICKET_NUMBER_RE = /^T-\d+$/;

export const ticketSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Моля, въведете име (поне 2 символа).")
    .max(100, "Името е твърде дълго."),
  email: z.string().trim().toLowerCase().email("Моля, въведете валиден имейл адрес."),
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(ORDER_NUMBER_RE, "Номерът на поръчката е във формат HT-12345."),
  message: z
    .string()
    .trim()
    .min(10, "Опишете запитването си (поне 10 символа).")
    .max(4000, "Съобщението е твърде дълго (до 4000 символа)."),
});

export type TicketInput = z.infer<typeof ticketSchema>;

export const trackSchema = z.object({
  ticketNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(TICKET_NUMBER_RE, "Номерът на запитването е във формат T-1234."),
  email: z.string().trim().toLowerCase().email("Моля, въведете валиден имейл адрес."),
});

export type FieldErrors = Partial<Record<string, string>>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
