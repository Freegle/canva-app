import React, { useState, useCallback, useRef } from "react";
import {
  Alert,
  Box,
  Button,
  FormField,
  LoadingIndicator,
  Rows,
  Select,
  Text,
  TextInput,
  Title,
} from "@canva/app-ui-kit";
import * as styles from "styles/components.css";
import { searchAuthorities, type AuthorityResult } from "./lib/freegle-api";
import { computeImpact, buildPlaceholders } from "./lib/stats";
import { fillPlaceholders } from "./lib/fill";

type Status =
  | { type: "idle" }
  | { type: "loading" }
  | { type: "done"; filled: number; missing: string[] }
  | { type: "error"; message: string };

function buildYearOptions(): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  // Financial year runs April–March; "current" year started last April if past April
  const currentStartYear =
    now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  for (let y = currentStartYear - 1; y >= currentStartYear - 5; y--) {
    options.push({
      value: `${y}-${y + 1}`,
      label: `April ${y} – March ${y + 1}`,
    });
  }
  options.push({ value: "last12", label: "Last 12 complete months" });
  return options;
}

function parseDateRange(yearOption: string): { from: Date; to: Date } {
  if (yearOption === "last12") {
    const to = new Date();
    to.setDate(1);
    to.setMonth(to.getMonth() - 1);
    const from = new Date(to);
    from.setFullYear(from.getFullYear() - 1);
    from.setMonth(from.getMonth() + 1);
    return { from, to };
  }
  const [startYear] = yearOption.split("-").map(Number);
  return {
    from: new Date(startYear, 3, 1),    // April 1
    to: new Date(startYear + 1, 2, 31), // March 31
  };
}

export const App = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AuthorityResult[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [yearOption, setYearOption] = useState(buildYearOptions()[0].value);
  const [status, setStatus] = useState<Status>({ type: "idle" });
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    setSelectedId(null);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (value.length < 2) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await searchAuthorities(value);
        setResults(res.slice(0, 10));
      } catch {
        setResults([]);
      }
    }, 300);
  }, []);

  const selectAuthority = useCallback((r: AuthorityResult) => {
    setSelectedId(r.id);
    setQuery(r.name);
    setResults([]);
    setStatus({ type: "idle" });
  }, []);

  const handleFill = useCallback(async () => {
    if (!selectedId) return;
    setStatus({ type: "loading" });
    try {
      const { from, to } = parseDateRange(yearOption);
      const stats = await computeImpact(selectedId, from, to);
      const placeholders = buildPlaceholders(stats);
      const { filled, missing } = await fillPlaceholders(placeholders);
      setStatus({ type: "done", filled, missing });
    } catch (e) {
      setStatus({
        type: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  }, [selectedId, yearOption]);

  const canFill = selectedId !== null && status.type !== "loading";
  const yearOptions = buildYearOptions();

  return (
    <div className={styles.scrollContainer}>
      <Rows spacing="2u">
        <Title size="small">Freegle Impact Report</Title>
        <Text size="small" tone="tertiary">
          {"Select a council and period, then click Fill to replace {{placeholders}} in the open design."}
        </Text>

        <FormField
          label="Council"
          control={(props) => (
            <TextInput
              {...props}
              value={query}
              placeholder="Type a council name…"
              onChange={handleSearch}
            />
          )}
        />

        {results.length > 0 && !selectedId && (
          <Box padding="1u" background="neutralLow" borderRadius="standard">
            <Rows spacing="1u">
              {results.map((r) => (
                <Button
                  key={r.id}
                  variant="tertiary"
                  stretch
                  onClick={() => selectAuthority(r)}
                >
                  {r.area_code ? `${r.name} (${r.area_code})` : r.name}
                </Button>
              ))}
            </Rows>
          </Box>
        )}

        <FormField
          label="Period"
          value={yearOption}
          control={(props) => (
            <Select
              {...props}
              stretch
              options={yearOptions}
              onChange={(v) => {
                setYearOption(v);
                setStatus({ type: "idle" });
              }}
            />
          )}
        />

        {status.type === "loading" && <LoadingIndicator size="medium" />}

        {status.type === "done" && (
          <Alert
            tone={status.missing.length > 0 ? "warn" : "positive"}
            title={`Filled ${status.filled} placeholder${status.filled !== 1 ? "s" : ""}`}
          >
            {status.missing.length > 0
              ? `Not found in design: ${status.missing.map((k) => `{{${k}}}`).join(", ")}`
              : "All placeholders replaced successfully."}
          </Alert>
        )}

        {status.type === "error" && (
          <Alert tone="critical" title="Error">
            {status.message}
          </Alert>
        )}

        <Button
          variant="primary"
          stretch
          disabled={!canFill}
          loading={status.type === "loading"}
          onClick={handleFill}
        >
          Fill Design
        </Button>

        <Box paddingTop="2u">
          <Text size="xsmall" tone="tertiary">
            Placeholders to add to your Canva template:
          </Text>
          <Text size="xsmall" tone="tertiary">
            {"{{authority_name}}  {{year_label}}  {{weight}}  {{items_freegled}}  {{co2}}  {{freeglers}}  {{economic_benefit}}  {{group_count}}  {{other_groups}}"}
          </Text>
        </Box>
      </Rows>
    </div>
  );
};
