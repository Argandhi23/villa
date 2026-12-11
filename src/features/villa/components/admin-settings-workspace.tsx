"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  BadgePercentIcon,
  BedDoubleIcon,
  HomeIcon,
  ImagesIcon,
  LandmarkIcon,
  SparklesIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADMIN_SETTINGS_TABS } from "@/features/villa/admin-schemas";
import type {
  AdminSettingsTab,
  AdminVillaFacility,
  AdminVillaGalleryItem,
  AdminVillaRoom,
  AdminVillaSettings,
} from "@/features/villa/admin-types";

function SettingsTabSkeleton() {
  return (
    <Card aria-busy="true">
      <CardHeader className="border-b border-border">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3.5 w-80 max-w-full" />
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </CardContent>
    </Card>
  );
}

const preloadIdentityTab = () =>
  import("@/features/villa/components/admin-identity-tab");
const preloadRoomsTab = () =>
  import("@/features/villa/components/admin-rooms-tab");
const preloadPricingTab = () =>
  import("@/features/villa/components/admin-pricing-policy-tab");
const preloadFacilitiesTab = () =>
  import("@/features/villa/components/admin-facilities-tab");
const preloadGalleryTab = () =>
  import("@/features/villa/components/admin-gallery-tab");
const preloadContactTab = () =>
  import("@/features/villa/components/admin-contact-payment-tab");

const LazyAdminIdentityTab = dynamic(
  () => preloadIdentityTab().then((mod) => ({ default: mod.AdminIdentityTab })),
  { loading: () => <SettingsTabSkeleton /> }
);

const LazyAdminRoomsTab = dynamic(
  () => preloadRoomsTab().then((mod) => ({ default: mod.AdminRoomsTab })),
  { loading: () => <SettingsTabSkeleton /> }
);

const LazyAdminPricingPolicyTab = dynamic(
  () =>
    preloadPricingTab().then((mod) => ({
      default: mod.AdminPricingPolicyTab,
    })),
  { loading: () => <SettingsTabSkeleton /> }
);

const LazyAdminFacilitiesTab = dynamic(
  () =>
    preloadFacilitiesTab().then((mod) => ({
      default: mod.AdminFacilitiesTab,
    })),
  { loading: () => <SettingsTabSkeleton /> }
);

const LazyAdminGalleryTab = dynamic(
  () => preloadGalleryTab().then((mod) => ({ default: mod.AdminGalleryTab })),
  { loading: () => <SettingsTabSkeleton /> }
);

const LazyAdminContactPaymentTab = dynamic(
  () =>
    preloadContactTab().then((mod) => ({
      default: mod.AdminContactPaymentTab,
    })),
  { loading: () => <SettingsTabSkeleton /> }
);

interface AdminSettingsWorkspaceProps {
  settings: AdminVillaSettings;
  rooms: AdminVillaRoom[];
  facilities: AdminVillaFacility[];
  gallery: AdminVillaGalleryItem[];
  initialTab: AdminSettingsTab;
}

export function AdminSettingsWorkspace({
  settings,
  rooms,
  facilities,
  gallery,
  initialTab,
}: AdminSettingsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<AdminSettingsTab>(initialTab);

  function handleTabChange(nextValue: unknown) {
    if (
      typeof nextValue === "string" &&
      ADMIN_SETTINGS_TABS.includes(nextValue as AdminSettingsTab)
    ) {
      setActiveTab(nextValue as AdminSettingsTab);
    }
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={handleTabChange}
      className="gap-5"
      data-testid="admin-settings-tabs"
    >
      <TabsList className="w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
        <TabsTrigger
          value="identitas"
          className="flex-none py-1.5"
          data-testid="settings-tab-identitas"
          onMouseEnter={preloadIdentityTab}
          onFocus={preloadIdentityTab}
        >
          <HomeIcon strokeWidth={1.5} />
          Identitas &amp; Deskripsi
        </TabsTrigger>
        <TabsTrigger
          value="kamar"
          className="flex-none py-1.5 tabular-nums"
          data-testid="settings-tab-kamar"
          onMouseEnter={preloadRoomsTab}
          onFocus={preloadRoomsTab}
        >
          <BedDoubleIcon strokeWidth={1.5} />
          Tipe Kamar ({rooms.length})
        </TabsTrigger>
        <TabsTrigger
          value="tarif"
          className="flex-none py-1.5"
          data-testid="settings-tab-tarif"
          onMouseEnter={preloadPricingTab}
          onFocus={preloadPricingTab}
        >
          <BadgePercentIcon strokeWidth={1.5} />
          Tarif &amp; Kebijakan
        </TabsTrigger>
        <TabsTrigger
          value="fasilitas"
          className="flex-none py-1.5 tabular-nums"
          data-testid="settings-tab-fasilitas"
          onMouseEnter={preloadFacilitiesTab}
          onFocus={preloadFacilitiesTab}
        >
          <SparklesIcon strokeWidth={1.5} />
          Fasilitas ({facilities.length})
        </TabsTrigger>
        <TabsTrigger
          value="galeri"
          className="flex-none py-1.5 tabular-nums"
          data-testid="settings-tab-galeri"
          onMouseEnter={preloadGalleryTab}
          onFocus={preloadGalleryTab}
        >
          <ImagesIcon strokeWidth={1.5} />
          Galeri Foto ({gallery.length})
        </TabsTrigger>
        <TabsTrigger
          value="kontak"
          className="flex-none py-1.5"
          data-testid="settings-tab-kontak"
          onMouseEnter={preloadContactTab}
          onFocus={preloadContactTab}
        >
          <LandmarkIcon strokeWidth={1.5} />
          Rekening &amp; Kontak
        </TabsTrigger>
      </TabsList>

      <TabsContent value="identitas">
        {activeTab === "identitas" ? (
          <LazyAdminIdentityTab settings={settings} />
        ) : null}
      </TabsContent>

      <TabsContent value="kamar">
        {activeTab === "kamar" ? <LazyAdminRoomsTab rooms={rooms} /> : null}
      </TabsContent>

      <TabsContent value="tarif">
        {activeTab === "tarif" ? (
          <LazyAdminPricingPolicyTab settings={settings} />
        ) : null}
      </TabsContent>

      <TabsContent value="fasilitas">
        {activeTab === "fasilitas" ? (
          <LazyAdminFacilitiesTab facilities={facilities} />
        ) : null}
      </TabsContent>

      <TabsContent value="galeri">
        {activeTab === "galeri" ? (
          <LazyAdminGalleryTab gallery={gallery} rooms={rooms} />
        ) : null}
      </TabsContent>

      <TabsContent value="kontak">
        {activeTab === "kontak" ? (
          <LazyAdminContactPaymentTab settings={settings} />
        ) : null}
      </TabsContent>
    </Tabs>
  );
}
