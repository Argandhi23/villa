import {
  getPublicVillaRooms,
  getPublicVillaSettings,
} from "@/features/villa/queries";
import {
  buildGeneralInquiryWhatsAppUrl,
  getStartingRoomPrice,
} from "@/features/villa/villa-utils";
import { FloatingConciergeDock } from "@/features/villa/components/floating-concierge-dock";
import { MobileStickyBookingBar } from "@/features/villa/components/mobile-sticky-booking-bar";
import { PublicFooter } from "@/features/villa/components/public-footer";
import { PublicNavbar } from "@/features/villa/components/public-navbar";

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, rooms] = await Promise.all([
    getPublicVillaSettings(),
    getPublicVillaRooms(),
  ]);
  const villaName = settings?.name ?? "Villa Pondok Rumi";
  const whatsappUrl = settings
    ? buildGeneralInquiryWhatsAppUrl(settings.whatsapp_number, settings.name)
    : null;
  const startingPrice =
    rooms.length > 0 || settings
      ? getStartingRoomPrice(rooms, settings)
      : null;

  return (
    <div className="bg-villa-pattern flex min-h-screen flex-col text-foreground">
      <PublicNavbar villaName={villaName} whatsappUrl={whatsappUrl} />

      {/* Kanvas utama berlatar Linen dengan margin samping motif garis tropis tipis khas Vilarian di layar lebar */}
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col bg-background xl:border-x xl:border-border">
        <div id="konten-utama" className="flex flex-1 flex-col">
          {children}
        </div>
      </div>

      <PublicFooter settings={settings} />

      <FloatingConciergeDock
        villaName={villaName}
        whatsappUrl={whatsappUrl}
        maxNightsOnline={settings?.max_nights_online}
        timezone={settings?.timezone}
      />
      <MobileStickyBookingBar startingPrice={startingPrice} />
    </div>
  );
}
