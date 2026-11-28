import { getPublicVillaSettings } from "@/features/villa/queries";
import {
  buildGeneralInquiryWhatsAppUrl,
  getStartingNightlyPrice,
} from "@/features/villa/villa-utils";
import { MobileStickyBookingBar } from "@/features/villa/components/mobile-sticky-booking-bar";
import { PublicFooter } from "@/features/villa/components/public-footer";
import { PublicNavbar } from "@/features/villa/components/public-navbar";

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getPublicVillaSettings();
  const villaName = settings?.name ?? "Villa Pondok Rummi";
  const whatsappUrl = settings
    ? buildGeneralInquiryWhatsAppUrl(settings.whatsapp_number, settings.name)
    : null;
  const startingPrice = settings ? getStartingNightlyPrice(settings) : null;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicNavbar villaName={villaName} whatsappUrl={whatsappUrl} />
      <div id="konten-utama" className="flex flex-1 flex-col">
        {children}
      </div>
      <PublicFooter settings={settings} />
      <MobileStickyBookingBar startingPrice={startingPrice} />
    </div>
  );
}
