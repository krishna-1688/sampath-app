/** The shop's UPI ID (VPA) for the door QR. Not given yet, so it is null and no QR is drawn (OQ-08). Never invent one. */
export const SHOP_UPI_VPA: string | null = null;

/** Where the pin map opens when the phone's position is not known (OQ-31). Distances and fees use the server's own copy in `settings`. */
export const SHOP_PIN = { lat: 11.1885845, lng: 78.869925 } as const;

/** Quick buttons on the address form. Empty until Krishna sends the real list (OQ-32); the customer types the village. */
export const VILLAGES: string[] = [];
