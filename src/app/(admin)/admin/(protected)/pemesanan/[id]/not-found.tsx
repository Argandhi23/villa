import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminBookingNotFound() {
  return (
    <div className="flex flex-col gap-6 py-4">
      <Card className="max-w-lg">
        <CardHeader className="border-b border-border">
          <CardTitle>Pemesanan Tidak Ditemukan</CardTitle>
          <CardDescription>
            Data pemesanan dengan tautan tersebut tidak tersedia atau mungkin
            telah dihapus.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="default"
            render={<Link href="/admin/pemesanan" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            Kembali ke Manajemen Pemesanan
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
