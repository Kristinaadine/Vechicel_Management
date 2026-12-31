import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { handleApiError, ok, requireApiUser } from "@/lib/api";
import { appOriginFromRequest, scanUrl } from "@/lib/origin";
import { getVehicleDetail } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const user = await requireApiUser();
    const { id } = await params;
    const vehicle = getVehicleDetail(user, Number(id));
    const url = scanUrl(appOriginFromRequest(req), vehicle.qrToken);

    if (req.nextUrl.searchParams.get("format") === "json") {
      return ok({ url, token: vehicle.qrToken, plateNumber: vehicle.plateNumber });
    }

    const buffer = await QRCode.toBuffer(url, {
      type: "png",
      width: 900,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0E2A2B", light: "#FFFFFF" },
    });

    const download = req.nextUrl.searchParams.get("download") === "1";
    const filename = `QR-${vehicle.plateNumber.replace(/\s+/g, "-")}.png`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "no-store, max-age=0",
        ...(download ? { "Content-Disposition": `attachment; filename="${filename}"` } : {}),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
