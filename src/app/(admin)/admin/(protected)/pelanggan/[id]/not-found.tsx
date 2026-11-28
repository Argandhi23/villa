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

export default function AdminCustomerNotFound() {
  return (
    <div className="flex flex-col gap-6 py-4">
      <Card className="max-w-lg">
        <CardHeader className="border-b border-border">
          <CardTitle>Pelanggan Tidak Ditemukan</CardTitle>
          <CardDescription>
            Data pelanggan dengan tautan tersebut tidak tersedia atau sudah
            tidak terdaftar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="default"
            render={<Link href="/admin/pelanggan" />}
            nativeButton={false}
          >
            <ArrowLeftIcon data-icon="inline-start" strokeWidth={1.5} />
            Kembali ke Data Pelanggan
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
