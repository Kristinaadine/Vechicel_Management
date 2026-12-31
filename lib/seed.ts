import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { addDays, todayStr } from "./format";
import { hashPassword } from "./password";

export const DEMO_PASSWORD = "Vehiq#2026";

type BranchKey = "BRJ" | "BRA" | "BRK" | "BRY";
type CategoryKey = "PERSONAL" | "OPERATIONAL" | "LOGISTIC";

interface MasterRow {
  no: number;
  plate: string;
  user: string;
  category: CategoryKey;
  branch: BranchKey;
  brand: string;
  model: string;
  color: string | null;
  year: number | null;
  vendorService: string | null;
  stnkDue: string | null;
  lastKm: number | null;
  nextKm: number | null;
  lastDate: string | null;
  nextDate: string | null;
  notes?: string;
}

const MASTER_VEHICLES: MasterRow[] = [
  { no: 1, plate: "A 1825 WC", user: "Bu Nury", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Merah", year: 2021, vendorService: "Nasmoco Janti", stnkDue: "2026-09-02", lastKm: 61491, nextKm: 71491, lastDate: "2025-12-29", nextDate: "2026-06-29" },
  { no: 2, plate: "A 1276 VUA", user: "Ms. Supipi", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Silver", year: 2025, vendorService: "Nasmoco Janti", stnkDue: "2026-07-18", lastKm: null, nextKm: null, lastDate: "2025-11-11", nextDate: "2026-05-11", notes: "Hanya cek engine" },
  { no: 3, plate: "A 1693 ZU", user: "Operational", category: "OPERATIONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Gold", year: 2018, vendorService: "Nasmoco Janti", stnkDue: "2026-05-15", lastKm: 138703, nextKm: 148703, lastDate: "2025-12-22", nextDate: "2026-06-22" },
  { no: 4, plate: "A 1283 VVA", user: "Mr. Sanjeewa", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Hitam", year: 2025, vendorService: "Nasmoco Janti", stnkDue: "2026-05-30", lastKm: null, nextKm: null, lastDate: "2025-11-12", nextDate: "2026-05-12", notes: "Hanya cek engine" },
  { no: 5, plate: "A 1795 ZC", user: "Ms. Asha", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Sienta", color: "Grey", year: 2016, vendorService: "Nasmoco Janti", stnkDue: "2026-08-31", lastKm: 51880, nextKm: 61880, lastDate: "2025-07-09", nextDate: "2026-01-09" },
  { no: 6, plate: "A 1120 WH", user: "Mr. Gokul", category: "PERSONAL", branch: "BRJ", brand: "Daihatsu", model: "Avanza", color: "Hitam", year: 2020, vendorService: "Nasmoco Janti", stnkDue: "2026-12-07", lastKm: 75607, nextKm: 85607, lastDate: "2025-08-06", nextDate: "2026-02-06" },
  { no: 7, plate: "A 1121 WH", user: "Ms. Chhaya", category: "PERSONAL", branch: "BRJ", brand: "Honda", model: "Avanza", color: "Grey", year: 2020, vendorService: "Nasmoco Janti", stnkDue: "2026-12-07", lastKm: 100158, nextKm: 110158, lastDate: "2025-10-13", nextDate: "2026-04-13" },
  { no: 8, plate: "A 1125 WH", user: "Mr. Mindika", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Grey", year: 2020, vendorService: "Nasmoco Janti", stnkDue: "2026-12-07", lastKm: 96608, nextKm: 97608, lastDate: "2025-12-30", nextDate: "2026-06-30" },
  { no: 9, plate: "A 1174 WH", user: "Mr. Arun", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Silver", year: 2020, vendorService: "Nasmoco Janti", stnkDue: "2025-12-11", lastKm: 87327, nextKm: 97327, lastDate: "2025-09-10", nextDate: "2026-03-10" },
  { no: 10, plate: "A 1564 VV", user: "Mr. Raja", category: "PERSONAL", branch: "BRJ", brand: "Honda", model: "HR-V", color: "Grey", year: 2016, vendorService: "Honda", stnkDue: "2026-04-20", lastKm: 120121, nextKm: 130121, lastDate: "2025-06-10", nextDate: "2025-12-10" },
  { no: 11, plate: "A 1692 ZU", user: "Operational", category: "OPERATIONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Grey", year: 2018, vendorService: "Nasmoco Janti", stnkDue: "2026-05-15", lastKm: 173192, nextKm: 183192, lastDate: "2025-10-02", nextDate: "2026-04-02" },
  { no: 12, plate: "A 1648 VP", user: "Mr. Akila", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Grey", year: 2022, vendorService: "Nasmoco Janti", stnkDue: "2026-06-22", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 13, plate: "A 1649 VP", user: "Mr. Ajantha", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Grey", year: 2022, vendorService: "Nasmoco Janti", stnkDue: "2026-06-22", lastKm: 67580, nextKm: 77580, lastDate: "2025-08-08", nextDate: "2026-02-08" },
  { no: 14, plate: "A 1179 VUA", user: "Mr. Karuna", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Silver", year: 2025, vendorService: "Nasmoco Janti", stnkDue: "2026-07-18", lastKm: null, nextKm: null, lastDate: "2025-11-12", nextDate: "2026-05-12", notes: "Hanya cek engine" },
  { no: 15, plate: "A 1256 XB", user: "Mr. Kundan", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Innova", color: "Gold", year: 2013, vendorService: "Nasmoco Janti", stnkDue: "2026-06-20", lastKm: 275163, nextKm: 285163, lastDate: "2025-07-02", nextDate: "2026-01-02" },
  { no: 16, plate: "A 1068 VGA", user: "Mr. Prabath", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Hitam", year: 2023, vendorService: "Nasmoco Janti", stnkDue: "2026-07-06", lastKm: 29331, nextKm: 39331, lastDate: "2025-06-03", nextDate: "2025-12-03" },
  { no: 17, plate: "A 1454 YR", user: "Ms. Angie", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "New Avanza", color: "Putih", year: 2021, vendorService: "Nasmoco Janti", stnkDue: "2026-01-14", lastKm: 75308, nextKm: 85308, lastDate: "2025-09-30", nextDate: "2026-03-30" },
  { no: 18, plate: "A 1729 XG", user: "Operational", category: "OPERATIONAL", branch: "BRJ", brand: "Toyota", model: "Innova", color: "Grey", year: 2014, vendorService: "Nasmoco Janti", stnkDue: "2026-05-30", lastKm: 326906, nextKm: 336906, lastDate: "2025-12-19", nextDate: "2026-06-19" },
  { no: 19, plate: "A 1160 VCA", user: "Mr. Vijayan", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Hitam", year: 2018, vendorService: "Nasmoco Janti", stnkDue: "2026-05-08", lastKm: 167883, nextKm: 177883, lastDate: "2025-09-16", nextDate: "2026-03-16" },
  { no: 20, plate: "A 1884 ZY", user: "Operational", category: "OPERATIONAL", branch: "BRJ", brand: "Toyota", model: "Innova", color: "Hitam", year: 2012, vendorService: "Nasmoco Janti", stnkDue: "2026-10-11", lastKm: 460812, nextKm: 465812, lastDate: "2025-12-23", nextDate: "2026-06-23" },
  { no: 21, plate: "A 1692 VR", user: "Mr. Pushya", category: "PERSONAL", branch: "BRJ", brand: "Daihatsu", model: "Xenia", color: "Hitam", year: 2022, vendorService: "Nasmoco Janti", stnkDue: "2026-03-22", lastKm: 100499, nextKm: 110499, lastDate: "2025-05-08", nextDate: "2026-11-08" },
  { no: 22, plate: "A 1409 XK", user: "Operational", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Alphard", color: "Putih", year: 2010, vendorService: "Nasmoco Janti", stnkDue: "2026-10-11", lastKm: 95578, nextKm: 100576, lastDate: "2025-07-03", nextDate: "2026-01-03" },
  { no: 23, plate: "A 1851 XG", user: "Operational", category: "OPERATIONAL", branch: "BRJ", brand: "Toyota", model: "Livina", color: "Maroon", year: 2013, vendorService: "Nissan Mlati", stnkDue: "2026-05-14", lastKm: 230196, nextKm: 240196, lastDate: "2025-12-27", nextDate: "2026-06-27" },
  { no: 24, plate: "A 1064 VGA", user: "Mr. Ramesh", category: "PERSONAL", branch: "BRJ", brand: "Honda", model: "New Avanza", color: "Hitam", year: 2023, vendorService: "Nasmoco Janti", stnkDue: "2026-07-06", lastKm: 30952, nextKm: 40952, lastDate: "2025-06-13", nextDate: "2025-12-13" },
  { no: 25, plate: "A 1369 VR", user: "Mr. Priyantha", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Grey", year: 2022, vendorService: "Nasmoco Janti", stnkDue: "2026-03-08", lastKm: 50163, nextKm: 60163, lastDate: "2025-12-29", nextDate: "2026-06-29" },
  { no: 26, plate: "A 1695 ZU", user: "Mr. Pujak", category: "PERSONAL", branch: "BRJ", brand: "Toyota", model: "Avanza", color: "Silver", year: 2018, vendorService: "Nasmoco Janti", stnkDue: "2026-05-15", lastKm: 108855, nextKm: 118855, lastDate: "2025-10-15", nextDate: "2026-04-15" },
  { no: 27, plate: "A 8979 ZD", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Putih", year: 2020, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 28, plate: "A 8071 ZE", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Putih", year: 2019, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 29, plate: "A 8096 ZE", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Kuning", year: 2021, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 30, plate: "A 8835 ZT", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Putih", year: 2020, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 31, plate: "A 8122 ZE", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Kuning", year: 2022, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 32, plate: "A 8167 ZR", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Putih", year: 2019, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 33, plate: "A 8138 ZR", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Kuning", year: 2021, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 34, plate: "A 8669 ZR", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Putih", year: 2020, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 35, plate: "A 8481 VB", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Kuning", year: 2022, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 36, plate: "A 8246 ZT", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Putih", year: 2019, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 37, plate: "AB 8252 CT", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Putih", year: 2021, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 38, plate: "A 8696 ZS", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Ranger", color: "Kuning", year: 2020, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 39, plate: "A 8123 ZE", user: "Logistic", category: "LOGISTIC", branch: "BRJ", brand: "Hino", model: "Dutro", color: "Putih", year: 2022, vendorService: "Hino MPM Jl. Wates", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 40, plate: "A 8245 ZT", user: "Logistic", category: "LOGISTIC", branch: "BRA", brand: "Hino", model: "Ranger", color: "Putih", year: 2020, vendorService: "Hino MPM Tangerang", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 41, plate: "A 8032 ZT", user: "Logistic", category: "LOGISTIC", branch: "BRA", brand: "Hino", model: "Ranger", color: "Kuning", year: 2019, vendorService: "Hino MPM Tangerang", stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 42, plate: "A 1655 VFA", user: "Mr. Kalai", category: "PERSONAL", branch: "BRK", brand: "Toyota", model: "Avanza", color: "Silver", year: null, vendorService: null, stnkDue: "2026-06-12", lastKm: 47722, nextKm: 57722, lastDate: null, nextDate: null },
  { no: 43, plate: "A 1550 ZU", user: "Mr. Kanna", category: "PERSONAL", branch: "BRK", brand: "Toyota", model: "Avanza", color: "Hitam", year: null, vendorService: null, stnkDue: "2026-05-08", lastKm: 156672, nextKm: 166672, lastDate: null, nextDate: null },
  { no: 44, plate: "A 1316 VX", user: "Operational", category: "OPERATIONAL", branch: "BRK", brand: "Toyota", model: "Avanza", color: "Silver", year: null, vendorService: null, stnkDue: "2026-11-12", lastKm: 370497, nextKm: 375497, lastDate: null, nextDate: null },
  { no: 45, plate: "A 1816 XT", user: "Operational", category: "OPERATIONAL", branch: "BRK", brand: "Nissan", model: "Livina", color: "Hitam", year: null, vendorService: null, stnkDue: "2026-03-31", lastKm: 331145, nextKm: 336145, lastDate: null, nextDate: null },
  { no: 46, plate: "A 1424 XJ", user: "Exs Mr. Uttam", category: "PERSONAL", branch: "BRY", brand: "Mercedes-Benz", model: "E230", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 47, plate: "A 369 XU", user: "Mr. Vijay Uttam", category: "PERSONAL", branch: "BRY", brand: "Mercedes-Benz", model: "E-Class", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 48, plate: "A 1791 ZY", user: "Operational", category: "OPERATIONAL", branch: "BRY", brand: "Lexus", model: "RX350", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 49, plate: "A 1315 XV", user: "Mr. Vivek", category: "PERSONAL", branch: "BRY", brand: "Honda", model: "CR-V", color: "Grey", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 50, plate: "AB 1814 BT", user: "Operational", category: "OPERATIONAL", branch: "BRY", brand: "Toyota", model: "Kijang Innova", color: "Putih", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 51, plate: "A 1651 VP", user: "Mr. Chandu", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Avanza", color: "Silver", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 52, plate: "A 1126 WH", user: "Mr. Santosh", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Avanza", color: "Putih", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 53, plate: "A 1690 VR", user: "Mr. Pavan", category: "PERSONAL", branch: "BRY", brand: "Daihatsu", model: "Xenia", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 54, plate: "A 1552 ZU", user: "Mr. Ranjit", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Avanza", color: "Grey", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 55, plate: "A 1597 WA", user: "Mr. Anil", category: "PERSONAL", branch: "BRY", brand: "Daihatsu", model: "Xenia", color: "Silver", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 56, plate: "AB 1868 AT", user: "Operational", category: "OPERATIONAL", branch: "BRY", brand: "Nissan", model: "Livina", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 57, plate: "A 1217 YU", user: "Mr. Vijay Badeka", category: "PERSONAL", branch: "BRY", brand: "Honda", model: "CR-V", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 58, plate: "A 1691 VR", user: "Mr. Sajeev", category: "PERSONAL", branch: "BRY", brand: "Daihatsu", model: "Xenia", color: "Putih", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 59, plate: "A 1066 VGA", user: "Mr. Abinab", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Avanza", color: "Silver", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 60, plate: "AB 1286 JW", user: "Mr. Renjit", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Yaris", color: "Merah", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 61, plate: "A 1282 VVA", user: "Mr. Jeetu", category: "PERSONAL", branch: "BRY", brand: "Toyota", model: "Avanza", color: "Hitam", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 62, plate: "A 1292 VCA", user: "Mr. Lalit", category: "PERSONAL", branch: "BRY", brand: "Honda", model: "CR-V", color: "Grey", year: null, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 63, plate: "A 1123 WH", user: "Operasional", category: "PERSONAL", branch: "BRA", brand: "Toyota", model: "Avanza", color: "Grey", year: 2020, vendorService: "Auto 2000 Cikupa", stnkDue: "2026-12-07", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 64, plate: "A 1124 WH", user: "Operasional", category: "OPERATIONAL", branch: "BRA", brand: "Toyota", model: "Avanza", color: "Silver", year: 2020, vendorService: "Auto 2000 Cikupa", stnkDue: "2026-12-07", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 65, plate: "A 1415 YY", user: "Mr. Ashok", category: "OPERATIONAL", branch: "BRA", brand: "Daihatsu", model: "Xenia", color: "Silver", year: 2012, vendorService: "bengkel 713", stnkDue: "2026-06-15", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 66, plate: "A 1963 VR", user: "Mr. Manoj", category: "PERSONAL", branch: "BRA", brand: "Daihatsu", model: "Xenia", color: "Hitam", year: 2022, vendorService: "Auto tara Cikokol", stnkDue: "2026-06-11", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 67, plate: "A 1825 YZ", user: "Buyer", category: "OPERATIONAL", branch: "BRA", brand: "Toyota", model: "Alphard", color: "Hitam", year: 2006, vendorService: "Ko Afa Kemayoran", stnkDue: "2026-09-24", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 68, plate: "A 1104 ZQ", user: "Ibu Kavita/Buyer", category: "OPERATIONAL", branch: "BRA", brand: "Honda", model: "CRV", color: "Grey", year: 2017, vendorService: "Honda Permata Hijau", stnkDue: "2026-10-16", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 69, plate: "PENDING-69", user: "Mr Vijay Uttam", category: "PERSONAL", branch: "BRA", brand: "BYD", model: "Denza", color: "Putih", year: 2025, vendorService: null, stnkDue: null, lastKm: null, nextKm: null, lastDate: null, nextDate: null, notes: "Nomor polisi belum tersedia pada data master." },
  { no: 70, plate: "A 1403 VRA", user: "Mr. Singh", category: "PERSONAL", branch: "BRA", brand: "Hyundai", model: "Palisade", color: "Biru", year: 2024, vendorService: null, stnkDue: "2026-12-16", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 71, plate: "A 1448 VAA", user: "Mr. Singh", category: "PERSONAL", branch: "BRA", brand: "Mercedes-Benz", model: "Jeep", color: "Grey", year: 2022, vendorService: null, stnkDue: "2026-11-08", lastKm: null, nextKm: null, lastDate: null, nextDate: null },
  { no: 72, plate: "A 8245 ZT-2", user: "Logistic", category: "LOGISTIC", branch: "BRA", brand: "Hino", model: "Dutro", color: "Hijau", year: 2021, vendorService: null, stnkDue: "2025-11-26", lastKm: null, nextKm: null, lastDate: null, nextDate: null, notes: "Duplikat plat A 8245 ZT (Hino Dutro Hijau 2021)." },
  { no: 73, plate: "A 8032 ZT-2", user: "Logistic", category: "LOGISTIC", branch: "BRA", brand: "Hino", model: "Dutro", color: "Hijau", year: 2021, vendorService: null, stnkDue: "2026-10-08", lastKm: null, nextKm: null, lastDate: null, nextDate: null, notes: "Duplikat plat A 8032 ZT (Hino Dutro Hijau 2021)." },
];

/**
 * Seeds the 4 branches (BRJ, BRA, BRK, BRY), 10 role-based demo accounts,
 * and all 73 Vehicle Management Master Data records.
 */
export function seedDatabase(db: DatabaseSync): void {
  const today = todayStr();
  const now = Date.now();
  const isoMinutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const isoDaysAgo = (days: number, time = "09:00") =>
    new Date(`${addDays(today, -days)}T${time}:00+07:00`).toISOString();

  const passwordHash = hashPassword(DEMO_PASSWORD);

  // ---------- Branches ----------
  const branches: { key: BranchKey; code: string; name: string; city: string }[] = [
    { key: "BRJ", code: "BRJ", name: "BRJ", city: "Yogyakarta" },
    { key: "BRA", code: "BRA", name: "BRA", city: "Tangerang" },
    { key: "BRK", code: "BRK", name: "BRK", city: "Cabang BRK" },
    { key: "BRY", code: "BRY", name: "BRY", city: "Cabang BRY" },
  ];
  const insertBranch = db.prepare(
    "INSERT INTO branches (code, name, city, created_at) VALUES (?, ?, ?, ?)",
  );
  const branchId = {} as Record<BranchKey, number>;
  for (const b of branches) {
    const res = insertBranch.run(b.code, b.name, b.city, isoDaysAgo(700));
    branchId[b.key] = Number(res.lastInsertRowid);
  }

  // ---------- Users ----------
  const users: {
    email: string;
    name: string;
    role: "ADMIN" | "GATE" | "BRANCH_ADMIN" | "MANAGEMENT";
    title: string;
    branch: BranchKey | null;
  }[] = [
    { email: "admin@vehiq.id", name: "Raka Pradipta", role: "ADMIN", title: "IT & Fleet System Administrator", branch: null },
    { email: "gate@vehiq.id", name: "Yusuf Hidayat", role: "GATE", title: "Security Gate — Pool BRJ", branch: "BRJ" },
    { email: "branch@vehiq.id", name: "Sinta Maharani", role: "BRANCH_ADMIN", title: "Branch Administrator BRJ", branch: "BRJ" },
    { email: "mgmt@vehiq.id", name: "Dewi Anggraini", role: "MANAGEMENT", title: "Head of Operations", branch: null },
    { email: "budi@vehiq.id", name: "Budi Santoso", role: "GATE", title: "Security Gate — Pool BRA", branch: "BRA" },
    { email: "maya@vehiq.id", name: "Maya Lestari", role: "BRANCH_ADMIN", title: "Branch Administrator BRA", branch: "BRA" },
    { email: "fajar@vehiq.id", name: "Fajar Ramadhan", role: "GATE", title: "Security Gate — Pool BRK", branch: "BRK" },
    { email: "nadia@vehiq.id", name: "Nadia Putri", role: "BRANCH_ADMIN", title: "Branch Administrator BRK", branch: "BRK" },
    { email: "dimas@vehiq.id", name: "Dimas Saputra", role: "GATE", title: "Security Gate — Pool BRY", branch: "BRY" },
    { email: "fitri@vehiq.id", name: "Fitri Handayani", role: "BRANCH_ADMIN", title: "Branch Administrator BRY", branch: "BRY" },
  ];
  const insertUser = db.prepare(
    "INSERT INTO users (name, email, role, title, branch_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const userId: Record<string, number> = {};
  for (const u of users) {
    const res = insertUser.run(
      u.name,
      u.email,
      u.role,
      u.title,
      u.branch ? branchId[u.branch] : null,
      passwordHash,
      isoDaysAgo(650),
    );
    userId[u.email] = Number(res.lastInsertRowid);
  }

  // ---------- Vehicles ----------
  const insertVehicle = db.prepare(
    `INSERT INTO vehicles (
      qr_token, plate_number, brand, model, variant, year, color, vendor_service, vehicle_type, ownership_type,
      branch_id, assigned_user_name, assigned_user_phone, assigned_user_email, status,
      current_odometer, odometer_updated_at, service_interval_km, service_interval_months,
      last_service_date, last_service_odometer, next_service_date, next_service_odometer,
      notes, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'ACTIVE', ?, ?, ?, 6, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertDoc = db.prepare(
    "INSERT INTO documents (vehicle_id, type, document_number, expiry_date, reminder_days, notes, created_at, updated_at) VALUES (?, 'STNK', ?, ?, 30, NULL, ?, ?)",
  );
  const insertService = db.prepare(
    "INSERT INTO service_records (vehicle_id, service_date, odometer, service_type, description, workshop, cost, created_by, created_at) VALUES (?, ?, ?, 'PERIODIC', ?, ?, 0, ?, ?)",
  );
  const insertReading = db.prepare(
    "INSERT INTO odometer_readings (vehicle_id, reading, reading_date, source, recorded_by, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const insertActivity = db.prepare(
    "INSERT INTO activity_logs (user_id, actor_name, actor_role, action, entity_type, entity_id, vehicle_id, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );

  const branchAdminEmail: Record<BranchKey, string> = {
    BRJ: "branch@vehiq.id",
    BRA: "maya@vehiq.id",
    BRK: "nadia@vehiq.id",
    BRY: "fitri@vehiq.id",
  };

  const vehicleIds: Record<string, number> = {};
  const adminId = userId["admin@vehiq.id"];

  for (const row of MASTER_VEHICLES) {
    const token = randomBytes(12).toString("base64url");
    const createdAt = isoDaysAgo(180 - (row.no % 90));
    const vehicleType = row.brand === "Hino" ? "TRUCK" : "CAR";
    const currentOdometer = row.lastKm ?? 0;
    const rawInterval =
      row.nextKm !== null && row.lastKm !== null && row.nextKm > row.lastKm
        ? row.nextKm - row.lastKm
        : 10000;
    const serviceIntervalKm = Math.min(50000, Math.max(1000, rawInterval));
    const odoUpdatedAt = row.lastKm !== null ? (row.lastDate ? `${row.lastDate}T09:00:00+07:00` : createdAt) : null;

    const res = insertVehicle.run(
      token,
      row.plate,
      row.brand,
      row.model,
      row.year,
      row.color,
      row.vendorService,
      vehicleType,
      row.category,
      branchId[row.branch],
      row.user,
      currentOdometer,
      odoUpdatedAt,
      serviceIntervalKm,
      row.lastDate,
      row.lastKm,
      row.nextDate,
      row.nextKm,
      row.notes ?? null,
      adminId,
      createdAt,
      createdAt,
    );
    const vid = Number(res.lastInsertRowid);
    vehicleIds[row.plate] = vid;

    if (row.stnkDue) {
      insertDoc.run(vid, `STNK-${row.plate.replace(/\s+/g, "")}`, row.stnkDue, createdAt, createdAt);
    }

    if (row.lastDate && row.lastKm !== null) {
      const serviceIso = `${row.lastDate}T10:00:00+07:00`;
      insertService.run(
        vid,
        row.lastDate,
        row.lastKm,
        "Servis berkala sesuai data master",
        row.vendorService,
        userId[branchAdminEmail[row.branch]],
        serviceIso,
      );
      insertReading.run(
        vid,
        row.lastKm,
        row.lastDate,
        "SERVICE",
        userId[branchAdminEmail[row.branch]],
        "Odometer saat servis terakhir",
        serviceIso,
      );
    } else if (row.lastKm !== null) {
      insertReading.run(
        vid,
        row.lastKm,
        today,
        "MANUAL",
        userId[branchAdminEmail[row.branch]],
        "Odometer data master",
        createdAt,
      );
    }
  }

  // ---------- Sample follow-ups, notifications, and scans ----------
  const brjOpId = vehicleIds["A 1693 ZU"];
  const braStnkId = vehicleIds["A 8245 ZT-2"];
  const brjStnkId = vehicleIds["A 1174 WH"];

  if (brjOpId) {
    db.prepare(
      `INSERT INTO follow_ups (vehicle_id, category, title, notes, pic_user_id, due_date, status, created_by, updated_by, created_at, updated_at)
       VALUES (?, 'MAINTENANCE', 'Jadwalkan servis berkala A 1693 ZU', 'Koordinasi dengan Nasmoco Janti untuk pengecekan rutin.', ?, ?, 'OPEN', ?, ?, ?, ?)`,
    ).run(brjOpId, userId["branch@vehiq.id"], addDays(today, 3), adminId, adminId, isoDaysAgo(2), isoDaysAgo(2));

    db.prepare(
      "INSERT INTO scan_logs (vehicle_id, user_id, method, created_at) VALUES (?, ?, 'QR_CAMERA', ?)",
    ).run(brjOpId, userId["gate@vehiq.id"], isoMinutesAgo(45));

    insertActivity.run(
      userId["gate@vehiq.id"],
      "Yusuf Hidayat",
      "GATE",
      "qr.scan",
      "vehicle",
      brjOpId,
      brjOpId,
      "QR Passport A 1693 ZU dipindai di gerbang BRJ.",
      isoMinutesAgo(45),
    );
  }

  if (brjStnkId) {
    db.prepare(
      `INSERT INTO follow_ups (vehicle_id, category, title, notes, pic_user_id, due_date, status, created_by, updated_by, created_at, updated_at)
       VALUES (?, 'DOCUMENT', 'Perpanjangan STNK A 1174 WH', 'STNK jatuh tempo 11 Des 2025, segera proses perpanjangan.', ?, ?, 'IN_PROGRESS', ?, ?, ?, ?)`,
    ).run(brjStnkId, userId["branch@vehiq.id"], addDays(today, 2), userId["mgmt@vehiq.id"], userId["branch@vehiq.id"], isoDaysAgo(5), isoDaysAgo(1));
  }

  if (braStnkId) {
    db.prepare(
      "INSERT INTO notifications (user_id, vehicle_id, title, message, type, link, is_read, created_at) VALUES (?, ?, ?, ?, 'ALERT', ?, 0, ?)",
    ).run(
      userId["maya@vehiq.id"],
      braStnkId,
      "STNK Kedaluwarsa — A 8245 ZT-2",
      "Dokumen STNK Hino Dutro (BRA) telah melewati jatuh tempo.",
      `/vehicles/${braStnkId}`,
      isoMinutesAgo(120),
    );
  }

  insertActivity.run(
    adminId,
    "Raka Pradipta",
    "ADMIN",
    "vehicle.create",
    "vehicle",
    null,
    null,
    `Data Master Vehicle Management (${MASTER_VEHICLES.length} unit) dimuat ke sistem.`,
    isoDaysAgo(1),
  );
}
