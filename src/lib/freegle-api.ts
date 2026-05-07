const BASE = "https://www.ilovefreegle.org/api";

export type AuthorityResult = {
  id: number;
  name: string;
  area_code: string;
};

export type AuthorityGroup = {
  id: number;
  namefull: string;
  overlap: number;
  overlap2: number;
};

export type Authority = {
  id: number;
  name: string;
  groups: AuthorityGroup[];
};

export type DashboardComponents = {
  Weight?: { date: string; count: number }[];
  Outcomes?: { date: string; count: number }[];
  ApprovedMemberCount?: { date: string; count: number }[];
};

export async function searchAuthorities(q: string): Promise<AuthorityResult[]> {
  const res = await fetch(`${BASE}/authority?search=${encodeURIComponent(q)}`);
  const data = await res.json();
  return data.authorities ?? [];
}

export async function fetchAuthority(id: number): Promise<Authority> {
  const res = await fetch(`${BASE}/authority/${id}`);
  const data = await res.json();
  return data.authority;
}

export async function fetchGroupStats(
  groupId: number,
  start: string,
  end: string
): Promise<DashboardComponents> {
  const params = new URLSearchParams({
    group: String(groupId),
    grouptype: "Freegle",
    components: "Weight,Outcomes,ApprovedMemberCount",
    start,
    end,
  });
  const res = await fetch(`${BASE}/dashboard?${params}`);
  const data = await res.json();
  return data.components ?? {};
}
