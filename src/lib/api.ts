import { invoke } from "@tauri-apps/api/core";
import type { Customer, CustomerInput, Visit } from "./customer";
import type { ImportRow } from "./import";

export const api = {
  customers: () => invoke<Customer[]>("list_customers"),
  addCustomer: (input: CustomerInput) => invoke<number>("add_customer", { input }),
  importCustomers: (rows: ImportRow[]) => invoke<number>("import_customers", { rows }),
  updateCustomer: (id: number, input: CustomerInput) => invoke<void>("update_customer", { id, input }),
  deleteCustomer: (id: number) => invoke<void>("delete_customer", { id }),
  visits: (customerId: number) => invoke<Visit[]>("list_visits", { customerId }),
  addVisit: (customerId: number, at: Date, memo: string) =>
    invoke<number>("add_visit", { customerId, visitedAt: at.toISOString(), memo }),
  updateVisit: (id: number, at: Date, memo: string) =>
    invoke<void>("update_visit", { id, visitedAt: at.toISOString(), memo }),
  deleteVisit: (id: number) => invoke<void>("delete_visit", { id }),
};

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
