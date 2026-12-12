"use client";

import { createContext, useContext } from "react";

// Kontaktadresse (CONTACT_EMAIL) für «Foto melden» in der Grossansicht; wird zur Laufzeit im Layout gesetzt
const ContactContext = createContext<string | null>(null);

export function ContactProvider({ contact, children }: { contact: string | null; children: React.ReactNode }) {
  return <ContactContext.Provider value={contact}>{children}</ContactContext.Provider>;
}

export const useContact = () => useContext(ContactContext);
