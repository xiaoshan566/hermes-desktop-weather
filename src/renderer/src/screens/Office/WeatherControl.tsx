import { useId, useState } from "react";
import { useI18n } from "../../components/useI18n";
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import {
  DEFAULT_WEATHER,
  resolveSeason,
  SEASON_OPTIONS,
  TIME_OPTIONS,
  WEATHER_OPTIONS,
  type WeatherSettings,
} from "./office3d/core/weather";

interface WeatherControlProps {
  value: WeatherSettings;
  onChange: (next: WeatherSettings) => void;
}

const PILL_BG = "rgba(20, 24, 33, 0.92)";
const PANEL_BG = "rgba(18, 22, 30, 0.94)";
const BORDER_SUBTLE = "1px solid rgba(148, 163, 184, 0.24)";
const ACCENT = "#7dd3fc";

export function WeatherControl({
  value,
  onChange,
}: WeatherControlProps): React.JSX.Element {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const percent = new Intl.NumberFormat(locale, { style: "percent" });

  const curWeather =
    WEATHER_OPTIONS.find((w) => w.id === value.weather) ?? WEATHER_OPTIONS[0];
  const resolvedSeason = resolveSeason(value.season);
  const curSeason =
    SEASON_OPTIONS.find((s) => s.id === resolvedSeason) ?? SEASON_OPTIONS[1];
  const curTime =
    TIME_OPTIONS.find((t) => t.id === value.timeOfDay) ?? TIME_OPTIONS[0];

  const patch = (p: Partial<WeatherSettings>): void => {
    onChange({ ...value, ...p });
  };

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        left: 20,
        zIndex: 15,
        fontFamily: "inherit",
        userSelect: "none",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={t("office.weatherControl.settings")}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 13px",
          borderRadius: 12,
          border: open
            ? "1px solid rgba(125, 211, 252, 0.6)"
            : "1px solid rgba(148, 163, 184, 0.32)",
          background: PILL_BG,
          backdropFilter: "blur(10px)",
          color: "#e2e8f0",
          cursor: "pointer",
          fontSize: 12.5,
          fontWeight: 600,
          boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
        }}
      >
        <span style={{ fontSize: 14, lineHeight: 1 }}>{curWeather.icon}</span>
        <span>{t(`office.weatherControl.weather.${curWeather.id}`)}</span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span style={{ fontSize: 13, lineHeight: 1 }}>{curSeason.icon}</span>
        <span>
          {value.season === "auto"
            ? t("office.weatherControl.automaticSeason", {
                season: t(`office.weatherControl.season.${curSeason.id}`),
              })
            : t(`office.weatherControl.season.${curSeason.id}`)}
        </span>
        <span style={{ opacity: 0.4 }}>·</span>
        <span
          title={t(`office.weatherControl.time.${curTime.id}`)}
          style={{ fontSize: 13, lineHeight: 1 }}
        >
          {curTime.icon}
        </span>
        {open ? (
          <ChevronUp size={14} style={{ opacity: 0.7, marginLeft: 2 }} />
        ) : (
          <ChevronDown size={14} style={{ opacity: 0.7, marginLeft: 2 }} />
        )}
      </button>

      {open && (
        <div
          id={panelId}
          style={{
            marginTop: 8,
            width: "min(320px, calc(100cqw - 40px))",
            maxHeight: "calc(100cqh - 64px)",
            overflowY: "auto",
            padding: 14,
            borderRadius: 14,
            border: BORDER_SUBTLE,
            background: PANEL_BG,
            backdropFilter: "blur(14px)",
            color: "#e2e8f0",
            boxShadow: "0 14px 36px rgba(0, 0, 0, 0.48)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
            fontSize: 12,
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 700,
                fontSize: 13,
                color: "#f8fafc",
              }}
            >
              <SlidersHorizontal size={14} color={ACCENT} />
              {t("office.weatherControl.title")}
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_WEATHER })}
              title={t("office.weatherControl.resetTitle")}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "3px 8px",
                borderRadius: 7,
                border: BORDER_SUBTLE,
                background: "rgba(255,255,255,0.04)",
                color: "#cbd5e1",
                cursor: "pointer",
                fontSize: 11,
              }}
            >
              <RotateCcw size={11} />
              {t("office.weatherControl.reset")}
            </button>
          </div>

          {/* Weather */}
          <div>
            <div style={sectionLabelStyle}>
              {t("office.weatherControl.weatherLabel")}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 6,
              }}
            >
              {WEATHER_OPTIONS.map((w) => {
                const active = value.weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => patch({ weather: w.id })}
                    aria-pressed={active}
                    style={chipStyle(active)}
                  >
                    <span>{w.icon}</span>
                    <span>{t(`office.weatherControl.weather.${w.id}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Season */}
          <div>
            <div style={sectionLabelStyle}>
              {t("office.weatherControl.seasonLabel")}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, 1fr)",
                gap: 5,
              }}
            >
              {SEASON_OPTIONS.map((s) => {
                const active = value.season === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => patch({ season: s.id })}
                    aria-pressed={active}
                    style={{
                      ...chipStyle(active),
                      padding: "6px 2px",
                      gap: 3,
                      flexDirection: "column",
                      justifyContent: "center",
                    }}
                  >
                    <span>{s.icon}</span>
                    <span>{t(`office.weatherControl.season.${s.id}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time of day */}
          <div>
            <div style={sectionLabelStyle}>
              {t("office.weatherControl.timeLabel")}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 6,
              }}
            >
              {TIME_OPTIONS.map((time) => {
                const active = value.timeOfDay === time.id;
                return (
                  <button
                    key={time.id}
                    type="button"
                    onClick={() => patch({ timeOfDay: time.id })}
                    aria-pressed={active}
                    style={chipStyle(active)}
                  >
                    <span>{time.icon}</span>
                    <span>{t(`office.weatherControl.time.${time.id}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom sliders */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              paddingTop: 6,
              borderTop: "1px solid rgba(148, 163, 184, 0.16)",
            }}
          >
            <SliderRow
              label={t("office.weatherControl.intensity")}
              value={value.intensity}
              min={0}
              max={1}
              step={0.05}
              display={percent.format(value.intensity)}
              onChange={(intensity) => patch({ intensity })}
            />
            <SliderRow
              label={t("office.weatherControl.fog")}
              value={value.fog}
              min={0}
              max={1}
              step={0.05}
              display={percent.format(value.fog)}
              onChange={(fog) => patch({ fog })}
            />
            <SliderRow
              label={t("office.weatherControl.brightness")}
              value={value.brightness}
              min={0.5}
              max={1.5}
              step={0.05}
              display={percent.format(value.brightness)}
              onChange={(brightness) => patch({ brightness })}
            />
            <SliderRow
              label={t("office.weatherControl.wind")}
              value={value.wind}
              min={0}
              max={1}
              step={0.05}
              display={percent.format(value.wind)}
              onChange={(wind) => patch({ wind })}
            />

            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                cursor: "pointer",
                paddingTop: 2,
                color: "#cbd5e1",
              }}
            >
              <span>{t("office.weatherControl.seasonalParticles")}</span>
              <input
                type="checkbox"
                checked={value.seasonalParticles}
                onChange={(e) => patch({ seasonalParticles: e.target.checked })}
                style={{ accentColor: ACCENT, cursor: "pointer" }}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "#94a3b8",
  marginBottom: 6,
};

function chipStyle(active: boolean): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    padding: "6px 8px",
    borderRadius: 8,
    border: active
      ? "1px solid rgba(125, 211, 252, 0.7)"
      : "1px solid rgba(148, 163, 184, 0.2)",
    background: active
      ? "rgba(125, 211, 252, 0.16)"
      : "rgba(255, 255, 255, 0.04)",
    color: active ? "#e0f2fe" : "#cbd5e1",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: active ? 600 : 500,
  };
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}): React.JSX.Element {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 11,
          color: "#cbd5e1",
        }}
      >
        <span>{label}</span>
        <span style={{ color: ACCENT, fontVariantNumeric: "tabular-nums" }}>
          {display}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{
          width: "100%",
          accentColor: ACCENT,
          cursor: "pointer",
          margin: 0,
        }}
      />
    </div>
  );
}
