"use client";

import { useState } from "react";
import {
  BadgePercentIcon,
  HomeIcon,
  ImagesIcon,
  LandmarkIcon,
  SparklesIcon,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADMIN_SETTINGS_TABS } from "@/features/villa/admin-schemas";
import type {
  AdminSettingsTab,
  AdminVillaFacility,
  AdminVillaGalleryItem,
  AdminVillaSettings,
} from "@/features/villa/admin-types";
import { AdminContactPaymentTab } from "@/features/villa/components/admin-contact-payment-tab";
import { AdminFacilitiesTab } from "@/features/villa/components/admin-facilities-tab";
import { AdminGalleryTab } from "@/features/villa/components/admin-gallery-tab";
import { AdminIdentityTab } from "@/features/villa/components/admin-identity-tab";
import { AdminPricingPolicyTab } from "@/features/villa/components/admin-pricing-policy-tab";

interface AdminSettingsWorkspaceProps {
  settings: AdminVillaSettings;
  facilities: AdminVillaFacility[];
  gallery: AdminVillaGalleryItem[];
  initialTab: AdminSettingsTab;
}

export function AdminSettingsWorkspace({
  settings,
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
      <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
        <TabsTrigger
          value="identitas"
          className="flex-none py-1.5"
          data-testid="settings-tab-identitas"
        >
          <HomeIcon strokeWidth={1.5} />
          Identitas &amp; Deskripsi
        </TabsTrigger>
        <TabsTrigger
          value="tarif"
          className="flex-none py-1.5"
          data-testid="settings-tab-tarif"
        >
          <BadgePercentIcon strokeWidth={1.5} />
          Tarif &amp; Kebijakan
        </TabsTrigger>
        <TabsTrigger
          value="fasilitas"
          className="flex-none py-1.5 tabular-nums"
          data-testid="settings-tab-fasilitas"
        >
          <SparklesIcon strokeWidth={1.5} />
          Fasilitas ({facilities.length})
        </TabsTrigger>
        <TabsTrigger
          value="galeri"
          className="flex-none py-1.5 tabular-nums"
          data-testid="settings-tab-galeri"
        >
          <ImagesIcon strokeWidth={1.5} />
          Galeri Foto ({gallery.length})
        </TabsTrigger>
        <TabsTrigger
          value="kontak"
          className="flex-none py-1.5"
          data-testid="settings-tab-kontak"
        >
          <LandmarkIcon strokeWidth={1.5} />
          Rekening &amp; Kontak
        </TabsTrigger>
      </TabsList>

      <TabsContent value="identitas">
        <AdminIdentityTab settings={settings} />
      </TabsContent>

      <TabsContent value="tarif">
        <AdminPricingPolicyTab settings={settings} />
      </TabsContent>

      <TabsContent value="fasilitas">
        <AdminFacilitiesTab facilities={facilities} />
      </TabsContent>

      <TabsContent value="galeri">
        <AdminGalleryTab gallery={gallery} />
      </TabsContent>

      <TabsContent value="kontak">
        <AdminContactPaymentTab settings={settings} />
      </TabsContent>
    </Tabs>
  );
}
