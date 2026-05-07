import dayjs from "dayjs";
import { fetchAuthority, fetchGroupStats } from "./freegle-api";

// UK CPI Annual Averages (2015=100) — ONS MM23 dataset, series D7BT
const CPI_DATA: Record<number, number> = {
  2011: 93.4, 2012: 96.1, 2013: 98.5, 2014: 100.0, 2015: 100.0,
  2016: 100.7, 2017: 103.4, 2018: 105.9, 2019: 107.8, 2020: 108.7,
  2021: 111.6, 2022: 121.7, 2023: 130.5, 2024: 133.9,
};
const BASE_YEAR = 2011;
const BASE_BENEFIT_PER_TONNE = 711;
const CO2_PER_TONNE = 0.51;

function getBenefitPerTonne(): number {
  const years = Object.keys(CPI_DATA).map(Number).sort((a, b) => b - a);
  const latestYear = years[0];
  const baseCPI = CPI_DATA[BASE_YEAR];
  const targetCPI = CPI_DATA[latestYear];
  return Math.round(BASE_BENEFIT_PER_TONNE * (targetCPI / baseCPI));
}

export type ImpactStats = {
  authorityName: string;
  yearLabel: string;
  totalWeight: number;       // tonnes, 1dp
  totalBenefit: number;      // £ integer
  totalCO2: number;          // tonnes CO2eq, 1dp
  totalGifts: number;        // integer
  totalMembers: number;      // integer
  groupCount: number;
  partialGroupCount: number;
};

export async function computeImpact(
  authorityId: number,
  fromDate: Date,
  toDate: Date
): Promise<ImpactStats> {
  const authority = await fetchAuthority(authorityId);

  const start = dayjs(fromDate).format("YYYY-MM-DD");
  const end = dayjs(toDate).endOf("month").add(1, "day").format("YYYY-MM-DD");
  const monthsCovered = dayjs(toDate).diff(dayjs(fromDate), "months") + 1;
  const startDjs = dayjs(fromDate);
  const endDjs = dayjs(toDate);

  let weightKgTotal = 0;
  let giftsTotal = 0;
  let membersTotal = 0;
  let primaryCount = 0;
  let partialCount = 0;

  for (const group of authority.groups) {
    const components = await fetchGroupStats(group.id, start, end);
    const overlap = group.overlap ?? 1;

    const weights = components.Weight ?? [];
    const outcomes = components.Outcomes ?? [];
    const members = components.ApprovedMemberCount ?? [];

    let groupWeight = 0;
    for (const w of weights) {
      groupWeight += w.count * overlap;
    }

    const avgPerMonth = groupWeight / monthsCovered;
    if (avgPerMonth > 1 || authority.groups.length === 1 || overlap === 1) {
      weightKgTotal += groupWeight;

      for (const outcome of outcomes) {
        const m = dayjs(outcome.date);
        if (!m.isBefore(startDjs) && !m.isAfter(endDjs)) {
          giftsTotal += outcome.count * overlap;
        }
      }

      if (members.length > 0) {
        membersTotal += members[members.length - 1].count * overlap;
      }

      if (overlap >= 0.95) {
        primaryCount++;
      } else {
        partialCount++;
      }
    }
  }

  const fromYear = dayjs(fromDate).format("YYYY");
  const toYear = dayjs(toDate).format("YYYY");
  const yearLabel = fromYear === toYear ? fromYear : `${fromYear} - ${toYear}`;

  return {
    authorityName: authority.name,
    yearLabel,
    totalWeight: Math.round(weightKgTotal / 100) / 10,
    totalBenefit: Math.round((weightKgTotal * getBenefitPerTonne()) / 1000),
    totalCO2: Math.round((weightKgTotal * CO2_PER_TONNE) / 100) / 10,
    totalGifts: Math.round(giftsTotal),
    totalMembers: Math.round(membersTotal),
    groupCount: primaryCount,
    partialGroupCount: partialCount,
  };
}

export function buildPlaceholders(stats: ImpactStats): Record<string, string> {
  const otherCount = stats.partialGroupCount;
  return {
    authority_name: stats.authorityName,
    year_label: stats.yearLabel,
    weight: String(stats.totalWeight),
    items_freegled: stats.totalGifts.toLocaleString("en-GB"),
    co2: String(stats.totalCO2),
    freeglers: stats.totalMembers.toLocaleString("en-GB"),
    economic_benefit: `£${stats.totalBenefit.toLocaleString("en-GB")}`,
    group_count: `${stats.groupCount} Freegle ${stats.groupCount === 1 ? "community" : "communities"}`,
    other_groups:
      otherCount > 0
        ? `+ ${otherCount} other ${otherCount === 1 ? "community" : "communities"} that also part serve this area.`
        : "",
  };
}
