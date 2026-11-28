import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildFinancialReportCsv } from "@/features/reports/csv";
import { buildFinancialReportWorkbookBuffer } from "@/features/reports/excel";
import { getFinancialReportData } from "@/features/reports/queries";
import {
  buildReportExportFilename,
  formatReportPeriodLabelFromDates,
  reportExportQuerySchema,
} from "@/features/reports/schemas";
import { requireAdminForApi } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function extractZodErrors(error: z.ZodError): {
  firstMessage: string;
  fieldErrors: Record<string, string[]>;
} {
  const flattened = z.flattenError(error);
  const fieldErrors: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0]?.[0] ??
    "Parameter ekspor laporan tidak valid.";
  return { firstMessage, fieldErrors };
}

/**
 * GET /api/admin/reports/export?from=YYYY-MM-DD&to=YYYY-MM-DD&format=xlsx|csv
 *
 * Route Handler berproteksi ganda (`src/proxy.ts` + `requireAdminForApi()`) yang
 * mengekspor laporan pemesanan & pendapatan resmi menggunakan `server.ts` (RLS aktif).
 */
export async function GET(request: NextRequest) {
  const guard = await requireAdminForApi();
  if (!guard.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: "UNAUTHORIZED",
        message: guard.message,
      },
      {
        status: guard.status,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const rawFrom = request.nextUrl.searchParams.get("from") ?? "";
  const rawTo = request.nextUrl.searchParams.get("to") ?? "";
  const rawFormat = request.nextUrl.searchParams.get("format") ?? "xlsx";

  const parsed = reportExportQuerySchema.safeParse({
    from: rawFrom,
    to: rawTo,
    format: rawFormat,
  });

  if (!parsed.success) {
    const { firstMessage, fieldErrors } = extractZodErrors(parsed.error);
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: firstMessage,
        fieldErrors,
      },
      {
        status: 400,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const { from, to, format } = parsed.data;

  try {
    const report = await getFinancialReportData(guard.supabase, { from, to });
    const periodLabel = formatReportPeriodLabelFromDates(from, to);
    const filename = buildReportExportFilename(from, to, format);

    if (format === "csv") {
      const csvContent = buildFinancialReportCsv(report, periodLabel);
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const xlsxBuffer = await buildFinancialReportWorkbookBuffer(
      report,
      periodLabel
    );
    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        code: "INTERNAL_ERROR",
        message: "Gagal menghasilkan berkas laporan. Silakan coba kembali.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
